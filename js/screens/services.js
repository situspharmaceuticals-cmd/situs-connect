import { store } from '../state.js';
import { icon } from '../icons.js';
import { getProductPackagingSrc } from '../packaging-art.js';
import { renderQrToCanvas } from '../qr-generator.js';
import {
  renderCertificateCanvas,
  renderReminderCardsCanvases,
  canvasesToPdfBlob,
  triggerBlobDownload
} from '../pdf-generator.js';
import { openModal, closeModal, openMapPickerModal, openPdfPreviewModal } from '../components/modals.js';
import { showToast } from '../components/toast.js';

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderSubBar(title) {
  return `
    <div class="subscreen-bar">
      <button type="button" class="subscreen-back-btn" id="svc-back-btn">${icon('back', 16)} Back</button>
      <h2 class="subscreen-title">${esc(title)}</h2>
    </div>
  `;
}

function bindSubBar() {
  document.getElementById('svc-back-btn')?.addEventListener('click', () => {
    store.navigate('home', null);
  });
}

export function renderServiceScreen(container, serviceId) {
  if (serviceId === 'certificates') return renderCertificates(container);
  if (serviceId === 'reminder-cards') return renderReminderCards(container);
  if (serviceId === 'doctors') return renderDoctors(container);
  if (serviceId === 'visiting-card') return renderVisitingCard(container);
  if (serviceId === 'visits') return renderVisits(container);
  if (serviceId === 'announcements') return renderAnnouncements(container);
  store.navigate('home', null);
}

