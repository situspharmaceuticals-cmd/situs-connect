import { store } from '../state.js';
import { icon } from '../icons.js';
import { getProductPackagingSrc } from '../packaging-art.js';
import { canvasesToPdfBlob, triggerBlobDownload } from '../pdf-generator.js';
import { showToast } from './toast.js';

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function closeModal() {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.classList.remove('open');
  root.innerHTML = '';
}

export function openModal({ title = '', content = '', footer = '', wide = false, drawerRight = false, onMount }) {
  const root = document.getElementById('modal-root');
  if (!root) return;

  root.classList.add('open');
  root.innerHTML = `
    <div class="modal-backdrop ${drawerRight ? 'align-right' : ''}" id="modal-backdrop">
      <div class="bottom-sheet ${wide ? 'wide-sheet' : ''} ${drawerRight ? 'drawer-right' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
        ${drawerRight ? '' : '<div class="sheet-handle"></div>'}
        <div class="sheet-header">
          <h2 class="sheet-title">${esc(title)}</h2>
          <button type="button" class="btn-icon btn-outline" id="modal-close-btn" aria-label="Close">
            ${icon('close', 18)}
          </button>
        </div>
        <div class="sheet-body" id="modal-body">${content}</div>
        ${footer ? `<div class="sheet-footer" id="modal-footer">${footer}</div>` : ''}
      </div>
    </div>
  `;

  document.getElementById('modal-close-btn')?.addEventListener('click', closeModal);
  document.getElementById('modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal-backdrop') closeModal();
  });

  if (typeof onMount === 'function') {
    onMount(root);
  }
}

/* ================================================================
   1. QUANTITY SELECTOR MODAL (+ Add to Cart)
================================================================ */
export function getPackUnitLabel(prod) {
  const f = String(prod?.form || '').toLowerCase();
  if (f.includes('syrup') || f.includes('ointment') || f.includes('suspension') || f.includes('cream') || f.includes('gel')) {
    return 'Shrink';
  }
  return 'Box';
}

export function openQuantityModal(productId) {
  const state = store.getState();
  const config = store.getConfig();
  const prod = state.products.find((p) => p.id === productId);
  if (!prod) return;

  const isCustomer = state.userRole === 'customer';
  const packUnit = getPackUnitLabel(prod);
  let unitType = packUnit;
  let qty = 1;
  const cur = config.brand.currency || '₹';

  openModal({
    title: 'Add to Order Cart',
    content: `
      <div style="display:flex;gap:14px;align-items:center;padding:12px;background:#F8FAFC;border-radius:14px;border:1px solid var(--border-subtle);margin-bottom:16px;">
        <img src="${getProductPackagingSrc(prod, config.brand.appName)}" alt="" style="width:68px;height:68px;object-fit:contain;background:#FFFFFF;border-radius:10px;padding:4px;border:1px solid var(--border-subtle);" />
        <div style="flex:1;min-width:0;">
          <div style="font-size:15.5px;font-weight:800;color:var(--text-primary);">${esc(prod.brandName)}</div>
          <div style="font-size:12px;color:var(--text-secondary);margin:2px 0 4px;">${esc(prod.composition)}</div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <span style="font-size:11.5px;font-weight:600;color:var(--text-muted);">${esc(prod.packing)}</span>
          </div>
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Select Unit Type</label>
        <div class="segmented-toggle" id="qty-unit-toggle">
          <button type="button" class="segmented-btn active" data-unit="${packUnit}">${isCustomer ? packUnit : `${packUnit} (${cur}${store.getUnitPrice(prod, packUnit).toFixed(2)} PTR)`}</button>
          <button type="button" class="segmented-btn" data-unit="Piece">${isCustomer ? 'Piece' : `Piece (${cur}${store.getUnitPrice(prod, 'Piece').toFixed(2)} PTR)`}</button>
        </div>
      </div>

      <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 0;border-top:1px solid var(--border-subtle);border-bottom:1px solid var(--border-subtle);margin-bottom:14px;">
        <div>
          <div style="font-size:13px;font-weight:700;color:var(--text-primary);">Quantity</div>
          <div style="font-size:11.5px;color:var(--text-muted);" id="qty-unit-meta">${isCustomer ? `${prod.piecesPerBox || 10} pcs/box` : `MRP ${cur}${prod.mrp} • ${prod.piecesPerBox || 10} pcs/box`}</div>
        </div>
        <div class="qty-stepper">
          <button type="button" id="qty-dec" aria-label="Decrease">−</button>
          <input type="number" id="qty-val" value="1" min="1" max="9999" />
          <button type="button" id="qty-inc" aria-label="Increase">+</button>
        </div>
      </div>

      ${isCustomer ? '' : `
      <div style="display:flex;justify-content:space-between;align-items:center;background:#EFF6FF;padding:12px 14px;border-radius:12px;">
        <div>
          <div style="font-size:11.5px;color:var(--text-secondary);">Estimated Subtotal (incl. ${prod.gst}% GST)</div>
          <div style="font-size:11px;color:var(--text-muted);" id="qty-gst-break">Base: ${cur}0.00 + GST: ${cur}0.00</div>
        </div>
        <div style="font-size:20px;font-weight:800;color:var(--brand-primary);" id="qty-subtotal">${cur}0.00</div>
      </div>
      `}
    `,
    footer: `
      <button type="button" class="btn btn-primary btn-full" id="confirm-add-cart-btn">
        ${icon('cart', 18)} ADD TO CART
      </button>
    `,
    onMount: () => {
      const valInput = document.getElementById('qty-val');
      const subEl = document.getElementById('qty-subtotal');
      const breakEl = document.getElementById('qty-gst-break');

      const refreshTotals = () => {
        const unitPrice = store.getUnitPrice(prod, unitType);
        const base = unitPrice * qty;
        const gstAmt = base * ((prod.gst || 12) / 100);
        const total = isCustomer ? base : base + gstAmt;
        subEl.textContent = `${cur}${total.toFixed(2)}`;
        if (breakEl) breakEl.textContent = `Base: ${cur}${base.toFixed(2)} + GST: ${cur}${gstAmt.toFixed(2)}`;
      };

      document.querySelectorAll('#qty-unit-toggle .segmented-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('#qty-unit-toggle .segmented-btn').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          unitType = btn.dataset.unit;
          refreshTotals();
        });
      });

      document.getElementById('qty-dec')?.addEventListener('click', () => {
        qty = Math.max(1, qty - 1);
        valInput.value = qty;
        refreshTotals();
      });
      document.getElementById('qty-inc')?.addEventListener('click', () => {
        qty = Math.min(9999, qty + 1);
        valInput.value = qty;
        refreshTotals();
      });
      valInput?.addEventListener('input', () => {
        qty = Math.max(1, parseInt(valInput.value || '1', 10));
        refreshTotals();
      });

      document.getElementById('confirm-add-cart-btn')?.addEventListener('click', () => {
        store.addToCart(prod.id, unitType, qty);
        closeModal();
        showToast(`Added ${qty} ${unitType}(s) of ${prod.brandName} to cart`, 'success');
      });

      refreshTotals();
    }
  });
}

