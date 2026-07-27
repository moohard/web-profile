#!/usr/bin/env python3
import json
import os
import random
import re
import sqlite3
import string
import threading
import time
import urllib.parse
from collections import Counter
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path

import requests


BASE_URL = "http://127.0.0.1:3000"
DB_PATH = "/app/database/database.sqlite"
OUT_DIR = Path("/app/test_reports/performance")
OUT_DIR.mkdir(parents=True, exist_ok=True)


def now_iso():
    return datetime.now(timezone.utc).isoformat()


def percentile(values, q):
    if not values:
        return None
    values = sorted(values)
    idx = int(round((q / 100.0) * (len(values) - 1)))
    return values[max(0, min(idx, len(values) - 1))]


def extract_csrf_token(html):
    patterns = [
        r'name="csrf-token" content="([^"]+)"',
        r'name="_token" value="([^"]+)"',
    ]
    for p in patterns:
        m = re.search(p, html)
        if m:
            return m.group(1)
    return None


def xsrf_header_from_session(session):
    raw = session.cookies.get("XSRF-TOKEN")
    if not raw:
        return None
    return urllib.parse.unquote(raw)


def read_seeded_routes():
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()

    def fetch(sql):
        cur.execute(sql)
        return [r[0] for r in cur.fetchall() if r and r[0]]

    post_slugs = fetch(
        """
        SELECT pt.slug
        FROM post_translations pt
        JOIN posts p ON p.id=pt.post_id
        WHERE pt.language_id=(SELECT id FROM languages WHERE code='id' LIMIT 1)
          AND pt.status='Published'
        ORDER BY pt.id DESC
        LIMIT 5
        """
    )
    page_slugs = fetch(
        """
        SELECT pt.slug
        FROM page_translations pt
        JOIN pages p ON p.id=pt.page_id
        WHERE pt.language_id=(SELECT id FROM languages WHERE code='id' LIMIT 1)
          AND pt.status='Published'
        ORDER BY pt.id DESC
        LIMIT 12
        """
    )
    category_slugs = fetch("SELECT slug FROM categories ORDER BY id DESC LIMIT 5")
    tag_slugs = fetch("SELECT slug FROM tags ORDER BY id DESC LIMIT 5")
    content_type_slugs = fetch("SELECT slug FROM content_types WHERE is_active=1 ORDER BY sort_order ASC LIMIT 6")
    gallery_slugs = fetch("SELECT slug FROM galleries WHERE is_active=1 ORDER BY id DESC LIMIT 5")
    en_enabled = bool(fetch("SELECT code FROM languages WHERE code='en' AND is_active=1 LIMIT 1"))
    lang_rows = fetch("SELECT code FROM languages WHERE is_active=1 ORDER BY id")
    conn.close()

    public_routes = [
        "/",
        "/berita",
        "/pencarian?q=layanan",
        "/peta-situs",
        "/feed",
        "/sitemap.xml",
        "/robots.txt",
        "/galeri",
    ]
    public_routes += [f"/{slug}" for slug in page_slugs]
    public_routes += [f"/{slug}" for slug in post_slugs]
    public_routes += [f"/{slug}" for slug in content_type_slugs]
    public_routes += [f"/kategori/{slug}" for slug in category_slugs]
    public_routes += [f"/tag/{slug}" for slug in tag_slugs]
    public_routes += [f"/galeri/{slug}" for slug in gallery_slugs]

    if en_enabled:
        public_routes += [
            "/en",
            "/en/berita",
            "/en/peta-situs",
            "/en/pencarian?q=service",
        ]
        if page_slugs:
            public_routes.append(f"/en/{page_slugs[0]}")

    public_routes = list(dict.fromkeys(public_routes))

    admin_routes = [
        "/admin",
        "/admin/posts",
        "/admin/posts/create",
        "/admin/posts/trash",
        "/admin/pages",
        "/admin/pages/create",
        "/admin/pages/trash",
        "/admin/categories",
        "/admin/tags",
        "/admin/content-types",
        "/admin/galleries",
        "/admin/menus",
        "/admin/widgets",
        "/admin/homepage-links",
        "/admin/media",
        "/admin/testimonials",
        "/admin/ratings",
        "/admin/contact-messages",
        "/admin/faq-chats",
        "/admin/activity-log",
        "/admin/backups",
        "/admin/settings",
        "/admin/settings/ai",
        "/admin/settings/languages",
        "/admin/users",
        "/admin/templates",
        "/admin/writing-styles",
        "/admin/rating-criteria",
        "/settings/profile",
        "/settings/security",
        "/settings/appearance",
    ]

    return {
        "public_routes": public_routes,
        "admin_routes": admin_routes,
        "seeded": {
            "post_slugs": post_slugs,
            "page_slugs": page_slugs,
            "category_slugs": category_slugs,
            "tag_slugs": tag_slugs,
            "content_type_slugs": content_type_slugs,
            "gallery_slugs": gallery_slugs,
            "active_languages": lang_rows,
        },
    }


