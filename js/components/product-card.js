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
  const ptrPrice = product.ptr || Math.round(product.mrp * 0.7);
  const netPrice = product.netRate || Math.round(ptrPrice * 0.85);
  const schemes = ['10+2', '10+10', '10+12', '10+1', '5+1'];
  const schemeSeed = String(product.id || product.brandName || 'sp').split('').reduce((a, c) => a + c.charCodeAt(0), 0);
  const schemeLabel = product.scheme || schemes[schemeSeed % schemes.length];

  let priceLabel = 'MRP';
  let priceValue = `${cur}${product.mrp}`;
  let schemeBadgeHtml = '';
  if (isCustomer) {
    if (custType === 'net_rate') {
      priceLabel = 'Net Rate';
      priceValue = `${cur}${netPrice}`;
    } else if (custType === 'scheme') {
      priceLabel = 'PTR';
      priceValue = `${cur}${ptrPrice}`;
      schemeBadgeHtml = `<span class="badge badge-new" style="font-size:10px;padding:2px 7px;margin-top:3px;display:inline-block;">Scheme ${esc(schemeLabel)}</span>`;
    } else {
      priceLabel = 'PTR';
      priceValue = `${cur}${ptrPrice}`;
    }
  }

  let cornerBadge = '';
  if (product.isNew) cornerBadge = '<span class="badge badge-new">NEW</span>';
  else if (product.isUpcoming) cornerBadge = '<span class="badge badge-upcoming">UPCOMING</span>';

  return `
    <article class="product-card" data-product-card="${esc(product.id)}">
      <div>
        <div class="product-img-wrap" data-open-detail="${esc(product.id)}">
          <img src="${getProductPackagingSrc(product, brand)}" alt="${esc(product.brandName)}" loading="lazy" />
          ${cornerBadge ? `<div class="product-corner-badge">${cornerBadge}</div>` : ''}
        </div>

        <div class="product-info" data-open-detail="${esc(product.id)}">
          <div class="product-name">${esc(product.brandName)}</div>
          <div class="product-comp">${esc(product.composition)}</div>
          <div class="product-packing">${esc(product.packing)} • ${esc(product.form)}</div>
          ${schemeBadgeHtml}
        </div>
      </div>

      <div class="product-footer">
        <div class="product-mrp-wrap">
          <span class="product-mrp-label">${esc(priceLabel)}</span>
          <span class="product-mrp">${esc(priceValue)}</span>
        </div>
        <button type="button" class="btn-add-soft" data-add-prod="${esc(product.id)}">+ Add</button>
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