/* ================================================================
   2. PRODUCT DETAIL MODAL
================================================================ */
export function openProductDetailModal(productId) {
  const state = store.getState();
  const config = store.getConfig();
  const prod = state.products.find((p) => p.id === productId);
  if (!prod) return;

  const isSaved = state.savedProductIds.includes(prod.id);
  const cur = config.brand.currency || '₹';
  const isCustomer = state.userRole === 'customer';
  const custType = state.customerType || 'presentation';
  const ptrPrice = prod.ptr || Math.round(prod.mrp * 0.7);
  const netPrice = prod.netRate || Math.round(ptrPrice * 0.85);
  const schemes = ['10+2', '10+10', '10+12', '10+1', '5+1'];
  const schemeSeed = String(prod.id || prod.brandName || 'sp').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const schemeLabel = prod.scheme || schemes[schemeSeed % schemes.length];

  openModal({
    title: prod.brandName,
    content: `
      <div style="position:relative;background:linear-gradient(180deg,#F8FAFC 0%,#E3F2FD 100%);border-radius:16px;padding:16px 12px;text-align:center;margin-bottom:14px;">
        <img src="${getProductPackagingSrc(prod, config.brand.appName)}" alt="${esc(prod.brandName)}" style="width:100%;max-width:340px;height:215px;margin:0 auto;object-fit:contain;" />
        <div style="position:absolute;top:10px;left:10px;display:flex;gap:6px;">
          ${prod.isNew ? '<span class="badge badge-new">NEW</span>' : ''}
          ${prod.isUpcoming ? '<span class="badge badge-upcoming">UPCOMING</span>' : ''}
        </div>
      </div>

      <div style="margin-bottom:12px;">
        <div style="font-size:12px;font-weight:700;color:var(--brand-primary);text-transform:uppercase;">${esc(prod.division)} • ${esc(prod.form)}</div>
        <h3 style="margin:4px 0;font-size:19px;font-weight:800;">${esc(prod.brandName)}</h3>
        <p style="margin:0;font-size:13.5px;color:var(--text-secondary);font-weight:500;">${esc(prod.composition)}</p>
      </div>

      ${isCustomer ? `
      <div style="display:grid;grid-template-columns:${custType === 'scheme' ? 'repeat(3,1fr)' : 'repeat(2,1fr)'};gap:8px;margin-bottom:14px;">
        <div style="background:#F8FAFC;padding:10px;border-radius:10px;border:1px solid var(--border-subtle);">
          <div style="font-size:10.5px;color:var(--text-muted);">${custType === 'net_rate' ? 'Net Rate' : 'PTR (Box)'}</div>
          <div style="font-size:15px;font-weight:800;color:var(--accent-green);">${cur}${custType === 'net_rate' ? netPrice : ptrPrice}</div>
        </div>
        ${custType === 'scheme' ? `
        <div style="background:#F8FAFC;padding:10px;border-radius:10px;border:1px solid var(--border-subtle);">
          <div style="font-size:10.5px;color:var(--text-muted);">Scheme Offer</div>
          <div style="font-size:14px;font-weight:800;color:var(--brand-primary);">${esc(schemeLabel)}</div>
        </div>
        ` : ''}
        <div style="background:#F8FAFC;padding:10px;border-radius:10px;border:1px solid var(--border-subtle);">
          <div style="font-size:10.5px;color:var(--text-muted);">Packing</div>
          <div style="font-size:12.5px;font-weight:700;">${esc(prod.packing)}</div>
        </div>
      </div>
      ` : `
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px;">
        <div style="background:#F8FAFC;padding:10px;border-radius:10px;border:1px solid var(--border-subtle);">
          <div style="font-size:10.5px;color:var(--text-muted);">MRP</div>
          <div style="font-size:15px;font-weight:800;">${cur}${prod.mrp}</div>
        </div>
        <div style="background:#F8FAFC;padding:10px;border-radius:10px;border:1px solid var(--border-subtle);">
          <div style="font-size:10.5px;color:var(--text-muted);">PTR (Box)</div>
          <div style="font-size:15px;font-weight:800;color:var(--accent-green);">${cur}${ptrPrice}</div>
        </div>
        <div style="background:#F8FAFC;padding:10px;border-radius:10px;border:1px solid var(--border-subtle);">
          <div style="font-size:10.5px;color:var(--text-muted);">Packing</div>
          <div style="font-size:12.5px;font-weight:700;">${esc(prod.packing)}</div>
        </div>
      </div>
      `}

      <div style="margin-bottom:12px;">
        <div style="font-size:12px;font-weight:700;color:var(--text-secondary);margin-bottom:4px;">Clinical Indications</div>
        <div style="font-size:13px;color:var(--text-primary);background:#F8FAFC;padding:10px 12px;border-radius:10px;">${esc(prod.indications || 'Broad clinical therapeutic usage.')}</div>
      </div>

      ${(prod.highlights || []).length > 0 ? `
        <div style="margin-bottom:12px;">
          <div style="font-size:12px;font-weight:700;color:var(--text-secondary);margin-bottom:6px;">Key Highlights</div>
          <ul style="margin:0;padding-left:18px;font-size:13px;color:var(--text-secondary);display:flex;flex-direction:column;gap:4px;">
            ${prod.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}
          </ul>
        </div>
      ` : ''}

      ${isCustomer ? '' : `<div style="font-size:12px;color:var(--text-muted);margin-bottom:8px;">
        <strong>Manufacturer:</strong> ${esc(prod.manufacturer)}
      </div>`}
      <div class="chip-list">
        ${(prod.specialities || []).map((s) => `<span class="chip" style="padding:4px 10px;font-size:11px;">${esc(s)}</span>`).join('')}
      </div>
    `,
    footer: isCustomer ? `
      <button type="button" class="btn btn-primary btn-full" id="detail-add-btn">+ Add to Cart</button>
    ` : `
      <div style="display:grid;grid-template-columns:1fr 1.4fr;gap:10px;">
        <button type="button" class="btn btn-secondary" id="detail-visual-btn">${icon('presentation', 16)} Visual Aid</button>
        <button type="button" class="btn btn-primary" id="detail-add-btn">+ Add to Cart</button>
      </div>
    `,
    onMount: () => {
      document.getElementById('detail-save-btn')?.addEventListener('click', (e) => {
        const nowSaved = store.toggleSavedProduct(prod.id);
        e.currentTarget.classList.toggle('saved', nowSaved);
        showToast(nowSaved ? 'Saved to bookmarks' : 'Removed from saved items', 'info');
      });
      document.getElementById('detail-visual-btn')?.addEventListener('click', () => {
        closeModal();
        store.navigate('visuals', `focus:${prod.id}`);
      });
      document.getElementById('detail-add-btn')?.addEventListener('click', () => {
        closeModal();
        openQuantityModal(prod.id);
      });
    }
  });
}

