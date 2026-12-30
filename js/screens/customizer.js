import { store, normalizePhone } from '../state.js';
import { icon } from '../icons.js';
import { triggerBlobDownload } from '../pdf-generator.js';
import { openModal, closeModal } from '../components/modals.js';
import { showToast } from '../components/toast.js';

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function readFileAsDataUrl(file) {
  return new Promise((resolve) => {
    if (!file) return resolve('');
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

let activeCustTab = 'catalog';
let activeCatalogSubTab = 'list';
let activeCustomersSubTab = 'users';
let activeCustomerTypeFilter = 'all';
let catalogSearchQuery = '';
let catalogListScrollTop = 0;
let catalogWindowScrollY = 0;

function restoreCatalogScrollPosition() {
  const listEl = document.getElementById('cust-prod-list');
  if (listEl) {
    listEl.scrollTop = catalogListScrollTop;
  }
  if (catalogWindowScrollY > 0) {
    window.scrollTo(0, catalogWindowScrollY);
  }
}

export function renderCustomizerScreen(container, initialTab = null) {
  if (initialTab) activeCustTab = initialTab;
  const state = store.getState();
  const config = store.getConfig();

  const hadSamePanel = Boolean(document.getElementById('cust-panel-host'));
  const modalIsOpen = Boolean(document.getElementById('modal-root')?.classList.contains('open'));
  const prevListEl = document.getElementById('cust-prod-list');
  if (prevListEl && !modalIsOpen) {
    catalogListScrollTop = prevListEl.scrollTop;
  }
  if (!hadSamePanel) {
    catalogWindowScrollY = 0;
  } else if (!modalIsOpen) {
    catalogWindowScrollY = window.scrollY;
  }

  const activeEl = document.activeElement;
  const searchWasFocused = activeEl?.id === 'cust-prod-search';
  const searchSelStart = searchWasFocused ? activeEl.selectionStart : null;
  const searchSelEnd = searchWasFocused ? activeEl.selectionEnd : null;

  container.innerHTML = `<div id="cust-panel-host"></div>`;

  const panel = document.getElementById('cust-panel-host');
  if (activeCustTab === 'customers') renderCustomersPanel(panel, state, config);
  else if (activeCustTab === 'brand') renderBrandThemePanel(panel, config);
  else if (activeCustTab === 'home') renderHomeNavPanel(panel, config);
  else if (activeCustTab === 'catalog') renderCatalogPanel(panel, state, config);
  else if (activeCustTab === 'specialities') renderSpecialitiesPanel(panel, state, config);
  else if (activeCustTab === 'about') renderAboutPayPanel(panel, config);
  else renderCatalogPanel(panel, state, config);

  if (hadSamePanel) {
    restoreCatalogScrollPosition();
    requestAnimationFrame(restoreCatalogScrollPosition);
  }

  if (searchWasFocused) {
    const nextSearch = document.getElementById('cust-prod-search');
    if (nextSearch) {
      nextSearch.focus({ preventScroll: true });
      if (searchSelStart !== null && searchSelEnd !== null) {
        try { nextSearch.setSelectionRange(searchSelStart, searchSelEnd); } catch {}
      }
    }
  }
}

/* ================================================================
   0. CUSTOMERS & LOGIN ACCESS PANEL
================================================================ */
function openCustomerEditorModal(existing = null) {
  const isEdit = Boolean(existing);
  const c = existing || { name: '', phone: '', firmName: '', city: '', customerType: 'presentation', active: true };
  openModal({
    title: isEdit ? 'Edit Customer' : 'Add Customer',
    content: `
      <div class="form-group">
        <label class="form-label">Customer Name</label>
        <input type="text" id="ce-name" class="form-control" value="${esc(c.name)}" placeholder="e.g. Ramesh Gupta" />
      </div>
      <div class="form-group">
        <label class="form-label">Mobile Number *</label>
        <input type="tel" inputmode="numeric" id="ce-phone" class="form-control" value="${esc(c.phone)}" placeholder="10-digit mobile" maxlength="14" />
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div class="form-group">
          <label class="form-label">Firm / Store</label>
          <input type="text" id="ce-firm" class="form-control" value="${esc(c.firmName || '')}" placeholder="Medical Store" />
        </div>
        <div class="form-group">
          <label class="form-label">City / Area</label>
          <input type="text" id="ce-city" class="form-control" value="${esc(c.city || '')}" placeholder="City" />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Customer Type</label>
        <select id="ce-type" class="form-control">
          <option value="presentation" ${(c.customerType || 'presentation') === 'presentation' ? 'selected' : ''}>Presentation (PTR Only)</option>
          <option value="net_rate" ${c.customerType === 'net_rate' ? 'selected' : ''}>Net Rate</option>
          <option value="scheme" ${c.customerType === 'scheme' ? 'selected' : ''}>Scheme (PTR + Scheme)</option>
        </select>
      </div>
      ${isEdit ? `
        <label style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;margin-top:4px;">
          <input type="checkbox" id="ce-active" ${c.active !== false ? 'checked' : ''} /> Login Active
        </label>
      ` : ''}
    `,
    footer: `<button type="button" id="ce-save-btn" class="btn btn-primary btn-full">${isEdit ? 'Save Changes' : 'Add Customer'}</button>`,
    onMount: () => {
      document.getElementById('ce-save-btn')?.addEventListener('click', () => {
        const name = document.getElementById('ce-name').value.trim();
        const phone = document.getElementById('ce-phone').value.trim();
        const firmName = document.getElementById('ce-firm').value.trim();
        const city = document.getElementById('ce-city').value.trim();
        const customerType = document.getElementById('ce-type').value;
        const digits = phone.replace(/\D/g, '');
        if (digits.length < 10) {
          showToast('Enter a valid 10-digit mobile number', 'error');
          return;
        }
        if (isEdit) {
          const active = document.getElementById('ce-active')?.checked !== false;
          store.updateCustomer(c.id, {
            name: name || firmName || 'Pharmacy Partner',
            phone,
            firmName: firmName || 'Registered Pharmacy',
            city,
            customerType,
            active
          });
          showToast('Customer updated!', 'success');
        } else {
          store.addCustomer({
            name: name || firmName || 'Pharmacy Partner',
            firmName: firmName || 'Registered Pharmacy',
            phone,
            city,
            customerType
          });
          showToast(`Customer +91 ${digits.slice(-10)} added!`, 'success');
        }
        closeModal();
      });
    }
  });
}

function openAdminEditorModal(idx, currentPhone, currentName, onSave) {
  openModal({
    title: 'Edit Admin Access',
    content: `
      <div class="form-group">
        <label class="form-label" for="ae-name">Admin Name</label>
        <input type="text" id="ae-name" class="form-control" value="${esc(currentName)}" placeholder="e.g. Ammar" />
      </div>
      <div class="form-group">
        <label class="form-label" for="ae-phone">Mobile Number *</label>
        <input type="tel" inputmode="numeric" id="ae-phone" class="form-control" value="${esc(currentPhone)}" placeholder="10-digit mobile" maxlength="14" />
      </div>
    `,
    footer: `<button type="button" id="ae-save-btn" class="btn btn-primary btn-full">Save Admin</button>`,
    onMount: () => {
      document.getElementById('ae-save-btn')?.addEventListener('click', () => {
        const name = document.getElementById('ae-name')?.value.trim() || '';
        const digits = normalizePhone(document.getElementById('ae-phone')?.value || '');
        if (digits.length < 10) {
          showToast('Enter a valid 10-digit mobile number', 'error');
          return;
        }
        onSave({ idx, name, phone: digits });
        closeModal();
      });
    }
  });
}

function renderCustomersPanel(panel, state, config) {
  const customers = state.customers || [];
  const adminPhones = config.auth?.adminPhones || ['6360985923'];
  const adminNames = config.auth?.adminNames || {};
  const activeAdminPhone = state.userRole === 'admin' && !state.user?.viaPin ? normalizePhone(state.user?.phone) : '';
  const typeLabels = {
    presentation: 'Presentation',
    net_rate: 'Net Rate',
    scheme: 'Scheme'
  };

  const filteredCustomers = activeCustomerTypeFilter === 'all'
    ? customers
    : customers.filter((c) => (c.customerType || 'presentation') === activeCustomerTypeFilter);

  const subTabsHtml = `
    <div style="display:flex;gap:6px;margin-bottom:12px;">
      <button type="button" class="cust-subtab-btn" data-subtab="users" style="flex:1;padding:7px 10px;border-radius:8px;font-size:12px;font-weight:600;border:1px solid ${activeCustomersSubTab === 'users' ? 'var(--brand-primary)' : 'var(--border-subtle)'};background:${activeCustomersSubTab === 'users' ? 'var(--brand-primary)' : 'var(--surface-card)'};color:${activeCustomersSubTab === 'users' ? '#fff' : 'var(--text-primary)'};cursor:pointer;">Customers (${customers.length})</button>
      <button type="button" class="cust-subtab-btn" data-subtab="admins" style="flex:1;padding:7px 10px;border-radius:8px;font-size:12px;font-weight:600;border:1px solid ${activeCustomersSubTab === 'admins' ? 'var(--brand-primary)' : 'var(--border-subtle)'};background:${activeCustomersSubTab === 'admins' ? 'var(--brand-primary)' : 'var(--surface-card)'};color:${activeCustomersSubTab === 'admins' ? '#fff' : 'var(--text-primary)'};cursor:pointer;">Admin Access (${adminPhones.length})</button>
    </div>
  `;

  let bodyHtml = '';
  if (activeCustomersSubTab === 'users') {
    bodyHtml = `
      <div class="card service-panel" style="margin-bottom:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
          <select id="ac-type-filter" class="form-control" style="padding:6px 10px;font-size:12.5px;width:auto;">
            <option value="all" ${activeCustomerTypeFilter === 'all' ? 'selected' : ''}>All Types (${customers.length})</option>
            <option value="presentation" ${activeCustomerTypeFilter === 'presentation' ? 'selected' : ''}>Presentation</option>
            <option value="net_rate" ${activeCustomerTypeFilter === 'net_rate' ? 'selected' : ''}>Net Rate</option>
            <option value="scheme" ${activeCustomerTypeFilter === 'scheme' ? 'selected' : ''}>Scheme</option>
          </select>
          <button type="button" id="ac-open-add-btn" class="btn btn-sm btn-primary" style="min-width:34px;font-weight:700;font-size:16px;padding:4px 10px;" title="Add Customer">+</button>
        </div>

        <div style="display:flex;flex-direction:column;gap:8px;">
          ${filteredCustomers.length === 0 ? `<p style="font-size:13px;color:var(--text-muted);margin:0;">No customers found.</p>` : filteredCustomers.map((c) => `
            <div style="padding:10px 12px;border:1px solid var(--border-subtle);border-radius:10px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <div style="min-width:0;">
                <div style="font-size:13.5px;font-weight:700;color:var(--text-primary);">
                  ${esc(c.name)}
                  <span class="badge ${c.active !== false ? 'badge-new' : 'badge-upcoming'}" style="margin-left:4px;font-size:10px;">${esc(typeLabels[c.customerType || 'presentation'] || 'Presentation')}</span>
                </div>
                <div style="font-size:12px;color:var(--brand-primary);font-weight:600;margin-top:2px;">+91 ${esc(c.phone)}</div>
                ${c.firmName || c.city ? `<div style="font-size:11px;color:var(--text-muted);">${esc(c.firmName || '')}${c.city ? ` • ${esc(c.city)}` : ''}</div>` : ''}
              </div>
              <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                <button type="button" class="btn btn-sm btn-secondary ac-edit-btn" data-id="${esc(c.id)}" style="font-size:12px;padding:4px 10px;">Edit</button>
                <button type="button" class="btn btn-sm btn-danger ac-del" data-id="${esc(c.id)}">${icon('trash', 13)}</button>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  } else {
    bodyHtml = `
      <div class="card service-panel" style="margin-bottom:14px;">
        <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px;">
          <input type="text" id="admin-name-add" class="form-control" placeholder="Admin Name" style="flex:1 1 120px;min-width:0;font-size:13px;" />
          <input type="tel" inputmode="numeric" id="admin-phone-add" class="form-control" placeholder="10-digit mobile" maxlength="14" style="flex:1 1 130px;min-width:0;font-size:13px;" />
          <button type="button" id="admin-phone-add-btn" class="btn btn-primary btn-sm" style="white-space:nowrap;flex-shrink:0;">+ Add</button>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${adminPhones.map((ph, idx) => {
            const norm = normalizePhone(ph);
            const name = String(adminNames[norm] || '').trim();
            const isActiveUser = activeAdminPhone && activeAdminPhone === norm;
            return `
              <div style="padding:10px 12px;border:1px solid var(--border-subtle);border-radius:10px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <div style="min-width:0;">
                  <div style="font-size:13.5px;font-weight:700;color:${name ? 'var(--text-primary)' : 'var(--text-muted)'};display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    <span>${esc(name || 'Unnamed Admin')}</span>
                    ${isActiveUser ? `<span class="badge badge-new" style="font-size:10px;">Logged In</span>` : ''}
                  </div>
                  <div style="font-size:12px;color:var(--brand-primary);font-weight:600;margin-top:2px;">+91 ${esc(norm)}</div>
                </div>
                <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
                  <button type="button" class="btn btn-sm btn-secondary admin-phone-edit" data-idx="${idx}" style="font-size:12px;padding:4px 10px;">Edit</button>
                  <button type="button" class="btn btn-sm btn-danger admin-phone-del" data-idx="${idx}">${icon('trash', 13)}</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  panel.innerHTML = subTabsHtml + bodyHtml;

  panel.querySelectorAll('.cust-subtab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCustomersSubTab = btn.dataset.subtab;
      renderCustomersPanel(panel, store.getState(), store.getConfig());
    });
  });

  document.getElementById('ac-type-filter')?.addEventListener('change', (e) => {
    activeCustomerTypeFilter = e.target.value;
    renderCustomersPanel(panel, store.getState(), store.getConfig());
  });

  document.getElementById('ac-open-add-btn')?.addEventListener('click', () => openCustomerEditorModal(null));

  panel.querySelectorAll('.ac-edit-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cust = customers.find((c) => c.id === btn.dataset.id);
      if (cust) openCustomerEditorModal(cust);
    });
  });

  panel.querySelectorAll('.ac-del').forEach((btn) => {
    btn.addEventListener('click', () => {
      store.deleteCustomer(btn.dataset.id);
      showToast('Customer removed', 'info');
    });
  });

  document.getElementById('admin-phone-add-btn')?.addEventListener('click', () => {
    const adminName = document.getElementById('admin-name-add')?.value.trim() || '';
    const raw = document.getElementById('admin-phone-add')?.value || '';
    const digits = normalizePhone(raw);
    if (digits.length < 10) {
      showToast('Enter a valid 10-digit mobile number', 'error');
      return;
    }
    if (adminPhones.map(normalizePhone).includes(digits)) {
      showToast('Number already has Admin access', 'info');
      return;
    }
    const nextPhones = [...adminPhones, digits];
    const nextNames = { ...adminNames };
    if (adminName) nextNames[digits] = adminName;
    store.updateConfigOverrides((current) => ({
      ...current,
      auth: { ...(current.auth || {}), adminPhones: nextPhones, adminNames: nextNames }
    }));
    showToast(`Added ${adminName ? `${adminName} (+91 ${digits})` : `+91 ${digits}`} as Admin`, 'success');
  });

  panel.querySelectorAll('.admin-phone-edit').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      const oldPhone = normalizePhone(adminPhones[idx] || '');
      const oldName = String(adminNames[oldPhone] || '').trim();
      openAdminEditorModal(idx, oldPhone, oldName, ({ name, phone }) => {
        const duplicateIdx = adminPhones.findIndex((p, i) => i !== idx && normalizePhone(p) === phone);
        if (duplicateIdx >= 0) {
          showToast('Another Admin entry already uses this number', 'error');
          return;
        }
        const nextPhones = adminPhones.map((p, i) => (i === idx ? phone : p));
        const nextNames = { ...adminNames };
        if (oldPhone && oldPhone !== phone) delete nextNames[oldPhone];
        if (name) nextNames[phone] = name;
        else delete nextNames[phone];

        store.updateConfigOverrides((current) => ({
          ...current,
          auth: { ...(current.auth || {}), adminPhones: nextPhones, adminNames: nextNames }
        }));
        const curState = store.getState();
        if (curState.userRole === 'admin' && !curState.user?.viaPin && normalizePhone(curState.user?.phone) === phone) {
          store.setState({
            user: { ...curState.user, name: name || 'Admin Profile' }
          });
        }
        showToast('Admin details saved!', 'success');
      });
    });
  });

  panel.querySelectorAll('.admin-phone-del').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (adminPhones.length <= 1) {
        showToast('Keep at least one Admin mobile number', 'error');
        return;
      }
      const delIdx = Number(btn.dataset.idx);
      const delPhone = normalizePhone(adminPhones[delIdx] || '');
      const nextPhones = adminPhones.filter((_, i) => i !== delIdx);
      const nextNames = { ...adminNames };
      if (delPhone) delete nextNames[delPhone];
      store.updateConfigOverrides((current) => ({
        ...current,
        auth: { ...(current.auth || {}), adminPhones: nextPhones, adminNames: nextNames }
      }));
      showToast('Admin number removed', 'info');
    });
  });
}

