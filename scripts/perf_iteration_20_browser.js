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
  const metricsObj = {
    lcp: null,
    cls: 0,
    fcp: null,
    ttfb: null,
    dom_content_loaded: null,
    load_event: null,
    request_count: 0,
    transfer_bytes: 0,
    long_tasks: 0,
  };

  page.on('requestfinished', async req => {
    try {
      const resp = await req.response();
      if (resp) {
        metricsObj.request_count += 1;
      }
    } catch (_) {}
  });

  await page.addInitScript(() => {
    window.__perf = {
      lcp: null,
      cls: 0,
      fcp: null,
      nav: null,
      longTasks: 0,
      resources: { count: 0, transfer: 0 },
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
  await page.waitForTimeout(2200);

  await page.evaluate(() => document.visibilityState);
  await page.waitForTimeout(250);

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

  const status = response ? response.status() : null;

  return {
    route,
    final_url: page.url(),
    status,
    metrics: {
      ttfb: timing?.nav?.ttfb ?? timing?.perf?.nav?.ttfb ?? null,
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

async function runSet(label, viewport, routes, authenticated = false, mobile = false) {
  const launchOpts = { headless: true };
  const browser = await chromium.launch(launchOpts);
  const context = await browser.newContext(
    mobile
      ? { ...devices['iPhone 12'] }
      : { viewport }
  );

  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];

  page.on('console', msg => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', err => pageErrors.push(String(err)));

  if (authenticated) {
    await loginAdmin(page);
  }

  const results = [];
  for (const route of routes) {
    try {
      const m = await collectPageMetrics(page, route);
      results.push(m);
    } catch (e) {
      results.push({
        route,
        final_url: page.url(),
        status: null,
        metrics: {
          ttfb: null,
          dom_content_loaded: null,
          load_event: null,
          fcp: null,
          lcp: null,
          cls: 0,
          request_count: 0,
          transfer_bytes: 0,
          long_tasks: 0,
        },
        error_text: String(e),
      });
    }
  }

  await browser.close();

  return {
    [label]: results,
    console_errors: consoleErrors,
    page_errors: pageErrors,
    console_error_count: consoleErrors.length,
    page_error_count: pageErrors.length,
  };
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

  const publicRoutes = routes.public_routes || [];
  const guestAuthRoutes = (routes.guest_auth_routes || []).filter(r => !r.includes('{'));
  const adminRoutes = (routes.admin_auth_routes || []).filter(r => !r.includes('{'));

  const desktopPublic = await runSet('public', { width: 1920, height: 1080 }, publicRoutes, false, false);
  const desktopGuest = await runSet('guest_auth', { width: 1920, height: 1080 }, guestAuthRoutes, false, false);
  const desktopAdmin = await runSet('admin', { width: 1920, height: 1080 }, adminRoutes, true, false);

  const mobilePublic = await runSet('public', { width: 390, height: 844 }, publicRoutes, false, true);
  const mobileGuest = await runSet('guest_auth', { width: 390, height: 844 }, guestAuthRoutes, false, true);
  const mobileAdmin = await runSet('admin', { width: 390, height: 844 }, adminRoutes, true, true);

  const desktopOut = {
    desktop: {
      public: desktopPublic.public,
      guest_auth: desktopGuest.guest_auth,
      admin: desktopAdmin.admin,
    },
    summaries: {
      public: summarize(desktopPublic.public),
      guest_auth: summarize(desktopGuest.guest_auth),
      admin: summarize(desktopAdmin.admin),
    },
    console_errors: [...desktopPublic.console_errors, ...desktopGuest.console_errors, ...desktopAdmin.console_errors],
    page_errors: [...desktopPublic.page_errors, ...desktopGuest.page_errors, ...desktopAdmin.page_errors],
  };

  const mobileOut = {
    mobile: {
      public: mobilePublic.public,
      guest_auth: mobileGuest.guest_auth,
      admin: mobileAdmin.admin,
    },
    summaries: {
      public: summarize(mobilePublic.public),
      guest_auth: summarize(mobileGuest.guest_auth),
      admin: summarize(mobileAdmin.admin),
    },
    console_errors: [...mobilePublic.console_errors, ...mobileGuest.console_errors, ...mobileAdmin.console_errors],
    page_errors: [...mobilePublic.page_errors, ...mobileGuest.page_errors, ...mobileAdmin.page_errors],
  };

  fs.writeFileSync(path.join(OUT_DIR, 'iteration_20_browser_desktop.json'), JSON.stringify(desktopOut, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, 'iteration_20_browser_mobile.json'), JSON.stringify(mobileOut, null, 2));

  const summary = {
    ok: true,
    desktop_lcp_coverage_public: desktopOut.summaries.public.lcp_coverage_pct,
    mobile_lcp_coverage_public: mobileOut.summaries.public.lcp_coverage_pct,
  };
  console.log(JSON.stringify(summary, null, 2));
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
