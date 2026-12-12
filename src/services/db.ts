import {
  Brand,
  Category,
  Subcategory,
  Unit,
  Product,
  ProductVariant,
  Batch,
  InventoryLevel,
  Supplier,
  SupplierPayment,
  SupplierLedger,
  Customer,
  CustomerAddress,
  CustomerLedger,
  Profile,
  Sale,
  SaleItem,
  Order,
  OrderItem,
  InventoryMovement,
  Purchase,
  PurchaseItem,
  HydratedProduct,
  HydratedProductVariant,
  HydratedSale,
  HydratedOrder,
  HydratedPurchase,
  HydratedPurchaseItem,
  Shipment,
  ShipmentPackage,
  ShipmentTrackingEvent,
  ShipmentException,
  ReturnRecord,
  CODSettlement,
  ShippingSettings,
} from '../types/database';
import {
  SEED_PROFILES,
  SEED_BRANDS,
  SEED_CATEGORIES,
  SEED_SUBCATEGORIES,
  SEED_UNITS,
  SEED_PRODUCTS,
  SEED_VARIANTS,
  SEED_INVENTORY_LEVELS,
  SEED_BATCHES,
  SEED_SUPPLIERS,
  SEED_SUPPLIER_PAYMENTS,
  SEED_SUPPLIER_LEDGER,
  SEED_CUSTOMERS,
  SEED_CUSTOMER_ADDRESSES,
  SEED_CUSTOMER_LEDGER,
  SEED_SALES,
  SEED_SALE_ITEMS,
  SEED_ORDERS,
  SEED_ORDER_ITEMS,
  SEED_MOVEMENTS,
  SEED_SHIPMENTS,
  SEED_SHIPMENT_PACKAGES,
  SEED_SHIPMENT_TRACKING_EVENTS,
  SEED_SHIPMENT_EXCEPTIONS,
  SEED_RETURN_RECORDS,
  SEED_COD_SETTLEMENTS,
  SEED_SHIPPING_SETTINGS,
} from '../data/seedData';

const DB_STORAGE_KEY = 'sns_wholesale_db_v1';

export const INITIAL_SEED_PURCHASES: Purchase[] = [
  {
    id: 'po-2026-0031',
    purchase_number: 'PO-2026-0031',
    supplier_id: 'sup-01',
    status: 'RECEIVED',
    total_amount: 64000,
    paid_amount: 64000,
    payment_status: 'COMPLETED',
    notes: 'Paddy harvest batch received into warehouse live stock',
    received_by: 'usr-wh-004',
    received_at: '2026-02-01T10:00:00Z',
    created_at: '2026-02-01T10:00:00Z',
  },
];

export const INITIAL_SEED_PURCHASE_ITEMS: PurchaseItem[] = [
  {
    id: 'pitem-seed-01',
    purchase_id: 'po-2026-0031',
    variant_id: 'var-sns-sm-25kg',
    batch_number: 'SNS-B26-042',
    expiry_date: '2027-11-15',
    quantity: 50,
    received_quantity: 50,
    unit_cost: 1280,
    subtotal: 64000,
  },
];

interface DBState {
  profiles: Profile[];
  brands: Brand[];
  categories: Category[];
  subcategories: Subcategory[];
  units: Unit[];
  products: Product[];
  variants: ProductVariant[];
  inventory: InventoryLevel[];
  batches: Batch[];
  suppliers: Supplier[];
  supplier_payments: SupplierPayment[];
  supplier_ledger: SupplierLedger[];
  customers: Customer[];
  customer_addresses: CustomerAddress[];
  customer_ledger: CustomerLedger[];
  sales: Sale[];
  sale_items: SaleItem[];
  orders: Order[];
  order_items: OrderItem[];
  movements: InventoryMovement[];
  purchases: Purchase[];
  purchase_items: PurchaseItem[];
  shipments: Shipment[];
  shipment_packages: ShipmentPackage[];
  shipment_tracking_events: ShipmentTrackingEvent[];
  shipment_exceptions: ShipmentException[];
  return_records: ReturnRecord[];
  cod_settlements: CODSettlement[];
  shipping_settings: ShippingSettings;
}

