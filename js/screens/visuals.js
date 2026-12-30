import { store } from '../state.js';
import { icon } from '../icons.js';
import { getProductPackagingSrc } from '../packaging-art.js';
import { openQuantityModal } from '../components/modals.js';

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

let visualSearch = '';
let selectedVisualSpeciality = '';

export function renderVisualsScreen(container, subScreen = null) {
  const state = store.getState();
  const config = store.getConfig();
  const brand = config.brand.appName;
  const allProducts = state.products;

  const specialities = (config.specialities || []).map((s) => s.name);

  const q = visualSearch.trim().toLowerCase();
  const filtered = allProducts.filter((p) => {
    const matchesSpec = !selectedVisualSpeciality || (p.specialities || []).includes(selectedVisualSpeciality);
    const matchesSearch =
      !q ||
      p.brandName.toLowerCase().includes(q) ||
      p.composition.toLowerCase().includes(q) ||
      (p.specialities || []).some((s) => s.toLowerCase().includes(q));
    return matchesSpec && matchesSearch;
  });

  container.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px;flex-wrap:wrap;">
      <div>
        <h2 class="section-title" style="margin-bottom:2px;">Visual Aid Detailing</h2>
        <span style="font-size:12px;color:var(--text-muted);">${filtered.length} Clinical Detailing Cards • ${esc(selectedVisualSpeciality || 'All Specialities')}</span>
      </div>
      <button type="button" id="vis-present-all-btn" class="btn btn-primary btn-sm">
        ${icon('maximize', 15)} Present Fullscreen
      </button>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px;">
      <select id="vis-spec-select" class="form-control" aria-label="Filter by Speciality">
        <option value="">All Specialities (${allProducts.length})</option>
        ${specialities.map((sp) => {
          const count = allProducts.filter((p) => (p.specialities || []).includes(sp)).length;
          if (count === 0) return '';
          return `<option value="${esc(sp)}" ${selectedVisualSpeciality === sp ? 'selected' : ''}>${esc(sp)} (${count})</option>`;
        }).join('')}
      </select>
      <input type="search" id="vis-search-input" class="form-control" placeholder="Search brand or molecule..." value="${esc(visualSearch)}" />
    </div>

    ${filtered.length === 0 ? `
      <div class="empty-state">
        ${icon('presentation', 48)}
        <h3>No visual aids found</h3>
        <p>Try selecting another speciality or clearing the search.</p>
        <button type="button" id="vis-reset-filter" class="btn btn-secondary btn-sm">Show All Visuals</button>
      </div>
    ` : `
    <div class="visuals-feed" id="visuals-feed-list">
      ${filtered.map((p, idx) => `
        <article class="visual-aid-card" id="va-card-${esc(p.id)}">
          <div class="visual-aid-header" style="background:linear-gradient(135deg, ${esc(p.accentColor || config.theme.primaryColor)} 0%, var(--brand-primary-light) 100%);">
            <div>
              <div style="font-size:10.5px;font-weight:700;letter-spacing:0.08em;opacity:0.9;text-transform:uppercase;">${esc(brand)} • ${esc(p.division)}</div>
              <h3 style="margin:2px 0 0;font-size:18px;font-weight:800;">${esc(p.brandName)}</h3>
            </div>
            <span class="badge" style="background:rgba(255,255,255,0.2);color:#FFFFFF;">Page ${idx + 1} of ${filtered.length}</span>
          </div>

          <div class="visual-aid-stage">
            <div class="visual-aid-img-box${p.imageUrl ? ' has-photo' : ''}">
              <img src="${getProductPackagingSrc(p, brand)}" alt="${esc(p.brandName)}" loading="lazy" />
              <span class="product-watermark">${esc(config.brand.watermarkText)}</span>
            </div>

            <div style="display:flex;flex-direction:column;gap:10px;">
              <div>
                <div style="font-size:11px;font-weight:700;color:var(--brand-primary);text-transform:uppercase;">Active Composition</div>
                <div style="font-size:15px;font-weight:700;color:var(--text-primary);margin-top:2px;">${esc(p.composition)}</div>
              </div>

              <div style="background:#EFF6FF;border-left:4px solid var(--brand-primary);padding:10px 12px;border-radius:8px;">
                <div style="font-size:11px;font-weight:700;color:var(--brand-primary);">Clinical Indications</div>
                <div style="font-size:13px;color:var(--text-primary);margin-top:2px;">${esc(p.indications || 'Targeted therapeutic management')}</div>
              </div>

              ${(p.highlights || []).length > 0 ? `
                <ul style="margin:0;padding-left:18px;font-size:13px;color:var(--text-secondary);display:flex;flex-direction:column;gap:4px;">
                  ${p.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}
                </ul>
              ` : ''}

              <div class="chip-list">
                <span class="badge badge-gst">${esc(p.form)}</span>
                <span class="badge badge-gst">${esc(p.packing)}</span>
                ${(p.specialities || []).map((s) => `<span class="badge" style="background:#F1F5F9;color:var(--text-secondary);">${esc(s)}</span>`).join('')}
              </div>
            </div>
          </div>

          <div class="visual-aid-footer">
            <span style="font-size:12px;font-weight:700;color:var(--text-secondary);">Page ${idx + 1} • MRP ${esc(config.brand.currency)}${p.mrp}</span>
            <div style="display:flex;gap:8px;">
              <button type="button" class="btn btn-sm btn-outline va-present-one" data-idx="${idx}">${icon('maximize', 14)} Present</button>
              <button type="button" class="btn btn-sm btn-secondary va-add-cart" data-id="${esc(p.id)}">+ Add to Order</button>
            </div>
          </div>
        </article>
      `).join('')}
    </div>
    `}
  `;

  document.getElementById('vis-spec-select')?.addEventListener('change', (e) => {
    selectedVisualSpeciality = e.target.value;
    renderVisualsScreen(container);
  });

  document.getElementById('vis-reset-filter')?.addEventListener('click', () => {
    selectedVisualSpeciality = '';
    visualSearch = '';
    renderVisualsScreen(container);
  });

  const sInput = document.getElementById('vis-search-input');
  sInput?.addEventListener('input', (e) => {
    visualSearch = e.target.value;
    renderVisualsScreen(container);
    const next = document.getElementById('vis-search-input');
    next?.focus();
    next?.setSelectionRange(visualSearch.length, visualSearch.length);
  });

  container.querySelectorAll('.va-add-cart').forEach((btn) => {
    btn.addEventListener('click', () => openQuantityModal(btn.dataset.id));
  });

  container.querySelectorAll('.va-present-one').forEach((btn) => {
    btn.addEventListener('click', () => launchFullscreenPresenter(filtered, Number(btn.dataset.idx), config));
  });

  document.getElementById('vis-present-all-btn')?.addEventListener('click', () => {
    if (filtered.length > 0) launchFullscreenPresenter(filtered, 0, config);
  });

  if (subScreen && subScreen.startsWith('focus:')) {
    const prodId = subScreen.slice(6);
    const focusIdx = filtered.findIndex((p) => p.id === prodId);
    if (focusIdx >= 0) {
      setTimeout(() => {
        document.getElementById(`va-card-${prodId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 60);
    }
  }
}

