#!/usr/bin/env python3
"""Genera las dos ediciones autónomas del ejemplo, sin conexión a Drive."""
import base64
import hashlib
import html
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent.parent
DEMO = ROOT / "ejemplo"
TITLE = "Atlas del cielo"
SUBTITLE = "Seis observaciones a simple vista · Guía de bolsillo"


def image_data(path):
    data = path.read_bytes()
    mime = {".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg"}[path.suffix]
    return {
        "src": f"data:{mime};base64,{base64.b64encode(data).decode('ascii')}",
        "type": mime,
        "sha256": hashlib.sha256(data).hexdigest(),
        "bytes": len(data),
    }


def as_js(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")


def main():
    pages = []
    for n in range(1, 8):
        image = DEMO / f"p{n}.{ 'png' if n in (1, 7) else 'webp' }"
        pages.append({"page": n, "w": 800, "h": 1042, **image_data(image)})
    meta = {"title": TITLE, "pageCount": len(pages), "fileId": "", "source": "Ejemplo local"}
    values = {
        "__DOC_TITLE_HTML__": html.escape(TITLE),
        "__DOC_SUBTITLE_HTML__": html.escape(SUBTITLE),
        "__DOC_TITLE_JS__": as_js(TITLE),
        "__DOC_SUBTITLE_JS__": as_js(SUBTITLE),
        "__META_JSON__": as_js(meta),
        "__PAGES_JSON__": as_js(pages),
        "__VIEWER_FALLBACK_JS__": as_js(image_data(DEMO / "vista.jpg")["src"]),
    }
    for name in ("libro", "libro-final"):
        template = (ROOT / f"{name}.template.html").read_text(encoding="utf-8")
        document = re.sub(r"__[A-Z0-9_]+__", lambda m: values[m.group()], template)
        (ROOT / f"{name}.html").write_text(document, encoding="utf-8")
        print(f"{name}.html: {len(pages)} páginas")


if __name__ == "__main__":
    main()
