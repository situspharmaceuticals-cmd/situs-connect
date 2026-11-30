import { store, normalizePhone } from '../state.js';
import { icon } from '../icons.js';
import {
  renderPriceListCanvases,
  renderOfferFlyerCanvas,
  renderOrderInvoiceCanvas,
  triggerBlobDownload
} from '../pdf-generator.js';
import { openPdfPreviewModal, openCartModal } from '../components/modals.js';
import { showToast } from '../components/toast.js';

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderOrdersScreen(container, subScreen = null) {
  if (subScreen === 'pricelist') return renderPriceListScreen(container);
  if (subScreen === 'offers') return renderSpecialOffersScreen(container);

  const state = store.getState();
  const config = store.getConfig();
  const isAdmin = state.userRole === 'admin';
  const cur = config.brand.currency || '₹';
  const activeStatus = state.orderStatusFilter || 'All';
  const statuses = ['All', 'Pending', 'Dispatched', 'Delivered'];

  const roleOrders = isAdmin
    ? state.orders
    : state.orders.filter(
        (o) =>
          o.customerId === state.currentCustomerId ||
          (o.customerPhone && normalizePhone(o.customerPhone) === normalizePhone(state.user.phone))
      );

  const filtered = roleOrders.filter(
    (o) => activeStatus === 'All' || o.status === activeStatus
  );

  const statusRank = { Pending: 1, Dispatched: 2, Delivered: 3 };

  container.innerHTML = `
    ${isAdmin ? `
    <!-- Top Prominent Pill Buttons: Price List & Special Offers (Admin only) -->
    <div class="orders-top-actions">
      <button type="button" id="orders-btn-pricelist" class="orders-action-pill pricelist">
        ${icon('document', 18)} Price List
      </button>
      <button type="button" id="orders-btn-offers" class="orders-action-pill offers">
        ${icon('star', 18)} Special Offers
      </button>
    </div>
    ` : ''}

    <!-- Order Status Filter Pills -->
    <div class="order-status-tabs no-scrollbar">
      ${statuses.map((st) => {
        const count = st === 'All' ? roleOrders.length : roleOrders.filter((o) => o.status === st).length;
        return `
          <button type="button" class="status-tab-pill ${activeStatus === st ? 'active' : ''}" data-order-status="${st}">
            ${st} (${count})
          </button>
        `;
      }).join('')}
    </div>

    ${filtered.length === 0 ? `
      <div class="empty-state">
        ${icon('document', 64)}
        <h3>No ${activeStatus === 'All' ? '' : activeStatus.toLowerCase()} orders yet</h3>
        <p>Your B2B ${esc(config.brand.appName)} orders will appear here with real-time dispatch tracking.</p>
        <button type="button" class="btn btn-primary" id="orders-empty-shop">Browse Catalog</button>
      </div>
    ` : `
      <div id="orders-list">
        ${filtered.map((o) => {
          const baseTotal = o.items.reduce((sum, it) => sum + it.qty * it.unitPrice, 0);
          const totalWithGst = o.items.reduce((sum, it) => {
            const base = it.qty * it.unitPrice;
            return sum + base + base * ((it.gst || 12) / 100);
          }, 0);
          const displayTotal = isAdmin ? totalWithGst : baseTotal;
          const rank = statusRank[o.status] || 1;
          const badgeClass =
            o.status === 'Delivered'
              ? 'badge-status-delivered'
              : o.status === 'Dispatched'
              ? 'badge-status-dispatched'
              : 'badge-status-pending';

          return `
            <article class="card order-card">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
                <div>
                  <div style="font-size:15px;font-weight:800;color:var(--text-primary);">${esc(o.id)}</div>
                  <div style="font-size:11.5px;color:var(--text-muted);">${new Date(o.createdAt).toLocaleString()}</div>
                  ${isAdmin && (o.firmName || o.customerName) ? `<div style="font-size:11.5px;font-weight:600;color:var(--brand-primary);margin-top:2px;">${esc(o.firmName || o.customerName)} ${o.customerPhone ? `• ${esc(o.customerPhone)}` : ''}</div>` : ''}
                </div>
                <span class="badge ${badgeClass}">${esc(o.status)}</span>
              </div>

              <div class="order-progress-track">
                <div class="order-step ${rank >= 1 ? 'done' : ''}">
                  <div class="order-step-bar"></div>
                  Pending
                </div>
                <div class="order-step ${rank >= 2 ? 'done' : ''}">
                  <div class="order-step-bar"></div>
                  Dispatched
                </div>
                <div class="order-step ${rank >= 3 ? 'done' : ''}">
                  <div class="order-step-bar"></div>
                  Delivered
                </div>
              </div>

              <div style="background:#F8FAFC;border-radius:10px;padding:9px 11px;font-size:12.5px;color:var(--text-secondary);margin-bottom:10px;">
                ${o.items.map((it) => `
                  <div style="display:flex;justify-content:space-between;padding:2px 0;">
                    <span>${esc(it.brandName)} × ${it.qty} ${esc(it.unitType)}</span>
                    ${isAdmin ? `<strong>${cur}${(it.qty * it.unitPrice).toFixed(0)}</strong>` : ''}
                  </div>
                `).join('')}
                ${o.deliveryDate ? `<div style="margin-top:6px;padding-top:6px;border-top:1px dashed var(--border-subtle);font-size:11.5px;color:var(--brand-primary);font-weight:600;">Scheduled: ${esc(o.deliveryDate)}</div>` : ''}
                ${o.note ? `<div style="margin-top:4px;font-size:11.5px;color:var(--text-muted);">Note: ${esc(o.note)}</div>` : ''}
              </div>

              <div style="display:flex;justify-content:${isAdmin ? 'space-between' : 'flex-end'};align-items:center;gap:8px;flex-wrap:wrap;">
                ${isAdmin ? `
                <div>
                  <span style="font-size:11px;color:var(--text-muted);">Order Total</span>
                  <div style="font-size:16px;font-weight:800;color:var(--brand-primary);">${cur}${baseTotal.toFixed(2)}</div>
                </div>
                ` : ''}
                <div style="display:flex;gap:6px;flex-wrap:wrap;">
                  ${isAdmin && o.status === 'Pending' ? `<button type="button" class="btn btn-sm btn-outline" data-advance-id="${esc(o.id)}" data-next="Dispatched">Mark Dispatched</button>` : ''}
                  ${isAdmin && o.status === 'Dispatched' ? `<button type="button" class="btn btn-sm btn-outline" data-advance-id="${esc(o.id)}" data-next="Delivered">Mark Delivered</button>` : ''}
                  <button type="button" class="btn btn-sm btn-primary" data-reorder-id="${esc(o.id)}">${icon('cart', 14)} Order Again</button>
                  ${isAdmin ? `<button type="button" class="btn btn-sm btn-secondary" data-invoice-id="${esc(o.id)}">${icon('download', 14)} Invoice PDF</button>` : ''}
                </div>
              </div>
            </article>
          `;
        }).join('')}
      </div>
    `}
  `;

  document.getElementById('orders-btn-pricelist')?.addEventListener('click', () => {
    store.navigate('orders', 'pricelist');
  });
  document.getElementById('orders-btn-offers')?.addEventListener('click', () => {
    store.navigate('orders', 'offers');
  });
  document.getElementById('orders-empty-shop')?.addEventListener('click', () => {
    store.navigate('products');
  });

  container.querySelectorAll('[data-order-status]').forEach((pill) => {
    pill.addEventListener('click', () => {
      store.setState({ orderStatusFilter: pill.dataset.orderStatus });
    });
  });

  container.querySelectorAll('[data-advance-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.advanceOrderStatus(btn.dataset.advanceId, btn.dataset.next);
      showToast(`Order marked ${btn.dataset.next}`, 'success');
    });
  });

  container.querySelectorAll('[data-reorder-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const order = state.orders.find((o) => o.id === btn.dataset.reorderId);
      if (!order) return;
      store.reorderItems(order.items);
      showToast(`Added ${order.items.length} item(s) from ${order.id} to cart`, 'success');
      openCartModal();
    });
  });

  container.querySelectorAll('[data-invoice-id]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const order = state.orders.find((o) => o.id === btn.dataset.invoiceId);
      if (!order) return;
      const canvas = await renderOrderInvoiceCanvas({ order, user: state.user, config });
      openPdfPreviewModal({
        title: `Proforma Invoice — ${order.id}`,
        canvases: [canvas],
        filename: `${order.id.toLowerCase()}-invoice.pdf`
      });
    });
  });
}

