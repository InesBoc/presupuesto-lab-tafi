import fs from 'node:fs';
import path from 'node:path';
import XLSX from 'xlsx';

const excelPath = path.resolve('Facturacion Inés.xlsx');
const outDir = path.resolve('src/data');
fs.mkdirSync(outDir, { recursive: true });

const wb = XLSX.readFile(excelPath);

// Hoja NBU -> analisis.json (columnas 0: código, 1: determinación, 4: NBU)
const wsAnalisis = wb.Sheets['NBU'];
const rowsAnalisis = XLSX.utils.sheet_to_json(wsAnalisis, { header: 1 }).slice(1);
const analisis = rowsAnalisis
  .map((r) => ({
    codigo: r[0] != null ? String(r[0]).trim() : '',
    nombre: r[1] != null ? String(r[1]).trim() : '',
    nbu: Number(r[4]),
  }))
  .filter((x) => x.codigo && x.nombre && !Number.isNaN(x.nbu));

// Hoja OBRAS SOCIALES -> obrasSociales.json (columnas 0: nombre, 4: NBU)
const wsOs = wb.Sheets['OBRAS SOCIALES'];
const rowsOs = XLSX.utils.sheet_to_json(wsOs, { header: 1 }).slice(1);
const obrasSociales = rowsOs
  .map((r) => ({
    nombre: r[0] != null ? String(r[0]).trim() : '',
    nbu: Number(r[4]),
  }))
  .filter((x) => x.nombre && !Number.isNaN(x.nbu));

fs.writeFileSync(
  path.join(outDir, 'analisis.json'),
  JSON.stringify(analisis, null, 2),
  'utf8'
);
fs.writeFileSync(
  path.join(outDir, 'obrasSociales.json'),
  JSON.stringify(obrasSociales, null, 2),
  'utf8'
);

console.log(`Listo: ${analisis.length} análisis, ${obrasSociales.length} obras sociales.`);