/* ================================================================
   3. COMPREHENSIVE FILTER PRODUCTS MODAL
================================================================ */
export function openFilterModal() {
  const config = store.getConfig();
  const state = store.getState();
  const current = state.productFilters;
  const isCustomer = state.userRole === 'customer';

  const draft = {
    forms: [...current.forms],
    divisions: [...current.divisions],
    specialities: [...current.specialities],
    manufacturers: [...current.manufacturers]
  };

  const countMatches = () => {
    const { products } = store.getState();
    const q = (current.search || '').trim().toLowerCase();
    return products.filter((p) => {
      if (q) {
        const h = `${p.brandName} ${p.composition} ${p.form} ${p.manufacturer}`.toLowerCase();
        if (!h.includes(q)) return false;
      }
      if (draft.forms.length > 0 && !draft.forms.includes(p.form)) return false;
      if (draft.divisions.length > 0 && !draft.divisions.includes(p.division)) return false;
      if (draft.specialities.length > 0 && !(p.specialities || []).some((s) => draft.specialities.includes(s))) return false;
      if (draft.manufacturers.length > 0 && !draft.manufacturers.includes(p.manufacturer)) return false;
      return true;
    }).length;
  };

  openModal({
    title: 'Filter Products',
    wide: true,
    content: `
      <div style="display:flex;justify-content:flex-end;margin-bottom:10px;">
        <button type="button" id="filter-reset-btn" class="btn btn-sm btn-outline" style="color:var(--brand-primary);border-color:var(--border-strong);">Reset All Filters</button>
      </div>

      <!-- Divisions -->
      <div class="form-group">
        <label class="form-label">Divisions</label>
        <div class="chip-list" id="filter-divisions">
          ${config.divisions.map((div) => `
            <button type="button" class="chip ${draft.divisions.includes(div) ? 'selected' : ''}" data-val="${esc(div)}">${esc(div)}</button>
          `).join('')}
        </div>
      </div>

      <!-- Product Form (All forms with quick search) -->
      <div class="form-group">
        <label class="form-label">
          <span>Product Form (${config.productForms.length})</span>
          <span style="font-weight:500;color:var(--brand-primary);" id="form-sel-count">${draft.forms.length} selected</span>
        </label>
        <input type="search" id="filter-form-search" class="form-control" placeholder="Quick find form (e.g. Tablet, Eye Drops, Syrup...)" style="margin-bottom:8px;padding:8px 12px;" />
        <div class="chip-list" id="filter-forms" style="max-height:175px;overflow-y:auto;padding:4px 0;">
          ${config.productForms.map((f) => `
            <button type="button" class="chip ${draft.forms.includes(f) ? 'selected' : ''}" data-val="${esc(f)}">${esc(f)}</button>
          `).join('')}
        </div>
      </div>

      <!-- Specialities (All specialities with quick search) -->
      <div class="form-group">
        <label class="form-label">
          <span>Specialities (${config.specialities.length})</span>
          <span style="font-weight:500;color:var(--brand-primary);" id="spec-sel-count">${draft.specialities.length} selected</span>
        </label>
        <input type="search" id="filter-spec-search" class="form-control" placeholder="Quick find speciality..." style="margin-bottom:8px;padding:8px 12px;" />
        <div class="chip-list" id="filter-specialities" style="max-height:175px;overflow-y:auto;padding:4px 0;">
          ${config.specialities.map((sp) => `
            <button type="button" class="chip ${draft.specialities.includes(sp.name) ? 'selected' : ''}" data-val="${esc(sp.name)}">${esc(sp.name)}</button>
          `).join('')}
        </div>
      </div>

      ${isCustomer ? '' : `<!-- Manufacturers (Searchable list — Admin only) -->
      <div class="form-group">
        <label class="form-label">Manufacturers</label>
        <input type="search" id="filter-mfg-search" class="form-control" placeholder="Search manufacturer..." style="margin-bottom:8px;padding:8px 12px;" />
        <div class="chip-list" id="filter-manufacturers">
          ${config.manufacturers.map((m) => `
            <button type="button" class="chip ${draft.manufacturers.includes(m) ? 'selected' : ''}" data-val="${esc(m)}">${esc(m)}</button>
          `).join('')}
        </div>
      </div>`}
    `,
    footer: `
      <button type="button" class="btn btn-primary btn-full" id="filter-apply-btn">
        Show Results (${countMatches()})
      </button>
    `,
    onMount: () => {
      const applyBtn = document.getElementById('filter-apply-btn');
      const refreshApplyCount = () => {
        applyBtn.textContent = `Show Results (${countMatches()})`;
        document.getElementById('form-sel-count').textContent = `${draft.forms.length} selected`;
        document.getElementById('spec-sel-count').textContent = `${draft.specialities.length} selected`;
      };

      const bindChipGroup = (containerId, key) => {
        const box = document.getElementById(containerId);
        box?.addEventListener('click', (e) => {
          const chip = e.target.closest('.chip');
          if (!chip) return;
          const val = chip.dataset.val;
          if (draft[key].includes(val)) {
            draft[key] = draft[key].filter((v) => v !== val);
            chip.classList.remove('selected');
          } else {
            draft[key].push(val);
            chip.classList.add('selected');
          }
          refreshApplyCount();
        });
      };

      bindChipGroup('filter-divisions', 'divisions');
      bindChipGroup('filter-forms', 'forms');
      bindChipGroup('filter-specialities', 'specialities');
      if (!isCustomer) bindChipGroup('filter-manufacturers', 'manufacturers');

      const bindQuickSearch = (inputId, containerId) => {
        document.getElementById(inputId)?.addEventListener('input', (e) => {
          const q = e.target.value.trim().toLowerCase();
          document.querySelectorAll(`#${containerId} .chip`).forEach((c) => {
            c.style.display = c.dataset.val.toLowerCase().includes(q) ? '' : 'none';
          });
        });
      };
      bindQuickSearch('filter-form-search', 'filter-forms');
      bindQuickSearch('filter-spec-search', 'filter-specialities');
      if (!isCustomer) bindQuickSearch('filter-mfg-search', 'filter-manufacturers');

      document.getElementById('filter-reset-btn')?.addEventListener('click', () => {
        draft.forms = [];
        draft.divisions = [];
        draft.specialities = [];
        draft.manufacturers = [];
        document.querySelectorAll('#modal-body .chip').forEach((c) => c.classList.remove('selected'));
        refreshApplyCount();
      });

      applyBtn?.addEventListener('click', () => {
        store.setFilters({
          forms: draft.forms,
          divisions: draft.divisions,
          specialities: draft.specialities,
          manufacturers: draft.manufacturers,
          tag: 'all'
        });
        closeModal();
        store.navigate('products');
      });
    }
  });
}

