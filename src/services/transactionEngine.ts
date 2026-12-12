import { db } from './db';
import {
  Sale,
  SaleItem,
  PaymentMethod,
  InventoryMovement,
  CustomerLedger,
  Purchase,
  PurchaseItem,
  SupplierPayment,
  SupplierLedger,
  SupplierPaymentMethod,
  Return,
  ReturnItem,
  Order,
  OrderItem,
  OrderStatus,
  Shipment,
  ShipmentPackage,
  ShipmentTrackingEvent,
  ShipmentException,
  ReturnRecord,
  CODSettlement,
  FulfillmentStatus,
  ShipmentStatus,
} from '../types/database';
import { shippingService } from './shipping/shippingService';

export interface CheckoutLineItem {
  variant_id: string;
  quantity: number;
  unit_price: number;
  unit_mrp: number;
}

export interface SaleTransactionParams {
  channel: 'POS' | 'ONLINE' | 'MANUAL_WHOLESALE';
  items: CheckoutLineItem[];
  payment_method: PaymentMethod;
  customer_id?: string;
  processed_by?: string;
  discount_amount?: number;
  notes?: string;
}

export interface PurchaseTransactionParams {
  supplier_id: string;
  items: {
    variant_id: string;
    batch_number?: string;
    manufacturing_date?: string;
    expiry_date?: string;
    quantity: number;            // Ordered quantity
    received_quantity?: number;  // Actually received quantity (supports partial)
    unit_cost: number;
  }[];
  paid_amount?: number;
  notes?: string;
  received_by?: string;
}

export interface ReceivePendingItemsParams {
  purchase_id: string;
  items: {
    purchase_item_id: string;
    received_quantity: number;
    batch_number?: string;
    manufacturing_date?: string;
    expiry_date?: string;
  }[];
  received_by?: string;
}

export interface SupplierPaymentParams {
  supplier_id: string;
  amount: number;
  payment_method: SupplierPaymentMethod;
  reference_number?: string;
  purchase_id?: string;
  payment_date?: string;
  notes?: string;
  recorded_by?: string;
}

export interface ReturnTransactionParams {
  sale_id: string;
  customer_id?: string;
  items: {
    variant_id: string;
    quantity: number;
    refund_unit_price: number;
  }[];
  reason: 'DAMAGED' | 'WRONG_ITEM' | 'QUALITY_ISSUE' | 'CUSTOMER_RETURN';
  restock_inventory: boolean;
  processed_by?: string;
}

