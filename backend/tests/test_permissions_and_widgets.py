"""
Permission (Editor vs Author vs Admin) + Widget public rendering + basic regression
smoke tests for iteration 9.

Backend under test: Laravel + Inertia at http://localhost:3000
Uses requests.Session with CSRF token extraction from the login page.
"""
from __future__ import annotations

import re
import pytest
import requests

BASE = "http://localhost:3000"

CREDS = {
    "admin": ("admin@papenajam.test", "password"),
    "editor": ("editor@papenajam.test", "password"),
    "author": ("author@papenajam.test", "password"),
}


def _extract_csrf(html: str) -> str:
    m = re.search(r'name="_token"\s+value="([^"]+)"', html)
    if m:
        return m.group(1)
    # Fallback: meta tag
    m = re.search(r'<meta name="csrf-token" content="([^"]+)"', html)
    return m.group(1) if m else ""


def login_session(email: str, password: str) -> requests.Session:
    s = requests.Session()
    r = s.get(f"{BASE}/login")
    assert r.status_code == 200, f"GET /login failed: {r.status_code}"
    headers = {
        "X-XSRF-TOKEN": requests.utils.unquote(s.cookies.get("XSRF-TOKEN", "")),
        "X-Requested-With": "XMLHttpRequest",
        "Accept": "application/json",
        "Referer": f"{BASE}/login",
    }
    r = s.post(
        f"{BASE}/login",
        json={"email": email, "password": password},
        headers=headers,
        allow_redirects=False,
    )
    assert r.status_code in (200, 204, 302), f"login failed {r.status_code}: {r.text[:200]}"
    # Sanity: fetch dashboard, should not redirect to /login
    dash = s.get(f"{BASE}/admin", allow_redirects=False)
    assert dash.status_code != 302 or "/login" not in (dash.headers.get("Location") or ""), (
        f"session not authenticated for {email}"
    )
    return s


# -----------------------------------------------------------------------------
# Fixtures
# -----------------------------------------------------------------------------
@pytest.fixture(scope="module")
def admin_session():
    return login_session(*CREDS["admin"])


@pytest.fixture(scope="module")
def editor_session():
    return login_session(*CREDS["editor"])


@pytest.fixture(scope="module")
def author_session():
    return login_session(*CREDS["author"])


# -----------------------------------------------------------------------------
# Public smoke tests
# -----------------------------------------------------------------------------
class TestPublicSmoke:
    @pytest.mark.parametrize("path", [
        "/", "/berita", "/peta-situs", "/pencarian?q=perkara",
    ])
    def test_public_page_ok(self, path):
        r = requests.get(f"{BASE}{path}")
        assert r.status_code == 200, f"{path} returned {r.status_code}"

    def test_widget_after_content_visible_on_peta_situs(self):
        r = requests.get(f"{BASE}/peta-situs")
        assert r.status_code == 200
        assert "Layanan Bantuan Hukum" in r.text
        assert "Butuh pendampingan hukum" in r.text
        assert "/posbakum" in r.text

    def test_widget_footer_visible_on_peta_situs(self):
        r = requests.get(f"{BASE}/peta-situs")
        assert "Tetap Terhubung" in r.text
        assert "Ingin bertanya langsung" in r.text
        assert "/kontak" in r.text


# -----------------------------------------------------------------------------
# Permission tests -- Editor
# -----------------------------------------------------------------------------
ALLOWED_EDITOR = [
    "/admin", "/admin/posts", "/admin/pages", "/admin/media",
    "/admin/categories", "/admin/tags", "/admin/contact-messages",
    "/admin/testimonials", "/admin/galleries", "/admin/ratings",
]
FORBIDDEN_EDITOR = [
    "/admin/widgets", "/admin/menus", "/admin/settings",
    "/admin/users", "/admin/homepage-links", "/admin/awards",
    "/admin/innovations", "/admin/integrity-zones",
]


def _status(sess: requests.Session, path: str) -> int:
    r = sess.get(f"{BASE}{path}", allow_redirects=False)
    # For Inertia XHR requests Laravel returns 403 body. For normal browser
    # navigation, unauthorized may return 403 HTML page. We consider both.
    return r.status_code


