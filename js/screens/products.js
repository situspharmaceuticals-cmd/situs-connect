import { store } from '../state.js';
import { icon } from '../icons.js';
import { renderProductCardHtml, bindProductCardEvents } from '../components/product-card.js';
import { openFilterModal, getProductsBackInfo } from '../components/modals.js';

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
  let filtered = store.getFilteredProducts();
  if (state.userRole === 'customer') {
    const qtyByProd = {};
    (state.orders || []).forEach((o) => {
      const match =
        o.customerId === state.currentCustomerId ||
        (o.customerPhone && o.customerPhone.replace(/\D/g, '').slice(-10) === (state.user?.phone || '').replace(/\D/g, '').slice(-10));
      if (match) {
        (o.items || []).forEach((it) => {
          qtyByProd[it.productId] = (qtyByProd[it.productId] || 0) + Number(it.qty || 0);
        });
      }
    });
    const savedSet = new Set(state.savedProductIds || []);
    filtered = [...filtered].sort((a, b) => {
      const aScore = (qtyByProd[a.id] || 0) * 1000 + (savedSet.has(a.id) ? 1 : 0);
      const bScore = (qtyByProd[b.id] || 0) * 1000 + (savedSet.has(b.id) ? 1 : 0);
      return bScore - aScore;
    });
  }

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
  const backInfo = getProductsBackInfo(state.userRole);
  const singleSpec = filters.specialities.length === 1 ? filters.specialities[0] : '';
  const barTitle = singleSpec || 'Products';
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
    <div class="subscreen-bar" style="margin-bottom:10px;">
      <button type="button" class="subscreen-back-btn" id="prod-back-btn">
        ${icon('back', 16)} ${esc(backInfo.label)}
      </button>
      <h2 class="subscreen-title" style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(barTitle)}</h2>
      ${!isCustomer ? `
        <select id="prod-rate-select" class="form-control" style="padding:7px 10px;font-size:12.5px;width:auto;flex-shrink:0;">
          <option value="ptr" ${adminPriceMode === 'ptr' ? 'selected' : ''}>PTR</option>
          <option value="ptr_scheme" ${adminPriceMode === 'ptr_scheme' ? 'selected' : ''}>Scheme</option>
          <option value="net_rate" ${adminPriceMode === 'net_rate' ? 'selected' : ''}>Net Rate</option>
        </select>
      ` : ''}
    </div>

    <!-- Quick Tag Tabs -->
    <div class="order-status-tabs no-scrollbar" style="margin-bottom:10px;">
      <button type="button" class="status-tab-pill ${filters.tag === 'all' ? 'active' : ''}" data-tag="all">All Products</button>
      <button type="button" class="status-tab-pill ${filters.tag === 'new' ? 'active' : ''}" data-tag="new">Newly Launched</button>
      <button type="button" class="status-tab-pill ${filters.tag === 'upcoming' ? 'active' : ''}" data-tag="upcoming">Upcoming</button>
      <button type="button" class="status-tab-pill ${filters.tag === 'saved' ? 'active' : ''}" data-tag="saved">Saved (${state.savedProductIds.length})</button>
    </div>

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

  document.getElementById('prod-back-btn')?.addEventListener('click', () => {
    store.navigate(backInfo.targetTab, null);
  });

  document.getElementById('prod-open-filter-btn')?.addEventListener('click', openFilterModal);
  document.getElementById('prod-rate-select')?.addEventListener('change', (e) => {
    store.setState({ adminPriceMode: e.target.value });
  });
  document.getElementById('prod-sort-select')?.addEventListener('change', (e) => {
    store.setFilters({ sortBy: e.target.value });
  });

  container.querySelectorAll('[data-tag]').forEach((btn) => {
    btn.addEventListener('click', () => store.setFilters({ tag: btn.dataset.tag }));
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