function loadInitialState(): DBState {
  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(DB_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (!parsed.purchases) parsed.purchases = INITIAL_SEED_PURCHASES;
        if (!parsed.purchase_items) parsed.purchase_items = INITIAL_SEED_PURCHASE_ITEMS;
        if (!parsed.supplier_payments || parsed.supplier_payments.length === 0) {
          parsed.supplier_payments = SEED_SUPPLIER_PAYMENTS;
        }
        if (!parsed.supplier_ledger || parsed.supplier_ledger.length === 0) {
          parsed.supplier_ledger = SEED_SUPPLIER_LEDGER;
        }
        if (!parsed.orders || parsed.orders.length < 5) {
          parsed.orders = SEED_ORDERS;
          parsed.order_items = SEED_ORDER_ITEMS;
        }
        if (!parsed.shipments) parsed.shipments = SEED_SHIPMENTS;
        if (!parsed.shipment_packages) parsed.shipment_packages = SEED_SHIPMENT_PACKAGES;
        if (!parsed.shipment_tracking_events) parsed.shipment_tracking_events = SEED_SHIPMENT_TRACKING_EVENTS;
        if (!parsed.shipment_exceptions) parsed.shipment_exceptions = SEED_SHIPMENT_EXCEPTIONS;
        if (!parsed.return_records) parsed.return_records = SEED_RETURN_RECORDS;
        if (parsed.products) {
          parsed.products = parsed.products.map((p: any) => ({
            ...p,
            availability: p.availability || 'AVAILABLE',
          }));
        }
        return parsed;
      }
    } catch (err) {
      console.warn('Could not read from localStorage, using seed data:', err);
    }
  }
  return {
    profiles: SEED_PROFILES,
    brands: SEED_BRANDS,
    categories: SEED_CATEGORIES,
    subcategories: SEED_SUBCATEGORIES,
    units: SEED_UNITS,
    products: SEED_PRODUCTS.map((p) => ({ ...p, availability: p.availability || 'AVAILABLE' })),
    variants: SEED_VARIANTS,
    inventory: SEED_INVENTORY_LEVELS,
    batches: SEED_BATCHES,
    suppliers: SEED_SUPPLIERS,
    supplier_payments: SEED_SUPPLIER_PAYMENTS,
    supplier_ledger: SEED_SUPPLIER_LEDGER,
    customers: SEED_CUSTOMERS,
    customer_addresses: SEED_CUSTOMER_ADDRESSES,
    customer_ledger: SEED_CUSTOMER_LEDGER,
    sales: SEED_SALES,
    sale_items: SEED_SALE_ITEMS,
    orders: SEED_ORDERS,
    order_items: SEED_ORDER_ITEMS,
    movements: SEED_MOVEMENTS,
    purchases: INITIAL_SEED_PURCHASES,
    purchase_items: INITIAL_SEED_PURCHASE_ITEMS,
    shipments: SEED_SHIPMENTS,
    shipment_packages: SEED_SHIPMENT_PACKAGES,
    shipment_tracking_events: SEED_SHIPMENT_TRACKING_EVENTS,
    shipment_exceptions: SEED_SHIPMENT_EXCEPTIONS,
    return_records: SEED_RETURN_RECORDS,
    cod_settlements: SEED_COD_SETTLEMENTS,
    shipping_settings: SEED_SHIPPING_SETTINGS,
  };
}

let dbState: DBState = loadInitialState();
const listeners = new Set<() => void>();

function saveState() {
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(dbState));
    } catch (err) {
      console.warn('Failed to save to localStorage:', err);
    }
  }
  listeners.forEach((listener) => listener());
}