export const transactionEngine = {
  /**
   * UNIFIED TRANSACTION ENGINE:
   * Process a sale transaction across any channel (POS, Online, Manual)
   * Enforces stock validation, atomic deduction, ledger appending, and COGS calculation.
   */
  processSale(params: SaleTransactionParams): Sale {
    const {
      channel,
      items,
      payment_method,
      customer_id,
      processed_by = 'usr-pos-003',
      discount_amount = 0,
      notes,
    } = params;

    if (!items || items.length === 0) {
      throw new Error('Transaction requires at least one line item.');
    }

    const state = db.getState();

    // 1. PRE-CHECK: Validate stock for all items
    for (const item of items) {
      const inv = state.inventory.find((i) => i.variant_id === item.variant_id);
      const variant = state.variants.find((v) => v.id === item.variant_id);
      const name = variant ? variant.variant_name : item.variant_id;

      if (!inv || inv.on_hand_qty < item.quantity) {
        throw new Error(
          `Insufficient stock for "${name}". Available: ${inv?.on_hand_qty || 0}, Requested: ${item.quantity}`
        );
      }
    }

    // 2. CREDIT ACCOUNT VALIDATION (if wholesale credit)
    const subtotal = items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0);
    const total_amount = Math.max(0, subtotal - discount_amount);

    let customer = customer_id ? state.customers.find((c) => c.id === customer_id) : undefined;
    if (payment_method === 'CREDIT_ACCOUNT') {
      if (!customer) {
        throw new Error('Credit account payment requires an assigned wholesale customer.');
      }
      const projectedBalance = customer.outstanding_balance + total_amount;
      if (projectedBalance > customer.credit_limit) {
        throw new Error(
          `Credit limit exceeded for ${customer.business_name || customer.full_name}. Limit: ₹${customer.credit_limit.toLocaleString('en-IN')}, Current Due: ₹${customer.outstanding_balance.toLocaleString('en-IN')}, Requested: ₹${total_amount.toLocaleString('en-IN')}`
        );
      }
    }

    // 3. GENERATE IDENTIFIERS
    const saleId = `sale-${Date.now()}`;
    const saleNumber = `INV-${new Date().getFullYear()}-${String(state.sales.length + 1).padStart(4, '0')}`;
    const nowIso = new Date().toISOString();

    let totalCogs = 0;
    const saleItems: SaleItem[] = [];
    const movementRecords: InventoryMovement[] = [];

    // 4. ATOMIC STOCK DEDUCTION & COGS CAPTURE
    for (const item of items) {
      const inv = state.inventory.find((i) => i.variant_id === item.variant_id)!;
      const variant = state.variants.find((v) => v.id === item.variant_id)!;

      // Deduct stock
      inv.on_hand_qty -= item.quantity;
      inv.available_qty = inv.on_hand_qty - inv.reserved_qty;
      inv.updated_at = nowIso;

      // Unit cost is derived from variant purchase cost
      const unitCost = variant.purchase_cost;
      const lineCogs = unitCost * item.quantity;
      totalCogs += lineCogs;

      // Create Sale Item
      const sItem: SaleItem = {
        id: `sitem-${Date.now()}-${item.variant_id}`,
        sale_id: saleId,
        variant_id: item.variant_id,
        quantity: item.quantity,
        unit_mrp: item.unit_mrp,
        unit_price: item.unit_price,
        unit_cost: unitCost,
        subtotal: item.quantity * item.unit_price,
        tax_amount: 0,
      };
      saleItems.push(sItem);

      // Create Movement record
      const movementType = 
        channel === 'POS' ? 'SALE_POS' : channel === 'ONLINE' ? 'SALE_ONLINE' : 'SALE_MANUAL';

      movementRecords.push({
        id: `mov-${Date.now()}-${item.variant_id}`,
        variant_id: item.variant_id,
        movement_type: movementType,
        quantity_delta: -item.quantity,
        unit_cost: unitCost,
        reference_type: 'SALE',
        reference_id: saleId,
        reason: `${channel} Sale ${saleNumber}`,
        created_by: processed_by,
        created_at: nowIso,
      });
    }

    const grossProfit = total_amount - totalCogs;

    const newSale: Sale = {
      id: saleId,
      sale_number: saleNumber,
      channel,
      customer_id,
      status: 'DELIVERED',
      subtotal,
      discount_amount,
      tax_amount: 0,
      total_amount,
      total_cogs: totalCogs,
      gross_profit: grossProfit,
      payment_method,
      payment_status: payment_method === 'CREDIT_ACCOUNT' ? 'PENDING' : 'COMPLETED',
      processed_by,
      created_at: nowIso,
    };

    // 5. UPDATE CUSTOMER LEDGER (if credit)
    if (customer && payment_method === 'CREDIT_ACCOUNT') {
      const newBalance = customer.outstanding_balance + total_amount;
      customer.outstanding_balance = newBalance;

      const ledgerEntry: CustomerLedger = {
        id: `ledg-${Date.now()}`,
        customer_id: customer.id,
        entry_type: 'INVOICE_DEBIT',
        amount: total_amount,
        balance_after: newBalance,
        reference_type: 'SALE',
        reference_id: saleId,
        description: `Invoice ${saleNumber} (${channel})`,
        created_by: processed_by,
        created_at: nowIso,
      };
      state.customer_ledger.unshift(ledgerEntry);
    }

    // 6. ONLINE ORDER RECORD (if channel === 'ONLINE')
    let onlineOrder: Order | undefined = undefined;
    const onlineOrderItems: OrderItem[] = [];
    if (channel === 'ONLINE') {
      const orderId = `ord-${Date.now()}`;
      const orderNumber = `ORD-${new Date().getFullYear()}-${String(state.orders.length + 1).padStart(4, '0')}`;
      onlineOrder = {
        id: orderId,
        order_number: orderNumber,
        customer_id: customer_id || 'cust-walk-in-retail',
        status: 'CONFIRMED',
        total_amount,
        payment_method,
        payment_status: payment_method === 'CASH' ? 'PENDING' : 'COMPLETED',
        notes: notes || 'Online Customer Order',
        sale_id: saleId,
        created_at: nowIso,
        updated_at: nowIso,
      };

      for (const item of items) {
        onlineOrderItems.push({
          id: `oitem-${Date.now()}-${item.variant_id}`,
          order_id: orderId,
          variant_id: item.variant_id,
          quantity: item.quantity,
          unit_price: item.unit_price,
          subtotal: item.quantity * item.unit_price,
        });
      }
    }

    // 7. COMMIT TRANSACTION
    db._commit((s) => {
      s.sales.unshift(newSale);
      s.sale_items.push(...saleItems);
      s.movements.unshift(...movementRecords);
      if (onlineOrder) {
        s.orders.unshift(onlineOrder);
        s.order_items.push(...onlineOrderItems);
      }
    });

    return newSale;
  },

  /**
   * RECORD PURCHASE / PROCUREMENT
   * Supports multi-item purchasing, partial receiving, FEFO batch tracking, and auditable supplier ledger.
   */
  processPurchase(params: PurchaseTransactionParams): Purchase {
    const { supplier_id, items, paid_amount = 0, notes, received_by = 'usr-wh-004' } = params;

    if (!items || items.length === 0) {
      throw new Error('Purchase requires at least one line item.');
    }

    const state = db.getState();
    const supplier = state.suppliers.find((s) => s.id === supplier_id);
    if (!supplier) throw new Error('Supplier not found.');

    const purchaseId = `po-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    const purchaseNumber = `PO-${new Date().getFullYear()}-${String(state.purchases.length + 101).padStart(4, '0')}`;
    const nowIso = new Date().toISOString();

    let totalAmount = 0;
    let totalOrderedQty = 0;
    let totalReceivedQty = 0;
    const purchaseItems: PurchaseItem[] = [];
    const movements: InventoryMovement[] = [];

    items.forEach((item, idx) => {
      const orderedQty = item.quantity ?? (item as any).ordered_quantity ?? 0;
      const lineSubtotal = orderedQty * item.unit_cost;
      totalAmount += lineSubtotal;
      totalOrderedQty += orderedQty;

      const recvQty = item.received_quantity !== undefined ? Math.max(0, item.received_quantity) : orderedQty;
      totalReceivedQty += recvQty;

      let batchId: string | undefined = undefined;

      // 1. Increment Inventory ONLY for actually received quantity
      if (recvQty > 0) {
        let inv = state.inventory.find((i) => i.variant_id === item.variant_id);
        if (!inv) {
          inv = {
            id: `inv-${Date.now()}-${idx}`,
            variant_id: item.variant_id,
            on_hand_qty: recvQty,
            reserved_qty: 0,
            available_qty: recvQty,
            updated_at: nowIso,
          };
          state.inventory.push(inv);
        } else {
          inv.on_hand_qty += recvQty;
          inv.available_qty = inv.on_hand_qty - inv.reserved_qty;
          inv.updated_at = nowIso;
        }

        // 2. Batch Creation (FEFO) for received stock
        const batchNumber = item.batch_number || `BATCH-${Date.now().toString().slice(-6)}-${idx + 1}`;
        batchId = `batch-${Date.now()}-${idx}`;
        state.batches.push({
          id: batchId,
          variant_id: item.variant_id,
          batch_number: batchNumber,
          manufacturing_date: item.manufacturing_date || nowIso.split('T')[0],
          expiry_date: item.expiry_date,
          unit_cost: item.unit_cost,
          initial_quantity: recvQty,
          current_quantity: recvQty,
          supplier_id,
          created_at: nowIso,
        });

        // 3. Movement Record for received stock
        movements.push({
          id: `mov-${Date.now()}-${idx}`,
          variant_id: item.variant_id,
          batch_id: batchId,
          movement_type: 'PURCHASE_RECEIVE',
          quantity_delta: recvQty,
          unit_cost: item.unit_cost,
          reference_type: 'PURCHASE',
          reference_id: purchaseId,
          reason: `Purchase receipt ${purchaseNumber} (${recvQty}/${item.quantity} units)`,
          created_by: received_by,
          created_at: nowIso,
        });
      }

      // 4. Purchase Item Record with ordered and received quantities
      purchaseItems.push({
        id: `pitem-${purchaseId}-${idx}`,
        purchase_id: purchaseId,
        variant_id: item.variant_id,
        batch_number: item.batch_number,
        manufacturing_date: item.manufacturing_date,
        expiry_date: item.expiry_date,
        quantity: orderedQty,
        received_quantity: recvQty,
        unit_cost: item.unit_cost,
        subtotal: lineSubtotal,
      });
    });

    // Determine receiving status
    let purchaseStatus: 'ORDERED' | 'PARTIALLY_RECEIVED' | 'RECEIVED' = 'RECEIVED';
    if (totalReceivedQty === 0) {
      purchaseStatus = 'ORDERED';
    } else if (totalReceivedQty < totalOrderedQty) {
      purchaseStatus = 'PARTIALLY_RECEIVED';
    } else {
      purchaseStatus = 'RECEIVED';
    }

    // Update Supplier Payable balance and ledger
    const balanceBeforePurchase = supplier.outstanding_balance;
    const balanceAfterPayable = balanceBeforePurchase + totalAmount;
    const finalBalance = Math.max(0, balanceAfterPayable - paid_amount);
    supplier.outstanding_balance = finalBalance;

    // Supplier Ledger: Record Payable
    const payableLedger: SupplierLedger = {
      id: `sledg-${Date.now()}-payable`,
      supplier_id,
      entry_type: 'PURCHASE_PAYABLE',
      amount: totalAmount,
      balance_after: balanceAfterPayable,
      reference_type: 'PURCHASE',
      reference_id: purchaseId,
      reference_number: purchaseNumber,
      description: `Inbound PO ${purchaseNumber} (${items.length} items)`,
      recorded_by: received_by,
      created_at: nowIso,
    };

    const newPayments: SupplierPayment[] = [];
    const newLedgers: SupplierLedger[] = [payableLedger];

    // If initial payment was made at time of purchase
    if (paid_amount > 0) {
      const paymentId = `spay-${Date.now()}`;
      const paymentNumber = `SPAY-${new Date().getFullYear()}-${String(state.supplier_payments.length + 1).padStart(4, '0')}`;
      newPayments.push({
        id: paymentId,
        payment_number: paymentNumber,
        supplier_id,
        purchase_id: purchaseId,
        amount: paid_amount,
        payment_method: 'BANK_TRANSFER',
        reference_number: `ADV-${purchaseNumber}`,
        payment_date: nowIso,
        balance_before: balanceAfterPayable,
        balance_after: finalBalance,
        notes: `Immediate payment against ${purchaseNumber}`,
        recorded_by: received_by,
        created_at: nowIso,
      });

      newLedgers.push({
        id: `sledg-${Date.now()}-settle`,
        supplier_id,
        entry_type: 'PAYMENT_SETTLEMENT',
        amount: -paid_amount,
        balance_after: finalBalance,
        reference_type: 'PAYMENT',
        reference_id: paymentId,
        reference_number: paymentNumber,
        description: `Settlement against ${purchaseNumber}`,
        recorded_by: received_by,
        created_at: nowIso,
      });
    }

    const newPurchase: Purchase = {
      id: purchaseId,
      supplier_id,
      purchase_number: purchaseNumber,
      status: purchaseStatus,
      total_amount: totalAmount,
      paid_amount,
      payment_status: paid_amount >= totalAmount ? 'COMPLETED' : paid_amount > 0 ? 'PARTIAL' : 'PENDING',
      notes,
      received_by,
      received_at: totalReceivedQty > 0 ? nowIso : '',
      created_at: nowIso,
    };

    db._commit((s) => {
      s.purchases.unshift(newPurchase);
      s.purchase_items.push(...purchaseItems);
      s.movements.unshift(...movements);
      s.supplier_ledger.unshift(...newLedgers);
      if (newPayments.length > 0) {
        s.supplier_payments.unshift(...newPayments);
      }
    });

    return newPurchase;
  },

  /**
   * RECEIVE PENDING ITEMS FOR AN EXISTING PURCHASE ORDER
   * Handles receiving remaining stock on partially received POs.
   */
  receivePurchasePendingItems(params: ReceivePendingItemsParams): Purchase {
    const { purchase_id, items, received_by = 'usr-wh-004' } = params;
    const state = db.getState();
    const purchase = state.purchases.find((p) => p.id === purchase_id);
    if (!purchase) throw new Error('Purchase order not found.');

    const nowIso = new Date().toISOString();
    const movements: InventoryMovement[] = [];

    items.forEach((item, idx) => {
      const pItem = state.purchase_items.find(
        (pi) =>
          pi.purchase_id === purchase_id &&
          (pi.id === item.purchase_item_id || !item.purchase_item_id || state.purchase_items.filter((x) => x.purchase_id === purchase_id).length === 1)
      );
      if (!pItem || item.received_quantity <= 0) return;

      const newRecvQty = item.received_quantity;
      pItem.received_quantity = (pItem.received_quantity || 0) + newRecvQty;

      // 1. Increment on-hand inventory
      let inv = state.inventory.find((i) => i.variant_id === pItem.variant_id);
      if (!inv) {
        inv = {
          id: `inv-${Date.now()}-${idx}`,
          variant_id: pItem.variant_id,
          on_hand_qty: newRecvQty,
          reserved_qty: 0,
          available_qty: newRecvQty,
          updated_at: nowIso,
        };
        state.inventory.push(inv);
      } else {
        inv.on_hand_qty += newRecvQty;
        inv.available_qty = inv.on_hand_qty - inv.reserved_qty;
        inv.updated_at = nowIso;
      }

      // 2. Batch Creation (FEFO)
      const batchNumber = item.batch_number || `BATCH-${Date.now().toString().slice(-6)}-${idx + 1}`;
      const batchId = `batch-${Date.now()}-${idx}`;
      state.batches.push({
        id: batchId,
        variant_id: pItem.variant_id,
        batch_number: batchNumber,
        manufacturing_date: item.manufacturing_date || nowIso.split('T')[0],
        expiry_date: item.expiry_date || pItem.expiry_date,
        unit_cost: pItem.unit_cost,
        initial_quantity: newRecvQty,
        current_quantity: newRecvQty,
        supplier_id: purchase.supplier_id,
        created_at: nowIso,
      });

      // 3. Movement Record
      movements.push({
        id: `mov-${Date.now()}-${idx}`,
        variant_id: pItem.variant_id,
        batch_id: batchId,
        movement_type: 'PURCHASE_RECEIVE',
        quantity_delta: newRecvQty,
        unit_cost: pItem.unit_cost,
        reference_type: 'PURCHASE',
        reference_id: purchase_id,
        reason: `Subsequent receipt against ${purchase.purchase_number} (${newRecvQty} units)`,
        created_by: received_by,
        created_at: nowIso,
      });
    });

    // Check if fully received now
    const allPurchaseItems = state.purchase_items.filter((pi) => pi.purchase_id === purchase_id);
    const isAllReceived = allPurchaseItems.every((pi) => (pi.received_quantity || 0) >= pi.quantity);

    purchase.status = isAllReceived ? 'RECEIVED' : 'PARTIALLY_RECEIVED';
    purchase.received_at = nowIso;

    db._commit((s) => {
      s.movements.unshift(...movements);
    });

    return purchase;
  },

  /**
   * RECORD SUPPLIER PAYMENT / SETTLEMENT
   * Audited settlement against outstanding balance, supports partial payments, methods & references.
   */
  recordSupplierPayment(params: SupplierPaymentParams): SupplierPayment {
    const {
      supplier_id,
      amount,
      payment_method,
      reference_number,
      purchase_id,
      payment_date,
      notes,
      recorded_by = 'usr-admin-002',
    } = params;

    if (amount <= 0) {
      throw new Error('Settlement amount must be greater than zero.');
    }

    const state = db.getState();
    const supplier = state.suppliers.find((s) => s.id === supplier_id);
    if (!supplier) throw new Error('Supplier not found.');

    const balanceBefore = supplier.outstanding_balance;
    const balanceAfter = Math.max(0, balanceBefore - amount);
    supplier.outstanding_balance = balanceAfter;

    const nowIso = new Date().toISOString();
    const payDate = payment_date || nowIso;
    const paymentId = `spay-${Date.now()}`;
    const paymentNumber = `SPAY-${new Date().getFullYear()}-${String((state.supplier_payments || []).length + 1).padStart(4, '0')}`;

    // Update purchase payment status if linked
    let linkedPurchase = purchase_id ? state.purchases.find((p) => p.id === purchase_id) : undefined;
    if (linkedPurchase) {
      linkedPurchase.paid_amount += amount;
      if (linkedPurchase.paid_amount >= linkedPurchase.total_amount) {
        linkedPurchase.payment_status = 'COMPLETED';
      } else if (linkedPurchase.paid_amount > 0) {
        linkedPurchase.payment_status = 'PARTIAL';
      }
    }

    const supplierPayment: SupplierPayment = {
      id: paymentId,
      payment_number: paymentNumber,
      supplier_id,
      purchase_id,
      amount,
      payment_method,
      reference_number,
      payment_date: payDate,
      balance_before: balanceBefore,
      balance_after: balanceAfter,
      notes,
      recorded_by,
      created_at: nowIso,
    };

    const ledgerDesc = `Settlement via ${payment_method}${
      reference_number ? ` (Ref: ${reference_number})` : ''
    }${linkedPurchase ? ` against ${linkedPurchase.purchase_number}` : ''}${
      notes ? ` - ${notes}` : ''
    }`;

    const ledgerEntry: SupplierLedger = {
      id: `sledg-${Date.now()}`,
      supplier_id,
      entry_type: 'PAYMENT_SETTLEMENT',
      amount: -amount, // Negative indicates debt reduction
      balance_after: balanceAfter,
      reference_type: 'PAYMENT',
      reference_id: paymentId,
      reference_number: reference_number || paymentNumber,
      description: ledgerDesc,
      recorded_by,
      created_at: payDate,
    };

    db._commit((s) => {
      if (!s.supplier_payments) s.supplier_payments = [];
      if (!s.supplier_ledger) s.supplier_ledger = [];
      s.supplier_payments.unshift(supplierPayment);
      s.supplier_ledger.unshift(ledgerEntry);
    });

    return supplierPayment;
  },

  /**
   * RECORD CUSTOMER PAYMENT COLLECTION
   * Credits customer ledger and decrements outstanding balance.
   */
  recordCustomerPayment(
    customerId: string,
    amount: number,
    paymentMethod: PaymentMethod,
    referenceNotes?: string,
    recordedBy = 'usr-admin-002'
  ) {
    if (amount <= 0) throw new Error('Payment amount must be greater than zero.');
    const state = db.getState();
    const customer = state.customers.find((c) => c.id === customerId);
    if (!customer) throw new Error('Customer not found.');

    const newBalance = Math.max(0, customer.outstanding_balance - amount);
    customer.outstanding_balance = newBalance;

    const nowIso = new Date().toISOString();
    const ledgerEntry: CustomerLedger = {
      id: `ledg-${Date.now()}`,
      customer_id: customerId,
      entry_type: 'PAYMENT_CREDIT',
      amount: -amount, // credit reduces balance
      balance_after: newBalance,
      reference_type: 'PAYMENT',
      description: `Payment received via ${paymentMethod}${referenceNotes ? ` (${referenceNotes})` : ''}`,
      created_by: recordedBy,
      created_at: nowIso,
    };

    db._commit((s) => {
      s.customer_ledger.unshift(ledgerEntry);
    });

    return ledgerEntry;
  },

  /**
   * RECORD PRODUCT RETURN
   * Restocks items if specified, logs RETURN_RESTOCK movement, credits customer ledger if applicable.
   */
  processReturn(params: ReturnTransactionParams): Return {
    const { sale_id, customer_id, items, reason, restock_inventory, processed_by = 'usr-admin-002' } = params;
    const state = db.getState();
    const sale = state.sales.find((s) => s.id === sale_id);
    if (!sale) throw new Error('Sale not found.');

    const returnId = `ret-${Date.now()}`;
    const returnNumber = `RET-${new Date().getFullYear()}-${Date.now().toString().slice(-4)}`;
    const nowIso = new Date().toISOString();

    let totalRefund = 0;
    const returnItems: ReturnItem[] = [];
    const movements: InventoryMovement[] = [];

    items.forEach((item, idx) => {
      const lineSubtotal = item.quantity * item.refund_unit_price;
      totalRefund += lineSubtotal;

      returnItems.push({
        id: `ritem-${Date.now()}-${idx}`,
        return_id: returnId,
        variant_id: item.variant_id,
        quantity: item.quantity,
        refund_unit_price: item.refund_unit_price,
        subtotal: lineSubtotal,
      });

      if (restock_inventory) {
        const inv = state.inventory.find((i) => i.variant_id === item.variant_id);
        const variant = state.variants.find((v) => v.id === item.variant_id);
        if (inv && variant) {
          inv.on_hand_qty += item.quantity;
          inv.available_qty = inv.on_hand_qty - inv.reserved_qty;
          inv.updated_at = nowIso;

          movements.push({
            id: `mov-${Date.now()}-${idx}`,
            variant_id: item.variant_id,
            movement_type: 'RETURN_RESTOCK',
            quantity_delta: item.quantity,
            unit_cost: variant.purchase_cost,
            reference_type: 'RETURN',
            reference_id: returnId,
            reason: `Return restock: ${reason}`,
            created_by: processed_by,
            created_at: nowIso,
          });
        }
      }
    });

    // If customer has ledger and paid on credit, refund reduces debt
    if (customer_id && sale.payment_method === 'CREDIT_ACCOUNT') {
      const customer = state.customers.find((c) => c.id === customer_id);
      if (customer) {
        customer.outstanding_balance = Math.max(0, customer.outstanding_balance - totalRefund);
        state.customer_ledger.unshift({
          id: `ledg-${Date.now()}`,
          customer_id,
          entry_type: 'RETURN_CREDIT',
          amount: -totalRefund,
          balance_after: customer.outstanding_balance,
          reference_type: 'RETURN',
          reference_id: returnId,
          description: `Credit Note for Return ${returnNumber} (${reason})`,
          created_by: processed_by,
          created_at: nowIso,
        });
      }
    }

    const newReturn: Return = {
      id: returnId,
      return_number: returnNumber,
      sale_id,
      customer_id,
      reason,
      total_refund_amount: totalRefund,
      restock_inventory,
      processed_by,
      created_at: nowIso,
    };

    db._commit((s) => {
      s.movements.unshift(...movements);
    });

    return newReturn;
  },

  /**
   * ADVANCE ORDER STATUS
   * Appends to auditable delivery_timeline without repeating inventory deductions.
   */
  advanceOrderStatus(orderId: string, newStatus: OrderStatus, actor = 'Admin', notes?: string): Order {
    const state = db.getState();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) throw new Error(`Order ${orderId} not found.`);

    const nowIso = new Date().toISOString();
    if (!order.delivery_timeline) order.delivery_timeline = [];
    order.delivery_timeline.push({
      status: newStatus,
      timestamp: nowIso,
      actor,
      notes: notes || `Order advanced to ${newStatus}`,
    });

    order.status = newStatus;
    order.updated_at = nowIso;

    db._commit((s) => {
      const idx = s.orders.findIndex((o) => o.id === orderId);
      if (idx !== -1) s.orders[idx] = order;
    });

    return order;
  },

  /**
   * UPDATE ORDER ITEM PICKING CHECKLIST
   */
  updateOrderItemPicked(orderId: string, orderItemId: string, picked: boolean, actor = 'Warehouse Staff'): { order: Order; item: OrderItem } {
    const state = db.getState();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) throw new Error(`Order ${orderId} not found.`);

    const item = state.order_items.find((oi) => oi.id === orderItemId);
    if (!item) throw new Error(`OrderItem ${orderItemId} not found.`);

    item.picked = picked;
    item.picked_quantity = picked ? item.quantity : 0;

    // Check if order should move to PICKING stage
    if (order.status === 'NEW' || order.status === 'CONFIRMED' || order.status === 'PROCESSING') {
      order.status = 'PICKING';
      order.picked_by = actor;
      order.picked_at = new Date().toISOString();
      if (!order.delivery_timeline) order.delivery_timeline = [];
      order.delivery_timeline.push({
        status: 'PICKING',
        timestamp: new Date().toISOString(),
        actor,
        notes: `Item marked as picked: ${item.variant_id}`,
      });
    }

    db._commit((s) => {
      const oIdx = s.orders.findIndex((o) => o.id === orderId);
      if (oIdx !== -1) s.orders[oIdx] = order;
      const iIdx = s.order_items.findIndex((oi) => oi.id === orderItemId);
      if (iIdx !== -1) s.order_items[iIdx] = item;
    });

    return { order, item };
  },

  /**
   * PACK ORDER
   * Records packaging notes, count, weight, and moves status to PACKED.
   */
  packOrder(
    orderId: string,
    params: {
      package_count: number;
      package_weight_kg?: number;
      packaging_notes?: string;
      packed_by?: string;
    }
  ): Order {
    const state = db.getState();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) throw new Error(`Order ${orderId} not found.`);

    const nowIso = new Date().toISOString();
    order.status = 'PACKED';
    order.package_count = params.package_count;
    order.package_weight_kg = params.package_weight_kg;
    order.packaging_notes = params.packaging_notes;
    order.packed_by = params.packed_by || 'Warehouse Packing Desk';
    order.packed_at = nowIso;
    order.updated_at = nowIso;

    if (!order.delivery_timeline) order.delivery_timeline = [];
    order.delivery_timeline.push({
      status: 'PACKED',
      timestamp: nowIso,
      actor: order.packed_by,
      notes: `Packed into ${params.package_count} package(s)${params.package_weight_kg ? ` (${params.package_weight_kg}kg)` : ''}`,
    });

    db._commit((s) => {
      const idx = s.orders.findIndex((o) => o.id === orderId);
      if (idx !== -1) s.orders[idx] = order;
    });

    return order;
  },

  /**
   * ASSIGN ORDER TO DRIVER / COURIER
   */
  assignOrderDelivery(
    orderId: string,
    params: {
      assigned_to: string;
      assigned_phone: string;
      assigned_vehicle?: string;
      expected_delivery_date?: string;
      notes?: string;
      actor?: string;
    }
  ): Order {
    const state = db.getState();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) throw new Error(`Order ${orderId} not found.`);

    const nowIso = new Date().toISOString();
    order.status = 'ASSIGNED';
    order.assigned_to = params.assigned_to;
    order.assigned_phone = params.assigned_phone;
    order.assigned_vehicle = params.assigned_vehicle;
    order.assigned_at = nowIso;
    order.expected_delivery_date = params.expected_delivery_date || nowIso.split('T')[0];
    order.updated_at = nowIso;

    if (!order.delivery_timeline) order.delivery_timeline = [];
    order.delivery_timeline.push({
      status: 'ASSIGNED',
      timestamp: nowIso,
      actor: params.actor || 'Dispatcher',
      notes: `Assigned to ${params.assigned_to}${params.assigned_vehicle ? ` (${params.assigned_vehicle})` : ''}`,
    });

    db._commit((s) => {
      const idx = s.orders.findIndex((o) => o.id === orderId);
      if (idx !== -1) s.orders[idx] = order;
    });

    return order;
  },

  /**
   * DISPATCH ORDER (OUT FOR DELIVERY)
   */
  dispatchOrder(orderId: string, notes?: string, actor = 'Delivery Dispatch'): Order {
    const state = db.getState();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) throw new Error(`Order ${orderId} not found.`);

    const nowIso = new Date().toISOString();
    order.status = 'OUT_FOR_DELIVERY';
    order.updated_at = nowIso;

    if (!order.delivery_timeline) order.delivery_timeline = [];
    order.delivery_timeline.push({
      status: 'OUT_FOR_DELIVERY',
      timestamp: nowIso,
      actor,
      notes: notes || `Out for delivery with ${order.assigned_to || 'driver'}`,
    });

    db._commit((s) => {
      const idx = s.orders.findIndex((o) => o.id === orderId);
      if (idx !== -1) s.orders[idx] = order;
    });

    return order;
  },

  /**
   * DELIVER ORDER
   */
  deliverOrder(orderId: string, notes?: string, actor = 'Driver'): Order {
    const state = db.getState();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) throw new Error(`Order ${orderId} not found.`);

    const nowIso = new Date().toISOString();
    order.status = 'DELIVERED';
    order.updated_at = nowIso;

    // If payment was pending upon cash delivery, mark completed
    if (order.payment_method === 'CASH' && order.payment_status === 'PENDING') {
      order.payment_status = 'COMPLETED';
    }

    if (!order.delivery_timeline) order.delivery_timeline = [];
    order.delivery_timeline.push({
      status: 'DELIVERED',
      timestamp: nowIso,
      actor,
      notes: notes || 'Package handed over and delivery confirmed.',
    });

    db._commit((s) => {
      const idx = s.orders.findIndex((o) => o.id === orderId);
      if (idx !== -1) s.orders[idx] = order;
    });

    return order;
  },

  /**
   * RECORD FAILED DELIVERY
   * Requires mandatory reason and notes.
   */
  failOrderDelivery(
    orderId: string,
    params: {
      reason: string;
      notes?: string;
      actor?: string;
    }
  ): Order {
    if (!params.reason || !params.reason.trim()) {
      throw new Error('A failure reason is mandatory for logging failed delivery.');
    }

    const state = db.getState();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) throw new Error(`Order ${orderId} not found.`);

    const nowIso = new Date().toISOString();
    order.status = 'FAILED_DELIVERY';
    order.failed_reason = params.reason;
    order.failed_notes = params.notes;
    order.failed_at = nowIso;
    order.updated_at = nowIso;

    if (!order.delivery_timeline) order.delivery_timeline = [];
    order.delivery_timeline.push({
      status: 'FAILED_DELIVERY',
      timestamp: nowIso,
      actor: params.actor || 'Driver',
      notes: `Delivery attempt failed: ${params.reason}${params.notes ? ` — ${params.notes}` : ''}`,
    });

    db._commit((s) => {
      const idx = s.orders.findIndex((o) => o.id === orderId);
      if (idx !== -1) s.orders[idx] = order;
    });

    return order;
  },

  /**
   * RETRY ORDER DELIVERY
   */
  retryOrderDelivery(orderId: string, notes?: string, actor = 'Operations Admin'): Order {
    const state = db.getState();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) throw new Error(`Order ${orderId} not found.`);

    const nowIso = new Date().toISOString();
    order.status = order.assigned_to ? 'ASSIGNED' : 'READY_FOR_DISPATCH';
    order.updated_at = nowIso;

    if (!order.delivery_timeline) order.delivery_timeline = [];
    order.delivery_timeline.push({
      status: order.status,
      timestamp: nowIso,
      actor,
      notes: notes || 'Delivery rescheduled for next dispatch cycle.',
    });

    db._commit((s) => {
      const idx = s.orders.findIndex((o) => o.id === orderId);
      if (idx !== -1) s.orders[idx] = order;
    });

    return order;
  },

  /**
   * CANCEL ORDER WITH ATOMIC INVENTORY RESTORATION
   * Restores inventory without double deductions or leaks.
   */
  cancelOrder(orderId: string, reason: string, cancelledBy = 'Admin'): Order {
    if (!reason || !reason.trim()) {
      throw new Error('Cancellation requires an explicit reason.');
    }

    const state = db.getState();
    const order = state.orders.find((o) => o.id === orderId);
    if (!order) throw new Error(`Order ${orderId} not found.`);

    if (order.status === 'CANCELLED') {
      throw new Error('Order is already cancelled.');
    }

    const nowIso = new Date().toISOString();
    order.status = 'CANCELLED';
    order.cancellation_reason = reason;
    order.cancelled_by = cancelledBy;
    order.cancelled_at = nowIso;
    order.updated_at = nowIso;

    if (!order.delivery_timeline) order.delivery_timeline = [];
    order.delivery_timeline.push({
      status: 'CANCELLED',
      timestamp: nowIso,
      actor: cancelledBy,
      notes: `Order cancelled: ${reason}. Inventory restored to stock.`,
    });

    // Restore stock for items
    const items = state.order_items.filter((oi) => oi.order_id === orderId);
    const restorationMovements: InventoryMovement[] = [];

    items.forEach((item, idx) => {
      const inv = state.inventory.find((i) => i.variant_id === item.variant_id);
      const variant = state.variants.find((v) => v.id === item.variant_id);
      if (inv && variant) {
        inv.on_hand_qty += item.quantity;
        inv.available_qty = inv.on_hand_qty - inv.reserved_qty;
        inv.updated_at = nowIso;

        restorationMovements.push({
          id: `mov-cancel-${Date.now()}-${idx}`,
          variant_id: item.variant_id,
          movement_type: 'RETURN_RESTOCK',
          quantity_delta: item.quantity,
          unit_cost: variant.purchase_cost,
          reference_type: 'ORDER',
          reference_id: orderId,
          reason: `Stock restored upon cancellation of Order ${order.order_number}: ${reason}`,
          created_by: cancelledBy,
          created_at: nowIso,
        });
      }
    });

    db._commit((s) => {
      const idx = s.orders.findIndex((o) => o.id === orderId);
      if (idx !== -1) s.orders[idx] = order;
      s.movements.unshift(...restorationMovements);
    });

    return order;
  },

  /**
   * CREATE ORDER SHIPMENT & ASSIGN AWB VIA SHIPPING PROVIDER
   */
  async createOrderShipment(params: {
    orderId: string;
    courier_id: string;
    courier_name: string;
    provider?: 'SHIPROCKET' | 'DELHIVERY' | 'MOCK';
    packages: ShipmentPackage[];
    total_weight_kg: number;
    shipping_cost: number;
    pickup_location?: string;
    actor?: string;
  }): Promise<{ order: Order; shipment: Shipment }> {
    const order = db.getOrderById(params.orderId);
    if (!order) throw new Error(`Order ${params.orderId} not found.`);
    if (order.status === 'CANCELLED') throw new Error(`Cannot ship cancelled order.`);

    const customer = db.getCustomers().find((c) => c.id === order.customer_id);
    const address = order.shipping_address;
    const providerId = params.provider || 'SHIPROCKET';

    // Call shippingService
    const creationResult = await shippingService.createShipment(
      {
        order_id: order.id,
        order_number: order.order_number,
        customer_name: customer?.full_name || 'Valued Customer',
        customer_phone: customer?.phone || '+91 98000 00000',
        customer_email: customer?.email,
        shipping_address: address?.address_line || 'Delivery Address',
        city: address?.city || 'Hyderabad',
        state: address?.state || 'Telangana',
        pincode: address?.pincode || '500001',
        origin_pincode: '503001',
        pickup_location_name: params.pickup_location || 'SNS Central Mill & Warehouse',
        courier_id: params.courier_id,
        courier_name: params.courier_name,
        packages: params.packages,
        total_weight_kg: params.total_weight_kg,
        payment_type: order.payment_method === 'CASH' ? 'COD' : 'PREPAID',
        cod_amount: order.payment_method === 'CASH' ? order.total_amount : undefined,
        order_subtotal: order.total_amount,
        order_total: order.total_amount,
      },
      providerId
    );

    const nowIso = new Date().toISOString();
    const shipmentId = `shp-${Date.now()}`;
    const shipment: Shipment = {
      id: shipmentId,
      order_id: order.id,
      order_number: order.order_number,
      provider: providerId,
      courier_name: params.courier_name,
      courier_id: params.courier_id,
      awb: creationResult.awb,
      provider_order_id: creationResult.provider_order_id,
      provider_shipment_id: creationResult.provider_shipment_id,
      status: 'AWB_ASSIGNED',
      packages: params.packages,
      total_weight_kg: params.total_weight_kg,
      shipping_cost: params.shipping_cost,
      customer_shipping_charge: order.shipping_cost || 0,
      payment_type: order.payment_method === 'CASH' ? 'COD' : 'PREPAID',
      cod_amount: order.payment_method === 'CASH' ? order.total_amount : undefined,
      cod_status: order.payment_method === 'CASH' ? 'PENDING' : undefined,
      pickup_location: params.pickup_location || 'SNS Central Mill & Warehouse',
      label_url: creationResult.label_url,
      manifest_url: creationResult.manifest_url,
      tracking_url: creationResult.tracking_url,
      expected_delivery_date: creationResult.expected_delivery_date,
      created_at: nowIso,
      updated_at: nowIso,
    };

    db.saveShipment(shipment);

    // Initial tracking events
    if (creationResult.initial_events) {
      creationResult.initial_events.forEach((ev) => {
        db.addTrackingEvent({
          ...ev,
          shipment_id: shipmentId,
        });
      });
    }

    // Update order
    const updatedOrder = db.updateOrder(order.id, {
      status: 'READY_FOR_DISPATCH',
      fulfillment_status: 'READY_TO_SHIP',
      shipment_status: 'AWB_ASSIGNED',
      shipping_provider: providerId,
      courier_name: params.courier_name,
      courier_id: params.courier_id,
      awb: creationResult.awb,
      shipment_id: shipmentId,
      shipping_cost: params.shipping_cost,
      package_count: params.packages.length,
      package_weight_kg: params.total_weight_kg,
    });

    const timeline = updatedOrder.delivery_timeline ? [...updatedOrder.delivery_timeline] : [];
    timeline.push({
      status: 'READY_FOR_DISPATCH',
      timestamp: nowIso,
      actor: params.actor || 'Logistics Coordinator',
      notes: `Shipment created via ${providerId} (${params.courier_name}). AWB: ${creationResult.awb}`,
    });
    db.updateOrder(order.id, { delivery_timeline: timeline });

    return { order: updatedOrder, shipment };
  },

  /**
   * SCHEDULE SHIPMENT PICKUP
   */
  async scheduleShipmentPickup(params: {
    shipmentId: string;
    pickupDate?: string;
    actor?: string;
  }): Promise<{ shipment: Shipment; manifestNumber: string }> {
    const shipment = db.getShipmentById(params.shipmentId);
    if (!shipment) throw new Error(`Shipment ${params.shipmentId} not found.`);

    const pickupRes = await shippingService.schedulePickup(
      {
        shipment_id: shipment.id,
        awb: shipment.awb,
        courier_name: shipment.courier_name,
        pickup_location: shipment.pickup_location,
        pickup_date: params.pickupDate || new Date().toISOString().split('T')[0],
        package_count: shipment.packages.length,
        total_weight_kg: shipment.total_weight_kg,
      },
      shipment.provider
    );

    const nowIso = new Date().toISOString();
    const updatedShipment = db.updateShipment(shipment.id, {
      status: 'PICKUP_SCHEDULED',
      pickup_scheduled_at: nowIso,
      manifest_url: pickupRes.manifest_url,
    });

    db.addTrackingEvent({
      id: `ev-${Date.now()}`,
      shipment_id: shipment.id,
      awb: shipment.awb,
      timestamp: nowIso,
      status: 'PICKUP_SCHEDULED',
      location: shipment.pickup_location,
      activity: `Pickup scheduled for ${pickupRes.scheduled_date} (${pickupRes.pickup_time_slot}). Manifest ${pickupRes.manifest_number}.`,
      source: 'SHIPPING_SERVICE',
    });

    const order = db.getOrderById(shipment.order_id);
    if (order) {
      const timeline = order.delivery_timeline ? [...order.delivery_timeline] : [];
      timeline.push({
        status: order.status,
        timestamp: nowIso,
        actor: params.actor || 'Logistics Coordinator',
        notes: `Pickup scheduled with ${shipment.courier_name}. Manifest #${pickupRes.manifest_number}`,
      });
      db.updateOrder(order.id, {
        shipment_status: 'PICKUP_SCHEDULED',
        delivery_timeline: timeline,
      });
    }

    return { shipment: updatedShipment, manifestNumber: pickupRes.manifest_number };
  },

  /**
   * RECORD SHIPMENT TRACKING EVENT (DISPATCH / IN TRANSIT / DELIVERED)
   */
  recordShipmentTracking(params: {
    awb: string;
    status: ShipmentStatus;
    location: string;
    activity: string;
    source?: string;
    actor?: string;
  }): { shipment?: Shipment; order?: Order } {
    const shipments = db.getShipments();
    const shipment = shipments.find((s) => s.awb === params.awb);
    const nowIso = new Date().toISOString();

    db.addTrackingEvent({
      id: `ev-${Date.now()}`,
      shipment_id: shipment?.id || '',
      awb: params.awb,
      timestamp: nowIso,
      status: params.status,
      location: params.location,
      activity: params.activity,
      source: params.source || 'CARRIER_SCAN',
    });

    if (shipment) {
      const updates: Partial<Shipment> = {
        status: params.status,
      };
      if (params.status === 'DELIVERED') {
        updates.delivered_at = nowIso;
        if (shipment.payment_type === 'COD') {
          updates.cod_status = 'COLLECTED';
        }
      }
      const updatedShipment = db.updateShipment(shipment.id, updates);

      const order = db.getOrderById(shipment.order_id);
      if (order) {
        let newOrderStatus: OrderStatus = order.status;
        if (params.status === 'DELIVERED') newOrderStatus = 'DELIVERED';
        else if (params.status === 'OUT_FOR_DELIVERY') newOrderStatus = 'OUT_FOR_DELIVERY';
        else if (params.status === 'PICKED_UP' || params.status === 'IN_TRANSIT') newOrderStatus = 'OUT_FOR_DELIVERY';
        else if (params.status === 'NDR') newOrderStatus = 'FAILED_DELIVERY';

        const timeline = order.delivery_timeline ? [...order.delivery_timeline] : [];
        timeline.push({
          status: newOrderStatus,
          timestamp: nowIso,
          actor: params.actor || 'Tracking Update',
          notes: `[${params.status}] ${params.location}: ${params.activity}`,
        });

        const updatedOrder = db.updateOrder(order.id, {
          status: newOrderStatus,
          shipment_status: params.status,
          delivery_timeline: timeline,
        });

        return { shipment: updatedShipment, order: updatedOrder };
      }
      return { shipment: updatedShipment };
    }

    return {};
  },

  /**
   * HANDLE SHIPMENT NDR (NON-DELIVERY REPORT)
   */
  handleShipmentNDR(params: {
    shipmentId: string;
    reason: string;
    internalNotes?: string;
    actor?: string;
  }): { shipment: Shipment; exception: ShipmentException } {
    const shipment = db.getShipmentById(params.shipmentId);
    if (!shipment) throw new Error(`Shipment ${params.shipmentId} not found.`);

    const nowIso = new Date().toISOString();
    const updatedShipment = db.updateShipment(shipment.id, {
      status: 'NDR',
    });

    const exceptionId = `ex-${Date.now()}`;
    const exception: ShipmentException = {
      id: exceptionId,
      shipment_id: shipment.id,
      order_id: shipment.order_id,
      order_number: shipment.order_number,
      awb: shipment.awb,
      exception_type: 'NDR',
      attempt_count: 1,
      last_attempt_date: nowIso,
      reason: params.reason,
      customer_action_status: 'PENDING_CONTACT',
      internal_notes: params.internalNotes,
      created_at: nowIso,
      updated_at: nowIso,
    };
    db.saveException(exception);

    db.addTrackingEvent({
      id: `ev-${Date.now()}`,
      shipment_id: shipment.id,
      awb: shipment.awb,
      timestamp: nowIso,
      status: 'NDR',
      location: 'Destination Delivery Hub',
      activity: `Non-Delivery Report logged. Reason: ${params.reason}`,
      source: 'CARRIER_EXCEPTION_FEED',
    });

    const order = db.getOrderById(shipment.order_id);
    if (order) {
      const timeline = order.delivery_timeline ? [...order.delivery_timeline] : [];
      timeline.push({
        status: 'FAILED_DELIVERY',
        timestamp: nowIso,
        actor: params.actor || 'Carrier NDR Gateway',
        notes: `NDR Exception: ${params.reason}. Action required.`,
      });
      db.updateOrder(order.id, {
        status: 'FAILED_DELIVERY',
        shipment_status: 'NDR',
        failed_reason: params.reason,
        delivery_timeline: timeline,
      });
    }

    return { shipment: updatedShipment, exception };
  },

  /**
   * RESOLVE NDR EXCEPTION & RETRY DELIVERY
   */
  resolveNDRException(params: {
    exceptionId: string;
    resolutionAction: 'REATTEMPT_REQUESTED' | 'CUSTOMER_CONTACTED' | 'RTO_REQUESTED';
    notes?: string;
    actor?: string;
  }): { exception: ShipmentException; shipment?: Shipment } {
    const exceptions = db.getShipmentExceptions();
    const exception = exceptions.find((e) => e.id === params.exceptionId);
    if (!exception) throw new Error(`Exception ${params.exceptionId} not found.`);

    const nowIso = new Date().toISOString();
    const updatedException = db.updateException(exception.id, {
      customer_action_status: params.resolutionAction,
      internal_notes: params.notes || exception.internal_notes,
      attempt_count: exception.attempt_count + (params.resolutionAction === 'REATTEMPT_REQUESTED' ? 1 : 0),
    });

    const shipment = db.getShipmentById(exception.shipment_id);
    if (shipment) {
      const newStatus: ShipmentStatus = params.resolutionAction === 'RTO_REQUESTED' ? 'RTO' : 'IN_TRANSIT';
      const updatedShipment = db.updateShipment(shipment.id, { status: newStatus });

      db.addTrackingEvent({
        id: `ev-${Date.now()}`,
        shipment_id: shipment.id,
        awb: shipment.awb,
        timestamp: nowIso,
        status: newStatus,
        location: 'Destination Delivery Hub',
        activity: `NDR action executed: ${params.resolutionAction}. Carrier reattempt scheduled.`,
        source: 'ADMIN_OPERATIONS',
      });

      const order = db.getOrderById(shipment.order_id);
      if (order) {
        const timeline = order.delivery_timeline ? [...order.delivery_timeline] : [];
        timeline.push({
          status: newStatus === 'RTO' ? 'FAILED_DELIVERY' : 'OUT_FOR_DELIVERY',
          timestamp: nowIso,
          actor: params.actor || 'Admin',
          notes: `NDR resolved: ${params.resolutionAction}. ${params.notes || ''}`,
        });
        db.updateOrder(order.id, {
          status: newStatus === 'RTO' ? 'FAILED_DELIVERY' : 'OUT_FOR_DELIVERY',
          shipment_status: newStatus,
          delivery_timeline: timeline,
        });
      }

      return { exception: updatedException, shipment: updatedShipment };
    }

    return { exception: updatedException };
  },

  /**
   * PROCESS RETURN / RTO QUALITY CONTROL & RESTOCK
   * Restocks inventory only when condition is GOOD/SELLABLE.
   */
  processReturnQC(params: {
    orderId: string;
    qc_condition: 'GOOD' | 'DAMAGED' | 'OPENED' | 'UNSELLABLE';
    restock: boolean;
    inspector?: string;
    notes?: string;
  }): { returnRecord: ReturnRecord; restoredMovements: InventoryMovement[] } {
    const order = db.getOrderById(params.orderId);
    if (!order) throw new Error(`Order ${params.orderId} not found.`);

    const state = db.getState();
    const nowIso = new Date().toISOString();
    const restoredMovements: InventoryMovement[] = [];
    const inspectorName = params.inspector || 'QC Warehouse Inspector';

    // If restock is permitted and goods are intact, restore inventory atomically
    if (params.restock && params.qc_condition === 'GOOD') {
      const items = state.order_items.filter((oi) => oi.order_id === order.id);
      items.forEach((item, idx) => {
        const inv = state.inventory.find((i) => i.variant_id === item.variant_id);
        const variant = state.variants.find((v) => v.id === item.variant_id);
        if (inv && variant) {
          inv.on_hand_qty += item.quantity;
          inv.available_qty = inv.on_hand_qty - inv.reserved_qty;
          inv.updated_at = nowIso;

          restoredMovements.push({
            id: `mov-qc-restock-${Date.now()}-${idx}`,
            variant_id: item.variant_id,
            movement_type: 'RETURN_RESTOCK',
            quantity_delta: item.quantity,
            unit_cost: variant.purchase_cost,
            reference_type: 'RETURN',
            reference_id: order.id,
            reason: `Return QC Approved (Condition: GOOD). Stock restored to warehouse inventory.`,
            created_by: inspectorName,
            created_at: nowIso,
          });
        }
      });

      db._commit((s) => {
        s.movements.unshift(...restoredMovements);
      });
    }

    const returnId = `ret-${Date.now()}`;
    const returnRecord: ReturnRecord = {
      id: returnId,
      order_id: order.id,
      order_number: order.order_number,
      shipment_id: order.shipment_id,
      status: params.restock && params.qc_condition === 'GOOD' ? 'RESTOCKED' : 'QC_COMPLETED',
      qc_condition: params.qc_condition,
      restocked: params.restock && params.qc_condition === 'GOOD',
      reason: params.notes || `QC completed with condition: ${params.qc_condition}`,
      refund_amount: order.total_amount,
      created_at: nowIso,
      updated_at: nowIso,
    };
    db.saveReturnRecord(returnRecord);

    const timeline = order.delivery_timeline ? [...order.delivery_timeline] : [];
    timeline.push({
      status: 'RETURNED',
      timestamp: nowIso,
      actor: inspectorName,
      notes: `QC Inspection: ${params.qc_condition}. Restocked: ${returnRecord.restocked ? 'YES (+stock)' : 'NO (damaged/unsellable)'}`,
    });

    db.updateOrder(order.id, {
      status: 'RETURNED',
      fulfillment_status: 'UNFULFILLED',
      shipment_status: 'RTO',
      delivery_timeline: timeline,
    });

    return { returnRecord, restoredMovements };
  },
};
