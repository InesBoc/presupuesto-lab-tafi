import { doc, writeBatch } from 'firebase/firestore';
import { db } from '../config/firebase';
import analisisData from '../data/analisis.json';
import obrasSocialesData from '../data/obrasSociales.json';

async function commitEnLotes(coleccion, items, getId, mapDoc) {
  const LOTE_MAX = 450;
  for (let i = 0; i < items.length; i += LOTE_MAX) {
    const batch = writeBatch(db);
    const slice = items.slice(i, i + LOTE_MAX);
    slice.forEach((item) => {
      const id = String(getId(item)).replace(/[/.]/g, '-').trim();
      if (!id) return;
      batch.set(doc(db, coleccion, id), mapDoc(item));
    });
    await batch.commit();
  }
}

export async function cargarDatosIniciales() {
  await commitEnLotes(
    'analisis',
    analisisData,
    (a) => a.codigo,
    (a) => ({
      codigo: String(a.codigo).trim(),
      nombre: String(a.nombre).trim(),
      nbu: Number(a.nbu) || 0,
    })
  );

  await commitEnLotes(
    'obrasSociales',
    obrasSocialesData,
    (o) => o.nombre,
    (o) => ({
      nombre: String(o.nombre).trim(),
      nbu: Number(o.nbu) || 0,
    })
  );

  return {
    analisisCount: analisisData.length,
    obrasCount: obrasSocialesData.length,
  };
}