/* ================================================================
   1. BRAND & THEME PANEL
================================================================ */
function renderBrandThemePanel(panel, config) {
  const presets = [
    { name: 'Corporate Blue', primary: '#0D47A1', light: '#1565C0', dark: '#082E6B', soft: '#E3F2FD' },
    { name: 'Clinical Emerald', primary: '#065F46', light: '#059669', dark: '#064E3B', soft: '#D1FAE5' },
    { name: 'Indigo Pharma', primary: '#312E81', light: '#4338CA', dark: '#1E1B4B', soft: '#E0E7FF' },
    { name: 'Med Teal', primary: '#0F766E', light: '#0D9488', dark: '#115E59', soft: '#CCFBF1' },
    { name: 'Crimson Bio', primary: '#9F1239', light: '#E11D48', dark: '#881337', soft: '#FFE4E6' }
  ];

  panel.innerHTML = `
    <div class="card service-panel" style="margin-bottom:14px;">
      <h3 class="section-title" style="margin-bottom:12px;">Quick Color Presets</h3>
      <div class="swatch-grid">
        ${presets.map((p, i) => `
          <button type="button" class="theme-preset-btn" data-preset="${i}">
            <span style="width:18px;height:18px;border-radius:6px;background:${p.primary};flex-shrink:0;"></span>
            <span>${esc(p.name)}</span>
          </button>
        `).join('')}
      </div>
    </div>

    <div class="card service-panel" style="margin-bottom:14px;">
      <h3 class="section-title" style="margin-bottom:12px;">Brand Identity</h3>
      <div class="form-group">
        <label class="form-label">Application / Company Name</label>
        <input type="text" id="cb-name" class="form-control" value="${esc(config.brand.appName)}" />
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div class="form-group">
          <label class="form-label">Short Code</label>
          <input type="text" id="cb-short" class="form-control" value="${esc(config.brand.shortCode)}" maxlength="4" />
        </div>
        <div class="form-group">
          <label class="form-label">Currency Symbol</label>
          <input type="text" id="cb-currency" class="form-control" value="${esc(config.brand.currency)}" maxlength="4" />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Corporate Tagline</label>
        <input type="text" id="cb-tagline" class="form-control" value="${esc(config.brand.tagline)}" />
      </div>
      <div class="form-group">
        <label class="form-label">Watermark & Certificate Issuer</label>
        <input type="text" id="cb-issuer" class="form-control" value="${esc(config.brand.certificateIssuer)}" />
      </div>
      <div class="form-group">
        <label class="form-label">Header Greeting & Search Placeholder</label>
        <div style="display:grid;grid-template-columns:1fr 1.5fr;gap:8px;">
          <input type="text" id="cb-greet" class="form-control" value="${esc(config.header.greetingText)}" />
          <input type="text" id="cb-search-ph" class="form-control" value="${esc(config.header.searchPlaceholder)}" />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Custom App Logo (Optional)</label>
        <div style="display:flex;gap:8px;align-items:center;">
          <input type="file" id="cb-logo-file" accept="image/*" class="form-control" />
          ${config.brand.logoUrl ? `<button type="button" id="cb-clear-logo" class="btn btn-sm btn-danger">Clear</button>` : ''}
        </div>
      </div>
    </div>

    <div class="card service-panel" style="margin-bottom:14px;">
      <h3 class="section-title" style="margin-bottom:12px;">Theme Colors & Typography</h3>
      <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-bottom:12px;">
        <label class="form-group" style="margin:0;">
          <span class="form-label">Primary Color</span>
          <input type="color" id="ct-primary" class="form-control" style="height:42px;padding:4px;" value="${esc(config.theme.primaryColor)}" />
        </label>
        <label class="form-group" style="margin:0;">
          <span class="form-label">Primary Light</span>
          <input type="color" id="ct-light" class="form-control" style="height:42px;padding:4px;" value="${esc(config.theme.primaryLight)}" />
        </label>
        <label class="form-group" style="margin:0;">
          <span class="form-label">Page Background</span>
          <input type="color" id="ct-bg" class="form-control" style="height:42px;padding:4px;" value="${esc(config.theme.pageBg)}" />
        </label>
        <label class="form-group" style="margin:0;">
          <span class="form-label">Accent Orange/Red</span>
          <input type="color" id="ct-orange" class="form-control" style="height:42px;padding:4px;" value="${esc(config.theme.orangeAccent)}" />
        </label>
        <label class="form-group" style="margin:0;">
          <span class="form-label">Success Green</span>
          <input type="color" id="ct-green" class="form-control" style="height:42px;padding:4px;" value="${esc(config.theme.greenSuccess)}" />
        </label>
        <label class="form-group" style="margin:0;">
          <span class="form-label">Soft Blue Tint</span>
          <input type="color" id="ct-soft" class="form-control" style="height:42px;padding:4px;" value="${esc(config.theme.softBlue)}" />
        </label>
      </div>

      <div class="form-group">
        <label class="form-label">Card Corner Radius: <strong id="ct-rad-val">${config.theme.borderRadius}px</strong></label>
        <input type="range" id="ct-radius" class="reminder-range" min="6" max="24" value="${config.theme.borderRadius}" />
      </div>

      <button type="button" id="save-brand-theme" class="btn btn-primary btn-full">Apply Brand & Theme Changes</button>
    </div>
  `;

  panel.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = presets[Number(btn.dataset.preset)];
      store.updateConfigOverrides({
        theme: {
          primaryColor: p.primary,
          primaryLight: p.light,
          primaryDark: p.dark,
          softBlue: p.soft
        }
      });
      showToast(`Applied ${p.name} theme!`, 'success');
    });
  });

  document.getElementById('ct-radius')?.addEventListener('input', (e) => {
    document.getElementById('ct-rad-val').textContent = `${e.target.value}px`;
  });

  document.getElementById('cb-logo-file')?.addEventListener('change', async (e) => {
    const dataUrl = await readFileAsDataUrl(e.target.files?.[0]);
    if (dataUrl) {
      store.updateConfigOverrides({ brand: { logoUrl: dataUrl } });
      showToast('Custom logo uploaded!', 'success');
    }
  });

  document.getElementById('cb-clear-logo')?.addEventListener('click', () => {
    store.updateConfigOverrides({ brand: { logoUrl: '' } });
    showToast('Reverted to vector emblem', 'info');
  });

  document.getElementById('save-brand-theme')?.addEventListener('click', () => {
    const appName = document.getElementById('cb-name').value.trim() || 'Situs Pharma';
    const issuer = document.getElementById('cb-issuer').value.trim() || appName;
    store.updateConfigOverrides({
      brand: {
        appName,
        shortCode: document.getElementById('cb-short').value.trim() || 'SP',
        currency: document.getElementById('cb-currency').value.trim() || '₹',
        tagline: document.getElementById('cb-tagline').value.trim(),
        watermarkText: issuer,
        certificateIssuer: issuer
      },
      header: {
        greetingText: document.getElementById('cb-greet').value.trim() || 'Welcome Back,',
        searchPlaceholder: document.getElementById('cb-search-ph').value.trim()
      },
      theme: {
        primaryColor: document.getElementById('ct-primary').value,
        primaryLight: document.getElementById('ct-light').value,
        pageBg: document.getElementById('ct-bg').value,
        orangeAccent: document.getElementById('ct-orange').value,
        greenSuccess: document.getElementById('ct-green').value,
        softBlue: document.getElementById('ct-soft').value,
        borderRadius: Number(document.getElementById('ct-radius').value)
      }
    });
    showToast('Brand & Theme saved!', 'success');
  });
}

