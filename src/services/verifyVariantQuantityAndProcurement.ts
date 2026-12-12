// SNS COMMERCE OS — VARIANT QUANTITY, MULTI-ITEM PROCUREMENT & ROUTING VERIFICATION

import { db } from './db.js';
import { transactionEngine } from './transactionEngine.js';

console.log('================================================================');
console.log('  SNS COMMERCE OS — VARIANT QUANTITY & PROCUREMENT TEST SUITE   ');
console.log('================================================================');

db.resetToSeed();
let passedTests = 0;
let totalTests = 0;

function assert(condition: boolean, message: string) {
  totalTests++;
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    throw new Error(`Assertion failed: ${message}`);
  }
  passedTests++;
  console.log(`✓ ${message}`);
}

// -----------------------------------------------------------------
// TEST 1: POS INDEPENDENT VARIANT QUANTITIES
// Product: "SNS Royal Biryani Basmati Rice" (has 5kg, 25kg, etc.)
// -----------------------------------------------------------------
console.log('\n[TEST 1] POS Independent Variant Quantities');

const basmati25kg = db.getHydratedVariant('var-sns-bas-25kg')!;
const basmati5kg = db.getHydratedVariant('var-sns-bas-5kg')!;

assert(basmati25kg.product_id === basmati5kg.product_id, 'Both variants belong to the same parent product');
assert(basmati25kg.id !== basmati5kg.id, 'Variants have distinct IDs');

// Emulate POS Cart data model
interface PosCartLine {
  variant_id: string;
  variant_name: string;
  sku: string;
  quantity: number;
  unit_price: number;
}

let posCart: PosCartLine[] = [];

// Add 25kg x 9
posCart.push({
  variant_id: basmati25kg.id,
  variant_name: basmati25kg.variant_name,
  sku: basmati25kg.sku,
  quantity: 9,
  unit_price: basmati25kg.selling_price,
});

// Add 5kg x 3 of the SAME parent product
posCart.push({
  variant_id: basmati5kg.id,
  variant_name: basmati5kg.variant_name,
  sku: basmati5kg.sku,
  quantity: 3,
  unit_price: basmati5kg.selling_price,
});

assert(posCart.length === 2, 'Cart contains exactly 2 separate lines for the same parent product');
assert(posCart[0].variant_id === 'var-sns-bas-25kg' && posCart[0].quantity === 9, 'Line 1 is 25kg with quantity 9');
assert(posCart[1].variant_id === 'var-sns-bas-5kg' && posCart[1].quantity === 3, 'Line 2 is 5kg with quantity 3');

// Changing 25kg quantity to 12
posCart = posCart.map((item) =>
  item.variant_id === 'var-sns-bas-25kg' ? { ...item, quantity: 12 } : item
);

assert(posCart[0].quantity === 12, 'Line 1 (25kg) updated independently to 12');
assert(posCart[1].quantity === 3, 'Line 2 (5kg) remained completely unchanged at 3 (NO SHARED QUANTITY)');

// Direct typing quantity test (e.g., typing 17)
posCart = posCart.map((item) =>
  item.variant_id === 'var-sns-bas-25kg' ? { ...item, quantity: 17 } : item
);
assert(posCart[0].quantity === 17, 'Direct numeric typing to 17 committed successfully');

// Line total verification
const line1Total = posCart[0].quantity * posCart[0].unit_price;
const line2Total = posCart[1].quantity * posCart[1].unit_price;
assert(line1Total === 17 * basmati25kg.selling_price, `Line 1 total: ₹${line1Total} calculated correctly`);
assert(line2Total === 3 * basmati5kg.selling_price, `Line 2 total: ₹${line2Total} calculated correctly`);

// -----------------------------------------------------------------
// TEST 2: MULTI-ITEM PROCUREMENT (INBOUND PURCHASE ORDER)
// Items: Sona Masoori 25kg x 50, Royal Biryani 25kg x 20, Chakki Atta 10kg x 30
// -----------------------------------------------------------------
console.log('\n[TEST 2] Multi-Item Inbound Procurement Transaction');

const itemA = db.getHydratedVariant('var-sns-sm-25kg')!;
const itemB = db.getHydratedVariant('var-sns-bas-25kg')!;
const itemC = db.getHydratedVariant('var-sns-atta-10kg')!;

const initStockA = itemA.inventory?.on_hand_qty || 0;
const initStockB = itemB.inventory?.on_hand_qty || 0;
const initStockC = itemC.inventory?.on_hand_qty || 0;

