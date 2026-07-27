#!/usr/bin/env python3
import json
import os
import random
import re
import signal
import sqlite3
import string
import subprocess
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
ROUTES_JSON = "/app/test_reports/perf-routes.json"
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


def random_token(prefix="perftest20"):
    return f"{prefix}-" + "".join(random.choices(string.ascii_lowercase + string.digits, k=8))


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


def db_fetch_all(sql, params=()):
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    cur.execute(sql, params)
    rows = cur.fetchall()
    conn.close()
    return rows


def db_fetch_all_safe(sql, params=()):
    try:
        return db_fetch_all(sql, params)
    except Exception:
        return []


def parse_route_inventory():
    raw = json.loads(Path(ROUTES_JSON).read_text())
    total = len(raw)
    get_routes = []
    mutating = []
    for r in raw:
        uri = "/" + str(r.get("uri", "")).lstrip("/")
        methods = str(r.get("method", ""))
        methods_set = set(methods.split("|"))
        if methods_set.intersection({"POST", "PUT", "PATCH", "DELETE"}):
            mutating.append(uri)
        if methods_set.intersection({"GET", "HEAD"}):
            get_routes.append({
                "uri": uri,
                "name": r.get("name"),
                "methods": methods,
                "middleware": r.get("middleware") or [],
            })
    return {
        "total_routes": total,
        "get_head_routes": get_routes,
        "mutating_routes": sorted(list(dict.fromkeys(mutating))),
    }


def read_seeded_public_routes():
    # Languages
    lang_rows = db_fetch_all("SELECT id, code, is_active, is_default FROM languages ORDER BY id")
    lang_id = next((r[0] for r in lang_rows if r[1] == "id" and r[2] == 1), None)
    lang_en = next((r[0] for r in lang_rows if r[1] == "en" and r[2] == 1), None)

    # Content type archives
    type_rows = db_fetch_all("SELECT id, slug FROM content_types WHERE is_active=1 ORDER BY sort_order, id")
    type_map = {r[0]: r[1] for r in type_rows}
    type_slugs = [r[1] for r in type_rows]

    # Page translations
    page_id_rows = db_fetch_all(
        """
        SELECT slug FROM page_translations
        WHERE language_id=? AND status='Published'
        ORDER BY id DESC
        """,
        (lang_id,),
    ) if lang_id else []
    page_en_rows = db_fetch_all(
        """
        SELECT slug FROM page_translations
        WHERE language_id=? AND status='Published'
        ORDER BY id DESC
        """,
        (lang_en,),
    ) if lang_en else []

    # Post translations, with content type slug mapping for correct route /{type}/{post}
    post_id_rows = db_fetch_all(
        """
        SELECT pt.slug, p.type_id
        FROM post_translations pt
        JOIN posts p ON p.id = pt.post_id
        WHERE pt.language_id=? AND pt.status='Published'
        ORDER BY pt.id DESC
        """,
        (lang_id,),
    ) if lang_id else []
    post_en_rows = db_fetch_all(
        """
        SELECT pt.slug, p.type_id
        FROM post_translations pt
        JOIN posts p ON p.id = pt.post_id
        WHERE pt.language_id=? AND pt.status='Published'
        ORDER BY pt.id DESC
        """,
        (lang_en,),
    ) if lang_en else []

    public_routes = [
        "/",
        "/feed",
        "/sitemap.xml",
        "/robots.txt",
        "/pencarian?q=layanan",
        "/peta-situs",
        "/galeri",
    ]
    public_routes += [f"/{slug}" for slug in type_slugs]
    public_routes += [f"/{row[0]}" for row in page_id_rows]
    public_routes += [f"/{type_map.get(type_id)}/{slug}" for slug, type_id in post_id_rows if type_map.get(type_id)]

    en_routes = []
    if lang_en:
        en_routes.append("/en")
        en_routes += [f"/en/{slug}" for slug in type_slugs]
        en_routes += [f"/en/{row[0]}" for row in page_en_rows]
        en_routes += [f"/en/{type_map.get(type_id)}/{slug}" for slug, type_id in post_en_rows if type_map.get(type_id)]

    public_routes = sorted(list(dict.fromkeys(public_routes + en_routes)))

    return {
        "public_routes": public_routes,
        "seeded": {
            "active_languages": [{"id": r[0], "code": r[1], "is_active": bool(r[2]), "is_default": bool(r[3])} for r in lang_rows],
            "content_type_slugs": type_slugs,
            "id_page_slugs": [r[0] for r in page_id_rows],
            "en_page_slugs": [r[0] for r in page_en_rows],
            "id_posts": [{"type_slug": type_map.get(tid), "post_slug": slug} for slug, tid in post_id_rows if type_map.get(tid)],
            "en_posts": [{"type_slug": type_map.get(tid), "post_slug": slug} for slug, tid in post_en_rows if type_map.get(tid)],
            "categories_count": db_fetch_all("SELECT COUNT(*) FROM categories")[0][0],
            "tags_count": db_fetch_all("SELECT COUNT(*) FROM tags")[0][0],
            "galleries_count": db_fetch_all("SELECT COUNT(*) FROM galleries WHERE is_active=1")[0][0],
        },
    }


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
    ok = resp.status_code in (200, 302) and ("/admin" in resp.url or "settings/security" in resp.url)
    return {"ok": ok, "final_url": resp.url, "status": resp.status_code, "csrf_found": bool(token), "xsrf_found": bool(xsrf)}