/* ================================================================
   2. BANNERS, SERVICES & NAVIGATION PANEL
================================================================ */
function renderHomeNavPanel(panel, config) {
  panel.innerHTML = `
    <!-- Hero Banners Manager -->
    <div class="card service-panel">
      <div class="section-header">
        <h3 class="section-title">Hero Promotional Banners</h3>
        <button type="button" id="add-banner-btn" class="btn btn-sm btn-secondary">+ Add Banner</button>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;background:#F8FAFC;border-radius:12px;border:1px solid var(--border-subtle);margin-bottom:12px;">
        <div>
          <div style="font-size:13.5px;font-weight:700;">Show Banners in Customer Panel</div>
          <div style="font-size:11.5px;color:var(--text-muted);">Turn ON/OFF promotional banners on the customer Products screen</div>
        </div>
        <button type="button" id="toggle-customer-banners" class="toggle-switch ${config.showCustomerBanners ? 'on' : ''}" aria-label="Toggle customer banners"></button>
      </div>
      <div style="display:flex;flex-direction:column;gap:10px;">
        ${config.heroBanners.map((b, i) => `
          <div style="padding:12px;border:1px solid var(--border-subtle);border-radius:12px;display:flex;justify-content:space-between;align-items:center;gap:10px;">
            <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
              ${b.imageUrl ? `<img src="${esc(b.imageUrl)}" alt="" style="width:48px;height:48px;border-radius:10px;object-fit:cover;flex-shrink:0;" />` : ''}
              <div style="min-width:0;">
                <span class="badge badge-gst">${esc(b.badge)}</span>
                <div style="font-size:13.5px;font-weight:700;margin-top:4px;">${esc(b.title)}</div>
                <div style="font-size:11.5px;color:var(--text-muted);">${esc(b.subtitle)}</div>
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-shrink:0;">
              <button type="button" class="btn btn-sm btn-secondary edit-banner-btn" data-idx="${i}">Edit / Image</button>
              <button type="button" class="btn btn-sm btn-danger del-banner-btn" data-idx="${i}">${icon('trash', 14)}</button>
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  document.getElementById('toggle-customer-banners')?.addEventListener('click', (e) => {
    const nextVal = !e.currentTarget.classList.contains('on');
    store.updateConfigOverrides({ showCustomerBanners: nextVal });
    showToast(nextVal ? 'Customer banners turned ON' : 'Customer banners turned OFF', 'info');
  });

  panel.querySelectorAll('.edit-banner-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      const b = config.heroBanners[idx];
      if (!b) return;
      let imgUrl = b.imageUrl || '';
      openModal({
        title: 'Edit Banner & Image',
        content: `
          <div class="form-group"><label class="form-label">Badge Label</label><input id="eb-badge" class="form-control" value="${esc(b.badge)}" /></div>
          <div class="form-group"><label class="form-label">Title</label><input id="eb-title" class="form-control" value="${esc(b.title)}" /></div>
          <div class="form-group"><label class="form-label">Subtitle</label><textarea id="eb-sub" class="form-control" rows="2">${esc(b.subtitle)}</textarea></div>
          <div class="form-group"><label class="form-label">Banner Image (Upload new or replace)</label><input type="file" id="eb-img" accept="image/*" class="form-control" /></div>
          ${imgUrl ? `<button type="button" id="eb-clear-img" class="btn btn-sm btn-danger">Remove Current Banner Image</button>` : ''}
        `,
        footer: `<button type="button" id="eb-save" class="btn btn-primary btn-full">Save Banner Changes</button>`,
        onMount: () => {
          document.getElementById('eb-img')?.addEventListener('change', async (e) => {
            imgUrl = await readFileAsDataUrl(e.target.files?.[0]);
          });
          document.getElementById('eb-clear-img')?.addEventListener('click', () => {
            imgUrl = '';
            showToast('Image cleared — click Save to apply', 'info');
          });
          document.getElementById('eb-save')?.addEventListener('click', () => {
            const next = config.heroBanners.map((item, i) =>
              i === idx
                ? {
                    ...item,
                    badge: document.getElementById('eb-badge').value.trim() || item.badge,
                    title: document.getElementById('eb-title').value.trim() || item.title,
                    subtitle: document.getElementById('eb-sub').value.trim(),
                    imageUrl: imgUrl
                  }
                : item
            );
            store.updateConfigOverrides({ heroBanners: next });
            closeModal();
            showToast('Banner updated!', 'success');
          });
        }
      });
    });
  });

  panel.querySelectorAll('.del-banner-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (config.heroBanners.length <= 1) {
        showToast('Keep at least 1 hero banner', 'error');
        return;
      }
      const next = config.heroBanners.filter((_, i) => i !== Number(btn.dataset.idx));
      store.updateConfigOverrides({ heroBanners: next });
      showToast('Banner deleted', 'info');
    });
  });

  document.getElementById('add-banner-btn')?.addEventListener('click', () => {
    openModal({
      title: 'New Hero Banner',
      content: `
        <div class="form-group"><label class="form-label">Badge Label</label><input id="nb-badge" class="form-control" value="FEATURED OFFER" /></div>
        <div class="form-group"><label class="form-label">Title</label><input id="nb-title" class="form-control" placeholder="Banner headline..." /></div>
        <div class="form-group"><label class="form-label">Subtitle</label><textarea id="nb-sub" class="form-control" rows="2"></textarea></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div class="form-group"><label class="form-label">CTA Text</label><input id="nb-cta" class="form-control" value="Explore Catalog" /></div>
          <div class="form-group"><label class="form-label">Contact Phone</label><input id="nb-phone" class="form-control" value="${esc(config.company.contact.phone)}" /></div>
        </div>
        <div class="form-group"><label class="form-label">Banner Image (Optional)</label><input type="file" id="nb-img" accept="image/*" class="form-control" /></div>
      `,
      footer: `<button type="button" id="nb-save" class="btn btn-primary btn-full">Add Hero Banner</button>`,
      onMount: () => {
        let imgUrl = '';
        document.getElementById('nb-img')?.addEventListener('change', async (e) => {
          imgUrl = await readFileAsDataUrl(e.target.files?.[0]);
        });
        document.getElementById('nb-save')?.addEventListener('click', () => {
          const title = document.getElementById('nb-title').value.trim();
          if (!title) return showToast('Enter banner title', 'error');
          const next = [
            ...config.heroBanners,
            {
              id: `banner-${Date.now()}`,
              badge: document.getElementById('nb-badge').value.trim() || 'FEATURED',
              title,
              subtitle: document.getElementById('nb-sub').value.trim(),
              ctaText: document.getElementById('nb-cta').value.trim() || 'Explore',
              ctaTab: 'products',
              phone: document.getElementById('nb-phone').value.trim(),
              gradientStart: config.theme.primaryColor,
              gradientEnd: config.theme.primaryLight,
              imageUrl: imgUrl
            }
          ];
          store.updateConfigOverrides({ heroBanners: next });
          closeModal();
          showToast('Hero banner added!', 'success');
        });
      }
    });
  });
}