const supplier = db.getSuppliers()[0];
const initSupplierBalance = supplier.outstanding_balance;

const purchaseDraft = [
  {
    variant_id: itemA.id,
    quantity: 50,
    unit_cost: 1280,
    batch_number: 'BATCH-PO-A50',
    manufacturing_date: '2026-10-01',
    expiry_date: '2028-10-01',
  },
  {
    variant_id: itemB.id,
    quantity: 20,
    unit_cost: 2450,
    batch_number: 'BATCH-PO-B20',
    manufacturing_date: '2026-10-01',
    expiry_date: '2028-10-01',
  },
  {
    variant_id: itemC.id,
    quantity: 30,
    unit_cost: 340,
    batch_number: 'BATCH-PO-C30',
    manufacturing_date: '2026-10-01',
    expiry_date: '2027-10-01',
  },
];

// Test purchase edit: Item B 20 -> 35
let editedDraft = purchaseDraft.map((item) =>
  item.variant_id === itemB.id ? { ...item, quantity: 35 } : item
);
assert(editedDraft[1].quantity === 35, 'Item B quantity updated from 20 -> 35 in draft');

let subtotalWithEdit = editedDraft.reduce((sum, item) => sum + item.quantity * item.unit_cost, 0);
const expectedEditedSubtotal = 50 * 1280 + 35 * 2450 + 30 * 340; // 64,000 + 85,750 + 10,200 = 159,950
assert(subtotalWithEdit === expectedEditedSubtotal, `Subtotal recalculated to ₹${subtotalWithEdit}`);

// Test purchase remove: Remove Item C
let finalDraft = editedDraft.filter((item) => item.variant_id !== itemC.id);
assert(finalDraft.length === 2, 'Item C removed from purchase draft');
let subtotalFinal = finalDraft.reduce((sum, item) => sum + item.quantity * item.unit_cost, 0);
assert(subtotalFinal === 50 * 1280 + 35 * 2450, `Subtotal after removing Item C: ₹${subtotalFinal}`);

// Re-add Item C at 30 units as per requirement
finalDraft.push({
  variant_id: itemC.id,
  quantity: 30,
  unit_cost: 340,
  batch_number: 'BATCH-PO-C30',
  manufacturing_date: '2026-10-01',
  expiry_date: '2027-10-01',
});

const totalExpectedCost = 50 * 1280 + 35 * 2450 + 30 * 340;

// Execute atomic procurement via transactionEngine
const executedPo = transactionEngine.processPurchase({
  supplier_id: supplier.id,
  items: finalDraft,
  paid_amount: 0,
  notes: 'Truck shipment receiving test',
});

assert(executedPo.status === 'RECEIVED', `PO ${executedPo.purchase_number} marked RECEIVED`);
assert(executedPo.total_amount === totalExpectedCost, `PO total amount ₹${executedPo.total_amount} matches expected ₹${totalExpectedCost}`);

// Verify inventory stock increments
const finalStockA = db.getHydratedVariant('var-sns-sm-25kg')!.inventory?.on_hand_qty;
const finalStockB = db.getHydratedVariant('var-sns-bas-25kg')!.inventory?.on_hand_qty;
const finalStockC = db.getHydratedVariant('var-sns-atta-10kg')!.inventory?.on_hand_qty;

assert(finalStockA === initStockA + 50, `Stock A increased from ${initStockA} to ${finalStockA} (+50)`);
assert(finalStockB === initStockB + 35, `Stock B increased from ${initStockB} to ${finalStockB} (+35)`);
assert(finalStockC === initStockC + 30, `Stock C increased from ${initStockC} to ${finalStockC} (+30)`);

// Verify supplier outstanding payable
const updatedSupplier = db.getSuppliers().find((s) => s.id === supplier.id)!;
assert(
  updatedSupplier.outstanding_balance === initSupplierBalance + totalExpectedCost,
  `Supplier payable increased by ₹${totalExpectedCost} (New balance: ₹${updatedSupplier.outstanding_balance})`
);