class TestEditorPermissions:
    @pytest.mark.parametrize("path", ALLOWED_EDITOR)
    def test_editor_allowed(self, editor_session, path):
        st = _status(editor_session, path)
        assert st == 200, f"Editor expected 200 at {path}, got {st}"

    @pytest.mark.parametrize("path", FORBIDDEN_EDITOR)
    def test_editor_forbidden(self, editor_session, path):
        st = _status(editor_session, path)
        assert st == 403, f"Editor expected 403 at {path}, got {st}"


# -----------------------------------------------------------------------------
# Permission tests -- Author
# -----------------------------------------------------------------------------
ALLOWED_AUTHOR = ["/admin", "/admin/posts", "/admin/media"]
FORBIDDEN_AUTHOR = [
    "/admin/pages", "/admin/widgets", "/admin/menus", "/admin/settings",
    "/admin/users", "/admin/categories", "/admin/tags",
    "/admin/contact-messages", "/admin/testimonials", "/admin/galleries",
    "/admin/homepage-links",
]


class TestAuthorPermissions:
    @pytest.mark.parametrize("path", ALLOWED_AUTHOR)
    def test_author_allowed(self, author_session, path):
        st = _status(author_session, path)
        assert st == 200, f"Author expected 200 at {path}, got {st}"

    @pytest.mark.parametrize("path", FORBIDDEN_AUTHOR)
    def test_author_forbidden(self, author_session, path):
        st = _status(author_session, path)
        assert st == 403, f"Author expected 403 at {path}, got {st}"


# -----------------------------------------------------------------------------
# Permission tests -- Admin (full access)
# -----------------------------------------------------------------------------
ADMIN_PATHS = [
    "/admin", "/admin/posts", "/admin/pages", "/admin/widgets",
    "/admin/menus", "/admin/settings", "/admin/users",
    "/admin/homepage-links", "/admin/homepage-links/create",
    "/admin/contact-messages", "/admin/testimonials",
]


class TestAdminHasFullAccess:
    @pytest.mark.parametrize("path", ADMIN_PATHS)
    def test_admin_ok(self, admin_session, path):
        st = _status(admin_session, path)
        assert st == 200, f"Admin expected 200 at {path}, got {st}"

    def test_admin_sees_both_seeded_widgets(self, admin_session):
        r = admin_session.get(f"{BASE}/admin/widgets")
        assert r.status_code == 200
        assert "Layanan Bantuan Hukum" in r.text
        assert "Tetap Terhubung" in r.text
        # Placement info surfaced on the index page (react admin renders both)
        assert "AfterContent" in r.text
        # Footer position label
        assert "Footer" in r.text


# -----------------------------------------------------------------------------
# Author delete-own policy (unit-level using Laravel via HTTP)
# -----------------------------------------------------------------------------
class TestAuthorDeletePolicy:
    """Author can delete only own posts. Verified via Post index + delete route."""

    def test_author_cannot_delete_others_post(self, author_session):
        import json as _json
        admin = login_session(*CREDS["admin"])
        r = admin.get(f"{BASE}/admin/posts")
        # Try HTML regex first, then Inertia JSON blob in data-page attribute
        m = re.search(r'/admin/posts/(\d+)(?:/edit|")', r.text)
        post_id = m.group(1) if m else None
        if not post_id:
            # Fallback: any integer that appears after "id":
            m = re.search(r'"posts?":\{[^}]*"data":\[\{"id":(\d+)', r.text)
            post_id = m.group(1) if m else "1"
        token = requests.utils.unquote(author_session.cookies.get("XSRF-TOKEN", ""))
        headers = {
            "X-XSRF-TOKEN": token,
            "Accept": "application/json",
            "X-Requested-With": "XMLHttpRequest",
            "Referer": f"{BASE}/admin/posts",
        }
        r = author_session.delete(
            f"{BASE}/admin/posts/{post_id}", headers=headers, allow_redirects=False
        )
        assert r.status_code == 403, (
            f"Author must NOT delete post id={post_id} (not owner): got {r.status_code}"
        )