/* ================================================================
   3. PRODUCTS & LISTS PANEL
================================================================ */
function filterCatalogEntries(products, query) {
  const indexed = (products || []).map((p, idx) => ({ prod: p, slNo: idx + 1 }));
  const q = String(query || '').trim().toLowerCase();
  if (!q) return indexed;
  const numQ = q.startsWith('#') ? q.slice(1).trim() : q;
  const isDigits = /^\d+$/.test(numQ);
  return indexed.filter(({ prod: p, slNo }) => {
    if (isDigits && String(slNo) === numQ) return true;
    const haystack = [
      slNo,
      p.brandName,
      p.composition,
      p.form,
      p.division,
      p.packing,
      ...(p.specialities || [])
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

function buildCatalogListRowsHtml(entries, config) {
  if (entries.length === 0) {
    return `
      <div style="padding:20px 12px;text-align:center;color:var(--text-muted);font-size:13px;">
        No matching products found.
      </div>
    `;
  }
  const currency = esc(config.brand.currency || '₹');
  return entries
    .map(({ prod: p, slNo }) => `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border:1px solid var(--border-subtle);border-radius:8px;">
        <div style="display:flex;align-items:center;gap:9px;min-width:0;flex:1;">
          <span style="min-width:28px;height:24px;padding:0 6px;border-radius:999px;background:#F1F5F9;color:#111827;font-size:11.5px;font-weight:800;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${slNo}</span>
          <div style="min-width:0;flex:1;">
            <div style="font-size:13px;font-weight:600;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(p.brandName)}</div>
            <div style="font-size:11px;color:var(--text-muted);">${esc(p.form)}${p.division ? ` • ${esc(p.division)}` : ''} • MRP ${currency}${p.mrp} • Net ${currency}${p.netRate ?? 0}</div>
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0;">
          <button type="button" class="btn btn-sm btn-secondary cust-edit-prod" data-id="${esc(p.id)}" style="font-size:12px;padding:4px 10px;">Edit</button>
          <button type="button" class="btn btn-sm btn-danger cust-del-prod" data-id="${esc(p.id)}">${icon('trash', 13)}</button>
        </div>
      </div>
    `)
    .join('');
}

function renderCatalogPanel(panel, state, config) {
  const prevListEl = document.getElementById('cust-prod-list');
  if (prevListEl) {
    catalogListScrollTop = prevListEl.scrollTop;
  }

  const specs = config.specialities || [];
  const products = state.products || [];

  const subTabs = [
    { id: 'list', label: 'Product List' },
    { id: 'specs', label: 'Specialities' },
    { id: 'divs', label: 'Divisions' },
    { id: 'bulk', label: 'Bulk Upload' }
  ];

  const subMenuHtml = `
    <div style="display:flex;gap:6px;overflow-x:auto;margin-bottom:12px;padding-bottom:2px;">
      ${subTabs.map((t) => {
        const active = activeCatalogSubTab === t.id;
        return `<button type="button" class="cat-subtab-btn" data-subtab="${t.id}" style="flex:1;white-space:nowrap;padding:7px 10px;border-radius:8px;font-size:12px;font-weight:600;border:1px solid ${active ? 'var(--brand-primary)' : 'var(--border-subtle)'};background:${active ? 'var(--brand-primary)' : 'var(--surface-card)'};color:${active ? '#fff' : 'var(--text-primary)'};cursor:pointer;">${t.label}</button>`;
      }).join('')}
    </div>
  `;

  let bodyHtml = '';
  if (activeCatalogSubTab === 'list') {
    const filteredEntries = filterCatalogEntries(products, catalogSearchQuery);
    const hasQuery = Boolean(catalogSearchQuery.trim());
    const countLabel = hasQuery
      ? `Products (${filteredEntries.length} / ${products.length})`
      : `Products (${products.length})`;

    bodyHtml = `
      <div class="card service-panel" style="margin-bottom:0;">
        <div class="section-header">
          <h3 class="section-title" id="cust-prod-count" style="font-size:14px;">${countLabel}</h3>
          <div style="display:flex;gap:6px;align-items:center;">
            ${products.length === 0 ? `<button type="button" id="cust-load-default-btn" class="btn btn-sm btn-secondary" style="font-size:11.5px;padding:4px 10px;">Load Catalog</button>` : ''}
            <button type="button" id="cust-add-prod-btn" class="btn btn-sm btn-primary" style="min-width:32px;font-weight:700;font-size:15px;padding:3px 10px;">+</button>
          </div>
        </div>
        <div style="position:relative;display:flex;align-items:center;margin-bottom:10px;">
          <span style="position:absolute;left:11px;color:var(--text-muted);display:inline-flex;pointer-events:none;">${icon('search', 15)}</span>
          <input
            type="search"
            id="cust-prod-search"
            class="form-control"
            value="${esc(catalogSearchQuery)}"
            placeholder="Search by Sl. No., brand, composition, division, form..."
            autocomplete="off"
            style="padding:8px 34px 8px 34px;font-size:13px;"
          />
          <button
            type="button"
            id="cust-prod-search-clear"
            aria-label="Clear search"
            style="position:absolute;right:8px;width:24px;height:24px;border-radius:50%;border:none;background:var(--bg-muted,#F1F5F9);color:var(--text-secondary);font-size:14px;font-weight:700;display:${hasQuery ? 'inline-flex' : 'none'};align-items:center;justify-content:center;cursor:pointer;"
          >×</button>
        </div>
        <div id="cust-prod-list" style="display:flex;flex-direction:column;gap:6px;">
          ${buildCatalogListRowsHtml(filteredEntries, config)}
        </div>
      </div>
    `;
  } else if (activeCatalogSubTab === 'specs') {
    bodyHtml = `
      <div class="card service-panel" style="margin-bottom:12px;">
        <div style="display:flex;gap:8px;align-items:center;">
          <input type="text" id="cat-sp-name" class="form-control" placeholder="New speciality name" style="font-size:13px;" />
          <button type="button" id="cat-sp-add-btn" class="btn btn-primary btn-sm" style="white-space:nowrap;">+ Add</button>
        </div>
      </div>
      <div class="card service-panel" style="margin-bottom:14px;">
        <h3 class="section-title" style="font-size:14px;margin-bottom:8px;">Specialities (${specs.length})</h3>
        <div style="display:flex;flex-direction:column;gap:6px;max-height:420px;overflow-y:auto;">
          ${specs.map((sp, idx) => {
            const count = products.filter((p) => (p.specialities || []).includes(sp.name)).length;
            return `
              <div style="padding:8px 10px;border:1px solid var(--border-subtle);border-radius:8px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <div style="min-width:0;">
                  <div style="font-size:13px;font-weight:600;color:var(--text-primary);">${esc(sp.name)}</div>
                  <div style="font-size:11px;color:var(--text-muted);">${count} item${count === 1 ? '' : 's'}</div>
                </div>
                <div style="display:flex;gap:6px;flex-shrink:0;">
                  <button type="button" class="btn btn-sm btn-secondary cat-sp-add-prod" data-spec="${esc(sp.name)}" title="Add to ${esc(sp.name)}" style="min-width:30px;font-weight:700;font-size:14px;padding:3px 9px;">+</button>
                  <button type="button" class="btn btn-sm btn-danger cat-sp-del" data-idx="${idx}">${icon('trash', 13)}</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  } else if (activeCatalogSubTab === 'divs') {
    bodyHtml = `
      <div class="card service-panel" style="margin-bottom:14px;">
        <h3 class="section-title" style="font-size:14px;margin-bottom:8px;">Divisions</h3>
        <div class="form-group">
          <label class="form-label" style="font-size:12px;">Divisions (comma-separated)</label>
          <input type="text" id="cust-divs" class="form-control" value="${esc(config.divisions.join(', '))}" style="font-size:13px;" />
        </div>
        <button type="button" id="save-lists-btn" class="btn btn-primary btn-sm">Update Divisions</button>
      </div>
    `;
  } else {
    bodyHtml = `
      <div class="card service-panel" style="margin-bottom:14px;">
        <h3 class="section-title" style="font-size:14px;margin-bottom:6px;">Bulk Upload Products (CSV)</h3>
        <p style="margin:0 0 10px;font-size:12px;color:var(--text-muted);line-height:1.4;">
          Download the CSV template, fill in your products, and upload it to add or update items in bulk.
        </p>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button type="button" id="bulk-csv-template" class="btn btn-secondary btn-full" style="font-size:13px;">
            ${icon('download', 15)} Download CSV Template
          </button>
          <label class="btn btn-primary btn-full" style="cursor:pointer;font-size:13px;">
            ${icon('upload', 15)} Upload Products CSV
            <input type="file" id="bulk-csv-file" accept=".csv,text/csv" style="display:none;" />
          </label>
          <label class="btn btn-outline btn-full" style="cursor:pointer;font-size:13px;">
            ${icon('upload', 15)} Bulk Upload Images (Name = Brand)
            <input type="file" id="bulk-img-files" accept="image/*" multiple style="display:none;" />
          </label>
        </div>
        <p style="margin:8px 0 0;font-size:11px;color:var(--text-muted);line-height:1.4;">
          Tip: Name image files after the brand (e.g. <code>SITUCIP-500.jpg</code>). Original size and quality are preserved.
        </p>
      </div>
    `;
  }

  panel.innerHTML = subMenuHtml + bodyHtml;

  panel.querySelectorAll('.cat-subtab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCatalogSubTab = btn.dataset.subtab;
      renderCatalogPanel(panel, store.getState(), store.getConfig());
    });
  });

  document.getElementById('bulk-csv-template')?.addEventListener('click', () => {
    const header = 'brandName,composition,packing,form,division,speciality,mrp,ptr,gst,scheme,netRate,indications,outOfStock';
    const csvStr = (v) => `"${String(v ?? '').replace(/\r?\n/g, ' ').replace(/"/g, '""')}"`;
    const curProducts = store.getState().products || [];
    const rows = curProducts.length > 0
      ? curProducts.map((p) => [
          csvStr(p.brandName || ''),
          csvStr(p.composition || ''),
          csvStr(p.packing || ''),
          csvStr(p.form || ''),
          csvStr(p.division || ''),
          csvStr(Array.isArray(p.specialities) ? p.specialities.filter(Boolean).join(' | ') : (p.speciality || '')),
          Number(p.mrp ?? 0),
          Number(p.ptr ?? 0),
          Number(p.gst ?? 5),
          csvStr(p.scheme || '10+10'),
          Number(p.netRate ?? 0),
          csvStr(p.indications || ''),
          Boolean(p.outOfStock)
        ].join(','))
      : ['"SITUCIP-500","Ciprofloxacin 500mg","10x10","Tablet","Situs Main","General Medicine",120,91.43,5,"10+10",50.29,"Bacterial infections",false'];
    const csvContent = `\uFEFF${header}\n${rows.join('\n')}\n`;
    triggerBlobDownload(new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }), 'situs-products-template.csv');
    showToast(
      curProducts.length > 0
        ? `Exported ${curProducts.length} products to CSV template!`
        : 'CSV template downloaded!',
      'success'
    );
  });

  document.getElementById('bulk-csv-file')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '').replace(/^\uFEFF/, '').trim();
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) {
        showToast('CSV file has no product rows', 'error');
        return;
      }
      const parseRow = (line) => {
        const cols = [];
        let cur = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i += 1) {
          const ch = line[i];
          if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') { cur += '"'; i += 1; }
            else inQuotes = !inQuotes;
          } else if (ch === ',' && !inQuotes) {
            cols.push(cur.trim());
            cur = '';
          } else {
            cur += ch;
          }
        }
        cols.push(cur.trim());
        return cols;
      };

      const headers = parseRow(lines[0]).map((h) => h.toLowerCase());
      const curProducts = [...store.getState().products];
      let added = 0;
      let updated = 0;

      for (let i = 1; i < lines.length; i += 1) {
        const vals = parseRow(lines[i]);
        const get = (key) => {
          const idx = headers.indexOf(key.toLowerCase());
          return idx >= 0 ? (vals[idx] || '').trim() : '';
        };
        const brandName = get('brandName');
        const composition = get('composition');
        if (!brandName || !composition) continue;

        const mrpRaw = get('mrp');
        const gstRaw = get('gst');
        const ptrRaw = get('ptr');
        const netRaw = get('netRate');
        const mrp = mrpRaw !== '' && !Number.isNaN(Number(mrpRaw)) ? Number(mrpRaw) : 100;
        const gst = gstRaw !== '' && !Number.isNaN(Number(gstRaw)) ? Number(gstRaw) : 5;
        const ptr = ptrRaw !== '' && !Number.isNaN(Number(ptrRaw)) ? Number(ptrRaw) : Math.round(((mrp * 0.8) / (1 + gst / 100)) * 100) / 100;
        const netRate = netRaw !== '' && !Number.isNaN(Number(netRaw)) ? Number(netRaw) : Math.round(ptr * 0.55 * 100) / 100;
        const specsRaw = get('speciality') || get('specialities');
        const specialities = specsRaw
          ? specsRaw.split(/\s*[|;]\s*/).map((s) => s.trim()).filter(Boolean)
          : [config.specialities[0]?.name || 'General'];
        const outOfStock = ['true', '1', 'yes'].includes(get('outOfStock').toLowerCase());

        const existingIdx = curProducts.findIndex((p) => p.brandName.toLowerCase() === brandName.toLowerCase());
        const prodObj = {
          ...(existingIdx >= 0 ? curProducts[existingIdx] : {}),
          id: existingIdx >= 0 ? curProducts[existingIdx].id : `sp-${Date.now()}-${i}`,
          brandName,
          composition,
          packing: get('packing') || '10*10',
          form: get('form') || 'Tablet',
          division: get('division') || (config.divisions[0] || ''),
          specialities,
          mrp,
          ptr,
          gst,
          scheme: get('scheme') || '10+10',
          netRate,
          indications: get('indications'),
          outOfStock
        };
        if (existingIdx >= 0) {
          curProducts[existingIdx] = prodObj;
          updated += 1;
        } else {
          curProducts.unshift(prodObj);
          added += 1;
        }
      }

      if (added + updated === 0) {
        showToast('No valid rows found (brandName and composition required)', 'error');
        return;
      }
      store.setState({ products: curProducts });
      showToast(`Bulk upload complete: ${added} added, ${updated} updated`, 'success');
    };
    reader.readAsText(file);
  });

  document.getElementById('bulk-img-files')?.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

    showToast(`Uploading ${files.length} image(s)...`, 'info');
    const curProducts = [...store.getState().products];
    let matched = 0;
    let unmatched = 0;

    for (const file of files) {
      const baseName = file.name.replace(/\.[^.]+$/, '');
      const key = norm(baseName);
      const idx = curProducts.findIndex((p) => norm(p.brandName) === key);
      if (idx >= 0) {
        const dataUrl = await readFileAsDataUrl(file);
        if (dataUrl) {
          curProducts[idx] = { ...curProducts[idx], imageUrl: dataUrl };
          matched += 1;
        }
      } else {
        unmatched += 1;
      }
    }

    if (matched > 0) {
      store.setState({ products: curProducts });
      showToast(`Updated ${matched} product image(s)${unmatched ? ` (${unmatched} unmatched)` : ''}`, 'success', 3500);
    } else {
      showToast('No matching brand names found in filenames', 'error');
    }
  });

  document.getElementById('cat-sp-add-btn')?.addEventListener('click', () => {
    const name = document.getElementById('cat-sp-name')?.value.trim();
    const color = document.getElementById('cat-sp-color')?.value || '#0D47A1';
    if (!name) return showToast('Enter a speciality name', 'error');
    if (specs.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
      return showToast('Speciality already exists', 'error');
    }
    const next = [...specs, { name, icon: 'cross', color, bg: '#E3F2FD' }];
    store.updateConfigOverrides({ specialities: next });
    showToast(`Added "${name}" speciality!`, 'success');
  });

  panel.querySelectorAll('.cat-sp-del').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      const removed = specs[idx];
      store.updateConfigOverrides({ specialities: specs.filter((_, i) => i !== idx) });
      showToast(`Removed "${removed?.name || 'speciality'}"`, 'info');
    });
  });

  panel.querySelectorAll('.cat-sp-add-prod').forEach((btn) => {
    btn.addEventListener('click', () => openAssignSpecialityProductsModal(btn.dataset.spec));
  });

  document.getElementById('cust-load-default-btn')?.addEventListener('click', () => {
    store.loadDefaultCatalog();
    showToast('Catalog loaded!', 'success');
  });

  const prodListEl = document.getElementById('cust-prod-list');
  const bindProductRowEvents = () => {
    const listContainer = document.getElementById('cust-prod-list');
    if (!listContainer) return;
    listContainer.querySelectorAll('.cust-edit-prod').forEach((b) => {
      b.addEventListener('click', () => {
        catalogListScrollTop = listContainer.scrollTop;
        catalogWindowScrollY = window.scrollY;
        const prod = store.getState().products.find((p) => p.id === b.dataset.id);
        if (prod) openProductEditorModal(prod);
      });
    });
    listContainer.querySelectorAll('.cust-del-prod').forEach((b) => {
      b.addEventListener('click', () => {
        catalogListScrollTop = listContainer.scrollTop;
        catalogWindowScrollY = window.scrollY;
        const next = store.getState().products.filter((p) => p.id !== b.dataset.id);
        store.setState({ products: next });
        showToast('Product deleted', 'info');
      });
    });
  };

  if (prodListEl) {
    prodListEl.scrollTop = catalogListScrollTop;
    requestAnimationFrame(() => {
      prodListEl.scrollTop = catalogListScrollTop;
    });
    prodListEl.addEventListener(
      'scroll',
      () => {
        if (!document.getElementById('modal-root')?.classList.contains('open')) {
          catalogListScrollTop = prodListEl.scrollTop;
        }
      },
      { passive: true }
    );
    bindProductRowEvents();
  }

  const updateFilteredCatalogRows = () => {
    const curState = store.getState();
    const curConfig = store.getConfig();
    const curProducts = curState.products || [];
    const filteredEntries = filterCatalogEntries(curProducts, catalogSearchQuery);
    const hasQuery = Boolean(catalogSearchQuery.trim());
    const countEl = document.getElementById('cust-prod-count');
    if (countEl) {
      countEl.textContent = hasQuery
        ? `Products (${filteredEntries.length} / ${curProducts.length})`
        : `Products (${curProducts.length})`;
    }
    const clearBtn = document.getElementById('cust-prod-search-clear');
    if (clearBtn) {
      clearBtn.style.display = hasQuery ? 'inline-flex' : 'none';
    }
    const listContainer = document.getElementById('cust-prod-list');
    if (listContainer) {
      listContainer.innerHTML = buildCatalogListRowsHtml(filteredEntries, curConfig);
      listContainer.scrollTop = catalogListScrollTop;
      bindProductRowEvents();
    }
  };

  const searchInput = document.getElementById('cust-prod-search');
  searchInput?.addEventListener('input', (e) => {
    catalogSearchQuery = e.target.value;
    catalogListScrollTop = 0;
    updateFilteredCatalogRows();
  });

  document.getElementById('cust-prod-search-clear')?.addEventListener('click', () => {
    catalogSearchQuery = '';
    catalogListScrollTop = 0;
    if (searchInput) {
      searchInput.value = '';
      searchInput.focus();
    }
    updateFilteredCatalogRows();
  });

  document.getElementById('cust-add-prod-btn')?.addEventListener('click', () => {
    const listContainer = document.getElementById('cust-prod-list');
    if (listContainer) catalogListScrollTop = listContainer.scrollTop;
    catalogWindowScrollY = window.scrollY;
    openProductEditorModal(null);
  });

  document.getElementById('save-lists-btn')?.addEventListener('click', () => {
    const divisions = document.getElementById('cust-divs').value.split(',').map((s) => s.trim()).filter(Boolean);
    store.updateConfigOverrides({ divisions });
    showToast('Divisions updated!', 'success');
  });
}