/* ================================================================
   1. CERTIFICATE GENERATOR
================================================================ */
function renderCertificates(container) {
  const config = store.getConfig();
  const state = store.getState();
  const brand = config.brand.appName;
  const issuer = config.brand.certificateIssuer || brand;

  const latestCert = state.certificates[0] || {
    id: 'CERT-PREVIEW',
    doctorName: 'Dr. Arvind Kulkarni',
    qualification: 'MD (Internal Medicine)',
    certType: 'Certificate of Clinical Partnership',
    issueDate: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
  };

  container.innerHTML = `
    ${renderSubBar('Certificate Generator')}

    <div class="card service-panel" style="margin-bottom:16px;">
      <div class="form-group">
        <label class="form-label">
          <span>Issuing Company</span>
          <span class="badge badge-auto">Auto</span>
        </label>
        <input type="text" class="form-control" value="${esc(issuer)}" readonly />
      </div>

      <div class="form-group">
        <label class="form-label" for="cert-doc-name">Doctor Name</label>
        <input type="text" id="cert-doc-name" class="form-control" placeholder="e.g. Dr. Ananya Deshpande" value="${esc(latestCert.doctorName)}" />
      </div>

      <div class="form-group">
        <label class="form-label" for="cert-qual">Qualification</label>
        <input type="text" id="cert-qual" class="form-control" placeholder="e.g. MBBS, MD (Cardiology)" value="${esc(latestCert.qualification)}" />
      </div>

      <div class="form-group">
        <label class="form-label" for="cert-type">Certificate Title</label>
        <select id="cert-type" class="form-control">
          <option value="CERTIFICATE OF APPRECIATION">Certificate of Appreciation</option>
          <option value="CERTIFICATE OF CLINICAL PARTNERSHIP">Certificate of Clinical Partnership</option>
          <option value="CME SCIENTIFIC PARTICIPATION">CME Scientific Participation</option>
        </select>
      </div>

      <button type="button" id="cert-generate-btn" class="btn btn-primary btn-full">
        ${icon('award', 18)} Generate Certificate
      </button>
    </div>

    <div class="section-header">
      <h3 class="section-title">Live Certificate Preview</h3>
      <button type="button" id="cert-download-preview" class="btn btn-sm btn-secondary">${icon('download', 14)} PDF</button>
    </div>

    <div class="certificate-frame" id="cert-live-preview">
      <div class="certificate-watermark">${esc(brand.toUpperCase())}</div>
      <div style="font-size:12px;font-weight:800;letter-spacing:0.08em;color:var(--brand-primary);text-transform:uppercase;">${esc(issuer)}</div>
      <div style="font-size:10.5px;color:var(--text-muted);margin-bottom:12px;">${esc(config.brand.tagline)}</div>
      <h3 style="margin:0 0 10px;font-family:Georgia,serif;font-size:21px;color:var(--text-primary);" id="prev-cert-title">CERTIFICATE OF APPRECIATION</h3>
      <p style="margin:0 0 8px;font-size:12px;color:var(--text-secondary);">Proudly presented to</p>
      <div style="font-family:Georgia,serif;font-size:24px;font-weight:800;color:var(--brand-primary);" id="prev-cert-name">${esc(latestCert.doctorName)}</div>
      <div style="font-size:13px;font-weight:700;color:var(--text-secondary);margin-bottom:14px;" id="prev-cert-qual">${esc(latestCert.qualification)}</div>
      <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:16px;padding-top:12px;border-top:1px dashed #CBD5E1;font-size:11px;color:var(--text-muted);">
        <span>Issuer: <strong>${esc(issuer)}</strong></span>
        <span>${esc(config.brand.certificateSignatory)}</span>
      </div>
    </div>

    ${state.certificates.length > 0 ? `
      <div style="margin-top:18px;">
        <h3 class="section-title" style="margin-bottom:10px;">Recently Issued (${state.certificates.length})</h3>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${state.certificates.slice(0, 5).map((c) => `
            <div class="card" style="padding:12px;display:flex;justify-content:space-between;align-items:center;">
              <div>
                <div style="font-size:13.5px;font-weight:700;">${esc(c.doctorName)}</div>
                <div style="font-size:11.5px;color:var(--text-muted);">${esc(c.qualification)} • ${esc(c.issueDate)}</div>
              </div>
              <span class="badge badge-auto">${esc(c.id)}</span>
            </div>
          `).join('')}
        </div>
      </div>
    ` : ''}
  `;

  bindSubBar();

  const docInput = document.getElementById('cert-doc-name');
  const qualInput = document.getElementById('cert-qual');
  const typeSelect = document.getElementById('cert-type');

  const syncLive = () => {
    document.getElementById('prev-cert-name').textContent = docInput.value.trim() || 'Dr. Practitioner Name';
    document.getElementById('prev-cert-qual').textContent = qualInput.value.trim() || 'MBBS, MD';
    document.getElementById('prev-cert-title').textContent = typeSelect.value;
  };
  docInput?.addEventListener('input', syncLive);
  qualInput?.addEventListener('input', syncLive);
  typeSelect?.addEventListener('change', syncLive);

  const openCertPdf = async (saveRecord) => {
    const doctorName = docInput.value.trim();
    const qualification = qualInput.value.trim();
    if (!doctorName) {
      showToast('Please enter Doctor Name', 'error');
      return;
    }
    const issueDate = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    const certId = `SP-CERT-${Date.now().toString().slice(-5)}`;
    const certType = typeSelect.value;

    if (saveRecord) {
      store.addCertificateRecord({ doctorName, qualification, certType, issueDate });
    }

    const canvas = await renderCertificateCanvas({ doctorName, qualification, certType, issueDate, certId, config });
    openPdfPreviewModal({
      title: `${brand} Certificate — ${doctorName}`,
      canvases: [canvas],
      filename: `${brand.toLowerCase().replace(/\s+/g, '-')}-certificate-${doctorName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`,
      landscape: true
    });
  };

  document.getElementById('cert-generate-btn')?.addEventListener('click', () => openCertPdf(true));
  document.getElementById('cert-download-preview')?.addEventListener('click', () => openCertPdf(false));
}

/* ================================================================
   2. REMINDER CARDS GENERATOR
================================================================ */
const REMINDER_TEXT_ACCENTS = ['#0D47A1', '#D97706', '#16A34A', '#DC2626', '#7C3AED', '#0D9488', '#DB2777', '#EA580C'];