def concrete_admin_auth_get_routes(get_head_routes, dynamic_ids):
    concrete = []
    excluded = []

    for route in get_head_routes:
        uri = route["uri"]
        middleware = route["middleware"]

        # Keep system/public routes for accounting, but browser list is generated separately.
        if uri in ["/", "/feed", "/sitemap.xml", "/robots.txt", "/pencarian", "/peta-situs"]:
            continue

        # Exclude catch-all and debug/system placeholders
        if uri in ["/{publicPath}", "/storage/{path}", "/reset-password/{token}"]:
            reason = {
                "/{publicPath}": "catch-all template; covered by concrete seeded routes",
                "/storage/{path}": "placeholder path; external/static asset dependent",
                "/reset-password/{token}": "requires valid reset token",
            }[uri]
            excluded.append({"route": uri, "reason": reason})
            continue

        if uri.startswith("/admin/backups/") and "{file}" in uri:
            backup_file = dynamic_ids.get("backup_file")
            if backup_file:
                concrete.append(uri.replace("{file}", backup_file))
            else:
                excluded.append({"route": uri, "reason": "no backup zip file available"})
            continue

        if "{" not in uri:
            concrete.append(uri)
            continue

        replacements = {
            "{post}": dynamic_ids.get("post_id"),
            "{page}": dynamic_ids.get("page_id"),
            "{award}": dynamic_ids.get("award_id"),
            "{innovation}": dynamic_ids.get("innovation_id"),
            "{integrity_zone}": dynamic_ids.get("integrity_zone_id"),
            "{homepage_link}": dynamic_ids.get("homepage_link_id"),
            "{user}": dynamic_ids.get("user_id"),
            "{contentType}": dynamic_ids.get("content_type_id"),
            "{language}": dynamic_ids.get("language_id"),
            "{category}": dynamic_ids.get("category_id"),
            "{tag}": dynamic_ids.get("tag_id"),
            "{gallery}": dynamic_ids.get("gallery_id"),
            "{contactMessage}": dynamic_ids.get("contact_message_id"),
            "{testimonial}": dynamic_ids.get("testimonial_id"),
            "{ratingCriterion}": dynamic_ids.get("rating_criterion_id"),
            "{media}": dynamic_ids.get("media_id"),
            "{writingStyle}": dynamic_ids.get("writing_style_id"),
            "{passkey}": dynamic_ids.get("passkey_id"),
        }

        concrete_uri = uri
        missing = []
        for ph, value in replacements.items():
            if ph in concrete_uri:
                if value is None:
                    missing.append(ph)
                else:
                    concrete_uri = concrete_uri.replace(ph, str(value))

        if missing:
            excluded.append({"route": uri, "reason": f"no seeded record for placeholders: {', '.join(missing)}"})
            continue

        concrete.append(concrete_uri)

    concrete = sorted(list(dict.fromkeys(concrete)))
    return concrete, excluded


def route_ping(routes, session):
    out = []
    for route in routes:
        t0 = time.perf_counter()
        status = None
        err = None
        size = 0
        final_url = None
        try:
            resp = session.get(f"{BASE_URL}{route}", timeout=25, allow_redirects=True)
            status = resp.status_code
            size = len(resp.content or b"")
            final_url = resp.url
        except Exception as e:
            err = str(e)
        out.append(
            {
                "route": route,
                "status": status,
                "time_ms": round((time.perf_counter() - t0) * 1000, 2),
                "bytes": size,
                "final_url": final_url,
                "error": err,
            }
        )
    return out


