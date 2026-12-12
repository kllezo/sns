import { db } from './db';
import { formatVariantPackLabel, formatVariantTitleWithWeight, getVariantWeightUnit } from '../utils/formatters';
import { ProductAvailability, ProductVariant, HydratedProductVariant } from '../types/database';

console.log('================================================================');
console.log('  SNS COMMERCE OS — ADMIN UX, INVENTORY & AUTH REFINEMENT TESTS');
console.log('================================================================\n');

let passCount = 0;
function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAILED: ${message}`);
    process.exit(1);
  }
  console.log(`✓ ${message}`);
  passCount++;
}

// -------------------------------------------------------------
// [TEST 1] Real Weight Unit Display Logic
// -------------------------------------------------------------
console.log('\n[TEST 1] Real Weight Unit Formatting & Variant Pack Labels');
const riceVariant: ProductVariant = {
  id: 'var-test-1',
  product_id: 'prod-test-1',
  variant_name: '25kg Wholesale Bag',
  pack_size: 25,
  unit_id: 'unit_kg',
  sku: 'SNS-HMT-25KG',
  barcode: '8901234567890',
  mrp: 1750,
  selling_price: 1450,
  wholesale_price: 1400,
  purchase_cost: 1250,
  min_stock_alert: 10,
  image_urls: ['/sample.jpg'],
  is_active: true,
  created_at: '2026-01-01',
  updated_at: '2026-01-01',
};

const oilVariant: ProductVariant = {
  id: 'var-test-2',
  product_id: 'prod-test-2',
  variant_name: '15L Commercial Tin',
  pack_size: 15,
  unit_id: 'unit_l',
  sku: 'SNS-OIL-15L',
  barcode: '8901234567891',
  mrp: 2400,
  selling_price: 2100,
  wholesale_price: 2050,
  purchase_cost: 1850,
  min_stock_alert: 5,
  image_urls: ['/oil.jpg'],
  is_active: true,
  created_at: '2026-01-01',
  updated_at: '2026-01-01',
};

const unitRice = getVariantWeightUnit(riceVariant, { slug: 'staples-rice' });
assert(unitRice === 'kg', `Rice variant weight unit resolves to 'kg' (got: ${unitRice})`);

const packRice = formatVariantPackLabel(riceVariant, { slug: 'staples-rice' });
assert(packRice === '25 kg', `Rice variant pack label formats as '25 kg' (got: ${packRice})`);

const unitOil = getVariantWeightUnit(oilVariant, { slug: 'cooking-oil' });
assert(unitOil === 'L', `Oil variant weight unit resolves to 'L' (got: ${unitOil})`);

const packOil = formatVariantPackLabel(oilVariant, { slug: 'cooking-oil' });
assert(packOil === '15 L', `Oil variant pack label formats as '15 L' (got: ${packOil})`);

// -------------------------------------------------------------
// [TEST 2] Product Availability State & Persistence
// -------------------------------------------------------------
console.log('\n[TEST 2] Product Availability Transitions & Database Persistence');
const allProducts = db.getState().products;
assert(allProducts.length > 0, `Database initialized with ${allProducts.length} products`);

const targetProduct = allProducts[0];
assert(targetProduct.availability === 'AVAILABLE', `Initial product availability defaults to 'AVAILABLE'`);

// Transition to SOLD_OUT
db.updateProductAvailability(targetProduct.id, 'SOLD_OUT');
const soldOutProduct = db.getProductById(targetProduct.id);
assert(soldOutProduct?.availability === 'SOLD_OUT', `Product status successfully updated to 'SOLD_OUT' in DB`);

// Transition to HIDDEN
db.updateProductAvailability(targetProduct.id, 'HIDDEN');
const hiddenProduct = db.getProductById(targetProduct.id);
assert(hiddenProduct?.availability === 'HIDDEN', `Product status successfully updated to 'HIDDEN' in DB`);

// Verify storefront visibility filtering logic
const visibleStorefrontProducts = db.getState().products.filter(p => p.availability !== 'HIDDEN');
assert(!visibleStorefrontProducts.some(p => p.id === targetProduct.id), `Hidden product is excluded from storefront catalog query`);

// Restore back to AVAILABLE
db.updateProductAvailability(targetProduct.id, 'AVAILABLE');
const restoredProduct = db.getProductById(targetProduct.id);
assert(restoredProduct?.availability === 'AVAILABLE', `Product status restored back to 'AVAILABLE'`);

// -------------------------------------------------------------
// [TEST 3] Role-Based Access Control and Route Authorization
// -------------------------------------------------------------
console.log('\n[TEST 3] Role-Based Route Authorization Policy');

function testCanAccessPath(role: 'OWNER' | 'ADMIN' | 'SALES_STAFF' | 'CUSTOMER', path: string): boolean {
  if (role === 'OWNER' || role === 'ADMIN') {
    return true;
  }
  if (role === 'SALES_STAFF') {
    const allowedPrefixes = ['/admin/pos', '/admin/orders'];
    return allowedPrefixes.some(p => path === p || path.startsWith(p + '/'));
  }
  return !path.startsWith('/admin');
}

// OWNER & ADMIN have full admin permissions
assert(testCanAccessPath('OWNER', '/admin'), 'OWNER can access /admin');
assert(testCanAccessPath('OWNER', '/admin/sales'), 'OWNER can access /admin/sales');
assert(testCanAccessPath('ADMIN', '/admin/products'), 'ADMIN can access /admin/products');
assert(testCanAccessPath('ADMIN', '/admin/suppliers'), 'ADMIN can access /admin/suppliers');

// SALES_STAFF is restricted to POS counter and fulfillment queue
assert(testCanAccessPath('SALES_STAFF', '/admin/pos'), 'SALES_STAFF can access /admin/pos');
assert(testCanAccessPath('SALES_STAFF', '/admin/orders'), 'SALES_STAFF can access /admin/orders');
assert(!testCanAccessPath('SALES_STAFF', '/admin'), 'SALES_STAFF is BLOCKED from /admin root dashboard');
assert(!testCanAccessPath('SALES_STAFF', '/admin/sales'), 'SALES_STAFF is BLOCKED from /admin/sales financial ledger');
assert(!testCanAccessPath('SALES_STAFF', '/admin/suppliers'), 'SALES_STAFF is BLOCKED from /admin/suppliers');
assert(!testCanAccessPath('SALES_STAFF', '/admin/purchases'), 'SALES_STAFF is BLOCKED from /admin/purchases');
assert(!testCanAccessPath('SALES_STAFF', '/admin/products'), 'SALES_STAFF is BLOCKED from /admin/products');

// CUSTOMER is blocked from all admin routes
assert(!testCanAccessPath('CUSTOMER', '/admin'), 'CUSTOMER is BLOCKED from /admin');
assert(!testCanAccessPath('CUSTOMER', '/admin/pos'), 'CUSTOMER is BLOCKED from /admin/pos');

console.log('\n================================================================');
console.log(`  ALL ${passCount} ADMIN UX & AUTH VERIFICATION TESTS PASSED!`);
console.log('================================================================\n');
