import { chromium } from 'playwright';
import path from 'path';

const PORT = 5176;
const BASE_URL = `http://localhost:${PORT}`;
const SCREENSHOT_DIR = path.resolve(process.cwd(), 'screenshots-audit');

async function runVisualAudit() {
  console.log(`Starting Visual & Functional Verification on ${BASE_URL}...`);
  const browser = await chromium.launch();

  // Desktop context
  const desktopContext = await browser.newContext({
    viewport: { width: 1280, height: 800 }
  });
  const desktopPage = await desktopContext.newPage();

  // 1. Check Storefront Variant Pack Formatting
  console.log('1. Checking Storefront Variant Pack Formatting...');
  await desktopPage.goto(BASE_URL, { waitUntil: 'networkidle' });
  await desktopPage.screenshot({ path: `${SCREENSHOT_DIR}/01_storefront_home.png` });

  // 2. Check Admin Products Availability Controls
  console.log('2. Checking Admin Products Availability Controls...');
  await desktopPage.goto(`${BASE_URL}/admin/products`, { waitUntil: 'networkidle' });
  await desktopPage.screenshot({ path: `${SCREENSHOT_DIR}/02_admin_products.png` });

  // 3. Check Admin Sales Scrolling & Sticky Sidebar
  console.log('3. Checking Admin Sales & Sticky Sidebar (Desktop 1280px)...');
  await desktopPage.goto(`${BASE_URL}/admin/sales`, { waitUntil: 'networkidle' });
  await desktopPage.screenshot({ path: `${SCREENSHOT_DIR}/03_admin_sales_desktop.png` });

  // Scroll down within main
  await desktopPage.evaluate(() => {
    const main = document.querySelector('main');
    if (main) main.scrollTop = 400;
  });
  await desktopPage.screenshot({ path: `${SCREENSHOT_DIR}/04_admin_sales_scrolled.png` });

  // 4. Check Procurement & Suppliers Buttons
  console.log('4. Checking Procurement Page Buttons & Clean Labels...');
  await desktopPage.goto(`${BASE_URL}/admin/procurement`, { waitUntil: 'networkidle' });
  await desktopPage.screenshot({ path: `${SCREENSHOT_DIR}/05_admin_procurement.png` });

  await desktopPage.goto(`${BASE_URL}/admin/suppliers`, { waitUntil: 'networkidle' });
  await desktopPage.screenshot({ path: `${SCREENSHOT_DIR}/06_admin_suppliers.png` });

  // 5. Check Categories & Brands Clean Plus
  console.log('5. Checking Categories & Brands Clean Buttons...');
  await desktopPage.goto(`${BASE_URL}/admin/categories`, { waitUntil: 'networkidle' });
  await desktopPage.screenshot({ path: `${SCREENSHOT_DIR}/07_admin_categories.png` });

  await desktopPage.goto(`${BASE_URL}/admin/brands`, { waitUntil: 'networkidle' });
  await desktopPage.screenshot({ path: `${SCREENSHOT_DIR}/08_admin_brands.png` });

  // 6. Check Admin Login Portal
  console.log('6. Checking Admin Login Portal...');
  await desktopPage.goto(`${BASE_URL}/admin/login`, { waitUntil: 'networkidle' });
  await desktopPage.screenshot({ path: `${SCREENSHOT_DIR}/09_admin_login.png` });

  // 7. Check POS Counter Login Portal
  console.log('7. Checking POS Counter Login Portal...');
  await desktopPage.goto(`${BASE_URL}/pos/login`, { waitUntil: 'networkidle' });
  await desktopPage.screenshot({ path: `${SCREENSHOT_DIR}/10_pos_login.png` });

  // Mobile Context
  const mobileContext = await browser.newContext({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  });
  const mobilePage = await mobileContext.newPage();

  console.log('8. Checking Mobile Storefront & Login...');
  await mobilePage.goto(BASE_URL, { waitUntil: 'networkidle' });
  await mobilePage.screenshot({ path: `${SCREENSHOT_DIR}/11_mobile_home.png` });

  await mobilePage.goto(`${BASE_URL}/pos/login`, { waitUntil: 'networkidle' });
  await mobilePage.screenshot({ path: `${SCREENSHOT_DIR}/12_mobile_pos_login.png` });

  await browser.close();
  console.log('Visual audit screenshots generated successfully in screenshots-audit/');
}

runVisualAudit().catch((err) => {
  console.error('Audit failed:', err);
  process.exit(1);
});
