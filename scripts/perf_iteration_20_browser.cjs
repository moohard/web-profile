/* eslint-disable */
const fs = require('fs');
const path = require('path');
const { chromium, devices } = require('playwright');

const BASE_URL = 'http://127.0.0.1:3000';
const OUT_DIR = '/app/test_reports/performance';
const ROUTES_FILE = path.join(OUT_DIR, 'iteration20_browser_routes.json');

function percentile(values, q) {
  if (!values || values.length === 0) return null;
  const v = [...values].sort((a, b) => a - b);
  const idx = Math.round((q / 100) * (v.length - 1));
  return v[Math.max(0, Math.min(idx, v.length - 1))];
}

async function loginAdmin(page) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('input[name="email"]', { timeout: 10000 });
  await page.fill('input[name="email"]', 'admin@papenajam.test');
  await page.fill('input[name="password"]', 'password');
  await page.click('button[type="submit"]', { force: true });
  await page.waitForLoadState('domcontentloaded');
  await page.waitForTimeout(800);
}

async function collectPageMetrics(page, route) {
  await page.addInitScript(() => {
    window.__perf = {
      lcp: null,
      cls: 0,
      fcp: null,
      longTasks: 0,
    };

    try {
      new PerformanceObserver((entryList) => {
        for (const entry of entryList.getEntries()) {
          window.__perf.lcp = entry.startTime;
        }
      }).observe({ type: 'largest-contentful-paint', buffered: true });
    } catch (_) {}

    try {
      new PerformanceObserver((entryList) => {
        for (const entry of entryList.getEntries()) {
          if (!entry.hadRecentInput) {
            window.__perf.cls += entry.value;
          }
        }
      }).observe({ type: 'layout-shift', buffered: true });
    } catch (_) {}

    try {
      new PerformanceObserver((entryList) => {
        const entries = entryList.getEntries();
        if (entries.length) {
          window.__perf.fcp = entries[0].startTime;
        }
      }).observe({ type: 'paint', buffered: true });
    } catch (_) {}

    try {
      new PerformanceObserver((entryList) => {
        for (const entry of entryList.getEntries()) {
          if (entry.duration >= 50) {
            window.__perf.longTasks += 1;
          }
        }
      }).observe({ type: 'longtask', buffered: true });
    } catch (_) {}
  });

  const response = await page.goto(`${BASE_URL}${route}`, { waitUntil: 'domcontentloaded', timeout: 40000 });
  await page.waitForLoadState('load', { timeout: 40000 });
  await page.waitForTimeout(2300);

  const timing = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const resources = performance.getEntriesByType('resource') || [];
    const transfer = resources.reduce((sum, r) => sum + (r.transferSize || 0), 0);
    return {
      nav: nav ? {
        ttfb: nav.responseStart,
        dom_content_loaded: nav.domContentLoadedEventEnd,
        load_event: nav.loadEventEnd,
      } : null,
      resources: {
        count: resources.length,
        transfer,
      },
      perf: window.__perf || null,
    };
  });

  const errText = await page.evaluate(() => {
    const errorElements = Array.from(document.querySelectorAll('.error, [class*="error"], [id*="error"]'));
    return errorElements.map(el => el.textContent).join(', ');
  });

  return {
    route,
    final_url: page.url(),
    status: response ? response.status() : null,
    metrics: {
      ttfb: timing?.nav?.ttfb ?? null,
      dom_content_loaded: timing?.nav?.dom_content_loaded ?? null,
      load_event: timing?.nav?.load_event ?? null,
      fcp: timing?.perf?.fcp ?? null,
      lcp: timing?.perf?.lcp ?? null,
      cls: timing?.perf?.cls ?? 0,
      request_count: timing?.resources?.count ?? 0,
      transfer_bytes: timing?.resources?.transfer ?? 0,
      long_tasks: timing?.perf?.longTasks ?? 0,
    },
    error_text: errText || '',
  };
}

