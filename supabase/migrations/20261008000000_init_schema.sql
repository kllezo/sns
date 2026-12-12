-- =====================================================================
-- SNS WHOLESALE COMMERCE OS — MASTER PRODUCTION SUPABASE SCHEMA
-- Relational Model + Decimal Precision + RLS + Atomic Stored Procedures + Views
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. ENUM TYPES
DO $$ BEGIN
  CREATE TYPE user_role_enum AS ENUM (
    'OWNER', 'ADMIN', 'MANAGER', 'SALES_STAFF', 'WAREHOUSE_STAFF', 'DELIVERY_STAFF', 'CUSTOMER'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE movement_type_enum AS ENUM (
    'PURCHASE_RECEIVE', 'SALE_POS', 'SALE_ONLINE', 'SALE_MANUAL', 
    'RETURN_RESTOCK', 'DAMAGE_WRITE_OFF', 'AUDIT_ADJUSTMENT', 'TRANSFER'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE order_status_enum AS ENUM (
    'PENDING', 'CONFIRMED', 'PROCESSING', 'PACKED', 
    'READY_FOR_DISPATCH', 'OUT_FOR_DELIVERY', 'DELIVERED', 
    'CANCELLED', 'RETURNED', 'REFUNDED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE payment_method_enum AS ENUM (
    'CASH', 'UPI', 'CARD', 'NET_BANKING', 'CREDIT_ACCOUNT', 'CHEQUE'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE payment_status_enum AS ENUM (
    'PENDING', 'PARTIAL', 'COMPLETED', 'FAILED', 'REFUNDED'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE ledger_entry_type_enum AS ENUM (
    'INVOICE_DEBIT', 'PAYMENT_CREDIT', 'RETURN_CREDIT', 'OPENING_BALANCE', 'ADJUSTMENT'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. PROFILES & ROLES
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role user_role_enum NOT NULL DEFAULT 'CUSTOMER',
  full_name TEXT NOT NULL,
  phone TEXT UNIQUE,
  email TEXT,
  avatar_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. BRANDS, CATEGORIES & UNITS
CREATE TABLE IF NOT EXISTS brands (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  is_in_house BOOLEAN NOT NULL DEFAULT FALSE,
  description TEXT,
  logo_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  image_url TEXT,
  display_order INT DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS subcategories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  UNIQUE(category_id, slug),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS units (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL UNIQUE,
  short_code TEXT NOT NULL UNIQUE,
  unit_type TEXT NOT NULL DEFAULT 'MASS'
);

-- 4. PRODUCTS & VARIANTS
CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  brand_id UUID NOT NULL REFERENCES brands(id) ON DELETE RESTRICT,
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  subcategory_id UUID REFERENCES subcategories(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  food_type TEXT DEFAULT 'VEG',
  hsn_code TEXT,
  gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS product_variants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  unit_id UUID NOT NULL REFERENCES units(id) ON DELETE RESTRICT,
  variant_name TEXT NOT NULL,
  pack_size NUMERIC(10, 2) NOT NULL,
  sku TEXT NOT NULL UNIQUE,
  barcode TEXT UNIQUE,
  mrp NUMERIC(12, 2) NOT NULL CHECK (mrp >= 0),
  purchase_cost NUMERIC(12, 2) NOT NULL CHECK (purchase_cost >= 0),
  selling_price NUMERIC(12, 2) NOT NULL CHECK (selling_price >= 0),
  wholesale_price NUMERIC(12, 2) NOT NULL CHECK (wholesale_price >= 0),
  min_stock_alert INT NOT NULL DEFAULT 10,
  max_stock_capacity INT,
  image_urls TEXT[] DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. BATCHES & FEFO TRACKING
CREATE TABLE IF NOT EXISTS batches (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
  batch_number TEXT NOT NULL,
  manufacturing_date DATE,
  expiry_date DATE,
  unit_cost NUMERIC(12, 2) NOT NULL CHECK (unit_cost >= 0),
  initial_quantity NUMERIC(12, 2) NOT NULL CHECK (initial_quantity > 0),
  current_quantity NUMERIC(12, 2) NOT NULL CHECK (current_quantity >= 0),
  supplier_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(variant_id, batch_number)
);

-- 6. INVENTORY LEVELS & IMMUTABLE MOVEMENT LEDGER
CREATE TABLE IF NOT EXISTS inventory_levels (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  variant_id UUID NOT NULL UNIQUE REFERENCES product_variants(id) ON DELETE RESTRICT,
  on_hand_qty NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (on_hand_qty >= 0),
  reserved_qty NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (reserved_qty >= 0),
  available_qty NUMERIC(12, 2) GENERATED ALWAYS AS (on_hand_qty - reserved_qty) STORED,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS inventory_movements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
  batch_id UUID REFERENCES batches(id) ON DELETE SET NULL,
  movement_type movement_type_enum NOT NULL,
  quantity_delta NUMERIC(12, 2) NOT NULL,
  unit_cost NUMERIC(12, 2) NOT NULL,
  reference_type TEXT,
  reference_id TEXT,
  reason TEXT,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. SUPPLIERS & PURCHASES
CREATE TABLE IF NOT EXISTS suppliers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  company_name TEXT NOT NULL,
  contact_person TEXT,
  phone TEXT NOT NULL,
  email TEXT,
  gstin TEXT,
  address TEXT,
  credit_period_days INT DEFAULT 30,
  outstanding_balance NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS purchases (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  supplier_id UUID NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
  purchase_number TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'RECEIVED',
  total_amount NUMERIC(12, 2) NOT NULL,
  paid_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  payment_status payment_status_enum NOT NULL DEFAULT 'PENDING',
  notes TEXT,
  received_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS purchase_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  purchase_id UUID NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
  batch_number TEXT,
  expiry_date DATE,
  quantity NUMERIC(12, 2) NOT NULL CHECK (quantity > 0),
  unit_cost NUMERIC(12, 2) NOT NULL CHECK (unit_cost >= 0),
  subtotal NUMERIC(12, 2) NOT NULL
);

-- 8. CUSTOMERS & CREDIT LEDGER
CREATE TABLE IF NOT EXISTS customers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  profile_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  business_name TEXT,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  email TEXT,
  gstin TEXT,
  customer_tier TEXT NOT NULL DEFAULT 'STANDARD',
  credit_limit NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  outstanding_balance NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS customer_addresses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  address_line TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'Telangana',
  pincode TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS customer_ledger (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  entry_type ledger_entry_type_enum NOT NULL,
  amount NUMERIC(12, 2) NOT NULL,
  balance_after NUMERIC(12, 2) NOT NULL,
  reference_type TEXT,
  reference_id TEXT,
  description TEXT,
  created_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. SALES, ORDERS & INVOICES
CREATE TABLE IF NOT EXISTS sales (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sale_number TEXT NOT NULL UNIQUE,
  channel TEXT NOT NULL DEFAULT 'POS',
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  status order_status_enum NOT NULL DEFAULT 'DELIVERED',
  subtotal NUMERIC(12, 2) NOT NULL,
  discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
  total_amount NUMERIC(12, 2) NOT NULL,
  total_cogs NUMERIC(12, 2) NOT NULL,
  gross_profit NUMERIC(12, 2) GENERATED ALWAYS AS (total_amount - total_cogs) STORED,
  payment_method payment_method_enum NOT NULL DEFAULT 'CASH',
  payment_status payment_status_enum NOT NULL DEFAULT 'COMPLETED',
  processed_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sale_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sale_id UUID NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
  batch_id UUID REFERENCES batches(id) ON DELETE SET NULL,
  quantity NUMERIC(12, 2) NOT NULL CHECK (quantity > 0),
  unit_mrp NUMERIC(12, 2) NOT NULL,
  unit_price NUMERIC(12, 2) NOT NULL,
  unit_cost NUMERIC(12, 2) NOT NULL,
  subtotal NUMERIC(12, 2) NOT NULL,
  tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00
);

CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_number TEXT NOT NULL UNIQUE,
  customer_id UUID NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  shipping_address_id UUID REFERENCES customer_addresses(id) ON DELETE SET NULL,
  status order_status_enum NOT NULL DEFAULT 'PENDING',
  total_amount NUMERIC(12, 2) NOT NULL,
  payment_method payment_method_enum NOT NULL,
  payment_status payment_status_enum NOT NULL DEFAULT 'PENDING',
  notes TEXT,
  sale_id UUID REFERENCES sales(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
  quantity NUMERIC(12, 2) NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(12, 2) NOT NULL,
  subtotal NUMERIC(12, 2) NOT NULL
);

-- 10. RETURNS
CREATE TABLE IF NOT EXISTS returns (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  return_number TEXT NOT NULL UNIQUE,
  sale_id UUID NOT NULL REFERENCES sales(id) ON DELETE RESTRICT,
  customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  total_refund_amount NUMERIC(12, 2) NOT NULL,
  restock_inventory BOOLEAN NOT NULL DEFAULT TRUE,
  processed_by UUID REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS return_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  return_id UUID NOT NULL REFERENCES returns(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL REFERENCES product_variants(id) ON DELETE RESTRICT,
  quantity NUMERIC(12, 2) NOT NULL CHECK (quantity > 0),
  refund_unit_price NUMERIC(12, 2) NOT NULL,
  subtotal NUMERIC(12, 2) NOT NULL
);

-- 11. AUDIT LOGS
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  old_value JSONB,
  new_value JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. INDEXES
CREATE INDEX IF NOT EXISTS idx_products_brand ON products(brand_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_variants_barcode ON product_variants(barcode);
CREATE INDEX IF NOT EXISTS idx_variants_sku ON product_variants(sku);
CREATE INDEX IF NOT EXISTS idx_batches_expiry ON batches(expiry_date);
CREATE INDEX IF NOT EXISTS idx_movements_variant ON inventory_movements(variant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sales_created ON sales(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sales_customer ON sales(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_ledger ON customer_ledger(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_customer ON orders(customer_id, status);

-- =====================================================================
-- 13. ROW LEVEL SECURITY (RLS) POLICIES
-- =====================================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE subcategories ENABLE ROW LEVEL SECURITY;
ALTER TABLE units ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_levels ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE purchase_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE customer_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE return_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Helper function: Check if current user is staff
CREATE OR REPLACE FUNCTION is_staff() RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid()
      AND role IN ('OWNER', 'ADMIN', 'MANAGER', 'SALES_STAFF', 'WAREHOUSE_STAFF', 'DELIVERY_STAFF')
      AND is_active = TRUE
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Profiles Policy: Users see own, staff sees all
DROP POLICY IF EXISTS "Public can view staff or own profile" ON profiles;
CREATE POLICY "Public can view staff or own profile" ON profiles
  FOR SELECT USING (auth.uid() = id OR is_staff());

-- Catalog (Brands, Categories, Products, Variants, Units): Public read published, staff full CRUD
DROP POLICY IF EXISTS "Anyone can read active brands" ON brands;
CREATE POLICY "Anyone can read active brands" ON brands FOR SELECT USING (is_active = TRUE OR is_staff());
DROP POLICY IF EXISTS "Staff manage brands" ON brands;
CREATE POLICY "Staff manage brands" ON brands FOR ALL USING (is_staff());

DROP POLICY IF EXISTS "Anyone can read active categories" ON categories;
CREATE POLICY "Anyone can read active categories" ON categories FOR SELECT USING (is_active = TRUE OR is_staff());
DROP POLICY IF EXISTS "Staff manage categories" ON categories;
CREATE POLICY "Staff manage categories" ON categories FOR ALL USING (is_staff());

DROP POLICY IF EXISTS "Anyone can read units" ON units;
CREATE POLICY "Anyone can read units" ON units FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Anyone can read published products" ON products;
CREATE POLICY "Anyone can read published products" ON products FOR SELECT USING (is_published = TRUE OR is_staff());
DROP POLICY IF EXISTS "Staff manage products" ON products;
CREATE POLICY "Staff manage products" ON products FOR ALL USING (is_staff());

DROP POLICY IF EXISTS "Anyone can read active variants" ON product_variants;
CREATE POLICY "Anyone can read active variants" ON product_variants FOR SELECT USING (is_active = TRUE OR is_staff());
DROP POLICY IF EXISTS "Staff manage variants" ON product_variants;
CREATE POLICY "Staff manage variants" ON product_variants FOR ALL USING (is_staff());

-- Inventory: Staff only
DROP POLICY IF EXISTS "Staff view inventory levels" ON inventory_levels;
CREATE POLICY "Staff view inventory levels" ON inventory_levels FOR SELECT USING (is_staff());
DROP POLICY IF EXISTS "Staff view inventory movements" ON inventory_movements;
CREATE POLICY "Staff view inventory movements" ON inventory_movements FOR SELECT USING (is_staff());
DROP POLICY IF EXISTS "Staff view batches" ON batches;
CREATE POLICY "Staff view batches" ON batches FOR SELECT USING (is_staff());

-- Orders: Customers see own, Staff sees all
DROP POLICY IF EXISTS "Customers view own orders" ON orders;
CREATE POLICY "Customers view own orders" ON orders FOR SELECT USING (
  customer_id IN (SELECT id FROM customers WHERE profile_id = auth.uid()) OR is_staff()
);
DROP POLICY IF EXISTS "Customers can insert own orders" ON orders;
CREATE POLICY "Customers can insert own orders" ON orders FOR INSERT WITH CHECK (
  customer_id IN (SELECT id FROM customers WHERE profile_id = auth.uid()) OR is_staff()
);
DROP POLICY IF EXISTS "Staff manage orders" ON orders;
CREATE POLICY "Staff manage orders" ON orders FOR ALL USING (is_staff());

-- Sales & Ledgers: Staff only (customers see invoices linked to them)
DROP POLICY IF EXISTS "Customer view own sales" ON sales;
CREATE POLICY "Customer view own sales" ON sales FOR SELECT USING (
  customer_id IN (SELECT id FROM customers WHERE profile_id = auth.uid()) OR is_staff()
);
DROP POLICY IF EXISTS "Customer view own ledger" ON customer_ledger;
CREATE POLICY "Customer view own ledger" ON customer_ledger FOR SELECT USING (
  customer_id IN (SELECT id FROM customers WHERE profile_id = auth.uid()) OR is_staff()
);

-- Suppliers & Procurement: Staff only
DROP POLICY IF EXISTS "Staff manage suppliers" ON suppliers;
CREATE POLICY "Staff manage suppliers" ON suppliers FOR ALL USING (is_staff());
DROP POLICY IF EXISTS "Staff manage purchases" ON purchases;
CREATE POLICY "Staff manage purchases" ON purchases FOR ALL USING (is_staff());

-- =====================================================================
-- 14. ATOMIC POSTGRESQL TRANSACTION STORED PROCEDURES (RPC)
-- =====================================================================

-- RPC 1: Unified Sale Transaction (POS, Online, Manual) with Row Locking
CREATE OR REPLACE FUNCTION process_sale_transaction_rpc(
  p_channel TEXT,
  p_items JSONB, -- Array of { variant_id: UUID, quantity: NUMERIC, unit_price: NUMERIC, unit_mrp: NUMERIC }
  p_payment_method payment_method_enum,
  p_customer_id UUID DEFAULT NULL,
  p_processed_by UUID DEFAULT NULL,
  p_discount_amount NUMERIC DEFAULT 0.00
) RETURNS JSONB AS $$
DECLARE
  v_item RECORD;
  v_current_stock NUMERIC;
  v_variant RECORD;
  v_customer RECORD;
  v_sale_id UUID := uuid_generate_v4();
  v_sale_number TEXT;
  v_subtotal NUMERIC := 0.00;
  v_total_amount NUMERIC := 0.00;
  v_total_cogs NUMERIC := 0.00;
  v_sale_count INT;
BEGIN
  -- 1. Sequential Invoice Generation
  SELECT COUNT(*) + 1 INTO v_sale_count FROM sales;
  v_sale_number := 'INV-' || TO_CHAR(CURRENT_DATE, 'YYYY') || '-' || LPAD(v_sale_count::TEXT, 4, '0');

  -- 2. Validate Items & Concurrency Lock
  FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(
    variant_id UUID, quantity NUMERIC, unit_price NUMERIC, unit_mrp NUMERIC
  ) LOOP
    -- Acquire exclusive row lock FOR UPDATE
    SELECT on_hand_qty INTO v_current_stock
    FROM inventory_levels
    WHERE variant_id = v_item.variant_id
    FOR UPDATE;

    IF v_current_stock IS NULL OR v_current_stock < v_item.quantity THEN
      RAISE EXCEPTION 'INSUFFICIENT_STOCK: Variant % has % available, requested %',
        v_item.variant_id, COALESCE(v_current_stock, 0), v_item.quantity;
    END IF;

    -- Lookup variant baseline cost
    SELECT * INTO v_variant FROM product_variants WHERE id = v_item.variant_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'VARIANT_NOT_FOUND: Variant % does not exist', v_item.variant_id;
    END IF;

    v_subtotal := v_subtotal + (v_item.quantity * v_item.unit_price);
    v_total_cogs := v_total_cogs + (v_item.quantity * v_variant.purchase_cost);
  END LOOP;

  v_total_amount := GREATEST(0.00, v_subtotal - COALESCE(p_discount_amount, 0.00));

  -- 3. Customer Credit Limit Check
  IF p_payment_method = 'CREDIT_ACCOUNT' THEN
    IF p_customer_id IS NULL THEN
      RAISE EXCEPTION 'CUSTOMER_REQUIRED: Credit account requires an assigned wholesale customer.';
    END IF;

    SELECT * INTO v_customer FROM customers WHERE id = p_customer_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'CUSTOMER_NOT_FOUND: Customer % does not exist', p_customer_id;
    END IF;

    IF (v_customer.outstanding_balance + v_total_amount) > v_customer.credit_limit THEN
      RAISE EXCEPTION 'CREDIT_LIMIT_EXCEEDED: Customer limit is %, current due %, requested %',
        v_customer.credit_limit, v_customer.outstanding_balance, v_total_amount;
    END IF;

    -- Update customer balance
    UPDATE customers
    SET outstanding_balance = outstanding_balance + v_total_amount
    WHERE id = p_customer_id;

    -- Append customer ledger debit
    INSERT INTO customer_ledger (
      customer_id, entry_type, amount, balance_after, reference_type, reference_id, description, created_by
    ) VALUES (
      p_customer_id, 'INVOICE_DEBIT', v_total_amount, v_customer.outstanding_balance + v_total_amount,
      'SALE', v_sale_id::TEXT, 'Invoice ' || v_sale_number || ' (' || p_channel || ')', p_processed_by
    );
  END IF;

  -- 4. Create Sale Record
  INSERT INTO sales (
    id, sale_number, channel, customer_id, status, subtotal, discount_amount, tax_amount,
    total_amount, total_cogs, payment_method, payment_status, processed_by
  ) VALUES (
    v_sale_id, v_sale_number, p_channel, p_customer_id, 'DELIVERED', v_subtotal,
    COALESCE(p_discount_amount, 0.00), 0.00, v_total_amount, v_total_cogs,
    p_payment_method, CASE WHEN p_payment_method = 'CREDIT_ACCOUNT' THEN 'PENDING'::payment_status_enum ELSE 'COMPLETED'::payment_status_enum END,
    p_processed_by
  );

  -- 5. Deduct Stock & Append Movement Records
  FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(
    variant_id UUID, quantity NUMERIC, unit_price NUMERIC, unit_mrp NUMERIC
  ) LOOP
    SELECT * INTO v_variant FROM product_variants WHERE id = v_item.variant_id;

    UPDATE inventory_levels
    SET on_hand_qty = on_hand_qty - v_item.quantity,
        updated_at = NOW()
    WHERE variant_id = v_item.variant_id;

    INSERT INTO sale_items (
      sale_id, variant_id, quantity, unit_mrp, unit_price, unit_cost, subtotal, tax_amount
    ) VALUES (
      v_sale_id, v_item.variant_id, v_item.quantity, v_item.unit_mrp, v_item.unit_price,
      v_variant.purchase_cost, (v_item.quantity * v_item.unit_price), 0.00
    );

    INSERT INTO inventory_movements (
      variant_id, movement_type, quantity_delta, unit_cost, reference_type, reference_id, reason, created_by
    ) VALUES (
      v_item.variant_id,
      CASE WHEN p_channel = 'POS' THEN 'SALE_POS'::movement_type_enum
           WHEN p_channel = 'ONLINE' THEN 'SALE_ONLINE'::movement_type_enum
           ELSE 'SALE_MANUAL'::movement_type_enum END,
      -v_item.quantity,
      v_variant.purchase_cost,
      'SALE',
      v_sale_id::TEXT,
      p_channel || ' Sale ' || v_sale_number,
      p_processed_by
    );
  END LOOP;

  RETURN jsonb_build_object(
    'sale_id', v_sale_id,
    'sale_number', v_sale_number,
    'total_amount', v_total_amount,
    'total_cogs', v_total_cogs,
    'gross_profit', (v_total_amount - v_total_cogs)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC 2: Inward Purchase / Procurement Receipt
CREATE OR REPLACE FUNCTION process_purchase_transaction_rpc(
  p_supplier_id UUID,
  p_items JSONB, -- Array of { variant_id, batch_number, expiry_date, quantity, unit_cost }
  p_paid_amount NUMERIC DEFAULT 0.00,
  p_notes TEXT DEFAULT NULL,
  p_received_by UUID DEFAULT NULL
) RETURNS JSONB AS $$
DECLARE
  v_item RECORD;
  v_purchase_id UUID := uuid_generate_v4();
  v_purchase_number TEXT;
  v_total_amount NUMERIC := 0.00;
  v_count INT;
  v_pending NUMERIC;
BEGIN
  SELECT COUNT(*) + 1 INTO v_count FROM purchases;
  v_purchase_number := 'PO-' || TO_CHAR(CURRENT_DATE, 'YYYY') || '-' || LPAD(v_count::TEXT, 4, '0');

  FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(
    variant_id UUID, batch_number TEXT, expiry_date DATE, quantity NUMERIC, unit_cost NUMERIC
  ) LOOP
    v_total_amount := v_total_amount + (v_item.quantity * v_item.unit_cost);
  END LOOP;

  v_pending := v_total_amount - COALESCE(p_paid_amount, 0.00);

  -- 1. Create Purchase Record
  INSERT INTO purchases (
    id, supplier_id, purchase_number, status, total_amount, paid_amount, payment_status, notes, received_by
  ) VALUES (
    v_purchase_id, p_supplier_id, v_purchase_number, 'RECEIVED', v_total_amount,
    COALESCE(p_paid_amount, 0.00),
    CASE WHEN v_pending <= 0 THEN 'COMPLETED'::payment_status_enum
         WHEN p_paid_amount > 0 THEN 'PARTIAL'::payment_status_enum
         ELSE 'PENDING'::payment_status_enum END,
    p_notes, p_received_by
  );

  -- 2. Update Supplier Outstanding
  IF v_pending > 0 THEN
    UPDATE suppliers
    SET outstanding_balance = outstanding_balance + v_pending
    WHERE id = p_supplier_id;
  END IF;

  -- 3. Inward Stock & Batch
  FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(
    variant_id UUID, batch_number TEXT, expiry_date DATE, quantity NUMERIC, unit_cost NUMERIC
  ) LOOP
    -- Increment inventory
    INSERT INTO inventory_levels (variant_id, on_hand_qty, reserved_qty)
    VALUES (v_item.variant_id, v_item.quantity, 0.00)
    ON CONFLICT (variant_id)
    DO UPDATE SET on_hand_qty = inventory_levels.on_hand_qty + v_item.quantity, updated_at = NOW();

    -- Create batch
    INSERT INTO batches (
      variant_id, batch_number, manufacturing_date, expiry_date, unit_cost, initial_quantity, current_quantity, supplier_id
    ) VALUES (
      v_item.variant_id, COALESCE(v_item.batch_number, 'B-' || TO_CHAR(NOW(), 'YYYYMMDDHH24MISS')),
      CURRENT_DATE, v_item.expiry_date, v_item.unit_cost, v_item.quantity, v_item.quantity, p_supplier_id
    ) ON CONFLICT (variant_id, batch_number) DO UPDATE
      SET current_quantity = batches.current_quantity + v_item.quantity;

    -- Movement record
    INSERT INTO inventory_movements (
      variant_id, movement_type, quantity_delta, unit_cost, reference_type, reference_id, reason, created_by
    ) VALUES (
      v_item.variant_id, 'PURCHASE_RECEIVE'::movement_type_enum, v_item.quantity, v_item.unit_cost,
      'PURCHASE', v_purchase_id::TEXT, 'Purchase receipt ' || v_purchase_number, p_received_by
    );
  END LOOP;

  RETURN jsonb_build_object(
    'purchase_id', v_purchase_id,
    'purchase_number', v_purchase_number,
    'total_amount', v_total_amount
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RPC 3: Record Customer Payment Collection
CREATE OR REPLACE FUNCTION record_customer_payment_rpc(
  p_customer_id UUID,
  p_amount NUMERIC,
  p_payment_method payment_method_enum,
  p_reference_notes TEXT DEFAULT NULL,
  p_recorded_by UUID DEFAULT NULL
) RETURNS JSONB AS $$
DECLARE
  v_customer RECORD;
  v_new_balance NUMERIC;
BEGIN
  IF p_amount <= 0 THEN
    RAISE EXCEPTION 'INVALID_AMOUNT: Payment amount must be greater than zero.';
  END IF;

  SELECT * INTO v_customer FROM customers WHERE id = p_customer_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'CUSTOMER_NOT_FOUND';
  END IF;

  v_new_balance := GREATEST(0.00, v_customer.outstanding_balance - p_amount);

  UPDATE customers
  SET outstanding_balance = v_new_balance
  WHERE id = p_customer_id;

  INSERT INTO customer_ledger (
    customer_id, entry_type, amount, balance_after, reference_type, description, created_by
  ) VALUES (
    p_customer_id, 'PAYMENT_CREDIT', -p_amount, v_new_balance, 'PAYMENT',
    'Payment received via ' || p_payment_method || COALESCE(' (' || p_reference_notes || ')', ''),
    p_recorded_by
  );

  RETURN jsonb_build_object(
    'customer_id', p_customer_id,
    'amount_credited', p_amount,
    'new_balance', v_new_balance
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =====================================================================
-- 15. HIGH-PERFORMANCE ANALYTICS VIEWS
-- =====================================================================

CREATE OR REPLACE VIEW inventory_valuation_vw AS
SELECT 
  COUNT(pv.id) AS total_active_skus,
  COALESCE(SUM(il.on_hand_qty), 0.00) AS total_physical_units,
  COALESCE(SUM(il.on_hand_qty * pv.purchase_cost), 0.00) AS total_inventory_cost_value,
  COALESCE(SUM(il.on_hand_qty * pv.selling_price), 0.00) AS potential_retail_sales_value,
  COALESCE(SUM(il.on_hand_qty * (pv.selling_price - pv.purchase_cost)), 0.00) AS potential_gross_profit,
  COALESCE(COUNT(CASE WHEN il.on_hand_qty <= pv.min_stock_alert THEN 1 END), 0) AS low_stock_count
FROM product_variants pv
JOIN inventory_levels il ON il.variant_id = pv.id
WHERE pv.is_active = TRUE;

CREATE OR REPLACE VIEW commercial_health_vw AS
SELECT 
  COALESCE(SUM(s.total_amount), 0.00) AS total_revenue,
  COALESCE(SUM(s.total_cogs), 0.00) AS total_cogs,
  COALESCE(SUM(s.gross_profit), 0.00) AS total_gross_profit,
  COUNT(s.id) AS total_transactions,
  COALESCE(SUM(si.quantity), 0.00) AS total_units_sold,
  COALESCE((SELECT SUM(outstanding_balance) FROM customers), 0.00) AS total_receivables
FROM sales s
LEFT JOIN sale_items si ON si.sale_id = s.id;
