import { store } from './state.js';
import { brandLogoSvg } from './icons.js';
import { renderHeaderAndNav } from './components/header-nav.js';
import { renderHomeScreen } from './screens/home.js';
import { renderServiceScreen } from './screens/services.js';
import { renderSpecialityScreen } from './screens/speciality.js';
import { renderProductsScreen } from './screens/products.js';
import { renderOrdersScreen } from './screens/orders.js';
import { renderVisualsScreen } from './screens/visuals.js';
import { renderAboutScreen } from './screens/about.js';
import { renderCustomizerScreen } from './screens/customizer.js';
import { showToast } from './components/toast.js';
import {
  pushRouteHistory,
  stepBackAndReplaceRouteHistory,
  stepBackSilent,
  replaceSeededRouteHistory,
  setCurrentRouteStack,
  setRoutePopHandler
} from './components/modals.js';
import { startAutoSync, syncFromCloud } from './supabase-sync.js';

const APP_VERSION = 'v134';

function updateInteractiveBg(pattern) {
  let canvas = document.getElementById('interactive-bg-canvas');
  window.__bgPatternType = pattern || '';
  if (!pattern) {
    if (canvas) canvas.style.display = 'none';
    window.__bgParticlesActive = false;
    return;
  }
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.id = 'interactive-bg-canvas';
    document.body.prepend(canvas);
  }
  canvas.style.display = 'block';
  if (window.__bgParticlesActive) return;
  window.__bgParticlesActive = true;

  const ctx = canvas.getContext('2d');
  const orbColors = [
    ['#38BDF8', '#0369A1'], ['#4ADE80', '#15803D'], ['#F472B6', '#BE185D'],
    ['#FBBF24', '#D97706'], ['#A78BFA', '#6D28D9'], ['#34D399', '#0F766E']
  ];
  let w = (canvas.width = window.innerWidth);
  let h = (canvas.height = window.innerHeight);
  window.addEventListener('resize', () => {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
  });

  const particles = Array.from({ length: 20 }, (_, i) => ({
    x: Math.random() * w,
    y: Math.random() * h,
    vx: (Math.random() - 0.5) * 0.45,
    vy: (Math.random() - 0.5) * 0.45,
    z: 0.65 + Math.random() * 0.7,
    r: 14 + Math.random() * 10,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.012,
    colors: orbColors[i % orbColors.length]
  }));

  const repel = (px, py) => {
    particles.forEach((p) => {
      const dx = p.x - px;
      const dy = p.y - py;
      const dist = Math.hypot(dx, dy);
      if (dist > 0 && dist < 150) {
        const force = ((150 - dist) / 150) * 6.5;
        p.vx += (dx / dist) * force;
        p.vy += (dy / dist) * force;
      }
    });
  };

  window.addEventListener('pointerdown', (e) => repel(e.clientX, e.clientY), { passive: true });
  window.addEventListener('pointermove', (e) => {
    if (e.buttons > 0 || e.pointerType === 'touch') repel(e.clientX, e.clientY);
  }, { passive: true });

  const tick = () => {
    if (!window.__bgParticlesActive) return;
    ctx.clearRect(0, 0, w, h);
    particles.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.96;
      p.vy *= 0.96;
      if (Math.abs(p.vx) < 0.15) p.vx += (Math.random() - 0.5) * 0.06;
      if (Math.abs(p.vy) < 0.15) p.vy += (Math.random() - 0.5) * 0.06;
      p.rot += p.vrot;
      if (p.x < -30) p.x = w + 30;
      if (p.x > w + 30) p.x = -30;
      if (p.y < -30) p.y = h + 30;
      if (p.y > h + 30) p.y = -30;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      ctx.globalAlpha = 0.28 * p.z;
      const rad = p.r * p.z;
      const mode = window.__bgPatternType;

      if (mode === '3d-pills') {
        // 3D Two-Tone Capsule / Pill
        const pw = rad * 1.9;
        const ph = rad * 0.9;
        ctx.fillStyle = p.colors[0];
        ctx.beginPath();
        ctx.roundRect(-pw / 2, -ph / 2, pw / 2 + 2, ph, [ph / 2, 0, 0, ph / 2]);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = p.colors[1];
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(0, -ph / 2, pw / 2, ph, [0, ph / 2, ph / 2, 0]);
        ctx.fill();
        ctx.stroke();
      } else if (mode === '3d-heart') {
        // 3D Glossy Heart
        const s = rad * 0.08;
        ctx.fillStyle = '#E11D48';
        ctx.beginPath();
        ctx.moveTo(0, 4 * s);
        ctx.bezierCurveTo(0, -2 * s, -10 * s, -2 * s, -10 * s, 4 * s);
        ctx.bezierCurveTo(-10 * s, 10 * s, 0, 14 * s, 0, 18 * s);
        ctx.bezierCurveTo(0, 14 * s, 10 * s, 10 * s, 10 * s, 4 * s);
        ctx.bezierCurveTo(10 * s, -2 * s, 0, -2 * s, 0, 4 * s);
        ctx.fill();
      } else if (mode === '3d-medical') {
        // 3D Medical Cross
        const cw = rad * 1.3;
        const ct = rad * 0.42;
        ctx.fillStyle = p.colors[0];
        ctx.beginPath();
        ctx.roundRect(-cw / 2, -ct / 2, cw, ct, 4);
        ctx.roundRect(-ct / 2, -cw / 2, ct, cw, 4);
        ctx.fill();
      } else if (mode === '3d-herbal') {
        // 3D Green Leaf
        ctx.fillStyle = '#10B981';
        ctx.beginPath();
        ctx.moveTo(-rad, rad * 0.5);
        ctx.quadraticCurveTo(-rad * 0.2, -rad, rad, -rad * 0.5);
        ctx.quadraticCurveTo(rad * 0.2, rad, -rad, rad * 0.5);
        ctx.fill();
      } else if (mode === '3d-doctor') {
        // 3D Stethoscope Ring + Earpiece
        ctx.strokeStyle = p.colors[0];
        ctx.lineWidth = Math.max(2.5, rad * 0.22);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, rad * 0.1, rad * 0.55, 0, Math.PI, false);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, rad * 0.65);
        ctx.lineTo(0, rad * 1.05);
        ctx.stroke();
        ctx.fillStyle = p.colors[1];
        ctx.beginPath();
        ctx.arc(0, rad * 1.05, rad * 0.26, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 3D Glossy Bubble Orb
        const grad = ctx.createRadialGradient(-rad * 0.3, -rad * 0.3, rad * 0.1, 0, 0, rad);
        grad.addColorStop(0, '#FFFFFF');
        grad.addColorStop(0.4, p.colors[0]);
        grad.addColorStop(1, p.colors[1]);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function applyDynamicTheme(config) {
  const root = document.documentElement;
  const t = config.theme;
  root.style.setProperty('--brand-primary', t.primaryColor);
  root.style.setProperty('--brand-primary-light', t.primaryLight);
  root.style.setProperty('--brand-primary-dark', t.primaryDark || t.primaryColor);
  const isDark = (t.pageBg || '').toLowerCase() === '#0f172a';
  root.style.setProperty('--bg-page', t.pageBg || '#F4F6F9');
  root.style.setProperty('--bg-card', isDark ? 'rgba(30, 41, 59, 0.88)' : (t.cardBg || '#FFFFFF'));
  root.style.setProperty('--text-primary', isDark ? '#F8FAFC' : '#0F172A');
  root.style.setProperty('--text-secondary', isDark ? '#CBD5E1' : '#475569');
  document.documentElement.style.backgroundColor = t.pageBg || '#F4F6F9';
  document.body.style.backgroundColor = t.pageBg || '#F4F6F9';
  root.style.setProperty('--accent-orange', t.orangeAccent);
  root.style.setProperty('--accent-red', t.redBadge);
  root.style.setProperty('--accent-green', t.greenSuccess);
  root.style.setProperty('--accent-green-light', t.greenBadge);
  root.style.setProperty('--radius-card', `${t.borderRadius || 14}px`);
  if (t.fontFamily) root.style.setProperty('--font-family', t.fontFamily);
  document.body.style.backgroundColor = t.pageBg || '#F4F6F9';
  document.body.style.backgroundImage = 'none';
  updateInteractiveBg(t.bgPattern || '');

  document.title = `${config.brand.appName} | B2B Pharma Ordering & Field Force`;
  const metaTheme = document.getElementById('meta-theme-color');
  if (metaTheme) metaTheme.setAttribute('content', t.primaryColor);
}

function renderLoginScreen(mainEl, config) {
  const brand = config.brand.appName;
  const adminPhone = (config.auth?.adminPhones || ['6360985923'])[0];
  const firstCustomer = (store.getState().customers || [])[0];
  const customerPhone = firstCustomer?.phone || '9876543210';

  mainEl.innerHTML = `
    <div style="min-height:86dvh;display:flex;align-items:center;justify-content:center;padding:18px;">
      <div class="card" style="width:100%;max-width:410px;padding:30px 24px;border-radius:26px;box-shadow:var(--shadow-elevated);border:1px solid rgba(15,23,42,0.06);">
        <div style="width:80px;height:80px;border-radius:50%;background:#FFFFFF;border:2.5px solid rgba(13,71,161,0.16);margin:0 auto 14px;display:flex;align-items:center;justify-content:center;overflow:hidden;box-shadow:0 8px 20px rgba(15,23,42,0.08);">
          ${config.brand.logoUrl
            ? `<img src="${config.brand.logoUrl}" alt="${brand}" style="width:100%;height:100%;object-fit:cover;" />`
            : brandLogoSvg(brand, config.brand.shortCode)}
        </div>
        <h1 style="margin:0 0 4px;text-align:center;font-size:22px;font-weight:800;letter-spacing:-0.02em;color:var(--brand-primary);">${brand}</h1>
        <p style="margin:0 0 22px;text-align:center;font-size:13px;color:var(--text-muted);">Enter your registered mobile number to continue</p>

        <div class="form-group">
          <label class="form-label" for="login-mobile">Mobile Number</label>
          <div style="display:flex;align-items:center;gap:8px;background:var(--bg-input);border:1.5px solid var(--border-strong);border-radius:14px;padding:4px 12px;">
            <span style="font-size:14px;font-weight:700;color:var(--text-secondary);padding-right:8px;border-right:1px solid var(--border-subtle);">+91</span>
            <input
              type="tel"
              inputmode="numeric"
              id="login-mobile"
              placeholder=""
              maxlength="14"
              style="flex:1;border:none;outline:none;background:transparent;padding:10px 4px;font-size:16px;font-weight:600;letter-spacing:0.03em;color:var(--text-primary);"
            />
          </div>
        </div>

        <div id="login-error-msg" style="display:none;font-size:12.5px;font-weight:600;color:var(--accent-red);background:#FEE2E2;padding:9px 12px;border-radius:11px;margin-bottom:12px;"></div>

        <button type="button" id="login-submit-btn" class="btn btn-primary btn-full" style="border-radius:14px;padding:13px 18px;font-size:15px;">
          Continue
        </button>

        <div style="margin-top:14px;text-align:center;font-size:11px;color:var(--text-muted);font-weight:600;opacity:0.75;">
          ${APP_VERSION}
        </div>
      </div>
    </div>
  `;

  const inputEl = document.getElementById('login-mobile');
  const errEl = document.getElementById('login-error-msg');
  const submitBtn = document.getElementById('login-submit-btn');

  const attemptLogin = async (phoneVal) => {
    let res = store.loginWithMobile(phoneVal);
    if (!res.ok) {
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Checking cloud...';
      }
      await syncFromCloud(store);
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Continue to App';
      }
      res = store.loginWithMobile(phoneVal);
    }
    if (!res.ok) {
      if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
      errEl.innerHTML = `Number not registered. Contact on <a href="https://wa.me/918884743043" target="_blank" rel="noopener noreferrer" style="color:#B91C1C;font-weight:800;text-decoration:underline;">WhatsApp</a> for new registration.`;
      errEl.style.display = 'block';
      errEl.style.animation = 'none';
      void errEl.offsetWidth;
      errEl.style.animation = 'loginErrShake 0.38s ease-in-out';
      if (!document.getElementById('login-shake-style')) {
        const st = document.createElement('style');
        st.id = 'login-shake-style';
        st.textContent = '@keyframes loginErrShake{0%,100%{transform:translateX(0)}20%{transform:translateX(-6px)}40%{transform:translateX(6px)}60%{transform:translateX(-4px)}80%{transform:translateX(4px)}}';
        document.head.appendChild(st);
      }
      return;
    }
    showToast(
      res.role === 'admin'
        ? `Signed in to ${brand} Admin Panel`
        : `Welcome! Signed in to ${brand} Ordering`,
      'success'
    );
  };

  submitBtn?.addEventListener('click', () => {
    attemptLogin(inputEl?.value || '');
  });
  inputEl?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      attemptLogin(inputEl.value);
    }
  });
}