def stats_from_samples(samples, started_at, ended_at):
    lats = [x["latency_ms"] for x in samples if x.get("latency_ms") is not None]
    statuses = Counter([str(x.get("status")) for x in samples])
    total = len(samples)
    status_errors = sum(1 for x in samples if isinstance(x.get("status"), int) and x.get("status") >= 400)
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


def run_concurrent_get_load(route, total_requests, concurrency, session):
    lock = threading.Lock()

    def one_hit(_):
        t0 = time.perf_counter()
        try:
            r = session.get(f"{BASE_URL}{route}", timeout=30, allow_redirects=True)
            return {"status": r.status_code, "latency_ms": (time.perf_counter() - t0) * 1000, "error": None}
        except Exception as e:
            return {"status": None, "latency_ms": (time.perf_counter() - t0) * 1000, "error": str(e)}

    started = time.perf_counter()
    samples = []
    with ThreadPoolExecutor(max_workers=concurrency) as ex:
        futures = [ex.submit(one_hit, i) for i in range(total_requests)]
        for fut in as_completed(futures):
            with lock:
                samples.append(fut.result())
    ended = time.perf_counter()
    return stats_from_samples(samples, started, ended)


def monitor_resources(stop_event, sink):
    def parse_ps(pattern):
        try:
            output = subprocess.check_output(["bash", "-lc", f"ps -eo pid,pcpu,pmem,cmd | grep -E '{pattern}' | grep -v grep | head -n 1"], text=True)
            line = output.strip()
            if not line:
                return None
            parts = line.split(None, 3)
            return {"pid": int(parts[0]), "cpu": float(parts[1]), "mem": float(parts[2]), "cmd": parts[3] if len(parts) > 3 else ""}
        except Exception:
            return None

    while not stop_event.is_set():
        snap = {"ts": now_iso()}
        try:
            with open("/proc/loadavg", "r", encoding="utf-8") as f:
                snap["loadavg"] = f.read().strip()
            with open("/proc/meminfo", "r", encoding="utf-8") as f:
                meminfo = f.read()
            mt = re.search(r"MemTotal:\s+(\d+)", meminfo)
            ma = re.search(r"MemAvailable:\s+(\d+)", meminfo)
            if mt and ma:
                total = int(mt.group(1))
                avail = int(ma.group(1))
                snap["memory_used_pct"] = round(((total - avail) / total) * 100 if total else 0, 2)
        except Exception as e:
            snap["mem_error"] = str(e)

        snap["php_server"] = parse_ps("artisan serve")
        snap["ssr_server"] = parse_ps("bootstrap/ssr/ssr.js|node .*ssr")
        sink.append(snap)
        time.sleep(1)


def get_dynamic_ids():
    q = lambda sql: db_fetch_all_safe(sql)
    pick = lambda rows: rows[0][0] if rows else None
    backup = db_fetch_all_safe("SELECT name FROM backup_files ORDER BY id DESC LIMIT 1") if Path(DB_PATH).exists() else []
    return {
        "post_id": pick(q("SELECT id FROM posts ORDER BY id DESC LIMIT 1")),
        "page_id": pick(q("SELECT id FROM pages ORDER BY id DESC LIMIT 1")),
        "award_id": pick(q("SELECT id FROM awards ORDER BY id DESC LIMIT 1")),
        "innovation_id": pick(q("SELECT id FROM innovations ORDER BY id DESC LIMIT 1")),
        "integrity_zone_id": pick(q("SELECT id FROM integrity_zones ORDER BY id DESC LIMIT 1")),
        "homepage_link_id": pick(q("SELECT id FROM homepage_links ORDER BY id DESC LIMIT 1")),
        "user_id": pick(q("SELECT id FROM users ORDER BY id DESC LIMIT 1")),
        "content_type_id": pick(q("SELECT id FROM content_types ORDER BY id DESC LIMIT 1")),
        "language_id": pick(q("SELECT id FROM languages ORDER BY id DESC LIMIT 1")),
        "category_id": pick(q("SELECT id FROM categories ORDER BY id DESC LIMIT 1")),
        "tag_id": pick(q("SELECT id FROM tags ORDER BY id DESC LIMIT 1")),
        "gallery_id": pick(q("SELECT id FROM galleries ORDER BY id DESC LIMIT 1")),
        "contact_message_id": pick(q("SELECT id FROM contact_messages ORDER BY id DESC LIMIT 1")),
        "testimonial_id": pick(q("SELECT id FROM testimonials ORDER BY id DESC LIMIT 1")),
        "rating_criterion_id": pick(q("SELECT id FROM rating_criteria ORDER BY id DESC LIMIT 1")),
        "media_id": pick(q("SELECT id FROM media ORDER BY id DESC LIMIT 1")),
        "writing_style_id": pick(q("SELECT id FROM writing_styles ORDER BY id DESC LIMIT 1")),
        "passkey_id": None,
        "backup_file": backup[0][0] if backup else None,
    }


