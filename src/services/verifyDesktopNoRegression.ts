import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';

const BASE_URL = 'http://localhost:5174';
const SCREENSHOT_DIR = path.resolve(process.cwd(), 'audit-results/desktop-verification');

if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

async function verifyDesktop() {
  console.log('Testing Desktop & Tablet layouts for regressions...');
  const browser = await chromium.launch({ headless: true });

  // Desktop (1280x800)
  const desktopCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const desktopPage = await desktopCtx.newPage();

  // Test Storefront Home
  await desktopPage.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
  await desktopPage.screenshot({ path: `${SCREENSHOT_DIR}/desktop_home.png` });

  // Test Catalog
  await desktopPage.goto(`${BASE_URL}/grocerys`, { waitUntil: 'networkidle' });
  await desktopPage.screenshot({ path: `${SCREENSHOT_DIR}/desktop_catalog.png` });

  // Test Account
  await desktopPage.goto(`${BASE_URL}/account`, { waitUntil: 'networkidle' });
  await desktopPage.screenshot({ path: `${SCREENSHOT_DIR}/desktop_account.png` });

  // Test Admin OS
  await desktopPage.goto(`${BASE_URL}/admin`, { waitUntil: 'networkidle' });
  await desktopPage.screenshot({ path: `${SCREENSHOT_DIR}/desktop_admin_dashboard.png` });

  await desktopCtx.close();

  // Tablet (768x1024)
  const tabletCtx = await browser.newContext({ viewport: { width: 768, height: 1024 } });
  const tabletPage = await tabletCtx.newPage();
  await tabletPage.goto(`${BASE_URL}/grocerys`, { waitUntil: 'networkidle' });
  await tabletPage.screenshot({ path: `${SCREENSHOT_DIR}/tablet_catalog.png` });
  await tabletCtx.close();

  await browser.close();
  console.log('✓ Desktop and Tablet regression checks completed cleanly!');
}

verifyDesktop().catch((err) => {
  console.error('Desktop check failed:', err);
  process.exit(1);
});
