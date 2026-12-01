import { DEFAULT_SITE_CONFIG } from '../config/site-config.js';
import {
  DEFAULT_PRODUCTS,
  DEFAULT_DOCTORS,
  DEFAULT_ORDERS,
  DEFAULT_VISITS,
  DEFAULT_USER,
  DEFAULT_CUSTOMERS
} from '../data/catalog.js';
import {
  pushOrderToCloud,
  patchOrderStatusInCloud,
  pushCustomerToCloud,
  deleteCustomerFromCloud,
  pushAppKvToCloud
} from './supabase-sync.js';

const STORAGE_KEY = 'situs_pharma_app_state_v2';

export function normalizePhone(raw = '') {
  const digits = String(raw).replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function calcPtrFromMrp(mrp, gst = 5) {
  const m = Number(mrp || 0);
  const g = Number(gst ?? 5);
  return Math.round(((m * 0.8) / (1 + g / 100)) * 100) / 100;
}

function seededNetRate(p, ptr) {
  if (p.netRate !== undefined && p.netRate !== null && p.netRate !== '') {
    return Number(p.netRate);
  }
  const seed = String(p.id || p.brandName || 'sp')
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const ratio = 0.48 + ((seed % 15) / 100); // 48% to 62% of PTR
  return Math.round(ptr * ratio * 100) / 100;
}

export function normalizeProductPricing(p) {
  const gst = 5;
  const ptr = calcPtrFromMrp(p.mrp, gst);
  return {
    ...p,
    gst,
    ptr,
    scheme: p.scheme || '10+10',
    netRate: seededNetRate(p, ptr)
  };
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function deepMerge(target, source) {
  if (!source || typeof source !== 'object') return target;
  const result = Array.isArray(target) ? [...target] : { ...target };
  for (const key of Object.keys(source)) {
    const val = source[key];
    if (Array.isArray(val)) {
      result[key] = deepClone(val);
    } else if (val && typeof val === 'object' && target[key] && typeof target[key] === 'object' && !Array.isArray(target[key])) {
      result[key] = deepMerge(target[key], val);
    } else {
      result[key] = val;
    }
  }
  return result;
}

function buildInitialState() {
  let saved = null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) saved = JSON.parse(raw);
  } catch (err) {
    console.warn('Could not read saved state:', err);
  }

  const baseState = {
    isLoggedIn: false,
    userRole: 'admin', // 'admin' | 'customer'
    currentCustomerId: null,
    activeTab: 'home',
    activeSubScreen: null,
    configOverrides: {},
    adminPriceMode: 'ptr', // 'ptr' | 'ptr_scheme' | 'net_rate'
    unseenOrderCount: 0,
    products: deepClone(DEFAULT_PRODUCTS).map(normalizeProductPricing),
    customers: deepClone(DEFAULT_CUSTOMERS),
    doctors: deepClone(DEFAULT_DOCTORS),
    orders: deepClone(DEFAULT_ORDERS),
    visits: deepClone(DEFAULT_VISITS),
    certificates: [],
    uploadedDocs: {
      priceLists: [],
      specialOffers: []
    },
    savedProductIds: ['sp-001', 'sp-005', 'sp-007'],
    cart: [
      { productId: 'sp-001', unitType: 'Box', qty: 2 },
      { productId: 'sp-002', unitType: 'Box', qty: 3 }
    ],
    cartNote: '',
    user: deepClone(DEFAULT_USER),
    notifications: [
      {
        id: 'notif-1',
        title: 'New Q4 Scheme Live',
        body: '10+2 Bonus Scheme activated for Respiratory & Antibiotic SKUs.',
        time: '2 hrs ago',
        unread: true,
        target: 'orders:offers'
      },
      {
        id: 'notif-2',
        title: 'Order SP-2026-1042 Dispatched',
        body: 'Dispatched via BlueDart Pharma Express. Expected delivery tomorrow.',
        time: 'Yesterday',
        unread: true,
        target: 'orders'
      },
      {
        id: 'notif-3',
        title: 'New Visual Aid Added',
        body: 'SITUGLIM-M2 SR & NEUROSIT-PG Visual Aid sheets are ready for detailing.',
        time: '2 days ago',
        unread: false,
        target: 'visuals'
      }
    ],
    productFilters: {
      search: '',
      forms: [],
      divisions: [],
      specialities: [],
      manufacturers: [],
      tag: 'all', // 'all' | 'new' | 'upcoming' | 'saved'
      sortBy: 'featured'
    },
    orderStatusFilter: 'All',
    reminderDraft: {
      count: 4,
      mode: 'text', // 'text' | 'image'
      slots: ['sp-001', 'sp-002', 'sp-005', 'sp-006']
    }
  };

  if (!saved) return baseState;
  const savedUser = saved.user?.name === 'Rajesh Sharma'
    ? { ...baseState.user, ...(saved.user || {}), name: DEFAULT_USER.name, phone: DEFAULT_USER.phone }
    : { ...baseState.user, ...(saved.user || {}) };

  return {
    ...baseState,
    ...saved,
    products: Array.isArray(saved.products) ? saved.products.map(normalizeProductPricing) : baseState.products,
    productFilters: { ...baseState.productFilters, ...(saved.productFilters || {}) },
    reminderDraft: { ...baseState.reminderDraft, ...(saved.reminderDraft || {}) },
    uploadedDocs: { ...baseState.uploadedDocs, ...(saved.uploadedDocs || {}) },
    user: savedUser
  };
}