function renderReminderCards(container) {
  const state = store.getState();
  const config = store.getConfig();
  const draft = state.reminderDraft;
  const count = Math.max(1, Math.min(8, Number(draft.count || 4)));

  const slots = Array.from({ length: count }, (_, idx) => draft.slots[idx] || null);
  const selectedProducts = slots
    .map((id) => state.products.find((p) => p.id === id))
    .filter(Boolean);

  container.innerHTML = `
    ${renderSubBar('Reminder Cards Generator')}

    <!-- Step 1: Slider -->
    <div class="card service-panel" style="margin-bottom:14px;">
      <div style="font-size:12px;font-weight:700;color:var(--brand-primary);text-transform:uppercase;margin-bottom:4px;">Step 1</div>
      <div style="font-size:15px;font-weight:700;margin-bottom:10px;">How many cards?</div>
      <div class="reminder-range-wrap">
        <input type="range" id="rem-count-slider" class="reminder-range" min="1" max="8" value="${count}" />
        <span class="reminder-count-pill" id="rem-count-label">${count}</span>
      </div>
    </div>

    <!-- Step 2: Card Slots -->
    <div class="card service-panel" style="margin-bottom:14px;">
      <div style="font-size:12px;font-weight:700;color:var(--brand-primary);text-transform:uppercase;margin-bottom:4px;">Step 2</div>
      <div style="font-size:15px;font-weight:700;margin-bottom:12px;">Select Products for Card Slots</div>
      <div class="reminder-slots-grid">
        ${slots.map((prodId, idx) => {
          const prod = state.products.find((p) => p.id === prodId);
          if (!prod) {
            return `
              <button type="button" class="reminder-slot" data-slot-idx="${idx}">
                <span style="font-size:11px;font-weight:700;color:var(--brand-primary);">Card #${idx + 1}</span>
                <div style="width:36px;height:36px;border-radius:50%;background:var(--accent-soft-blue);color:var(--brand-primary);display:flex;align-items:center;justify-content:center;">${icon('plus', 18)}</div>
                <span style="font-size:12px;font-weight:600;color:var(--text-secondary);">+ Tap to select</span>
              </button>
            `;
          }
          return `
            <div class="reminder-slot filled" data-slot-idx="${idx}">
              <span style="position:absolute;top:7px;left:9px;font-size:10.5px;font-weight:700;color:var(--brand-primary);">Card #${idx + 1}</span>
              <button type="button" data-clear-slot="${idx}" style="position:absolute;top:6px;right:7px;font-size:13px;color:var(--accent-red);font-weight:700;" title="Clear">×</button>
              <img src="${getProductPackagingSrc(prod, config.brand.appName)}" alt="" style="width:46px;height:46px;object-fit:contain;margin-top:10px;" />
              <div style="font-size:12.5px;font-weight:800;color:var(--text-primary);">${esc(prod.brandName)}</div>
              <div style="font-size:10.5px;color:var(--text-muted);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;">${esc(prod.composition)}</div>
            </div>
          `;
        }).join('')}
      </div>
    </div>

    <!-- Step 3: Text vs Image Toggle + Live Preview -->
    <div class="card service-panel" style="margin-bottom:14px;">
      <div style="font-size:12px;font-weight:700;color:var(--brand-primary);text-transform:uppercase;margin-bottom:4px;">Step 3</div>
      <div style="font-size:15px;font-weight:700;margin-bottom:10px;">Reminder Card Format</div>
      <div class="segmented-toggle" style="margin-bottom:14px;">
        <button type="button" class="segmented-btn ${draft.mode === 'text' ? 'active' : ''}" data-rem-mode="text">Text Reminder Card</button>
        <button type="button" class="segmented-btn ${draft.mode === 'image' ? 'active' : ''}" data-rem-mode="image">Image Reminder Card</button>
      </div>

      ${selectedProducts.length > 0 ? `
        <div class="reminder-a4-preview">
          <div style="display:flex;justify-content:space-between;align-items:center;padding-bottom:8px;margin-bottom:10px;border-bottom:2px solid var(--brand-primary);">
            <strong style="font-size:12.5px;color:var(--brand-primary);">${esc(config.brand.appName.toUpperCase())}</strong>
            <span style="font-size:10.5px;color:var(--text-muted);">A4 Preview (${selectedProducts.length} cards)</span>
          </div>
          <div class="reminder-preview-grid">
            ${selectedProducts.map((p, i) => {
              const accent = REMINDER_TEXT_ACCENTS[i % REMINDER_TEXT_ACCENTS.length];
              if (draft.mode === 'image') {
                return `
                  <div class="reminder-card-img-item">
                    <img src="${getProductPackagingSrc(p, config.brand.appName)}" alt="" style="height:64px;margin:0 auto 6px;object-fit:contain;" />
                    <div style="font-size:12.5px;font-weight:800;color:${accent};">${esc(p.brandName)}</div>
                    <div style="font-size:10.5px;color:var(--text-secondary);margin-top:2px;">${esc(p.composition)}</div>
                  </div>
                `;
              }
              return `
                <div class="reminder-card-text-item" style="border-left-color:${accent};">
                  <div style="font-size:9.5px;font-weight:700;color:var(--text-muted);text-transform:uppercase;">${esc(config.brand.appName)}</div>
                  <div style="font-size:13.5px;font-weight:800;color:${accent};margin:2px 0;">${esc(p.brandName)}</div>
                  <div style="font-size:11px;color:var(--text-primary);line-height:1.35;">${esc(p.composition)}</div>
                  <div style="font-size:10px;color:var(--text-muted);margin-top:5px;">${esc(p.packing)}</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      ` : `<p style="font-size:12.5px;color:var(--text-muted);margin:0;">Select at least 1 product above to preview cards.</p>`}
    </div>

    <button type="button" id="rem-download-pdf-btn" class="btn btn-primary btn-full">
      ${icon('download', 18)} Download PDF
    </button>
  `;

  bindSubBar();

  document.getElementById('rem-count-slider')?.addEventListener('input', (e) => {
    const nextCount = Number(e.target.value);
    store.setState({
      reminderDraft: { ...store.getState().reminderDraft, count: nextCount }
    });
  });

  container.querySelectorAll('[data-rem-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.setState({
        reminderDraft: { ...store.getState().reminderDraft, mode: btn.dataset.remMode }
      });
    });
  });

  container.querySelectorAll('[data-clear-slot]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = Number(btn.dataset.clearSlot);
      const nextSlots = [...store.getState().reminderDraft.slots];
      nextSlots[idx] = null;
      store.setState({
        reminderDraft: { ...store.getState().reminderDraft, slots: nextSlots }
      });
    });
  });

  container.querySelectorAll('[data-slot-idx]').forEach((slotEl) => {
    slotEl.addEventListener('click', () => {
      const idx = Number(slotEl.dataset.slotIdx);
      openProductPickerModal(idx);
    });
  });

  document.getElementById('rem-download-pdf-btn')?.addEventListener('click', async () => {
    if (selectedProducts.length === 0) {
      showToast('Select at least 1 product in the card slots first', 'error');
      return;
    }
    const canvases = await renderReminderCardsCanvases({
      selectedProducts,
      mode: draft.mode,
      config
    });
    openPdfPreviewModal({
      title: `${config.brand.appName} A4 Reminder Cards`,
      canvases,
      filename: `${config.brand.appName.toLowerCase().replace(/\s+/g, '-')}-reminder-cards.pdf`
    });
  });
}

function openProductPickerModal(slotIndex) {
  const { products } = store.getState();
  const config = store.getConfig();

  openModal({
    title: `Select Product for Card #${slotIndex + 1}`,
    content: `
      <input type="search" id="picker-search-input" class="form-control" placeholder="Search brand name or molecule..." style="margin-bottom:12px;" />
      <div id="picker-prod-list" style="display:flex;flex-direction:column;gap:8px;">
        ${products.map((p) => `
          <button type="button" class="card picker-item" data-pick-id="${esc(p.id)}" data-search-text="${esc(`${p.brandName} ${p.composition} ${p.form}`.toLowerCase())}" style="padding:10px 12px;display:flex;align-items:center;gap:12px;text-align:left;">
            <img src="${getProductPackagingSrc(p, config.brand.appName)}" alt="" style="width:44px;height:44px;object-fit:contain;" />
            <div style="flex:1;min-width:0;">
              <div style="font-size:13.5px;font-weight:700;">${esc(p.brandName)}</div>
              <div style="font-size:11.5px;color:var(--text-secondary);">${esc(p.composition)}</div>
            </div>
            <span class="badge badge-gst">${esc(p.form)}</span>
          </button>
        `).join('')}
      </div>
    `,
    onMount: () => {
      document.getElementById('picker-search-input')?.addEventListener('input', (e) => {
        const q = e.target.value.trim().toLowerCase();
        document.querySelectorAll('#picker-prod-list .picker-item').forEach((item) => {
          item.style.display = item.dataset.searchText.includes(q) ? 'flex' : 'none';
        });
      });

      document.querySelectorAll('#picker-prod-list .picker-item').forEach((item) => {
        item.addEventListener('click', () => {
          const nextSlots = [...store.getState().reminderDraft.slots];
          nextSlots[slotIndex] = item.dataset.pickId;
          store.setState({
            reminderDraft: { ...store.getState().reminderDraft, slots: nextSlots }
          });
          closeModal();
        });
      });
    }
  });
}

