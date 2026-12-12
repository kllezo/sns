// SNS Wholesale Commerce OS — Core Relational Database Types

export type UserRole = 
  | 'OWNER' 
  | 'ADMIN' 
  | 'MANAGER' 
  | 'SALES_STAFF' 
  | 'WAREHOUSE_STAFF' 
  | 'DELIVERY_STAFF' 
  | 'CUSTOMER';

export type MovementType = 
  | 'PURCHASE_RECEIVE' 
  | 'SALE_POS' 
  | 'SALE_ONLINE' 
  | 'SALE_MANUAL' 
  | 'RETURN_RESTOCK' 
  | 'DAMAGE_WRITE_OFF' 
  | 'AUDIT_ADJUSTMENT' 
  | 'TRANSFER';

export type OrderStatus = 
  | 'NEW'
  | 'PENDING' 
  | 'CONFIRMED' 
  | 'PROCESSING' 
  | 'PICKING'
  | 'PACKED' 
  | 'READY_FOR_DISPATCH' 
  | 'ASSIGNED'
  | 'OUT_FOR_DELIVERY' 
  | 'DELIVERED' 
  | 'CANCELLED' 
  | 'FAILED_DELIVERY'
  | 'RETURNED' 
  | 'REFUNDED';

export type FulfillmentStatus = 
  | 'UNFULFILLED'
  | 'PICKING'
  | 'PACKING'
  | 'PACKED'
  | 'READY_TO_SHIP';

export type ShipmentStatus = 
  | 'NOT_CREATED'
  | 'CREATED'
  | 'AWB_ASSIGNED'
  | 'PICKUP_SCHEDULED'
  | 'PICKED_UP'
  | 'IN_TRANSIT'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'NDR'
  | 'RTO'
  | 'CANCELLED';

export type PaymentMethod = 
  | 'CASH' 
  | 'UPI' 
  | 'CARD' 
  | 'NET_BANKING' 
  | 'CREDIT_ACCOUNT' 
  | 'CHEQUE';

export type PaymentStatus = 
  | 'PENDING' 
  | 'PARTIAL' 
  | 'COMPLETED' 
  | 'FAILED' 
  | 'REFUNDED';

export type SupplierPaymentMethod = 
  | 'CASH' 
  | 'UPI' 
  | 'BANK_TRANSFER' 
  | 'CARD' 
  | 'CHEQUE' 
  | 'OTHER';

export type SupplierLedgerEntryType = 
  | 'PURCHASE_PAYABLE' 
  | 'PAYMENT_SETTLEMENT' 
  | 'OPENING_BALANCE' 
  | 'ADJUSTMENT';

export type LedgerEntryType = 
  | 'INVOICE_DEBIT' 
  | 'PAYMENT_CREDIT' 
  | 'RETURN_CREDIT' 
  | 'OPENING_BALANCE' 
  | 'ADJUSTMENT';

export type FoodType = 'VEG' | 'NON_VEG' | 'NA';
export type ProductAvailability = 'AVAILABLE' | 'SOLD_OUT' | 'HIDDEN';
export type UnitCategory = 'MASS' | 'VOLUME' | 'COUNT';
export type CustomerTier = 'STANDARD' | 'WHOLESALE_GOLD' | 'VIP';