class AppStore {
  constructor() {
    this.state = buildInitialState();
    this.listeners = new Set();
  }

  getState() {
    return this.state;
  }

  getConfig() {
    return deepMerge(deepClone(DEFAULT_SITE_CONFIG), this.state.configOverrides);
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (err) {
      console.warn('Storage quota warning:', err);
    }
  }

  notify() {
    this.persist();
    for (const fn of this.listeners) {
      try {
        fn(this.state, this.getConfig());
      } catch (e) {
        console.error(e);
      }
    }
  }

  setState(updater) {
    const next = typeof updater === 'function' ? updater(this.state) : updater;
    this.state = { ...this.state, ...next };
    this.notify();

    if (this.state.userRole === 'admin' && !this.state.adminImpersonating && next && typeof next === 'object') {
      const cfg = this.getConfig();
      for (const key of ['configOverrides', 'products', 'visits', 'certificates', 'uploadedDocs']) {
        if (key in next) {
          pushAppKvToCloud(cfg, key, this.state[key]).catch((err) =>
            console.warn(`Cloud sync failed for ${key}:`, err)
          );
        }
      }
    }
  }

  setStateFromCloud(patch) {
    if (!patch || typeof patch !== 'object') return;
    const normalizedPatch = { ...patch };
    if (Array.isArray(normalizedPatch.products)) {
      normalizedPatch.products = normalizedPatch.products.map(normalizeProductPricing);
    }
    this.state = { ...this.state, ...normalizedPatch };
    this.notify();
  }

