import { store } from '../state.js';
import { icon } from '../icons.js';
import { renderProductCardHtml, bindProductCardEvents } from '../components/product-card.js';
import { openFilterModal } from '../components/modals.js';

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderProductsScreen(container) {
  const state = store.getState();
  const config = store.getConfig();
  const filters = state.productFilters;
  const filtered = store.getFilteredProducts();

  const activeChips = [
    ...filters.divisions.map((v) => ({ type: 'divisions', val: v, label: `Div: ${v}` })),
    ...filters.forms.map((v) => ({ type: 'forms', val: v, label: v })),
    ...filters.specialities.map((v) => ({ type: 'specialities', val: v, label: v })),
    ...filters.manufacturers.map((v) => ({ type: 'manufacturers', val: v, label: `Mfg: ${v}` }))
  ];
  if (filters.search) {
    activeChips.unshift({ type: 'search', val: filters.search, label: `"${filters.search}"` });
  }

  const isCustomer = state.userRole === 'customer';
  const adminPriceMode = state.adminPriceMode || 'ptr';
  const banners = config.heroBanners || [];
  const customerBannerHtml = isCustomer && config.showCustomerBanners === true && banners.length > 0 ? `
    <div class="hero-slider-wrap" style="margin-bottom:16px;">
      <div class="hero-slider-track no-scrollbar">
        ${banners.map((b) => `
          <div class="hero-slide" style="min-height:132px;padding:16px 18px;background:linear-gradient(135deg, ${esc(b.gradientStart || '#0D47A1')} 0%, ${esc(b.gradientEnd || '#1565C0')} 100%);">
            <div class="hero-slide-bg-pattern"></div>
            <div class="hero-slide-content">
              <span class="hero-slide-badge">${esc(b.badge)}</span>
              <h2 class="hero-slide-title" style="font-size:16px;">${esc(b.title)}</h2>
              <p class="hero-slide-sub" style="font-size:12px;">${esc(b.subtitle)}</p>
            </div>
            ${b.imageUrl ? `<div class="hero-slide-visual" style="flex:0 0 84px;height:84px;"><img src="${esc(b.imageUrl)}" alt="${esc(b.title)}" /></div>` : ''}
          </div>
        `).join('')}
      </div>
    </div>
  ` : '';

  container.innerHTML = `
    ${customerBannerHtml}
    <div class="products-toolbar">
      <div>
        <h2 class="section-title" style="margin-bottom:2px;">Product Catalog</h2>
        <span style="font-size:12px;color:var(--text-muted);">${filtered.length} formulation${filtered.length === 1 ? '' : 's'} shown</span>
      </div>

      <div style="display:flex;align-items:center;gap:8px;">
        <select id="prod-sort-select" class="form-control" style="padding:7px 10px;font-size:12.5px;width:auto;">
          <option value="featured" ${filters.sortBy === 'featured' ? 'selected' : ''}>Sort: Featured</option>
          <option value="name-asc" ${filters.sortBy === 'name-asc' ? 'selected' : ''}>Name A–Z</option>
          <option value="price-asc" ${filters.sortBy === 'price-asc' ? 'selected' : ''}>MRP Low–High</option>
          <option value="price-desc" ${filters.sortBy === 'price-desc' ? 'selected' : ''}>MRP High–Low</option>
        </select>
        <button type="button" id="prod-open-filter-btn" class="btn btn-secondary btn-sm">
          ${icon('filter', 14)} Filter
        </button>
      </div>
    </div>

    <!-- Quick Tag Tabs -->
    <div class="order-status-tabs no-scrollbar" style="margin-bottom:10px;">
      <button type="button" class="status-tab-pill ${filters.tag === 'all' ? 'active' : ''}" data-tag="all">All Products</button>
      <button type="button" class="status-tab-pill ${filters.tag === 'new' ? 'active' : ''}" data-tag="new">Newly Launched</button>
      <button type="button" class="status-tab-pill ${filters.tag === 'upcoming' ? 'active' : ''}" data-tag="upcoming">Upcoming</button>
      <button type="button" class="status-tab-pill ${filters.tag === 'saved' ? 'active' : ''}" data-tag="saved">Saved (${state.savedProductIds.length})</button>
    </div>

    ${!isCustomer ? `
      <div class="order-status-tabs no-scrollbar" style="margin-bottom:12px;">
        <button type="button" class="status-tab-pill ${adminPriceMode === 'ptr' ? 'active' : ''}" data-admin-price-mode="ptr">PTR</button>
        <button type="button" class="status-tab-pill ${adminPriceMode === 'ptr_scheme' ? 'active' : ''}" data-admin-price-mode="ptr_scheme">PTR + Scheme</button>
        <button type="button" class="status-tab-pill ${adminPriceMode === 'net_rate' ? 'active' : ''}" data-admin-price-mode="net_rate">Net Rate</button>
      </div>
    ` : ''}

    ${activeChips.length > 0 ? `
      <div class="active-filters-bar no-scrollbar">
        ${activeChips.map((ch) => `
          <button type="button" class="chip selected" data-remove-type="${esc(ch.type)}" data-remove-val="${esc(ch.val)}" style="padding:5px 10px;font-size:11.5px;">
            ${esc(ch.label)} <span style="margin-left:4px;opacity:0.85;">×</span>
          </button>
        `).join('')}
        <button type="button" id="prod-clear-all-filters" class="btn btn-sm btn-outline" style="padding:4px 10px;font-size:11.5px;">Reset</button>
      </div>
    ` : ''}

    ${filtered.length === 0 ? `
      <div class="empty-state">
        ${icon('box', 64)}
        <h3>No matching products found</h3>
        <p>Try clearing some product forms, specialities, or search keywords.</p>
        <button type="button" class="btn btn-primary" id="prod-empty-reset">Reset Filters</button>
      </div>
    ` : `
      <div class="products-grid" id="catalog-products-grid">
        ${filtered.map((p) => renderProductCardHtml(p, { state, config })).join('')}
      </div>
    `}
  `;

  bindProductCardEvents(container);

  document.getElementById('prod-open-filter-btn')?.addEventListener('click', openFilterModal);
  document.getElementById('prod-sort-select')?.addEventListener('change', (e) => {
    store.setFilters({ sortBy: e.target.value });
  });

  container.querySelectorAll('[data-tag]').forEach((btn) => {
    btn.addEventListener('click', () => store.setFilters({ tag: btn.dataset.tag }));
  });

  container.querySelectorAll('[data-admin-price-mode]').forEach((btn) => {
    btn.addEventListener('click', () => store.setState({ adminPriceMode: btn.dataset.adminPriceMode }));
  });

  container.querySelectorAll('[data-remove-type]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const { removeType, removeVal } = btn.dataset;
      if (removeType === 'search') {
        store.setFilters({ search: '' });
      } else {
        const nextList = (filters[removeType] || []).filter((v) => v !== removeVal);
        store.setFilters({ [removeType]: nextList });
      }
    });
  });

  document.getElementById('prod-clear-all-filters')?.addEventListener('click', () => store.resetFilters());
  document.getElementById('prod-empty-reset')?.addEventListener('click', () => store.resetFilters());
}
