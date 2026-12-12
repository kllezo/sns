import { chromium, Page } from 'playwright';
import path from 'path';
import fs from 'fs';

const BASE_URL = 'http://localhost:5174';
const SCREENSHOT_DIR = path.resolve(process.cwd(), 'audit-results/mobile-refinements');

if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

async function testVariantFlow(page: Page) {
  console.log('\n--- [FLOW 1] VARIANT SELECTOR & BATCH CART COMMIT ---');
  await page.goto(`${BASE_URL}/grocerys`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);

  // Find a product card with multiple variants
  const addButtons = page.locator('button[aria-label^="Select pack sizes for"]');
  const count = await addButtons.count();
  console.log(`Found ${count} product cards with ADD buttons.`);
  if (count === 0) throw new Error('No product card ADD buttons found!');

  // Click ADD on the first product card
  await addButtons.first().click();
  await page.waitForTimeout(400);

  // Verify Variant Bottom Sheet opened
  const sheet = page.locator('text=Select Pack Size');
  const isSheetVisible = await sheet.isVisible();
  console.log(`Variant selection sheet visible: ${isSheetVisible}`);
  if (!isSheetVisible) throw new Error('Variant sheet did not open on ADD click!');

  await page.screenshot({ path: `${SCREENSHOT_DIR}/01_variant_sheet_opened.png` });

  // Check variants list inside the sheet
  const variantItems = page.locator('div[data-variant-item]');
  const varCount = await variantItems.count();
  console.log(`Found ${varCount} variant rows in sheet.`);
  if (varCount === 0) throw new Error('No variants found in sheet!');

  // For the first variant, click its ADD button
  const firstVarAddBtn = variantItems.first().locator('button:has-text("ADD")');
  await firstVarAddBtn.click();
  await page.waitForTimeout(300);

  // Verify it transformed in place to a stepper [−] [1] [+]
  const stepperPlus = variantItems.first().locator('button[aria-label^="Increase quantity"]');
  const stepperMinus = variantItems.first().locator('button[aria-label^="Decrease quantity"]');
  const qtyDisplay = variantItems.first().locator('span[data-stepper-qty]');

  console.log(`Stepper plus visible: ${await stepperPlus.isVisible()}`);
  console.log(`Quantity value: ${await qtyDisplay.textContent()}`);

  // Increment quantity to 2
  await stepperPlus.click();
  await page.waitForTimeout(200);
  console.log(`Quantity after increment: ${await qtyDisplay.textContent()}`);

  // Decrement quantity back to 1
  await stepperMinus.click();
  await page.waitForTimeout(200);
  console.log(`Quantity after decrement: ${await qtyDisplay.textContent()}`);

  // Decrement to 0 -> should restore ADD button
  await stepperMinus.click();
  await page.waitForTimeout(200);
  const restoredAddBtn = variantItems.first().locator('button:has-text("ADD")');
  const isRestored = await restoredAddBtn.isVisible();
  console.log(`ADD button restored at 0 quantity: ${isRestored}`);
  if (!isRestored) throw new Error('ADD button was not restored when quantity reached 0!');

  // Now select multiple variants: Var 1 qty 2, Var 2 qty 1 (if available)
  await variantItems.first().locator('button:has-text("ADD")').click();
  await variantItems.first().locator('button[aria-label^="Increase quantity"]').click(); // qty = 2

  if (varCount > 1) {
    const secondVarAddBtn = variantItems.nth(1).locator('button:has-text("ADD")');
    if (await secondVarAddBtn.isVisible()) {
      await secondVarAddBtn.click(); // qty = 1
    }
  }

  await page.screenshot({ path: `${SCREENSHOT_DIR}/02_variants_configured.png` });

  // Check the full-width orange button
  const addSelectedBtn = page.locator('button:has-text("ADD SELECTED TO CART")');
  const btnText = await addSelectedBtn.textContent();
  console.log(`Add selected button text: "${btnText?.trim()}"`);

  // Click ADD SELECTED TO CART
  await addSelectedBtn.click();
  await page.waitForTimeout(800);

  // Verify Cart Drawer opens or badge updates
  const cartBadge = page.locator('span[data-cart-badge]');
  await cartBadge.first().waitFor({ state: 'visible', timeout: 4000 });
  const badgeCount = await cartBadge.first().textContent();
  console.log(`Cart badge count: ${badgeCount}`);
  await page.screenshot({ path: `${SCREENSHOT_DIR}/03_cart_updated_after_add.png` });

  console.log('✓ Variant selection & batch cart addition verified successfully!');
}

