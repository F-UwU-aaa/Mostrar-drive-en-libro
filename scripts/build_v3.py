#!/usr/bin/env python3
"""Build libro-v3-experimental.html from libro-v3.template.html.

Variante en vivo: sin páginas incrustadas ni tokens; el libro se alimenta de
fuentes en vivo de Google Drive (firma viewer via proxies publicos + reader).
"""
from __future__ import annotations

import base64
import hashlib
import html
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EVID = ROOT / "evidencia"
TEMPLATE = ROOT / "libro-v3.template.html"
OUT = ROOT / "libro-v3-experimental.html"

FILE_ID = ""
DRIVE_URL = ""
DOC_TITLE = "Libro desde Google Drive"
DOC_SUBTITLE = "Páginas públicas de Google Drive · visor oficial"


def fail(msg: str) -> None:
    print(f"ERROR: {msg}", file=sys.stderr)
    raise SystemExit(1)


def js_json(value) -> str:
    raw = json.dumps(value, ensure_ascii=False, separators=(",", ":"))
    return raw.replace("</", "<\\/").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")


def main() -> None:
    if not TEMPLATE.exists():
        fail(f"no existe {TEMPLATE}")

    generated_at = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    meta = {
        "fileId": FILE_ID,
        "title": DOC_TITLE,
        "pageCount": 0,
        "source": "live-signed",
        "width": 800,
        "height": 1042,
        "generatedAt": generated_at,
        "hashes": [],
        "viewerMeta": {"pages": 0, "maxPageWidth": 3200},
        "tokenCount": 0,
    }

    template = TEMPLATE.read_text(encoding="utf-8")
    replacements = {
        "__DOC_TITLE_HTML__": html.escape(DOC_TITLE, quote=True),
        "__DOC_SUBTITLE_HTML__": html.escape(DOC_SUBTITLE, quote=True),
        "__DRIVE_URL_HTML__": html.escape(DRIVE_URL, quote=True),
        "__DRIVE_URL_JS__": js_json(DRIVE_URL),
        "__FILE_ID_JS__": js_json(FILE_ID),
        "__DOC_TITLE_JS__": js_json(DOC_TITLE),
        "__DOC_SUBTITLE_JS__": js_json(DOC_SUBTITLE),
        "__META_JSON__": js_json(meta),
        "__PAGES_JSON__": js_json([]),
        "__TOKENS_JSON__": js_json([]),
        "__VIEWER_FALLBACK_JS__": js_json(""),
        "__BUILD_TIME_JS__": js_json(generated_at),
    }

    out = template
    for key, value in replacements.items():
        count = out.count(key)
        if count == 0:
            continue  # placeholder ya reemplazado en la plantilla (variante v3)
        out = out.replace(key, value)

    leftovers = sorted(set(re.findall(r"__[A-Z][A-Z0-9_]*__", out)))
    if leftovers:
        fail(f"quedaron placeholders sin reemplazar: {leftovers}")

    OUT.write_text(out, encoding="utf-8")
    print(f"libro-v3-experimental.html generado")
    print(f"  archivo      : {OUT}")
    print(f"  tamaño       : {OUT.stat().st_size:,} bytes")
    print(f"  generado     : {generated_at}")


if __name__ == "__main__":
    main()
