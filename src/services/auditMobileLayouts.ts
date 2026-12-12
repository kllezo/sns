import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

interface AuditResult {
  viewport: { width: number; height: number };
  route: string;
  hasHorizontalOverflow: boolean;
  scrollWidth: number;
  viewportWidth: number;
  overflowingElements: string[];
  smallTapTargetsCount: number;
  screenshotPath: string;
}

const VIEWPORTS = [
  { name: '320px_small', width: 320, height: 568 },
  { name: '360px_android', width: 360, height: 800 },
  { name: '390px_iphone14', width: 390, height: 844 },
  { name: '430px_iphoneMax', width: 430, height: 932 },
];

const ROUTES = [
  // Customer Storefront
  { path: '/', name: 'storefront_home' },
  { path: '/grocerys', name: 'storefront_catalog' },
  { path: '/rice', name: 'storefront_rice' },
  { path: '/products/sns-aged-sona-masoori', name: 'storefront_product_detail' },
  { path: '/cart', name: 'storefront_cart' },
  { path: '/checkout', name: 'storefront_checkout' },
  { path: '/orders', name: 'storefront_orders' },
  { path: '/account', name: 'storefront_account' },
  { path: '/login', name: 'storefront_login' },

  // Admin OS
  { path: '/admin', name: 'admin_dashboard' },
  { path: '/admin/pos', name: 'admin_pos' },
  { path: '/admin/products', name: 'admin_products' },
  { path: '/admin/products/new', name: 'admin_new_product' },
  { path: '/admin/inventory', name: 'admin_inventory' },
  { path: '/admin/expiry', name: 'admin_expiry' },
  { path: '/admin/orders', name: 'admin_orders' },
  { path: '/admin/sales', name: 'admin_sales' },
  { path: '/admin/ledger', name: 'admin_ledger' },
  { path: '/admin/purchases', name: 'admin_purchases' },
  { path: '/admin/customers', name: 'admin_customers' },
  { path: '/admin/analytics', name: 'admin_analytics' },
];

async function runAudit() {
  console.log('🚀 Starting Automated Mobile Visual & Layout Audit across SNS Commerce OS...');
  const baseUrl = 'http://localhost:5174';

  const outputDir = path.resolve(process.cwd(), 'audit-results');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const browser = await chromium.launch({ headless: true });
  const results: AuditResult[] = [];

  for (const vp of VIEWPORTS) {
    console.log(`\n📱 Auditing Viewport: ${vp.name} (${vp.width}x${vp.height})...`);
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
    });
    const page = await context.newPage();

    for (const r of ROUTES) {
      try {
        await page.goto(`${baseUrl}${r.path}`, { waitUntil: 'networkidle', timeout: 8000 });
        await page.waitForTimeout(400);

        // Check horizontal overflow
        const overflowCheck = await page.evaluate(() => {
          const docEl = document.documentElement;
          const body = document.body;
          const winWidth = window.innerWidth;
          const scrollWidth = Math.max(docEl.scrollWidth, body.scrollWidth);
          const hasOverflow = scrollWidth > winWidth;

          // Find specific elements exceeding viewport width
          const overflowing: string[] = [];
          if (hasOverflow) {
            const allElements = document.querySelectorAll('*');
            allElements.forEach((el) => {
              const rect = el.getBoundingClientRect();
              if (rect.right > winWidth + 2) {
                const tag = el.tagName.toLowerCase();
                const cls = (el.getAttribute('class') || '').slice(0, 40);
                const id = el.id ? `#${el.id}` : '';
                overflowing.push(`${tag}${id}.${cls.replace(/\s+/g, '.')} (right: ${Math.round(rect.right)}px)`);
              }
            });
          }

          // Check small interactive tap targets (< 36px)
          const interactives = document.querySelectorAll('button, a, input, select');
          let smallTargets = 0;
          interactives.forEach((el) => {
            const rect = el.getBoundingClientRect();
            if (rect.width > 0 && rect.height > 0 && (rect.width < 32 || rect.height < 32)) {
              smallTargets++;
            }
          });

          return {
            hasOverflow,
            scrollWidth,
            winWidth,
            overflowing: overflowing.slice(0, 5),
            smallTargets,
          };
        });

        const screenshotFile = path.join(outputDir, `${vp.name}_${r.name}.png`);
        await page.screenshot({ path: screenshotFile, fullPage: false });

        results.push({
          viewport: { width: vp.width, height: vp.height },
          route: r.path,
          hasHorizontalOverflow: overflowCheck.hasOverflow,
          scrollWidth: overflowCheck.scrollWidth,
          viewportWidth: overflowCheck.winWidth,
          overflowingElements: overflowCheck.overflowing,
          smallTapTargetsCount: overflowCheck.smallTargets,
          screenshotPath: screenshotFile,
        });

        const status = overflowCheck.hasOverflow ? '❌ OVERFLOW' : '✅ OK';
        console.log(`  [${vp.width}px] ${r.path.padEnd(28)} -> ${status} (scrollWidth: ${overflowCheck.scrollWidth}px vs ${overflowCheck.winWidth}px, small targets: ${overflowCheck.smallTargets})`);
      } catch (err: any) {
        console.log(`  [${vp.width}px] ${r.path.padEnd(28)} -> ⚠️ ERROR: ${err.message}`);
      }
    }

    await context.close();
  }

  await browser.close();

  // Summary analysis
  console.log('\n============================================================');
  console.log('              MOBILE AUDIT SUMMARY REPORT');
  console.log('============================================================');

  const overflowResults = results.filter((r) => r.hasHorizontalOverflow);
  console.log(`Total Route Checks: ${results.length}`);
  console.log(`Routes with Horizontal Overflow: ${overflowResults.length}`);

  if (overflowResults.length > 0) {
    console.log('\nDefective Routes with Horizontal Overflow:');
    overflowResults.forEach((r) => {
      console.log(`- [${r.viewport.width}px] ${r.route}: scrollWidth ${r.scrollWidth}px (exceeds by +${r.scrollWidth - r.viewportWidth}px)`);
      if (r.overflowingElements.length > 0) {
        console.log(`   Offending: ${r.overflowingElements[0]}`);
      }
    });
  }

  fs.writeFileSync(path.join(outputDir, 'audit_report.json'), JSON.stringify(results, null, 2));
  console.log(`\nAudit results written to: ${path.join(outputDir, 'audit_report.json')}`);
}

runAudit().catch(console.error);