function renderApp() {
  const state = store.getState();
  const config = store.getConfig();

  applyDynamicTheme(config);
  renderHeaderAndNav();

  const mainEl = document.getElementById('app-main');
  if (!mainEl) return;

  if (!state.isLoggedIn) {
    renderLoginScreen(mainEl, config);
    return;
  }

  const { activeTab, activeSubScreen, userRole } = state;

  // Customer Panel: focused, zero-confusion ordering (Speciality, Products, Cart, Orders)
  if (userRole === 'customer') {
    if (activeTab === 'orders') {
      renderOrdersScreen(mainEl, activeSubScreen);
    } else if (activeTab === 'speciality') {
      renderSpecialityScreen(mainEl);
    } else if (activeTab === 'about') {
      renderAboutScreen(mainEl);
    } else {
      renderProductsScreen(mainEl);
    }
    return;
  }

  // Admin Panel: full app + Customizer & Customer Management
  if (activeSubScreen && activeSubScreen.startsWith('customizer')) {
    const subTab = activeSubScreen.includes(':') ? activeSubScreen.split(':')[1] : null;
    renderCustomizerScreen(mainEl, subTab);
    return;
  }

  if (activeTab === 'home') {
    if (activeSubScreen) renderServiceScreen(mainEl, activeSubScreen);
    else renderHomeScreen(mainEl);
  } else if (activeTab === 'speciality') {
    renderSpecialityScreen(mainEl);
  } else if (activeTab === 'products') {
    renderProductsScreen(mainEl);
  } else if (activeTab === 'orders') {
    renderOrdersScreen(mainEl, activeSubScreen);
  } else if (activeTab === 'visuals') {
    renderVisualsScreen(mainEl, activeSubScreen);
  } else if (activeTab === 'about') {
    renderAboutScreen(mainEl);
  } else {
    renderHomeScreen(mainEl);
  }
}

