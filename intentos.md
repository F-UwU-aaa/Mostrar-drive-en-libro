# Notas de desarrollo

## Dos maneras de mostrar un documento

El visor oficial de Drive se carga en un `iframe`. El navegador aísla su contenido, por lo que el libro no puede tomar las imágenes directamente de ese visor. La V3 solicita las páginas por separado y conserva en memoria los documentos que terminaron de cargar durante la sesión.

La portada rápida solo indica que se pudo obtener una miniatura. La V3 cuenta las páginas cargadas y distingue una vista parcial de un libro completo. Las direcciones que entrega el visor pueden caducar, por lo que no se incluyen direcciones temporales en los archivos distribuidos.

Para leer sin red, `scripts/build.py` convierte las ilustraciones de `ejemplo/` en imágenes incrustadas. En **Diagnóstico y verificación → Verificar hashes incrustados** se puede comprobar la integridad de cada página.

## Pruebas locales

`npm test` usa Chrome y respuestas simuladas. Si el navegador está en otra ruta, define `CHROME_PATH` con la ubicación del ejecutable.

Para explorar la V3 en un servidor local:

```bash
python3 -m http.server 8000 --bind 127.0.0.1
```

Abre `http://127.0.0.1:8000/libro-v3.html`. Los scripts de diagnóstico de las ediciones anteriores usan el puerto `8001`.

## Diagnósticos opcionales en vivo

Los scripts que prueban enlaces reales leen los identificadores desde variables de entorno. Usa únicamente PDF públicos. El identificador es la parte entre `/d/` y `/view` del enlace del archivo.

- `scripts/v3-smoke.js`: define `DRIVE_ID_A` y `DRIVE_ID_B` para probar dos libros.
- `scripts/v3-verificacion.js`: espera un documento de 18 páginas en `DRIVE_ID_A`, uno de dos en `DRIVE_ID_B` y un tercer documento en `DRIVE_ID_C`.
- `scripts/v3-cache-cuatro.js`: añade `DRIVE_ID_D` para probar la reutilización de un libro después de consultar otros tres.

Las capturas y los registros de los diagnósticos se guardan en `evidencia/`, excluida del repositorio.