/* ================================================================
   3. CUSTOMERS & DOCTORS (UNIFIED DIRECTORY)
================================================================ */
let docSearchQuery = '';

function renderDoctors(container) {
  const customers = store.getState().customers || [];
  const q = docSearchQuery.trim().toLowerCase();
  const list = customers.filter((c) => {
    if (!q) return true;
    const text = `${c.name || ''} ${c.phone || ''} ${c.firmName || ''} ${c.city || ''} ${c.email || ''} ${c.address || ''}`.toLowerCase();
    return text.includes(q);
  });

  container.innerHTML = `
    ${renderSubBar(`Customers (${customers.length})`)}

    <div class="form-group">
      <input type="search" id="doc-search-input" class="form-control" placeholder="Search by name, phone, clinic or city..." value="${esc(docSearchQuery)}" />
    </div>

    ${list.length === 0 ? `
      <div class="empty-state">
        ${icon('stethoscope', 56)}
        <h3>No customers found</h3>
        <p>Tap "+ Add Customer" below to add a doctor or customer.</p>
      </div>
    ` : `
      <div class="doctor-list">
        ${list.map((c) => {
          const initials = (c.name || 'CU').replace(/^Dr\.?\s*/i, '').slice(0, 2).toUpperCase();
          const sub = [c.firmName || c.address || c.email, c.city].filter(Boolean).join(' • ');
          return `
            <div class="card doctor-card">
              <div style="display:flex;align-items:center;gap:12px;min-width:0;flex:1;">
                <div class="doctor-avatar">${esc(initials)}</div>
                <div style="min-width:0;">
                  <div style="font-size:14.5px;font-weight:700;color:var(--text-primary);">
                    ${esc(c.name)}
                    <span class="badge ${c.active !== false ? 'badge-new' : 'badge-upcoming'}" style="margin-left:4px;">${c.active !== false ? 'Active' : 'Disabled'}</span>
                  </div>
                  ${c.phone ? `<div style="font-size:12px;color:var(--brand-primary);font-weight:700;">+91 ${esc(c.phone)}</div>` : ''}
                  ${sub ? `<div style="font-size:11.5px;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(sub)}</div>` : ''}
                </div>
              </div>
              <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                <button type="button" class="btn btn-sm btn-secondary" data-open-cust="${esc(c.id)}">Panel</button>
                ${c.phone ? `<a href="tel:${esc((c.phone || '').replace(/\s+/g, ''))}" class="btn-icon btn-secondary" aria-label="Call ${esc(c.name)}">${icon('phone', 16)}</a>` : ''}
                <button type="button" class="btn-icon btn-danger" data-del-doc="${esc(c.id)}" aria-label="Delete ${esc(c.name)}">${icon('trash', 16)}</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `}

    <button type="button" id="fab-add-doctor" class="fab-add-doctor">
      ${icon('plus', 18)} + Add Customer
    </button>
  `;

  bindSubBar();

  const sInput = document.getElementById('doc-search-input');
  sInput?.addEventListener('input', (e) => {
    docSearchQuery = e.target.value;
    renderDoctors(container);
    const nextInput = document.getElementById('doc-search-input');
    nextInput?.focus();
    nextInput?.setSelectionRange(docSearchQuery.length, docSearchQuery.length);
  });

  container.querySelectorAll('[data-open-cust]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.impersonateCustomer(btn.dataset.openCust);
    });
  });

  container.querySelectorAll('[data-del-doc]').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.deleteCustomer(btn.dataset.delDoc);
      showToast('Removed from directory', 'info');
    });
  });

  document.getElementById('fab-add-doctor')?.addEventListener('click', () => openNewPractitionerModalPrefilled({}));
}

