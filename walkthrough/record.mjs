// Records the client walkthrough. Usage: node walkthrough/record.mjs  (dev server must be running)
// Output: walkthrough/build/frames/*.jpg + walkthrough/build/events.json  -> then run walkthrough/build.py
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE || 'http://localhost:5179';
const OUT = path.join(DIR, 'build');
const BROWSER = process.env.BROWSER || '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser';
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'frames'), { recursive: true });

const browser = await chromium.launch({
  executablePath: BROWSER,
  headless: true,
  args: ['--autoplay-policy=no-user-gesture-required', '--hide-scrollbars', '--force-device-scale-factor=1'],
});
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
await context.addInitScript({ path: path.join(DIR, 'overlay.js') });
const page = await context.newPage();
const cdp = await context.newCDPSession(page);

// ---- frame capture -------------------------------------------------------
const frames = [];
let t0 = null;
cdp.on('Page.screencastFrame', async ({ data, sessionId }) => {
  const now = Date.now();
  if (t0 === null) t0 = now;
  fs.writeFileSync(path.join(OUT, 'frames', `${String(frames.length).padStart(6, '0')}.jpg`), Buffer.from(data, 'base64'));
  frames.push(now - t0);
  cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});
const rel = () => (t0 === null ? (FAST ? Date.now() % 1e9 : 0) : Date.now() - t0);
const FAST = !!process.env.FAST;
const wait = (ms) => page.waitForTimeout(FAST ? Math.min(ms, 150) : ms);

// ---- events --------------------------------------------------------------
const ev = { captions: [], zooms: [], errors: [] };
let cur = null;
let cursor = { x: 720, y: 450 };

async function sub(text) {
  if (cur) {
    const left = FAST ? 0 : cur.start + cur.min - rel();
    if (left > 0) await wait(left);
    cur.end = rel();
  }
  cur = text ? { start: rel(), text, min: Math.max(2600, text.length * 58) } : null;
  if (cur) ev.captions.push(cur);
}
async function endSub() {
  await sub(null);
}
async function box(loc) {
  await loc.scrollIntoViewIfNeeded({ timeout: 4000 }).catch(() => {});
  const b = await loc.boundingBox({ timeout: 4000 });
  if (!b) throw new Error('no bounding box');
  return b;
}
async function moveTo(x, y, ms = 650) {
  await page.evaluate(([x, y, ms]) => window.__tour.move(x, y, ms), [x, y, ms]);
  await page.mouse.move(x, y, { steps: 8 });
  await wait(ms);
  cursor = { x, y };
}
async function click(loc, { zoom = 1.6, hold = 1100, label } = {}) {
  const b = await box(loc);
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  const a = rel();
  if (label) await page.evaluate(([r, l]) => window.__tour.highlight(r, l), [b, label]);
  await moveTo(x, y);
  await page.evaluate(([x, y]) => window.__tour.ripple(x, y), [x, y]);
  const tClick = rel();
  if (label) await page.evaluate(() => window.__tour.clear());
  await loc.click({ timeout: 4000 });
  if (zoom) ev.zooms.push({ a, peak: tClick, b: tClick + hold + 500, x, y, z: zoom });
  await wait(hold);
}
async function type(loc, text) {
  await click(loc, { hold: 200 });
  await loc.pressSequentially(text, { delay: 55 });
  await wait(300);
}
async function hl(loc, label, ms = 2600, { zoom = 0 } = {}) {
  const b = await box(loc);
  await page.evaluate(([r, l]) => window.__tour.highlight(r, l), [b, label]);
  if (zoom) ev.zooms.push({ a: rel(), peak: rel() + 600, b: rel() + ms, x: b.x + b.width / 2, y: b.y + b.height / 2, z: zoom });
  await wait(ms);
  await page.evaluate(() => window.__tour.clear());
  await wait(250);
}
async function card(html, ms) {
  await page.evaluate(() => window.__tour.hideCursor());
  await page.evaluate((h) => window.__tour.card(h), html);
  await wait(ms);
  await page.evaluate(() => window.__tour.hideCard());
  await wait(700);
  await page.evaluate(([x, y]) => window.__tour.place(x, y), [cursor.x, cursor.y]);
}
async function step(name, fn) {
  try {
    await fn();
  } catch (e) {
    const w = (e.message.match(/waiting for (.*)/) || [])[1] || '';
    ev.errors.push(`${name}: ${e.message.split('\n')[0]} | ${w.slice(0, 160)}`);
    console.error('STEP FAILED', name, e.message.split('\n')[0]);
    await page.evaluate(() => window.__tour?.clear()).catch(() => {});
  }
}
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const nav = (label) => page.locator('aside:visible').getByRole('button', { name: new RegExp(`^${esc(label)}(\\s+\\d+)?$`) });
// Innermost visible div containing all the given texts.
const panel = (...texts) => texts.reduce((l, t) => l.filter({ hasText: t }), page.locator('div:visible')).last();
const btn = (name, exact = false) => page.getByRole('button', { name, exact }).first();