function openAssignSpecialityProductsModal(specName) {
  const allProducts = store.getState().products || [];
  openModal({
    title: `Products in ${specName}`,
    content: `
      <div class="form-group" style="margin-bottom:10px;">
        <input type="search" id="sp-assign-search" class="form-control" placeholder="Search product or composition..." style="font-size:13px;" />
      </div>
      <div id="sp-assign-list" style="display:flex;flex-direction:column;gap:6px;max-height:360px;overflow-y:auto;">
        ${allProducts.map((p) => {
          const checked = (p.specialities || []).includes(specName);
          return `
            <label class="sp-assign-row" data-search="${esc((p.brandName + ' ' + p.composition).toLowerCase())}" style="display:flex;align-items:center;gap:10px;padding:8px 10px;border:1px solid var(--border-subtle);border-radius:8px;cursor:pointer;">
              <input type="checkbox" class="sp-assign-cb" value="${esc(p.id)}" ${checked ? 'checked' : ''} />
              <div style="min-width:0;">
                <div style="font-size:13px;font-weight:600;color:var(--text-primary);">${esc(p.brandName)}</div>
                <div style="font-size:11px;color:var(--text-muted);">${esc(p.composition)}</div>
              </div>
            </label>
          `;
        }).join('')}
      </div>
    `,
    footer: `<button type="button" id="sp-assign-save" class="btn btn-primary btn-full">Save</button>`,
    onMount: () => {
      document.getElementById('sp-assign-search')?.addEventListener('input', (e) => {
        const q = e.target.value.trim().toLowerCase();
        document.querySelectorAll('#sp-assign-list .sp-assign-row').forEach((row) => {
          row.style.display = !q || row.dataset.search.includes(q) ? 'flex' : 'none';
        });
      });

      document.getElementById('sp-assign-save')?.addEventListener('click', () => {
        const selectedIds = new Set(
          Array.from(document.querySelectorAll('#sp-assign-list .sp-assign-cb:checked')).map((cb) => cb.value)
        );
        const nextProducts = (store.getState().products || []).map((p) => {
          const curSpecs = Array.isArray(p.specialities) ? [...p.specialities] : [];
          const has = curSpecs.includes(specName);
          if (selectedIds.has(p.id) && !has) {
            return { ...p, specialities: [...curSpecs, specName] };
          }
          if (!selectedIds.has(p.id) && has) {
            return { ...p, specialities: curSpecs.filter((s) => s !== specName) };
          }
          return p;
        });
        store.setState({ products: nextProducts });
        closeModal();
        showToast(`Updated products for "${specName}"`, 'success');
      });
    }
  });
}