def submit_public_forms_and_capacity(anon_session, token):
    # Warm page for csrf/xsrf and get active criteria.
    homepage = anon_session.get(f"{BASE_URL}/", timeout=20)
    csrf = extract_csrf_token(homepage.text)
    xsrf = xsrf_header_from_session(anon_session)
    now_ms = int(time.time() * 1000) - 4000
    base_headers = {
        "Referer": f"{BASE_URL}/",
        "X-Requested-With": "XMLHttpRequest",
    }
    if csrf:
        base_headers["X-CSRF-TOKEN"] = csrf
    if xsrf:
        base_headers["X-XSRF-TOKEN"] = xsrf

    criteria_rows = db_fetch_all("SELECT id FROM rating_criteria WHERE is_active=1 ORDER BY sort_order, id")
    criteria_ids = [r[0] for r in criteria_rows]

    # Valid single/paced latency
    valid = {}

    def timed_post(route, data, headers):
        t0 = time.perf_counter()
        r = anon_session.post(f"{BASE_URL}{route}", data=data, headers=headers, timeout=25, allow_redirects=True)
        return {
            "status": r.status_code,
            "time_ms": round((time.perf_counter() - t0) * 1000, 2),
            "final_url": r.url,
        }

    contact_email = f"{token}@example.com"
    valid["contact"] = timed_post(
        "/kontak",
        {
            "_token": csrf or "",
            "name": f"{token} contact",
            "email": contact_email,
            "phone": "081234567890",
            "subject": "Perf iteration 20",
            "message": "Valid paced contact submission",
            "form_started_at": str(now_ms),
        },
        base_headers,
    )
    time.sleep(0.4)

    valid["testimonial"] = timed_post(
        "/testimoni",
        {
            "_token": csrf or "",
            "author_name": f"{token} author",
            "author_title": "Tester",
            "content": "Pelayanan publik sangat membantu untuk benchmark iteration 20.",
            "form_started_at": str(now_ms),
        },
        base_headers,
    )
    time.sleep(0.4)

    rating_payload = {
        "_token": csrf or "",
        "comment": f"rating valid {token}",
        "form_started_at": str(now_ms),
    }
    for i, cid in enumerate(criteria_ids):
        rating_payload[f"scores[{i}][criterion_id]"] = str(cid)
        rating_payload[f"scores[{i}][score]"] = "4"
    rating_headers = dict(base_headers)
    rating_headers["User-Agent"] = f"perf-valid-{token}"
    valid["rating"] = timed_post("/rating", rating_payload, rating_headers)

    # Policy-capacity burst tests
    def burst(route, total, data_builder, headers_builder):
        samples = []
        started = time.perf_counter()
        with ThreadPoolExecutor(max_workers=min(total, 8)) as ex:
            futures = [ex.submit(lambda idx=i: timed_post(route, data_builder(idx), headers_builder(idx))) for i in range(total)]
            for fut in as_completed(futures):
                x = fut.result()
                samples.append({"status": x["status"], "latency_ms": x["time_ms"], "error": None})
        ended = time.perf_counter()
        return stats_from_samples(samples, started, ended)

    contact_burst = burst(
        "/kontak",
        6,
        lambda i: {
            "_token": csrf or "",
            "name": f"{token} c{i}",
            "email": f"{token}-c{i}@example.com",
            "message": "burst contact",
            "form_started_at": str(now_ms),
        },
        lambda i: base_headers,
    )

    testimonial_burst = burst(
        "/testimoni",
        4,
        lambda i: {
            "_token": csrf or "",
            "author_name": f"{token} t{i}",
            "author_title": "Tester",
            "content": "burst testimonial",
            "form_started_at": str(now_ms),
        },
        lambda i: base_headers,
    )

    rating_burst = burst(
        "/rating",
        4,
        lambda i: {
            **{
                "_token": csrf or "",
                "comment": f"burst rating {token}-{i}",
                "form_started_at": str(now_ms),
            },
            **{f"scores[{idx}][criterion_id]": str(cid) for idx, cid in enumerate(criteria_ids)},
            **{f"scores[{idx}][score]": "4" for idx, _ in enumerate(criteria_ids)},
        },
        lambda i: {**base_headers, "User-Agent": f"perf-burst-{token}-{i}"},
    )

    return {
        "csrf_found": bool(csrf),
        "xsrf_found": bool(xsrf),
        "criteria_count": len(criteria_ids),
        "valid_first_request_latency": valid,
        "policy_capacity_burst": {
            "contact_expected_limit_per_min": 5,
            "testimonial_expected_limit_per_min": 3,
            "rating_expected_limit_per_min": 3,
            "contact_burst_6": contact_burst,
            "testimonial_burst_4": testimonial_burst,
            "rating_burst_4": rating_burst,
        },
    }


