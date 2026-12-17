import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
function storefront() {
  const elements=new Map(), handlers=new Map();
  const element=id => {
    if(!elements.has(id)) {
      const classes=new Set();
      elements.set(id,{innerHTML:'',textContent:'',value:'',hidden:false,style:{},dataset:{},showModal(){this.open=true;},close(){this.open=false;},setAttribute(){},removeAttribute(){},addEventListener(){},scrollIntoView(){},focus(){},querySelectorAll:()=>[],classList:{add:v=>classes.add(v),remove:v=>classes.delete(v),contains:v=>classes.has(v),toggle:(v,on)=>on?classes.add(v):classes.delete(v)}});
    }
    return elements.get(id);
  };
  const document={getElementById:element,querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(name,fn)=>handlers.set(name,fn),body:element('body')};
  const context=vm.createContext({document,window:{},console,setTimeout:()=>0,Intl});
  for(const file of ['catalogo-config.js','catalog-search.js','script.js']) vm.runInContext(fs.readFileSync(new URL('../../../'+file,import.meta.url),'utf8'),context);
  return {context,element,handlers,run:code=>vm.runInContext(code,context)};
}
test('a seção feminina fica vazia até a carga; limpar preserva a aba',()=>{
  const {run,context,element,handlers}=storefront();
  assert.equal(run('catalogProducts.length'),0);
  handlers.get('catalog:status')({detail:{state:'error',message:'Falha de leitura'}});
  assert.equal(element('grid').innerHTML,'');
  run("currentFilter='femininas';currentSearch='inexistente';facetFilters={temporada:'1990'};currentPage=9");
  handlers.get('catalog:status')({detail:{state:'ready'}});
  context.clearCatalogFilters();
  assert.equal(run('currentFilter'),'femininas');
  assert.equal(run('currentPage'),1);
  assert.match(element('grid').innerHTML,/Nenhum produto encontrado/);
});
test('capa, galeria e consulta usam a ficha local sem preço, tamanhos ou estoque', () => {
  const { context, element, handlers } = storefront();
  const product = {
    codigo: 'teste-1', nome: 'Camisa de teste', timeSelecao: 'Brasil', secao: 'Seleções',
    legenda: 'Camisa amarela.', capa: 'img/catalogo/teste/capa.webp',
    galeria: ['img/catalogo/teste/02.webp'], statusRevisao: 'piloto',
  };
  handlers.get('catalog:products')({ detail: [product] });
  handlers.get('catalog:status')({ detail: { state: 'ready' } });
  context.filterProducts('TESTE-1');
  const grid = element('grid').innerHTML;
  assert.ok(grid.includes(product.capa));
  assert.match(grid, /Consultar no WhatsApp/);
  assert.doesNotMatch(grid, /R\$|carrinho|encomenda|tamanhos/i);
  const link = new URL(context.whatsappLink(product));
  assert.equal(link.origin + link.pathname, 'https://wa.me/5581998628808');
  assert.ok(link.searchParams.get('text').includes(product.nome));
  assert.ok(link.searchParams.get('text').includes(product.codigo));
  context.openModal(product.codigo);
  assert.equal(element('productPage').open, true);
  assert.ok(element('productPage').innerHTML.includes(product.legenda));
  context.setGalleryImg(1);
  assert.equal(element('ppMainImg').src, product.galeria[0]);
  context.closePage();
  assert.equal(element('productPage').open, false);
});