def classify_routes_from_json(path):
    data = json.loads(Path(path).read_text())
    buckets = {
        "public": [],
        "auth": [],
        "admin": [],
        "settings": [],
        "api_or_form_post": [],
    }
    for r in data:
        uri = "/" + str(r.get("uri", "")).lstrip("/")
        methods = str(r.get("method", ""))
        middleware = r.get("middleware", []) or []

        if uri.startswith("/admin"):
            buckets["admin"].append(uri)
        elif uri.startswith("/settings"):
            buckets["settings"].append(uri)
        elif "auth" in " ".join(middleware) or uri in ["/login", "/logout"]:
            buckets["auth"].append(uri)
        else:
            buckets["public"].append(uri)

        if any(m in methods for m in ["POST", "PUT", "PATCH", "DELETE"]):
            buckets["api_or_form_post"].append(uri)

    for k in buckets:
        buckets[k] = sorted(list(dict.fromkeys(buckets[k])))

    return {"total_routes": len(data), "buckets": {k: len(v) for k, v in buckets.items()}, "samples": {k: v[:20] for k, v in buckets.items()}}


def route_ping(routes, session):
    out = []
    for route in routes:
        url = BASE_URL + route
        t0 = time.perf_counter()
        status = None
        err = None
        size = 0
        try:
            resp = session.get(url, timeout=20, allow_redirects=True)
            status = resp.status_code
            size = len(resp.content or b"")
        except Exception as e:
            err = str(e)
        elapsed = (time.perf_counter() - t0) * 1000
        out.append({"route": route, "status": status, "time_ms": round(elapsed, 2), "bytes": size, "error": err})
    return out


def login_admin(session):
    login_get = session.get(f"{BASE_URL}/login", timeout=20)
    token = extract_csrf_token(login_get.text)
    xsrf = xsrf_header_from_session(session)
    payload = {
        "email": "admin@papenajam.test",
        "password": "password",
    }
    if token:
        payload["_token"] = token
    headers = {
        "Referer": f"{BASE_URL}/login",
        "X-Requested-With": "XMLHttpRequest",
    }
    if token:
        headers["X-CSRF-TOKEN"] = token
    if xsrf:
        headers["X-XSRF-TOKEN"] = xsrf
    resp = session.post(f"{BASE_URL}/login", data=payload, headers=headers, timeout=20, allow_redirects=True)
    ok = resp.status_code in (200, 302) and ("/admin" in resp.url or "dashboard" in resp.url or "settings/security" in resp.url)
    return {"ok": ok, "final_url": resp.url, "status": resp.status_code, "csrf_found": bool(token), "xsrf_found": bool(xsrf)}


def stats_from_samples(samples, started_at, ended_at):
    lats = [x["latency_ms"] for x in samples if x.get("latency_ms") is not None]
    statuses = Counter([str(x.get("status")) for x in samples])
    total = len(samples)
    status_errors = 0
    for x in samples:
        st = x.get("status")
        if isinstance(st, int) and st >= 400:
            status_errors += 1
    errors = len([x for x in samples if x.get("error")]) + status_errors
    duration = max(ended_at - started_at, 0.0001)
    return {
        "total_requests": total,
        "duration_sec": round(duration, 3),
        "throughput_req_per_sec": round(total / duration, 3),
        "error_rate_pct": round((errors / total) * 100, 2) if total else 0.0,
        "status_distribution": dict(statuses),
        "latency_ms": {
            "p50": round(percentile(lats, 50), 2) if lats else None,
            "p95": round(percentile(lats, 95), 2) if lats else None,
            "p99": round(percentile(lats, 99), 2) if lats else None,
            "avg": round(sum(lats) / len(lats), 2) if lats else None,
        },
    }