def admin_write_validations(admin_session, token):
    page = admin_session.get(f"{BASE_URL}/admin/homepage-links", timeout=25)
    csrf = extract_csrf_token(page.text)
    xsrf = xsrf_header_from_session(admin_session)
    headers = {
        "Referer": f"{BASE_URL}/admin/homepage-links",
        "X-Requested-With": "XMLHttpRequest",
    }
    if csrf:
        headers["X-CSRF-TOKEN"] = csrf
    if xsrf:
        headers["X-XSRF-TOKEN"] = xsrf

    results = []

    def hit(name, route, data, extra_headers=None):
        h = dict(headers)
        if extra_headers:
            h.update(extra_headers)
        t0 = time.perf_counter()
        r = admin_session.post(f"{BASE_URL}{route}", data=data, headers=h, timeout=30, allow_redirects=True)
        results.append(
            {
                "name": name,
                "route": route,
                "status": r.status_code,
                "time_ms": round((time.perf_counter() - t0) * 1000, 2),
                "final_url": r.url,
                "content_type": r.headers.get("Content-Type"),
            }
        )
        return r

    hit(
        "admin.homepage-links.store.valid",
        "/admin/homepage-links",
        {
            "_token": csrf or "",
            "group": "related_link",
            "title": token,
            "url": "https://example.com",
            "is_external": "1",
            "is_active": "1",
            "sort_order": "999",
        },
    )

    hit(
        "admin.pages.preview.valid",
        "/admin/pages/preview",
        {
            "_token": csrf or "",
            "mode": "Template",
            "template_key": "landing",
            "title": f"{token} preview",
            "content": "<p>Preview content</p>",
        },
        {"Accept": "application/json"},
    )

    # Category CRUD (create + delete)
    id_lang = db_fetch_all("SELECT id FROM languages WHERE code='id' LIMIT 1")
    id_lang = id_lang[0][0] if id_lang else 1
    c = hit(
        "admin.categories.store.valid",
        "/admin/categories",
        {
            "_token": csrf or "",
            "translations[0][language_id]": str(id_lang),
            "translations[0][name]": token,
        },
    )
    created_category = db_fetch_all("SELECT id FROM categories WHERE slug=? ORDER BY id DESC LIMIT 1", (token,))
    if created_category:
        cid = created_category[0][0]
        t0 = time.perf_counter()
        d = admin_session.delete(f"{BASE_URL}/admin/categories/{cid}", headers=headers, timeout=30, allow_redirects=True)
        results.append({"name": "admin.categories.delete.valid", "route": f"/admin/categories/{cid}", "status": d.status_code, "time_ms": round((time.perf_counter() - t0) * 1000, 2), "final_url": d.url})

    # Tag CRUD
    hit(
        "admin.tags.store.valid",
        "/admin/tags",
        {
            "_token": csrf or "",
            "translations[0][language_id]": str(id_lang),
            "translations[0][name]": token,
        },
    )
    created_tag = db_fetch_all("SELECT id FROM tags WHERE slug=? ORDER BY id DESC LIMIT 1", (token,))
    if created_tag:
        tid = created_tag[0][0]
        t0 = time.perf_counter()
        d = admin_session.delete(f"{BASE_URL}/admin/tags/{tid}", headers=headers, timeout=30, allow_redirects=True)
        results.append({"name": "admin.tags.delete.valid", "route": f"/admin/tags/{tid}", "status": d.status_code, "time_ms": round((time.perf_counter() - t0) * 1000, 2), "final_url": d.url})

    # Page CRUD representative
    p_create = hit(
        "admin.pages.store.valid",
        "/admin/pages",
        {
            "_token": csrf or "",
            "mode": "Template",
            "template_key": "default",
            "hero_enabled": "0",
            "sidebar_enabled": "0",
            "translations[0][language_id]": str(id_lang),
            "translations[0][title]": token,
            "translations[0][content]": "<p>Test page</p>",
            "translations[0][status]": "Draft",
        },
    )
    created_page = db_fetch_all("SELECT id FROM pages ORDER BY id DESC LIMIT 1")
    if created_page:
        pid = created_page[0][0]
        t0 = time.perf_counter()
        d = admin_session.delete(f"{BASE_URL}/admin/pages/{pid}", headers=headers, timeout=30, allow_redirects=True)
        results.append({"name": "admin.pages.delete.valid", "route": f"/admin/pages/{pid}", "status": d.status_code, "time_ms": round((time.perf_counter() - t0) * 1000, 2), "final_url": d.url})

    # Post CRUD representative
    type_row = db_fetch_all("SELECT id FROM content_types WHERE is_active=1 ORDER BY id LIMIT 1")
    type_id = type_row[0][0] if type_row else 1
    hit(
        "admin.posts.store.valid",
        "/admin/posts",
        {
            "_token": csrf or "",
            "type_id": str(type_id),
            "translations[0][language_id]": str(id_lang),
            "translations[0][title]": token,
            "translations[0][body]": "<p>Test post body</p>",
            "translations[0][status]": "Draft",
        },
    )
    created_post = db_fetch_all(
        """
        SELECT p.id FROM posts p
        JOIN post_translations pt ON pt.post_id=p.id
        WHERE pt.slug=?
        ORDER BY p.id DESC LIMIT 1
        """,
        (token,),
    )
    if created_post:
        pid = created_post[0][0]
        t0 = time.perf_counter()
        d = admin_session.delete(f"{BASE_URL}/admin/posts/{pid}", headers=headers, timeout=30, allow_redirects=True)
        results.append({"name": "admin.posts.delete.valid", "route": f"/admin/posts/{pid}", "status": d.status_code, "time_ms": round((time.perf_counter() - t0) * 1000, 2), "final_url": d.url})

    return {"csrf_found": bool(csrf), "xsrf_found": bool(xsrf), "results": results}


