import { store } from '../state.js';
import { icon } from '../icons.js';

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderSpecialityScreen(container) {
  const config = store.getConfig();
  const { products } = store.getState();

  const countFor = (specName) =>
    products.filter((p) => (p.specialities || []).includes(specName)).length;

  container.innerHTML = `
    <div style="margin-bottom:14px;">
      <div class="section-header" style="margin-bottom:4px;">
        <h2 class="section-title">Therapeutic Specialities (${config.specialities.length})</h2>
      </div>
      <p style="margin:0;font-size:12.5px;color:var(--text-muted);">
        Tap any speciality to filter the ${esc(config.brand.appName)} formulation catalog.
      </p>
    </div>

    <div class="speciality-grid">
      ${config.specialities.map((sp) => {
        const count = countFor(sp.name);
        return `
          <button type="button" class="speciality-tile" data-spec="${esc(sp.name)}">
            <span class="speciality-count">${count}</span>
            <div class="speciality-icon-circle" style="background:${esc(sp.bg)};color:${esc(sp.color)};">
              ${icon(sp.icon, 24)}
            </div>
            <span class="speciality-name">${esc(sp.name)}</span>
          </button>
        `;
      }).join('')}
    </div>
  `;

  container.querySelectorAll('[data-spec]').forEach((tile) => {
    tile.addEventListener('click', () => {
      const specName = tile.dataset.spec;
      store.resetFilters();
      store.setFilters({ specialities: [specName] });
      store.navigate('products');
    });
  });
}
