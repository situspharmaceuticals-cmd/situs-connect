/**
 * Lightweight zero-dependency Supabase REST sync for Orders & Customers.
 * Reads credentials from config.supabase ({ url, anonKey }).
 */

function getCredentials(config) {
  const url = String(config?.supabase?.url || '').trim().replace(/\/+$/, '');
  const anonKey = String(config?.supabase?.anonKey || '').trim();
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

export function isSupabaseConfigured(config) {
  return Boolean(getCredentials(config));
}

async function sbFetch(config, path, options = {}) {
  const creds = getCredentials(config);
  if (!creds) return null;

  const headers = {
    apikey: creds.anonKey,
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  if (creds.anonKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${creds.anonKey}`;
  }

  const res = await fetch(`${creds.url}/rest/v1/${path}`, {
    ...options,
    headers
  });

  if (!res.ok) {
    const msg = await res.text().catch(() => res.statusText);
    throw new Error(`Supabase ${res.status}: ${msg}`);
  }

  if (res.status === 204) return null;
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

function toDbOrder(o) {
  return {
    id: o.id,
    created_at: o.createdAt || new Date().toISOString(),
    status: o.status || 'Pending',
    customer_id: o.customerId || null,
    customer_name: o.customerName || '',
    firm_name: o.firmName || '',
    customer_phone: o.customerPhone || '',
    delivery_date: o.deliveryDate || 'Today',
    note: o.note || '',
    items: Array.isArray(o.items) ? o.items : []
  };
}

function fromDbOrder(row) {
  return {
    id: row.id,
    createdAt: row.created_at,
    status: row.status || 'Pending',
    customerId: row.customer_id || null,
    customerName: row.customer_name || '',
    firmName: row.firm_name || '',
    customerPhone: row.customer_phone || '',
    deliveryDate: row.delivery_date || 'Today',
    note: row.note || '',
    items: Array.isArray(row.items) ? row.items : []
  };
}

function toDbCustomer(c) {
  return {
    id: c.id,
    name: c.name || '',
    firm_name: c.firmName || '',
    phone: c.phone || '',
    email: c.email || '',
    city: c.city || '',
    gstin: c.gstin || '',
    customer_type: c.customerType || 'presentation',
    active: c.active !== false,
    created_at: c.createdAt || new Date().toISOString().slice(0, 10)
  };
}

function fromDbCustomer(row) {
  return {
    id: row.id,
    name: row.name || '',
    firmName: row.firm_name || '',
    phone: row.phone || '',
    email: row.email || '',
    city: row.city || '',
    gstin: row.gstin || '',
    customerType: row.customer_type || 'presentation',
    active: row.active !== false,
    createdAt: row.created_at || ''
  };
}

export async function pushOrderToCloud(config, order) {
  if (!isSupabaseConfigured(config) || !order) return false;
  await sbFetch(config, 'orders?on_conflict=id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(toDbOrder(order))
  });
  return true;
}

export async function patchOrderStatusInCloud(config, orderId, status) {
  if (!isSupabaseConfigured(config) || !orderId) return false;
  await sbFetch(config, `orders?id=eq.${encodeURIComponent(orderId)}`, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ status })
  });
  return true;
}

export async function pushCustomerToCloud(config, customer) {
  if (!isSupabaseConfigured(config) || !customer) return false;
  await sbFetch(config, 'customers?on_conflict=id', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify(toDbCustomer(customer))
  });
  return true;
}

export async function deleteCustomerFromCloud(config, customerId) {
  if (!isSupabaseConfigured(config) || !customerId) return false;
  await sbFetch(config, `customers?id=eq.${encodeURIComponent(customerId)}`, {
    method: 'DELETE',
    headers: { Prefer: 'return=minimal' }
  });
  return true;
}

const SYNCED_KV_KEYS = ['configOverrides', 'products', 'visits', 'certificates', 'uploadedDocs'];

export async function pushAppKvToCloud(config, key, value) {
  if (!isSupabaseConfigured(config) || !SYNCED_KV_KEYS.includes(key)) return false;
  await sbFetch(config, 'app_kv?on_conflict=key', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify({
      key,
      value,
      updated_at: new Date().toISOString()
    })
  });
  return true;
}

let syncInFlight = false;

export async function syncFromCloud(store, { onNewOrders, onStatusChange } = {}) {
  const config = store.getConfig();
  if (!isSupabaseConfigured(config) || syncInFlight) return false;
  syncInFlight = true;

  try {
    const [remoteOrderRows, remoteCustomerRows, remoteKvRows] = await Promise.all([
      sbFetch(config, 'orders?select=*&order=created_at.desc'),
      sbFetch(config, 'customers?select=*'),
      sbFetch(config, 'app_kv?select=key,value')
    ]);

    const state = store.getState();
    const patch = {};

    if (Array.isArray(remoteOrderRows)) {
      const remoteOrders = remoteOrderRows.map(fromDbOrder);
      const remoteIds = new Set(remoteOrders.map((o) => o.id));
      const prevIds = new Set((state.orders || []).map((o) => o.id));

      // Keep local-only orders (e.g. demo or created while offline) and merge remote
      const localOnly = (state.orders || []).filter((o) => !remoteIds.has(o.id));
      const mergedOrders = [...remoteOrders, ...localOnly].sort(
        (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
      );

      if (JSON.stringify(mergedOrders) !== JSON.stringify(state.orders || [])) {
        patch.orders = mergedOrders;
      }

      const prevStatusMap = new Map((state.orders || []).map((o) => [o.id, o.status]));
      const statusChanged = remoteOrders.filter(
        (o) => prevStatusMap.has(o.id) && prevStatusMap.get(o.id) !== o.status
      );
      if (statusChanged.length > 0 && state.userRole === 'customer') {
        const statusNotifs = statusChanged.map((o) => ({
          id: `notif-status-${o.id}-${o.status}`,
          title: `Order ${o.id} ${o.status}`,
          body: `Your order ${o.id} is now ${o.status}.`,
          time: 'Just now',
          unread: true,
          target: 'orders'
        }));
        patch.notifications = [...statusNotifs, ...(patch.notifications || state.notifications || [])];
        if (typeof onStatusChange === 'function') {
          onStatusChange(statusChanged);
        }
      }

      const newlyArrived = remoteOrders.filter((o) => !prevIds.has(o.id));
      if (newlyArrived.length > 0 && state.userRole === 'admin') {
        if (state.activeTab !== 'orders') {
          patch.unseenOrderCount = (state.unseenOrderCount || 0) + newlyArrived.length;
        }
        if (typeof onNewOrders === 'function') {
          onNewOrders(newlyArrived);
        }
      }
    }

    if (Array.isArray(remoteCustomerRows)) {
      if (remoteCustomerRows.length > 0) {
        const remoteCustomers = remoteCustomerRows.map(fromDbCustomer);
        if (JSON.stringify(remoteCustomers) !== JSON.stringify(state.customers || [])) {
          patch.customers = remoteCustomers;
        }
      } else if (state.userRole === 'admin' && (state.customers || []).length > 0) {
        // Seed initial customers to cloud once if remote table is empty
        Promise.all(
          state.customers.map((c) => pushCustomerToCloud(config, c).catch(() => {}))
        );
      }
    }

    if (Array.isArray(remoteKvRows)) {
      const remoteKvMap = new Map(remoteKvRows.map((r) => [r.key, r.value]));
      for (const row of remoteKvRows) {
        if (SYNCED_KV_KEYS.includes(row.key) && row.value !== undefined) {
          let nextVal = row.value;
          if (row.key === 'products' && Array.isArray(row.value)) {
            const currentById = new Map((state.products || []).map((p) => [p.id, p]));
            nextVal = row.value.map((p) => ({
              ...p,
              imageUrl: p.imageUrl || currentById.get(p.id)?.imageUrl || ''
            }));
          }
          if (JSON.stringify(nextVal) !== JSON.stringify(state[row.key])) {
            patch[row.key] = nextVal;
          }
        }
      }

      // If admin has local overrides/products/etc. not yet in cloud, push them up
      if (state.userRole === 'admin' && !state.adminImpersonating) {
        for (const key of SYNCED_KV_KEYS) {
          if (!remoteKvMap.has(key) && state[key] !== undefined) {
            const val = state[key];
            const isNonEmptyObj = val && typeof val === 'object' && !Array.isArray(val) && Object.keys(val).length > 0;
            const isNonEmptyArr = Array.isArray(val) && val.length > 0;
            if (isNonEmptyObj || isNonEmptyArr) {
              pushAppKvToCloud(config, key, val).catch(() => {});
            }
          }
        }
      }
    }

    if (Object.keys(patch).length > 0) {
      if (typeof store.setStateFromCloud === 'function') {
        store.setStateFromCloud(patch);
      } else {
        store.setState(patch);
      }
    }
    return true;
  } catch (err) {
    console.warn('Supabase sync warning:', err);
    return false;
  } finally {
    syncInFlight = false;
  }
}

export function startAutoSync(store, { onNewOrders, onStatusChange, intervalMs = 3000 } = {}) {
  const run = () => {
    if (document.visibilityState === 'hidden') return;
    syncFromCloud(store, { onNewOrders, onStatusChange });
  };

  // Initial sync on load
  syncFromCloud(store, { onNewOrders, onStatusChange });

  window.addEventListener('online', run);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') run();
  });

  return setInterval(run, intervalMs);
}
