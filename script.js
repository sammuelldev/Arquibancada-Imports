const WPP = '5581998628808';
const PER_PAGE = 12;
let currentFilter = 'todos';
let currentSearch = '';
let currentTeam = '';
let currentProduct = null;
let currentPage = 1;
let facetFilters = {};
const facetLabels = { liga: 'Liga', timeSelecao: 'Time ou seleção', temporada: 'Temporada', versao: 'Versão', retro: 'Retrô' };
let catalogState = 'loading';

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
}

const ligaLabels = Object.fromEntries(CATEGORIAS_CATALOGO.map(item => [item.id, item.label]));

function prepareProduct(product) {
  const key = normalizarNome(product.liga);
  const league = [...LIGAS_COM_ABA].find(id => [normalizarNome(id), normalizarNome(ligaLabels[id])].includes(key));
  const liga = league || product.liga;
  const result = { ...product, liga, ligaLabel: ligaLabels[liga] || liga,
    ligaGrupo: league || (liga ? 'outros' : '') };
  result._searchText = CatalogSearch.searchText(result);
  return result;
}

function whatsappLink(product) {
  const message = 'Olá! Gostaria de consultar ' + product.nome + ' (código ' + product.codigo + ').';
  return 'https://wa.me/' + WPP + '?text=' + encodeURIComponent(message);
}

let catalogProducts = [];

document.addEventListener('catalog:status', event => {
  const status = document.getElementById('catalogLoadStatus');
  if (!status) return;
  const { state, message } = event.detail;
  catalogState = state;
  document.getElementById('countLabel').hidden = state !== 'ready';
  document.getElementById('catalogRetry').hidden = state !== 'error';
  renderGrid();
  status.hidden = !message && state !== 'loading';
  status.textContent = message || (state === 'loading' ? 'Carregando catálogo…' : '');
  status.setAttribute('role', state === 'error' ? 'alert' : 'status');
});

document.addEventListener('catalog:products', event => {
  catalogProducts = CatalogSearch.order(event.detail.map(prepareProduct));
  renderFacets();
  currentPage = 1;
  renderFeaturedTeams();
  renderGrid();
});

/* ══════════════════════
   HERO DINÂMICO
══════════════════════ */
const heroBgMap = {
  premier:     { img: 'hero-premier.jpg',     position: 'center 30%' },
  ligue1:      { img: 'hero-ligue1.jpg',      position: 'center 30%' },
  bundesliga:  { img: 'hero-bundesliga.jpg',  position: 'center 30%' },
  brasileirao: { img: 'hero-brasileirao.jpg', position: 'center 30%' },
  seriea:      { img: 'hero-seriea.jpg',      position: 'center 30%' },
  selecoes:    { img: 'hero-selecoes.jpg',    position: 'center 30%' },
  laliga:      { img: 'hero-laliga.jpg',      position: 'center 30%' },
};
const heroBgDefault = { img: 'hero-bg.jpg', position: 'center' };

function updateHeroBg(liga) {
  const config = heroBgMap[liga] || heroBgDefault;
  const bg = document.querySelector('.hero-bg');
  if (!bg) return;
  bg.style.opacity = '0';
  setTimeout(() => {
    bg.style.backgroundImage    = `url('${config.img}')`;
    bg.style.backgroundPosition = config.position;
    bg.style.opacity = '1';
  }, 300);
}

/* ══════════════════════
   VISIBILIDADE
══════════════════════ */
function updateSectionsVisibility(liga) {
  const showIntro = liga === 'todos' && !currentTeam && !currentSearch;
  const featured = document.getElementById('featuredTeamsSection');
  const about = document.querySelector('.quem-somos');
  const tagline = document.querySelector('.tagline-reveal');
  const notice = document.querySelector('.wpp-notice');
  if (featured) featured.hidden = !showIntro || !document.getElementById('featuredTeams').childElementCount;
  if (about) about.hidden = liga !== 'todos' || Boolean(currentTeam);
  if (tagline) tagline.hidden = liga !== 'todos' || Boolean(currentTeam);
  if (notice) notice.hidden = liga !== 'todos' || Boolean(currentTeam);
}