function openProductEditorModal(existingProd, defaultSpec = null) {
  const config = store.getConfig();
  const isEdit = Boolean(existingProd);
  const p = existingProd || {
    brandName: '',
    composition: '',
    packing: '10*10 Alu-Alu',
    form: config.productForms[0],
    division: config.divisions[0],
    specialities: [defaultSpec || config.specialities[0]?.name || 'General'],
    manufacturer: config.manufacturers[0],
    gst: 5,
    mrp: 150,
    ptr: 114.29,
    scheme: '10+10',
    netRate: 62.86,
    piecesPerBox: 10,
    isNew: true,
    isUpcoming: false,
    indications: '',
    highlights: [],
    imageUrl: ''
  };

  let uploadedImg = p.imageUrl || '';
  const initialSpecs = Array.isArray(p.specialities) && p.specialities.length > 0
    ? p.specialities.filter(Boolean)
    : [defaultSpec || config.specialities[0]?.name || 'General'];
  const specOptionNames = Array.from(new Set([
    ...(config.specialities || []).map((s) => s.name),
    ...initialSpecs
  ])).filter(Boolean);
  const initialSpecSet = new Set(initialSpecs);

  openModal({
    title: isEdit ? `Edit ${p.brandName}` : 'Add New Product',
    wide: true,
    content: `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div class="form-group"><label class="form-label">Brand Name</label><input id="pe-name" class="form-control" value="${esc(p.brandName)}" /></div>
        <div class="form-group"><label class="form-label">Packing</label><input id="pe-pack" class="form-control" value="${esc(p.packing)}" /></div>
      </div>
      <div class="form-group"><label class="form-label">Composition</label><input id="pe-comp" class="form-control" value="${esc(p.composition)}" /></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div class="form-group">
          <label class="form-label">Form</label>
          <select id="pe-form" class="form-control">${config.productForms.map((f) => `<option ${p.form === f ? 'selected' : ''}>${esc(f)}</option>`).join('')}</select>
        </div>
        <div class="form-group">
          <label class="form-label">Division</label>
          <select id="pe-div" class="form-control">
            ${config.divisions.map((d) => `<option ${p.division === d ? 'selected' : ''}>${esc(d)}</option>`).join('')}
            ${p.division && !config.divisions.includes(p.division) ? `<option selected>${esc(p.division)}</option>` : ''}
          </select>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">
        <div class="form-group"><label class="form-label">MRP</label><input type="number" step="0.01" id="pe-mrp" class="form-control" value="${p.mrp}" /></div>
        <div class="form-group"><label class="form-label">PTR (5% GST, 20% Margin)</label><input type="number" step="0.01" id="pe-ptr" class="form-control" value="${p.ptr}" /></div>
        <div class="form-group"><label class="form-label">GST %</label><input type="number" id="pe-gst" class="form-control" value="${p.gst ?? 5}" /></div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div class="form-group"><label class="form-label">Scheme</label><input id="pe-scheme" class="form-control" value="${esc(p.scheme || '10+10')}" placeholder="e.g. 10+10" /></div>
        <div class="form-group"><label class="form-label">Net Rate (${esc(config.brand.currency || '₹')})</label><input type="number" step="0.01" id="pe-netrate" class="form-control" value="${p.netRate ?? ''}" /></div>
      </div>
      <div class="form-group">
        <label class="form-label">
          <span>Specialities (tap to select multiple)</span>
          <span id="pe-spec-count" style="font-size:11px;color:var(--brand-primary);font-weight:700;">${initialSpecSet.size} selected</span>
        </label>
        <div class="chip-list" id="pe-specs-list" style="max-height:156px;overflow-y:auto;padding:8px;border:1px solid var(--border-strong);border-radius:11px;background:var(--bg-input);">
          ${specOptionNames.map((sName) => `
            <button type="button" class="chip pe-spec-chip ${initialSpecSet.has(sName) ? 'selected' : ''}" data-spec="${esc(sName)}" style="padding:5px 10px;font-size:12px;">${esc(sName)}</button>
          `).join('')}
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Indications</label>
        <input id="pe-ind" class="form-control" value="${esc(p.indications || '')}" />
      </div>
      <div style="display:flex;gap:16px;margin-bottom:12px;">
        <label style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:600;">
          <input type="checkbox" id="pe-new" ${p.isNew ? 'checked' : ''} /> Mark as NEW
        </label>
        <label style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:600;">
          <input type="checkbox" id="pe-up" ${p.isUpcoming ? 'checked' : ''} /> Mark as UPCOMING
        </label>
        <label style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:600;color:#DC2626;">
          <input type="checkbox" id="pe-out-of-stock" ${p.outOfStock ? 'checked' : ''} /> Out of Stock
        </label>
      </div>
      <div class="form-group">
        <label class="form-label">Custom Packaging Image (Optional)</label>
        <input type="file" id="pe-img" accept="image/*" class="form-control" />
      </div>
    `,
    footer: `<button type="button" id="pe-save" class="btn btn-primary btn-full">${isEdit ? 'Save Product Changes' : 'Create Product'}</button>`,
    onMount: () => {
      const savedScrollTop = catalogListScrollTop;
      const savedWinY = catalogWindowScrollY;
      const keepBackgroundScroll = () => {
        catalogListScrollTop = savedScrollTop;
        catalogWindowScrollY = savedWinY;
        restoreCatalogScrollPosition();
      };
      requestAnimationFrame(keepBackgroundScroll);
      document.getElementById('modal-close-btn')?.addEventListener('click', () => {
        requestAnimationFrame(keepBackgroundScroll);
      });
      document.getElementById('modal-backdrop')?.addEventListener('click', (e) => {
        if (e.target.id === 'modal-backdrop') {
          requestAnimationFrame(keepBackgroundScroll);
        }
      });

      document.getElementById('pe-img')?.addEventListener('change', async (e) => {
        uploadedImg = await readFileAsDataUrl(e.target.files?.[0]);
      });

      const specCountEl = document.getElementById('pe-spec-count');
      document.querySelectorAll('#pe-specs-list .pe-spec-chip').forEach((chip) => {
        chip.addEventListener('click', () => {
          chip.classList.toggle('selected');
          const count = document.querySelectorAll('#pe-specs-list .pe-spec-chip.selected').length;
          if (specCountEl) specCountEl.textContent = `${count} selected`;
        });
      });

      const mrpInput = document.getElementById('pe-mrp');
      const ptrInput = document.getElementById('pe-ptr');
      const gstInput = document.getElementById('pe-gst');
      const recalcPtr = () => {
        const m = Number(mrpInput?.value || 0);
        const g = Number(gstInput?.value ?? 5);
        if (ptrInput && m > 0) {
          ptrInput.value = Math.round(((m * 0.8) / (1 + g / 100)) * 100) / 100;
        }
      };
      mrpInput?.addEventListener('input', recalcPtr);
      gstInput?.addEventListener('input', recalcPtr);

      document.getElementById('pe-save')?.addEventListener('click', () => {
        const brandName = document.getElementById('pe-name').value.trim();
        const composition = document.getElementById('pe-comp').value.trim();
        if (!brandName || !composition) {
          showToast('Brand Name and Composition are required', 'error');
          return;
        }
        const selectedSpecs = Array.from(
          document.querySelectorAll('#pe-specs-list .pe-spec-chip.selected')
        ).map((el) => el.dataset.spec).filter(Boolean);
        if (selectedSpecs.length === 0) {
          showToast('Select at least one speciality', 'error');
          return;
        }
        const mrpVal = Number(document.getElementById('pe-mrp').value || 100);
        const gstVal = Number(document.getElementById('pe-gst').value || 5);
        const ptrVal = Number(document.getElementById('pe-ptr').value || Math.round(((mrpVal * 0.8) / (1 + gstVal / 100)) * 100) / 100);
        const netRateVal = Number(document.getElementById('pe-netrate').value || Math.round(ptrVal * 0.55 * 100) / 100);
        const prodObj = {
          ...p,
          id: isEdit ? p.id : `sp-${Date.now()}`,
          brandName,
          composition,
          packing: document.getElementById('pe-pack').value.trim() || '10*10',
          form: document.getElementById('pe-form').value,
          division: document.getElementById('pe-div').value,
          specialities: selectedSpecs,
          mrp: mrpVal,
          ptr: ptrVal,
          gst: gstVal,
          scheme: document.getElementById('pe-scheme').value.trim() || '10+10',
          netRate: netRateVal,
          isNew: document.getElementById('pe-new').checked,
          isUpcoming: document.getElementById('pe-up').checked,
          outOfStock: document.getElementById('pe-out-of-stock').checked,
          indications: document.getElementById('pe-ind').value.trim(),
          imageUrl: uploadedImg
        };

        const curProducts = [...store.getState().products];
        if (isEdit) {
          const idx = curProducts.findIndex((item) => item.id === p.id);
          if (idx >= 0) curProducts[idx] = prodObj;
          catalogListScrollTop = savedScrollTop;
          catalogWindowScrollY = savedWinY;
        } else {
          curProducts.unshift(prodObj);
          catalogListScrollTop = 0;
        }
        store.setState({ products: curProducts });
        closeModal();
        if (isEdit) {
          restoreCatalogScrollPosition();
          requestAnimationFrame(keepBackgroundScroll);
        }
        showToast(isEdit ? 'Product updated!' : 'New product added!', 'success');
      });
    }
  });
}

