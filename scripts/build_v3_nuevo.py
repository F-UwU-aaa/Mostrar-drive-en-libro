#!/usr/bin/env python3
"""Empaqueta HTML, CSS y JS en un único archivo; no se usa en ejecución."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent.parent
old = (ROOT / 'libro-v3.template.html').read_text(encoding='utf-8')
match = re.search(r'<style>(.*?)</style>', old, re.S)
if not match:
    raise SystemExit('No se encontraron los estilos de referencia')
html = (ROOT / 'scripts/v3-page.html').read_text(encoding='utf-8')
js = (ROOT / 'scripts/v3-app.js').read_text(encoding='utf-8')
html = html.replace('__ESTILOS_EXISTENTES__', match.group(1))
html = html.replace('__CODIGO_APLICACION__', js)
if '__ESTILOS_EXISTENTES__' in html or '__CODIGO_APLICACION__' in html:
    raise SystemExit('No se pudo completar el empaquetado')
(ROOT / 'libro-v3.html').write_text(html, encoding='utf-8')
print(f"libro-v3.html: {len(html.encode('utf-8'))} bytes")