function getMainTabForRole(role) {
  return role === 'customer' ? 'speciality' : 'home';
}

function cloneStack(stack) {
  return stack.map((item) => ({ tab: item.tab, subScreen: item.subScreen ?? null }));
}

function buildSeededStack(mainTab, tab, subScreen) {
  const sub = subScreen ?? null;
  const root = [{ tab: mainTab, subScreen: null }];
  if (tab !== mainTab || sub !== null) {
    return [...root, { tab, subScreen: sub }];
  }
  return root;
}

function stackToHistoryEntries(stack) {
  return stack.map((item, idx) => ({
    situsRoute: true,
    tab: item.tab,
    subScreen: item.subScreen ?? null,
    stack: cloneStack(stack.slice(0, idx + 1))
  }));
}

let lastHistLoggedIn = store.getState().isLoggedIn;
let lastHistRole = store.getState().userRole;
let lastHistTab = store.getState().activeTab;
let lastHistSub = store.getState().activeSubScreen ?? null;
let restoringRoute = false;

let routeStack = buildSeededStack(getMainTabForRole(lastHistRole), lastHistTab, lastHistSub);
setCurrentRouteStack(routeStack);

if (!history.state?.situsRoute || (routeStack.length > 1 && !Array.isArray(history.state?.stack))) {
  replaceSeededRouteHistory(0, stackToHistoryEntries(routeStack));
} else if (Array.isArray(history.state?.stack) && history.state.stack.length > 0) {
  routeStack = cloneStack(history.state.stack);
  setCurrentRouteStack(routeStack);
}