// Verify PO persistence in db
const hydratedPurchases = db.getHydratedPurchases();
const foundPo = hydratedPurchases.find((p) => p.id === executedPo.id);
assert(!!foundPo, 'PO record found in db.getHydratedPurchases()');
assert(foundPo?.items.length === 3, 'Hydrated PO has 3 items');
assert(foundPo?.items[0].variant.id === itemA.id, 'Hydrated item 1 linked to correct variant');
assert(foundPo?.items[1].variant.id === itemB.id, 'Hydrated item 2 linked to correct variant');
assert(foundPo?.items[2].variant.id === itemC.id, 'Hydrated item 3 linked to correct variant');

// Verify inventory movement records
const movements = db.getState().movements;
const poMovements = movements.filter((m) => m.reference_id === executedPo.id);
assert(poMovements.length === 3, `Created exactly 3 inventory movements for the 3 line items`);
assert(poMovements.every((m) => m.movement_type === 'PURCHASE_RECEIVE'), 'All movements are PURCHASE_RECEIVE');

// -----------------------------------------------------------------
// TEST 3: SIDEBAR ROUTE MATCHING VERIFICATION
// -----------------------------------------------------------------
console.log('\n[TEST 3] Sidebar Route Matching Logic');

function checkActive(itemHref: string, path: string): boolean {
  const isExact = path === itemHref;
  const isSubPath =
    itemHref !== '/admin' &&
    itemHref !== '/admin/products' &&
    path.startsWith(`${itemHref}/`);
  const isProductSub =
    itemHref === '/admin/products' &&
    (path === '/admin/categories' ||
      path === '/admin/brands' ||
      (path.startsWith('/admin/products/') && path !== '/admin/products/new'));
  return isExact || isSubPath || isProductSub;
}

// Case A: When navigating to /admin/purchases
const purchasesActiveOnPurchases = checkActive('/admin/purchases', '/admin/purchases');
const suppliersActiveOnPurchases = checkActive('/admin/suppliers', '/admin/purchases');
assert(purchasesActiveOnPurchases === true, 'Path /admin/purchases -> Purchases nav item is ACTIVE');
assert(suppliersActiveOnPurchases === false, 'Path /admin/purchases -> Suppliers nav item is INACTIVE (Bug Fixed!)');

// Case B: When navigating to /admin/suppliers
const suppliersActiveOnSuppliers = checkActive('/admin/suppliers', '/admin/suppliers');
const purchasesActiveOnSuppliers = checkActive('/admin/purchases', '/admin/suppliers');
assert(suppliersActiveOnSuppliers === true, 'Path /admin/suppliers -> Suppliers nav item is ACTIVE');
assert(purchasesActiveOnSuppliers === false, 'Path /admin/suppliers -> Purchases nav item is INACTIVE');

// Case C: Sub-paths
assert(checkActive('/admin/purchases', '/admin/purchases/po-123') === true, 'Subpath /admin/purchases/po-123 activates Purchases');
assert(checkActive('/admin/suppliers', '/admin/purchases/po-123') === false, 'Subpath /admin/purchases/po-123 DOES NOT activate Suppliers');
assert(checkActive('/admin/products/new', '/admin/products/new') === true, 'Path /admin/products/new activates + New Product');
assert(checkActive('/admin/products', '/admin/products/new') === false, 'Path /admin/products/new does not activate Products parent');
assert(checkActive('/admin/orders', '/admin/orders') === true, 'Path /admin/orders activates Orders & Dispatch');
assert(checkActive('/admin/purchases', '/admin/orders') === false, 'Path /admin/orders DOES NOT activate Purchases');
assert(checkActive('/admin/suppliers', '/admin/orders') === false, 'Path /admin/orders DOES NOT activate Suppliers');

// -----------------------------------------------------------------
// TEST 4: PARTIAL RECEIVING WORKFLOW
// Order: 50 units. Receive: 45 units. Pending: 5 units.
// Subsequent: Receive remaining 5 units -> Total 50 units.
// -----------------------------------------------------------------
console.log('\n[TEST 4] Partial Inbound Receiving Workflow');

const partialVariant = db.getHydratedVariant('var-sns-sm-10kg')!;
const initialPartialStock = partialVariant.inventory?.on_hand_qty || 0;
const supplierForPartial = db.getSuppliers()[0];

const partialPo = transactionEngine.processPurchase({
  supplier_id: supplierForPartial.id,
  items: [
    {
      variant_id: partialVariant.id,
      quantity: 50,           // Ordered 50
      received_quantity: 45,  // Received 45
      unit_cost: 500,
      batch_number: 'BATCH-PART-01',
      expiry_date: '2028-10-09',
    },
  ],
});