/* ══════════════════════
   TÍTULO DINÂMICO
══════════════════════ */
function updateCatalogTitle(liga) {
  const titleEl   = document.getElementById('catalogTitle');
  const eyebrowEl = document.getElementById('catalogEyebrow');
  if (currentTeam) {
    titleEl.textContent = currentTeam.toLocaleUpperCase('pt-BR');
    eyebrowEl.textContent = 'Clube em destaque';
  } else if (liga === 'todos') {
    titleEl.textContent   = 'TODOS OS PRODUTOS';
    eyebrowEl.textContent = 'Catálogo';
  } else {
    titleEl.textContent   = ligaLabels[liga] || liga.toUpperCase();
    eyebrowEl.textContent = 'Produtos';
  }
}

/* ══════════════════════
   FILTER
══════════════════════ */
function getFiltered() {
  const matches = CatalogSearch.filter(catalogProducts, { section: currentFilter, search: currentSearch, team: currentTeam, facets: facetFilters });
  return matches;
}

function renderFacets() {
  const products = CatalogSearch.filter(catalogProducts, { section: currentFilter });
  const options = CatalogSearch.facets(products, Object.keys(facetLabels));
  options.liga = [...new Set([...LIGAS_COM_ABA, ...options.liga, 'outros'])];
  options.retro = ['Retrô'];
  document.getElementById('catalogFacets').innerHTML = Object.entries(facetLabels)
    .filter(([field]) => options[field].length)
    .map(([field, label]) => `<label class="catalog-field">${label}
      <select data-facet="${field}"><option value="">Todas as opções</option>
      ${options[field].map(value => `<option value="${escapeHtml(value)}" ${facetFilters[field] === value ? 'selected' : ''}>${escapeHtml(field === 'liga' ? ligaLabels[value] || value : value)}</option>`).join('')}
      </select></label>`).join('');
}

function toggleFilters(open) {
  const panel = document.getElementById('filterPanel');
  panel.classList.toggle('is-open', open);
  document.body.classList.toggle('catalog-filters-open', open);
  document.getElementById('filterOverlay').hidden = !open;
  document.getElementById('filterToggle').setAttribute('aria-expanded', String(open));
  document.getElementById(open ? 'catalogSearch' : 'filterToggle').focus();
}

function clearCatalogFilters() {
  facetFilters = {};
  currentSearch = '';
  currentTeam = '';
  currentPage = 1;
  document.getElementById('searchInput').value = '';
  document.getElementById('catalogSearch').value = '';
  renderFacets();
  syncFilterButtons();
  updateCatalogTitle(currentFilter);
  updateSectionsVisibility(currentFilter);
  renderGrid();
}

