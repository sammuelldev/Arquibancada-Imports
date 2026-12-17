const textFields = ['codigo', 'nome', 'timeSelecao', 'secao', 'legenda', 'capa', 'statusRevisao'];
const sections = new Set(['clubes', 'selecoes', 'femininas']);

export function sectionKey(value) {
  return String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
}

export function validateCatalog(products) {
  if (!Array.isArray(products)) throw new Error('O catálogo deve ser uma lista.');
  const codes = new Set();
  for (const product of products) {
    if (!product || textFields.some(key => typeof product[key] !== 'string' || !product[key].trim())) {
      throw new Error('Ficha incompleta no catálogo.');
    }
    const code = product.codigo.toLowerCase();
    if (!/^[a-z0-9][a-z0-9_-]*$/.test(product.codigo) || codes.has(code) || !sections.has(sectionKey(product.secao)) ||
        !['piloto', 'revisar', 'validado'].includes(product.statusRevisao)) {
      throw new Error('Código duplicado, seção ou revisão inválida: ' + product.codigo);
    }
    codes.add(code);
    if (!Array.isArray(product.galeria) || [product.capa, ...product.galeria].some(photo =>
      typeof photo !== 'string' || !photo.startsWith('img/catalogo/' + code + '/') ||
      !/^img\/catalogo\/[\w-]+\/[\w-]+\.webp$/.test(photo)) ||
      new Set([product.capa, ...product.galeria]).size !== product.galeria.length + 1) {
      throw new Error('Caminho de imagem inválido: ' + product.codigo);
    }
  }
  return products;
}
