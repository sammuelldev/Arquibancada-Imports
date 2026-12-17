/* Pure rules: filter the complete compact index before paginating. */
(function(root) {
  const normalize = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').trim();
  const values = value => (Array.isArray(value) ? value : [value]).filter(value => value != null && value !== '');
  function retro(p) {
    return p.retro === true || values(p.classificacoes).some(v => normalize(v) === 'retro') ||
      /\bretro\b/.test(normalize([p.nome, p.versao].join(' ')));
  }
  function section(p) { return normalize(p.secao); }
  function facetValues(product, field) {
    if (field === 'retro') return retro(product) ? ['Retrô'] : [];
    if (field === 'liga' && product.ligaGrupo === 'outros') return ['outros', ...values(product.liga).filter(v => v !== 'outros')];
    return values(product[field]);
  }
  function searchText(p) {
    return normalize([p.nome, p.timeSelecao, p.codigo, p.secao, p.ligaLabel, p.temporada, p.versao, p.legenda, retro(p) ? 'Retrô' : ''].join(' '));
  }
  function filter(products, state = {}) {
    const words = normalize(state.search).split(/\s+/).filter(Boolean);
    return products.filter(p => {
      if (state.section && state.section !== 'todos' && section(p) !== state.section) return false;
      if (state.team && normalize(p.timeSelecao) !== normalize(state.team)) return false;
      if (!words.every(word => (p._searchText || searchText(p)).includes(word))) return false;
      return Object.entries(state.facets || {}).every(([field, selected]) =>
        !selected || facetValues(p, field).some(value => normalize(value) === normalize(selected)));
    });
  }
  function facets(products, fields) { return Object.fromEntries(fields.map(field => [field,[...new Set(products.flatMap(p => facetValues(p,field)))].sort((a,b) => String(a).localeCompare(String(b),'pt-BR',{numeric:true}))])); }
  const byName = new Intl.Collator('pt-BR', { numeric: true });
  function order(products) {
    return products.slice().sort((a, b) => byName.compare(a.nome, b.nome) ||
      a.codigo.localeCompare(b.codigo));
  }
  root.CatalogSearch = { order, normalize, retro, section, filter, facets, searchText };
})(globalThis);