/* ================================================================
   4. SHOPPING CART & CHECKOUT MODAL
================================================================ */
export function openCartModal() {
  const renderCartContent = () => {
    const state = store.getState();
    const config = store.getConfig();
    const cur = config.brand.currency || '₹';
    const isCustomer = state.userRole === 'customer';

    if (state.cart.length === 0) {
      openModal({
        title: 'Shopping Cart',
        content: `
          <div class="empty-state" style="border:none;">
            ${icon('cart', 56)}
            <h3>Your cart is empty</h3>
            <p>Browse the ${esc(config.brand.appName)} catalog and tap + Add on any formulation to build your B2B order.</p>
            <button type="button" class="btn btn-primary" id="empty-cart-browse">Browse Products</button>
          </div>
        `,
        onMount: () => {
          document.getElementById('empty-cart-browse')?.addEventListener('click', () => {
            closeModal();
            store.navigate('products');
          });
        }
      });
      return;
    }

    let subTotal = 0;
    let gstTotal = 0;

    const rowsHtml = state.cart
      .map((entry, idx) => {
        const p = state.products.find((pr) => pr.id === entry.productId);
        if (!p) return '';
        const unitPrice = store.getUnitPrice(p, entry.unitType);
        const lineBase = unitPrice * entry.qty;
        const lineGst = lineBase * ((p.gst || 12) / 100);
        subTotal += lineBase;
        gstTotal += lineGst;

        return `
          <div style="display:flex;gap:12px;align-items:center;padding:12px;border:1px solid var(--border-subtle);border-radius:14px;margin-bottom:10px;background:#FFFFFF;">
            <img src="${getProductPackagingSrc(p, config.brand.appName)}" alt="" style="width:54px;height:54px;object-fit:contain;background:#F8FAFC;border-radius:10px;padding:3px;" />
            <div style="flex:1;min-width:0;">
              <div style="font-size:14px;font-weight:700;">${esc(p.brandName)}</div>
              <div style="font-size:11.5px;color:var(--text-muted);">${esc(p.packing)}</div>
              <div style="display:flex;align-items:center;gap:8px;margin-top:6px;">
                <button type="button" class="badge badge-gst cart-unit-btn" data-idx="${idx}" title="Switch Box/Piece" style="cursor:pointer;">Unit: ${esc(entry.unitType)} ⇄</button>
                ${isCustomer ? '' : `<span style="font-size:12.5px;font-weight:700;color:var(--brand-primary);">${cur}${lineBase.toFixed(2)}</span>`}
              </div>
            </div>
            <div class="qty-stepper">
              <button type="button" class="cart-dec" data-idx="${idx}">−</button>
              <span>${entry.qty}</span>
              <button type="button" class="cart-inc" data-idx="${idx}">+</button>
            </div>
          </div>
        `;
      })
      .join('');

    const grandTotal = isCustomer ? subTotal : subTotal + gstTotal;

    openModal({
      title: `Shopping Cart (${store.getCartItemCount()} items)`,
      content: `
        <div style="display:flex;justify-content:flex-end;margin-bottom:10px;">
          <button type="button" id="cart-clear-btn" class="btn btn-sm btn-danger">CLEAR</button>
        </div>
        <div id="cart-items-list">${rowsHtml}</div>
        <div class="form-group" style="margin-top:12px;">
          <label class="form-label">Schedule Delivery</label>
          <div class="segmented-toggle" id="cart-schedule-toggle" style="margin-bottom:8px;">
            <button type="button" class="segmented-btn active" data-sched="Today">Today</button>
            <button type="button" class="segmented-btn" data-sched="Tomorrow">Tomorrow</button>
            <button type="button" class="segmented-btn" data-sched="Custom">Pick Date</button>
          </div>
          <input type="date" id="cart-schedule-date" class="form-control" style="display:none;" value="${new Date().toISOString().slice(0, 10)}" min="${new Date().toISOString().slice(0, 10)}" />
        </div>
        <div class="form-group" style="margin-top:10px;">
          <label class="form-label" for="cart-order-note">Order Instructions</label>
          <textarea id="cart-order-note" class="form-control" rows="2" placeholder="Add a note for this order (optional)">${esc(state.cartNote || '')}</textarea>
        </div>
        ${isCustomer ? '' : `
        <div style="background:#F8FAFC;border:1px solid var(--border-subtle);border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:6px;">
          <div style="display:flex;justify-content:space-between;font-size:13px;color:var(--text-secondary);">
            <span>Subtotal (PTR)</span><strong>${cur}${subTotal.toFixed(2)}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:13px;color:var(--text-secondary);">
            <span>Applicable GST</span><strong>${cur}${gstTotal.toFixed(2)}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:16px;font-weight:800;color:var(--brand-primary);border-top:1px dashed var(--border-strong);padding-top:8px;">
            <span>Estimated Total</span><span>${cur}${grandTotal.toFixed(2)}</span>
          </div>
        </div>
        `}
      `,
      footer: `
        <button type="button" class="btn btn-primary btn-full" id="cart-checkout-btn">
          ${isCustomer ? 'PLACE ORDER' : `CHECKOUT • ${cur}${grandTotal.toFixed(2)}`}
        </button>
      `,
      onMount: () => {
        document.getElementById('cart-clear-btn')?.addEventListener('click', () => {
          store.clearCart();
          showToast('Cart cleared', 'info');
          renderCartContent();
        });
        document.querySelectorAll('.cart-dec').forEach((btn) => {
          btn.addEventListener('click', () => {
            store.updateCartItemQty(Number(btn.dataset.idx), -1);
            renderCartContent();
          });
        });
        document.querySelectorAll('.cart-inc').forEach((btn) => {
          btn.addEventListener('click', () => {
            store.updateCartItemQty(Number(btn.dataset.idx), 1);
            renderCartContent();
          });
        });
        document.querySelectorAll('.cart-unit-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            store.toggleCartItemUnit(Number(btn.dataset.idx));
            renderCartContent();
          });
        });
        let selectedSched = 'Today';
        const dateInput = document.getElementById('cart-schedule-date');
        document.querySelectorAll('#cart-schedule-toggle .segmented-btn').forEach((btn) => {
          btn.addEventListener('click', () => {
            document.querySelectorAll('#cart-schedule-toggle .segmented-btn').forEach((b) => b.classList.remove('active'));
            btn.classList.add('active');
            selectedSched = btn.dataset.sched;
            if (dateInput) dateInput.style.display = selectedSched === 'Custom' ? 'block' : 'none';
          });
        });

        const noteInput = document.getElementById('cart-order-note');
        noteInput?.addEventListener('input', (e) => {
          store.setState({ cartNote: e.target.value });
        });
        document.getElementById('cart-checkout-btn')?.addEventListener('click', () => {
          const note = noteInput?.value || '';
          const deliveryDate = selectedSched === 'Custom' && dateInput?.value ? dateInput.value : selectedSched;
          const order = store.submitOrder(note, deliveryDate);
          closeModal();
          if (order) {
            showToast(`Order ${order.id} scheduled (${deliveryDate})!`, 'success', 3400);
          }
        });
      }
    });
  };

  renderCartContent();
}

/* ================================================================
   5. NOTIFICATIONS MODAL
================================================================ */
export function openNotificationsModal() {
  const state = store.getState();
  openModal({
    title: 'Notifications',
    content: `
      <div style="display:flex;justify-content:flex-end;margin-bottom:10px;">
        <button type="button" id="mark-notifs-read" class="btn btn-sm btn-secondary">Mark all as read</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:10px;">
        ${state.notifications.map((n) => `
          <button type="button" class="card notif-row" data-target="${esc(n.target || 'home')}" style="padding:13px;text-align:left;border-left:4px solid ${n.unread ? 'var(--accent-orange)' : 'transparent'};">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
              <strong style="font-size:13.5px;">${esc(n.title)}</strong>
              <span style="font-size:11px;color:var(--text-muted);">${esc(n.time)}</span>
            </div>
            <div style="font-size:12.5px;color:var(--text-secondary);">${esc(n.body)}</div>
          </button>
        `).join('')}
      </div>
    `,
    onMount: () => {
      document.getElementById('mark-notifs-read')?.addEventListener('click', () => {
        store.markNotificationsRead();
        closeModal();
        showToast('All notifications marked read', 'info');
      });
      document.querySelectorAll('.notif-row').forEach((row) => {
        row.addEventListener('click', () => {
          const target = row.dataset.target;
          store.markNotificationsRead();
          closeModal();
          if (target === 'orders:offers') store.navigate('orders', 'offers');
          else store.navigate(target || 'home');
        });
      });
    }
  });
}