/* ================================================================
   PRICE LIST REPOSITORY SUB-SCREEN
================================================================ */
function renderPriceListScreen(container) {
  const state = store.getState();
  const config = store.getConfig();
  const uploaded = state.uploadedDocs.priceLists || [];

  container.innerHTML = `
    <div class="subscreen-bar">
      <button type="button" class="subscreen-back-btn" id="pl-back-btn">${icon('back', 16)} Orders</button>
      <h2 class="subscreen-title">Price Lists</h2>
      <label class="btn btn-sm btn-primary" style="cursor:pointer;">
        ${icon('upload', 14)} Upload PDF
        <input type="file" id="pl-upload-input" accept="application/pdf" style="display:none;" />
      </label>
    </div>

    <div style="display:flex;flex-direction:column;gap:12px;">
      ${(config.priceLists || []).map((doc) => `
        <div class="card" style="padding:15px;display:flex;justify-content:space-between;align-items:center;gap:12px;">
          <div style="min-width:0;">
            <span class="badge badge-gst" style="margin-bottom:5px;">${esc(doc.division)}</span>
            <div style="font-size:14.5px;font-weight:700;">${esc(doc.title)}</div>
            <div style="font-size:11.5px;color:var(--text-muted);">Updated ${esc(doc.updatedAt)} • ${esc(doc.sizeLabel)}</div>
          </div>
          <button type="button" class="btn btn-sm btn-primary pl-view-btn" data-pl-id="${esc(doc.id)}">
            ${icon('download', 14)} View PDF
          </button>
        </div>
      `).join('')}

      ${uploaded.map((u, idx) => `
        <div class="card" style="padding:15px;display:flex;justify-content:space-between;align-items:center;gap:12px;border-left:4px solid var(--accent-green);">
          <div style="min-width:0;">
            <span class="badge badge-new" style="margin-bottom:5px;">UPLOADED PDF</span>
            <div style="font-size:14.5px;font-weight:700;">${esc(u.title)}</div>
            <div style="font-size:11.5px;color:var(--text-muted);">${esc(u.uploadedAt)}</div>
          </div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-sm btn-secondary pl-dl-upload" data-idx="${idx}">${icon('download', 14)}</button>
            <button type="button" class="btn btn-sm btn-danger pl-del-upload" data-idx="${idx}">${icon('trash', 14)}</button>
          </div>
        </div>
      `).join('')}
    </div>
  `;

  document.getElementById('pl-back-btn')?.addEventListener('click', () => store.navigate('orders', null));

  container.querySelectorAll('.pl-view-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const doc = (config.priceLists || []).find((d) => d.id === btn.dataset.plId);
      if (!doc) return;
      const list = doc.filterDivision
        ? state.products.filter((p) => p.division === doc.filterDivision)
        : state.products;
      const canvases = await renderPriceListCanvases({
        products: list,
        title: doc.title,
        config
      });
      openPdfPreviewModal({
        title: doc.title,
        canvases,
        filename: `${doc.id}.pdf`
      });
    });
  });

  document.getElementById('pl-upload-input')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const next = [...uploaded, { title: file.name, dataUrl: reader.result, uploadedAt: new Date().toLocaleDateString() }];
      store.setState({ uploadedDocs: { ...state.uploadedDocs, priceLists: next } });
      showToast('Price List PDF uploaded!', 'success');
    };
    reader.readAsDataURL(file);
  });

  container.querySelectorAll('.pl-dl-upload').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = uploaded[Number(btn.dataset.idx)];
      if (!item) return;
      const a = document.createElement('a');
      a.href = item.dataUrl;
      a.download = item.title;
      a.click();
    });
  });

  container.querySelectorAll('.pl-del-upload').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = uploaded.filter((_, i) => i !== Number(btn.dataset.idx));
      store.setState({ uploadedDocs: { ...state.uploadedDocs, priceLists: next } });
      showToast('Uploaded PDF removed', 'info');
    });
  });
}