// ---- tour ------------------------------------------------------------------
await page.goto(BASE + '/', { waitUntil: 'load' });
await page.evaluate(() => localStorage.clear());
await page.goto(BASE + '/', { waitUntil: 'load' });
await page.waitForSelector('video', { timeout: 15000 });
if (!FAST) await page.waitForFunction(() => document.querySelector('video').readyState >= 3, null, { timeout: 30000 });
await page.evaluate(() => scrollTo(0, 0));
await wait(1500);
await page.evaluate(() => window.__tour.card(''));
await wait(600);
if (!FAST) await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 1440, maxHeight: 900, everyNthFrame: 1 });
await wait(400);

await card(
  `<div class="k">Walkthrough</div><h1>SNS Foods</h1><p>Online store and back office</p><p style="font-size:18px;color:#a8a29e;margin-top:26px">Demo build · December 2026</p>`,
  4200,
);
await card(
  `<div class="k">Before we start</div><h1>A note on the homepage video</h1>
   <p>The scroll video on the homepage is a rough demo, at about a quarter of the final quality.</p>
   <p>It is only there to show the vision, like a pen-and-paper sketch. It is not the finished product.</p>
   <p>We will reshoot and redo it properly.</p>`,
  9500,
);

await step('homepage hero', async () => {
  await page.evaluate(() => window.__tour.place(1100, 600));
  await sub('This is the homepage. The video plays as you scroll, and the captions tell the story in six short chapters.');
  await wait(2500);
  const storeY = await page.evaluate(() => document.getElementById('store').getBoundingClientRect().top + scrollY);
  await sub('From the paddy field, to sorting and milling, to ageing, and finally your kitchen.');
  await page.evaluate(([y, ms]) => window.__tour.scrollTo(y * 0.55, ms), [storeY, FAST ? 300 : 9000]);
  await sub('Reminder: this video is a rough placeholder. The final version will be reshot in full quality.');
  const storeY2 = await page.evaluate(() => document.getElementById('store').getBoundingClientRect().top + scrollY);
  await page.evaluate(([y, ms]) => window.__tour.scrollTo(y + 2, ms), [storeY2, FAST ? 300 : 8000]);
  await wait(800);
});

await step('homepage sections', async () => {
  await sub('Below the video is the store. Categories show live product counts, and empty aisles are hidden.');
  await hl(page.locator('#store section').first(), 'Categories with live product counts', 3200);
  await sub("The client's own aged rice gets its own row.");
  await hl(page.locator('#store section').nth(1), 'SNS aged rice', 2800);
  await page.evaluate(() => window.__tour.scrollTo(document.getElementById('story').getBoundingClientRect().top + scrollY - 110, 1400));
  await sub('A short story section explains the mill: ageing, no polishing, traceable batches.');
  await hl(page.locator('#story dl'), 'Three facts that set SNS apart', 3200);
});

await step('shop', async () => {
  await sub('Let’s shop like a customer. The Shop page lists every product.');
  await click(page.locator('header').getByRole('button', { name: 'Shop', exact: true }), { zoom: 1.5 });
  await wait(800);
  await sub('Filters for brand, offers, stock and category sit on the left.');
  await hl(page.locator('aside:visible').first(), 'Filters', 2600);
  await sub('Each product card shows pack sizes, price, MRP and the saving.');
  await hl(page.locator('main .grid').filter({ has: page.getByText('Add', { exact: true }) }).locator('> *').first(), 'Product card', 2600, { zoom: 1.35 });
  await sub('Tapping Add opens the pack sizes. Each pack has its own price and stock.');
  await click(page.locator('main button:visible').filter({ hasText: /^\s*Add\s*$/ }).first());
  await wait(500);
  await click(page.getByRole('button', { name: /^add/i }).filter({ hasNotText: /selected/i }).first(), { label: 'Pick a pack size' });
  await click(page.getByRole('button', { name: /add selected to cart/i }));
  await wait(700);
});