function launchFullscreenPresenter(list, startIndex, config) {
  const fsRoot = document.getElementById('fullscreen-root');
  if (!fsRoot || list.length === 0) return;

  let index = Math.max(0, Math.min(list.length - 1, startIndex));
  const brand = config.brand.appName;

  const renderSlide = () => {
    const p = list[index];
    fsRoot.innerHTML = `
      <div class="fullscreen-visual-overlay" id="fs-presenter">
        <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 18px;background:rgba(15,23,42,0.92);border-bottom:1px solid rgba(255,255,255,0.12);">
          <div>
            <div style="font-size:11px;font-weight:700;color:#93C5FD;letter-spacing:0.06em;text-transform:uppercase;">${esc(brand)} • Visual Detailing Mode</div>
            <div style="font-size:16px;font-weight:800;">${esc(p.brandName)} (Page ${index + 1} / ${list.length})</div>
          </div>
          <button type="button" id="fs-close-btn" class="btn btn-sm btn-outline" style="background:rgba(255,255,255,0.12);color:#FFFFFF;border-color:rgba(255,255,255,0.25);">
            ${icon('close', 16)} Exit
          </button>
        </div>

        <div style="flex:1;overflow-y:auto;padding:20px;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#0F172A 0%,#1E293B 100%);">
          <div style="width:100%;max-width:920px;background:#FFFFFF;color:#0F172A;border-radius:22px;overflow:hidden;box-shadow:0 24px 60px rgba(0,0,0,0.45);">
            <div style="padding:18px 24px;background:linear-gradient(135deg, ${esc(p.accentColor || '#0D47A1')} 0%, #1565C0 100%);color:#FFFFFF;display:flex;justify-content:space-between;align-items:center;">
              <div>
                <div style="font-size:12px;font-weight:700;opacity:0.9;">${esc(brand.toUpperCase())} • ${esc(p.division)}</div>
                <h2 style="margin:2px 0 0;font-size:26px;font-weight:800;">${esc(p.brandName)}</h2>
              </div>
              <span class="badge" style="background:rgba(255,255,255,0.2);color:#FFFFFF;font-size:13px;padding:6px 14px;">${esc(p.form)}</span>
            </div>

            <div class="visual-aid-stage" style="padding:28px;">
              <div class="visual-aid-img-box${p.imageUrl ? ' has-photo' : ''}" style="height:260px;">
                <img src="${getProductPackagingSrc(p, brand)}" alt="${esc(p.brandName)}" />
                <span class="product-watermark">${esc(config.brand.watermarkText)}</span>
              </div>
              <div style="display:flex;flex-direction:column;gap:14px;">
                <div>
                  <div style="font-size:12px;font-weight:700;color:var(--brand-primary);text-transform:uppercase;">Composition</div>
                  <div style="font-size:18px;font-weight:800;margin-top:4px;">${esc(p.composition)}</div>
                </div>
                <div style="background:#EFF6FF;padding:12px 14px;border-radius:10px;border-left:5px solid var(--brand-primary);">
                  <strong style="font-size:12px;color:var(--brand-primary);">Indications</strong>
                  <div style="font-size:14.5px;margin-top:3px;">${esc(p.indications)}</div>
                </div>
                <ul style="margin:0;padding-left:18px;font-size:14px;color:var(--text-secondary);display:flex;flex-direction:column;gap:6px;">
                  ${(p.highlights || []).map((h) => `<li>${esc(h)}</li>`).join('')}
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div style="padding:12px 18px;background:rgba(15,23,42,0.95);border-top:1px solid rgba(255,255,255,0.12);display:flex;justify-content:space-between;align-items:center;gap:12px;">
          <button type="button" id="fs-prev-btn" class="btn btn-outline" style="background:rgba(255,255,255,0.1);color:#FFFFFF;border-color:rgba(255,255,255,0.2);">
            ${icon('back', 16)} Prev
          </button>
          <span style="font-size:13px;font-weight:700;color:#CBD5E1;">Page ${index + 1} of ${list.length}</span>
          <button type="button" id="fs-next-btn" class="btn btn-primary">
            Next ${icon('chevronRight', 16)}
          </button>
        </div>
      </div>
    `;

    document.getElementById('fs-close-btn')?.addEventListener('click', closeFs);
    document.getElementById('fs-prev-btn')?.addEventListener('click', () => {
      index = (index - 1 + list.length) % list.length;
      renderSlide();
    });
    document.getElementById('fs-next-btn')?.addEventListener('click', () => {
      index = (index + 1) % list.length;
      renderSlide();
    });
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') closeFs();
    else if (e.key === 'ArrowRight') {
      index = (index + 1) % list.length;
      renderSlide();
    } else if (e.key === 'ArrowLeft') {
      index = (index - 1 + list.length) % list.length;
      renderSlide();
    }
  };

  const closeFs = () => {
    window.removeEventListener('keydown', onKeyDown);
    fsRoot.innerHTML = '';
  };

  window.addEventListener('keydown', onKeyDown);
  renderSlide();
}