/* ================================================================
   3B. SPECIALITIES MANAGER (Add, Delete & Assign Products)
================================================================ */
function renderSpecialitiesPanel(panel, state, config) {
  const specs = config.specialities || [];
  const products = state.products || [];

  panel.innerHTML = `
    <div class="card service-panel" style="margin-bottom:14px;">
      <h3 class="section-title" style="margin-bottom:10px;">Add New Speciality</h3>
      <div style="display:grid;grid-template-columns:1.5fr 1fr;gap:10px;">
        <div class="form-group">
          <label class="form-label">Speciality Name</label>
          <input type="text" id="sp-new-name" class="form-control" placeholder="e.g. Hepatology" />
        </div>
        <div class="form-group">
          <label class="form-label">Accent Color</label>
          <input type="color" id="sp-new-color" class="form-control" value="#0D47A1" style="height:42px;padding:4px;" />
        </div>
      </div>
      <button type="button" id="sp-add-btn" class="btn btn-primary btn-full">+ Add Speciality</button>
    </div>

    <div class="card service-panel">
      <h3 class="section-title" style="margin-bottom:10px;">Manage Specialities (${specs.length})</h3>
      <div style="display:flex;flex-direction:column;gap:8px;">
        ${specs.map((sp, idx) => {
          const count = products.filter((p) => (p.specialities || []).includes(sp.name)).length;
          return `
            <div style="padding:10px 12px;border:1px solid var(--border-subtle);border-radius:12px;display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <div style="min-width:0;">
                <div style="font-size:13.5px;font-weight:700;color:${esc(sp.color || 'var(--text-primary)')};">${esc(sp.name)}</div>
                <div style="font-size:11.5px;color:var(--text-muted);">${count} product${count === 1 ? '' : 's'} assigned</div>
              </div>
              <div style="display:flex;gap:6px;flex-shrink:0;">
                <button type="button" class="btn btn-sm btn-secondary sp-edit-prods" data-name="${esc(sp.name)}">Products</button>
                <button type="button" class="btn btn-sm btn-danger sp-del-btn" data-idx="${idx}">${icon('trash', 14)}</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;

  document.getElementById('sp-add-btn')?.addEventListener('click', () => {
    const name = document.getElementById('sp-new-name')?.value.trim();
    const color = document.getElementById('sp-new-color')?.value || '#0D47A1';
    if (!name) {
      showToast('Enter a speciality name', 'error');
      return;
    }
    if (specs.some((s) => s.name.toLowerCase() === name.toLowerCase())) {
      showToast('Speciality already exists', 'error');
      return;
    }
    const next = [...specs, { name, icon: 'cross', color, bg: '#E3F2FD' }];
    store.updateConfigOverrides({ specialities: next });
    showToast(`Added "${name}" speciality!`, 'success');
  });

  panel.querySelectorAll('.sp-del-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      const removed = specs[idx];
      const next = specs.filter((_, i) => i !== idx);
      store.updateConfigOverrides({ specialities: next });
      showToast(`Removed "${removed?.name || 'speciality'}"`, 'info');
    });
  });

  panel.querySelectorAll('.sp-edit-prods').forEach((btn) => {
    btn.addEventListener('click', () => {
      const specName = btn.dataset.name;
      openModal({
        title: `Products in ${specName}`,
        wide: true,
        content: `
          <input type="search" id="sp-prod-search" class="form-control" placeholder="Search products..." style="margin-bottom:10px;" />
          <div style="max-height:55vh;overflow-y:auto;display:flex;flex-direction:column;gap:6px;" id="sp-prod-list">
            ${products.map((p) => {
              const checked = (p.specialities || []).includes(specName);
              return `
                <label class="card sp-prod-row" data-search="${esc((p.brandName + ' ' + p.composition).toLowerCase())}" style="padding:10px 12px;display:flex;align-items:center;gap:10px;cursor:pointer;">
                  <input type="checkbox" class="sp-prod-chk" data-pid="${esc(p.id)}" ${checked ? 'checked' : ''} />
                  <div style="min-width:0;flex:1;">
                    <div style="font-size:13px;font-weight:700;">${esc(p.brandName)}</div>
                    <div style="font-size:11px;color:var(--text-muted);">${esc(p.composition)}</div>
                  </div>
                </label>
              `;
            }).join('')}
          </div>
        `,
        footer: `<button type="button" id="sp-prod-save" class="btn btn-primary btn-full">Save Speciality Products</button>`,
        onMount: () => {
          document.getElementById('sp-prod-search')?.addEventListener('input', (e) => {
            const q = e.target.value.trim().toLowerCase();
            document.querySelectorAll('.sp-prod-row').forEach((row) => {
              row.style.display = row.dataset.search.includes(q) ? 'flex' : 'none';
            });
          });
          document.getElementById('sp-prod-save')?.addEventListener('click', () => {
            const selectedIds = new Set(
              Array.from(document.querySelectorAll('.sp-prod-chk:checked')).map((el) => el.dataset.pid)
            );
            const updatedProducts = store.getState().products.map((p) => {
              const cur = p.specialities || [];
              if (selectedIds.has(p.id)) {
                return cur.includes(specName) ? p : { ...p, specialities: [...cur, specName] };
              }
              return cur.includes(specName) ? { ...p, specialities: cur.filter((s) => s !== specName) } : p;
            });
            store.setState({ products: updatedProducts });
            closeModal();
            showToast(`Updated products for ${specName}!`, 'success');
          });
        }
      });
    });
  });
}