setRoutePopHandler((routeState) => {
  restoringRoute = true;
  const role = store.getState().userRole;
  const mainTab = getMainTabForRole(role);
  lastHistRole = role;
  lastHistTab = routeState.tab || mainTab;
  lastHistSub = routeState.subScreen ?? null;
  routeStack = Array.isArray(routeState.stack) && routeState.stack.length > 0
    ? cloneStack(routeState.stack)
    : buildSeededStack(mainTab, lastHistTab, lastHistSub);
  setCurrentRouteStack(routeStack);
  try {
    store.setState({
      activeTab: lastHistTab,
      activeSubScreen: lastHistSub
    });
  } finally {
    restoringRoute = false;
  }
});

store.subscribe((nextState) => {
  if (!restoringRoute && nextState.isLoggedIn) {
    const mainTab = getMainTabForRole(nextState.userRole);
    const nextTab = nextState.activeTab || mainTab;
    const nextSub = nextState.activeSubScreen ?? null;
    const roleChanged = nextState.userRole !== lastHistRole;

    if (!lastHistLoggedIn || roleChanged) {
      const stepsToRoot = roleChanged ? Math.max(0, routeStack.length - 1) : 0;
      lastHistLoggedIn = true;
      lastHistRole = nextState.userRole;
      lastHistTab = nextTab;
      lastHistSub = nextSub;
      routeStack = buildSeededStack(mainTab, nextTab, nextSub);
      setCurrentRouteStack(routeStack);
      replaceSeededRouteHistory(stepsToRoot, stackToHistoryEntries(routeStack));
    } else if (nextTab !== lastHistTab || nextSub !== lastHistSub) {
      const prevTop = routeStack[routeStack.length - 1] || { tab: mainTab, subScreen: null };
      const parentEntry = routeStack.length >= 2 ? routeStack[routeStack.length - 2] : null;
      lastHistTab = nextTab;
      lastHistSub = nextSub;

      if (nextTab === mainTab && nextSub === null && routeStack.length > 1) {
        const stepsBack = routeStack.length - 1;
        routeStack = [{ tab: mainTab, subScreen: null }];
        setCurrentRouteStack(routeStack);
        stepBackSilent(stepsBack);
      } else if (parentEntry && parentEntry.tab === nextTab && parentEntry.subScreen === nextSub) {
        routeStack = routeStack.slice(0, -1);
        setCurrentRouteStack(routeStack);
        stepBackSilent(1);
      } else {
        const isDrillDown =
          (prevTop.tab === mainTab && prevTop.subScreen === null) ||
          (prevTop.tab === 'speciality' && nextTab === 'products') ||
          (prevTop.tab === nextTab && nextSub !== null) ||
          nextSub !== null;

        if (isDrillDown) {
          routeStack = [...routeStack, { tab: nextTab, subScreen: nextSub }];
          setCurrentRouteStack(routeStack);
          pushRouteHistory(nextTab, nextSub, cloneStack(routeStack));
        } else {
          const stepsToReplace = Math.max(1, routeStack.length - 1);
          routeStack = [{ tab: mainTab, subScreen: null }, { tab: nextTab, subScreen: nextSub }];
          setCurrentRouteStack(routeStack);
          stepBackAndReplaceRouteHistory(stepsToReplace, nextTab, nextSub, cloneStack(routeStack));
        }
      }
    }
  } else {
    lastHistLoggedIn = nextState.isLoggedIn;
    lastHistRole = nextState.userRole;
    lastHistTab = nextState.activeTab;
    lastHistSub = nextState.activeSubScreen ?? null;
  }
  renderApp();
});
renderApp();