function openNewPractitionerModal() {
  openNewPractitionerModalPrefilled({});
}

function openNewPractitionerModalPrefilled(data = {}) {
  let coords = { lat: data.lat || 28.4744, lng: data.lng || 77.0437, address: data.address || '' };

  openModal({
    title: 'Add Customer',
    content: `
      <div class="form-group">
        <label class="form-label">Full Name *</label>
        <input type="text" id="np-name" class="form-control" value="${esc(data.name || '')}" placeholder="e.g. Dr. Rajeshwari Iyer" />
      </div>
      <div class="form-group">
        <label class="form-label">Mobile Number *</label>
        <input type="tel" inputmode="numeric" id="np-phone" class="form-control" value="${esc(data.phone || '')}" placeholder="10-digit mobile" maxlength="14" />
      </div>
      <div class="form-group">
        <label class="form-label">Clinic / Firm Name</label>
        <input type="text" id="np-firm" class="form-control" value="${esc(data.firmName || '')}" placeholder="e.g. Sri Lakshmi Medicals" />
      </div>
      <div class="form-group">
        <label class="form-label">City / Area</label>
        <input type="text" id="np-city" class="form-control" value="${esc(data.city || '')}" placeholder="e.g. Bengaluru" />
      </div>
      <div class="form-group">
        <label class="form-label">Customer Type</label>
        <select id="np-type" class="form-control">
          <option value="presentation" ${(data.customerType || 'presentation') === 'presentation' ? 'selected' : ''}>Presentation (PTR Only)</option>
          <option value="scheme" ${data.customerType === 'scheme' ? 'selected' : ''}>Scheme (PTR + Scheme)</option>
          <option value="net_rate" ${data.customerType === 'net_rate' ? 'selected' : ''}>Net Rate</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Address (Optional)</label>
        <div style="display:flex;gap:8px;">
          <input type="text" id="np-address" class="form-control" value="${esc(data.address || '')}" placeholder="Tap map or enter address" />
          <button type="button" id="np-open-map" class="btn btn-secondary" style="flex-shrink:0;">${icon('mapPin', 16)} Map</button>
        </div>
      </div>
    `,
    footer: `<button type="button" id="np-submit-btn" class="btn btn-primary btn-full">Save Customer</button>`,
    onMount: () => {
      document.getElementById('np-open-map')?.addEventListener('click', () => {
        openMapPickerModal(document.getElementById('np-address').value, (picked) => {
          openNewPractitionerModalPrefilled({
            name: document.getElementById('np-name').value,
            phone: document.getElementById('np-phone').value,
            firmName: document.getElementById('np-firm').value,
            city: document.getElementById('np-city').value,
            customerType: document.getElementById('np-type').value,
            address: picked.address,
            lat: picked.lat,
            lng: picked.lng
          });
        });
      });

      document.getElementById('np-submit-btn')?.addEventListener('click', () => {
        const name = document.getElementById('np-name').value.trim();
        const phone = document.getElementById('np-phone').value.replace(/\D/g, '').slice(-10);
        const firmName = document.getElementById('np-firm').value.trim();
        const city = document.getElementById('np-city').value.trim();
        const customerType = document.getElementById('np-type').value;
        const address = document.getElementById('np-address').value.trim();
        if (!name || phone.length < 10) {
          showToast('Enter name and 10-digit mobile number', 'error');
          return;
        }
        store.addCustomer({ name, phone, firmName, city, customerType, address, lat: coords.lat, lng: coords.lng });
        closeModal();
        showToast(`${name} added!`, 'success');
      });
    }
  });
}

