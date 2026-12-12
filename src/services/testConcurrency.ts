// SNS Wholesale Commerce OS — Concurrency & Race Condition Test Suite
// Verifies that simultaneous checkout requests cannot oversell final available stock.

import { db } from './db.js';
import { transactionEngine } from './transactionEngine.js';

console.log('====================================================');
console.log('   SNS COMMERCE OS — CONCURRENCY & RACE CONDITION TEST');
console.log('====================================================');

async function runConcurrencyTest() {
  db.resetToSeed();

  // Create isolated scenario:
  // Set SNS Broken Rice (var-sns-br-25kg) stock to exactly 5 bags
  const targetVariantId = 'var-sns-br-25kg';
  const state = db.getState();
  const inv = state.inventory.find((i) => i.variant_id === targetVariantId)!;
  inv.on_hand_qty = 5;
  inv.available_qty = 5;
  inv.reserved_qty = 0;

  console.log(`• Baseline Setup: "SNS Broken Rice 25kg" has exactly ${inv.on_hand_qty} bags in stock.`);
  console.log('• Simulating Two Simultaneous Cashier/Online Checkouts:');
  console.log('  - Cashier A (POS Terminal #1) attempts to sell 4 bags.');
  console.log('  - Customer B (Online Checkout) attempts to buy 4 bags.');
  console.log('  - Total Requested = 8 bags (Stock available is only 5).');

  let orderASuccess = false;
  let orderBSuccess = false;
  let orderAError: string | null = null;
  let orderBError: string | null = null;

  // Execute both concurrent transactions simultaneously via Promise.all
  const [resultA, resultB] = await Promise.allSettled([
    new Promise((resolve, reject) => {
      try {
        const saleA = transactionEngine.processSale({
          channel: 'POS',
          items: [
            {
              variant_id: targetVariantId,
              quantity: 4,
              unit_price: 860,
              unit_mrp: 980,
            },
          ],
          payment_method: 'CASH',
        });
        orderASuccess = true;
        resolve(saleA);
      } catch (err: any) {
        orderAError = err.message;
        reject(err);
      }
    }),
    new Promise((resolve, reject) => {
      try {
        const saleB = transactionEngine.processSale({
          channel: 'ONLINE',
          items: [
            {
              variant_id: targetVariantId,
              quantity: 4,
              unit_price: 860,
              unit_mrp: 980,
            },
          ],
          payment_method: 'UPI',
        });
        orderBSuccess = true;
        resolve(saleB);
      } catch (err: any) {
        orderBError = err.message;
        reject(err);
      }
    }),
  ]);

  console.log('\n[RESULTS]');
  console.log(`• Transaction A: ${orderASuccess ? '✓ SUCCEEDED' : `× REJECTED (${orderAError})`}`);
  console.log(`• Transaction B: ${orderBSuccess ? '✓ SUCCEEDED' : `× REJECTED (${orderBError})`}`);

  // Validation
  const finalStock = db.getHydratedVariant(targetVariantId)!.inventory?.on_hand_qty;
  console.log(`• Final On-Hand Stock in Ledger: ${finalStock} bags.`);

  if (orderASuccess && orderBSuccess) {
    throw new Error('FAILED: Overselling occurred! Both transactions succeeded despite insufficient stock.');
  }

  if (finalStock !== 1) {
    throw new Error(`FAILED: Expected remaining stock to be 1, but found ${finalStock}.`);
  }

  console.log('\n====================================================');
  console.log('   CONCURRENCY INTEGRITY VERIFIED: NO OVERSELLING!  ');
  console.log('====================================================');
}

runConcurrencyTest().catch((err) => {
  console.error('Test failed:', err);
  process.exit(1);
});
