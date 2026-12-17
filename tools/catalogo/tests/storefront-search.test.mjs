import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source = fs.readFileSync(new URL('../../../catalog-search.js', import.meta.url), 'utf8');
const context = vm.createContext({});
vm.runInContext(source, context);
const catalog = context.CatalogSearch;
test('search combines section, accent folding, season and version beyond first page', () => {
  const products = Array.from({length:60}, (_,i) => ({id:i,nome:'Camisa',secao:'Clubes',timeSelecao:'Palmeiras',liga:'brasileirao',temporada:'2025',versao:'Torcedor'}));
  products.push({id:'match',nome:'Flamengo edição especial',codigo:'JIN-678',secao:'Clubes',timeSelecao:'Flamengo',liga:'brasileirao',temporada:'2026',versao:'Feminino'});
  assert.equal(catalog.filter(products,{section:'clubes',search:'flamengo edicao',facets:{temporada:'2026',versao:'Feminino'}})[0].id,'match');
  assert.equal(catalog.filter(products,{search:'jin-678'}).length,1);
  assert.equal(catalog.filter(products,{section:'selecoes',search:'Flamengo'}).length,0);
});
test('uma liga e a classificação retrô podem refinar a seção de clubes', () => {
  const product = { codigo: 'exemplo', nome: 'PSG Retrô', secao: 'Clubes', liga: 'ligue1' };
  assert.equal(catalog.section(product), 'clubes');
  assert.equal(catalog.filter([product], {section: 'clubes', facets: {retro: 'Retrô', liga: 'ligue1'}}).length, 1);
  assert.equal(catalog.filter([product], {section: 'selecoes'}).length, 0);
  assert.equal(catalog.filter([product], {section: 'femininas'}).length, 0);
});

test('facets derive from all eligible indexed items and preserve feminine and retro', () => {
  const options=catalog.facets([{versao:'Feminino',classificacoes:['retro'],temporada:'1998'},{versao:'Jogador',temporada:'2026'}],['versao','temporada','retro']);
  assert.equal(options.versao.includes('Feminino'),true);
  assert.equal(options.retro.includes('Retrô'),true);
  assert.equal(options.temporada.length,2);
});
