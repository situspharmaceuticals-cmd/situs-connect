import { store, getDisplayUserName } from '../state.js';
import { icon, brandLogoSvg } from '../icons.js';
import { getProductPackagingSrc } from '../packaging-art.js';
import { showToast } from './toast.js';
import {
  openCartModal,
  openNotificationsModal,
  openProfileDrawer,
  openFilterModal,
  openProductDetailModal
} from './modals.js';

let isListening = false;

export function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderHeaderAndNav() {
  const headerEl = document.getElementById('app-header');
  const navEl = document.getElementById('app-bottom-nav');
  if (!headerEl || !navEl) return;

  const state = store.getState();
  const config = store.getConfig();

  if (!state.isLoggedIn) {
    headerEl.style.display = 'none';
    navEl.style.display = 'none';
    return;
  }

  headerEl.style.display = '';
  navEl.style.display = '';

  const isSearchFocused = document.activeElement?.id === 'global-search-input';
  if (isSearchFocused) {
    return;
  }

  const cartCount = store.getCartItemCount();
  const unreadNotifs = state.notifications.filter((n) => n.unread).length;
  const displayName = getDisplayUserName(state, config);
  const initials = (displayName || 'SP')
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const filters = state.productFilters;
  const hasActiveFilters =
    filters.forms.length > 0 ||
    filters.divisions.length > 0 ||
    filters.specialities.length > 0 ||
    filters.manufacturers.length > 0 ||
    filters.tag !== 'all';

  const brandBadgeHtml = config.brand.logoUrl
    ? `<img src="${escapeHtml(config.brand.logoUrl)}" alt="${escapeHtml(config.brand.appName)}" />`
    : brandLogoSvg(config.brand.appName, config.brand.shortCode);

  const avatarHtml = state.user.avatarUrl
    ? `<img src="${escapeHtml(state.user.avatarUrl)}" alt="${escapeHtml(displayName)}" style="width:100%;height:100%;object-fit:cover;" />`
    : escapeHtml(initials);

  headerEl.innerHTML = `
    <div class="header-inner">
      <div class="header-top-row">
        <div class="header-greeting-wrap">
          <div class="header-brand-badge" title="${escapeHtml(config.brand.appName)}">${brandBadgeHtml}</div>
          <div class="header-greeting-text">
            <span class="header-welcome">${escapeHtml(config.header.greetingText)}</span>
            <div class="header-username-row">
              <span class="header-username">${escapeHtml(displayName)}</span>
            </div>
          </div>
        </div>

        <div class="header-actions">
          ${state.adminImpersonating ? `<button type="button" id="hdr-exit-impersonate" class="btn btn-sm" style="background:#FEF3C7;color:#92400E;font-weight:800;padding:5px 10px;border-radius:99px;font-size:11px;">← Admin</button>` : ''}
          <button type="button" class="profile-avatar-btn" id="hdr-profile-btn" aria-label="User Profile">
            ${avatarHtml}
          </button>
        </div>
      </div>

      ${(state.userRole !== 'admin' || state.activeTab === 'home' || state.activeTab === 'speciality' || state.activeTab === 'products' || (state.activeTab === 'about' && ['customizer:catalog', 'customizer:products'].includes(state.activeSubScreen))) ? `
      <div class="global-search-wrap">
        <span class="global-search-icon">${icon('search', 18)}</span>
        <input
          type="search"
          id="global-search-input"
          class="global-search-input"
          placeholder="${escapeHtml(config.header.searchPlaceholder)}"
          value="${escapeHtml(state.productFilters.search || '')}"
          autocomplete="off"
        />
        <button type="button" class="search-action-btn voice-btn ${isListening ? 'listening' : ''}" id="hdr-voice-btn" aria-label="Voice Search" title="Voice Search">
          ${icon('mic', 17)}
        </button>
        <button type="button" class="search-action-btn" id="hdr-filter-btn" aria-label="Filter Products" title="Filter Products">
          ${icon('filter', 16)}
          ${hasActiveFilters ? '<span class="filter-active-dot"></span>' : ''}
        </button>
        <div id="global-search-dropdown" class="search-dropdown" style="display:none;"></div>
      </div>
      ` : ''}
    </div>
  `;

  // Bottom Navigation (Admin: Home, Speciality, Products, Orders, Cart; Customer: Speciality, Products, Cart, Orders)
  const allNavTabs = (config.navigation || []).filter(
    (t) => t.visible !== false && t.id !== 'about' && t.id !== 'visuals'
  );
  const specialityTab = { id: 'speciality', label: 'Speciality', icon: 'star' };
  const cartTab = { id: 'cart', label: cartCount > 0 ? `Cart (${cartCount})` : 'Cart', icon: 'cart', isCart: true };
  let adminNavTabs = allNavTabs.filter((t) => t.id !== 'cart' && t.id !== 'speciality');
  const homeIdx = adminNavTabs.findIndex((t) => t.id === 'home');
  adminNavTabs.splice(homeIdx >= 0 ? homeIdx + 1 : 0, 0, specialityTab);
  const ordersIdx = adminNavTabs.findIndex((t) => t.id === 'orders');
  if (ordersIdx >= 0) {
    adminNavTabs.splice(ordersIdx + 1, 0, cartTab);
  } else {
    adminNavTabs.push(cartTab);
  }
  const navTabs = state.userRole === 'customer'
    ? [
        specialityTab,
        { id: 'products', label: 'Products', icon: 'box' },
        cartTab,
        { id: 'orders', label: 'Orders', icon: 'document' }
      ]
    : adminNavTabs;
  navEl.style.gridTemplateColumns = `repeat(${navTabs.length}, 1fr)`;
  navEl.innerHTML = navTabs
    .map((tab) => {
      const active = !tab.isCart && state.activeTab === tab.id ? 'active' : '';
      const orderBadge = tab.id === 'orders' && state.userRole === 'admin' ? (state.unseenOrderCount || 0) : 0;
      return `
        <button type="button" class="bottom-nav-btn ${active}" data-tab="${escapeHtml(tab.id)}" aria-current="${active ? 'page' : 'false'}">
          <span class="nav-icon-pill" style="position:relative;">
            ${icon(tab.icon, 20)}
            ${orderBadge > 0 ? `<span style="position:absolute;top:-3px;right:-4px;min-width:16px;height:16px;padding:0 4px;border-radius:999px;background:var(--red-badge,#E53935);color:#FFF;font-size:10px;font-weight:800;display:flex;align-items:center;justify-content:center;line-height:1;">${orderBadge}</span>` : ''}
          </span>
          <span class="bottom-nav-label">${escapeHtml(tab.label)}</span>
        </button>
      `;
    })
    .join('');

  // Ensure any legacy floating WhatsApp button is removed
  document.getElementById('floating-whatsapp-btn')?.remove();

  // Bind Header Events
  document.getElementById('hdr-exit-impersonate')?.addEventListener('click', () => {
    store.exitCustomerView();
    showToast('Returned to Admin Panel', 'info');
  });
  document.getElementById('hdr-cart-btn')?.addEventListener('click', openCartModal);
  document.getElementById('hdr-notif-btn')?.addEventListener('click', openNotificationsModal);
  document.getElementById('hdr-profile-btn')?.addEventListener('click', openProfileDrawer);
  document.getElementById('hdr-filter-btn')?.addEventListener('click', openFilterModal);

  const searchInput = document.getElementById('global-search-input');
  const dropdown = document.getElementById('global-search-dropdown');

  if (searchInput && dropdown) {
    const updateDropdown = (query) => {
      const q = query.trim().toLowerCase();
      if (!q) {
        dropdown.style.display = 'none';
        return;
      }
      const matches = store.getState().products.filter((p) => {
        const text = `${p.brandName} ${p.composition} ${p.form} ${p.manufacturer} ${(p.specialities || []).join(' ')}`.toLowerCase();
        return text.includes(q);
      });

      if (matches.length === 0) {
        dropdown.innerHTML = `<div style="padding:14px;text-align:center;font-size:13px;color:var(--text-muted);">No matching products for "${escapeHtml(query)}"</div>`;
        dropdown.style.display = 'block';
        return;
      }

      const brand = config.brand.appName;
      dropdown.innerHTML =
        matches
          .slice(0, 6)
          .map(
            (p) => `
          <button type="button" class="search-dropdown-item" data-prod-id="${escapeHtml(p.id)}">
            <img src="${getProductPackagingSrc(p, brand)}" alt="" style="width:40px;height:40px;object-fit:contain;border-radius:8px;background:#F8FAFC;padding:2px;" />
            <div style="flex:1;min-width:0;">
              <div style="font-size:13.5px;font-weight:700;color:var(--text-primary);">${escapeHtml(p.brandName)}</div>
              <div style="font-size:11.5px;color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(p.composition)}</div>
            </div>
            <span style="font-size:12.5px;font-weight:700;color:var(--brand-primary);">${escapeHtml(config.brand.currency)}${p.mrp}</span>
          </button>
        `
          )
          .join('') +
        `<button type="button" id="search-see-all-btn" class="btn btn-secondary btn-sm btn-full" style="margin-top:6px;">View all ${matches.length} results in Catalog</button>`;

      dropdown.style.display = 'block';

      dropdown.querySelectorAll('[data-prod-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          dropdown.style.display = 'none';
          openProductDetailModal(btn.dataset.prodId);
        });
      });

      document.getElementById('search-see-all-btn')?.addEventListener('click', () => {
        dropdown.style.display = 'none';
        store.setFilters({ search: searchInput.value });
        store.navigate('products');
      });
    };

    searchInput.addEventListener('input', (e) => {
      updateDropdown(e.target.value);
      if (store.getState().activeTab === 'products') {
        store.setFilters({ search: e.target.value });
      }
    });

    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        dropdown.style.display = 'none';
        store.setFilters({ search: searchInput.value });
        store.navigate('products');
      }
    });

    document.addEventListener(
      'click',
      (evt) => {
        if (!evt.target.closest('.global-search-wrap')) {
          dropdown.style.display = 'none';
        }
      },
      { once: false }
    );
  }

  // Voice Search
  document.getElementById('hdr-voice-btn')?.addEventListener('click', () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast('Voice mic unavailable in this browser — type to search molecules or brands.', 'info');
      searchInput?.focus();
      return;
    }
    if (isListening) return;
    try {
      const rec = new SpeechRec();
      rec.lang = 'en-IN';
      rec.interimResults = false;
      isListening = true;
      document.getElementById('hdr-voice-btn')?.classList.add('listening');
      showToast('Listening... speak a product or molecule name', 'info', 2500);

      rec.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript || '';
        isListening = false;
        document.getElementById('hdr-voice-btn')?.classList.remove('listening');
        if (transcript) {
          store.setFilters({ search: transcript });
          store.navigate('products');
          showToast(`Searched: "${transcript}"`, 'success');
        }
      };
      rec.onerror = () => {
        isListening = false;
        document.getElementById('hdr-voice-btn')?.classList.remove('listening');
        showToast('Voice capture cancelled or permission denied.', 'info');
      };
      rec.onend = () => {
        isListening = false;
        document.getElementById('hdr-voice-btn')?.classList.remove('listening');
      };
      rec.start();
    } catch {
      isListening = false;
      showToast('Voice recognition could not start.', 'error');
    }
  });

  // Bind Bottom Navigation
  navEl.querySelectorAll('.bottom-nav-btn[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.tab === 'cart') {
        openCartModal();
        return;
      }
      store.navigate(btn.dataset.tab, null);
    });
  });

  document.getElementById('nav-whatsapp-order')?.addEventListener('click', () => {
    const curState = store.getState();
    const lines = ['Hello Situs Pharmaceuticals, I would like to place an order:'];
    if (curState.cart.length > 0) {
      curState.cart.forEach((entry, idx) => {
        const prod = curState.products.find((p) => p.id === entry.productId);
        if (prod) lines.push(`${idx + 1}. ${prod.brandName} — ${entry.qty} ${entry.unitType}`);
      });
    }
    const url = `https://wa.me/918884743043?text=${encodeURIComponent(lines.join('\n'))}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  });
}