/* ================================================================
   4. DIGITAL VISITING CARD
================================================================ */
function renderVisitingCard(container) {
  const { user } = store.getState();
  const config = store.getConfig();
  const brand = config.brand.appName;

  const vCardStr = `BEGIN:VCARD\nVERSION:3.0\nFN:${user.name}\nORG:${brand}\nTITLE:${user.designation}\nTEL:${user.phone}\nEMAIL:${user.email}\nADR:${config.company.contact.address}\nURL:${config.company.contact.website}\nEND:VCARD`;

  container.innerHTML = `
    ${renderSubBar('Digital Visiting Card')}

    <div class="visiting-card-preview" style="margin-bottom:16px;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
        <div>
          <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;opacity:0.85;text-transform:uppercase;">${esc(brand)}</div>
          <h3 style="margin:6px 0 2px;font-size:21px;font-weight:800;">${esc(user.name)}</h3>
          <div style="font-size:13px;opacity:0.9;">${esc(user.designation)}</div>
          <div style="font-size:11.5px;opacity:0.8;margin-top:2px;">${esc(user.territory)}</div>
        </div>
        <div style="background:#FFFFFF;padding:6px;border-radius:10px;">
          <canvas id="vcard-qr-canvas"></canvas>
        </div>
      </div>

      <div style="margin-top:18px;padding-top:14px;border-top:1px solid rgba(255,255,255,0.2);display:flex;flex-direction:column;gap:5px;font-size:12.5px;">
        <div>${icon('phone', 13)} &nbsp; ${esc(user.phone)}</div>
        <div>${icon('mail', 13)} &nbsp; ${esc(user.email)}</div>
        <div>${icon('globe', 13)} &nbsp; ${esc(config.company.contact.website)}</div>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px;">
      <button type="button" id="vc-share-btn" class="btn btn-primary">${icon('share', 16)} Share Card</button>
      <button type="button" id="vc-download-vcf" class="btn btn-secondary">${icon('download', 16)} Save vCard</button>
    </div>

    <div class="card service-panel">
      <h3 class="section-title" style="margin-bottom:12px;">Quick Customize Card Details</h3>
      <div class="form-group">
        <label class="form-label">Name</label>
        <input type="text" id="vc-name" class="form-control" value="${esc(user.name)}" />
      </div>
      <div class="form-group">
        <label class="form-label">Role / Title</label>
        <input type="text" id="vc-role" class="form-control" value="${esc(user.designation)}" />
      </div>
      <div class="form-group">
        <label class="form-label">Phone</label>
        <input type="tel" id="vc-phone" class="form-control" value="${esc(user.phone)}" />
      </div>
      <button type="button" id="vc-save-btn" class="btn btn-outline btn-full">Update Card Details</button>
    </div>
  `;

  bindSubBar();

  const qrCanvas = document.getElementById('vcard-qr-canvas');
  if (qrCanvas) {
    renderQrToCanvas(qrCanvas, vCardStr, { size: 84, darkColor: config.theme.primaryColor });
  }

  document.getElementById('vc-download-vcf')?.addEventListener('click', () => {
    const blob = new Blob([vCardStr], { type: 'text/vcard' });
    triggerBlobDownload(blob, `${user.name.toLowerCase().replace(/\s+/g, '-')}.vcf`);
    showToast('vCard (.vcf) downloaded!', 'success');
  });

  document.getElementById('vc-share-btn')?.addEventListener('click', async () => {
    const text = `${user.name} — ${user.designation} at ${brand}\nPhone: ${user.phone}\nEmail: ${user.email}\n${config.company.contact.website}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${user.name} | ${brand}`, text });
        return;
      } catch { /* ignore cancel */ }
    }
    await navigator.clipboard?.writeText(text).catch(() => {});
    showToast('Visiting card details copied to clipboard!', 'success');
  });

  document.getElementById('vc-save-btn')?.addEventListener('click', () => {
    store.setState({
      user: {
        ...user,
        name: document.getElementById('vc-name').value.trim() || user.name,
        designation: document.getElementById('vc-role').value.trim() || user.designation,
        phone: document.getElementById('vc-phone').value.trim() || user.phone
      }
    });
    showToast('Visiting card updated!', 'success');
  });
}

