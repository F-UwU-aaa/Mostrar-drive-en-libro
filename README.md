<p align="center">
  <img src=".github/libro.svg" alt="Libro abierto con un marcapáginas dorado" width="88" height="88">
</p>

<h1 align="center">De Google Drive a libro</h1>

<p align="center">Pega el enlace de un PDF público y pasa sus páginas como las de un libro.</p>

<p align="center">
  <a href="https://github.com/F-UwU-aaa/Mostrar-drive-en-libro/raw/refs/heads/main/libro-v3.html"><strong>Descargar visor V3</strong></a>
  &nbsp; · &nbsp;
  <a href="https://github.com/F-UwU-aaa/Mostrar-drive-en-libro/raw/refs/heads/main/libro-final.html"><strong>Descargar ejemplo sin conexión</strong></a>
</p>

## Leer un PDF de Drive

1. Abre [libro-v3.html](./libro-v3.html) en tu navegador después de descargarlo. No hace falta instalar nada.
2. En **Enlace de Drive**, pega el enlace de un PDF público y pulsa **Cargar**.
3. Pulsa **Ir al libro**. Usa las flechas del teclado, arrastra la página o mueve la barra para saltar a otra parte del documento.

En computadora verás dos páginas juntas y en móvil, una. Puedes cambiar entre tema claro y oscuro.

La V3 consulta servicios intermediarios públicos para cargar las páginas. Úsala con documentos que puedas compartir públicamente. Si no responde un servicio, puedes abrir el visor oficial con **Abrir en Drive**.

## Probar el libro sin conexión

![Portada y primeras páginas de Atlas del cielo, una guía ilustrada de observación nocturna](./ejemplo/vista.jpg)

[**Atlas del cielo**](./libro-final.html) contiene siete páginas ilustradas. Descarga el HTML y ábrelo aunque no tengas internet. El ejemplo incluye todas las imágenes en el propio archivo.

## Versiones

| Archivo | Uso |
| --- | --- |
| [libro-v3.html](./libro-v3.html) | Visor principal para enlaces de Drive. |
| [libro-final.html](./libro-final.html) | Libro sin conexión con opción de abrir la vista previa de Drive. |
| [libro.html](./libro.html) | Edición autónoma del ejemplo. |
| [visor-libro-v2.html](./visor-libro-v2.html) | Visor anterior con selector de PDF local. Sus bibliotecas se cargan desde internet. |

## Generar los archivos

Desde la raíz del proyecto, con Python 3:

```bash
python3 scripts/build_v3_nuevo.py
python3 scripts/build.py
```

El primer comando combina los estilos de `libro-v3.template.html`, la interfaz de `scripts/v3-page.html` y el código de `scripts/v3-app.js`. El segundo empaqueta las imágenes de `ejemplo/` con las plantillas de las dos ediciones sin conexión.

## Pruebas

Con Node.js 20 o posterior y Google Chrome instalado:

```bash
npm ci
npm test
```

Las pruebas comprueban la navegación y la integridad de las siete páginas en móvil y escritorio. También simulan un documento de 83 páginas para comprobar la carga y el salto a la última página de la V3. No requieren enlaces ni una cuenta de Drive.

En [notas de desarrollo](./intentos.md) se describen las pruebas opcionales con documentos públicos.