await step('checkout', async () => {
  await sub('Checkout asks only for what delivery needs: name, phone and address.');
  await page.goto(BASE + '/checkout', { waitUntil: 'load' });
  await page.evaluate(([x, y]) => window.__tour.place(x, y), [cursor.x, cursor.y]);
  await type(page.getByPlaceholder('e.g. Ramesh Sharma'), 'Anjali Reddy');
  await type(page.getByPlaceholder('+91 98490 00000'), '9849012345');
  await type(page.getByPlaceholder('e.g. Flat 402, Sai Residency, Main Road'), 'Flat 12, Banjara Hills Road 3');
  await sub('Customers choose a delivery slot and pay by UPI, card or cash on delivery.');
  await hl(page.getByText('Select Delivery Slot', { exact: false }).locator('..'), 'Delivery slots', 2400);
  await sub('The order summary shows MRP, savings and free delivery above ₹499.');
  await hl(page.getByText('Final Payable', { exact: false }).locator('xpath=ancestor::div[3]'), 'Order summary', 2600);
  await click(page.locator('main button[type=submit]').filter({ hasText: /place order/i }).first(), { zoom: 1.4 });
  await wait(600);
  await sub('The order is placed with an invoice number. A customer record is created from the phone number.');
  await hl(page.locator('main').getByText(/Thank You/i).locator('xpath=ancestor::div[2]'), 'Order confirmed', 3200);
});

await step('back office dashboard', async () => {
  await sub('Now the back office, which the shop owner and staff use.');
  await click(page.getByRole('button', { name: 'Back office', exact: true }).first(), { zoom: 1.5 });
  await wait(900);
  if (page.url().includes('/admin/login')) {
    await sub('Staff sign in first. Owners, managers and counter staff each see only what their role allows.');
    await click(page.getByRole('button', { name: /Suresh/ }).first(), { label: 'Demo owner account' });
    const signIn = page.getByRole('button', { name: /^sign in$/i });
    if (await signIn.count()) await click(signIn.first(), { zoom: 0 });
    await page.waitForURL(/\/admin(?!\/login)/, { timeout: 8000 }).catch(() => {});
    await wait(900);
  }
  await sub('The dashboard shows revenue, gross profit, stock value and money owed by wholesale customers.');
  await hl(panel('Revenue', 'Gross profit', 'Receivables'), 'Key numbers', 3200);
  await sub('Alerts flag items below minimum stock and batches close to expiry.');
  await hl(page.getByText(/below minimum stock/).locator('xpath=ancestor::div[2]'), 'Stock alert', 2400);
});

await step('orders', async () => {
  await sub('Orders & delivery. The website order we just placed is already here.');
  await click(nav('Orders & delivery'));
  await wait(700);
  const row = page.locator('tr', { hasText: 'Anjali' }).first();
  await hl(row, 'Our new order', 2600, { zoom: 1.4 });
  await sub('Staff open an order and move it along: confirm, pack, ship and deliver, with courier labels.');
  await click(row.getByRole('button', { name: /process/i }));
  await wait(800);
  const confirm = page.getByRole('button', { name: 'Confirm Order' });
  if (await confirm.count()) await click(confirm.first(), { label: 'Confirm the order' });
  await wait(1200);
  await page.keyboard.press('Escape');
  await wait(600);
});

await step('pos', async () => {
  await sub('Point of sale, for the shop counter. Works with a barcode scanner or by tapping products.');
  await click(nav('Point of sale'));
  await wait(800);
  await click(page.getByText(/select pack/i).first(), { zoom: 1.5 });
  await wait(400);
  await click(page.getByRole('button', { name: /^add$/i }).first(), { label: 'Choose the pack' });
  await click(page.getByRole('button', { name: /add selected to sale/i }));
  await sub('Pick a payment method and complete the sale. Stock updates instantly.');
  await click(page.getByRole('button', { name: 'UPI QR', exact: true }));
  await click(page.getByRole('button', { name: /complete sale/i }), { zoom: 1.4 });
  await wait(700);
  await sub('Every counter sale prints an 80 mm thermal receipt.');
  await wait(2200);
  await click(page.getByRole('button', { name: 'Close', exact: true }).first(), { zoom: 0 });
});

await step('products', async () => {
  await sub('Products: every item with its pack sizes, prices, stock and whether it shows in the store.');
  await click(nav('Products'));
  await wait(700);
  await hl(page.locator('main table').first(), 'Catalogue', 3000);
  await sub('Products can be marked sold out or hidden without deleting them.');
  await hl(page.locator('main table tbody tr').first(), 'Availability per product', 2600, { zoom: 1.3 });
});