/* ================================================================
   6. USER PROFILE DRAWER + OTP EDIT, RESET PASSWORD, SAVED ITEMS, CUSTOMIZER
================================================================ */
export function openProfileDrawer() {
  const state = store.getState();
  const config = store.getConfig();
  const isAdmin = state.userRole === 'admin';
  const initials = (state.user.name || 'SP').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

  const badgeText = isAdmin ? (config.brand.shortCode || 'AD') : initials;

  openModal({
    title: isAdmin ? 'Admin' : 'My Profile',
    drawerRight: true,
    content: `
      <div style="display:flex;align-items:center;gap:14px;padding:16px;border-radius:18px;background:var(--brand-gradient);color:#FFFFFF;margin-bottom:18px;">
        <div style="width:54px;height:54px;border-radius:50%;background:#FFFFFF;color:var(--brand-primary);font-weight:800;font-size:18px;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${esc(badgeText)}</div>
        <div style="min-width:0;flex:1;">
          ${isAdmin ? '' : `
            <div style="display:flex;align-items:center;gap:6px;">
              <span style="font-size:15.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(state.user.name)}</span>
            </div>
          `}
          <div class="profile-store-marquee" style="font-size:11.5px;opacity:0.9;"><span>${esc(state.user.designation)}</span></div>
          <div style="font-size:11px;opacity:0.82;margin-top:2px;">${esc(state.user.phone)}</div>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:8px;">
        ${isAdmin ? '' : `
          <button type="button" class="card" id="prof-about-btn" style="padding:12px 14px;display:flex;align-items:center;justify-content:space-between;text-align:left;border:1.5px solid #BFDBFE;background:#EFF6FF;">
            <span style="font-size:14px;font-weight:700;color:var(--brand-primary);display:flex;align-items:center;gap:10px;">
              <span style="width:28px;height:28px;border-radius:9px;background:linear-gradient(135deg,#38BDF8,#0284C7);color:#FFF;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 3px 8px rgba(2,132,199,0.3);">${icon('info', 16)}</span>
              About
            </span>
            ${icon('chevronRight', 18)}
          </button>
        `}

        ${isAdmin ? '' : `
          <button type="button" class="card" id="prof-saved-btn" style="padding:12px 14px;display:flex;align-items:center;justify-content:space-between;text-align:left;">
            <span style="font-size:14px;font-weight:700;display:flex;align-items:center;gap:10px;">
              <span style="width:28px;height:28px;border-radius:9px;background:linear-gradient(135deg,#FBBF24,#EA580C);color:#FFF;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 3px 8px rgba(234,88,12,0.3);">${icon('star', 16)}</span>
              Saved (${state.savedProductIds.length})
            </span>
            ${icon('chevronRight', 18)}
          </button>
        `}

        <button type="button" class="card" id="prof-theme-btn" style="padding:12px 14px;display:flex;align-items:center;justify-content:space-between;text-align:left;">
          <span style="font-size:14px;font-weight:700;display:flex;align-items:center;gap:10px;">
            <span style="width:28px;height:28px;border-radius:9px;background:linear-gradient(135deg,#A855F7,#EC4899);color:#FFF;display:inline-flex;align-items:center;justify-content:center;box-shadow:0 3px 8px rgba(236,72,153,0.3);">${icon('sliders', 16)}</span>
            Theme
          </span>
          ${icon('chevronRight', 18)}
        </button>

        ${isAdmin ? `
          <button type="button" class="card" id="prof-customers-btn" style="padding:12px 14px;display:flex;align-items:center;justify-content:space-between;text-align:left;border:1.5px solid #A7F3D0;background:#ECFDF5;">
            <span style="font-size:13.5px;font-weight:800;color:#065F46;">Customers (${(state.customers || []).length})</span>
            ${icon('chevronRight', 18)}
          </button>

          <button type="button" class="card" id="prof-admin-vis" style="padding:12px 14px;display:flex;align-items:center;justify-content:space-between;text-align:left;">
            <span style="font-size:13.5px;font-weight:700;display:flex;align-items:center;gap:8px;">${icon('presentation', 16)} Visuals</span>
            ${icon('chevronRight', 18)}
          </button>

          <button type="button" class="card" id="prof-customizer-btn" style="padding:12px 14px;display:flex;align-items:center;justify-content:space-between;text-align:left;border:1.5px solid #BFDBFE;background:#EFF6FF;">
            <span style="font-size:13.5px;font-weight:800;color:var(--brand-primary);display:flex;align-items:center;gap:8px;">
              ${icon('sliders', 16)} Admin Studio
            </span>
            ${icon('chevronRight', 18)}
          </button>

          <button type="button" class="card" id="prof-spec-mgr-btn" style="padding:12px 14px;display:flex;align-items:center;justify-content:space-between;text-align:left;">
            <span style="font-size:13.5px;font-weight:700;">Specialities</span>
            ${icon('chevronRight', 18)}
          </button>

          <button type="button" class="card" id="prof-banners-btn" style="padding:12px 14px;display:flex;align-items:center;justify-content:space-between;text-align:left;">
            <span style="font-size:13.5px;font-weight:700;">Banners & Nav</span>
            ${icon('chevronRight', 18)}
          </button>

          <button type="button" class="card" id="prof-products-btn" style="padding:12px 14px;display:flex;align-items:center;justify-content:space-between;text-align:left;">
            <span style="font-size:13.5px;font-weight:700;">Products</span>
            ${icon('chevronRight', 18)}
          </button>

          <button type="button" class="card" id="prof-about-pay-btn" style="padding:12px 14px;display:flex;align-items:center;justify-content:space-between;text-align:left;">
            <span style="font-size:13.5px;font-weight:700;">About & Payment</span>
            ${icon('chevronRight', 18)}
          </button>
        ` : ''}

        <button type="button" class="btn btn-danger btn-full" id="prof-logout-btn" style="margin-top:12px;">
          Logout
        </button>
      </div>
    `,
    onMount: () => {
      document.getElementById('prof-about-btn')?.addEventListener('click', () => {
        closeModal();
        store.navigate('about');
      });
      document.getElementById('prof-saved-btn')?.addEventListener('click', openSavedItemsModal);
      document.getElementById('prof-theme-btn')?.addEventListener('click', openThemeModal);
      document.getElementById('prof-customers-btn')?.addEventListener('click', () => {
        closeModal();
        store.navigate('about', 'customizer:customers');
      });
      document.getElementById('prof-admin-vis')?.addEventListener('click', () => {
        closeModal();
        store.navigate('visuals');
      });
      document.getElementById('prof-spec-mgr-btn')?.addEventListener('click', () => {
        closeModal();
        store.navigate('about', 'customizer:specialities');
      });
      document.getElementById('prof-customizer-btn')?.addEventListener('click', () => {
        closeModal();
        store.navigate('about', 'customizer');
      });
      document.getElementById('prof-banners-btn')?.addEventListener('click', () => {
        closeModal();
        store.navigate('about', 'customizer:home');
      });
      document.getElementById('prof-products-btn')?.addEventListener('click', () => {
        closeModal();
        store.navigate('about', 'customizer:products');
      });
      document.getElementById('prof-about-pay-btn')?.addEventListener('click', () => {
        closeModal();
        store.navigate('about', 'customizer:about');
      });
      document.getElementById('prof-logout-btn')?.addEventListener('click', () => {
        openModal({
          title: 'Confirm Logout',
          content: `<p style="margin:4px 0 8px;font-size:14px;color:var(--text-secondary);">Are you sure you want to logout?</p>`,
          footer: `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <button type="button" class="btn btn-outline" id="logout-cancel-btn">Back</button>
              <button type="button" class="btn btn-danger" id="logout-confirm-btn">Yes, Logout</button>
            </div>
          `,
          onMount: () => {
            document.getElementById('logout-cancel-btn')?.addEventListener('click', () => {
              openProfileDrawer();
            });
            document.getElementById('logout-confirm-btn')?.addEventListener('click', () => {
              closeModal();
              store.setState({ isLoggedIn: false, activeSubScreen: null, adminImpersonating: false });
              showToast('Signed out cleanly', 'info');
            });
          }
        });
      });
    }
  });
}