/* ================================================================
   5. FIELD VISITS LOGGER
================================================================ */
function renderVisits(container) {
  const { visits, customers = [], products } = store.getState();

  container.innerHTML = `
    ${renderSubBar('Field Force Visits')}

    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:14px;">
      <div class="card" style="padding:12px;text-align:center;">
        <div style="font-size:20px;font-weight:800;color:var(--brand-primary);">${visits.length}</div>
        <div style="font-size:11px;color:var(--text-muted);">Logged Visits</div>
      </div>
      <div class="card" style="padding:12px;text-align:center;">
        <div style="font-size:20px;font-weight:800;color:var(--accent-green);">${customers.length}</div>
        <div style="font-size:11px;color:var(--text-muted);">Customers</div>
      </div>
      <div class="card" style="padding:12px;text-align:center;">
        <div style="font-size:20px;font-weight:800;color:var(--accent-orange);">${visits.filter((v) => v.followUpDate).length}</div>
        <div style="font-size:11px;color:var(--text-muted);">Follow-ups</div>
      </div>
    </div>

    <div class="card service-panel" style="margin-bottom:16px;">
      <h3 class="section-title" style="margin-bottom:12px;">Log New Visit</h3>
      <div class="form-group">
        <label class="form-label">Select Customer</label>
        <select id="vis-doctor" class="form-control">
          ${customers.map((c) => `<option value="${esc(c.id)}">${esc(c.name)} — ${esc(c.firmName || c.city || c.phone || 'Customer')}</option>`).join('')}
        </select>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div class="form-group">
          <label class="form-label">Visit Purpose</label>
          <select id="vis-type" class="form-control">
            <option>Product Detailing</option>
            <option>Reminder Card</option>
            <option>Sample Drop</option>
            <option>Order Follow-up</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Follow-up Date</label>
          <input type="date" id="vis-followup" class="form-control" />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Primary Product Detailed</label>
        <select id="vis-product" class="form-control">
          ${products.slice(0, 20).map((p) => `<option value="${esc(p.brandName)}">${esc(p.brandName)}</option>`).join('')}
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Call Remarks</label>
        <textarea id="vis-notes" class="form-control" rows="2" placeholder="Doctor feedback, sample requests, prescription commitment..."></textarea>
      </div>
      <button type="button" id="vis-submit-btn" class="btn btn-primary btn-full">Save Field Visit</button>
    </div>

    <h3 class="section-title" style="margin-bottom:10px;">Recent Visit Timeline</h3>
    <div style="display:flex;flex-direction:column;gap:10px;">
      ${visits.map((v) => `
        <div class="card" style="padding:14px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
            <strong style="font-size:14px;">${esc(v.doctorName)}</strong>
            <span class="badge badge-gst">${esc(v.visitType)}</span>
          </div>
          <div style="font-size:11.5px;color:var(--text-muted);margin-bottom:6px;">${esc(v.date)} ${esc(v.time || '')} • ${esc(v.location || '')}</div>
          <div style="font-size:12.5px;color:var(--text-secondary);margin-bottom:6px;">${esc(v.notes)}</div>
          <div class="chip-list">
            ${(v.products || []).map((pr) => `<span class="chip" style="padding:3px 9px;font-size:11px;">${esc(pr)}</span>`).join('')}
          </div>
        </div>
      `).join('')}
    </div>
  `;

  bindSubBar();

  document.getElementById('vis-submit-btn')?.addEventListener('click', () => {
    const docId = document.getElementById('vis-doctor').value;
    const doc = customers.find((c) => c.id === docId);
    const now = new Date();
    store.addVisit({
      doctorId: docId,
      doctorName: doc?.name || 'Customer',
      date: now.toISOString().slice(0, 10),
      time: now.toTimeString().slice(0, 5),
      visitType: document.getElementById('vis-type').value,
      products: [document.getElementById('vis-product').value],
      location: doc?.address || doc?.city || 'Territory Visit',
      notes: document.getElementById('vis-notes').value.trim() || 'Completed clinical detailing call.',
      followUpDate: document.getElementById('vis-followup').value
    });
    showToast('Field visit logged!', 'success');
  });
}

