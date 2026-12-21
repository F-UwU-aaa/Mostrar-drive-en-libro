// Las pruebas en vivo reciben IDs de documentos públicos desde el entorno local.
module.exports = function demoId(label) {
  const key = `DRIVE_ID_${label}`;
  const id = (process.env[key] || '').trim();
  if (!/^[A-Za-z0-9_-]{10,}$/.test(id)) {
    throw new Error(`Define ${key} con el ID de un PDF público para esta prueba.`);
  }
  return id;
};