def run_concurrent_get_load(route, total_requests, concurrency, session=None):
    shared_session = session or requests.Session()
    lock = threading.Lock()

    def one_hit(_):
        t0 = time.perf_counter()
        try:
            r = shared_session.get(f"{BASE_URL}{route}", timeout=30, allow_redirects=True)
            latency = (time.perf_counter() - t0) * 1000
            return {"status": r.status_code, "latency_ms": latency, "error": None}
        except Exception as e:
            latency = (time.perf_counter() - t0) * 1000
            return {"status": None, "latency_ms": latency, "error": str(e)}

    started = time.perf_counter()
    samples = []
    with ThreadPoolExecutor(max_workers=concurrency) as ex:
        futures = [ex.submit(one_hit, i) for i in range(total_requests)]
        for fut in as_completed(futures):
            result = fut.result()
            with lock:
                samples.append(result)
    ended = time.perf_counter()
    return stats_from_samples(samples, started, ended)


def monitor_resources(stop_event, sink):
    while not stop_event.is_set():
        snap = {"ts": now_iso()}
        try:
            with open("/proc/loadavg", "r", encoding="utf-8") as f:
                snap["loadavg"] = f.read().strip()
            with open("/proc/meminfo", "r", encoding="utf-8") as f:
                meminfo = f.read()
            mem_total = re.search(r"MemTotal:\s+(\d+)", meminfo)
            mem_avail = re.search(r"MemAvailable:\s+(\d+)", meminfo)
            if mem_total and mem_avail:
                total = int(mem_total.group(1))
                avail = int(mem_avail.group(1))
                used_pct = ((total - avail) / total) * 100 if total else 0
                snap["memory_used_pct"] = round(used_pct, 2)
        except Exception as e:
            snap["error"] = str(e)
        sink.append(snap)
        time.sleep(1)


def random_token(prefix="perftest"):
    suffix = "".join(random.choices(string.ascii_lowercase + string.digits, k=8))
    return f"{prefix}-{suffix}"


def run_public_write_workload(session):
    home = session.get(f"{BASE_URL}/", timeout=20)
    csrf = extract_csrf_token(home.text)
    xsrf = xsrf_header_from_session(session)
    headers = {"Referer": f"{BASE_URL}/"}
    if csrf:
        headers["X-CSRF-TOKEN"] = csrf
    if xsrf:
        headers["X-XSRF-TOKEN"] = xsrf
    headers["X-Requested-With"] = "XMLHttpRequest"

    test_id = random_token("perftest")
    email = f"{test_id}@example.com"

    workloads = [
        {
            "name": "contact",
            "route": "/kontak",
            "payload": {
                "_token": csrf or "",
                "name": f"{test_id} user",
                "email": email,
                "phone": "081234567890",
                "subject": "Perf test",
                "message": "Perf test message baseline.",
            },
            "requests": 18,
            "concurrency": 6,
        },
        {
            "name": "testimonial",
            "route": "/testimoni",
            "payload": {
                "_token": csrf or "",
                "name": f"{test_id} t",
                "occupation": "Tester",
                "message": "Layanan sangat baik untuk pengujian kinerja.",
                "rating": "5",
            },
            "requests": 12,
            "concurrency": 4,
        },
        {
            "name": "rating",
            "route": "/rating",
            "payload": {
                "_token": csrf or "",
                "comment": "Penilaian untuk perf test",
                "service_score": "5",
                "speed_score": "5",
            },
            "requests": 12,
            "concurrency": 4,
        },
    ]

    results = []
    for w in workloads:
        def one_post(_):
            t0 = time.perf_counter()
            try:
                resp = session.post(
                    f"{BASE_URL}{w['route']}",
                    data=w["payload"],
                    headers=headers,
                    timeout=25,
                    allow_redirects=True,
                )
                return {"status": resp.status_code, "latency_ms": (time.perf_counter() - t0) * 1000, "error": None}
            except Exception as e:
                return {"status": None, "latency_ms": (time.perf_counter() - t0) * 1000, "error": str(e)}

        started = time.perf_counter()
        samples = []
        with ThreadPoolExecutor(max_workers=w["concurrency"]) as ex:
            futures = [ex.submit(one_post, i) for i in range(w["requests"])]
            for fut in as_completed(futures):
                samples.append(fut.result())
        ended = time.perf_counter()
        stats = stats_from_samples(samples, started, ended)
        stats["name"] = w["name"]
        stats["route"] = w["route"]
        results.append(stats)

    return {"test_id": test_id, "email": email, "csrf_found": bool(csrf), "xsrf_found": bool(xsrf), "results": results}