export const db = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },

  getState(): DBState {
    return dbState;
  },

  resetToSeed() {
    dbState = {
      profiles: SEED_PROFILES,
      brands: SEED_BRANDS,
      categories: SEED_CATEGORIES,
      subcategories: SEED_SUBCATEGORIES,
      units: SEED_UNITS,
      products: SEED_PRODUCTS.map((p) => ({ ...p, availability: p.availability || 'AVAILABLE' })),
      variants: SEED_VARIANTS,
      inventory: SEED_INVENTORY_LEVELS,
      batches: SEED_BATCHES,
      suppliers: SEED_SUPPLIERS,
      supplier_payments: [...SEED_SUPPLIER_PAYMENTS],
      supplier_ledger: [...SEED_SUPPLIER_LEDGER],
      customers: SEED_CUSTOMERS,
      customer_addresses: SEED_CUSTOMER_ADDRESSES,
      customer_ledger: SEED_CUSTOMER_LEDGER,
      sales: SEED_SALES,
      sale_items: SEED_SALE_ITEMS,
      orders: SEED_ORDERS,
      order_items: SEED_ORDER_ITEMS,
      movements: SEED_MOVEMENTS,
      purchases: [...INITIAL_SEED_PURCHASES],
      purchase_items: [...INITIAL_SEED_PURCHASE_ITEMS],
      shipments: [...SEED_SHIPMENTS],
      shipment_packages: [...SEED_SHIPMENT_PACKAGES],
      shipment_tracking_events: [...SEED_SHIPMENT_TRACKING_EVENTS],
      shipment_exceptions: [...SEED_SHIPMENT_EXCEPTIONS],
      return_records: [...SEED_RETURN_RECORDS],
      cod_settlements: [...SEED_COD_SETTLEMENTS],
      shipping_settings: { ...SEED_SHIPPING_SETTINGS },
    };
    saveState();
  },

  // --- LOOKUP & HYDRATION METHODS ---

  getBrands(): Brand[] {
    return dbState.brands.filter((b) => b.is_active);
  },

  getCategories(): Category[] {
    return [...dbState.categories].sort((a, b) => a.display_order - b.display_order);
  },

  getSubcategories(): Subcategory[] {
    return dbState.subcategories;
  },

  getUnits(): Unit[] {
    return dbState.units;
  },

  getProductById(id: string): Product | undefined {
    return dbState.products.find((p) => p.id === id);
  },

  getSuppliers(): Supplier[] {
    return dbState.suppliers;
  },

  getCustomers(): Customer[] {
    return dbState.customers;
  },

  getCustomerById(id: string): Customer | undefined {
    return dbState.customers.find((c) => c.id === id);
  },

  getCustomerLedger(customerId: string): CustomerLedger[] {
    return dbState.customer_ledger
      .filter((l) => l.customer_id === customerId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },

  getInventoryLevels(): InventoryLevel[] {
    return dbState.inventory;
  },

  getBatches(): Batch[] {
    return dbState.batches;
  },

  getMovements(): InventoryMovement[] {
    return [...dbState.movements].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  },

  // Hydrate a single variant with product, brand, unit, stock
  getHydratedVariant(variantId: string): HydratedProductVariant | undefined {
    const variant = dbState.variants.find((v) => v.id === variantId);
    if (!variant) return undefined;

    const product = dbState.products.find((p) => p.id === variant.product_id);
    if (!product) return undefined;

    const brand = dbState.brands.find((b) => b.id === product.brand_id) || dbState.brands[0];
    const category = dbState.categories.find((c) => c.id === product.category_id) || dbState.categories[0];
    const unit = dbState.units.find((u) => u.id === variant.unit_id) || dbState.units[0];
    const inventory = dbState.inventory.find((i) => i.variant_id === variant.id);
    const active_batches = dbState.batches.filter((b) => b.variant_id === variant.id && b.current_quantity > 0);

    return {
      ...variant,
      product,
      brand,
      category,
      unit,
      inventory,
      active_batches,
    };
  },

  // Hydrate all published products with their variants
  getHydratedProducts(): HydratedProduct[] {
    return dbState.products.map((product) => {
      const brand = dbState.brands.find((b) => b.id === product.brand_id) || dbState.brands[0];
      const category = dbState.categories.find((c) => c.id === product.category_id) || dbState.categories[0];
      const subcategory = dbState.subcategories.find((s) => s.id === product.subcategory_id);

      const variants = dbState.variants
        .filter((v) => v.product_id === product.id && v.is_active)
        .map((v) => this.getHydratedVariant(v.id)!)
        .filter(Boolean);

      return {
        ...product,
        availability: product.availability || 'AVAILABLE',
        brand,
        category,
        subcategory,
        variants,
      };
    });
  },

  getHydratedSales(): HydratedSale[] {
    return [...dbState.sales]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .map((sale) => {
        const items = dbState.sale_items
          .filter((si) => si.sale_id === sale.id)
          .map((si) => ({
            ...si,
            variant: this.getHydratedVariant(si.variant_id)!,
          }))
          .filter((si) => Boolean(si.variant));

        const customer = dbState.customers.find((c) => c.id === sale.customer_id);
        const processed_by_profile = dbState.profiles.find((p) => p.id === sale.processed_by);

        return {
          ...sale,
          items,
          customer,
          processed_by_profile,
        };
      });
  },

  getOrders(): Order[] {
    return [...dbState.orders];
  },

  getHydratedOrders(): HydratedOrder[] {
    return [...dbState.orders]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .map((order) => {
        const items = dbState.order_items
          .filter((oi) => oi.order_id === order.id)
          .map((oi) => ({
            ...oi,
            variant: this.getHydratedVariant(oi.variant_id)!,
          }))
          .filter((oi) => Boolean(oi.variant));

        const customer =
          dbState.customers.find((c) => c.id === order.customer_id) ??
          ({ id: order.customer_id, full_name: 'Walk-in customer', phone: '', customer_tier: 'STANDARD', credit_limit: 0, outstanding_balance: 0, created_at: order.created_at } as Customer);
        const shipping_address = dbState.customer_addresses.find((a) => a.id === order.shipping_address_id);

        const shipment = (dbState.shipments || []).find((s) => s.order_id === order.id);
        const packages = shipment?.packages || [];
        const tracking_events = shipment
          ? (dbState.shipment_tracking_events || []).filter((e) => e.awb === shipment.awb)
          : [];
        const exception = (dbState.shipment_exceptions || []).find((e) => e.order_id === order.id);
        const return_record = (dbState.return_records || []).find((r) => r.order_id === order.id);

        // Derive separated operational statuses if not explicitly set
        const order_status = order.order_status || order.status;
        let fulfillment_status = order.fulfillment_status;
        if (!fulfillment_status) {
          if (['NEW', 'PENDING', 'CONFIRMED'].includes(order.status)) fulfillment_status = 'UNFULFILLED';
          else if (order.status === 'PICKING') fulfillment_status = 'PICKING';
          else if (order.status === 'PROCESSING') fulfillment_status = 'PACKING';
          else if (['PACKED', 'READY_FOR_DISPATCH'].includes(order.status)) fulfillment_status = 'PACKED';
          else fulfillment_status = 'READY_TO_SHIP';
        }

        let shipment_status = order.shipment_status;
        if (!shipment_status) {
          if (shipment) shipment_status = shipment.status;
          else if (['ASSIGNED', 'OUT_FOR_DELIVERY'].includes(order.status)) shipment_status = 'OUT_FOR_DELIVERY';
          else if (order.status === 'DELIVERED') shipment_status = 'DELIVERED';
          else if (order.status === 'FAILED_DELIVERY') shipment_status = 'NDR';
          else shipment_status = 'NOT_CREATED';
        }

        return {
          ...order,
          order_status,
          fulfillment_status,
          shipment_status,
          items,
          customer,
          shipping_address,
          shipment,
          packages,
          tracking_events,
          exception,
          return_record,
        };
      });
  },

  getPurchases(): Purchase[] {
    return [...(dbState.purchases || [])];
  },

  getPurchaseItems(purchaseId?: string): PurchaseItem[] {
    if (purchaseId) {
      return (dbState.purchase_items || []).filter((pi) => pi.purchase_id === purchaseId);
    }
    return [...(dbState.purchase_items || [])];
  },

  getHydratedPurchases(): HydratedPurchase[] {
    const suppliers = this.getSuppliers();
    return [...(dbState.purchases || [])]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .map((p) => {
        const supplier = suppliers.find((s) => s.id === p.supplier_id) || {
          id: p.supplier_id,
          company_name: 'Unknown Supplier',
          contact_person: '',
          phone: '',
          email: '',
          gstin: '',
          address: '',
          credit_period_days: 0,
          outstanding_balance: 0,
          is_active: true,
          created_at: '',
        };

        const rawItems = (dbState.purchase_items || []).filter((pi) => pi.purchase_id === p.id);
        const items: HydratedPurchaseItem[] = rawItems
          .map((pi) => {
            const variant = this.getHydratedVariant(pi.variant_id);
            if (!variant) return null;
            return {
              ...pi,
              variant,
            };
          })
          .filter((item): item is HydratedPurchaseItem => item !== null);

        return {
          ...p,
          supplier,
          items,
        };
      });
  },

  // Valuation of entire on-hand inventory
  getInventoryValuation() {
    let totalPhysicalUnits = 0;
    let totalCostValue = 0;
    let totalRetailValue = 0;
    let totalWholesaleValue = 0;
    let lowStockCount = 0;

    dbState.variants.forEach((v) => {
      const inv = dbState.inventory.find((i) => i.variant_id === v.id);
      const onHand = inv ? inv.on_hand_qty : 0;
      totalPhysicalUnits += onHand;
      totalCostValue += onHand * v.purchase_cost;
      totalRetailValue += onHand * v.selling_price;
      totalWholesaleValue += onHand * v.wholesale_price;

      if (onHand <= v.min_stock_alert) {
        lowStockCount++;
      }
    });

    const potentialGrossMargin = totalRetailValue - totalCostValue;
    const marginPercentage = totalRetailValue > 0 ? (potentialGrossMargin / totalRetailValue) * 100 : 0;

    return {
      activeSkus: dbState.variants.filter((v) => v.is_active).length,
      totalPhysicalUnits,
      totalCostValue,
      totalRetailValue,
      totalWholesaleValue,
      potentialGrossMargin,
      marginPercentage,
      lowStockCount,
    };
  },

  // Business Commercial Health
  getCommercialHealth() {
    let totalRevenue = 0;
    let totalCogs = 0;
    let totalProfit = 0;
    let totalTransactions = dbState.sales.length;
    let totalUnitsSold = 0;

    dbState.sales.forEach((s) => {
      totalRevenue += s.total_amount;
      totalCogs += s.total_cogs;
      totalProfit += s.gross_profit;
    });

    dbState.sale_items.forEach((si) => {
      totalUnitsSold += si.quantity;
    });

    let totalReceivables = 0;
    dbState.customers.forEach((c) => {
      totalReceivables += c.outstanding_balance;
    });

    const valuation = this.getInventoryValuation();

    return {
      totalRevenue,
      totalCogs,
      totalProfit,
      profitMarginPercent: totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0,
      totalTransactions,
      totalUnitsSold,
      totalReceivables,
      inventoryCostValue: valuation.totalCostValue,
      lowStockAlerts: valuation.lowStockCount,
    };
  },

  // FEFO Expiring Batches
  getExpiringBatches() {
    const now = new Date();
    return dbState.batches
      .filter((b) => b.current_quantity > 0 && b.expiry_date)
      .map((b) => {
        const expDate = new Date(b.expiry_date!);
        const diffMs = expDate.getTime() - now.getTime();
        const daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
        const variant = this.getHydratedVariant(b.variant_id);

        let urgency: 'CRITICAL' | 'SOON' | 'SAFE' = 'SAFE';
        if (daysRemaining <= 15) {
          urgency = 'CRITICAL';
        } else if (daysRemaining <= 45) {
          urgency = 'SOON';
        }

        return {
          ...b,
          daysRemaining,
          urgency,
          variant,
        };
      })
      .sort((a, b) => a.daysRemaining - b.daysRemaining);
  },

  // --- MUTATION HELPERS ---

  updateVariantPrice(
    variantId: string,
    prices: { mrp: number; selling_price: number; wholesale_price: number; purchase_cost: number }
  ) {
    dbState.variants = dbState.variants.map((v) =>
      v.id === variantId
        ? {
            ...v,
            ...prices,
            updated_at: new Date().toISOString(),
          }
        : v
    );
    saveState();
  },

  adjustStock(variantId: string, quantityDelta: number, reason: string, userId = 'usr-admin-002') {
    const inv = dbState.inventory.find((i) => i.variant_id === variantId);
    const variant = dbState.variants.find((v) => v.id === variantId);
    if (!inv || !variant) throw new Error('Variant or inventory not found');

    const newOnHand = inv.on_hand_qty + quantityDelta;
    if (newOnHand < 0) throw new Error('Inventory cannot be negative');

    inv.on_hand_qty = newOnHand;
    inv.available_qty = newOnHand - inv.reserved_qty;
    inv.updated_at = new Date().toISOString();

    const movement: InventoryMovement = {
      id: `mov-${Date.now()}`,
      variant_id: variantId,
      movement_type: 'AUDIT_ADJUSTMENT',
      quantity_delta: quantityDelta,
      unit_cost: variant.purchase_cost,
      reason,
      created_by: userId,
      created_at: new Date().toISOString(),
    };

    dbState.movements.unshift(movement);
    saveState();
  },

  addProduct(productData: Omit<Product, 'id' | 'created_at' | 'updated_at'>, variantData: Omit<ProductVariant, 'id' | 'product_id' | 'created_at' | 'updated_at'>[]) {
    const productId = `prod-${Date.now()}`;
    const newProduct: Product = {
      ...productData,
      id: productId,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const newVariants: ProductVariant[] = [];
    const newInventories: InventoryLevel[] = [];

    variantData.forEach((vd, idx) => {
      const variantId = `var-${Date.now()}-${idx}`;
      const newVar: ProductVariant = {
        ...vd,
        id: variantId,
        product_id: productId,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      newVariants.push(newVar);

      newInventories.push({
        id: `inv-${Date.now()}-${idx}`,
        variant_id: variantId,
        on_hand_qty: (vd as any).opening_stock || 0,
        reserved_qty: 0,
        available_qty: (vd as any).opening_stock || 0,
        updated_at: new Date().toISOString(),
      });

      if ((vd as any).opening_stock && (vd as any).opening_stock > 0) {
        dbState.batches.push({
          id: `batch-${Date.now()}-${idx}`,
          variant_id: variantId,
          batch_number: (vd as any).batch_number || `BATCH-${Date.now().toString().slice(-6)}`,
          manufacturing_date: (vd as any).mfg_date,
          expiry_date: (vd as any).exp_date,
          unit_cost: vd.purchase_cost,
          initial_quantity: (vd as any).opening_stock,
          current_quantity: (vd as any).opening_stock,
          created_at: new Date().toISOString(),
        });

        dbState.movements.unshift({
          id: `mov-${Date.now()}-${idx}`,
          variant_id: variantId,
          movement_type: 'PURCHASE_RECEIVE',
          quantity_delta: (vd as any).opening_stock,
          unit_cost: vd.purchase_cost,
          reason: 'Initial opening stock upon product creation',
          created_by: 'usr-admin-002',
          created_at: new Date().toISOString(),
        });
      }
    });

    dbState.products.push(newProduct);
    dbState.variants.push(...newVariants);
    dbState.inventory.push(...newInventories);
    saveState();

    return newProduct;
  },

  updateProduct(productId: string, updates: Partial<Product>) {
    dbState.products = dbState.products.map((p) =>
      p.id === productId ? { ...p, ...updates, updated_at: new Date().toISOString() } : p
    );
    saveState();
  },

  updateProductAvailability(productId: string, availability: import('../types/database').ProductAvailability) {
    this.updateProduct(productId, { availability });
  },

  deleteProduct(productId: string) {
    const variantIds = dbState.variants.filter((v) => v.product_id === productId).map((v) => v.id);
    dbState.products = dbState.products.filter((p) => p.id !== productId);
    dbState.variants = dbState.variants.filter((v) => v.product_id !== productId);
    dbState.inventory = dbState.inventory.filter((i) => !variantIds.includes(i.variant_id));
    saveState();
  },

  checkProductDependencies(productId: string) {
    const variantIds = dbState.variants.filter((v) => v.product_id === productId).map((v) => v.id);
    const salesCount = dbState.sale_items.filter((si) => variantIds.includes(si.variant_id)).length;
    const ordersCount = dbState.order_items.filter((oi) => variantIds.includes(oi.variant_id)).length;
    const movementsCount = dbState.movements.filter((m) => variantIds.includes(m.variant_id)).length;
    const inventories = dbState.inventory.filter((i) => variantIds.includes(i.variant_id));
    const onHandStock = inventories.reduce((sum, i) => sum + i.on_hand_qty, 0);

    const reasons: string[] = [];
    if (salesCount > 0) reasons.push(`${salesCount} completed sales transaction(s)`);
    if (ordersCount > 0) reasons.push(`${ordersCount} active/past order line(s)`);
    if (movementsCount > 0) reasons.push(`${movementsCount} inventory movement record(s)`);
    if (onHandStock > 0) reasons.push(`${onHandStock} units currently on-hand in warehouse`);

    return {
      hasDependencies: reasons.length > 0,
      reasons,
      salesCount,
      ordersCount,
      onHandStock,
    };
  },

  archiveProduct(productId: string) {
    dbState.products = dbState.products.map((p) =>
      p.id === productId ? { ...p, is_active: false, updated_at: new Date().toISOString() } : p
    );
    dbState.variants = dbState.variants.map((v) =>
      v.product_id === productId ? { ...v, is_active: false } : v
    );
    saveState();
  },

  checkCategoryDependencies(categoryId: string) {
    const productsCount = dbState.products.filter(
      (p) => p.category_id === categoryId && ((p as any).is_active !== false && p.is_published !== false)
    ).length;
    return {
      hasDependencies: productsCount > 0,
      productsCount,
      reasons: productsCount > 0 ? [`${productsCount} active product(s) assigned to this category`] : [],
    };
  },

  archiveCategory(categoryId: string) {
    dbState.categories = dbState.categories.map((c) =>
      c.id === categoryId ? { ...c, is_active: false } : c
    );
    saveState();
  },

  checkBrandDependencies(brandId: string) {
    const productsCount = dbState.products.filter(
      (p) => p.brand_id === brandId && ((p as any).is_active !== false && p.is_published !== false)
    ).length;
    return {
      hasDependencies: productsCount > 0,
      productsCount,
      reasons: productsCount > 0 ? [`${productsCount} active product(s) under this brand`] : [],
    };
  },

  archiveBrand(brandId: string) {
    dbState.brands = dbState.brands.map((b) =>
      b.id === brandId ? { ...b, is_active: false } : b
    );
    saveState();
  },

  addCustomer(customerData: Omit<Customer, 'id' | 'created_at' | 'outstanding_balance'>): Customer {
    const newCustomer: Customer = {
      ...customerData,
      id: `cust-${Date.now()}`,
      outstanding_balance: 0,
      is_active: customerData.is_active ?? true,
      created_at: new Date().toISOString(),
    };
    dbState.customers.push(newCustomer);
    saveState();
    return newCustomer;
  },

  updateCustomer(id: string, updates: Partial<Customer>) {
    dbState.customers = dbState.customers.map((c) =>
      c.id === id ? { ...c, ...updates } : c
    );
    saveState();
  },

  updateCustomerCreditLimit(customerId: string, newLimit: number, reason?: string) {
    const customer = dbState.customers.find((c) => c.id === customerId);
    if (!customer) throw new Error('Customer not found');

    const previousLimit = customer.credit_limit;
    customer.credit_limit = newLimit;

    // Log adjustment in ledger
    const ledgerEntry: CustomerLedger = {
      id: `ledg-adj-${Date.now()}`,
      customer_id: customerId,
      entry_type: 'ADJUSTMENT',
      amount: 0,
      balance_after: customer.outstanding_balance,
      description: `Credit limit updated from ₹${previousLimit.toLocaleString('en-IN')} to ₹${newLimit.toLocaleString('en-IN')}: ${reason || 'Admin adjustment'}`,
      created_by: 'usr-admin-002',
      created_at: new Date().toISOString(),
    };
    dbState.customer_ledger.unshift(ledgerEntry);
    saveState();
  },

  checkCustomerDependencies(customerId: string) {
    const salesCount = dbState.sales.filter((s) => s.customer_id === customerId).length;
    const customer = dbState.customers.find((c) => c.id === customerId);
    const balance = customer?.outstanding_balance || 0;
    const reasons: string[] = [];
    if (salesCount > 0) reasons.push(`${salesCount} historical sales invoice(s)`);
    if (balance > 0) reasons.push(`₹${balance.toLocaleString('en-IN')} outstanding debt balance`);

    return {
      hasDependencies: reasons.length > 0,
      reasons,
      salesCount,
      outstandingBalance: balance,
    };
  },

  archiveCustomer(customerId: string) {
    dbState.customers = dbState.customers.map((c) =>
      c.id === customerId ? { ...c, is_active: false } : c
    );
    saveState();
  },

  deleteCustomer(customerId: string) {
    dbState.customers = dbState.customers.filter((c) => c.id !== customerId);
    saveState();
  },

  addSupplier(supplierData: Omit<Supplier, 'id' | 'created_at' | 'outstanding_balance'>): Supplier {
    const newSupplier: Supplier = {
      ...supplierData,
      id: `supp-${Date.now()}`,
      outstanding_balance: 0,
      is_active: supplierData.is_active ?? true,
      created_at: new Date().toISOString(),
    };
    dbState.suppliers.push(newSupplier);
    saveState();
    return newSupplier;
  },

  updateSupplier(id: string, updates: Partial<Supplier>) {
    dbState.suppliers = dbState.suppliers.map((s) =>
      s.id === id ? { ...s, ...updates } : s
    );
    saveState();
  },

  checkSupplierDependencies(supplierId: string) {
    const purchasesCount = (dbState as any).purchases
      ? (dbState as any).purchases.filter((p: any) => p.supplier_id === supplierId).length
      : 0;
    const supplier = dbState.suppliers.find((s) => s.id === supplierId);
    const balance = supplier?.outstanding_balance || 0;
    const reasons: string[] = [];
    if (purchasesCount > 0) reasons.push(`${purchasesCount} historical purchase order(s)`);
    if (balance > 0) reasons.push(`₹${balance.toLocaleString('en-IN')} outstanding payable balance`);

    return {
      hasDependencies: reasons.length > 0,
      reasons,
      purchasesCount,
      outstandingBalance: balance,
    };
  },

  archiveSupplier(supplierId: string) {
    dbState.suppliers = dbState.suppliers.map((s) =>
      s.id === supplierId ? { ...s, is_active: false } : s
    );
    saveState();
  },

  deleteSupplier(supplierId: string) {
    dbState.suppliers = dbState.suppliers.filter((s) => s.id !== supplierId);
    saveState();
  },

  addCategory(categoryData: Omit<Category, 'id' | 'created_at'>): Category {
    const newCategory: Category = {
      ...categoryData,
      id: `cat-${Date.now()}`,
      created_at: new Date().toISOString(),
    };
    dbState.categories.push(newCategory);
    saveState();
    return newCategory;
  },

  updateCategory(id: string, updates: Partial<Category>) {
    dbState.categories = dbState.categories.map((c) =>
      c.id === id ? { ...c, ...updates } : c
    );
    saveState();
  },

  deleteCategory(id: string) {
    dbState.categories = dbState.categories.filter((c) => c.id !== id);
    saveState();
  },

  addBrand(brandData: Omit<Brand, 'id' | 'created_at'>): Brand {
    const newBrand: Brand = {
      ...brandData,
      id: `brand-${Date.now()}`,
      created_at: new Date().toISOString(),
    };
    dbState.brands.push(newBrand);
    saveState();
    return newBrand;
  },

  updateBrand(id: string, updates: Partial<Brand>) {
    dbState.brands = dbState.brands.map((b) =>
      b.id === id ? { ...b, ...updates } : b
    );
    saveState();
  },

  deleteBrand(id: string) {
    dbState.brands = dbState.brands.filter((b) => b.id !== id);
    saveState();
  },

  addUnit(unitData: Omit<Unit, 'id'>): Unit {
    const newUnit: Unit = {
      ...unitData,
      id: `u-${Date.now()}`,
    };
    dbState.units.push(newUnit);
    saveState();
    return newUnit;
  },

  updateOrderStatus(orderId: string, status: Order['status']) {
    const order = dbState.orders.find((o) => o.id === orderId);
    if (order) {
      order.status = status;
      order.updated_at = new Date().toISOString();
      saveState();
    }
  },

  getOrderById(orderId: string): HydratedOrder | undefined {
    const orders = this.getHydratedOrders();
    return orders.find((o) => o.id === orderId);
  },

  updateOrder(orderId: string, updates: Partial<Order>): Order {
    const orderIndex = dbState.orders.findIndex((o) => o.id === orderId);
    if (orderIndex === -1) throw new Error(`Order ${orderId} not found`);
    const updated = {
      ...dbState.orders[orderIndex],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    dbState.orders[orderIndex] = updated;
    saveState();
    return updated;
  },

  updateOrderItem(orderItemId: string, updates: Partial<OrderItem>): OrderItem {
    const itemIndex = dbState.order_items.findIndex((oi) => oi.id === orderItemId);
    if (itemIndex === -1) throw new Error(`OrderItem ${orderItemId} not found`);
    const updated = {
      ...dbState.order_items[itemIndex],
      ...updates,
    };
    dbState.order_items[itemIndex] = updated;
    saveState();
    return updated;
  },

  getSupplierPayments(supplierId?: string): SupplierPayment[] {
    const payments = dbState.supplier_payments || [];
    if (supplierId) {
      return payments
        .filter((p) => p.supplier_id === supplierId)
        .sort((a, b) => new Date(b.payment_date).getTime() - new Date(a.payment_date).getTime());
    }
    return [...payments].sort((a, b) => new Date(b.payment_date).getTime() - new Date(a.payment_date).getTime());
  },

  getSupplierLedger(supplierId: string): SupplierLedger[] {
    const ledger = dbState.supplier_ledger || [];
    return ledger
      .filter((l) => l.supplier_id === supplierId)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  },

  // Logistics & Fulfillment Operations
  getShipments(): Shipment[] {
    return [...(dbState.shipments || [])].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  },

  getShipmentById(id: string): Shipment | undefined {
    return (dbState.shipments || []).find((s) => s.id === id);
  },

  getShipmentByOrderId(orderId: string): Shipment | undefined {
    return (dbState.shipments || []).find((s) => s.order_id === orderId);
  },

  getShipmentTrackingEvents(awbOrShipmentId: string): ShipmentTrackingEvent[] {
    return (dbState.shipment_tracking_events || [])
      .filter((e) => e.awb === awbOrShipmentId || e.shipment_id === awbOrShipmentId)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  },

  getShipmentExceptions(): ShipmentException[] {
    return [...(dbState.shipment_exceptions || [])].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  },

  getReturnRecords(): ReturnRecord[] {
    return [...(dbState.return_records || [])].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  },

  getCODSettlements(): CODSettlement[] {
    return [...(dbState.cod_settlements || [])].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  },

  getShippingSettings(): ShippingSettings {
    return { ...dbState.shipping_settings };
  },

  updateShippingSettings(settings: Partial<ShippingSettings>): ShippingSettings {
    dbState.shipping_settings = {
      ...dbState.shipping_settings,
      ...settings,
      last_sync: new Date().toISOString(),
    };
    saveState();
    return dbState.shipping_settings;
  },

  saveShipment(shipment: Shipment): Shipment {
    const list = dbState.shipments || [];
    const index = list.findIndex((s) => s.id === shipment.id);
    if (index >= 0) {
      list[index] = { ...shipment, updated_at: new Date().toISOString() };
    } else {
      list.push(shipment);
    }
    dbState.shipments = list;
    saveState();
    return shipment;
  },

  updateShipment(id: string, updates: Partial<Shipment>): Shipment {
    const list = dbState.shipments || [];
    const index = list.findIndex((s) => s.id === id);
    if (index === -1) throw new Error(`Shipment ${id} not found`);
    const updated = {
      ...list[index],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    list[index] = updated;
    dbState.shipments = list;
    saveState();
    return updated;
  },

  addTrackingEvent(event: ShipmentTrackingEvent): ShipmentTrackingEvent {
    const events = dbState.shipment_tracking_events || [];
    events.push(event);
    dbState.shipment_tracking_events = events;
    saveState();
    return event;
  },

  saveException(exception: ShipmentException): ShipmentException {
    const list = dbState.shipment_exceptions || [];
    const index = list.findIndex((e) => e.id === exception.id);
    if (index >= 0) {
      list[index] = { ...exception, updated_at: new Date().toISOString() };
    } else {
      list.push(exception);
    }
    dbState.shipment_exceptions = list;
    saveState();
    return exception;
  },

  updateException(id: string, updates: Partial<ShipmentException>): ShipmentException {
    const list = dbState.shipment_exceptions || [];
    const index = list.findIndex((e) => e.id === id);
    if (index === -1) throw new Error(`Exception ${id} not found`);
    const updated = {
      ...list[index],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    list[index] = updated;
    dbState.shipment_exceptions = list;
    saveState();
    return updated;
  },

  saveReturnRecord(record: ReturnRecord): ReturnRecord {
    const list = dbState.return_records || [];
    const index = list.findIndex((r) => r.id === record.id);
    if (index >= 0) {
      list[index] = { ...record, updated_at: new Date().toISOString() };
    } else {
      list.push(record);
    }
    dbState.return_records = list;
    saveState();
    return record;
  },

  updateReturnRecord(id: string, updates: Partial<ReturnRecord>): ReturnRecord {
    const list = dbState.return_records || [];
    const index = list.findIndex((r) => r.id === id);
    if (index === -1) throw new Error(`Return record ${id} not found`);
    const updated = {
      ...list[index],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    list[index] = updated;
    dbState.return_records = list;
    saveState();
    return updated;
  },

  saveCODSettlement(settlement: CODSettlement): CODSettlement {
    const list = dbState.cod_settlements || [];
    const index = list.findIndex((c) => c.id === settlement.id);
    if (index >= 0) {
      list[index] = settlement;
    } else {
      list.push(settlement);
    }
    dbState.cod_settlements = list;
    saveState();
    return settlement;
  },

  // Internal commit for transactionEngine
  _commit(updater: (state: DBState) => void) {
    updater(dbState);
    saveState();
  },
};