/* ================================================================
   4. ABOUT, CONTACT & PAYMENT QR PANEL
================================================================ */
function renderAboutPayPanel(panel, config) {
  const c = config.company;
  panel.innerHTML = `
    <div class="card service-panel" style="margin-bottom:14px;">
      <h3 class="section-title" style="margin-bottom:10px;">Company Profile & CEO</h3>
      <div class="form-group"><label class="form-label">Company Overview</label><textarea id="ca-overview" class="form-control" rows="4">${esc(c.overview)}</textarea></div>
      <div class="form-group"><label class="form-label">Key Formulations / Brands (one per line)</label><textarea id="ca-brands" class="form-control" rows="3">${esc((c.keyBrands || []).join('\n'))}</textarea></div>
      <div class="form-group"><label class="form-label">Certifications (comma-separated)</label><input id="ca-certs" class="form-control" value="${esc((c.certifications || []).join(', '))}" /></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div class="form-group"><label class="form-label">CEO Name</label><input id="ca-ceo-name" class="form-control" value="${esc(c.ceo.name)}" /></div>
        <div class="form-group"><label class="form-label">CEO Title</label><input id="ca-ceo-role" class="form-control" value="${esc(c.ceo.role)}" /></div>
      </div>
      <div class="form-group"><label class="form-label">CEO Quote</label><input id="ca-ceo-quote" class="form-control" value="${esc(c.ceo.quote)}" /></div>
    </div>

    <div class="card service-panel" style="margin-bottom:14px;">
      <h3 class="section-title" style="margin-bottom:10px;">Contact Information</h3>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div class="form-group"><label class="form-label">Phone</label><input id="ca-phone" class="form-control" value="${esc(c.contact.phone)}" /></div>
        <div class="form-group"><label class="form-label">Email</label><input id="ca-email" class="form-control" value="${esc(c.contact.email)}" /></div>
      </div>
      <div class="form-group"><label class="form-label">Website</label><input id="ca-web" class="form-control" value="${esc(c.contact.website)}" /></div>
      <div class="form-group"><label class="form-label">Address</label><input id="ca-addr" class="form-control" value="${esc(c.contact.address)}" /></div>
      <div class="form-group"><label class="form-label">Support Hours</label><input id="ca-hours" class="form-control" value="${esc(c.contact.supportHours || '')}" /></div>
    </div>

    <div class="card service-panel">
      <h3 class="section-title" style="margin-bottom:10px;">B2B Payment & UPI QR</h3>
      <div class="form-group"><label class="form-label">UPI ID (Auto-generates scannable QR)</label><input id="ca-upi" class="form-control" value="${esc(c.payment.upiId)}" /></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div class="form-group"><label class="form-label">Bank Name</label><input id="ca-bank" class="form-control" value="${esc(c.payment.bankName)}" /></div>
        <div class="form-group"><label class="form-label">IFSC Code</label><input id="ca-ifsc" class="form-control" value="${esc(c.payment.ifsc)}" /></div>
      </div>
      <div class="form-group"><label class="form-label">Account Number</label><input id="ca-acc" class="form-control" value="${esc(c.payment.accountNo)}" /></div>
      <div class="form-group">
        <label class="form-label">Custom Payment QR Image (Optional overrides auto-QR)</label>
        <input type="file" id="ca-qr-file" accept="image/*" class="form-control" />
      </div>
      <button type="button" id="save-about-pay" class="btn btn-primary btn-full">Save About & Payment Details</button>
    </div>
  `;

  document.getElementById('ca-qr-file')?.addEventListener('change', async (e) => {
    const url = await readFileAsDataUrl(e.target.files?.[0]);
    if (url) {
      store.updateConfigOverrides({ company: { payment: { customQrUrl: url } } });
      showToast('Custom Payment QR uploaded!', 'success');
    }
  });

  document.getElementById('save-about-pay')?.addEventListener('click', () => {
    store.updateConfigOverrides({
      company: {
        overview: document.getElementById('ca-overview').value.trim(),
        keyBrands: document.getElementById('ca-brands').value.split('\n').map((s) => s.trim()).filter(Boolean),
        certifications: document.getElementById('ca-certs').value.split(',').map((s) => s.trim()).filter(Boolean),
        ceo: {
          name: document.getElementById('ca-ceo-name').value.trim(),
          role: document.getElementById('ca-ceo-role').value.trim(),
          quote: document.getElementById('ca-ceo-quote').value.trim()
        },
        contact: {
          phone: document.getElementById('ca-phone').value.trim(),
          email: document.getElementById('ca-email').value.trim(),
          website: document.getElementById('ca-web').value.trim(),
          address: document.getElementById('ca-addr').value.trim(),
          supportHours: document.getElementById('ca-hours').value.trim()
        },
        payment: {
          upiId: document.getElementById('ca-upi').value.trim(),
          bankName: document.getElementById('ca-bank').value.trim(),
          ifsc: document.getElementById('ca-ifsc').value.trim(),
          accountNo: document.getElementById('ca-acc').value.trim()
        }
      }
    });
    showToast('Company & Payment settings saved!', 'success');
  });
}

/* ================================================================
   5. GITHUB & HOSTINGER DEPLOY / EXPORT PANEL
================================================================ */
function renderExportPanel(panel) {
  panel.innerHTML = `
    <div class="card service-panel" style="margin-bottom:14px;">
      <h3 class="section-title" style="margin-bottom:8px;">Publish Customizations to GitHub & Hostinger</h3>
      <p style="margin:0 0 14px;font-size:13px;color:var(--text-secondary);line-height:1.5;">
        Changes made here are saved live in your browser immediately. To make your custom brand, theme, banners, and catalog live for <strong>all users on Hostinger</strong>, download the generated <code>site-config.js</code> below and replace <code>config/site-config.js</code> in your GitHub repository.
      </p>
      <div style="display:flex;flex-direction:column;gap:10px;">
        <button type="button" id="exp-site-config" class="btn btn-primary btn-full">
          ${icon('download', 16)} Download site-config.js for GitHub
        </button>
        <button type="button" id="exp-json-bundle" class="btn btn-secondary btn-full">
          ${icon('download', 16)} Export Full Backup JSON (Config + Products)
        </button>
        <label class="btn btn-outline btn-full" style="cursor:pointer;">
          ${icon('upload', 16)} Import Backup JSON
          <input type="file" id="imp-json-file" accept="application/json" style="display:none;" />
        </label>
        <button type="button" id="reset-all-custom" class="btn btn-danger btn-full" style="margin-top:8px;">
          Reset All Customizations to Default
        </button>
      </div>
    </div>
  `;

  document.getElementById('exp-site-config')?.addEventListener('click', () => {
    const text = store.exportSiteConfigModuleText();
    triggerBlobDownload(new Blob([text], { type: 'application/javascript' }), 'site-config.js');
    showToast('Downloaded site-config.js!', 'success');
  });

  document.getElementById('exp-json-bundle')?.addEventListener('click', () => {
    const json = JSON.stringify(store.exportConfigBundle(), null, 2);
    triggerBlobDownload(new Blob([json], { type: 'application/json' }), 'situs-pharma-backup.json');
    showToast('Backup JSON exported!', 'success');
  });

  document.getElementById('imp-json-file')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        store.importConfigBundle(parsed);
        showToast('Configuration & catalog imported!', 'success');
      } catch {
        showToast('Invalid JSON configuration file', 'error');
      }
    };
    reader.readAsText(file);
  });

  document.getElementById('bulk-img-files')?.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

    showToast(`Uploading ${files.length} image(s)...`, 'info');
    const curProducts = [...store.getState().products];
    let matched = 0;
    let unmatched = 0;

    for (const file of files) {
      const baseName = file.name.replace(/\.[^.]+$/, '');
      const key = norm(baseName);
      const idx = curProducts.findIndex((p) => norm(p.brandName) === key);
      if (idx >= 0) {
        const dataUrl = await readFileAsDataUrl(file);
        if (dataUrl) {
          curProducts[idx] = { ...curProducts[idx], imageUrl: dataUrl };
          matched += 1;
        }
      } else {
        unmatched += 1;
      }
    }

    if (matched > 0) {
      store.setState({ products: curProducts });
      showToast(`Updated ${matched} product image(s)${unmatched ? ` (${unmatched} unmatched)` : ''}`, 'success', 3500);
    } else {
      showToast('No matching brand names found in filenames', 'error');
    }
  });

  document.getElementById('reset-all-custom')?.addEventListener('click', () => {
    store.resetConfigOverrides();
    showToast('Restored default Situs Pharma settings', 'info');
  });
}