def run_admin_write_workload(session):
    admin_page = session.get(f"{BASE_URL}/admin/categories", timeout=20)
    csrf = extract_csrf_token(admin_page.text)
    xsrf = xsrf_header_from_session(session)
    headers = {"Referer": f"{BASE_URL}/admin/categories"}
    if csrf:
        headers["X-CSRF-TOKEN"] = csrf
    if xsrf:
        headers["X-XSRF-TOKEN"] = xsrf
    headers["X-Requested-With"] = "XMLHttpRequest"

    token = random_token("perftest-admin")
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    cur.execute("SELECT id FROM languages WHERE code='id' LIMIT 1")
    row = cur.fetchone()
    lang_id = row[0] if row else 1
    conn.close()

    actions = [
        {
            "name": "admin.categories.store",
            "route": "/admin/categories",
            "payload": {
                "_token": csrf or "",
                "slug": token,
                "translations[0][language_id]": str(lang_id),
                "translations[0][name]": token,
            },
        },
        {
            "name": "admin.tags.store",
            "route": "/admin/tags",
            "payload": {
                "_token": csrf or "",
                "slug": token,
                "translations[0][language_id]": str(lang_id),
                "translations[0][name]": token,
            },
        },
        {
            "name": "admin.homepage-links.store",
            "route": "/admin/homepage-links",
            "payload": {
                "_token": csrf or "",
                "group": "related_link",
                "title": token,
                "url": "https://example.com",
                "is_active": "1",
                "sort_order": "9999",
            },
        },
        {
            "name": "admin.pages.preview",
            "route": "/admin/pages/preview",
            "payload": {
                "_token": csrf or "",
                "title": token,
                "content": "<p>Perf preview</p>",
            },
        },
    ]

    results = []
    for a in actions:
        t0 = time.perf_counter()
        try:
            resp = session.post(f"{BASE_URL}{a['route']}", data=a["payload"], headers=headers, timeout=25, allow_redirects=True)
            took = (time.perf_counter() - t0) * 1000
            results.append(
                {
                    "name": a["name"],
                    "route": a["route"],
                    "status": resp.status_code,
                    "time_ms": round(took, 2),
                    "final_url": resp.url,
                }
            )
        except Exception as e:
            took = (time.perf_counter() - t0) * 1000
            results.append(
                {
                    "name": a["name"],
                    "route": a["route"],
                    "status": None,
                    "time_ms": round(took, 2),
                    "error": str(e),
                }
            )

    return {"token": token, "csrf_found": bool(csrf), "xsrf_found": bool(xsrf), "results": results}


def cleanup_test_data(public_write, admin_write):
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    out = {"deleted": {}}

    test_email = public_write.get("email")
    if test_email:
        cur.execute("DELETE FROM contact_messages WHERE email=?", (test_email,))
        out["deleted"]["contact_messages"] = cur.rowcount

    token = admin_write.get("token", "")
    if token:
        cur.execute("DELETE FROM category_translations WHERE name LIKE ?", (f"{token}%",))
        out["deleted"]["category_translations"] = cur.rowcount
        cur.execute("DELETE FROM categories WHERE slug LIKE ?", (f"{token}%",))
        out["deleted"]["categories"] = cur.rowcount
        cur.execute("DELETE FROM tag_translations WHERE name LIKE ?", (f"{token}%",))
        out["deleted"]["tag_translations"] = cur.rowcount
        cur.execute("DELETE FROM tags WHERE slug LIKE ?", (f"{token}%",))
        out["deleted"]["tags"] = cur.rowcount
        cur.execute("DELETE FROM homepage_links WHERE title LIKE ?", (f"{token}%",))
        out["deleted"]["homepage_links"] = cur.rowcount

    public_token = public_write.get("test_id", "")
    if public_token:
        cur.execute("DELETE FROM testimonials WHERE author_name LIKE ?", (f"{public_token}%",))
        out["deleted"]["testimonials"] = cur.rowcount
        cur.execute("DELETE FROM ratings WHERE comment LIKE ?", ("%perf test%",))
        out["deleted"]["ratings"] = cur.rowcount

    conn.commit()

    residue = {}
    if token:
        cur.execute("SELECT COUNT(*) FROM categories WHERE slug LIKE ?", (f"{token}%",))
        residue["categories"] = cur.fetchone()[0]
        cur.execute("SELECT COUNT(*) FROM tags WHERE slug LIKE ?", (f"{token}%",))
        residue["tags"] = cur.fetchone()[0]
        cur.execute("SELECT COUNT(*) FROM homepage_links WHERE title LIKE ?", (f"{token}%",))
        residue["homepage_links"] = cur.fetchone()[0]
    if test_email:
        cur.execute("SELECT COUNT(*) FROM contact_messages WHERE email=?", (test_email,))
        residue["contact_messages"] = cur.fetchone()[0]

    conn.close()
    out["residue"] = residue
    return out