// Live cloud sync for orders & customers (when Supabase is configured in config/site-config.js)
startAutoSync(store, {
  onNewOrders: (newOrders) => {
    const label =
      newOrders.length === 1
        ? `New order ${newOrders[0].id} from ${newOrders[0].firmName || newOrders[0].customerName || 'Customer'}`
        : `${newOrders.length} new customer orders received`;
    showToast(label, 'success');
  },
  onStatusChange: (changedOrders) => {
    const latest = changedOrders[0];
    if (latest) {
      showToast(`Order ${latest.id} is now ${latest.status}`, 'info');
    }
  }
});

// Auto-hide bottom navigation on scroll down, reappear on scroll up
let lastScrollY = window.scrollY;
window.addEventListener(
  'scroll',
  () => {
    const navEl = document.getElementById('app-bottom-nav');
    if (!navEl || navEl.style.display === 'none') return;
    const currentY = window.scrollY;
    const delta = currentY - lastScrollY;
    if (currentY <= 24) {
      navEl.classList.remove('nav-hidden');
    } else if (delta > 6) {
      navEl.classList.add('nav-hidden');
    } else if (delta < -3) {
      navEl.classList.remove('nav-hidden');
    }
    lastScrollY = currentY;
  },
  { passive: true }
);

// Register Service Worker only in production (auto-unregister on localhost so edits show live)
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => {
    const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (isLocal) {
      navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister())).catch(() => {});
      if (window.caches) caches.keys().then((keys) => keys.forEach((k) => caches.delete(k))).catch(() => {});
    } else {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  });
}
