import { store } from '../state.js';
import { icon, brandLogoSvg } from '../icons.js';
import { renderQrToCanvas } from '../qr-generator.js';
import { showToast } from '../components/toast.js';

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderAboutScreen(container) {
  const config = store.getConfig();
  const brand = config.brand.appName;
  const company = config.company;
  const pay = company.payment;

  const upiUri = `upi://pay?pa=${encodeURIComponent(pay.upiId)}&pn=${encodeURIComponent(pay.payeeName || brand)}&cu=INR`;

  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:16px;">
      <!-- Brand Hero Card -->
      <section class="about-hero-card">
        <div style="width:76px;height:76px;border-radius:50%;background:#FFFFFF;border:2.5px solid rgba(255,255,255,0.7);margin:0 auto 12px;display:flex;align-items:center;justify-content:center;overflow:hidden;box-shadow:0 4px 14px rgba(0,0,0,0.25);">
          ${config.brand.logoUrl
            ? `<img src="${esc(config.brand.logoUrl)}" alt="${esc(brand)}" style="width:100%;height:100%;object-fit:cover;" />`
            : brandLogoSvg(brand, config.brand.shortCode)}
        </div>
        <h2 style="margin:0 0 4px;font-size:23px;font-weight:800;">${esc(brand)}</h2>
        <p style="margin:0 0 14px;font-size:13px;opacity:0.9;">${esc(config.brand.tagline)}</p>
        <div style="display:flex;justify-content:center;gap:8px;flex-wrap:wrap;">
          ${(company.certifications || []).map((c) => `
            <span class="badge" style="background:rgba(255,255,255,0.18);color:#FFFFFF;">${esc(c)}</span>
          `).join('')}
        </div>
      </section>

      <div class="about-grid-tablet">
        <div style="display:flex;flex-direction:column;gap:16px;">
          <!-- Highlights -->
          <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;">
            ${(company.highlights || []).map((h) => `
              <div class="card" style="padding:13px;text-align:center;">
                <div style="font-size:19px;font-weight:800;color:var(--brand-primary);">${esc(h.value)}</div>
                <div style="font-size:11.5px;color:var(--text-muted);font-weight:600;">${esc(h.label)}</div>
              </div>
            `).join('')}
          </div>

          <!-- Overview & Key Formulations -->
          <section class="card" style="padding:16px;">
            <h3 class="section-title" style="margin-bottom:8px;">About ${esc(brand)}</h3>
            <p style="margin:0;font-size:13.5px;color:var(--text-secondary);line-height:1.6;">${esc(company.overview)}</p>
            ${(company.keyBrands || []).length > 0 ? `
              <div style="margin-top:12px;padding-top:12px;border-top:1px dashed var(--border-subtle);">
                <div style="font-size:12px;font-weight:700;color:var(--brand-primary);margin-bottom:8px;">Core Formulations & Portfolio</div>
                <div class="chip-list">
                  ${company.keyBrands.map((kb) => `<span class="chip" style="font-size:11.5px;padding:5px 10px;">${esc(kb)}</span>`).join('')}
                </div>
              </div>
            ` : ''}
          </section>

          <!-- Leadership / CEO Card -->
          <section class="card" style="padding:16px;">
            <h3 class="section-title" style="margin-bottom:10px;">Leadership</h3>
            <div style="display:flex;align-items:center;gap:14px;">
              <div style="width:56px;height:56px;border-radius:16px;background:var(--brand-gradient);color:#FFFFFF;font-weight:800;font-size:18px;display:flex;align-items:center;justify-content:center;flex-shrink:0;overflow:hidden;">
                ${company.ceo.photoUrl
                  ? `<img src="${esc(company.ceo.photoUrl)}" alt="${esc(company.ceo.name)}" style="width:100%;height:100%;object-fit:cover;" />`
                  : esc(company.ceo.initials || 'CEO')}
              </div>
              <div>
                <div style="font-size:15.5px;font-weight:800;">${esc(company.ceo.name)}</div>
                <div style="font-size:12px;font-weight:700;color:var(--brand-primary);">${esc(company.ceo.role)}</div>
              </div>
            </div>
            <p style="margin:10px 0 0;font-size:12.5px;color:var(--text-secondary);font-style:italic;">"${esc(company.ceo.quote)}"</p>
          </section>

          <!-- Contact Us Block -->
          <section class="card" style="padding:16px;">
            <h3 class="section-title" style="margin-bottom:12px;">Contact Us</h3>
            <div style="display:flex;flex-direction:column;gap:10px;font-size:13.5px;">
              <a href="tel:${esc(company.contact.phone.replace(/\s+/g, ''))}" style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:#F8FAFC;border-radius:10px;">
                <span style="color:var(--brand-primary);">${icon('phone', 18)}</span>
                <div>
                  <div style="font-size:11px;color:var(--text-muted);">B2B Order Desk</div>
                  <strong>${esc(company.contact.phone)}</strong>
                </div>
              </a>

              <a href="mailto:${esc(company.contact.email)}" style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:#F8FAFC;border-radius:10px;">
                <span style="color:var(--brand-primary);">${icon('mail', 18)}</span>
                <div>
                  <div style="font-size:11px;color:var(--text-muted);">Official Email</div>
                  <strong>${esc(company.contact.email)}</strong>
                </div>
              </a>

              <a href="${esc(company.contact.website)}" target="_blank" rel="noopener" style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:#F8FAFC;border-radius:10px;">
                <span style="color:var(--brand-primary);">${icon('globe', 18)}</span>
                <div>
                  <div style="font-size:11px;color:var(--text-muted);">Corporate Website</div>
                  <strong>${esc(company.contact.website)}</strong>
                </div>
              </a>

              <div style="display:flex;align-items:flex-start;gap:10px;padding:10px 12px;background:#F8FAFC;border-radius:10px;">
                <span style="color:var(--brand-primary);margin-top:2px;">${icon('mapPin', 18)}</span>
                <div>
                  <div style="font-size:11px;color:var(--text-muted);">Corporate Headquarters</div>
                  <div style="font-weight:600;color:var(--text-primary);">${esc(company.contact.address)}</div>
                  <div style="font-size:11.5px;color:var(--text-muted);margin-top:2px;">${esc(company.contact.supportHours)}</div>
                </div>
              </div>
            </div>
          </section>
        </div>

        <!-- Right Column on Tablet: Payment QR Code & App Customizer CTA -->
        <div style="display:flex;flex-direction:column;gap:16px;">
          <section class="card qr-card-box">
            <span class="badge badge-gst">B2B INSTANT PAYMENT</span>
            <h3 class="section-title" style="margin:0;">Pay ${esc(brand)}</h3>
            <p style="margin:0;font-size:12px;color:var(--text-muted);">Scan QR via any UPI app for stockist & franchise invoice settlement.</p>

            <div class="qr-canvas-frame">
              ${pay.customQrUrl
                ? `<img src="${esc(pay.customQrUrl)}" alt="Payment QR" style="width:180px;height:180px;object-fit:contain;" />`
                : `<canvas id="about-payment-qr"></canvas>`}
            </div>

            <div style="font-size:12.5px;font-weight:700;color:var(--brand-primary);">${esc(pay.upiId)}</div>
            <div style="font-size:11.5px;color:var(--text-secondary);background:#F8FAFC;padding:10px;border-radius:10px;width:100%;text-align:left;">
              <div><strong>Bank:</strong> ${esc(pay.bankName)}</div>
              <div><strong>A/C:</strong> ${esc(pay.accountNo)}</div>
              <div><strong>IFSC:</strong> ${esc(pay.ifsc)}</div>
            </div>

            <button type="button" id="about-copy-upi" class="btn btn-secondary btn-sm btn-full">Copy UPI ID</button>
          </section>

          ${store.getState().userRole === 'admin' ? `
            <section class="card" style="padding:16px;border:1.5px solid #BFDBFE;background:#EFF6FF;">
              <h3 class="section-title" style="color:var(--brand-primary);margin-bottom:6px;">
                ${icon('sliders', 18)} Customize This App
              </h3>
              <p style="margin:0 0 12px;font-size:12.5px;color:var(--text-secondary);">
                White-label the entire application, manage customer logins, change banner & product images, and export config for GitHub & Hostinger.
              </p>
              <button type="button" id="about-open-customizer" class="btn btn-primary btn-full">
                Open Admin Studio & Customizer
              </button>
            </section>
          ` : ''}
        </div>
      </div>
    </div>
  `;

  if (!pay.customQrUrl) {
    const canvas = document.getElementById('about-payment-qr');
    if (canvas) {
      renderQrToCanvas(canvas, upiUri, { size: 184, darkColor: config.theme.primaryColor });
    }
  }

  document.getElementById('about-copy-upi')?.addEventListener('click', async () => {
    await navigator.clipboard?.writeText(pay.upiId).catch(() => {});
    showToast(`Copied UPI ID: ${pay.upiId}`, 'success');
  });

  document.getElementById('about-open-customizer')?.addEventListener('click', () => {
    store.navigate('about', 'customizer');
  });
}