export interface Profile {
  id: string;
  role: UserRole;
  full_name: string;
  phone?: string;
  email?: string;
  avatar_url?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Brand {
  id: string;
  name: string;
  slug: string;
  is_in_house: boolean; // true for SNS
  description?: string;
  logo_url?: string;
  is_active: boolean;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  image_url?: string;
  display_order: number;
  is_active: boolean;
  created_at: string;
}

export interface Subcategory {
  id: string;
  category_id: string;
  name: string;
  slug: string;
  created_at: string;
}

export interface Unit {
  id: string;
  name: string;       // Kilogram, Liter, Piece, Bag
  short_code: string; // kg, L, pc, bag, box, qtl
  unit_type: UnitCategory;
}

export interface Product {
  id: string;
  brand_id: string;
  category_id: string;
  subcategory_id?: string;
  name: string;
  slug: string;
  description?: string;
  food_type: FoodType;
  hsn_code?: string;
  gst_rate: number; // e.g., 0.00 or 5.00
  is_featured: boolean;
  is_published: boolean;
  availability?: ProductAvailability; // 'AVAILABLE' | 'SOLD_OUT' | 'HIDDEN'
  created_at: string;
  updated_at: string;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  unit_id: string;
  variant_name: string; // e.g. "25kg Bag", "50kg Bag", "5kg Pack", "1L Pouch"
  pack_size: number;   // 25, 50, 5, 1
  sku: string;
  barcode?: string;
  mrp: number;
  purchase_cost: number;
  selling_price: number;
  wholesale_price: number;
  min_stock_alert: number;
  max_stock_capacity?: number;
  image_urls: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Batch {
  id: string;
  variant_id: string;
  batch_number: string;
  manufacturing_date?: string;
  expiry_date?: string;
  unit_cost: number;
  initial_quantity: number;
  current_quantity: number;
  supplier_id?: string;
  created_at: string;
}

export interface InventoryLevel {
  id: string;
  variant_id: string;
  on_hand_qty: number;
  reserved_qty: number;
  available_qty: number;
  updated_at: string;
}

export interface InventoryMovement {
  id: string;
  variant_id: string;
  batch_id?: string;
  movement_type: MovementType;
  quantity_delta: number; // positive for addition, negative for deduction
  unit_cost: number;
  reference_type?: 'SALE' | 'ORDER' | 'PURCHASE' | 'RETURN' | 'MANUAL';
  reference_id?: string;
  reason?: string;
  created_by?: string;
  created_at: string;
}

export interface Supplier {
  id: string;
  company_name: string;
  contact_person?: string;
  phone: string;
  email?: string;
  gstin?: string;
  address?: string;
  credit_period_days: number;
  outstanding_balance: number;
  is_active: boolean;
  created_at: string;
}

export interface Customer {
  id: string;
  profile_id?: string;
  business_name?: string;
  full_name: string;
  phone: string;
  email?: string;
  gstin?: string;
  customer_tier: CustomerTier;
  credit_limit: number;
  outstanding_balance: number;
  address?: string;
  is_active?: boolean;
  created_at: string;
}

export interface CustomerAddress {
  id: string;
  customer_id: string;
  address_line: string;
  city: string;
  state: string;
  pincode: string;
  is_default: boolean;
  created_at: string;
}

export interface CustomerLedger {
  id: string;
  customer_id: string;
  entry_type: LedgerEntryType;
  amount: number; // positive = debit (owed), negative = credit (paid)
  balance_after: number;
  reference_type?: 'SALE' | 'PAYMENT' | 'RETURN';
  reference_id?: string;
  description?: string;
  created_by?: string;
  created_at: string;
}

export interface Sale {
  id: string;
  sale_number: string;
  channel: 'POS' | 'ONLINE' | 'MANUAL_WHOLESALE';
  customer_id?: string;
  status: OrderStatus;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  total_amount: number;
  total_cogs: number;
  gross_profit: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  processed_by?: string;
  created_at: string;
}

export interface SaleItem {
  id: string;
  sale_id: string;
  variant_id: string;
  batch_id?: string;
  quantity: number;
  unit_mrp: number;
  unit_price: number;
  unit_cost: number;
  subtotal: number;
  tax_amount: number;
}

export interface OrderTimelineEvent {
  status: OrderStatus;
  timestamp: string;
  notes?: string;
  actor?: string;
}

export interface Order {
  id: string;
  order_number: string;
  customer_id: string;
  shipping_address_id?: string;
  status: OrderStatus;
  
  // Operational fulfillment & shipping status separation
  order_status?: OrderStatus;
  fulfillment_status?: FulfillmentStatus;
  shipment_status?: ShipmentStatus;

  total_amount: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  notes?: string;
  internal_notes?: string;
  delivery_notes?: string;
  sale_id?: string;
  
  // Operational fulfillment & dispatch fields
  picked_by?: string;
  picked_at?: string;
  packed_by?: string;
  packed_at?: string;
  package_count?: number;
  package_weight_kg?: number;
  packaging_notes?: string;
  assigned_to?: string;
  assigned_phone?: string;
  assigned_vehicle?: string;
  assigned_at?: string;
  expected_delivery_date?: string;
  delivery_timeline?: OrderTimelineEvent[];
  failed_reason?: string;
  failed_notes?: string;
  failed_at?: string;
  cancellation_reason?: string;
  cancelled_by?: string;
  cancelled_at?: string;

