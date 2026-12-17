import { validateCatalog } from './catalogo-local.mjs';

function status(state, message = '') {
  document.dispatchEvent(new CustomEvent('catalog:status', { detail: { state, message } }));
}

async function loadCatalog() {
  status('loading');
  try {
    const response = await fetch('./catalogo.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error('Catálogo indisponível');
    const products = validateCatalog(await response.json());
    document.dispatchEvent(new CustomEvent('catalog:products', { detail: products }));
    status('ready');
  } catch {
    status('error', 'Não foi possível carregar as camisas. Tente novamente.');
  }
}

document.getElementById('catalogRetry').addEventListener('click', loadCatalog);
loadCatalog();
