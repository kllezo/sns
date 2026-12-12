// SNS Wholesale Commerce OS — Authoritative Data Repository Layer
// Bridges React UI to Supabase PostgreSQL with graceful local offline fallback.

import { supabase, isLiveSupabaseConfigured } from '../lib/supabase';
import { db } from './db';
import {
  transactionEngine,
  SaleTransactionParams,
  PurchaseTransactionParams,
  ReturnTransactionParams,
} from './transactionEngine';
import {
  HydratedProduct,
  HydratedProductVariant,
  HydratedSale,
  HydratedOrder,
  Customer,
  Supplier,
  InventoryLevel,
  InventoryMovement,
  Batch,
  Sale,
  Purchase,
  Return,
  CustomerLedger,
} from '../types/database';

export const repository = {
  isLive(): boolean {
    return isLiveSupabaseConfigured;
  },

  // 1. PRODUCTS & CATALOG
  async getHydratedProducts(): Promise<HydratedProduct[]> {
    if (!isLiveSupabaseConfigured) {
      return db.getHydratedProducts();
    }

    try {
      const { data: products, error } = await supabase
        .from('products')
        .select(`
          *,
          brand:brands(*),
          category:categories(*),
          subcategory:subcategories(*),
          variants:product_variants(
            *,
            unit:units(*),
            inventory:inventory_levels(*)
          )
        `)
        .eq('is_published', true);

      if (error) throw error;
      return (products as any) || [];
    } catch (err) {
      console.warn('Supabase query failed, falling back to local replica:', err);
      return db.getHydratedProducts();
    }
  },

  async getHydratedVariant(variantId: string): Promise<HydratedProductVariant | undefined> {
    if (!isLiveSupabaseConfigured) {
      return db.getHydratedVariant(variantId);
    }

    try {
      const { data: variant, error } = await supabase
        .from('product_variants')
        .select(`
          *,
          product:products(*),
          unit:units(*),
          inventory:inventory_levels(*),
          active_batches:batches(*)
        `)
        .eq('id', variantId)
        .single();

      if (error) throw error;
      if (!variant) return undefined;

      // Hydrate brand & category
      const { data: brand } = await supabase.from('brands').select('*').eq('id', variant.product.brand_id).single();
      const { data: category } = await supabase.from('categories').select('*').eq('id', variant.product.category_id).single();

      return {
        ...variant,
        brand: brand || { name: 'SNS', slug: 'sns', is_in_house: true },
        category: category || { name: 'Grains', slug: 'grains' },
      } as any;
    } catch (err) {
      console.warn('Supabase variant fetch fallback:', err);
      return db.getHydratedVariant(variantId);
    }
  },

  // 2. UNIFIED SALE TRANSACTION (POS / ONLINE / MANUAL)
  async processSale(params: SaleTransactionParams): Promise<Sale> {
    if (!isLiveSupabaseConfigured) {
      // Execute through local unified transaction engine
      return transactionEngine.processSale(params);
    }

    try {
      const { data, error } = await supabase.rpc('process_sale_transaction_rpc', {
        p_channel: params.channel,
        p_items: params.items,
        p_payment_method: params.payment_method,
        p_customer_id: params.customer_id || null,
        p_processed_by: params.processed_by || null,
        p_discount_amount: params.discount_amount || 0.0,
      });

      if (error) throw error;

      // Fetch the newly created sale
      const { data: saleData } = await supabase
        .from('sales')
        .select('*')
        .eq('id', data.sale_id)
        .single();

      return saleData as Sale;
    } catch (err: any) {
      console.error('Supabase RPC process_sale_transaction_rpc failed:', err);
      // If network fails, provide transactionEngine feedback
      throw new Error(err.message || 'Transaction failed in PostgreSQL.');
    }
  },

  // 3. INWARD PROCUREMENT PURCHASE
  async processPurchase(params: PurchaseTransactionParams): Promise<Purchase> {
    if (!isLiveSupabaseConfigured) {
      return transactionEngine.processPurchase(params);
    }

    try {
      const { data, error } = await supabase.rpc('process_purchase_transaction_rpc', {
        p_supplier_id: params.supplier_id,
        p_items: params.items,
        p_paid_amount: params.paid_amount || 0.0,
        p_notes: params.notes || null,
        p_received_by: params.received_by || null,
      });

      if (error) throw error;

      const { data: purchaseData } = await supabase
        .from('purchases')
        .select('*')
        .eq('id', data.purchase_id)
        .single();

      return purchaseData as Purchase;
    } catch (err: any) {
      console.error('Supabase RPC process_purchase_transaction_rpc failed:', err);
      throw new Error(err.message || 'Inbound procurement failed in PostgreSQL.');
    }
  },

  // 4. CUSTOMER PAYMENT COLLECTION
  async recordCustomerPayment(
    customerId: string,
    amount: number,
    paymentMethod: any,
    notes?: string,
    recordedBy?: string
  ): Promise<CustomerLedger> {
    if (!isLiveSupabaseConfigured) {
      return transactionEngine.recordCustomerPayment(customerId, amount, paymentMethod, notes, recordedBy);
    }

    try {
      const { data, error } = await supabase.rpc('record_customer_payment_rpc', {
        p_customer_id: customerId,
        p_amount: amount,
        p_payment_method: paymentMethod,
        p_reference_notes: notes || null,
        p_recorded_by: recordedBy || null,
      });

      if (error) throw error;

      return {
        id: `ledg-${Date.now()}`,
        customer_id: customerId,
        entry_type: 'PAYMENT_CREDIT',
        amount: -amount,
        balance_after: data.new_balance,
        description: `Payment received via ${paymentMethod}`,
        created_at: new Date().toISOString(),
      };
    } catch (err: any) {
      console.error('Supabase RPC record_customer_payment_rpc failed:', err);
      throw new Error(err.message || 'Payment recording failed.');
    }
  },

  // 5. INVENTORY & VALUATION
  async getInventoryValuation() {
    if (!isLiveSupabaseConfigured) {
      return db.getInventoryValuation();
    }

    try {
      const { data, error } = await supabase
        .from('inventory_valuation_vw')
        .select('*')
        .single();

      if (error) throw error;

      return {
        activeSkus: data.total_active_skus,
        totalPhysicalUnits: Number(data.total_physical_units),
        totalCostValue: Number(data.total_inventory_cost_value),
        totalRetailValue: Number(data.potential_retail_sales_value),
        totalWholesaleValue: Number(data.potential_retail_sales_value) * 0.95,
        potentialGrossMargin: Number(data.potential_gross_profit),
        marginPercentage:
          Number(data.potential_retail_sales_value) > 0
            ? (Number(data.potential_gross_profit) / Number(data.potential_retail_sales_value)) * 100
            : 0,
        lowStockCount: Number(data.low_stock_count),
      };
    } catch (err) {
      console.warn('Valuation view fallback:', err);
      return db.getInventoryValuation();
    }
  },

  async getCommercialHealth() {
    if (!isLiveSupabaseConfigured) {
      return db.getCommercialHealth();
    }

    try {
      const { data, error } = await supabase
        .from('commercial_health_vw')
        .select('*')
        .single();

      if (error) throw error;

      const revenue = Number(data.total_revenue);
      const profit = Number(data.total_gross_profit);

      return {
        totalRevenue: revenue,
        totalCogs: Number(data.total_cogs),
        totalProfit: profit,
        profitMarginPercent: revenue > 0 ? (profit / revenue) * 100 : 0,
        totalTransactions: Number(data.total_transactions),
        totalUnitsSold: Number(data.total_units_sold),
        totalReceivables: Number(data.total_receivables),
        inventoryCostValue: 0,
        lowStockAlerts: 0,
      };
    } catch (err) {
      console.warn('Commercial health view fallback:', err);
      return db.getCommercialHealth();
    }
  },

  // 6. GENERAL LOOKUPS
  getCustomers(): Customer[] {
    return db.getCustomers();
  },

  getCustomerById(id: string): Customer | undefined {
    return db.getCustomerById(id);
  },

  getSuppliers(): Supplier[] {
    return db.getSuppliers();
  },

  getMovements(): InventoryMovement[] {
    return db.getMovements();
  },

  getExpiringBatches() {
    return db.getExpiringBatches();
  },

  getHydratedSales(): HydratedSale[] {
    return db.getHydratedSales();
  },

  getHydratedOrders(): HydratedOrder[] {
    return db.getHydratedOrders();
  },
};