def attempt_multi_worker_baseline():
    baseline = {"available": False, "details": "unavailable"}
    proc = None
    try:
        cmd = "PHP_CLI_SERVER_WORKERS=8 php artisan serve --host=127.0.0.1 --port=3301 >/tmp/iteration20_workers.log 2>&1 & echo $!"
        out = subprocess.check_output(["bash", "-lc", cmd], text=True).strip()
        if out:
            proc = int(out.splitlines()[-1])
        time.sleep(1.5)
        r = requests.get("http://127.0.0.1:3301/", timeout=5)
        if r.status_code in (200, 301, 302):
            session = requests.Session()

            def one(route):
                def hit(_):
                    t0 = time.perf_counter()
                    try:
                        rr = session.get(f"http://127.0.0.1:3301{route}", timeout=20)
                        return {"status": rr.status_code, "latency_ms": (time.perf_counter() - t0) * 1000, "error": None}
                    except Exception as e:
                        return {"status": None, "latency_ms": (time.perf_counter() - t0) * 1000, "error": str(e)}

                started = time.perf_counter()
                samples = []
                with ThreadPoolExecutor(max_workers=50) as ex:
                    futures = [ex.submit(hit, i) for i in range(120)]
                    for fut in as_completed(futures):
                        samples.append(fut.result())
                ended = time.perf_counter()
                return stats_from_samples(samples, started, ended)

            baseline = {
                "available": True,
                "port": 3301,
                "workers": 8,
                "results": {
                    "/": one("/"),
                    "/berita": one("/berita"),
                },
            }
    except Exception as e:
        baseline = {"available": False, "details": str(e)}
    finally:
        if proc:
            try:
                os.kill(proc, signal.SIGTERM)
            except Exception:
                pass
    return baseline