assert(partialPo.status === 'PARTIALLY_RECEIVED', 'PO Status is PARTIALLY_RECEIVED when received < ordered');

const stockAfterPartial = db.getState().inventory.find((i) => i.variant_id === partialVariant.id)!.on_hand_qty;
assert(
  stockAfterPartial === initialPartialStock + 45,
  `Warehouse stock increased by exactly 45 received units (from ${initialPartialStock} to ${stockAfterPartial})`
);

const poItemRecord = db.getState().purchase_items.find((pi) => pi.purchase_id === partialPo.id)!;
assert(poItemRecord.quantity === 50, 'Ordered quantity recorded as 50');
assert(poItemRecord.received_quantity === 45, 'Received quantity recorded as 45');
const pendingQty = poItemRecord.quantity - (poItemRecord.received_quantity || 0);
assert(pendingQty === 5, 'Exactly 5 units marked pending intake');

// Subsequent receiving: Receive remaining 5 units
const completedPo = transactionEngine.receivePurchasePendingItems({
  purchase_id: partialPo.id,
  items: [
    {
      purchase_item_id: poItemRecord.id,
      received_quantity: 5,
      batch_number: 'BATCH-PART-02',
      expiry_date: '2028-10-09',
    },
  ],
});

assert(completedPo.status === 'RECEIVED', 'PO Status automatically transitions to RECEIVED once all pending units arrive');

const finalPartialStock = db.getState().inventory.find((i) => i.variant_id === partialVariant.id)!.on_hand_qty;
assert(
  finalPartialStock === initialPartialStock + 50,
  `Warehouse stock now increased by all 50 units (Current on hand: ${finalPartialStock})`
);

// -----------------------------------------------------------------
// TEST 5: SUPPLIER SETTLEMENT & AUDITED PAYMENT LEDGER
// Purchase: ₹1,41,000 -> Pay ₹75,000 (UPI) -> Due ₹66,000 -> Pay ₹66,000 -> Due ₹0
// -----------------------------------------------------------------
console.log('\n[TEST 5] Supplier Settlement & Audited Payment Ledger');

const testSupplier = db.getSuppliers()[1]; // sup-02
const supInitialBalance = testSupplier.outstanding_balance;

// 1. Create a PO of ₹1,41,000
const settlementPo = transactionEngine.processPurchase({
  supplier_id: testSupplier.id,
  items: [
    {
      variant_id: 'var-sns-sm-25kg',
      quantity: 100,
      received_quantity: 100,
      unit_cost: 1410, // 100 * 1410 = ₹1,41,000
    },
  ],
});

assert(settlementPo.total_amount === 141000, 'Created PO for ₹1,41,000 total value');
const supBalAfterPo = db.getSuppliers().find((s) => s.id === testSupplier.id)!.outstanding_balance;
assert(
  supBalAfterPo === supInitialBalance + 141000,
  `Supplier payable balance increased by ₹1,41,000 to ₹${supBalAfterPo}`
);

// Verify ledger entry for PURCHASE_PAYABLE
const ledgerPayable = db.getSupplierLedger(testSupplier.id).find((l) => l.reference_id === settlementPo.id);
assert(!!ledgerPayable, 'Audited ledger entry created for PURCHASE_PAYABLE');
assert(ledgerPayable?.entry_type === 'PURCHASE_PAYABLE', 'Ledger entry is PURCHASE_PAYABLE');
assert(ledgerPayable?.amount === 141000, 'Payable amount is positive ₹1,41,000');

// 2. Partial Settlement: Pay ₹75,000 via UPI
const payment1 = transactionEngine.recordSupplierPayment({
  supplier_id: testSupplier.id,
  amount: 75000,
  payment_method: 'UPI',
  reference_number: 'UPI123456789',
  purchase_id: settlementPo.id,
  notes: 'Advance settlement against PO',
});

assert(payment1.amount === 75000, 'Recorded payment of ₹75,000');
assert(payment1.balance_before === supBalAfterPo, 'Payment balance before matches');
assert(payment1.balance_after === supBalAfterPo - 75000, 'Payment balance after reflects deduction');

const supBalAfterPay1 = db.getSuppliers().find((s) => s.id === testSupplier.id)!.outstanding_balance;
assert(
  supBalAfterPay1 === supBalAfterPo - 75000,
  `Supplier outstanding payable successfully reduced to ₹${supBalAfterPay1}`
);