def main():
    started = now_iso()

    route_inventory = classify_routes_from_json("/app/test_reports/perf-routes.json")
    seeded_routes = read_seeded_routes()

    anon_session = requests.Session()
    admin_session = requests.Session()

    public_ping = route_ping(seeded_routes["public_routes"], anon_session)
    login_info = login_admin(admin_session)
    admin_ping = route_ping(seeded_routes["admin_routes"], admin_session)

    resource_samples = []
    stop_event = threading.Event()
    monitor = threading.Thread(target=monitor_resources, args=(stop_event, resource_samples), daemon=True)
    monitor.start()

    read_public_routes = ["/", "/berita", "/peta-situs", "/feed", "/sitemap.xml", "/robots.txt", "/pencarian?q=layanan"]
    read_admin_routes = ["/admin", "/admin/posts", "/admin/pages", "/admin/categories", "/admin/tags"]

    read_load_public = {
        route: run_concurrent_get_load(route, total_requests=200, concurrency=50, session=anon_session)
        for route in read_public_routes
    }
    read_load_admin = {
        route: run_concurrent_get_load(route, total_requests=120, concurrency=50, session=admin_session)
        for route in read_admin_routes
    }

    public_write = run_public_write_workload(anon_session)
    admin_write = run_admin_write_workload(admin_session)

    stop_event.set()
    monitor.join(timeout=2)

    cleanup = cleanup_test_data(public_write, admin_write)

    laravel_log = Path("/app/storage/logs/laravel.log")
    log_tail = []
    if laravel_log.exists():
        lines = laravel_log.read_text(errors="ignore").splitlines()
        log_tail = lines[-120:]
    new_errors = [ln for ln in log_tail if any(k in ln for k in ["ERROR", "CRITICAL", "SQLSTATE", " 5", "exception"])]

    report = {
        "meta": {
            "started_at": started,
            "finished_at": now_iso(),
            "base_url": BASE_URL,
            "ssr_health": requests.get("http://127.0.0.1:13714/health", timeout=5).status_code,
            "credentials_used": "admin@papenajam.test",
            "notes": [
                "Environment is local artisan + SQLite baseline; numbers are indicative, not production-grade.",
                "Write workload on throttled public forms intentionally controlled (<50 concurrent).",
            ],
        },
        "route_inventory": route_inventory,
        "seeded_route_set": seeded_routes["seeded"],
        "route_availability": {
            "public": public_ping,
            "admin": admin_ping,
            "admin_login": login_info,
        },
        "load_tests": {
            "read_only_50_concurrent_public": read_load_public,
            "read_only_50_concurrent_admin": read_load_admin,
            "write_controlled_public_forms": public_write,
            "write_controlled_admin_endpoints": admin_write,
        },
        "resource_monitoring": {
            "samples": resource_samples,
            "sample_count": len(resource_samples),
        },
        "runtime_errors": {
            "recent_log_error_lines": new_errors[-50:],
        },
        "cleanup": cleanup,
    }

    (OUT_DIR / "iteration_19_perf_backend.json").write_text(json.dumps(report, indent=2))
    print(json.dumps({"ok": True, "report": str(OUT_DIR / "iteration_19_perf_backend.json")}, indent=2))


if __name__ == "__main__":
    main()
