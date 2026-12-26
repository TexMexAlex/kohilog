#!/usr/bin/env python3
"""
KohiLog Local Server
Serves static files and provides a lightweight /api/resolve-maps endpoint
to expand Google Maps short links (maps.app.goo.gl) and extract place metadata
(name, address, coordinates, photo) without browser CORS limitations.
"""

import html
import json
import os
import re
import ssl
import sys
import urllib.error
import urllib.parse
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

ALLOWED_MAPS_HOST_RE = re.compile(
    r"^(?:www\.|maps\.)?(?:google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl|g\.co|share\.google)$",
    re.IGNORECASE,
)


def extract_coords_from_url(url: str):
    if not url:
        return None
    decoded = urllib.parse.unquote(url)
    # Prefer exact pin coordinates (!3dLAT!4dLNG) over viewport center (@LAT,LNG)
    patterns = [
        r"!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)",
        r"@(-?\d+\.\d+),(-?\d+\.\d+)",
        r"[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)",
        r"[?&]ll=(-?\d+\.\d+),(-?\d+\.\d+)",
    ]
    for pat in patterns:
        m = re.search(pat, decoded)
        if m:
            try:
                lat, lng = float(m.group(1)), float(m.group(2))
                if -90 <= lat <= 90 and -180 <= lng <= 180:
                    return {"lat": lat, "lng": lng}
            except ValueError:
                pass
    return None


def extract_name_from_url(url: str):
    if not url:
        return None
    decoded = urllib.parse.unquote(url)
    for pat in [
        r"/maps/place/([^/@?]+)",
        r"/maps/search/([^/@?]+)",
        r"[?&]q=([^&]+)",
    ]:
        m = re.search(pat, decoded)
        if m:
            raw = m.group(1).replace("+", " ").strip()
            # Ignore pure coordinate strings
            if re.match(r"^-?\d+\.\d+,\s*-?\d+\.\d+$", raw):
                continue
            return raw
    return None


def extract_meta_tag(page_html: str, attr_name: str, attr_val: str):
    # Matches both <meta property="og:title" content="..."> and reversed attribute order
    pat1 = re.compile(
        rf'<meta[^>]+{attr_name}=["\']{re.escape(attr_val)}["\'][^>]+content=["\']([^"\']+)["\']',
        re.IGNORECASE,
    )
    m = pat1.search(page_html)
    if m:
        return html.unescape(m.group(1)).strip()

    pat2 = re.compile(
        rf'<meta[^>]+content=["\']([^"\']+)["\'][^>]+{attr_name}=["\']{re.escape(attr_val)}["\']',
        re.IGNORECASE,
    )
    m = pat2.search(page_html)
    if m:
        return html.unescape(m.group(1)).strip()
    return None


def resolve_google_maps(raw_url: str):
    parsed = urllib.parse.urlparse(raw_url)
    if parsed.scheme not in ("http", "https") or not ALLOWED_MAPS_HOST_RE.match(parsed.hostname or ""):
        return {"ok": False, "error": "URL Google Maps non reconnue"}

    req = urllib.request.Request(
        raw_url,
        headers={
            "User-Agent": (
                "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/124.0.0.0 Safari/537.36"
            ),
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8",
            # Bypass EU Google consent interstitial so og:title/og:image are returned
            "Cookie": "CONSENT=YES+cb.20240101-00-p0.fr+FX+100; SOCS=CAESHAgBEhJnd3NfMjAyNDAxMDEtMF9SQzEaAmZyIAEaBgiA_LyaBg",
        },
    )

    ctx = ssl.create_default_context()
    try:
        with urllib.request.urlopen(req, timeout=8, context=ctx) as resp:
            final_url = resp.geturl()
            raw_bytes = resp.read(300_000)
            page_html = raw_bytes.decode("utf-8", errors="ignore")
    except Exception as exc:
        return {"ok": False, "error": str(exc)}

    coords = extract_coords_from_url(final_url) or extract_coords_from_url(raw_url)
    url_name = extract_name_from_url(final_url) or extract_name_from_url(raw_url)

    og_title = (
        extract_meta_tag(page_html, "property", "og:title")
        or extract_meta_tag(page_html, "itemprop", "name")
    )
    og_desc = (
        extract_meta_tag(page_html, "property", "og:description")
        or extract_meta_tag(page_html, "itemprop", "description")
    )
    og_image = (
        extract_meta_tag(page_html, "property", "og:image")
        or extract_meta_tag(page_html, "itemprop", "image")
    )

    # Also check embedded coordinates inside HTML if URL didn't have them
    if not coords:
        m_coords = re.search(r"center=(-?\d+\.\d+)%2C(-?\d+\.\d+)", page_html)
        if not m_coords:
            m_coords = re.search(r"\[null,null,(-?\d+\.\d+),(-?\d+\.\d+)\]", page_html)
        if m_coords:
            try:
                lat, lng = float(m_coords.group(1)), float(m_coords.group(2))
                if -90 <= lat <= 90 and -180 <= lng <= 180:
                    coords = {"lat": lat, "lng": lng}
            except ValueError:
                pass

    name = url_name
    address = None

    if og_title:
        cleaned_title = re.sub(r"\s*[-–|]\s*Google Maps\s*$", "", og_title, flags=re.IGNORECASE).strip()
        if cleaned_title and cleaned_title.lower() != "google maps":
            # Google Maps og:title format: "Café Kitsuné · 51 Gal de Montpensier, 75001 Paris"
            parts = [p.strip() for p in re.split(r"\s*[·•]\s*", cleaned_title) if p.strip()]
            if parts:
                name = parts[0]
                if len(parts) >= 2:
                    address = ", ".join(parts[1:])

    category = None
    if og_desc and "google maps" not in og_desc.lower() and "find local businesses" not in og_desc.lower():
        desc_parts = [p.strip() for p in re.split(r"\s*[·•]\s*", og_desc) if p.strip()]
        for part in desc_parts:
            if not re.match(r"^[★☆\d.,\s]+$", part):
                category = part
                break

    # Keep only real place/streetview photos, ignore generic Google icons/logos
    photo_url = None
    if og_image and (
        "googleusercontent.com" in og_image
        or "streetviewpixels" in og_image
        or "staticmap" in og_image
    ):
        photo_url = og_image

    return {
        "ok": True,
        "resolvedUrl": final_url,
        "name": name,
        "address": address,
        "lat": coords["lat"] if coords else None,
        "lng": coords["lng"] if coords else None,
        "category": category,
        "image": photo_url,
    }


class KohiLogHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    def end_headers(self):
        # Avoid stale JS/CSS cache during rapid local editing
        if self.path.endswith((".html", ".js", ".css", "/")):
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/resolve-maps":
            qs = urllib.parse.parse_qs(parsed.query)
            target_url = (qs.get("url") or [""])[0].strip()
            if not target_url:
                self._send_json(400, {"ok": False, "error": "Paramètre url manquant"})
                return
            result = resolve_google_maps(target_url)
            self._send_json(200, result)
            return

        super().do_GET()

    def _send_json(self, status_code: int, payload: dict):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.end_headers()
        self.wfile.write(body)


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 3000
    server = ThreadingHTTPServer(("127.0.0.1", port), KohiLogHandler)
    print(f"Serving KohiLog on http://127.0.0.1:{port}/ ...", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