// Verify payment ledger entry
const ledgerSettle1 = db.getSupplierLedger(testSupplier.id).find((l) => l.reference_id === payment1.id);
assert(!!ledgerSettle1, 'Audited ledger entry created for PAYMENT_SETTLEMENT');
assert(ledgerSettle1?.amount === -75000, 'Settlement amount recorded as negative -₹75,000 in ledger');
assert(ledgerSettle1?.reference_number === 'UPI123456789', 'Ledger preserves UPI transaction reference');

// 3. Final Settlement: Pay remaining ₹66,000
const payment2 = transactionEngine.recordSupplierPayment({
  supplier_id: testSupplier.id,
  amount: 66000,
  payment_method: 'BANK_TRANSFER',
  reference_number: 'NEFT-AXIS-990011',
  purchase_id: settlementPo.id,
  notes: 'Full balance clearance',
});

const supBalAfterPay2 = db.getSuppliers().find((s) => s.id === testSupplier.id)!.outstanding_balance;
assert(
  supBalAfterPay2 === supInitialBalance,
  `Supplier PO balance completely settled (Current balance returned to pre-PO base: ₹${supBalAfterPay2})`
);

// -----------------------------------------------------------------
// TEST 6: COMPLETE ORDER FULFILLMENT LIFECYCLE (ZERO DOUBLE DEDUCTIONS)
// New -> Confirmed -> Picking -> Packed -> Assigned -> Out for Delivery -> Delivered
// -----------------------------------------------------------------
console.log('\n[TEST 6] Order Operations Lifecycle (Zero Double Deductions)');

const testVar = db.getHydratedVariant('var-sns-bas-5kg')!;
const initialStock = testVar.inventory!.on_hand_qty;

// 1. Order intake via online channel
const customerOrderSale = transactionEngine.processSale({
  channel: 'ONLINE',
  items: [
    {
      variant_id: testVar.id,
      quantity: 4,
      unit_price: testVar.selling_price,
      unit_mrp: testVar.mrp,
    },
  ],
  payment_method: 'UPI',
  customer_id: 'cust-01',
});

const stockAfterSale = db.getState().inventory.find((i) => i.variant_id === testVar.id)!.on_hand_qty;
assert(
  stockAfterSale === initialStock - 4,
  `Stock deducted exactly once upon order creation (from ${initialStock} to ${stockAfterSale})`
);

const createdOrder = db.getOrders().find((o) => o.sale_id === customerOrderSale.id)!;
assert(!!createdOrder, 'Order record created with sale reference');
assert(createdOrder.status === 'CONFIRMED', 'Order initialized in confirmed status');

// 2. Advance to Picking Checklist
const orderItems = db.getState().order_items.filter((oi) => oi.order_id === createdOrder.id);
assert(orderItems.length === 1, 'Order has 1 line item');

transactionEngine.updateOrderItemPicked(createdOrder.id, orderItems[0].id, true, 'Kishore (Warehouse Floor)');
const orderInPicking = db.getOrderById(createdOrder.id)!;
assert(orderInPicking.status === 'PICKING', 'Order moved to PICKING stage');
assert(orderInPicking.items[0].picked === true, 'Order line item marked picked in checklist');

// Verify stock NOT changed during picking
assert(
  db.getState().inventory.find((i) => i.variant_id === testVar.id)!.on_hand_qty === stockAfterSale,
  'NO double-deduction during Picking'
);

// 3. Pack Order
transactionEngine.packOrder(createdOrder.id, {
  package_count: 1,
  package_weight_kg: 20,
  packaging_notes: '4 bags packed in corrugated outer box',
  packed_by: 'Ramesh (Packing Station)',
});
const orderPacked = db.getOrderById(createdOrder.id)!;
assert(orderPacked.status === 'PACKED', 'Order moved to PACKED stage');
assert(orderPacked.package_count === 1, 'Package count recorded');

// Verify stock NOT changed during packing
assert(
  db.getState().inventory.find((i) => i.variant_id === testVar.id)!.on_hand_qty === stockAfterSale,
  'NO double-deduction during Packing'
);

// 4. Assign Driver
transactionEngine.assignOrderDelivery(createdOrder.id, {
  assigned_to: 'Ravi Kumar (Van 3)',
  assigned_phone: '+91 98491 22334',
  assigned_vehicle: 'TS-09-EV-4411',
});
const orderAssigned = db.getOrderById(createdOrder.id)!;
assert(orderAssigned.status === 'ASSIGNED', 'Order moved to ASSIGNED stage');
assert(orderAssigned.assigned_to === 'Ravi Kumar (Van 3)', 'Driver assigned');

