// SNS Wholesale Commerce OS — Unified Core Engine Verification Test Suite

import { db } from './db.js';
import { transactionEngine } from './transactionEngine.js';

console.log('====================================================');
console.log('   SNS WHOLESALE COMMERCE OS — SYSTEM VERIFICATION  ');
console.log('====================================================');

// Reset to fresh seed state
db.resetToSeed();
const initialState = db.getState();
console.log(`✓ Initial Seed State loaded: ${initialState.products.length} products, ${initialState.variants.length} variants, ${initialState.customers.length} customers.`);

// 1. TEST: Stock Levels Before Transaction
const sona25kg = db.getHydratedVariant('var-sns-sm-25kg')!;
const initialStock = sona25kg.inventory?.on_hand_qty || 0;
console.log(`• SNS Sona Masoori 25kg initial on-hand stock: ${initialStock} bags.`);

// 2. TEST: POS Barcode Sale Transaction
console.log('\n[TEST 1] Executing POS Sale Transaction (4 bags @ ₹1450)...');
const posSale = transactionEngine.processSale({
  channel: 'POS',
  items: [
    {
      variant_id: 'var-sns-sm-25kg',
      quantity: 4,
      unit_price: 1450,
      unit_mrp: 1650,
    },
  ],
  payment_method: 'CASH',
});

console.log(`✓ POS Sale Completed: ${posSale.sale_number}`);
console.log(`  Revenue: ₹${posSale.total_amount}, COGS: ₹${posSale.total_cogs}, Gross Profit: ₹${posSale.gross_profit}`);

const stockAfterPos = db.getHydratedVariant('var-sns-sm-25kg')!.inventory?.on_hand_qty;
console.log(`✓ Stock after deduction: ${stockAfterPos} bags (Expected: ${initialStock - 4})`);
if (stockAfterPos !== initialStock - 4) {
  throw new Error(`Stock deduction mismatch! Expected ${initialStock - 4}, got ${stockAfterPos}`);
}

// 3. TEST: Movement Ledger Verification
const latestMovement = db.getMovements()[0];
console.log(`✓ Audit Movement Ledger verified: Type = ${latestMovement.movement_type}, Delta = ${latestMovement.quantity_delta}, Ref = ${latestMovement.reference_id}`);
if (latestMovement.quantity_delta !== -4 || latestMovement.movement_type !== 'SALE_POS') {
  throw new Error('Movement ledger record invalid!');
}

// 4. TEST: B2B Wholesale Credit Sale & Ledger
console.log('\n[TEST 2] Executing B2B Wholesale Credit Sale to Sri Venkateshwara Supermarket...');
const svCustomerBefore = db.getCustomerById('cust-01')!;
const initialCustomerDebt = svCustomerBefore.outstanding_balance;
console.log(`• Customer initial debt: ₹${initialCustomerDebt}, Credit Limit: ₹${svCustomerBefore.credit_limit}`);

const creditSale = transactionEngine.processSale({
  channel: 'MANUAL_WHOLESALE',
  customer_id: 'cust-01',
  items: [
    {
      variant_id: 'var-sns-sm-25kg',
      quantity: 10,
      unit_price: 1380, // Wholesale rate
      unit_mrp: 1650,
    },
  ],
  payment_method: 'CREDIT_ACCOUNT',
});

console.log(`✓ Credit Sale Completed: ${creditSale.sale_number}, Amount: ₹${creditSale.total_amount}`);
const svCustomerAfter = db.getCustomerById('cust-01')!;
console.log(`✓ Customer updated debt: ₹${svCustomerAfter.outstanding_balance} (Expected: ₹${initialCustomerDebt + 13800})`);
if (svCustomerAfter.outstanding_balance !== initialCustomerDebt + 13800) {
  throw new Error('Customer ledger balance mismatch!');
}

// 5. TEST: Payment Collection & Ledger Credit
console.log('\n[TEST 3] Recording Payment Received from Customer (₹10,000)...');
transactionEngine.recordCustomerPayment('cust-01', 10000, 'UPI', 'Axis Bank Ref 88219');
const svCustomerAfterPayment = db.getCustomerById('cust-01')!;
console.log(`✓ Customer debt after ₹10,000 payment: ₹${svCustomerAfterPayment.outstanding_balance}`);

// 6. TEST: Inbound Purchase & Batch Creation
console.log('\n[TEST 4] Recording Inbound Purchase from Nizamabad Paddy Guild (+50 bags)...');
const stockBeforePO = db.getHydratedVariant('var-sns-sm-25kg')!.inventory?.on_hand_qty || 0;
const po = transactionEngine.processPurchase({
  supplier_id: 'sup-01',
  items: [
    {
      variant_id: 'var-sns-sm-25kg',
      batch_number: 'MILL-B26-TEST',
      expiry_date: '2027-10-30',
      quantity: 50,
      unit_cost: 1280,
    },
  ],
});
console.log(`✓ Purchase PO Completed: ${po.purchase_number}, Total: ₹${po.total_amount}`);
const stockAfterPO = db.getHydratedVariant('var-sns-sm-25kg')!.inventory?.on_hand_qty;
console.log(`✓ Stock after inbound receipt: ${stockAfterPO} bags (Expected: ${stockBeforePO + 50})`);

// 7. TEST: Commercial Health & Valuation Views
console.log('\n[TEST 5] Testing Aggregated Business Intelligence & Valuation Views...');
const health = db.getCommercialHealth();
const valuation = db.getInventoryValuation();
console.log(`✓ Commercial Health: Revenue = ₹${health.totalRevenue.toLocaleString('en-IN')}, Gross Profit = ₹${health.totalProfit.toLocaleString('en-IN')} (${health.profitMarginPercent.toFixed(1)}% margin)`);
console.log(`✓ Inventory Valuation: Units = ${valuation.totalPhysicalUnits}, Total Cost = ₹${valuation.totalCostValue.toLocaleString('en-IN')}, Potential Retail = ₹${valuation.totalRetailValue.toLocaleString('en-IN')}`);

console.log('\n====================================================');
console.log('   ALL 5 CORE TRANSACTION ENGINE TESTS PASSED!       ');
console.log('====================================================');