async function runSet(viewport, routes, authenticated = false, mobile = false) {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext(
    mobile ? { ...devices['iPhone 12'] } : { viewport }
  );
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', msg => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
  page.on('pageerror', err => pageErrors.push(String(err)));

  if (authenticated) await loginAdmin(page);

  const out = [];
  for (const route of routes) {
    try {
      out.push(await collectPageMetrics(page, route));
    } catch (e) {
      out.push({
        route,
        final_url: page.url(),
        status: null,
        metrics: { ttfb: null, dom_content_loaded: null, load_event: null, fcp: null, lcp: null, cls: 0, request_count: 0, transfer_bytes: 0, long_tasks: 0 },
        error_text: String(e),
      });
    }
  }

  await browser.close();
  return { results: out, consoleErrors, pageErrors };
}

function summarize(results) {
  const valid = results.filter(r => r && r.metrics && r.status && r.status < 400);
  const lcpVals = valid.map(r => r.metrics.lcp).filter(v => typeof v === 'number');
  const ttfbVals = valid.map(r => r.metrics.ttfb).filter(v => typeof v === 'number');
  return {
    total: results.length,
    ok_count: valid.length,
    lcp_collected_count: lcpVals.length,
    lcp_coverage_pct: results.length ? Number(((lcpVals.length / results.length) * 100).toFixed(2)) : 0,
    ttfb_p50: percentile(ttfbVals, 50),
    ttfb_p95: percentile(ttfbVals, 95),
    lcp_p50: percentile(lcpVals, 50),
    lcp_p95: percentile(lcpVals, 95),
  };
}

async function main() {
  const routes = JSON.parse(fs.readFileSync(ROUTES_FILE, 'utf-8'));
  const mode = process.env.PERF_BROWSER_MODE || 'both';

  const publicRoutes = routes.public_routes || [];
  const guestAuthRoutes = (routes.guest_auth_routes || []).filter(r => !r.includes('{'));
  const adminRoutes = (routes.admin_auth_routes || []).filter(r => !r.includes('{'));

  let desktopOut = null;
  let mobileOut = null;

  if (mode === 'desktop' || mode === 'both') {
    const dPublic = await runSet({ width: 1920, height: 1080 }, publicRoutes, false, false);
    const dGuest = await runSet({ width: 1920, height: 1080 }, guestAuthRoutes, false, false);
    const dAdmin = await runSet({ width: 1920, height: 1080 }, adminRoutes, true, false);
    desktopOut = {
      desktop: {
        public: dPublic.results,
        guest_auth: dGuest.results,
        admin: dAdmin.results,
      },
      summaries: {
        public: summarize(dPublic.results),
        guest_auth: summarize(dGuest.results),
        admin: summarize(dAdmin.results),
      },
      console_errors: [...dPublic.consoleErrors, ...dGuest.consoleErrors, ...dAdmin.consoleErrors],
      page_errors: [...dPublic.pageErrors, ...dGuest.pageErrors, ...dAdmin.pageErrors],
    };
    fs.writeFileSync(path.join(OUT_DIR, 'iteration_20_browser_desktop.json'), JSON.stringify(desktopOut, null, 2));
  }

  if (mode === 'mobile' || mode === 'both') {
    const mPublic = await runSet({ width: 390, height: 844 }, publicRoutes, false, true);
    const mGuest = await runSet({ width: 390, height: 844 }, guestAuthRoutes, false, true);
    const mAdmin = await runSet({ width: 390, height: 844 }, adminRoutes, true, true);
    mobileOut = {
      mobile: {
        public: mPublic.results,
        guest_auth: mGuest.results,
        admin: mAdmin.results,
      },
      summaries: {
        public: summarize(mPublic.results),
        guest_auth: summarize(mGuest.results),
        admin: summarize(mAdmin.results),
      },
      console_errors: [...mPublic.consoleErrors, ...mGuest.consoleErrors, ...mAdmin.consoleErrors],
      page_errors: [...mPublic.pageErrors, ...mGuest.pageErrors, ...mAdmin.pageErrors],
    };
    fs.writeFileSync(path.join(OUT_DIR, 'iteration_20_browser_mobile.json'), JSON.stringify(mobileOut, null, 2));
  }

  console.log(JSON.stringify({
    ok: true,
    mode,
    desktop_lcp_coverage_public: desktopOut?.summaries?.public?.lcp_coverage_pct ?? null,
    mobile_lcp_coverage_public: mobileOut?.summaries?.public?.lcp_coverage_pct ?? null,
  }, null, 2));
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
