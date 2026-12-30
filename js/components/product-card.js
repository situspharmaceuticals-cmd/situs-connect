import { store } from '../state.js';
import { getProductPackagingSrc } from '../packaging-art.js';
import { openQuantityModal, openProductDetailModal } from './modals.js';
import { showToast } from './toast.js';

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderProductCardHtml(product, { state, config }) {
  const isSaved = state.savedProductIds.includes(product.id);
  const brand = config.brand.appName;
  const cur = config.brand.currency || '₹';
  const isCustomer = state.userRole === 'customer';
  const custType = state.customerType || 'presentation';
  const adminPriceMode = state.adminPriceMode || 'ptr';
  const ptrPrice = Number(product.ptr || Math.round(((Number(product.mrp || 0) * 0.8) / 1.05) * 100) / 100);
  const netPrice = Number(product.netRate || Math.round(ptrPrice * 0.55 * 100) / 100);
  const schemeLabel = product.scheme || '10+10';

  let priceLabel = 'MRP';
  let priceValue = `${cur}${product.mrp}`;
  let schemeBadgeHtml = '';
  let adminRightLabel = 'PTR';
  let adminRightValue = `${cur}${ptrPrice}`;

  if (isCustomer) {
    if (custType === 'net_rate') {
      priceLabel = 'Net Rate';
      priceValue = `${cur}${netPrice}`;
    } else if (custType === 'scheme') {
      priceLabel = 'PTR';
      priceValue = `${cur}${ptrPrice}`;
      schemeBadgeHtml = `<span style="font-size:11.5px;font-weight:700;color:var(--brand-primary);margin-top:4px;display:inline-block;">${esc(schemeLabel)}</span>`;
    } else {
      priceLabel = 'PTR';
      priceValue = `${cur}${ptrPrice}`;
    }
  } else {
    if (adminPriceMode === 'net_rate') {
      adminRightLabel = 'Net Rate';
      adminRightValue = `${cur}${netPrice}`;
    } else if (adminPriceMode === 'ptr_scheme') {
      adminRightLabel = 'Scheme';
      adminRightValue = schemeLabel;
    } else {
      adminRightLabel = 'PTR';
      adminRightValue = `${cur}${ptrPrice}`;
    }
  }

  let cornerBadge = '';
  const tagStyle = 'font-size:8.5px;padding:1px 5px;border-radius:4px;line-height:1.2;letter-spacing:0.02em;';
  if (product.outOfStock) cornerBadge = `<span class="badge" style="${tagStyle}background:#FEE2E2;color:#DC2626;">OUT OF STOCK</span>`;
  else if (product.isNew) cornerBadge = `<span class="badge badge-new" style="${tagStyle}">NEW</span>`;
  else if (product.isUpcoming) cornerBadge = `<span class="badge badge-upcoming" style="${tagStyle}">UPCOMING</span>`;

  return `
    <article class="product-card" data-product-card="${esc(product.id)}">
      <div>
        ${cornerBadge ? `<div style="display:flex;justify-content:flex-start;margin-bottom:4px;">${cornerBadge}</div>` : ''}
        <div class="product-img-wrap${product.imageUrl ? ' has-photo' : ''}" data-open-detail="${esc(product.id)}">
          <img src="${getProductPackagingSrc(product, brand)}" alt="${esc(product.brandName)}" loading="lazy" />
        </div>

        <div class="product-info" data-open-detail="${esc(product.id)}">
          <div class="product-name">${esc(product.brandName)}</div>
          <div class="product-comp">${esc(product.composition)}</div>
          <div class="product-packing">${esc(product.packing)} • ${esc(product.form)}${product.division ? ` • ${esc(product.division)}` : ''}</div>
          ${schemeBadgeHtml}
        </div>
      </div>

      <div class="product-footer" style="flex-direction:column;align-items:stretch;gap:7px;">
        ${isCustomer ? `
          <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:6px;width:100%;">
            <div class="product-mrp-wrap">
              <span class="product-mrp-label">MRP</span>
              <span class="product-mrp">${esc(cur + product.mrp)}</span>
            </div>
            <div class="product-mrp-wrap" style="text-align:right;align-items:flex-end;">
              <span class="product-mrp-label">${custType === 'net_rate' ? 'Net Rate' : 'PTR'}</span>
              <span class="product-mrp" style="color:var(--brand-primary);">${esc(custType === 'net_rate' ? `${cur}${netPrice}` : `${cur}${ptrPrice}`)}</span>
            </div>
          </div>
        ` : `
          <div style="display:flex;justify-content:space-between;align-items:flex-end;gap:6px;width:100%;">
            <div class="product-mrp-wrap">
              <span class="product-mrp-label">MRP</span>
              <span class="product-mrp">${esc(cur + product.mrp)}</span>
            </div>
            <div class="product-mrp-wrap" style="text-align:right;align-items:flex-end;">
              <span class="product-mrp-label">${esc(adminRightLabel)}</span>
              ${adminPriceMode === 'ptr_scheme'
                ? `<span class="badge badge-new" style="font-size:12px;font-weight:800;padding:3px 9px;border-radius:8px;">${esc(adminRightValue)}</span>`
                : `<span class="product-mrp" style="color:var(--brand-primary);">${esc(adminRightValue)}</span>`}
            </div>
          </div>
        `}
        ${product.outOfStock
          ? `<button type="button" class="btn-add-soft" disabled style="width:100%;opacity:0.55;cursor:not-allowed;background:#F3F4F6;color:#6B7280;border-color:#E5E7EB;">Out of Stock</button>`
          : `<button type="button" class="btn-add-soft" data-add-prod="${esc(product.id)}" style="width:100%;background:linear-gradient(180deg,rgba(255,255,255,0.18) 0%,rgba(255,255,255,0.08) 100%);backdrop-filter:blur(14px) saturate(160%);-webkit-backdrop-filter:blur(14px) saturate(160%);border:1px solid rgba(255,255,255,0.65);box-shadow:0 8px 28px rgba(15,23,42,0.06),inset 0 1px 0 rgba(255,255,255,0.85);color:var(--brand-primary);font-weight:700;">+ Add</button>`}
      </div>
    </article>
  `;
}

export function bindProductCardEvents(container) {
  if (!container) return;
  container.querySelectorAll('[data-open-detail]').forEach((el) => {
    el.addEventListener('click', () => openProductDetailModal(el.dataset.openDetail));
  });
  container.querySelectorAll('[data-add-prod]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      openQuantityModal(btn.dataset.addProd);
    });
  });
  container.querySelectorAll('[data-save-prod]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const saved = store.toggleSavedProduct(btn.dataset.saveProd);
      btn.classList.toggle('saved', saved);
      showToast(saved ? 'Saved to favorites' : 'Removed from saved items', 'info');
    });
  });
}