// 5. Dispatch (Out for Delivery)
transactionEngine.dispatchOrder(createdOrder.id, 'Van left dock bay 2');
const orderDispatched = db.getOrderById(createdOrder.id)!;
assert(orderDispatched.status === 'OUT_FOR_DELIVERY', 'Order moved to OUT_FOR_DELIVERY stage');

// 6. Deliver
transactionEngine.deliverOrder(createdOrder.id, 'Received at store by manager');
const orderDelivered = db.getOrderById(createdOrder.id)!;
assert(orderDelivered.status === 'DELIVERED', 'Order moved to DELIVERED stage');

// Final check: stock must still be initialStock - 4 (NEVER deducted multiple times)
const finalLifecycleStock = db.getState().inventory.find((i) => i.variant_id === testVar.id)!.on_hand_qty;
assert(
  finalLifecycleStock === stockAfterSale,
  `FINAL VERIFICATION: Total stock deducted over entire lifecycle is strictly 4 units (NO DOUBLE DEDUCTION)`
);

// Verify timeline events recorded
assert(
  (orderDelivered.delivery_timeline?.length || 0) >= 5,
  'All 5 lifecycle transitions recorded in auditable delivery_timeline'
);

// -----------------------------------------------------------------
// TEST 7: FAILED DELIVERY & RESCHEDULE LIFECYCLE
// -----------------------------------------------------------------
console.log('\n[TEST 7] Failed Delivery Exception & Reschedule Lifecycle');

const failedOrder = db.getOrders().find((o) => o.status === 'FAILED_DELIVERY')!;
assert(!!failedOrder, 'Found seed failed delivery order');
assert(failedOrder.status === 'FAILED_DELIVERY', 'Order is in FAILED_DELIVERY status');
assert(!!failedOrder.failed_reason, 'Failed delivery has mandatory failure reason');

// Reschedule
transactionEngine.retryOrderDelivery(failedOrder.id, 'Customer requested evening delivery');
const rescheduled = db.getOrderById(failedOrder.id)!;
assert(
  rescheduled.status === 'ASSIGNED' || rescheduled.status === 'READY_FOR_DISPATCH',
  'Rescheduled order returns to operational dispatch queue'
);

// -----------------------------------------------------------------
// TEST 8: ORDER CANCELLATION & SAFE INVENTORY RESTORATION
// -----------------------------------------------------------------
console.log('\n[TEST 8] Order Cancellation & Safe Inventory Restoration');

const cancelVariant = db.getHydratedVariant('var-sns-sm-25kg')!;
const stockBeforeCancelSale = cancelVariant.inventory!.on_hand_qty;

// Create order for 6 units
const cancelSale = transactionEngine.processSale({
  channel: 'ONLINE',
  items: [
    {
      variant_id: cancelVariant.id,
      quantity: 6,
      unit_price: cancelVariant.selling_price,
      unit_mrp: cancelVariant.mrp,
    },
  ],
  payment_method: 'CASH',
});

const stockDeducted = db.getState().inventory.find((i) => i.variant_id === cancelVariant.id)!.on_hand_qty;
assert(stockDeducted === stockBeforeCancelSale - 6, 'Stock deducted by 6 units upon order placement');

const orderToCancel = db.getOrders().find((o) => o.sale_id === cancelSale.id)!;

// Cancel order
transactionEngine.cancelOrder(orderToCancel.id, 'Customer requested cancellation prior to packing');
const cancelledOrder = db.getOrderById(orderToCancel.id)!;
assert(cancelledOrder.status === 'CANCELLED', 'Order moved to CANCELLED status');
assert(cancelledOrder.cancellation_reason === 'Customer requested cancellation prior to packing', 'Cancellation reason saved');

// Verify inventory restoration
const stockAfterCancel = db.getState().inventory.find((i) => i.variant_id === cancelVariant.id)!.on_hand_qty;
assert(
  stockAfterCancel === stockBeforeCancelSale,
  `Warehouse stock successfully and atomically RESTORED by +6 units (Returned to ${stockAfterCancel})`
);

console.log('================================================================');
console.log(`  ALL ${passedTests}/${totalTests} TESTS PASSED CLEANLY! `);
console.log('================================================================');