/* ================================================================
   6. COMPANY ANNOUNCEMENTS
================================================================ */
function renderAnnouncements(container) {
  const config = store.getConfig();
  const announcements = config.announcements || [];

  container.innerHTML = `
    ${renderSubBar(`${config.brand.appName} Announcements`)}

    <div style="display:flex;flex-direction:column;gap:12px;">
      ${announcements.map((a) => `
        <article class="card" style="padding:15px;border-left:4px solid ${a.unread ? 'var(--accent-orange)' : 'var(--brand-primary)'};">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <span class="badge ${a.category === 'Launch' ? 'badge-new' : a.category === 'Scheme' ? 'badge-upcoming' : 'badge-gst'}">${esc(a.category)}</span>
            <span style="font-size:11.5px;color:var(--text-muted);">${esc(a.date)}</span>
          </div>
          <h3 style="margin:0 0 6px;font-size:15px;font-weight:700;">${esc(a.title)}</h3>
          <p style="margin:0 0 10px;font-size:13px;color:var(--text-secondary);">${esc(a.summary)}</p>
          <button type="button" class="btn btn-sm btn-secondary ann-read-btn" data-ann-id="${esc(a.id)}">Read Circular</button>
        </article>
      `).join('')}
    </div>
  `;

  bindSubBar();

  container.querySelectorAll('.ann-read-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = announcements.find((a) => a.id === btn.dataset.annId);
      if (!item) return;
      store.markAnnouncementRead(item.id);
      openModal({
        title: item.title,
        content: `
          <div style="margin-bottom:10px;"><span class="badge badge-gst">${esc(item.category)}</span> <span style="font-size:12px;color:var(--text-muted);margin-left:8px;">${esc(item.date)}</span></div>
          <p style="font-size:14px;line-height:1.6;color:var(--text-primary);">${esc(item.body)}</p>
        `
      });
    });
  });
}
