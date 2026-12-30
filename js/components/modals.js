import { store, getDisplayUserName } from '../state.js';
import { icon } from '../icons.js';
import { getProductPackagingSrc } from '../packaging-art.js';
import { canvasesToPdfBlob, triggerBlobDownload, renderPriceListCanvases } from '../pdf-generator.js';
import { showToast } from './toast.js';

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const overlayStack = [];
let pendingPopSlots = 0;
let pendingAddedStates = [];
let syncScheduled = false;
let ignoreNextPopCount = 0;
let deferredAfterGo = [];
let activeFullPageClose = null;
let activeImageViewerDomClose = null;
let routePopHandler = null;
let historySeq = 0;

export function setRoutePopHandler(fn) {
  routePopHandler = fn;
}

function flushHistorySync() {
  syncScheduled = false;
  const pops = pendingPopSlots;
  const adds = pendingAddedStates;
  pendingPopSlots = 0;
  pendingAddedStates = [];

  if (pops === 0 && adds.length === 0) return;

  if (pops === 0) {
    for (const st of adds) {
      history.pushState(st, '');
    }
    return;
  }

  if (adds.length === 0) {
    ignoreNextPopCount += pops;
    history.go(-pops);
    return;
  }

  const goBackSteps = pops - 1;
  const applyAdds = () => {
    history.replaceState(adds[0], '');
    for (let i = 1; i < adds.length; i += 1) {
      history.pushState(adds[i], '');
    }
  };

  if (goBackSteps === 0) {
    applyAdds();
  } else {
    deferredAfterGo.push(applyAdds);
    ignoreNextPopCount += goBackSteps;
    history.go(-goBackSteps);
  }
}

function scheduleHistorySync() {
  if (syncScheduled) return;
  syncScheduled = true;
  queueMicrotask(flushHistorySync);
}

let routeStackSnapshot = [];

export function setCurrentRouteStack(stack) {
  routeStackSnapshot = Array.isArray(stack) ? stack : [];
}

export function getProductsBackInfo(userRole = 'admin') {
  const mainTab = userRole === 'customer' ? 'speciality' : 'home';
  const prev = routeStackSnapshot.length >= 2 ? routeStackSnapshot[routeStackSnapshot.length - 2] : null;
  if (prev && prev.tab === 'speciality' && !prev.subScreen) {
    return { targetTab: 'speciality', label: 'Speciality' };
  }
  return {
    targetTab: mainTab,
    label: mainTab === 'speciality' ? 'Speciality' : 'Home'
  };
}

export function pushRouteHistory(tab, subScreen, stack = null) {
  const routeState = { situsRoute: true, tab, subScreen: subScreen ?? null, stack };
  if (pendingPopSlots === 0 && !syncScheduled) {
    history.pushState(routeState, '');
    return;
  }
  pendingAddedStates.push(routeState);
  scheduleHistorySync();
}

export function stepBackAndReplaceRouteHistory(stepsBack, tab, subScreen, stack = null) {
  const routeState = { situsRoute: true, tab, subScreen: subScreen ?? null, stack };
  const popsNeeded = Math.max(1, stepsBack);
  if (popsNeeded === 1 && pendingPopSlots === 0 && !syncScheduled) {
    history.replaceState(routeState, '');
    return;
  }
  pendingPopSlots += popsNeeded;
  pendingAddedStates.push(routeState);
  scheduleHistorySync();
}

export function stepBackSilent(stepsBack) {
  if (stepsBack <= 0) return;
  pendingPopSlots += stepsBack;
  scheduleHistorySync();
}

export function replaceSeededRouteHistory(stepsToRoot, entries) {
  const list = Array.isArray(entries) ? entries : [];
  if (list.length === 0) return;
  if (stepsToRoot === 0 && pendingPopSlots === 0 && !syncScheduled) {
    history.replaceState(list[0], '');
    for (let i = 1; i < list.length; i += 1) {
      history.pushState(list[i], '');
    }
    return;
  }
  pendingPopSlots += stepsToRoot + 1;
  for (const item of list) {
    pendingAddedStates.push(item);
  }
  scheduleHistorySync();
}

function pushBackLayer(id, closeFn) {
  const existingIdx = overlayStack.findIndex((item) => item.id === id);
  if (existingIdx >= 0) {
    overlayStack[existingIdx].close = closeFn;
    return;
  }
  overlayStack.push({ id, close: closeFn });
  const overlayState = { situsOverlay: true, id, seq: ++historySeq };
  if (pendingPopSlots === 0 && !syncScheduled) {
    history.pushState(overlayState, '');
    return;
  }
  pendingAddedStates.push(overlayState);
  scheduleHistorySync();
}

function removeBackLayer(id) {
  const idx = overlayStack.findIndex((item) => item.id === id);
  if (idx < 0) return;
  overlayStack.splice(idx, 1);
  let unsyncedIdx = -1;
  for (let i = pendingAddedStates.length - 1; i >= 0; i -= 1) {
    if (pendingAddedStates[i]?.situsOverlay && pendingAddedStates[i]?.id === id) {
      unsyncedIdx = i;
      break;
    }
  }
  if (unsyncedIdx >= 0) {
    pendingAddedStates.splice(unsyncedIdx, 1);
  } else {
    pendingPopSlots += 1;
    scheduleHistorySync();
  }
}

window.addEventListener('popstate', (e) => {
  if (ignoreNextPopCount > 0) {
    ignoreNextPopCount -= 1;
    if (ignoreNextPopCount === 0 && deferredAfterGo.length > 0) {
      const fns = deferredAfterGo.splice(0, deferredAfterGo.length);
      for (const fn of fns) fn();
    }
    return;
  }
  if (overlayStack.length > 0) {
    const top = overlayStack.pop();
    if (top) {
      try {
        top.close({ fromPopstate: true });
      } catch {}
    }
    return;
  }
  if (e.state?.situsRoute && typeof routePopHandler === 'function') {
    routePopHandler(e.state);
  }
});

function closeModalDom() {
  const root = document.getElementById('modal-root');
  if (!root) return;
  root.classList.remove('open');
  root.innerHTML = '';
}

export function closeModal() {
  removeBackLayer('modal');
  closeModalDom();
}