  navigate(tab, subScreen = null) {
    const patch = { activeTab: tab, activeSubScreen: subScreen };
    if (tab === 'orders' && this.state.userRole === 'admin' && this.state.unseenOrderCount > 0) {
      patch.unseenOrderCount = 0;
    }
    this.setState(patch);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  openService(serviceId) {
    this.setState({ activeTab: 'home', activeSubScreen: serviceId });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  updateConfigOverrides(pathOrUpdater) {
    const current = deepClone(this.state.configOverrides);
    const updated = typeof pathOrUpdater === 'function'
      ? pathOrUpdater(current, this.getConfig())
      : deepMerge(current, pathOrUpdater);
    this.setState({ configOverrides: updated });
  }

  resetConfigOverrides() {
    this.setState({
      configOverrides: {},
      products: deepClone(DEFAULT_PRODUCTS)
    });
  }

  exportConfigBundle() {
    return {
      exportedAt: new Date().toISOString(),
      config: this.getConfig(),
      products: this.state.products
    };
  }

  exportSiteConfigModuleText() {
    const merged = this.getConfig();
    return `/**\n * SITUS PHARMA — EXPORTED CUSTOM CONFIGURATION\n * Generated on ${new Date().toLocaleString()}\n */\n\nexport const DEFAULT_SITE_CONFIG = ${JSON.stringify(merged, null, 2)};\n`;
  }

  importConfigBundle(bundle) {
    if (!bundle || typeof bundle !== 'object') {
      throw new Error('Invalid configuration file format');
    }
    const nextState = {};
    if (bundle.config) {
      nextState.configOverrides = bundle.config;
    }
    if (Array.isArray(bundle.products) && bundle.products.length > 0) {
      nextState.products = bundle.products;
    }
    this.setState(nextState);
  }

  /* ---- Cart & Checkout Actions ---- */
  addToCart(productId, unitType = 'Box', qty = 1, extra = {}) {
    const cart = [...this.state.cart];
    const existingIdx = cart.findIndex(
      (item) => item.productId === productId && item.unitType === unitType
    );
    if (existingIdx >= 0) {
      const nextSchemeCount = extra.schemeCount
        ? Number(cart[existingIdx].schemeCount || 0) + Number(extra.schemeCount)
        : cart[existingIdx].schemeCount;
      cart[existingIdx] = {
        ...cart[existingIdx],
        qty: cart[existingIdx].qty + qty,
        ...(extra.scheme ? { scheme: extra.scheme } : {}),
        ...(nextSchemeCount ? { schemeCount: nextSchemeCount } : {})
      };
    } else {
      cart.push({ productId, unitType, qty, ...extra });
    }
    this.setState({ cart });
  }

  updateCartItemQty(index, delta) {
    const cart = [...this.state.cart];
    if (!cart[index]) return;
    const nextQty = cart[index].qty + delta;
    if (nextQty <= 0) {
      cart.splice(index, 1);
    } else {
      cart[index] = { ...cart[index], qty: nextQty };
    }
    this.setState({ cart });
  }

  toggleCartItemUnit(index) {
    const cart = [...this.state.cart];
    if (!cart[index]) return;
    const prod = this.state.products.find((p) => p.id === cart[index].productId);
    const f = String(prod?.form || '').toLowerCase();
    const packUnit = (f.includes('syrup') || f.includes('ointment') || f.includes('suspension') || f.includes('cream') || f.includes('gel')) ? 'Shrink' : 'Box';
    cart[index] = {
      ...cart[index],
      unitType: cart[index].unitType === 'Piece' ? packUnit : 'Piece'
    };
    this.setState({ cart });
  }

  clearCart() {
    this.setState({ cart: [], cartNote: '' });
  }

  getCartItemCount() {
    return (this.state.cart || []).length;
  }

  getUnitPrice(product, unitType) {
    const basePtr = Number(product.ptr || Math.round(product.mrp * 0.7));
    if (unitType === 'Piece') {
      const pcs = Math.max(1, Number(product.piecesPerBox || 10));
      return Math.round((basePtr / pcs) * 100) / 100;
    }
    return basePtr;
  }

  submitOrder(note = '', deliveryDate = '') {
    if (this.state.cart.length === 0) return null;
    const items = this.state.cart
      .map((entry) => {
        const prod = this.state.products.find((p) => p.id === entry.productId);
        if (!prod) return null;
        return {
          productId: prod.id,
          brandName: prod.brandName,
          packing: prod.packing,
          unitType: entry.unitType,
          qty: entry.qty,
          ...(entry.scheme ? { scheme: entry.scheme } : {}),
          ...(entry.schemeCount ? { schemeCount: entry.schemeCount } : {}),
          unitPrice: this.getUnitPrice(prod, entry.unitType),
          gst: prod.gst ?? 5
        };
      })
      .filter(Boolean);

    const uniq = Math.random().toString(36).slice(2, 5).toUpperCase();
    const nextNum = 1044 + this.state.orders.length;
    const isCustomer = this.state.userRole === 'customer';
    const newOrder = {
      id: `SP-${new Date().getFullYear()}-${nextNum}-${uniq}`,
      createdAt: new Date().toISOString(),
      status: 'Pending',
      customerId: isCustomer ? this.state.currentCustomerId : 'admin-order',
      customerName: this.state.user.name,
      firmName: isCustomer ? this.state.user.designation : this.getConfig().brand.appName,
      customerPhone: normalizePhone(this.state.user.phone),
      deliveryDate: deliveryDate || 'Today',
      note: note.trim(),
      items
    };

    const notifications = [
      {
        id: `notif-${Date.now()}`,
        title: `Order ${newOrder.id} Placed`,
        body: `Submitted ${items.length} SKU(s) to ${this.getConfig().brand.appName} dispatch desk.`,
        time: 'Just now',
        unread: true,
        target: 'orders'
      },
      ...this.state.notifications
    ];

    const savedSet = new Set(this.state.savedProductIds || []);
    items.forEach((it) => {
      if (it.productId) savedSet.add(it.productId);
    });

    this.setState({
      orders: [newOrder, ...this.state.orders],
      savedProductIds: Array.from(savedSet),
      cart: [],
      cartNote: '',
      notifications,
      activeTab: 'orders',
      activeSubScreen: null,
      orderStatusFilter: 'All'
    });
    pushOrderToCloud(this.getConfig(), newOrder).catch((err) =>
      console.warn('Order cloud push failed:', err)
    );
    return newOrder;
  }

  reorderItems(orderItems = []) {
    if (!Array.isArray(orderItems) || orderItems.length === 0) return;
    const cart = [...this.state.cart];
    orderItems.forEach((it) => {
      const unitType = it.unitType || 'Box';
      const qty = Math.max(1, Number(it.qty || 1));
      const existingIdx = cart.findIndex(
        (c) => c.productId === it.productId && c.unitType === unitType
      );
      if (existingIdx >= 0) {
        cart[existingIdx] = { ...cart[existingIdx], qty: cart[existingIdx].qty + qty };
      } else {
        cart.push({ productId: it.productId, unitType, qty });
      }
    });
    this.setState({ cart });
  }

  advanceOrderStatus(orderId, nextStatus) {
    let updatedOrder = null;
    const orders = this.state.orders.map((o) => {
      if (o.id !== orderId) return o;
      updatedOrder = { ...o, status: nextStatus };
      return updatedOrder;
    });
    const notif = {
      id: `notif-${Date.now()}`,
      title: `Order ${orderId} ${nextStatus}`,
      body: `Your order ${orderId} status has been updated to ${nextStatus} by ${this.getConfig().brand.appName}.`,
      time: 'Just now',
      unread: true,
      target: 'orders'
    };
    this.setState({ orders, notifications: [notif, ...this.state.notifications] });
    if (updatedOrder) {
      pushOrderToCloud(this.getConfig(), updatedOrder).catch((err) =>
        console.warn('Order status cloud sync failed:', err)
      );
    }
  }

  impersonateCustomer(customerId) {
    const cust = (this.state.customers || []).find((c) => c.id === customerId);
    if (!cust) return false;
    this.setState({
      adminBackupUser: this.state.adminBackupUser || { ...this.state.user },
      adminImpersonating: true,
      userRole: 'customer',
      customerType: cust.customerType || 'presentation',
      currentCustomerId: cust.id,
      user: {
        name: cust.name,
        designation: cust.firmName || 'Registered Customer',
        territory: cust.city || 'Customer Portal',
        division: this.getConfig().brand.appName,
        email: '',
        phone: cust.phone,
        empId: cust.id.toUpperCase(),
        avatarUrl: ''
      },
      activeTab: 'products',
      activeSubScreen: null
    });
    return true;
  }

  exitCustomerView() {
    if (!this.state.adminImpersonating) return;
    this.setState({
      adminImpersonating: false,
      userRole: 'admin',
      customerType: null,
      currentCustomerId: null,
      user: this.state.adminBackupUser || DEFAULT_USER,
      adminBackupUser: null,
      activeTab: 'home',
      activeSubScreen: null
    });
  }

  /* ---- Mobile-Only Forever Authentication ---- */
  loginWithMobile(rawPhone) {
    const trimmed = String(rawPhone || '').trim();
    const config = this.getConfig();

    if (trimmed === '0000') {
      this.setState({
        isLoggedIn: true,
        userRole: 'admin',
        customerType: null,
        currentCustomerId: null,
        activeTab: 'home',
        activeSubScreen: null,
        user: { ...DEFAULT_USER }
      });
      return { ok: true, role: 'admin' };
    }

    const demoCustomerTypes = {
      '0001': { type: 'presentation', name: 'Demo Presentation' },
      '0002': { type: 'scheme', name: 'Demo Scheme' },
      '0003': { type: 'net_rate', name: 'Demo Net Rate' }
    };
    if (demoCustomerTypes[trimmed]) {
      const demo = demoCustomerTypes[trimmed];
      this.setState({
        isLoggedIn: true,
        userRole: 'customer',
        customerType: demo.type,
        currentCustomerId: `demo-${trimmed}`,
        activeTab: 'products',
        activeSubScreen: null,
        user: {
          name: demo.name,
          designation: 'Demo Partner',
          territory: '',
          division: config.brand.appName,
          email: '',
          phone: trimmed,
          empId: 'Demo',
          avatarUrl: ''
        }
      });
      return { ok: true, role: 'customer' };
    }

    const num = normalizePhone(rawPhone);
    if (num.length < 10) {
      return { ok: false, error: 'Please enter a valid 10-digit mobile number.' };
    }

    const adminPhones = (config.auth?.adminPhones || ['6360985923']).map(normalizePhone);

    if (adminPhones.includes(num)) {
      this.setState({
        isLoggedIn: true,
        userRole: 'admin',
        customerType: null,
        currentCustomerId: null,
        activeTab: 'home',
        activeSubScreen: null,
        user: { ...DEFAULT_USER, phone: rawPhone.trim() || DEFAULT_USER.phone }
      });
      return { ok: true, role: 'admin' };
    }

    const cust = (this.state.customers || []).find(
      (c) => normalizePhone(c.phone) === num && c.active !== false
    );
    if (cust) {
      this.setState({
        isLoggedIn: true,
        userRole: 'customer',
        customerType: cust.customerType || 'presentation',
        currentCustomerId: cust.id,
        activeTab: 'products',
        activeSubScreen: null,
        user: {
          name: cust.name,
          designation: cust.firmName || 'Registered Pharmacy Partner',
          territory: cust.city || '',
          division: config.brand.appName,
          email: cust.email || '',
          phone: cust.phone,
          empId: cust.gstin || 'Customer',
          avatarUrl: ''
        }
      });
      return { ok: true, role: 'customer' };
    }

    return {
      ok: false,
      error: 'Mobile number is not registered. Contact Situs Pharmaceuticals Admin to add your number.'
    };
  }

  addCustomer(cust) {
    const newCust = {
      id: `cust-${Date.now()}`,
      active: true,
      customerType: 'presentation',
      createdAt: new Date().toISOString().slice(0, 10),
      ...cust,
      phone: normalizePhone(cust.phone)
    };
    this.setState({ customers: [newCust, ...(this.state.customers || [])] });
    pushCustomerToCloud(this.getConfig(), newCust).catch((err) =>
      console.warn('Customer cloud push failed:', err)
    );
    return newCust;
  }

  updateCustomer(id, patch) {
    let updatedCust = null;
    const customers = (this.state.customers || []).map((c) => {
      if (c.id !== id) return c;
      updatedCust = { ...c, ...patch, phone: patch.phone ? normalizePhone(patch.phone) : c.phone };
      return updatedCust;
    });
    this.setState({ customers });
    if (updatedCust) {
      pushCustomerToCloud(this.getConfig(), updatedCust).catch((err) =>
        console.warn('Customer cloud update failed:', err)
      );
    }
  }

  deleteCustomer(id) {
    this.setState({
      customers: (this.state.customers || []).filter((c) => c.id !== id)
    });
    deleteCustomerFromCloud(this.getConfig(), id).catch((err) =>
      console.warn('Customer cloud delete failed:', err)
    );
  }

  /* ---- Product Saving & Filtering ---- */
  toggleSavedProduct(productId) {
    const exists = this.state.savedProductIds.includes(productId);
    const savedProductIds = exists
      ? this.state.savedProductIds.filter((id) => id !== productId)
      : [...this.state.savedProductIds, productId];
    this.setState({ savedProductIds });
    return !exists;
  }

  setFilters(partial) {
    this.setState({
      productFilters: { ...this.state.productFilters, ...partial }
    });
  }

  resetFilters() {
    this.setState({
      productFilters: {
        search: '',
        forms: [],
        divisions: [],
        specialities: [],
        manufacturers: [],
        tag: 'all',
        sortBy: 'featured'
      }
    });
  }

  getFilteredProducts() {
    const { products, productFilters, savedProductIds } = this.state;
    const q = (productFilters.search || '').trim().toLowerCase();

    let list = products.filter((p) => {
      if (q) {
        const haystack = [
          p.brandName,
          p.composition,
          p.packing,
          p.form,
          p.division,
          p.manufacturer,
          ...(p.specialities || [])
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (productFilters.forms.length > 0 && !productFilters.forms.includes(p.form)) {
        return false;
      }
      if (productFilters.divisions.length > 0 && !productFilters.divisions.includes(p.division)) {
        return false;
      }
      if (
        productFilters.specialities.length > 0 &&
        !(p.specialities || []).some((sp) => productFilters.specialities.includes(sp))
      ) {
        return false;
      }
      if (
        productFilters.manufacturers.length > 0 &&
        !productFilters.manufacturers.includes(p.manufacturer)
      ) {
        return false;
      }
      if (productFilters.tag === 'new' && !p.isNew) return false;
      if (productFilters.tag === 'upcoming' && !p.isUpcoming) return false;
      if (productFilters.tag === 'saved' && !savedProductIds.includes(p.id)) return false;
      return true;
    });

    if (productFilters.sortBy === 'price-asc') {
      list = [...list].sort((a, b) => a.mrp - b.mrp);
    } else if (productFilters.sortBy === 'price-desc') {
      list = [...list].sort((a, b) => b.mrp - a.mrp);
    } else if (productFilters.sortBy === 'name-asc') {
      list = [...list].sort((a, b) => a.brandName.localeCompare(b.brandName));
    }

    return list;
  }

  /* ---- Doctors & Visits (Unified with Customers) ---- */
  addDoctor(doc) {
    return this.addCustomer(doc);
  }

  deleteDoctor(docId) {
    this.deleteCustomer(docId);
  }

  addVisit(visit) {
    const newVisit = { id: `vis-${Date.now()}`, ...visit };
    this.setState({ visits: [newVisit, ...this.state.visits] });
    return newVisit;
  }

  addCertificateRecord(cert) {
    this.setState({
      certificates: [{ id: `CERT-${Date.now().toString().slice(-6)}`, ...cert }, ...this.state.certificates]
    });
  }

  markNotificationsRead() {
    this.setState({
      notifications: this.state.notifications.map((n) => ({ ...n, unread: false }))
    });
  }

  markAnnouncementRead(annId) {
    const config = this.getConfig();
    const announcements = (config.announcements || []).map((a) =>
      a.id === annId ? { ...a, unread: false } : a
    );
    this.updateConfigOverrides({ announcements });
  }
}

export const store = new AppStore();