def cleanup_test_data(token):
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    out = {"deleted": {}, "residue": {}}

    cur.execute("DELETE FROM contact_messages WHERE email LIKE ?", (f"{token}%",))
    out["deleted"]["contact_messages"] = cur.rowcount

    cur.execute("DELETE FROM testimonials WHERE author_name LIKE ?", (f"{token}%",))
    out["deleted"]["testimonials"] = cur.rowcount

    cur.execute("DELETE FROM rating_scores WHERE rating_id IN (SELECT id FROM ratings WHERE comment LIKE ?)", (f"%{token}%",))
    out["deleted"]["rating_scores"] = cur.rowcount
    cur.execute("DELETE FROM ratings WHERE comment LIKE ?", (f"%{token}%",))
    out["deleted"]["ratings"] = cur.rowcount

    cur.execute("DELETE FROM category_translations WHERE name LIKE ?", (f"{token}%",))
    out["deleted"]["category_translations"] = cur.rowcount
    cur.execute("DELETE FROM categories WHERE slug LIKE ?", (f"{token}%",))
    out["deleted"]["categories"] = cur.rowcount

    cur.execute("DELETE FROM tag_translations WHERE name LIKE ?", (f"{token}%",))
    out["deleted"]["tag_translations"] = cur.rowcount
    cur.execute("DELETE FROM tags WHERE slug LIKE ?", (f"{token}%",))
    out["deleted"]["tags"] = cur.rowcount

    cur.execute("DELETE FROM page_translations WHERE slug LIKE ?", (f"{token}%",))
    out["deleted"]["page_translations"] = cur.rowcount
    cur.execute("DELETE FROM pages WHERE id NOT IN (SELECT DISTINCT page_id FROM page_translations)")

    cur.execute("DELETE FROM post_translations WHERE slug LIKE ?", (f"{token}%",))
    out["deleted"]["post_translations"] = cur.rowcount
    cur.execute("DELETE FROM posts WHERE id NOT IN (SELECT DISTINCT post_id FROM post_translations)")

    cur.execute("DELETE FROM homepage_links WHERE title LIKE ?", (f"{token}%",))
    out["deleted"]["homepage_links"] = cur.rowcount

    conn.commit()

    checks = {
        "contact_messages": ("SELECT COUNT(*) FROM contact_messages WHERE email LIKE ?", (f"{token}%",)),
        "testimonials": ("SELECT COUNT(*) FROM testimonials WHERE author_name LIKE ?", (f"{token}%",)),
        "ratings": ("SELECT COUNT(*) FROM ratings WHERE comment LIKE ?", (f"%{token}%",)),
        "categories": ("SELECT COUNT(*) FROM categories WHERE slug LIKE ?", (f"{token}%",)),
        "tags": ("SELECT COUNT(*) FROM tags WHERE slug LIKE ?", (f"{token}%",)),
        "homepage_links": ("SELECT COUNT(*) FROM homepage_links WHERE title LIKE ?", (f"{token}%",)),
        "post_translations": ("SELECT COUNT(*) FROM post_translations WHERE slug LIKE ?", (f"{token}%",)),
        "page_translations": ("SELECT COUNT(*) FROM page_translations WHERE slug LIKE ?", (f"{token}%",)),
    }
    for k, (sql, p) in checks.items():
        cur.execute(sql, p)
        out["residue"][k] = cur.fetchone()[0]

    conn.close()
    return out


