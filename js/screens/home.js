import { store } from '../state.js';
import { icon } from '../icons.js';
import { renderProductCardHtml, bindProductCardEvents } from '../components/product-card.js';
import { openModal, closeModal } from '../components/modals.js';

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

let heroAutoPlayTimer = null;

export function renderHomeScreen(container) {
  if (heroAutoPlayTimer) {
    clearInterval(heroAutoPlayTimer);
    heroAutoPlayTimer = null;
  }

  const state = store.getState();
  const config = store.getConfig();
  const products = state.products;

  const newProducts = products.filter((p) => p.isNew);
  const upcomingProducts = products.filter((p) => p.isUpcoming);
  const activeServices = (config.services || []).filter((s) => s.enabled !== false);
  const banners = config.heroBanners || [];

  container.innerHTML = `
    <div class="home-stack">
      ${config.showCustomerBanners ? `
      <!-- A. Hero Promotional Banner Slider -->
      <section aria-label="Promotions">
        <div class="hero-slider-wrap">
          <div class="hero-slider-track no-scrollbar" id="hero-slider-track">
            ${banners.map((b, idx) => `
              <div class="hero-slide" data-slide="${idx}" style="background:linear-gradient(135deg, ${esc(b.gradientStart || '#0D47A1')} 0%, ${esc(b.gradientEnd || '#1565C0')} 100%);">
                <div class="hero-slide-bg-pattern"></div>
                <div class="hero-slide-content">
                  <span class="hero-slide-badge">${esc(b.badge)}</span>
                  <h2 class="hero-slide-title">${esc(b.title)}</h2>
                  <p class="hero-slide-sub">${esc(b.subtitle)}</p>
                  <div class="hero-slide-actions">
                    <button type="button" class="hero-cta-btn" data-banner-cta="${esc(b.ctaTab || 'products')}">${esc(b.ctaText || 'Explore')}</button>
                    ${b.phone ? `<a href="tel:${esc(b.phone.replace(/\s+/g, ''))}" class="hero-phone-link">${icon('phone', 13)} ${esc(b.phone)}</a>` : ''}
                  </div>
                </div>
                <div class="hero-slide-visual">
                  ${b.imageUrl
                    ? `<img src="${esc(b.imageUrl)}" alt="${esc(b.title)}" />`
                    : config.brand.logoUrl
                    ? `<div style="width:96px;height:96px;border-radius:50%;background:#FFFFFF;border:3px solid rgba(255,255,255,0.7);display:flex;align-items:center;justify-content:center;overflow:hidden;box-shadow:0 8px 24px rgba(0,0,0,0.22);"><img src="${esc(config.brand.logoUrl)}" alt="${esc(b.title)}" style="width:100%;height:100%;object-fit:cover;" /></div>`
                    : `<div style="width:94px;height:94px;border-radius:20px;background:rgba(255,255,255,0.16);border:1px solid rgba(255,255,255,0.28);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:8px;">
                        <strong style="font-size:22px;letter-spacing:0.05em;">${esc(config.brand.shortCode || 'SP')}</strong>
                        <span style="font-size:9px;opacity:0.9;margin-top:2px;">WHO-GMP</span>
                      </div>`
                  }
                </div>
              </div>
            `).join('')}
          </div>
          ${banners.length > 1 ? `
            <button type="button" class="hero-nav-arrow prev" id="hero-prev" aria-label="Previous Slide">${icon('back', 18)}</button>
            <button type="button" class="hero-nav-arrow next" id="hero-next" aria-label="Next Slide">${icon('chevronRight', 18)}</button>
          ` : ''}
        </div>
        ${banners.length > 1 ? `
          <div class="hero-dots" id="hero-dots">
            ${banners.map((_, idx) => `<button type="button" class="hero-dot ${idx === 0 ? 'active' : ''}" data-dot="${idx}" aria-label="Slide ${idx + 1}"></button>`).join('')}
          </div>
        ` : ''}
      </section>
      ` : ''}

      <!-- B. Services 3x2 Grid -->
      <section>
        <div class="section-header" style="margin-bottom:8px;">
          <h2 class="section-title" style="font-size:15px;">Field Force Services</h2>
          <button type="button" class="section-see-all" id="home-see-all-services">See all ${icon('chevronRight', 13)}</button>
        </div>
        <div class="services-grid">
          ${activeServices.slice(0, 6).map((s) => `
            <button type="button" class="service-tile" data-service-id="${esc(s.id)}">
              <div class="service-icon-box" style="background:${esc(s.bg)};color:${esc(s.color)};">
                ${icon(s.icon, 20)}
              </div>
              <span class="service-tile-label">${esc(s.label)}</span>
            </button>
          `).join('')}
        </div>
      </section>

      <!-- C. Compact Quick Menu for Mobile -->
      <section>
        <div class="section-header" style="margin-bottom:8px;">
          <h2 class="section-title" style="font-size:15px;">Quick Access</h2>
        </div>
        <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;">
          <button type="button" class="card" data-see-products="all" style="padding:11px 12px;display:flex;align-items:center;gap:10px;text-align:left;">
            <span style="width:34px;height:34px;border-radius:10px;background:var(--accent-soft-blue);color:var(--brand-primary);display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${icon('box', 18)}</span>
            <div>
              <div style="font-size:13px;font-weight:700;">All Products</div>
              <div style="font-size:10.5px;color:var(--text-muted);">${products.length} items</div>
            </div>
          </button>
          <button type="button" class="card" data-see-products="new" style="padding:11px 12px;display:flex;align-items:center;gap:10px;text-align:left;">
            <span style="width:34px;height:34px;border-radius:10px;background:#DCFCE7;color:#16A34A;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${icon('star', 18)}</span>
            <div>
              <div style="font-size:13px;font-weight:700;">Newly Launched</div>
              <div style="font-size:10.5px;color:var(--text-muted);">${newProducts.length} items</div>
            </div>
          </button>
          <button type="button" class="card" id="home-quick-visuals" style="grid-column:span 2;padding:11px 12px;display:flex;align-items:center;gap:10px;text-align:left;">
            <span style="width:34px;height:34px;border-radius:10px;background:#EDE9FE;color:#7C3AED;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;">${icon('presentation', 18)}</span>
            <div>
              <div style="font-size:13px;font-weight:700;">Visuals</div>
              <div style="font-size:10.5px;color:var(--text-muted);">Visual Aid Detailing</div>
            </div>
          </button>
        </div>
      </section>
    </div>
  `;

  // Bind Product Cards
  bindProductCardEvents(container);

  document.getElementById('home-quick-visuals')?.addEventListener('click', () => {
    store.navigate('visuals');
  });

  // Hero Slider Logic (Auto-play + Dots + Arrows + Swipe Sync)
  const track = document.getElementById('hero-slider-track');
  const dots = Array.from(document.querySelectorAll('#hero-dots .hero-dot'));
  let activeSlide = 0;

  const goToSlide = (idx) => {
    if (!track || banners.length === 0) return;
    activeSlide = (idx + banners.length) % banners.length;
    track.scrollTo({ left: activeSlide * track.clientWidth, behavior: 'smooth' });
    dots.forEach((d, i) => d.classList.toggle('active', i === activeSlide));
  };

  dots.forEach((dot) => {
    dot.addEventListener('click', () => goToSlide(Number(dot.dataset.dot)));
  });
  document.getElementById('hero-prev')?.addEventListener('click', () => goToSlide(activeSlide - 1));
  document.getElementById('hero-next')?.addEventListener('click', () => goToSlide(activeSlide + 1));

  track?.addEventListener('scroll', () => {
    if (!track.clientWidth) return;
    const idx = Math.round(track.scrollLeft / track.clientWidth);
    if (idx !== activeSlide) {
      activeSlide = idx;
      dots.forEach((d, i) => d.classList.toggle('active', i === activeSlide));
    }
  }, { passive: true });

  if (banners.length > 1) {
    heroAutoPlayTimer = setInterval(() => {
      if (!document.getElementById('hero-slider-track')) {
        clearInterval(heroAutoPlayTimer);
        return;
      }
      goToSlide(activeSlide + 1);
    }, 5000);
  }

  // Banner CTAs
  container.querySelectorAll('[data-banner-cta]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.bannerCta;
      if (target === 'orders:offers') store.navigate('orders', 'offers');
      else store.navigate(target);
    });
  });

  // Service Tiles
  container.querySelectorAll('[data-service-id]').forEach((btn) => {
    btn.addEventListener('click', () => store.openService(btn.dataset.serviceId));
  });

  // All Services Modal
  document.getElementById('home-see-all-services')?.addEventListener('click', () => {
    openModal({
      title: `All ${config.brand.appName} Services`,
      content: `
        <div class="services-grid" style="grid-template-columns:repeat(2,1fr);">
          ${activeServices.map((s) => `
            <button type="button" class="service-tile modal-svc-btn" data-svc="${esc(s.id)}">
              <div class="service-icon-box" style="background:${esc(s.bg)};color:${esc(s.color)};">${icon(s.icon, 24)}</div>
              <span class="service-tile-label">${esc(s.label)}</span>
            </button>
          `).join('')}
        </div>
      `,
      onMount: () => {
        document.querySelectorAll('.modal-svc-btn').forEach((b) => {
          b.addEventListener('click', () => {
            closeModal();
            store.openService(b.dataset.svc);
          });
        });
      }
    });
  });

  // Product Carousel "See all >"
  container.querySelectorAll('[data-see-products]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tag = btn.dataset.seeProducts;
      store.resetFilters();
      if (tag === 'new' || tag === 'upcoming') {
        store.setFilters({ tag });
      }
      store.navigate('products');
    });
  });
}