function openEditProfileOtpModal() {
  const { user } = store.getState();
  let generatedOtp = '';

  openModal({
    title: 'Edit Profile (OTP Verification)',
    content: `
      <div class="form-group">
        <label class="form-label">Full Name</label>
        <input type="text" id="ep-name" class="form-control" value="${esc(user.name)}" />
      </div>
      <div class="form-group">
        <label class="form-label">Designation</label>
        <input type="text" id="ep-role" class="form-control" value="${esc(user.designation)}" />
      </div>
      <div class="form-group">
        <label class="form-label">Mobile Number</label>
        <input type="tel" id="ep-phone" class="form-control" value="${esc(user.phone)}" />
      </div>
      <div class="form-group">
        <label class="form-label">Email Address</label>
        <input type="email" id="ep-email" class="form-control" value="${esc(user.email)}" />
      </div>
      <div class="form-group">
        <label class="form-label">Territory / Zone</label>
        <input type="text" id="ep-territory" class="form-control" value="${esc(user.territory)}" />
      </div>
      <div id="otp-verify-box" style="padding:12px;border-radius:12px;background:#EFF6FF;border:1px solid #BFDBFE;margin-top:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <span style="font-size:12.5px;font-weight:700;color:var(--brand-primary);">Mobile / Email OTP Security</span>
          <button type="button" id="ep-send-otp" class="btn btn-sm btn-primary">Send OTP</button>
        </div>
        <input type="text" id="ep-otp-input" class="form-control" placeholder="Enter 6-digit verification OTP" maxlength="6" />
        <div id="ep-otp-hint" style="font-size:11.5px;color:var(--text-secondary);margin-top:5px;">Tap "Send OTP" to verify contact changes.</div>
      </div>
    `,
    footer: `<button type="button" id="ep-save-btn" class="btn btn-primary btn-full">Verify OTP & Save Profile</button>`,
    onMount: () => {
      document.getElementById('ep-send-otp')?.addEventListener('click', () => {
        generatedOtp = String(Math.floor(100000 + Math.random() * 900000));
        document.getElementById('ep-otp-hint').innerHTML = `Demo OTP sent to your mobile & email: <strong style="color:var(--brand-primary);">${generatedOtp}</strong>`;
        showToast(`OTP ${generatedOtp} sent`, 'info', 4500);
      });

      document.getElementById('ep-save-btn')?.addEventListener('click', () => {
        const entered = document.getElementById('ep-otp-input').value.trim();
        if (!generatedOtp) {
          showToast('Please click "Send OTP" first', 'error');
          return;
        }
        if (entered !== generatedOtp) {
          showToast('Invalid OTP code. Check the demo OTP shown.', 'error');
          return;
        }
        store.setState({
          user: {
            ...user,
            name: document.getElementById('ep-name').value.trim() || user.name,
            designation: document.getElementById('ep-role').value.trim() || user.designation,
            phone: document.getElementById('ep-phone').value.trim() || user.phone,
            email: document.getElementById('ep-email').value.trim() || user.email,
            territory: document.getElementById('ep-territory').value.trim() || user.territory
          }
        });
        closeModal();
        showToast('Profile updated & OTP verified!', 'success');
      });
    }
  });
}

function openResetPasswordModal() {
  openModal({
    title: 'Reset Password',
    content: `
      <div class="form-group">
        <label class="form-label">Current Password</label>
        <input type="password" id="rp-curr" class="form-control" placeholder="Enter current password" />
      </div>
      <div class="form-group">
        <label class="form-label">New Password</label>
        <input type="password" id="rp-new" class="form-control" placeholder="Minimum 6 characters" />
      </div>
      <div class="form-group">
        <label class="form-label">Confirm New Password</label>
        <input type="password" id="rp-conf" class="form-control" placeholder="Re-enter new password" />
      </div>
    `,
    footer: `<button type="button" id="rp-submit" class="btn btn-primary btn-full">Update Password</button>`,
    onMount: () => {
      document.getElementById('rp-submit')?.addEventListener('click', () => {
        const pw1 = document.getElementById('rp-new').value;
        const pw2 = document.getElementById('rp-conf').value;
        if (pw1.length < 6) {
          showToast('Password must be at least 6 characters', 'error');
          return;
        }
        if (pw1 !== pw2) {
          showToast('Passwords do not match', 'error');
          return;
        }
        closeModal();
        showToast('Password updated securely!', 'success');
      });
    }
  });
}

