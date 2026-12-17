import { access, readFile } from 'node:fs/promises';
import path from 'node:path';
import { validateCatalog } from '../../../catalogo-local.mjs';

export async function loadCurrentProducts(root = process.cwd()) {
  const source = await readFile(path.join(root, 'catalogo.json'), 'utf8');
  return validateCatalog(JSON.parse(source));
}

export async function auditCurrentCatalog(root) {
  const products = await loadCurrentProducts(root);
  const categoryCounts = {};
  const rows = [];
  for (const product of products) {
    const photos = new Set([product.capa, ...product.galeria]);
    const missingImages = [];
    for (const file of photos) {
      try { await access(path.join(root, file)); } catch { missingImages.push(file); }
    }
    categoryCounts[product.secao] = (categoryCounts[product.secao] || 0) + 1;
    rows.push({ codigo: product.codigo, secao: product.secao, photos: photos.size, missingImages });
  }
  return { productCount: rows.length, categoryCounts,
    missingImageCount: rows.reduce((sum, row) => sum + row.missingImages.length, 0), rows };
}