await step('stock', async () => {
  await sub('Stock shows quantities on hand, low-stock items and every stock movement.');
  await click(nav('Stock'));
  await wait(700);
  await sub('Manual adjustments always need a reason, so the history stays honest.');
  await click(page.getByRole('button', { name: 'Adjust', exact: true }).first());
  await wait(700);
  await hl(panel('Adjust Inventory Stock', 'Confirm Adjustment'), 'Adjust with a reason', 2800);
  await click(page.getByRole('button', { name: 'Cancel', exact: true }).first(), { zoom: 0 });
});

await step('expiry', async () => {
  await sub('Expiry lists batches by best-before date, so the oldest stock is sold first.');
  await click(nav('Expiry'));
  await wait(700);
  await hl(page.locator('main table').first().or(page.locator('main .grid').first()).first(), 'Batches by expiry date', 2800);
});

await step('reorder', async () => {
  await sub('The reorder planner looks at the last 30 days of sales and suggests what to buy before stock runs out.');
  await click(nav('Reorder'));
  await wait(700);
  await hl(page.locator('main .grid').first(), 'Lead time and target stock', 3000);
  await sub('Quantities can be edited. One click raises a purchase order with the supplier.');
  const sel = page.locator('main select').first();
  if (await sel.count()) {
    await click(sel, { zoom: 1.5, hold: 300 });
    await sel.selectOption({ index: 1 });
    await wait(600);
  }
  await click(page.getByRole('button', { name: /raise po/i }).first(), { label: 'Raise a purchase order' });
  await wait(500);
  await hl(page.locator('main .bg-emerald-50').first(), 'Purchase order created', 2600);
  await click(page.getByRole('button', { name: 'View purchases' }));
  await wait(700);
  await sub('It appears in Purchases. When goods arrive, staff receive them in batches with expiry dates.');
  await hl(page.locator('main table tbody tr').first(), 'New purchase order', 3000, { zoom: 1.35 });
});

await step('customers', async () => {
  await sub('Customers & credit: wholesale buyers with credit limits, balances and a full payment ledger.');
  await click(nav('Customers & credit'));
  await wait(900);
  await hl(page.locator('main table').first(), 'Running ledger', 3200);
});

await step('sales', async () => {
  await sub('Sales & invoices: every sale from the counter, the website and wholesale, with printable GST invoices.');
  await click(nav('Sales & invoices'));
  await wait(900);
  await hl(page.locator('main table:visible').first(), 'All sales', 3000);
});

await step('pnl', async () => {
  await sub('Profit & loss by period, channel, brand and category, with CSV export.');
  await click(nav('Profit & loss'));
  await wait(900);
  await click(page.getByRole('button', { name: '7 Days', exact: true }), { zoom: 1.4 });
  await click(page.getByRole('button', { name: 'All Time', exact: true }), { zoom: 0 });
  await hl(panel('Gross Sales', 'Cost of Goods', 'Gross Profit'), 'Revenue, costs and margin', 3000);
});

await step('activity', async () => {
  await sub('The activity log puts every stock movement, sale, order and purchase on one timeline.');
  await click(nav('Activity'));
  await wait(900);
  await hl(page.locator('main ol').first(), 'One timeline for everything', 3000);
});

await step('search', async () => {
  await sub('Press ⌘K anywhere in the back office to jump to any page, product, customer or order.');
  await moveTo(720, 300);
  await page.keyboard.press('Meta+k');
  await wait(600);
  await page.keyboard.type('sona', { delay: 110 });
  await wait(500);
  await hl(page.locator('[role=dialog]'), 'Search everything', 2800, { zoom: 1.3 });
  await page.keyboard.press('Escape');
  await wait(500);
});

await endSub();
await card(
  `<div class="k">Thank you</div><h1>That's the full tour</h1>
   <p>Store, checkout, orders, counter sales, stock, purchasing, credit and reporting, all in one system.</p>
   <p style="font-size:19px;color:#a8a29e;margin-top:26px">The homepage video shown is a rough demo. It will be redone properly.</p>`,
  6500,
);

if (!FAST) await cdp.send('Page.stopScreencast');
fs.writeFileSync(path.join(OUT, 'events.json'), JSON.stringify({ frames, end: rel(), ...ev }, null, 1));
console.log('frames', frames.length, 'duration', (rel() / 1000).toFixed(1), 's', 'errors', ev.errors);
await browser.close();