def main():
    started_iso = now_iso()
    started_unix = time.time()

    inventory = parse_route_inventory()
    seeded = read_seeded_public_routes()

    token = random_token("perftest20")

    anon_session = requests.Session()
    admin_session = requests.Session()

    # Create at least one contact message so admin show route can be concrete.
    warm = anon_session.get(f"{BASE_URL}/", timeout=20)
    warm_csrf = extract_csrf_token(warm.text)
    warm_xsrf = xsrf_header_from_session(anon_session)
    warm_headers = {"Referer": f"{BASE_URL}/", "X-Requested-With": "XMLHttpRequest"}
    if warm_csrf:
        warm_headers["X-CSRF-TOKEN"] = warm_csrf
    if warm_xsrf:
        warm_headers["X-XSRF-TOKEN"] = warm_xsrf
    anon_session.post(
        f"{BASE_URL}/kontak",
        data={
            "_token": warm_csrf or "",
            "name": f"{token} seed",
            "email": f"{token}-seed@example.com",
            "message": "seed contact for concrete admin route",
            "form_started_at": str(int(time.time() * 1000) - 5000),
        },
        headers=warm_headers,
        timeout=20,
        allow_redirects=True,
    )

    login_info = login_admin(admin_session)

    dynamic_ids = get_dynamic_ids()
    concrete_admin_auth, excluded_get = concrete_admin_auth_get_routes(inventory["get_head_routes"], dynamic_ids)

    # split to auth/admin sections for easier report
    admin_get_routes = [r for r in concrete_admin_auth if r.startswith("/admin") or r.startswith("/settings") or r.startswith("/user")]
    auth_get_routes = [r for r in concrete_admin_auth if r.startswith("/login") or r.startswith("/forgot-password") or r.startswith("/two-factor") or r.startswith("/passkeys") or r.startswith("/.well-known") or r == "/dashboard" or r.startswith("/reset-password")]

    public_ping = route_ping(seeded["public_routes"], anon_session)
    admin_auth_ping = route_ping(sorted(list(dict.fromkeys(admin_get_routes + auth_get_routes))), admin_session)

    # Read load tests + resource monitor
    resource_samples = []
    stop_event = threading.Event()
    monitor = threading.Thread(target=monitor_resources, args=(stop_event, resource_samples), daemon=True)
    monitor.start()

    read_public_targets = ["/", "/berita", "/peta-situs", "/sitemap.xml", "/feed", "/en"]
    read_admin_targets = ["/admin", "/admin/pages", "/admin/settings"]
    read_public_load = {r: run_concurrent_get_load(r, 200, 50, anon_session) for r in read_public_targets}
    read_admin_load = {r: run_concurrent_get_load(r, 120, 50, admin_session) for r in read_admin_targets}

    stop_event.set()
    monitor.join(timeout=2)

    forms = submit_public_forms_and_capacity(anon_session, token)
    admin_write = admin_write_validations(admin_session, token)

    multi_worker = attempt_multi_worker_baseline()

    cleanup = cleanup_test_data(token)

    # only new log entries after start time
    log_file = Path("/app/storage/logs/laravel.log")
    new_log_errors = []
    if log_file.exists():
        for line in log_file.read_text(errors="ignore").splitlines()[-1200:]:
            m = re.search(r"\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\]", line)
            if m:
                try:
                    ts = datetime.strptime(m.group(1), "%Y-%m-%d %H:%M:%S").replace(tzinfo=timezone.utc).timestamp()
                    if ts + 2 < started_unix:
                        continue
                except Exception:
                    pass
            if any(k in line for k in ["ERROR", "CRITICAL", "SQLSTATE", "Exception", " 5"]):
                new_log_errors.append(line)

    coverage = {
        "inventory_total": inventory["total_routes"],
        "get_head_total": len(inventory["get_head_routes"]),
        "mutating_total": len(inventory["mutating_routes"]),
        "public_renderable_total": len(seeded["public_routes"]),
        "public_renderable_tested": len(public_ping),
        "admin_auth_concrete_total": len(sorted(list(dict.fromkeys(admin_get_routes + auth_get_routes)))),
        "admin_auth_concrete_tested": len(admin_auth_ping),
        "excluded_get_routes": excluded_get,
    }

    browser_routes = {
        "base_url": BASE_URL,
        "public_routes": seeded["public_routes"],
        "guest_auth_routes": sorted(list(dict.fromkeys(auth_get_routes))),
        "admin_auth_routes": sorted(list(dict.fromkeys(admin_get_routes))),
        "excluded_get_routes": excluded_get,
        "notes": [
            "Post single canonical route uses /{content-type-slug}/{post-slug}.",
            "/pencarian and /peta-situs are system non-locale routes.",
            "EN scope includes /en, /en/{archive}, and EN translations actually published.",
            "Categories/tags/galleries may be N/A when no seeded records exist.",
        ],
    }
    (OUT_DIR / "iteration20_browser_routes.json").write_text(json.dumps(browser_routes, indent=2))

    report = {
        "meta": {
            "started_at": started_iso,
            "finished_at": now_iso(),
            "base_url": BASE_URL,
            "ssr_health": requests.get("http://127.0.0.1:13714/health", timeout=5).status_code,
            "credentials_used": "admin@papenajam.test",
            "notes": [
                "50-concurrent read executed on php artisan serve single-process baseline.",
                "Includes optional comparison run for PHP_CLI_SERVER_WORKERS=8 on separate port when available.",
            ],
        },
        "route_inventory": {
            "total_routes": inventory["total_routes"],
            "get_head_count": len(inventory["get_head_routes"]),
            "mutating_count": len(inventory["mutating_routes"]),
        },
        "seeded_route_set": seeded["seeded"],
        "coverage": coverage,
        "route_availability": {
            "public": public_ping,
            "admin_auth": admin_auth_ping,
            "admin_login": login_info,
        },
        "load_tests": {
            "read_only_50_concurrent_public": read_public_load,
            "read_only_50_concurrent_admin": read_admin_load,
            "comparison_multi_worker_read_baseline": multi_worker,
        },
        "public_forms": forms,
        "admin_writes": admin_write,
        "resource_monitoring": {
            "samples": resource_samples,
            "sample_count": len(resource_samples),
        },
        "runtime_errors": {
            "new_log_error_lines": new_log_errors[-100:],
        },
        "cleanup": cleanup,
        "browser_routes_file": str(OUT_DIR / "iteration20_browser_routes.json"),
    }

    out_file = OUT_DIR / "iteration_20_perf_backend.json"
    out_file.write_text(json.dumps(report, indent=2))
    print(json.dumps({"ok": True, "report": str(out_file)}, indent=2))


if __name__ == "__main__":
    main()