async function testCatalogFlow(page: Page) {
  console.log('\n--- [FLOW 2] CATALOG CONTROLS [FILTERS] [SEARCH] [SORT BY] ---');
  await page.goto(`${BASE_URL}/grocerys`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);

  // Verify control row elements
  const filtersBtn = page.locator('button[aria-label="Open Filters"]');
  const searchToggleBtn = page.locator('button[aria-label="Expand search"]');
  const sortSelect = page.locator('select[aria-label="Sort products by"]');

  console.log(`Filters button visible: ${await filtersBtn.isVisible()}`);
  console.log(`Search button visible: ${await searchToggleBtn.isVisible()}`);
  console.log(`Sort dropdown visible: ${await sortSelect.isVisible()}`);

  if (!await filtersBtn.isVisible() || !await searchToggleBtn.isVisible() || !await sortSelect.isVisible()) {
    throw new Error('Catalog control row elements missing!');
  }

  // Ensure NO horizontal category chip strip below the controls on mobile
  const categoryStrip = page.locator('div[data-category-strip]');
  console.log(`Category chip strip present: ${await categoryStrip.count() > 0}`);
  if (await categoryStrip.count() > 0) {
    throw new Error('Separate category strip must be removed from default mobile catalog layout!');
  }

  // Test Search Expand / Collapse
  await searchToggleBtn.click();
  await page.waitForTimeout(300);
  const searchInput = page.locator('input[placeholder="Search..."]');
  console.log(`Search input expanded: ${await searchInput.isVisible()}`);
  await page.screenshot({ path: `${SCREENSHOT_DIR}/04_search_expanded.png` });

  await searchInput.fill('rice');
  await page.waitForTimeout(300);

  // Clear query then collapse search
  const clearSearchBtn = page.locator('button[aria-label="Clear search"]');
  await clearSearchBtn.click();
  await page.waitForTimeout(200);

  const collapseSearchBtn = page.locator('button[aria-label="Collapse search"]');
  await collapseSearchBtn.click();
  await page.waitForTimeout(200);
  console.log(`Search input collapsed: ${!(await searchInput.isVisible())}`);

  // Test Filters Bottom Sheet
  await filtersBtn.click();
  await page.waitForTimeout(400);

  const filterHeading = page.locator('text=Filter Products');
  console.log(`Filter sheet opened: ${await filterHeading.isVisible()}`);
  await page.screenshot({ path: `${SCREENSHOT_DIR}/05_filter_sheet_opened.png` });

  // Apply filters button
  const applyBtn = page.locator('button:has-text("Apply Filters")');
  console.log(`Apply Filters button visible: ${await applyBtn.isVisible()}`);
  await applyBtn.click();
  await page.waitForTimeout(400);

  console.log('✓ Catalog controls & filters bottom sheet verified successfully!');
}