export function openModal({ title = '', content = '', footer = '', wide = false, drawerRight = false, onMount }) {
  const root = document.getElementById('modal-root');
  if (!root) return;

  if (!root.classList.contains('open')) {
    pushBackLayer('modal', () => closeModalDom());
  }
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
  const isSchemeMode = isCustomer ? state.customerType === 'scheme' : state.adminPriceMode === 'ptr_scheme';
  const schemeLabel = prod.scheme || '10+10';
  const packUnit = getPackUnitLabel(prod);
  let unitType = packUnit;
  let qty = 1;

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
            ${isSchemeMode ? `<span class="badge badge-new" style="font-size:11px;font-weight:800;padding:2px 8px;">Scheme ${esc(schemeLabel)}</span>` : ''}
          </div>
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Select Unit Type</label>
        <div class="segmented-toggle" id="qty-unit-toggle">
          <button type="button" class="segmented-btn active" data-unit="${packUnit}">${packUnit}</button>
          <button type="button" class="segmented-btn" data-unit="Piece">Piece</button>
        </div>
      </div>

      <div style="display:flex;align-items:center;justify-content:space-between;padding:12px 0;border-top:1px solid var(--border-subtle);border-bottom:1px solid var(--border-subtle);margin-bottom:14px;">
        <div>
          <div style="font-size:13px;font-weight:700;color:var(--text-primary);">${isSchemeMode ? 'No. of Schemes' : 'Quantity'}</div>
          <div style="font-size:11.5px;color:var(--text-muted);" id="qty-unit-meta">${isSchemeMode ? `Scheme ${esc(schemeLabel)} • ${prod.piecesPerBox || 10} pcs/box` : `${prod.piecesPerBox || 10} pcs/box`}</div>
        </div>
        <div class="qty-stepper">
          <button type="button" id="qty-dec" aria-label="Decrease">−</button>
          <input type="number" id="qty-val" value="1" min="1" max="9999" />
          <button type="button" id="qty-inc" aria-label="Increase">+</button>
        </div>
      </div>
    `,
    footer: `
      <button type="button" class="btn btn-primary btn-full" id="confirm-add-cart-btn">
        ${icon('cart', 18)} ADD TO CART
      </button>
    `,
    onMount: () => {
      const valInput = document.getElementById('qty-val');

      document.querySelectorAll('#qty-unit-toggle .segmented-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          document.querySelectorAll('#qty-unit-toggle .segmented-btn').forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          unitType = btn.dataset.unit;
        });
      });

      document.getElementById('qty-dec')?.addEventListener('click', () => {
        qty = Math.max(1, qty - 1);
        valInput.value = qty;
      });
      document.getElementById('qty-inc')?.addEventListener('click', () => {
        qty = Math.min(9999, qty + 1);
        valInput.value = qty;
      });
      valInput?.addEventListener('input', () => {
        qty = Math.max(1, parseInt(valInput.value || '1', 10));
      });

      document.getElementById('confirm-add-cart-btn')?.addEventListener('click', () => {
        const extra = isSchemeMode ? { scheme: schemeLabel, schemeCount: qty } : {};
        store.addToCart(prod.id, unitType, qty, extra);
        closeModal();
        showToast(
          isSchemeMode
            ? `Added ${qty} scheme(s) (${schemeLabel}) of ${prod.brandName} to cart`
            : `Added ${qty} ${unitType}(s) of ${prod.brandName} to cart`,
          'success'
        );
      });
    }
  });
}

/* ================================================================
   2. FULL-PAGE PRODUCT VIEW & HD IMAGE VIEWER
================================================================ */
export function openFullImageViewer({ src, title = '', rotateLandscape = false }) {
  const fsRoot = document.getElementById('fullscreen-root');
  if (!fsRoot || !src) return;

  document.getElementById('hd-image-viewer')?.remove();

  const overlay = document.createElement('div');
  overlay.id = 'hd-image-viewer';
  overlay.className = 'hd-image-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', `${title || 'Product'} Image`);

  overlay.innerHTML = `
    <button type="button" id="hd-viewer-close" class="pd-circle-btn hd-close-float" aria-label="Close Image">
      ${icon('close', 18)}
    </button>
    <div class="hd-image-stage" id="hd-image-stage">
      <img id="hd-viewer-img" src="${src}" alt="${esc(title)}" />
    </div>
  `;

  fsRoot.appendChild(overlay);

  const syncHdRotation = () => {
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = document.documentElement.clientHeight || window.innerHeight;
    if (rotateLandscape && vw < vh) {
      overlay.classList.add('hd-is-rotated');
      overlay.style.setProperty('--pd-rot-w', `${vh}px`);
      overlay.style.setProperty('--pd-rot-h', `${vw}px`);
    } else {
      overlay.classList.remove('hd-is-rotated');
      overlay.style.removeProperty('--pd-rot-w');
      overlay.style.removeProperty('--pd-rot-h');
    }
  };
  syncHdRotation();
  if (rotateLandscape) {
    window.addEventListener('resize', syncHdRotation);
    window.addEventListener('orientationchange', syncHdRotation);
  }

  const stageEl = document.getElementById('hd-image-stage');
  const closeViewerDom = () => {
    window.removeEventListener('keydown', onKeyDown, true);
    if (rotateLandscape) {
      window.removeEventListener('resize', syncHdRotation);
      window.removeEventListener('orientationchange', syncHdRotation);
    }
    if (activeImageViewerDomClose === closeViewerDom) activeImageViewerDomClose = null;
    overlay.remove();
  };
  activeImageViewerDomClose = closeViewerDom;
  const closeViewer = () => {
    removeBackLayer('hd-image');
    closeViewerDom();
  };
  pushBackLayer('hd-image', closeViewerDom);

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      closeViewer();
    }
  };
  window.addEventListener('keydown', onKeyDown, true);

  document.getElementById('hd-viewer-close')?.addEventListener('click', closeViewer);
  stageEl?.addEventListener('click', (e) => {
    if (e.target === stageEl) {
      closeViewer();
    }
  });
}

export function openProductDetailModal(productId) {
  const state = store.getState();
  const config = store.getConfig();
  const prod = state.products.find((p) => p.id === productId);
  if (!prod) return;

  const fsRoot = document.getElementById('fullscreen-root');
  if (!fsRoot) return;

  const isSaved = state.savedProductIds.includes(prod.id);
  const cartCount = store.getCartItemCount();
  const cur = config.brand.currency || '₹';
  const isCustomer = state.userRole === 'customer';
  const custType = state.customerType || 'presentation';
  const ptrPrice = Number(prod.ptr || Math.round(((Number(prod.mrp || 0) * 0.8) / 1.05) * 100) / 100);
  const netPrice = Number(prod.netRate || Math.round(ptrPrice * 0.55 * 100) / 100);
  const schemeLabel = prod.scheme || '10+10';
  const imgSrc = getProductPackagingSrc(prod, config.brand.appName);

  const statusPillHtml = prod.outOfStock
    ? `<span class="pd-status-pill oos">OUT OF STOCK</span>`
    : prod.isNew
    ? `<span class="pd-status-pill">NEW ARRIVAL</span>`
    : prod.isUpcoming
    ? `<span class="pd-status-pill upcoming">UPCOMING</span>`
    : `<span class="pd-status-pill">${esc(prod.division || config.brand.appName)}</span>`;

  const packagingGridHtml = isCustomer
    ? `
      <div class="pd-info-box" style="display:grid;grid-template-columns:repeat(2,1fr);gap:12px;">
        <div>
          <div style="font-size:11px;color:var(--text-muted);font-weight:600;">Packing</div>
          <div style="font-size:14.5px;font-weight:700;color:var(--text-primary);margin-top:2px;">${esc(prod.packing)}</div>
        </div>
        <div>
          <div style="font-size:11px;color:var(--text-muted);font-weight:600;">Form</div>
          <div style="font-size:14.5px;font-weight:700;color:var(--text-primary);margin-top:2px;">${esc(prod.form)}</div>
        </div>
        <div>
          <div style="font-size:11px;color:var(--text-muted);font-weight:600;">MRP</div>
          <div style="font-size:15.5px;font-weight:800;color:var(--text-primary);margin-top:2px;">${cur}${prod.mrp}</div>
        </div>
        <div>
          <div style="font-size:11px;color:var(--text-muted);font-weight:600;">${custType === 'net_rate' ? 'Net Rate' : 'PTR'}</div>
          <div style="font-size:15.5px;font-weight:800;color:var(--brand-primary);margin-top:2px;">${cur}${custType === 'net_rate' ? netPrice : ptrPrice}</div>
        </div>
        ${custType === 'scheme' ? `
          <div>
            <div style="font-size:11px;color:var(--text-muted);font-weight:600;">Scheme</div>
            <div style="font-size:14.5px;font-weight:800;color:var(--accent-green);margin-top:2px;">${esc(schemeLabel)}</div>
          </div>
        ` : ''}
        ${prod.division ? `
          <div>
            <div style="font-size:11px;color:var(--text-muted);font-weight:600;">Division</div>
            <div style="font-size:14.5px;font-weight:700;color:var(--text-primary);margin-top:2px;">${esc(prod.division)}</div>
          </div>
        ` : ''}
      </div>
    `
    : `
      <div class="pd-info-box" style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;">
        <div>
          <div style="font-size:11px;color:var(--text-muted);font-weight:600;">Packing</div>
          <div style="font-size:14px;font-weight:700;color:var(--text-primary);margin-top:2px;">${esc(prod.packing)}</div>
        </div>
        <div>
          <div style="font-size:11px;color:var(--text-muted);font-weight:600;">Form</div>
          <div style="font-size:14px;font-weight:700;color:var(--text-primary);margin-top:2px;">${esc(prod.form)}</div>
        </div>
        <div>
          <div style="font-size:11px;color:var(--text-muted);font-weight:600;">Division</div>
          <div style="font-size:14px;font-weight:700;color:var(--text-primary);margin-top:2px;">${esc(prod.division || '-')}</div>
        </div>
        <div>
          <div style="font-size:11px;color:var(--text-muted);font-weight:600;">MRP</div>
          <div style="font-size:15.5px;font-weight:800;color:var(--text-primary);margin-top:2px;">${cur}${prod.mrp}</div>
        </div>
        <div>
          <div style="font-size:11px;color:var(--text-muted);font-weight:600;">PTR</div>
          <div style="font-size:15.5px;font-weight:800;color:var(--accent-green);margin-top:2px;">${cur}${ptrPrice}</div>
        </div>
        <div>
          <div style="font-size:11px;color:var(--text-muted);font-weight:600;">Net Rate</div>
          <div style="font-size:15.5px;font-weight:800;color:var(--brand-primary);margin-top:2px;">${cur}${netPrice}</div>
        </div>
        <div>
          <div style="font-size:11px;color:var(--text-muted);font-weight:600;">Scheme</div>
          <div style="font-size:14px;font-weight:800;color:var(--brand-primary);margin-top:2px;">${esc(schemeLabel)}</div>
        </div>
        <div>
          <div style="font-size:11px;color:var(--text-muted);font-weight:600;">GST</div>
          <div style="font-size:14px;font-weight:700;color:var(--text-primary);margin-top:2px;">${prod.gst ?? 5}%</div>
        </div>
      </div>
    `;

  const footerPriceLabel = isCustomer
    ? (custType === 'net_rate' ? 'Net Rate' : 'PTR')
    : 'PTR';
  const footerPriceVal = isCustomer
    ? (custType === 'net_rate' ? `${cur}${netPrice}` : `${cur}${ptrPrice}`)
    : `${cur}${ptrPrice}`;
  const isPresentationMode = isCustomer && custType === 'presentation';
  let landscapePref = true;

  if (isPresentationMode) {
    const heartIconHtml = `<svg width="18" height="18" viewBox="0 0 24 24" fill="${isSaved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`;
    const specList = prod.specialities || [];
    const highlightsList = prod.highlights || [];

    fsRoot.innerHTML = `
      <div id="product-fullpage-view" class="product-fullpage-overlay pd-presentation-host pd-landscape-mode" role="dialog" aria-modal="true" aria-label="${esc(prod.brandName)}">
        <div class="pd-ls-stage">
          <div class="pd-ls-visual-pane">
            <div class="pd-ls-visual-top">
              <button type="button" id="pd-back-btn" class="pd-circle-btn" aria-label="Back to Products">
                ${icon('back', 19)}
              </button>
              <div class="pd-ls-visual-actions-portrait">
                <button type="button" id="pd-orient-btn-portrait" class="pd-ls-orient-pill" aria-label="Switch to Landscape" title="Switch to Landscape">
                  ${icon('rotate', 14)} <span>Landscape</span>
                </button>
                <button type="button" class="pd-circle-btn pd-save-trigger ${isSaved ? 'saved' : ''}" aria-label="Save favorite">
                  ${heartIconHtml}
                </button>
                <button type="button" class="pd-circle-btn pd-cart-trigger" aria-label="Open Cart">
                  ${icon('cart', 18)}
                  ${cartCount > 0 ? `<span class="pd-circle-badge pd-cart-badge-el">${cartCount}</span>` : ''}
                </button>
                <button type="button" class="pd-circle-btn pd-share-trigger" aria-label="Share product">
                  ${icon('share', 18)}
                </button>
              </div>
            </div>

            <div class="pd-ls-img-wrap" id="pd-open-hd-img" role="button" tabindex="0" aria-label="Open full image">
              <img src="${imgSrc}" alt="${esc(prod.brandName)}" />
            </div>

            <div class="pd-ls-brand-foot">
              <span>${esc(config.brand.appName)}</span>
              ${statusPillHtml}
            </div>
          </div>

          <div class="pd-ls-detail-pane">
            <div class="pd-ls-detail-top">
              <button type="button" id="pd-orient-btn" class="pd-ls-orient-pill" aria-label="Switch Orientation" title="Toggle Portrait / Landscape">
                ${icon('rotate', 14)} <span id="pd-orient-label">Portrait</span>
              </button>
              <div style="display:flex;align-items:center;gap:8px;">
                <button type="button" id="detail-save-btn" class="pd-circle-btn pd-save-trigger ${isSaved ? 'saved' : ''}" aria-label="Save favorite">
                  ${heartIconHtml}
                </button>
                <button type="button" id="pd-cart-btn" class="pd-circle-btn pd-cart-trigger" aria-label="Open Cart">
                  ${icon('cart', 18)}
                  ${cartCount > 0 ? `<span class="pd-circle-badge pd-cart-badge-el">${cartCount}</span>` : ''}
                </button>
                <button type="button" id="pd-share-btn" class="pd-circle-btn pd-share-trigger" aria-label="Share product">
                  ${icon('share', 18)}
                </button>
              </div>
            </div>

            <div class="pd-ls-scroll">
              <div>
                <h1 class="pd-ls-title">${esc(prod.brandName)}</h1>
                ${specList.length > 0 ? `
                  <div class="chip-list" style="margin-top:6px;">
                    ${specList.map((s) => `<span class="chip" style="padding:3px 9px;font-size:11px;">${esc(s)}</span>`).join('')}
                  </div>
                ` : ''}
              </div>

              <div class="pd-ls-comp-box">
                <div style="font-size:10px;font-weight:800;letter-spacing:0.08em;color:var(--brand-primary);text-transform:uppercase;margin-bottom:2px;">COMPOSITION</div>
                <div style="font-size:14px;font-weight:600;color:var(--text-primary);line-height:1.45;">${esc(prod.composition)}</div>
              </div>

              <div class="pd-ls-metrics">
                <div class="pd-ls-metric-tile">
                  <div style="font-size:10px;font-weight:700;color:var(--text-muted);text-transform:uppercase;">Packing</div>
                  <div style="font-size:13px;font-weight:700;color:var(--text-primary);margin-top:2px;">${esc(prod.packing)}</div>
                </div>
                <div class="pd-ls-metric-tile">
                  <div style="font-size:10px;font-weight:700;color:var(--text-muted);text-transform:uppercase;">Form</div>
                  <div style="font-size:13px;font-weight:700;color:var(--text-primary);margin-top:2px;">${esc(prod.form)}</div>
                </div>
                <div class="pd-ls-metric-tile">
                  <div style="font-size:10px;font-weight:700;color:var(--text-muted);text-transform:uppercase;">MRP</div>
                  <div style="font-size:14px;font-weight:800;color:var(--text-primary);margin-top:1px;">${cur}${prod.mrp}</div>
                </div>
                <div class="pd-ls-metric-tile" style="background:#EFF6FF;border-color:#BFDBFE;">
                  <div style="font-size:10px;font-weight:700;color:var(--brand-primary);text-transform:uppercase;">PTR</div>
                  <div style="font-size:14px;font-weight:800;color:var(--brand-primary);margin-top:1px;">${cur}${ptrPrice}</div>
                </div>
              </div>

              ${prod.indications ? `
                <div style="background:#F8FAFC;border:1px solid var(--border-subtle);border-radius:10px;padding:9px 12px;">
                  <div style="font-size:10px;font-weight:800;letter-spacing:0.07em;color:var(--brand-primary);text-transform:uppercase;margin-bottom:2px;">CLINICAL INDICATIONS</div>
                  <div style="font-size:12.5px;color:var(--text-primary);line-height:1.45;">${esc(prod.indications)}</div>
                </div>
              ` : ''}

              ${highlightsList.length > 0 ? `
                <div style="background:#F8FAFC;border:1px solid var(--border-subtle);border-radius:10px;padding:9px 12px;">
                  <div style="font-size:10px;font-weight:800;letter-spacing:0.07em;color:var(--brand-primary);text-transform:uppercase;margin-bottom:4px;">KEY HIGHLIGHTS</div>
                  <ul style="margin:0;padding-left:16px;font-size:12.5px;color:var(--text-secondary);display:flex;flex-direction:column;gap:3px;">
                    ${highlightsList.map((h) => `<li>${esc(h)}</li>`).join('')}
                  </ul>
                </div>
              ` : ''}
            </div>

            <footer class="pd-ls-footer">
              <div style="min-width:0;">
                <div style="font-size:10px;font-weight:700;color:var(--text-muted);text-transform:uppercase;">PTR</div>
                <div style="font-size:18px;font-weight:800;color:var(--brand-primary);line-height:1.15;">${esc(footerPriceVal)}</div>
              </div>
              ${prod.outOfStock
                ? `<button type="button" class="btn btn-secondary" disabled style="flex:1;max-width:260px;opacity:0.6;cursor:not-allowed;">Out of Stock</button>`
                : `<button type="button" class="btn btn-primary" id="detail-add-btn" style="flex:1;max-width:260px;">+ Add to Cart</button>`}
            </footer>
          </div>
        </div>
      </div>
    `;
  } else {
    fsRoot.innerHTML = `
      <div id="product-fullpage-view" class="product-fullpage-overlay" role="dialog" aria-modal="true" aria-label="${esc(prod.brandName)}">
        <div class="pd-fullpage-scroll">
          <div class="pd-hero-stage">
            <div class="pd-floating-topbar">
              <button type="button" id="pd-back-btn" class="pd-circle-btn" aria-label="Back to Products">
                ${icon('back', 19)}
              </button>
              <div style="display:flex;align-items:center;gap:8px;">
                <button type="button" id="detail-save-btn" class="pd-circle-btn ${isSaved ? 'saved' : ''}" aria-label="Save favorite">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="${isSaved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
                </button>
                <button type="button" id="pd-cart-btn" class="pd-circle-btn" aria-label="Open Cart">
                  ${icon('cart', 18)}
                  ${cartCount > 0 ? `<span class="pd-circle-badge" id="pd-cart-badge">${cartCount}</span>` : ''}
                </button>
                <button type="button" id="pd-share-btn" class="pd-circle-btn" aria-label="Share product">
                  ${icon('share', 18)}
                </button>
              </div>
            </div>

            <div class="pd-hero-img-wrap" id="pd-open-hd-img" role="button" tabindex="0" aria-label="Open full HD image">
              <img src="${imgSrc}" alt="${esc(prod.brandName)}" />
            </div>
          </div>

          <div class="pd-details-body">
            <div style="margin-bottom:10px;">${statusPillHtml}</div>
            <h1 style="margin:0 0 20px;font-size:24px;font-weight:800;line-height:1.22;color:var(--text-primary);letter-spacing:-0.01em;">${esc(prod.brandName)}</h1>

            <div class="pd-section-label">COMPOSITION</div>
            <div class="pd-info-box" style="font-size:14.5px;font-style:italic;color:var(--text-secondary);line-height:1.55;">
              ${esc(prod.composition)}
            </div>

            <div class="pd-section-label">PACKAGING DETAILS</div>
            ${packagingGridHtml}

            ${prod.indications ? `
              <div class="pd-section-label">CLINICAL INDICATIONS</div>
              <div class="pd-info-box" style="font-size:13.5px;color:var(--text-primary);line-height:1.5;">
                ${esc(prod.indications)}
              </div>
            ` : ''}

            ${(prod.highlights || []).length > 0 ? `
              <div class="pd-section-label">KEY HIGHLIGHTS</div>
              <div class="pd-info-box">
                <ul style="margin:0;padding-left:18px;font-size:13.5px;color:var(--text-secondary);display:flex;flex-direction:column;gap:5px;">
                  ${prod.highlights.map((h) => `<li>${esc(h)}</li>`).join('')}
                </ul>
              </div>
            ` : ''}

            ${(prod.specialities || []).length > 0 ? `
              <div class="pd-section-label">SPECIALITY</div>
              <div class="chip-list">
                ${prod.specialities.map((s) => `<span class="chip" style="padding:5px 11px;font-size:11.5px;">${esc(s)}</span>`).join('')}
              </div>
            ` : ''}
          </div>
        </div>

        <footer class="pd-fullpage-footer">
          <div class="pd-fullpage-footer-inner">
            <div style="min-width:0;">
              <div style="font-size:10.5px;font-weight:700;color:var(--text-muted);text-transform:uppercase;">${esc(footerPriceLabel)}</div>
              <div style="font-size:18px;font-weight:800;color:var(--brand-primary);line-height:1.15;">${esc(footerPriceVal)}</div>
            </div>
            ${prod.outOfStock
              ? `<button type="button" class="btn btn-secondary" disabled style="flex:1;opacity:0.6;cursor:not-allowed;">Out of Stock</button>`
              : `<button type="button" class="btn btn-primary" id="detail-add-btn" style="flex:1;">+ Add to Cart</button>`}
          </div>
        </footer>
      </div>
    `;
  }

  const pageOverlay = document.getElementById('product-fullpage-view');
  const syncLandscapePresentation = () => {
    if (!isPresentationMode || !pageOverlay) return;
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = document.documentElement.clientHeight || window.innerHeight;
    const isNaturalLandscape = vw >= vh;
    const orientBtn = document.getElementById('pd-orient-btn');
    const orientBtnPortrait = document.getElementById('pd-orient-btn-portrait');

    if (landscapePref) {
      pageOverlay.classList.add('pd-landscape-mode');
      if (!isNaturalLandscape) {
        pageOverlay.classList.add('pd-is-rotated');
        pageOverlay.style.setProperty('--pd-rot-w', `${vh}px`);
        pageOverlay.style.setProperty('--pd-rot-h', `${vw}px`);
      } else {
        pageOverlay.classList.remove('pd-is-rotated');
        pageOverlay.style.removeProperty('--pd-rot-w');
        pageOverlay.style.removeProperty('--pd-rot-h');
      }
      if (orientBtn) orientBtn.style.display = isNaturalLandscape ? 'none' : 'inline-flex';
      if (orientBtnPortrait) orientBtnPortrait.style.display = 'none';
    } else {
      pageOverlay.classList.remove('pd-landscape-mode', 'pd-is-rotated');
      pageOverlay.style.removeProperty('--pd-rot-w');
      pageOverlay.style.removeProperty('--pd-rot-h');
      if (orientBtn) orientBtn.style.display = 'none';
      if (orientBtnPortrait) orientBtnPortrait.style.display = isNaturalLandscape ? 'none' : 'inline-flex';
    }
  };

  if (isPresentationMode) {
    syncLandscapePresentation();
    window.addEventListener('resize', syncLandscapePresentation);
    window.addEventListener('orientationchange', syncLandscapePresentation);
    try {
      if (window.screen?.orientation?.lock) {
        window.screen.orientation.lock('landscape').catch(() => {});
      }
    } catch {}
  }

  const unsubCart = store.subscribe((nextState) => {
    const count = nextState.cart?.length || 0;
    const cartTriggers = pageOverlay ? pageOverlay.querySelectorAll('#pd-cart-btn, .pd-cart-trigger') : [];
    cartTriggers.forEach((cartBtn) => {
      let badge = cartBtn.querySelector('.pd-circle-badge');
      if (count > 0) {
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'pd-circle-badge';
          cartBtn.appendChild(badge);
        }
        badge.textContent = String(count);
      } else if (badge) {
        badge.remove();
      }
    });
  });

  const closeFullPageDom = () => {
    unsubCart();
    window.removeEventListener('keydown', onPageKeyDown);
    if (isPresentationMode) {
      window.removeEventListener('resize', syncLandscapePresentation);
      window.removeEventListener('orientationchange', syncLandscapePresentation);
      try {
        if (window.screen?.orientation?.unlock) window.screen.orientation.unlock();
      } catch {}
    }
    if (typeof activeImageViewerDomClose === 'function') activeImageViewerDomClose();
    if (activeFullPageClose === closeFullPage) activeFullPageClose = null;
    fsRoot.innerHTML = '';
  };
  const closeFullPage = () => {
    removeBackLayer('hd-image');
    removeBackLayer('product-fullpage');
    closeFullPageDom();
  };
  activeFullPageClose = closeFullPage;
  pushBackLayer('product-fullpage', () => {
    removeBackLayer('hd-image');
    closeFullPageDom();
  });

  const onPageKeyDown = (e) => {
    if (document.getElementById('hd-image-viewer')) return;
    if (document.getElementById('modal-root')?.classList.contains('open')) return;
    if (e.key === 'Escape') closeFullPage();
  };
  window.addEventListener('keydown', onPageKeyDown);

  document.getElementById('pd-back-btn')?.addEventListener('click', closeFullPage);

  const toggleOrientationPref = () => {
    landscapePref = !landscapePref;
    syncLandscapePresentation();
  };
  document.getElementById('pd-orient-btn')?.addEventListener('click', toggleOrientationPref);
  document.getElementById('pd-orient-btn-portrait')?.addEventListener('click', toggleOrientationPref);

  pageOverlay?.querySelectorAll('#pd-cart-btn, .pd-cart-trigger').forEach((btn) => {
    btn.addEventListener('click', openCartModal);
  });

  pageOverlay?.querySelectorAll('#pd-share-btn, .pd-share-trigger').forEach((btn) => {
    btn.addEventListener('click', () => {
      shareProductWithImage({ prod, imgSrc, config, isCustomer, custType, cur, ptrPrice, netPrice, schemeLabel });
    });
  });

  const openHd = () => {
    openFullImageViewer({
      src: imgSrc,
      title: prod.brandName,
      rotateLandscape: Boolean(isPresentationMode && landscapePref)
    });
  };

  const heroWrap = document.getElementById('pd-open-hd-img');
  heroWrap?.addEventListener('click', openHd);
  heroWrap?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openHd();
    }
  });

  pageOverlay?.querySelectorAll('#detail-save-btn, .pd-save-trigger').forEach((saveBtn) => {
    saveBtn.addEventListener('click', () => {
      const nowSaved = store.toggleSavedProduct(prod.id);
      pageOverlay?.querySelectorAll('#detail-save-btn, .pd-save-trigger').forEach((b) => {
        b.classList.toggle('saved', nowSaved);
        const svg = b.querySelector('svg');
        if (svg) svg.setAttribute('fill', nowSaved ? 'currentColor' : 'none');
      });
      showToast(nowSaved ? 'Saved to favorites' : 'Removed from saved items', 'info');
    });
  });

  document.getElementById('detail-add-btn')?.addEventListener('click', () => {
    openQuantityModal(prod.id);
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
    const isSchemeMode = isCustomer ? state.customerType === 'scheme' : state.adminPriceMode === 'ptr_scheme';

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
            if (typeof activeFullPageClose === 'function') activeFullPageClose();
            else document.getElementById('product-fullpage-view')?.remove();
            closeModal();
            store.navigate('products');
          });
        }
      });
      return;
    }

    const rowsHtml = state.cart
      .map((entry, idx) => {
        const p = state.products.find((pr) => pr.id === entry.productId);
        if (!p) return '';
        const itemScheme = entry.scheme || (isSchemeMode ? (p.scheme || '10+10') : '');

        return `
          <div class="cart-item-row" style="display:flex;gap:10px;align-items:center;padding:11px 12px;border:1px solid var(--border-subtle);border-radius:14px;margin-bottom:10px;background:#FFFFFF;">
            <span style="min-width:22px;height:22px;border-radius:50%;background:#F1F5F9;color:#111827;font-size:11.5px;font-weight:800;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${idx + 1}</span>
            <img src="${getProductPackagingSrc(p, config.brand.appName)}" alt="" style="width:48px;height:48px;object-fit:contain;background:#F8FAFC;border-radius:10px;padding:3px;flex-shrink:0;" />
            <div style="flex:1;min-width:0;">
              <div style="font-size:13.5px;font-weight:700;">${esc(p.brandName)}</div>
              <div style="font-size:11.5px;color:var(--text-muted);">${esc(p.packing)}</div>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:6px;">
                <div style="display:inline-flex;align-items:center;border:1px solid var(--border-subtle);border-radius:8px;overflow:hidden;background:#F8FAFC;">
                  <button type="button" class="cart-qty-dec" data-idx="${idx}" aria-label="Decrease quantity" style="width:26px;height:26px;border:none;background:transparent;font-size:15px;font-weight:700;color:var(--text-primary);cursor:pointer;">−</button>
                  <span class="cart-qty-val" style="padding:0 8px;font-size:11.5px;font-weight:700;color:var(--text-primary);">${entry.qty} ${esc(entry.unitType)}</span>
                  <button type="button" class="cart-qty-inc" data-idx="${idx}" aria-label="Increase quantity" style="width:26px;height:26px;border:none;background:transparent;font-size:15px;font-weight:700;color:var(--text-primary);cursor:pointer;">+</button>
                </div>
                ${itemScheme ? `<span class="badge badge-new cart-scheme-badge" style="font-size:10.5px;font-weight:800;">Scheme ${esc(itemScheme)} × ${entry.qty}</span>` : ''}
              </div>
            </div>
            <button type="button" class="btn btn-sm btn-danger cart-remove-btn" data-idx="${idx}" data-qty="${entry.qty}" aria-label="Remove" style="padding:7px 9px;flex-shrink:0;">
              ${icon('trash', 15)}
            </button>
          </div>
        `;
      })
      .join('');

    const productCount = state.cart.length;
    openModal({
      title: `Shopping Cart (${productCount} product${productCount === 1 ? '' : 's'})`,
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
      `,
      footer: `
        <button type="button" class="btn btn-primary btn-full" id="cart-checkout-btn">
          PLACE ORDER
        </button>
      `,
      onMount: () => {
        document.getElementById('cart-clear-btn')?.addEventListener('click', () => {
          store.clearCart();
          showToast('Cart cleared', 'info');
          renderCartContent();
        });
        const bindCartRowEvents = () => {
          document.querySelectorAll('.cart-qty-dec').forEach((btn) => {
            btn.addEventListener('click', () => {
              const idx = Number(btn.dataset.idx);
              const cur = store.getState().cart[idx];
              if (!cur) return;
              if (cur.qty <= 1) {
                store.updateCartItemQty(idx, -1);
                renderCartContent();
                return;
              }
              store.updateCartItemQty(idx, -1);
              const updated = store.getState().cart[idx];
              const row = btn.closest('.cart-item-row');
              if (row && updated) {
                const qtySpan = row.querySelector('.cart-qty-val');
                if (qtySpan) qtySpan.textContent = `${updated.qty} ${updated.unitType}`;
                const schemeBadge = row.querySelector('.cart-scheme-badge');
                if (schemeBadge) schemeBadge.textContent = `Scheme ${updated.scheme || '10+10'} × ${updated.qty}`;
              }
            });
          });
          document.querySelectorAll('.cart-qty-inc').forEach((btn) => {
            btn.addEventListener('click', () => {
              const idx = Number(btn.dataset.idx);
              store.updateCartItemQty(idx, 1);
              const updated = store.getState().cart[idx];
              const row = btn.closest('.cart-item-row');
              if (row && updated) {
                const qtySpan = row.querySelector('.cart-qty-val');
                if (qtySpan) qtySpan.textContent = `${updated.qty} ${updated.unitType}`;
                const schemeBadge = row.querySelector('.cart-scheme-badge');
                if (schemeBadge) schemeBadge.textContent = `Scheme ${updated.scheme || '10+10'} × ${updated.qty}`;
              }
            });
          });
          document.querySelectorAll('.cart-remove-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
              store.updateCartItemQty(Number(btn.dataset.idx), -Number(btn.dataset.qty || 9999));
              showToast('Removed from cart', 'info');
              renderCartContent();
            });
          });
        };
        bindCartRowEvents();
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
          const curState = store.getState();
          if (typeof activeFullPageClose === 'function') activeFullPageClose();
          else document.getElementById('product-fullpage-view')?.remove();
          closeModal();
          const order = store.submitOrder(note, deliveryDate);
          if (order) {
            const partyName = curState.user?.designation && curState.user.designation !== 'Registered Pharmacy Partner'
              ? `${curState.user.name} (${curState.user.designation})`
              : (curState.user?.name || 'Customer');
            const rows = (order.items || []).map((it, i) => {
              const no = String(i + 1).padEnd(2, ' ');
              const name = `${it.brandName}${it.packing ? ` (${it.packing})` : ''}`.slice(0, 22).padEnd(22, ' ');
              const qty = `${it.qty} ${it.unitType || 'Box'}${it.scheme ? ` [${it.scheme}]` : ''}`;
              return `${no} | ${name} | ${qty}`;
            });
            const tableBlock = [
              '```',
              'No | Product                | Qty',
              '---+------------------------+--------',
              ...rows,
              '```'
            ].join('\n');
            const waText = [
              `*New Order*`,
              `Order ID: ${order.id}`,
              `Party: ${partyName}`,
              `Delivery: ${deliveryDate}`,
              '',
              tableBlock,
              note ? `\nNote: ${note}` : ''
            ].filter(Boolean).join('\n');
            const waUrl = `https://wa.me/918884743043?text=${encodeURIComponent(waText)}`;

            openModal({
              title: 'Order Placed',
              content: `
                <div style="text-align:center;padding:6px 0 12px;">
                  <div style="font-size:14px;font-weight:700;color:var(--text-primary);margin-bottom:4px;">Order ${esc(order.id)} Confirmed</div>
                  <div style="font-size:12.5px;color:var(--text-muted);">Saved in app (${esc(deliveryDate)}). Send order details directly on WhatsApp?</div>
                </div>
                <div style="display:flex;flex-direction:column;gap:8px;">
                  <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-full" style="background:#25D366;border-color:#25D366;text-decoration:none;text-align:center;">
                    Send Order on WhatsApp
                  </a>
                  <button type="button" id="order-done-close" class="btn btn-full" style="background:linear-gradient(180deg,rgba(255,255,255,0.18) 0%,rgba(255,255,255,0.08) 100%);backdrop-filter:blur(14px) saturate(160%);-webkit-backdrop-filter:blur(14px) saturate(160%);border:1px solid rgba(255,255,255,0.65);box-shadow:0 8px 28px rgba(15,23,42,0.06),inset 0 1px 0 rgba(255,255,255,0.85);color:var(--text-primary);font-weight:600;">Exit</button>
                </div>
              `,
              onMount: () => {
                document.getElementById('order-done-close')?.addEventListener('click', closeModal);
              }
            });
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
function getFavoriteProducts(state) {
  const isAdmin = state.userRole === 'admin';
  const savedIds = state.savedProductIds || [];
  const savedSet = new Set(savedIds);
  const qtyByProd = {};

  if (!isAdmin) {
    const userPhone = (state.user?.phone || '').replace(/\D/g, '').slice(-10);
    const relevantOrders = (state.orders || []).filter(
      (o) =>
        o.customerId === state.currentCustomerId ||
        (o.customerPhone && o.customerPhone.replace(/\D/g, '').slice(-10) === userPhone)
    );
    relevantOrders.forEach((o) => {
      (o.items || []).forEach((it) => {
        qtyByProd[it.productId] = (qtyByProd[it.productId] || 0) + Number(it.qty || 0);
        savedSet.add(it.productId);
      });
    });
  }

  return (state.products || [])
    .filter((p) => savedSet.has(p.id))
    .sort((a, b) => {
      const aHeart = savedIds.includes(a.id) ? 1 : 0;
      const bHeart = savedIds.includes(b.id) ? 1 : 0;
      if (aHeart !== bHeart) return bHeart - aHeart;
      return (qtyByProd[b.id] || 0) - (qtyByProd[a.id] || 0);
    });
}

function sideMenuRow({
  id = '',
  cls = '',
  attrs = '',
  iconName,
  iconBg = '#EFF6FF',
  iconColor = 'var(--brand-primary)',
  label,
  sublabel = '',
  rightHtml = '',
  last = false
}) {
  return `
    <button type="button" ${id ? `id="${id}"` : ''} ${cls ? `class="${cls}"` : ''} ${attrs} style="width:100%;padding:11px 6px;text-align:left;background:transparent;border:none;${last ? '' : 'border-bottom:1px solid var(--border-subtle);'}border-radius:0;font-size:13.5px;font-weight:600;color:var(--text-primary);display:flex;align-items:center;justify-content:space-between;gap:10px;cursor:pointer;">
      <span style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
        <span style="width:28px;height:28px;border-radius:8px;background:${iconBg};color:${iconColor};display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">
          ${icon(iconName, 15)}
        </span>
        <span style="min-width:0;">
          <span style="display:block;font-weight:600;line-height:1.25;">${label}</span>
          ${sublabel ? `<span style="display:block;font-size:11px;font-weight:500;color:var(--text-muted);margin-top:2px;">${sublabel}</span>` : ''}
        </span>
      </span>
      <span style="color:var(--text-muted);display:inline-flex;align-items:center;flex-shrink:0;">${rightHtml || icon('chevronRight', 15)}</span>
    </button>
  `;
}

export function openProfileDrawer() {
  const state = store.getState();
  const config = store.getConfig();
  const isAdmin = state.userRole === 'admin';
  const favCount = getFavoriteProducts(state).length;
  const displayName = getDisplayUserName(state, config);
  const displayPhone = state.user?.viaPin ? 'PIN Login' : (state.user?.phone || '');
  const initials = (displayName || 'SP').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

  const badgeText = isAdmin ? (config.brand.shortCode || 'AD') : initials;

  openModal({
    title: isAdmin ? 'Admin' : 'Account',
    drawerRight: true,
    content: `
      <div style="padding:4px 0 12px;margin-bottom:6px;border-bottom:1px solid var(--border-subtle);display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <div style="min-width:0;">
          <div style="font-size:14.5px;font-weight:700;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(displayName)}</div>
          ${displayPhone ? `<div style="font-size:12px;color:var(--text-muted);margin-top:2px;">${esc(displayPhone)}</div>` : ''}
        </div>
        ${isAdmin ? `<span class="badge" style="background:#EFF6FF;color:#1D4ED8;font-size:10.5px;font-weight:700;flex-shrink:0;">Admin</span>` : ''}
      </div>

      <div style="display:flex;flex-direction:column;">
        ${isAdmin ? `
          ${sideMenuRow({ id: 'prof-customers-btn', iconName: 'users', iconBg: '#EFF6FF', iconColor: '#1D4ED8', label: 'Customers' })}
          ${sideMenuRow({ id: 'prof-saved-btn', iconName: 'heart', iconBg: '#FFF1F2', iconColor: '#E11D48', label: `Favorites (${favCount})` })}
          ${sideMenuRow({ id: 'prof-demo-btn', iconName: 'eye', iconBg: '#F5F3FF', iconColor: '#7C3AED', label: 'Demo' })}
          ${sideMenuRow({ id: 'prof-pdf-btn', iconName: 'download', iconBg: '#ECFDF5', iconColor: '#059669', label: 'Download' })}
          ${sideMenuRow({ id: 'prof-settings-btn', iconName: 'sliders', iconBg: '#FFFBEB', iconColor: '#D97706', label: 'Settings' })}
        ` : `
          ${sideMenuRow({ id: 'prof-saved-btn', iconName: 'heart', iconBg: '#FFF1F2', iconColor: '#E11D48', label: `Favorites (${favCount})` })}
          ${sideMenuRow({ id: 'prof-theme-btn', iconName: 'palette', iconBg: '#F5F3FF', iconColor: '#7C3AED', label: 'Theme' })}
        `}
        ${sideMenuRow({ id: 'prof-contact-btn', iconName: 'phone', iconBg: '#F0F9FF', iconColor: '#0284C7', label: 'Contact Us', last: true })}

        <button type="button" id="prof-logout-btn" style="width:100%;margin-top:18px;padding:11px;border-radius:10px;border:1px solid #FECACA;background:#FEF2F2;color:#DC2626;font-size:13px;font-weight:600;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:7px;">
          ${icon('logout', 15)} Logout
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
      document.getElementById('prof-demo-btn')?.addEventListener('click', openDemoPreviewModal);
      document.getElementById('prof-pdf-btn')?.addEventListener('click', openAdminPdfModal);
      document.getElementById('prof-settings-btn')?.addEventListener('click', openSettingsModal);
      document.getElementById('prof-contact-btn')?.addEventListener('click', openContactUsModal);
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
        if (navigator.vibrate) navigator.vibrate([40, 30, 40]);
        openModal({
          title: '',
          content: `
            <style>
              @keyframes logoutShake {
                0%, 100% { transform: translateX(0); }
                20% { transform: translateX(-6px) rotate(-1deg); }
                40% { transform: translateX(6px) rotate(1deg); }
                60% { transform: translateX(-4px); }
                80% { transform: translateX(4px); }
              }
              .logout-shake-wrap {
                animation: logoutShake 0.42s ease-in-out;
                text-align: center;
                padding: 8px 4px 4px;
              }
            </style>
            <div class="logout-shake-wrap">
              <div style="width:52px;height:52px;border-radius:50%;background:#FEE2E2;color:#DC2626;display:inline-flex;align-items:center;justify-content:center;margin-bottom:12px;">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
              </div>
              <div style="font-size:16px;font-weight:700;color:var(--text-primary);margin-bottom:4px;">Confirm Logout</div>
              <p style="margin:0;font-size:13px;color:var(--text-muted);">Are you sure you want to sign out of your account?</p>
            </div>
          `,
          footer: `
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <button type="button" class="btn btn-secondary" id="logout-cancel-btn">Stay</button>
              <button type="button" class="btn btn-danger" id="logout-confirm-btn">Yes, Logout</button>
            </div>
          `,
          onMount: () => {
            document.getElementById('logout-cancel-btn')?.addEventListener('click', () => {
              openProfileDrawer();
            });
            document.getElementById('logout-confirm-btn')?.addEventListener('click', () => {
              if (navigator.vibrate) navigator.vibrate(25);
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
      const applyThemeChoice = (themeObj) => {
        if (store.getState().userRole === 'customer') {
          try { localStorage.setItem('situs_customer_theme', JSON.stringify(themeObj)); } catch {}
        }
        store.updateConfigOverrides({ theme: themeObj });
      };
      document.querySelectorAll('.theme-color-pick').forEach((btn) => {
        btn.addEventListener('click', () => {
          applyThemeChoice({
            primaryColor: btn.dataset.p,
            primaryLight: btn.dataset.l,
            primaryDark: btn.dataset.d,
            pageBg: btn.dataset.bg || '#F4F6F9'
          });
          showToast('Theme color updated!', 'success');
          openThemeModal();
        });
      });
      document.getElementById('theme-custom-color-input')?.addEventListener('input', (e) => {
        const hex = e.target.value;
        applyThemeChoice({
          primaryColor: hex,
          primaryLight: hex,
          primaryDark: hex,
          pageBg: '#F4F7FC'
        });
      });
      document.querySelectorAll('.theme-bg-pick').forEach((btn) => {
        btn.addEventListener('click', () => {
          const bt = bgThemes[Number(btn.dataset.idx)];
          applyThemeChoice({
            bgPattern: bt.pattern,
            primaryColor: bt.p,
            primaryLight: bt.l,
            primaryDark: bt.d,
            pageBg: bt.bg
          });
          showToast(`${bt.name} applied!`, 'success');
          openThemeModal();
        });
      });
    }
  });
}

function openDemoPreviewModal() {
  openModal({
    title: 'Demo Mode',
    drawerRight: true,
    content: `
      <div style="display:flex;flex-direction:column;">
        ${sideMenuRow({ cls: 'demo-type-btn', attrs: 'data-type="presentation" data-label="Demo Presentation"', iconName: 'presentation', iconBg: '#EFF6FF', iconColor: '#1D4ED8', label: 'Presentation (PTR + MRP)' })}
        ${sideMenuRow({ cls: 'demo-type-btn', attrs: 'data-type="scheme" data-label="Demo Scheme"', iconName: 'tag', iconBg: '#ECFDF5', iconColor: '#059669', label: 'Scheme (10+10 + PTR + MRP)' })}
        ${sideMenuRow({ cls: 'demo-type-btn', attrs: 'data-type="net_rate" data-label="Demo Net Rate"', iconName: 'box', iconBg: '#FFFBEB', iconColor: '#D97706', label: 'Net Rate (Net Rate + MRP)', last: true })}
      </div>
    `,
    onMount: () => {
      document.querySelectorAll('.demo-type-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const type = btn.dataset.type;
          const label = btn.dataset.label;
          closeModal();
          store.setState({
            userRole: 'customer',
            customerType: type,
            adminImpersonating: true,
            activeTab: 'products',
            activeSubScreen: null,
            user: {
              ...store.getState().user,
              name: label,
              designation: 'Demo Partner'
            }
          });
          showToast(`Previewing ${label} (tap ← Admin to return)`, 'info', 3000);
        });
      });
    }
  });
}

function openAdminPdfModal() {
  const state = store.getState();
  if (state.userRole !== 'admin') return;
  const config = store.getConfig();
  const products = state.products || [];
  const divSet = new Set(config.divisions || []);
  products.forEach((p) => {
    if (p.division) divSet.add(p.division);
  });
  const divisions = Array.from(divSet);

  const dlBadge = `<span style="color:var(--brand-primary);display:inline-flex;">${icon('download', 16)}</span>`;

  openModal({
    title: 'Download',
    drawerRight: true,
    content: `
      <div class="form-group" style="margin-bottom:12px;">
        <label class="form-label" for="admin-pdf-division" style="font-size:12px;">Division</label>
        <select id="admin-pdf-division" class="form-control" style="font-size:13px;padding:8px 10px;">
          <option value="all">All Divisions</option>
          ${divisions.map((d) => `<option value="${esc(d)}">${esc(d)}</option>`).join('')}
        </select>
      </div>
      <div style="display:flex;flex-direction:column;">
        ${sideMenuRow({
          cls: 'admin-pdf-dl-btn',
          attrs: 'data-mode="ptr"',
          iconName: 'document',
          iconBg: '#EFF6FF',
          iconColor: '#1D4ED8',
          label: 'PTR List',
          sublabel: 'Brand, Packing, PTR & MRP',
          rightHtml: dlBadge
        })}
        ${sideMenuRow({
          cls: 'admin-pdf-dl-btn',
          attrs: 'data-mode="net_rate"',
          iconName: 'box',
          iconBg: '#ECFDF5',
          iconColor: '#059669',
          label: 'Net Rate List',
          sublabel: 'Brand, Packing, Net Rate & MRP',
          rightHtml: dlBadge
        })}
        ${sideMenuRow({
          cls: 'admin-pdf-dl-btn',
          attrs: 'data-mode="scheme"',
          iconName: 'tag',
          iconBg: '#FFFBEB',
          iconColor: '#D97706',
          label: 'Scheme List',
          sublabel: 'Brand, PTR, Scheme & MRP',
          rightHtml: dlBadge,
          last: true
        })}
      </div>
    `,
    footer: `<button type="button" class="btn btn-outline btn-full" id="admin-pdf-back-btn">Back</button>`,
    onMount: () => {
      document.getElementById('admin-pdf-back-btn')?.addEventListener('click', openProfileDrawer);
      document.querySelectorAll('.admin-pdf-dl-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const mode = btn.dataset.mode;
          const divVal = document.getElementById('admin-pdf-division')?.value || 'all';
          const list = divVal === 'all'
            ? products
            : products.filter((p) => p.division === divVal);

          if (list.length === 0) {
            showToast('No products found for selected division', 'error');
            return;
          }

          const titles = {
            ptr: 'PTR Price List',
            net_rate: 'Net Rate Price List',
            scheme: 'Scheme List'
          };
          const slugDiv = divVal === 'all' ? 'all' : divVal.toLowerCase().replace(/[^a-z0-9]+/g, '-');
          const slugMode = mode === 'net_rate' ? 'net-rate' : mode;
          const filename = `situs-${slugMode}-list-${slugDiv}.pdf`;
          const docTitle = divVal === 'all'
            ? `${titles[mode] || 'Price List'}`
            : `${divVal} — ${titles[mode] || 'Price List'}`;

          btn.disabled = true;
          showToast(`Generating ${titles[mode] || 'PDF'}...`, 'info', 2000);
          try {
            const canvases = await renderPriceListCanvases({
              products: list,
              title: docTitle,
              config,
              mode
            });
            const blob = canvasesToPdfBlob(canvases);
            triggerBlobDownload(blob, filename);
            showToast(`Downloaded ${filename}`, 'success');
          } catch (err) {
            console.error(err);
            showToast('Could not generate PDF', 'error');
          } finally {
            btn.disabled = false;
          }
        });
      });
    }
  });
}

function openSettingsModal() {
  openModal({
    title: 'Settings',
    drawerRight: true,
    content: `
      <div style="display:flex;flex-direction:column;">
        ${sideMenuRow({ id: 'set-catalog-btn', iconName: 'box', iconBg: '#EFF6FF', iconColor: '#1D4ED8', label: 'Manage Catalog' })}
        ${sideMenuRow({ id: 'set-banners-btn', iconName: 'presentation', iconBg: '#ECFDF5', iconColor: '#059669', label: 'Banners' })}
        ${sideMenuRow({ id: 'set-theme-btn', iconName: 'palette', iconBg: '#F5F3FF', iconColor: '#7C3AED', label: 'Theme', last: true })}
      </div>
    `,
    onMount: () => {
      document.getElementById('set-catalog-btn')?.addEventListener('click', () => {
        closeModal();
        store.navigate('about', 'customizer:catalog');
      });
      document.getElementById('set-banners-btn')?.addEventListener('click', () => {
        closeModal();
        store.navigate('about', 'customizer:home');
      });
      document.getElementById('set-theme-btn')?.addEventListener('click', openThemeModal);
    }
  });
}

function openContactUsModal() {
  const mapUrl = 'https://maps.google.com/?q=SSK+Residency,+Vinayaka+Layout,+Kadugodi,+Bengaluru,+Karnataka+560067';
  const circleStyle = 'width:48px;height:48px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;color:#fff;box-shadow:0 4px 12px rgba(0,0,0,0.12);transition:transform 0.15s ease;';
  const itemWrap = 'display:flex;flex-direction:column;align-items:center;gap:6px;text-decoration:none;color:var(--text-primary);font-size:11px;font-weight:600;';

  openModal({
    title: 'Contact Us',
    content: `
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:18px 10px;padding:10px 4px;">
        <a href="tel:+918884743043" style="${itemWrap}">
          <span style="${circleStyle}background:#2563EB;">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
          </span>
          <span>Call</span>
        </a>
        <a href="https://wa.me/918884743043" target="_blank" rel="noopener noreferrer" style="${itemWrap}">
          <span style="${circleStyle}background:#25D366;">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
          </span>
          <span>WhatsApp</span>
        </a>
        <a href="mailto:situspharmaceuticals@gmail.com" style="${itemWrap}">
          <span style="${circleStyle}background:#D97706;">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
          </span>
          <span>Email</span>
        </a>
        <a href="${mapUrl}" target="_blank" rel="noopener noreferrer" style="${itemWrap}">
          <span style="${circleStyle}background:#EA4335;">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
          </span>
          <span>Map</span>
        </a>
        <a href="https://situspharma.online" target="_blank" rel="noopener noreferrer" style="${itemWrap}">
          <span style="${circleStyle}background:#0F172A;">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
          </span>
          <span>Website</span>
        </a>
        <a href="https://instagram.com/situspharma" target="_blank" rel="noopener noreferrer" style="${itemWrap}">
          <span style="${circleStyle}background:linear-gradient(45deg,#F58529,#DD2A7B,#8134AF,#515BD4);">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/></svg>
          </span>
          <span>Instagram</span>
        </a>
      </div>
    `
  });
}

async function imageSrcToPngBlob(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = Math.max(img.naturalWidth || 0, 900);
        const h = img.naturalHeight && img.naturalWidth
          ? Math.round((w * img.naturalHeight) / img.naturalWidth)
          : 840;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob((blob) => resolve(blob), 'image/png');
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function shareProductWithImage({ prod, imgSrc, config, isCustomer, custType, cur, ptrPrice, netPrice, schemeLabel }) {
  const rateLine = isCustomer
    ? (custType === 'net_rate'
        ? `MRP: ${cur}${prod.mrp} | Net Rate: ${cur}${netPrice}`
        : custType === 'scheme'
        ? `MRP: ${cur}${prod.mrp} | PTR: ${cur}${ptrPrice} | Scheme: ${schemeLabel}`
        : `MRP: ${cur}${prod.mrp} | PTR: ${cur}${ptrPrice}`)
    : `MRP: ${cur}${prod.mrp} | PTR: ${cur}${ptrPrice} | Net Rate: ${cur}${netPrice} | Scheme: ${schemeLabel}`;

  const lines = [
    `*${prod.brandName}*`,
    `Composition: ${prod.composition}`,
    `Packing: ${prod.packing || '-'} | Form: ${prod.form || '-'}`,
    prod.division ? `Division: ${prod.division}` : '',
    rateLine,
    prod.indications ? `Indications: ${prod.indications}` : '',
    '',
    `${config.brand.appName} • https://situspharma.online`
  ].filter(Boolean);
  const shareText = lines.join('\n');

  const pngBlob = await imageSrcToPngBlob(imgSrc);
  const safeName = String(prod.brandName || 'product').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const fileName = `${safeName}.png`;
  const shareFile = pngBlob ? new File([pngBlob], fileName, { type: 'image/png' }) : null;

  if (shareFile && navigator.canShare && navigator.canShare({ files: [shareFile] })) {
    try {
      await navigator.share({
        title: prod.brandName,
        text: shareText,
        files: [shareFile]
      });
      return;
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
  }

  const waUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
  openModal({
    title: `Share ${prod.brandName}`,
    content: `
      <div style="display:flex;gap:12px;align-items:center;padding:12px;background:var(--bg-input,#F8FAFC);border:1px solid var(--border-subtle);border-radius:12px;margin-bottom:12px;">
        <img src="${imgSrc}" alt="${esc(prod.brandName)}" style="width:68px;height:68px;object-fit:contain;background:#FFFFFF;border-radius:10px;padding:4px;border:1px solid var(--border-subtle);flex-shrink:0;" />
        <div style="min-width:0;font-size:12px;color:var(--text-secondary);line-height:1.45;">
          <div style="font-size:14px;font-weight:800;color:var(--text-primary);margin-bottom:2px;">${esc(prod.brandName)}</div>
          <div>${esc(prod.composition)}</div>
          <div style="font-weight:700;color:var(--brand-primary);margin-top:3px;">${esc(rateLine)}</div>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${navigator.share ? `<button type="button" id="share-native-btn" class="btn btn-primary btn-full">${icon('share', 16)} Share to Apps</button>` : ''}
        <a href="${waUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-full" style="background:#25D366;border-color:#25D366;text-decoration:none;text-align:center;">
          ${icon('whatsapp', 16)} Share Details on WhatsApp
        </a>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
          <button type="button" id="share-copy-text-btn" class="btn btn-secondary">Copy Details</button>
          <button type="button" id="share-dl-img-btn" class="btn btn-outline">${icon('download', 15)} Save Image</button>
        </div>
        ${pngBlob && window.ClipboardItem ? `<button type="button" id="share-copy-img-btn" class="btn btn-outline btn-full">Copy Image to Clipboard</button>` : ''}
      </div>
    `,
    onMount: () => {
      document.getElementById('share-native-btn')?.addEventListener('click', async () => {
        try {
          if (shareFile && navigator.canShare?.({ files: [shareFile] })) {
            await navigator.share({ title: prod.brandName, text: shareText, files: [shareFile] });
          } else {
            await navigator.share({ title: prod.brandName, text: shareText });
          }
          closeModal();
        } catch {}
      });
      document.getElementById('share-copy-text-btn')?.addEventListener('click', async () => {
        await navigator.clipboard?.writeText(shareText).catch(() => {});
        showToast('Product details copied!', 'success');
      });
      document.getElementById('share-dl-img-btn')?.addEventListener('click', () => {
        if (pngBlob) {
          triggerBlobDownload(pngBlob, fileName);
          showToast(`Saved ${fileName}`, 'success');
        }
      });
      document.getElementById('share-copy-img-btn')?.addEventListener('click', async () => {
        if (!pngBlob || !window.ClipboardItem) return;
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
          showToast('Image copied to clipboard!', 'success');
        } catch {
          showToast('Use Save Image to attach picture', 'info');
        }
      });
    }
  });
}

function openSavedItemsModal() {
  const state = store.getState();
  const config = store.getConfig();
  const savedIds = state.savedProductIds || [];
  const saved = getFavoriteProducts(state);

  openModal({
    title: `Favorites (${saved.length})`,
    content: saved.length === 0
      ? `<div class="empty-state" style="border:none;"><h3>No favorites yet</h3><p>Tap the heart button on any product to add it to Favorites.</p></div>`
      : `
        <div style="overflow-x:auto;">
          <table style="width:100%;border-collapse:collapse;font-size:12.5px;">
            <thead>
              <tr style="border-bottom:1px solid var(--border-subtle);text-align:left;color:var(--text-muted);font-size:11px;">
                <th style="padding:6px 4px;">Image</th>
                <th style="padding:6px 6px;">Brand Name</th>
                <th style="padding:6px 4px;text-align:right;">Action</th>
              </tr>
            </thead>
            <tbody>
              ${saved.map((p) => {
                const isHearted = savedIds.includes(p.id);
                return `
                  <tr style="border-bottom:1px solid var(--border-subtle);">
                    <td style="padding:8px 4px;width:44px;cursor:pointer;" class="saved-open-prod" data-id="${esc(p.id)}">
                      <img src="${getProductPackagingSrc(p, config.brand.appName)}" alt="" style="width:36px;height:36px;object-fit:contain;border-radius:6px;background:#F8FAFC;" />
                    </td>
                    <td style="padding:8px 6px;font-weight:700;color:var(--text-primary);cursor:pointer;" class="saved-open-prod" data-id="${esc(p.id)}">
                      <div>${esc(p.brandName)}</div>
                      <div style="font-size:11px;font-weight:500;color:var(--text-muted);">${esc(p.form)} • ${esc(p.packing)}</div>
                    </td>
                    <td style="padding:8px 4px;text-align:right;white-space:nowrap;">
                      ${isHearted ? `
                        <button type="button" class="btn btn-sm btn-outline saved-unheart-btn" data-id="${esc(p.id)}" aria-label="Remove favorite" style="padding:4px 7px;color:var(--accent-red);margin-right:4px;">♥</button>
                      ` : ''}
                      <button type="button" class="btn btn-sm btn-secondary saved-add-btn" data-id="${esc(p.id)}" style="padding:4px 10px;font-size:11.5px;">+ Add</button>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `,
    onMount: () => {
      document.querySelectorAll('.saved-open-prod').forEach((el) => {
        el.addEventListener('click', () => {
          closeModal();
          openProductDetailModal(el.dataset.id);
        });
      });
      document.querySelectorAll('.saved-unheart-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          store.toggleSavedProduct(btn.dataset.id);
          openSavedItemsModal();
        });
      });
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
