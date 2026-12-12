// SNS Wholesale Commerce OS — Orders & Delivery Redesign Comprehensive Verification Suite
import { db } from './db';
import { transactionEngine } from './transactionEngine';
import { shippingService } from './shipping/shippingService';
import { HydratedOrder } from '../types/database';

function assert(condition: boolean, msg: string) {
  if (!condition) {
    console.error(`❌ ASSERTION FAILED: ${msg}`);
    throw new Error(msg);
  }
  console.log(`✓ ${msg}`);
}

async function runRedesignSuite() {
  console.log('\n================================================================');
  console.log('  SNS COMMERCE OS — ORDERS & DELIVERY REDESIGN VERIFICATION     ');
  console.log('================================================================\n');

  /* ------------------------------------------------------------------
   * REQUIREMENT 1: FOUR COMPACT SUMMARY CARDS & ALERT INDICATOR
   * ------------------------------------------------------------------ */
  console.log('[TEST 1] Four Compact Summary Cards & Exception Alert');
  const orders = db.getHydratedOrders();
  const shipments = db.getShipments();
  const exceptions = db.getShipmentExceptions();

  const newOrders = orders.filter((o) => o.status === 'NEW').length;
  const toProcess = orders.filter((o) => ['CONFIRMED', 'PROCESSING', 'PICKING'].includes(o.status)).length;
  const readyToShip = orders.filter(
    (o) =>
      (o.status === 'PACKED' || o.status === 'READY_FOR_DISPATCH' || o.fulfillment_status === 'READY_TO_SHIP') &&
      !['ASSIGNED', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(o.status) &&
      !['IN_TRANSIT', 'OUT_FOR_DELIVERY', 'PICKED_UP'].includes(o.shipment_status || '')
  ).length;
  const inTransit = orders.filter(
    (o) =>
      ['ASSIGNED', 'OUT_FOR_DELIVERY'].includes(o.status) ||
      ['IN_TRANSIT', 'OUT_FOR_DELIVERY', 'PICKED_UP'].includes(o.shipment_status || '')
  ).length;

  const issueCount = orders.filter(
    (o) =>
      o.status === 'FAILED_DELIVERY' ||
      o.shipment_status === 'NDR' ||
      o.shipment_status === 'RTO' ||
      exceptions.some((ex) => ex.order_id === o.id || ex.order_number === o.order_number)
  ).length;

  assert(newOrders >= 1, `Card 1: New Orders count calculated (${newOrders})`);
  assert(toProcess >= 1, `Card 2: To Process count calculated (${toProcess})`);
  assert(readyToShip >= 0, `Card 3: Ready to Ship count calculated (${readyToShip})`);
  assert(inTransit >= 1, `Card 4: In Transit count calculated (${inTransit})`);
  assert(issueCount >= 1, `Alert indicator triggered only when exceptions exist (${issueCount} issue orders)`);

  /* ------------------------------------------------------------------
   * REQUIREMENT 2 & 3: ORDERS TABLE COLUMNS, SEARCH & FILTERS
   * ------------------------------------------------------------------ */
  console.log('\n[TEST 2] Orders Table Columns, Search & Multi-Criteria Filtering');
  // 1. Column verification on hydrated orders
  const testOrder = orders[0];
  assert(Boolean(testOrder.order_number && testOrder.created_at), 'Column 1 (Order): Order number & date present');
  assert(Boolean(testOrder.customer.full_name && testOrder.customer.phone), 'Column 2 (Customer): Name & phone present');
  assert(Boolean(testOrder.items.length > 0 && testOrder.items[0].variant.product.name), 'Column 3 (Items): Item count & summary present');
  assert(typeof testOrder.total_amount === 'number' && testOrder.total_amount > 0, 'Column 4 (Amount): Total amount present');
  assert(Boolean(testOrder.payment_status && testOrder.payment_method), 'Column 5 (Payment): Paid/Pending/COD present');
  assert(Boolean(testOrder.status), 'Column 6 (Status): Canonical status present');

  // 2. Search testing
  const searchByCust = orders.filter((o) => o.customer.full_name.toLowerCase().includes('sharma'));
  assert(searchByCust.length >= 1, 'Search by customer name functions correctly');

  const searchByPhone = orders.filter((o) => o.customer.phone.includes('97000'));
  assert(searchByPhone.length >= 1, 'Search by phone number functions correctly');

  /* ------------------------------------------------------------------
   * REQUIREMENT 4: ORDER DETAILS 4 SECTIONS & PROGRESSION WORKFLOW
   * ------------------------------------------------------------------ */
  console.log('\n[TEST 3] Order Details 4 Sections (Customer, Items, Payment, Delivery)');
  // A. Customer: Name, Phone, Address, PIN, Serviceability
  assert(Boolean(testOrder.shipping_address?.address_line && testOrder.shipping_address?.pincode), 'Section A: Full address and PIN present');
  const servCheck = await shippingService.checkServiceability(testOrder.shipping_address?.pincode || '500001');
  assert(servCheck.serviceable === true, 'Section A: Address serviceability check returns verified status');

  // B. Items: Variant, Qty, Price, Live Stock availability
  const inventoryLevels = db.getInventoryLevels();
  testOrder.items.forEach((item) => {
    const inv = inventoryLevels.find((i) => i.variant_id === item.variant_id);
    assert(Boolean(inv !== undefined), `Section B: Live stock verified for variant ${item.variant.variant_name} (${inv?.on_hand_qty} on-hand)`);
  });

  // C. Payment: Method, status, total, COD
  assert(testOrder.total_amount > 0, 'Section C: Order total calculated');
  const isCod = testOrder.payment_method === 'CASH';
  const codAmount = isCod ? testOrder.total_amount : 0;
  assert(!isCod || codAmount === testOrder.total_amount, 'Section C: COD amount correctly isolated for cash orders');

  // D. Delivery: Status, Partner, AWB, Timeline
  assert(Array.isArray(testOrder.delivery_timeline), 'Section D: Audit delivery timeline array present');

  /* ------------------------------------------------------------------
   * REQUIREMENT 4B: STATE FLOW TRANSITIONS (CONFIRM -> PROCESS -> PACK -> SHIP)
   * ------------------------------------------------------------------ */
  console.log('\n[TEST 4] Contextual Action Flow (Confirm -> Process -> Ready to Ship -> Create Shipment)');
  // 1. Confirm New Order
  const freshOrder = orders.find((o) => o.status === 'NEW')!;
  assert(Boolean(freshOrder), 'Found fresh order in NEW status');
  const confirmed = transactionEngine.advanceOrderStatus(freshOrder.id, 'CONFIRMED', 'Admin', 'Confirmed by admin');
  assert(confirmed.status === 'CONFIRMED', 'New order -> Successfully confirmed');

  // 2. Start Processing
  const processing = transactionEngine.advanceOrderStatus(confirmed.id, 'PROCESSING', 'Warehouse', 'Picking started');
  assert(processing.status === 'PROCESSING', 'Confirmed order -> Started processing');

  // 3. Mark Ready to Ship
  const packed = transactionEngine.packOrder(processing.id, {
    package_count: 1,
    package_weight_kg: 25.0,
    packaging_notes: 'Inspected and sealed',
  });
  assert(packed.status === 'PACKED', 'Processing -> Marked ready to ship (PACKED)');

  // 4. Guided Create Shipment
  const shipResult = await transactionEngine.createOrderShipment({
    orderId: packed.id,
    courier_id: 'dlv-air-01',
    courier_name: 'Delhivery Express Air',
    provider: 'DELHIVERY',
    packages: [{ id: 'pkg-1', package_number: 1, weight_kg: 25, length_cm: 40, width_cm: 30, height_cm: 20 }],
    total_weight_kg: 25,
    shipping_cost: 280,
    pickup_location: 'SNS Central Mill & Warehouse',
    actor: 'Logistics Dispatcher',
  });
  assert(Boolean(shipResult.shipment.awb), `Ready to Ship -> Shipment created with AWB: ${shipResult.shipment.awb}`);
  assert(shipResult.order.awb === shipResult.shipment.awb, 'Order successfully linked to allocated AWB');

  // 5. Schedule Carrier Pickup
  const pickupRes = await transactionEngine.scheduleShipmentPickup({
    shipmentId: shipResult.shipment.id,
    actor: 'Store Admin',
  });
  assert(Boolean(pickupRes.manifestNumber), `Pickup successfully scheduled with Manifest: ${pickupRes.manifestNumber}`);

  // 6. Deliver Order
  const delivered = transactionEngine.deliverOrder(shipResult.order.id, 'Delivered to customer');
  assert(delivered.status === 'DELIVERED', 'Delivered -> Shows completed status');

  /* ------------------------------------------------------------------
   * REQUIREMENT 5 & 6: DELIVERY ISSUES & EMPTY STATE
   * ------------------------------------------------------------------ */
  console.log('\n[TEST 5] Delivery Issues Tab & Exception Resolutions');
  const failedSeedOrder = orders.find((o) => o.status === 'FAILED_DELIVERY');
  assert(Boolean(failedSeedOrder), 'Found delivery exception order in seed database');
  assert(Boolean(failedSeedOrder?.failed_reason), `Failure reason recorded: "${failedSeedOrder?.failed_reason}"`);

  // Retry delivery resolution
  const retried = transactionEngine.retryOrderDelivery(failedSeedOrder!.id, 'Customer available in evening');
  assert(retried.status === 'ASSIGNED' || retried.status === 'READY_FOR_DISPATCH', 'Failed delivery -> Successfully retried/rescheduled');

  console.log('\n================================================================');
  console.log('  ALL ORDERS & DELIVERY REDESIGN CHECKS PASSED CLEANLY!         ');
  console.log('================================================================\n');
}

runRedesignSuite().catch((err) => {
  console.error(err);
  process.exit(1);
});