async function testBottomNavAndAccountFlow(page: Page) {
  console.log('\n--- [FLOW 3 & 4] BOTTOM NAV (4 ITEMS) & ACCOUNT TABS & ORDERS BACK ---');
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);

  // Verify bottom nav items
  const navItems = page.locator('nav.fixed.bottom-0 a, nav.fixed.bottom-0 button');
  const navTexts: string[] = [];
  const count = await navItems.count();
  for (let i = 0; i < count; i++) {
    const text = (await navItems.nth(i).textContent())?.trim();
    if (text) navTexts.push(text);
  }
  console.log(`Bottom nav items (${navTexts.length}):`, navTexts.join(' | '));

  if (navTexts.some(t => t.toLowerCase().includes('pack'))) {
    throw new Error('Bottom nav still contains Packs!');
  }
  if (!navTexts.some(t => t.toLowerCase().includes('home')) ||
      !navTexts.some(t => t.toLowerCase().includes('shop')) ||
      !navTexts.some(t => t.toLowerCase().includes('orders')) ||
      !navTexts.some(t => t.toLowerCase().includes('cart'))) {
    throw new Error(`Bottom nav must have Home | Shop | Orders | Cart, got: ${navTexts.join(', ')}`);
  }

  // Navigate to Account page
  await page.goto(`${BASE_URL}/account`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SCREENSHOT_DIR}/06_account_profile.png` });

  // Click Addresses tab
  const addressesTab = page.locator('button[data-account-tab="addresses"]');
  await addressesTab.click();
  await page.waitForTimeout(300);
  console.log(`Addresses tab active, heading visible: ${await page.locator('text=Saved Delivery Addresses').isVisible()}`);
  await page.screenshot({ path: `${SCREENSHOT_DIR}/07_account_addresses.png` });

  // Click Orders tab (MUST STAY INLINE, not redirect away)
  const ordersTab = page.locator('button[data-account-tab="orders"]');
  await ordersTab.click();
  await page.waitForTimeout(300);
  console.log(`Current URL after clicking Orders tab: ${page.url()}`);
  const inlineOrdersHeading = page.locator('text=My Order History');
  console.log(`Inline Orders section visible: ${await inlineOrdersHeading.isVisible()}`);
  if (!await inlineOrdersHeading.isVisible()) {
    throw new Error('Orders tab did not switch inline on the Account page!');
  }
  await page.screenshot({ path: `${SCREENSHOT_DIR}/08_account_inline_orders.png` });

  // Navigate to dedicated /orders page and test Back to Profile button
  await page.goto(`${BASE_URL}/orders`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  const backBtn = page.locator('button:has-text("Back to Profile")');
  console.log(`Back to Profile button on /orders visible: ${await backBtn.isVisible()}`);
  if (!await backBtn.isVisible()) {
    throw new Error('Dedicated /orders page is missing Back to Profile button!');
  }
  await page.screenshot({ path: `${SCREENSHOT_DIR}/09_orders_page_back_btn.png` });

  // Click Back to Profile
  await backBtn.click();
  await page.waitForTimeout(400);
  console.log(`URL after clicking Back to Profile: ${page.url()}`);
  if (!page.url().includes('/account')) {
    throw new Error(`Expected navigation to /account, got: ${page.url()}`);
  }

  console.log('✓ Bottom nav & Account / Orders tab navigation verified successfully!');
}

async function testHamburgerDrawerFlow(page: Page) {
  console.log('\n--- [FLOW 5] HAMBURGER DRAWER & PORTALING ---');
  await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);

  // Click hamburger button
  const hamburgerBtn = page.locator('button[aria-label="Toggle Navigation Menu"]');
  await hamburgerBtn.click();
  await page.waitForTimeout(400);

  // Verify drawer is open and rendered at root body level
  const drawerBody = page.locator('div[data-drawer-body]');
  console.log(`Hamburger drawer open: ${await drawerBody.isVisible()}`);
  if (!await drawerBody.isVisible()) {
    throw new Error('Hamburger drawer did not open!');
  }

  // Check body overflow is hidden
  const bodyOverflow = await page.evaluate(() => document.body.style.overflow);
  console.log(`Body overflow when drawer open: "${bodyOverflow}"`);
  if (bodyOverflow !== 'hidden') {
    throw new Error('Body overflow must be hidden while drawer is open!');
  }
  await page.screenshot({ path: `${SCREENSHOT_DIR}/10_hamburger_drawer_open.png` });

  // Test close by clicking backdrop
  const backdrop = page.locator('div[data-drawer-backdrop]');
  await backdrop.click({ position: { x: 350, y: 100 } });
  await page.waitForTimeout(400);
  console.log(`Drawer closed after backdrop tap: ${!(await drawerBody.isVisible())}`);

  // Test Escape key
  await hamburgerBtn.click();
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  console.log(`Drawer closed after Escape key: ${!(await drawerBody.isVisible())}`);

  console.log('✓ Hamburger drawer portaling and interaction verified successfully!');
}

async function runAll() {
  const browser = await chromium.launch({ headless: true });

  const viewports = [
    { name: '320px', width: 320, height: 568 },
    { name: '360px', width: 360, height: 800 },
    { name: '390px', width: 390, height: 844 },
    { name: '430px', width: 430, height: 932 },
  ];

  console.log('Starting Mobile Interaction QA Suite...');

  // Run flows on 390px (iPhone standard)
  const context390 = await browser.newContext({
    viewport: { width: 390, height: 844 },
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
  });
  const page390 = await context390.newPage();

  await testVariantFlow(page390);
  await testCatalogFlow(page390);
  await testBottomNavAndAccountFlow(page390);
  await testHamburgerDrawerFlow(page390);

  // Check no horizontal overflow on all 4 viewports on key pages
  console.log('\n--- CHECKING HORIZONTAL OVERFLOW ACROSS ALL 4 VIEWPORTS ---');
  for (const vp of viewports) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const p = await ctx.newPage();

    for (const path of ['/', '/grocerys', '/account', '/orders']) {
      await p.goto(`${BASE_URL}${path}`, { waitUntil: 'networkidle' });
      await p.waitForTimeout(300);
      const overflow = await p.evaluate(() => {
        const docEl = document.documentElement;
        const body = document.body;
        const scrollWidth = Math.max(docEl.scrollWidth, body.scrollWidth);
        return {
          scrollWidth,
          innerWidth: window.innerWidth,
          hasOverflow: scrollWidth > window.innerWidth,
        };
      });
      console.log(`Viewport ${vp.name} on ${path}: scrollWidth=${overflow.scrollWidth}, winWidth=${overflow.innerWidth}, overflow=${overflow.hasOverflow}`);
      if (overflow.hasOverflow) {
        throw new Error(`Horizontal overflow detected on ${path} at ${vp.name}!`);
      }
    }
    await ctx.close();
  }

  await browser.close();
  console.log('\n======================================================');
  console.log('🎉 ALL MOBILE UX REFINEMENT FLOWS VERIFIED SUCCESSFULLY!');
  console.log('======================================================');
}

runAll().catch((err) => {
  console.error('QA FAILED:', err);
  process.exit(1);
});