  // Shipping Provider & Courier Integration
  shipping_provider?: 'SHIPROCKET' | 'DELHIVERY' | 'MOCK';
  courier_name?: string;
  courier_id?: string;
  awb?: string;
  shipment_id?: string;
  shipping_cost?: number;
  customer_shipping_charge?: number;
  payment_type?: 'PREPAID' | 'COD';
  cod_amount?: number;
  
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  variant_id: string;
  quantity: number;
  unit_price: number;
  subtotal: number;
  picked?: boolean;
  picked_quantity?: number;
}

export interface ShipmentPackage {
  id: string;
  package_number: number;
  weight_kg: number;
  length_cm: number;
  width_cm: number;
  height_cm: number;
}

export interface ShipmentTrackingEvent {
  id: string;
  shipment_id: string;
  awb: string;
  timestamp: string;
  status: ShipmentStatus;
  location: string;
  activity: string;
  source: string;
}

export interface Shipment {
  id: string;
  order_id: string;
  order_number: string;
  provider: 'SHIPROCKET' | 'DELHIVERY' | 'MOCK';
  courier_name: string;
  courier_id?: string;
  awb: string;
  provider_order_id?: string;
  provider_shipment_id?: string;
  status: ShipmentStatus;
  packages: ShipmentPackage[];
  total_weight_kg: number;
  shipping_cost: number;
  customer_shipping_charge: number;
  payment_type: 'PREPAID' | 'COD';
  cod_amount?: number;
  cod_status?: 'PENDING' | 'COLLECTED' | 'REMITTED';
  pickup_location: string;
  pickup_scheduled_at?: string;
  label_url?: string;
  manifest_url?: string;
  tracking_url?: string;
  expected_delivery_date?: string;
  delivered_at?: string;
  created_at: string;
  updated_at: string;
}

export interface ShippingRateQuote {
  provider: 'SHIPROCKET' | 'DELHIVERY' | 'MOCK';
  courier_name: string;
  courier_id: string;
  estimated_days: number;
  rate: number;
  cod_available: boolean;
  min_weight_kg: number;
}

export interface PickupManifest {
  id: string;
  manifest_number: string;
  provider: 'SHIPROCKET' | 'DELHIVERY' | 'MOCK';
  courier_name: string;
  shipment_count: number;
  package_count: number;
  total_weight_kg: number;
  pickup_location: string;
  scheduled_date: string;
  created_at: string;
}

export interface ShipmentException {
  id: string;
  shipment_id: string;
  order_id: string;
  order_number: string;
  awb: string;
  exception_type: 'NDR' | 'RTO' | 'FAILED_DELIVERY' | 'CREATION_FAILED' | 'ADDRESS_INVALID' | 'WEIGHT_DISCREPANCY';
  attempt_count: number;
  last_attempt_date: string;
  reason: string;
  customer_action_status?: 'PENDING_CONTACT' | 'CUSTOMER_CONTACTED' | 'REATTEMPT_REQUESTED' | 'RTO_REQUESTED';
  internal_notes?: string;
  created_at: string;
  updated_at: string;
}

export interface ReturnRecord {
  id: string;
  order_id: string;
  order_number: string;
  shipment_id?: string;
  status: 'REQUESTED' | 'APPROVED' | 'PICKUP_SCHEDULED' | 'RETURNED' | 'QC_COMPLETED' | 'REFUNDED' | 'RESTOCKED' | 'REJECTED';
  qc_condition?: 'GOOD' | 'DAMAGED' | 'OPENED' | 'UNSELLABLE';
  restocked: boolean;
  reason: string;
  refund_amount: number;
  created_at: string;
  updated_at: string;
}

export interface CODSettlement {
  id: string;
  shipment_id: string;
  awb: string;
  order_number: string;
  cod_amount: number;
  collected_amount: number;
  remitted_amount: number;
  provider_fee: number;
  remittance_date?: string;
  settlement_id?: string;
  status: 'PENDING' | 'REMITTED' | 'RECONCILED';
  created_at: string;
}

export interface PickupLocation {
  id: string;
  name: string;
  address_line: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  contact_person: string;
  is_default: boolean;
}

export interface PackagingPreset {
  id: string;
  name: string;
  length_cm: number;
  width_cm: number;
  height_cm: number;
  max_weight_kg: number;
}

export interface ShippingSettings {
  primary_provider: 'SHIPROCKET' | 'DELHIVERY' | 'MOCK';
  fallback_provider: 'SHIPROCKET' | 'DELHIVERY' | 'MOCK';
  is_mock_mode: boolean;
  pickup_locations: PickupLocation[];
  packaging_presets: PackagingPreset[];
  free_shipping_threshold: number;
  default_shipping_charge: number;
  cod_enabled: boolean;
  cod_fee: number;
  shiprocket_connected: boolean;
  delhivery_connected: boolean;
  last_sync?: string;
}

export interface Purchase {
  id: string;
  supplier_id: string;
  purchase_number: string;
  status: 'ORDERED' | 'PARTIALLY_RECEIVED' | 'RECEIVED' | 'CANCELLED';
  total_amount: number;
  paid_amount: number;
  payment_status: PaymentStatus;
  notes?: string;
  received_by?: string;
  received_at: string;
  created_at: string;
}

export interface PurchaseItem {
  id: string;
  purchase_id: string;
  variant_id: string;
  batch_number?: string;
  manufacturing_date?: string;
  expiry_date?: string;
  quantity: number;            // Ordered quantity
  received_quantity?: number;  // Actually received quantity
  unit_cost: number;
  subtotal: number;
}

export interface SupplierPayment {
  id: string;
  payment_number: string;
  supplier_id: string;
  purchase_id?: string;
  amount: number;
  payment_method: SupplierPaymentMethod;
  reference_number?: string;
  payment_date: string;
  balance_before: number;
  balance_after: number;
  notes?: string;
  recorded_by?: string;
  created_at: string;
}

export interface SupplierLedger {
  id: string;
  supplier_id: string;
  entry_type: SupplierLedgerEntryType;
  amount: number; // positive = payable debit/added (owed to supplier), negative = payment credit/settled
  balance_after: number;
  reference_type?: 'PURCHASE' | 'PAYMENT' | 'ADJUSTMENT';
  reference_id?: string;
  reference_number?: string;
  description?: string;
  recorded_by?: string;
  created_at: string;
}

export interface Return {
  id: string;
  return_number: string;
  sale_id: string;
  customer_id?: string;
  reason: 'DAMAGED' | 'WRONG_ITEM' | 'QUALITY_ISSUE' | 'CUSTOMER_RETURN';
  total_refund_amount: number;
  restock_inventory: boolean;
  processed_by?: string;
  created_at: string;
}

export interface ReturnItem {
  id: string;
  return_id: string;
  variant_id: string;
  quantity: number;
  refund_unit_price: number;
  subtotal: number;
}

export interface AuditLog {
  id: string;
  user_id?: string;
  action: string;
  entity_type: string;
  entity_id?: string;
  old_value?: Record<string, unknown>;
  new_value?: Record<string, unknown>;
  created_at: string;
}

// Hydrated / View models for UI consumption
export interface HydratedProductVariant extends ProductVariant {
  product: Product;
  brand: Brand;
  category: Category;
  unit: Unit;
  inventory?: InventoryLevel;
  active_batches?: Batch[];
}

export interface HydratedProduct extends Product {
  brand: Brand;
  category: Category;
  subcategory?: Subcategory;
  variants: HydratedProductVariant[];
}

export interface HydratedSaleItem extends SaleItem {
  variant: HydratedProductVariant;
}

export interface HydratedSale extends Sale {
  items: HydratedSaleItem[];
  customer?: Customer;
  processed_by_profile?: Profile;
}

export interface HydratedOrder extends Order {
  items: (OrderItem & { variant: HydratedProductVariant })[];
  customer: Customer;
  shipping_address?: CustomerAddress;
  shipment?: Shipment;
  packages?: ShipmentPackage[];
  tracking_events?: ShipmentTrackingEvent[];
  exception?: ShipmentException;
  return_record?: ReturnRecord;
}

export interface HydratedPurchaseItem extends PurchaseItem {
  variant: HydratedProductVariant;
}

export interface HydratedPurchase extends Purchase {
  supplier: Supplier;
  items: HydratedPurchaseItem[];
}