function syncFilterButtons() {
  document.querySelectorAll('[data-filter]').forEach(button => {
    const active = button.dataset.filter === currentFilter;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  document.querySelectorAll('[data-league]').forEach(button => {
    const active = button.dataset.league === facetFilters.liga;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  document.querySelectorAll('[data-team]').forEach(button => {
    const active = normalizarNome(button.dataset.team) === normalizarNome(currentTeam);
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

function setFilter(liga) {
  currentFilter = liga;
  facetFilters = {};
  renderFacets();
  currentTeam = '';
  currentPage   = 1;
  syncFilterButtons();
  updateHeroBg(liga);
  updateSectionsVisibility(liga);
  updateCatalogTitle(liga);
  document.getElementById('catalogo').scrollIntoView({ behavior: 'smooth' });
  renderGrid();
}

function setTeamFilter(team) {
  currentFilter = 'todos';
  facetFilters = {};
  renderFacets();
  currentTeam = team;
  currentPage = 1;
  syncFilterButtons();
  updateHeroBg('todos');
  updateSectionsVisibility('todos');
  updateCatalogTitle('todos');
  renderGrid();
}

function filterProducts(value) {
  currentSearch = value ?? document.getElementById('searchInput').value;
  document.getElementById('searchInput').value = currentSearch;
  document.getElementById('catalogSearch').value = currentSearch;
  currentPage   = 1;
  updateSectionsVisibility(currentFilter);
  renderGrid();
}

function scrollToCatalog() {
  setTimeout(() => document.getElementById('catalogo').scrollIntoView({ behavior: 'smooth' }), 100);
}

/* ══════════════════════
   TIPO LABEL
══════════════════════ */
function renderFeaturedTeams() {
  const container = document.getElementById('featuredTeams');
  if (!container) return;

  const featuredProducts = catalogProducts.filter(product =>
    CatalogSearch.section(product) === 'clubes' && TIME_DESTAQUE_NORMALIZADO.has(normalizarNome(product.timeSelecao))
  );
  const teams = [...new Map(featuredProducts.map(product => [normalizarNome(product.timeSelecao), product.timeSelecao])).values()];

  container.innerHTML = teams.map(team => `
    <button class="team-chip" type="button" data-team="${escapeHtml(team)}" aria-pressed="false">
      ${escapeHtml(team)}
    </button>`).join('');

  updateSectionsVisibility(currentFilter);
  container.querySelectorAll('[data-team]').forEach(button => {
    button.addEventListener('click', () => setTeamFilter(button.dataset.team));
  });
}

/* ══════════════════════
   RENDER GRID
══════════════════════ */
function renderGrid() {
  const grid = document.getElementById('grid');
  const all = getFiltered();
  const totalPages = Math.max(1, Math.ceil(all.length / PER_PAGE));
  if (currentPage > totalPages) currentPage = 1;

  const start = (currentPage - 1) * PER_PAGE;
  const list = all.slice(start, start + PER_PAGE);
  document.getElementById('countLabel').textContent = `${all.length} produto${all.length !== 1 ? 's' : ''}`;

  if (!all.length && catalogState !== 'ready') {
    grid.innerHTML = '';
    renderPagination(0);
    return;
  }
  if (all.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <div aria-hidden="true">⌕</div>
        <h3>Nenhum produto encontrado</h3>
        <p>Nenhum produto atende a esta combinação. Ajuste os filtros ou limpe a busca nesta seção.</p><button type="button" class="catalog-clear" onclick="clearCatalogFilters()">Limpar filtros</button>
        <a href="https://wa.me/${WPP}" target="_blank" rel="noopener noreferrer">Falar com a loja</a>
      </div>`;
    renderPagination(0);
    return;
  }

  grid.innerHTML = list.map(p => `
    <article class="card">
      <button class="card-detail" type="button" data-product-id="${escapeHtml(p.codigo)}" aria-label="Ver fotos de ${escapeHtml(p.nome)}">
        <span class="card-img">
          <span class="liga-tag">${escapeHtml(p.ligaLabel || ligaLabels[CatalogSearch.section(p)])}</span>
          <img src="${escapeHtml(p.capa)}" alt="${escapeHtml(p.nome)}" loading="lazy" decoding="async">
        </span>
        <span class="card-body">
          <span class="card-team">${escapeHtml(p.timeSelecao)}</span>
          <span class="card-name">${escapeHtml(p.nome)}</span>
          <span class="card-code">${escapeHtml(p.codigo)}</span>
        </span>
      </button>
      <div class="card-actions"><a class="btn-wpp" href="${escapeHtml(whatsappLink(p))}" target="_blank" rel="noopener noreferrer">Consultar no WhatsApp</a></div>
    </article>`).join('');
  renderPagination(totalPages);
}

function initTaglineReveal() {
  const tagline = document.getElementById('taglineCopy');
  if (!tagline) return;

  const copy = tagline.textContent.trim();
  tagline.setAttribute('aria-label', copy);
  tagline.innerHTML = copy.split(/\s+/).map(word =>
    `<span class="tagline-word" aria-hidden="true">${escapeHtml(word)}</span>`
  ).join(' ');

  const words = tagline.querySelectorAll('.tagline-word');
  if (!('IntersectionObserver' in window)) {
    words.forEach(word => word.classList.add('is-active'));
    return;
  }

  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-active');
        observer.unobserve(entry.target);
      }
    });
  }, { rootMargin: '-35% 0px -35% 0px', threshold: 0 });

  words.forEach(word => observer.observe(word));
}

/* ══════════════════════
   PAGINAÇÃO
══════════════════════ */
function renderPagination(totalPages) {
  const el = document.getElementById('pagination');
  if (totalPages <= 1) { el.innerHTML = ''; return; }
  const pages = [...new Set([1, currentPage - 1, currentPage, currentPage + 1, totalPages])].filter(page => page >= 1 && page <= totalPages).sort((a,b) => a-b);
  let html = `<button class="page-btn arrow" aria-label="Página anterior" onclick="goPage(${currentPage - 1})" ${currentPage === 1 ? 'disabled' : ''}>&#8592;</button>`;
  pages.forEach((page,index) => {
    if (index > 0 && page - pages[index-1] > 1) html += '<span aria-hidden="true">…</span>';
    html += `<button class="page-btn ${page === currentPage ? 'active' : ''}" aria-label="Página ${page}" ${page === currentPage ? 'aria-current="page"' : ''} onclick="goPage(${page})">${page}</button>`;
  });
  html += `<button class="page-btn arrow" aria-label="Próxima página" onclick="goPage(${currentPage + 1})" ${currentPage === totalPages ? 'disabled' : ''}>&#8594;</button>`;
  el.innerHTML = html;
}

function goPage(page) {
  currentPage = page;
  renderGrid();
  document.getElementById('catalogo').scrollIntoView({ behavior: 'smooth' });
}

/* ══════════════════════
   PÁGINA DO PRODUTO
══════════════════════ */
function openModal(code) {
  const p = catalogProducts.find(product => product.codigo === code);
  if (!p) return;
  currentProduct = p;
  const photos = galleryPhotos(p);
  const page = document.getElementById('productPage');
  page.innerHTML = `
    <div class="pp-inner">
      <button class="pp-close" type="button" onclick="closePage()" aria-label="Fechar detalhes" autofocus>✕</button>
      <div class="pp-gallery">
        <button class="pp-gallery-main" type="button" onclick="zoomImg(document.getElementById('ppMainImg'))" aria-label="Ampliar imagem">
          <img id="ppMainImg" src="${escapeHtml(photos[0])}" alt="${escapeHtml(p.nome)}">
          <span class="pp-zoom-hint">Ampliar imagem</span>
        </button>
        ${photos.length > 1 ? `<div class="pp-thumbs">${photos.map((src, i) => `
          <button class="pp-thumb ${i === 0 ? 'active' : ''}" type="button" onclick="setGalleryImg(${i})" aria-label="Ver imagem ${i + 1}" aria-pressed="${i === 0}">
            <img src="${escapeHtml(src)}" alt="" loading="lazy">
          </button>`).join('')}</div>` : ''}
      </div>
      <div class="pp-info">
        <div class="pp-liga">${escapeHtml(ligaLabels[CatalogSearch.section(p)])}</div>
        <h2 class="pp-title">${escapeHtml(p.nome)}</h2>
        <p class="pp-tipo">${escapeHtml([p.timeSelecao, p.ligaLabel, p.temporada, p.versao].filter(Boolean).join(' · '))}</p>
        <p class="pp-descr">${escapeHtml(p.legenda)}</p>
        <p class="pp-caption">Código ${escapeHtml(p.codigo)}</p>
        <div class="pp-actions">
          <a class="pp-wpp-btn" href="${escapeHtml(whatsappLink(p))}" target="_blank" rel="noopener noreferrer">Consultar no WhatsApp</a>
        </div>
        <button type="button" class="pp-back-btn" onclick="closePage()">← Voltar ao catálogo</button>
      </div>
    </div>
    <button class="pp-zoom-overlay" id="ppZoom" type="button" aria-label="Fechar ampliação" onclick="closeZoom()">
      <img id="ppZoomImg" alt="">
    </button>`;
  page.classList.add('open');
  page.showModal();
  page.scrollTop = 0;
  document.body.style.overflow = 'hidden';
}

function galleryPhotos(product) {
  return [...new Set([product.capa, ...product.galeria])];
}

function setGalleryImg(index) {
  const photo = galleryPhotos(currentProduct)[index];
  if (!photo) return;
  const main = document.getElementById('ppMainImg');
  main.src = photo;
  main.alt = currentProduct.nome + ', imagem ' + (index + 1);
  document.querySelectorAll('.pp-thumb').forEach((button, i) => {
    button.classList.toggle('active', i === index);
    button.setAttribute('aria-pressed', String(i === index));
  });
}

function zoomImg(img) {
  const zoom = document.getElementById('ppZoom');
  document.getElementById('ppZoomImg').src = img.src;
  zoom.classList.add('open');
  zoom.focus();
}
function closeZoom() {
  document.getElementById('ppZoom')?.classList.remove('open');
  document.querySelector('.pp-gallery-main')?.focus();
}

function closePage() {
  const page = document.getElementById('productPage');
  page.close();
  page.classList.remove('open');
  document.body.style.overflow = '';
}

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && document.body.classList.contains('catalog-filters-open')) toggleFilters(false);
});

function initializeStorefront() {
  document.getElementById('productPage').addEventListener('cancel', event => {
    event.preventDefault();
    if (document.getElementById('ppZoom')?.classList.contains('open')) closeZoom();
    else closePage();
  });
  document.getElementById('grid').addEventListener('click', event => {
    const button = event.target.closest('[data-product-id]');
    if (button) openModal(button.dataset.productId);
  });
  window.matchMedia?.('(max-width: 900px)').addEventListener('change', event => {
    if (!event.matches && document.body.classList.contains('catalog-filters-open')) toggleFilters(false);
  });
  document.getElementById('filterPanel').addEventListener('keydown', event => {
    if (event.key !== 'Tab' || !document.body.classList.contains('catalog-filters-open')) return;
    const controls = [...event.currentTarget.querySelectorAll('button, input, select')];
    const edge = event.shiftKey ? controls[0] : controls.at(-1);
    if (document.activeElement === edge) {
      event.preventDefault();
      (event.shiftKey ? controls.at(-1) : controls[0]).focus();
    }
  });
  document.getElementById('filterToggle').addEventListener('click', () => toggleFilters(true));
  for (const id of ['filterClose', 'filterOverlay']) document.getElementById(id).addEventListener('click', () => toggleFilters(false));
  document.getElementById('catalogFacets').addEventListener('change', event => {
    if (!event.target.dataset.facet) return;
    facetFilters[event.target.dataset.facet] = event.target.value;
    syncFilterButtons();
    currentPage = 1;
    renderGrid();
  });
  document.querySelectorAll('[data-league]').forEach(button => {
    button.addEventListener('click', () => {
      facetFilters = { liga: button.dataset.league };
      currentTeam = '';
      currentPage = 1;
      renderFacets();
      syncFilterButtons();
      updateCatalogTitle(currentFilter);
      updateHeroBg(button.dataset.league);
      renderGrid();
      document.getElementById('catalogo').scrollIntoView({ behavior: 'smooth' });
    });
  });
  document.querySelectorAll('[data-filter]').forEach(button => {
    button.addEventListener('click', () => setFilter(button.dataset.filter));
  });
  document.getElementById('mobileMenuToggle')?.addEventListener('click', event => {
    const menu = document.getElementById('leagueShortcuts');
    const isOpen = menu.classList.toggle('is-open');
    event.currentTarget.setAttribute('aria-expanded', String(isOpen));
    event.currentTarget.setAttribute('aria-label', isOpen ? 'Fechar ligas' : 'Abrir ligas');
  });
  document.getElementById('leagueShortcuts')?.querySelectorAll('[data-league]').forEach(button => {
    button.addEventListener('click', () => {
      document.getElementById('leagueShortcuts').classList.remove('is-open');
      document.getElementById('mobileMenuToggle')?.setAttribute('aria-expanded', 'false');
    });
  });

  syncFilterButtons();
  updateSectionsVisibility(currentFilter);
  updateCatalogTitle(currentFilter);
  renderFeaturedTeams();
  initTaglineReveal();
  renderGrid();
  document.getElementById('copyrightYear').textContent = String(new Date().getFullYear());
}

initializeStorefront();