function openThemeModal() {
  const config = store.getConfig();
  const colors = [
    { name: 'White', p: '#0F172A', l: '#334155', d: '#020617', bg: '#FFFFFF' },
    { name: 'Blue', p: '#0D47A1', l: '#1565C0', d: '#082E6B', bg: '#F4F7FC' },
    { name: 'Green', p: '#0B4D10', l: '#15803D', d: '#052E16', bg: '#F3FAF4' },
    { name: 'Purple', p: '#5B21B6', l: '#7C3AED', d: '#4C1D95', bg: '#F7F5FD' },
    { name: 'Teal', p: '#0F766E', l: '#0D9488', d: '#115E59', bg: '#F2FBFA' },
    { name: 'Crimson', p: '#B91C1C', l: '#DC2626', d: '#7F1D1D', bg: '#FDF4F4' }
  ];
  const makeSvgUri = (svgBody) =>
    `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="140" height="140" viewBox="0 0 140 140">${svgBody}</svg>`)}`;

  const orb3d = (c1, c2, sym) => `
    <svg width="32" height="32" viewBox="0 0 42 42" style="filter:drop-shadow(0 3px 6px rgba(15,23,42,0.2));">
      <defs>
        <radialGradient id="g_${c1.slice(1)}" cx="32%" cy="28%" r="70%">
          <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.9"/>
          <stop offset="35%" stop-color="${c1}"/>
          <stop offset="100%" stop-color="${c2}"/>
        </radialGradient>
      </defs>
      <circle cx="21" cy="21" r="19" fill="url(#g_${c1.slice(1)})"/>
      ${sym}
    </svg>
  `;

  const bgThemes = [
    { name: 'Default', orb: orb3d('#94A3B8', '#475569', '<circle cx="21" cy="21" r="5" fill="#FFF" opacity="0.85"/>'), pattern: '', p: '#0D47A1', l: '#1565C0', d: '#082E6B', bg: '#F4F7FC' },
    { name: 'Doctor Stethoscope', orb: orb3d('#38BDF8', '#0369A1', '<path d="M15 15v5a6 6 0 0 0 12 0v-5M21 26v4" stroke="#FFF" stroke-width="2.2" fill="none" stroke-linecap="round"/>'), p: '#0284C7', l: '#0D9488', d: '#0369A1', bg: '#F0F9FF', pattern: '3d-doctor' },
    { name: 'Cartoon Pills & Health', orb: orb3d('#4ADE80', '#15803D', '<rect x="13" y="17" width="16" height="8" rx="4" fill="#FFF" transform="rotate(-30 21 21)"/>'), p: '#0B4D10', l: '#16A34A', d: '#052E16', bg: '#F0FDF4', pattern: '3d-pills' },
    { name: 'Heartbeat & Care', orb: orb3d('#F472B6', '#BE185D', '<polyline points="11,21 16,21 19,14 23,28 26,21 31,21" stroke="#FFF" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'), p: '#BE185D', l: '#7C3AED', d: '#831843', bg: '#FDF2F8', pattern: '3d-heart' },
    { name: 'Medical Stickers', orb: orb3d('#FBBF24', '#D97706', '<path d="M15 21h12M21 15v12" stroke="#FFF" stroke-width="3" stroke-linecap="round"/>'), p: '#EA580C', l: '#F59E0B', d: '#9A3412', bg: '#FFFBEB', pattern: '3d-medical' },
    { name: 'Herbal Wellness', orb: orb3d('#34D399', '#0F766E', '<path d="M14 27c0-8 6-13 13-13-1 7-5 13-13 13z" fill="#FFF"/>'), p: '#0F766E', l: '#10B981', d: '#115E59', bg: '#ECFDF5', pattern: '3d-herbal' },
    { name: '3D Bubbles', orb: orb3d('#60A5FA', '#4F46E5', '<circle cx="15" cy="15" r="4" fill="#FFF" opacity="0.75"/><circle cx="27" cy="25" r="3" fill="#FFF" opacity="0.6"/>'), p: '#4F46E5', l: '#0284C7', d: '#312E81', bg: '#EFF6FF', pattern: '3d-bubbles' }
  ];

  openModal({
    title: 'Theme',
    content: `
      <div class="form-group" style="margin-bottom:10px;">
        <label class="form-label" style="margin-bottom:4px;">Color Themes</label>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:7px;">
          ${colors.map((sw) => `
            <button type="button" class="card theme-color-pick" data-p="${sw.p}" data-l="${sw.l}" data-d="${sw.d}" data-bg="${sw.bg}" style="padding:7px 4px;display:flex;flex-direction:column;align-items:center;gap:4px;border-radius:12px;border:2px solid ${config.theme.primaryColor === sw.p && config.theme.bgPattern !== 'dark' ? 'var(--brand-primary)' : 'transparent'};">
              <span style="width:24px;height:24px;border-radius:50%;background:radial-gradient(circle at 30% 30%, #FFFFFF 0%, ${sw.p} 45%, ${sw.d} 100%);box-shadow:0 2px 6px rgba(0,0,0,0.18);"></span>
              <span style="font-size:10px;font-weight:700;color:var(--text-primary);">${sw.name}</span>
            </button>
          `).join('')}
          <label class="card" style="position:relative;padding:7px 4px;display:flex;flex-direction:column;align-items:center;gap:4px;border-radius:12px;cursor:pointer;border:2px solid ${!colors.some((c) => c.p === config.theme.primaryColor) ? 'var(--brand-primary)' : 'transparent'};">
            <span style="width:24px;height:24px;border-radius:50%;background:conic-gradient(#EF4444,#F59E0B,#10B981,#06B6D4,#3B82F6,#8B5CF6,#EC4899,#EF4444);box-shadow:0 2px 6px rgba(0,0,0,0.18);"></span>
            <span style="font-size:10px;font-weight:700;color:var(--text-primary);">Custom</span>
            <input type="color" id="theme-custom-color-input" value="${esc(config.theme.primaryColor || '#0D47A1')}" style="position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer;" aria-label="Pick custom theme color" />
          </label>
        </div>
      </div>

      <div class="form-group" style="margin-bottom:0;">
        <label class="form-label" style="margin-bottom:4px;">3D Theme</label>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:7px;">
          ${bgThemes.map((bt, idx) => `
            <button type="button" class="card theme-bg-pick" data-idx="${idx}" style="padding:8px 4px;display:flex;flex-direction:column;align-items:center;gap:4px;border-radius:12px;background:${bt.bg};border:2px solid ${(config.theme.bgPattern || '') === bt.pattern ? 'var(--brand-primary)' : 'var(--border-subtle)'};box-shadow:0 2px 6px rgba(0,0,0,0.05);">
              ${bt.orb}
              <span style="font-size:9.5px;font-weight:700;color:#1E293B;text-align:center;line-height:1.15;">${bt.name}</span>
            </button>
          `).join('')}
        </div>
      </div>
    `,
    footer: `<button type="button" class="btn btn-outline btn-full" id="theme-back-btn">Back</button>`,
    onMount: () => {
      document.getElementById('theme-back-btn')?.addEventListener('click', openProfileDrawer);
      document.querySelectorAll('.theme-color-pick').forEach((btn) => {
        btn.addEventListener('click', () => {
          store.updateConfigOverrides({
            theme: {
              primaryColor: btn.dataset.p,
              primaryLight: btn.dataset.l,
              primaryDark: btn.dataset.d,
              pageBg: btn.dataset.bg || '#F4F6F9'
            }
          });
          showToast('Theme color updated!', 'success');
          openThemeModal();
        });
      });
      document.getElementById('theme-custom-color-input')?.addEventListener('input', (e) => {
        const hex = e.target.value;
        store.updateConfigOverrides({
          theme: {
            primaryColor: hex,
            primaryLight: hex,
            primaryDark: hex,
            pageBg: '#F4F7FC'
          }
        });
      });
      document.querySelectorAll('.theme-bg-pick').forEach((btn) => {
        btn.addEventListener('click', () => {
          const bt = bgThemes[Number(btn.dataset.idx)];
          store.updateConfigOverrides({
            theme: {
              bgPattern: bt.pattern,
              primaryColor: bt.p,
              primaryLight: bt.l,
              primaryDark: bt.d,
              pageBg: bt.bg
            }
          });
          showToast(`${bt.name} applied!`, 'success');
          openThemeModal();
        });
      });
    }
  });
}

function openSavedItemsModal() {
  const state = store.getState();
  const config = store.getConfig();
  const isAdmin = state.userRole === 'admin';
  const relevantOrders = isAdmin
    ? state.orders
    : state.orders.filter(
        (o) =>
          o.customerId === state.currentCustomerId ||
          (o.customerPhone && o.customerPhone.replace(/\D/g, '').slice(-10) === (state.user.phone || '').replace(/\D/g, '').slice(-10))
      );

  const qtyByProd = {};
  relevantOrders.forEach((o) => {
    (o.items || []).forEach((it) => {
      qtyByProd[it.productId] = (qtyByProd[it.productId] || 0) + Number(it.qty || 0);
    });
  });

  const savedSet = new Set([...(state.savedProductIds || []), ...Object.keys(qtyByProd)]);
  const saved = state.products
    .filter((p) => savedSet.has(p.id))
    .sort((a, b) => (qtyByProd[b.id] || 0) - (qtyByProd[a.id] || 0));

  openModal({
    title: `Most Ordered & Saved (${saved.length})`,
    content: saved.length === 0
      ? `<div class="empty-state" style="border:none;"><h3>No ordered items yet</h3><p>Products you order will appear here sorted by most ordered quantity.</p></div>`
      : saved.map((p) => `
        <div style="display:flex;align-items:center;gap:12px;padding:10px;border:1px solid var(--border-subtle);border-radius:12px;margin-bottom:8px;">
          <img src="${getProductPackagingSrc(p, config.brand.appName)}" alt="" style="width:48px;height:48px;object-fit:contain;" />
          <div style="flex:1;min-width:0;">
            <div style="font-size:13.5px;font-weight:700;">${esc(p.brandName)}</div>
            <div style="font-size:11.5px;color:var(--text-muted);">${esc(p.composition)}</div>
            ${qtyByProd[p.id] ? `<div style="font-size:11px;font-weight:700;color:var(--brand-primary);margin-top:2px;">Ordered: ${qtyByProd[p.id]} qty</div>` : ''}
          </div>
          <button type="button" class="btn btn-sm btn-secondary saved-add-btn" data-id="${esc(p.id)}">+ Add</button>
        </div>
      `).join(''),
    onMount: () => {
      document.querySelectorAll('.saved-add-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          closeModal();
          openQuantityModal(btn.dataset.id);
        });
      });
    }
  });
}

/* ================================================================
   7. CLINIC MAP LOCATION PICKER MODAL
================================================================ */
export function openMapPickerModal(initialAddress = '', onSelect) {
  const hubs = [
    { name: 'Medipoint Polyclinic, Shivaji Nagar, Pune', lat: 18.5308, lng: 73.8475, x: 28, y: 62 },
    { name: 'Pharma Bio-Park, Sector 18, Gurugram', lat: 28.4744, lng: 77.0437, x: 46, y: 24 },
    { name: 'Lifeline Medical Plaza, Hazratganj, Lucknow', lat: 26.8467, lng: 80.9462, x: 64, y: 34 },
    { name: 'City Care Hospital Complex, MG Road, Kochi', lat: 9.9699, lng: 76.2877, x: 36, y: 84 },
    { name: 'Apex Ortho & Spine Center, Banjara Hills, Hyderabad', lat: 17.4126, lng: 78.4398, x: 52, y: 66 }
  ];

  let picked = { address: initialAddress || hubs[0].name, lat: hubs[0].lat, lng: hubs[0].lng };

  openModal({
    title: 'Select Clinic Location on Map',
    content: `
      <div style="position:relative;height:220px;border-radius:14px;overflow:hidden;border:1.5px solid var(--border-strong);background:linear-gradient(135deg,#E0F2FE 0%,#DCFCE7 55%,#FEF9C3 100%);margin-bottom:12px;cursor:crosshair;" id="interactive-map-canvas">
        <svg viewBox="0 0 400 220" width="100%" height="100%" style="position:absolute;inset:0;opacity:0.45;">
          <path d="M0 55 H400 M0 110 H400 M0 165 H400 M80 0 V220 M160 0 V220 M240 0 V220 M320 0 V220" stroke="#94A3B8" stroke-width="1" stroke-dasharray="4 4"/>
          <path d="M20 190 Q120 120 220 140 T380 40" stroke="#3B82F6" stroke-width="4" fill="none" opacity="0.45"/>
        </svg>
        <div id="map-pin-marker" style="position:absolute;left:46%;top:24%;transform:translate(-50%,-100%);color:#E53935;filter:drop-shadow(0 4px 6px rgba(0,0,0,0.3));pointer-events:none;">
          ${icon('mapPin', 34)}
        </div>
        <button type="button" id="map-gps-btn" class="btn btn-sm btn-primary" style="position:absolute;bottom:10px;right:10px;">Use My GPS</button>
      </div>

      <div class="form-group">
        <label class="form-label">Selected Clinic Address</label>
        <input type="text" id="map-addr-input" class="form-control" value="${esc(picked.address)}" />
      </div>

      <div style="font-size:11.5px;font-weight:700;color:var(--text-muted);margin-bottom:6px;">Quick Medical Hubs:</div>
      <div class="chip-list">
        ${hubs.map((h, i) => `<button type="button" class="chip map-hub-chip" data-idx="${i}">${esc(h.name.split(',')[0])}</button>`).join('')}
      </div>
    `,
    footer: `<button type="button" id="map-confirm-btn" class="btn btn-primary btn-full">Confirm Clinic Location</button>`,
    onMount: () => {
      const canvas = document.getElementById('interactive-map-canvas');
      const pin = document.getElementById('map-pin-marker');
      const addrInput = document.getElementById('map-addr-input');

      canvas?.addEventListener('click', (e) => {
        if (e.target.id === 'map-gps-btn') return;
        const rect = canvas.getBoundingClientRect();
        const xPct = Math.max(6, Math.min(94, ((e.clientX - rect.left) / rect.width) * 100));
        const yPct = Math.max(12, Math.min(92, ((e.clientY - rect.top) / rect.height) * 100));
        pin.style.left = `${xPct}%`;
        pin.style.top = `${yPct}%`;
        picked.lat = Number((30 - (yPct / 100) * 22).toFixed(4));
        picked.lng = Number((70 + (xPct / 100) * 15).toFixed(4));
        if (!addrInput.value.trim()) {
          addrInput.value = `Clinic Pin (${picked.lat}, ${picked.lng})`;
        }
      });

      document.querySelectorAll('.map-hub-chip').forEach((chip) => {
        chip.addEventListener('click', () => {
          const h = hubs[Number(chip.dataset.idx)];
          picked = { ...h };
          pin.style.left = `${h.x}%`;
          pin.style.top = `${h.y}%`;
          addrInput.value = h.name;
        });
      });

      document.getElementById('map-gps-btn')?.addEventListener('click', () => {
        if (!navigator.geolocation) {
          showToast('Geolocation not supported in this browser', 'info');
          return;
        }
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            picked.lat = Number(pos.coords.latitude.toFixed(4));
            picked.lng = Number(pos.coords.longitude.toFixed(4));
            addrInput.value = `GPS Location (${picked.lat}, ${picked.lng})`;
            showToast('GPS coordinates captured!', 'success');
          },
          () => showToast('Could not fetch GPS — tap on map or choose a hub.', 'info')
        );
      });

      document.getElementById('map-confirm-btn')?.addEventListener('click', () => {
        onSelect({
          address: addrInput.value.trim() || picked.address,
          lat: picked.lat,
          lng: picked.lng
        });
        closeModal();
      });
    }
  });
}

/* ================================================================
   8. A4 PDF PREVIEW & DOWNLOAD MODAL
================================================================ */
export function openPdfPreviewModal({ title, canvases, filename = 'situs-pharma-document.pdf', landscape = false }) {
  const dataUrls = canvases.map((c) => c.toDataURL('image/jpeg', 0.9));

  openModal({
    title: title || 'A4 Print-Ready PDF Preview',
    wide: true,
    content: `
      <div style="display:flex;flex-direction:column;gap:14px;background:#E2E8F0;padding:12px;border-radius:12px;">
        ${dataUrls.map((url, idx) => `
          <div style="background:#FFFFFF;border-radius:8px;overflow:hidden;box-shadow:0 4px 12px rgba(0,0,0,0.12);">
            <div style="padding:6px 10px;background:#F8FAFC;font-size:11px;font-weight:700;color:var(--text-muted);border-bottom:1px solid var(--border-subtle);">Page ${idx + 1} of ${dataUrls.length}</div>
            <img src="${url}" alt="Page ${idx + 1}" style="width:100%;height:auto;" />
          </div>
        `).join('')}
      </div>
    `,
    footer: `
      <div style="display:grid;grid-template-columns:1fr 1.5fr;gap:10px;">
        <button type="button" id="pdf-print-btn" class="btn btn-outline">${icon('print', 16)} Print A4</button>
        <button type="button" id="pdf-download-btn" class="btn btn-primary">${icon('download', 16)} Download PDF</button>
      </div>
    `,
    onMount: () => {
      document.getElementById('pdf-download-btn')?.addEventListener('click', () => {
        const blob = canvasesToPdfBlob(canvases, { landscape });
        triggerBlobDownload(blob, filename);
        showToast(`Downloaded ${filename}`, 'success');
      });

      document.getElementById('pdf-print-btn')?.addEventListener('click', () => {
        const printRoot = document.getElementById('print-root');
        if (printRoot) {
          printRoot.innerHTML = dataUrls
            .map((url) => `<div class="print-page"><img src="${url}" style="width:100%;height:auto;" /></div>`)
            .join('');
          setTimeout(() => window.print(), 120);
        }
      });
    }
  });
}