/* ================================================================
   SPECIAL OFFERS REPOSITORY SUB-SCREEN
================================================================ */
function renderSpecialOffersScreen(container) {
  const state = store.getState();
  const config = store.getConfig();
  const uploaded = state.uploadedDocs.specialOffers || [];

  container.innerHTML = `
    <div class="subscreen-bar">
      <button type="button" class="subscreen-back-btn" id="off-back-btn">${icon('back', 16)} Orders</button>
      <h2 class="subscreen-title">Special Offers</h2>
      <label class="btn btn-sm btn-primary" style="cursor:pointer;">
        ${icon('upload', 14)} Upload Flyer
        <input type="file" id="off-upload-input" accept="application/pdf,image/*" style="display:none;" />
      </label>
    </div>

    <div style="display:flex;flex-direction:column;gap:12px;">
      ${(config.specialOffers || []).map((offer) => `
        <article class="card" style="padding:16px;border-top:4px solid var(--accent-orange);">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <span class="badge badge-upcoming">${esc(offer.badge)}</span>
            <span style="font-size:11.5px;color:var(--text-muted);">Valid till ${esc(offer.validTill)}</span>
          </div>
          <h3 style="margin:0 0 6px;font-size:15.5px;font-weight:800;">${esc(offer.title)}</h3>
          <p style="margin:0 0 10px;font-size:13px;color:var(--text-secondary);">${esc(offer.description)}</p>
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <span style="font-size:11.5px;font-weight:600;color:var(--brand-primary);">${esc((offer.highlightProducts || []).join(', '))}</span>
            <button type="button" class="btn btn-sm btn-secondary off-pdf-btn" data-offer-id="${esc(offer.id)}">
              ${icon('download', 14)} Flyer PDF
            </button>
          </div>
        </article>
      `).join('')}

      ${uploaded.map((u, idx) => `
        <div class="card" style="padding:15px;display:flex;justify-content:space-between;align-items:center;gap:12px;">
          <div>
            <span class="badge badge-upcoming">CUSTOM FLYER</span>
            <div style="font-size:14px;font-weight:700;margin-top:4px;">${esc(u.title)}</div>
          </div>
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-sm btn-secondary off-dl-upload" data-idx="${idx}">${icon('download', 14)}</button>
            <button type="button" class="btn btn-sm btn-danger off-del-upload" data-idx="${idx}">${icon('trash', 14)}</button>
          </div>
        </div>
      `).join('')}
    </div>
  `;

  document.getElementById('off-back-btn')?.addEventListener('click', () => store.navigate('orders', null));

  container.querySelectorAll('.off-pdf-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const offer = (config.specialOffers || []).find((o) => o.id === btn.dataset.offerId);
      if (!offer) return;
      const canvas = await renderOfferFlyerCanvas({ offer, config });
      openPdfPreviewModal({
        title: offer.title,
        canvases: [canvas],
        filename: `${offer.id}.pdf`
      });
    });
  });

  document.getElementById('off-upload-input')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const next = [...uploaded, { title: file.name, dataUrl: reader.result, uploadedAt: new Date().toLocaleDateString() }];
      store.setState({ uploadedDocs: { ...state.uploadedDocs, specialOffers: next } });
      showToast('Offer flyer uploaded!', 'success');
    };
    reader.readAsDataURL(file);
  });

  container.querySelectorAll('.off-dl-upload').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = uploaded[Number(btn.dataset.idx)];
      if (!item) return;
      const a = document.createElement('a');
      a.href = item.dataUrl;
      a.download = item.title;
      a.click();
    });
  });

  container.querySelectorAll('.off-del-upload').forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = uploaded.filter((_, i) => i !== Number(btn.dataset.idx));
      store.setState({ uploadedDocs: { ...state.uploadedDocs, specialOffers: next } });
      showToast('Uploaded flyer removed', 'info');
    });
  });
}
