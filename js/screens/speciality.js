import { store } from '../state.js';

function esc(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function makeCircleArt(bg, dark, shadowPath, innerSvg, uid) {
  return `
    <svg viewBox="0 0 100 100" class="speciality-art-svg" aria-hidden="true">
      <defs>
        <clipPath id="sp-clip-${uid}">
          <circle cx="50" cy="50" r="46" />
        </clipPath>
      </defs>
      <circle cx="50" cy="50" r="46" fill="${bg}" />
      <g clip-path="url(#sp-clip-${uid})">
        ${shadowPath ? `<path d="${shadowPath}" fill="${dark}" opacity="0.32" />` : ''}
        ${innerSvg}
      </g>
    </svg>
  `;
}

function getSpecialityArt(sp, index) {
  const name = String(sp?.name || '').toLowerCase();
  const uid = `s${index}`;

  // Nutraceutical / Multi-vitamins (colorful vitamin ring around central capsule)
  if (name.includes('nutra') || name.includes('vitamin') || name.includes('supplement')) {
    const dots = [
      { cx: 50, cy: 14, c: '#EF4444', t: 'A' },
      { cx: 68, cy: 19, c: '#F97316', t: 'B1' },
      { cx: 81, cy: 32, c: '#F59E0B', t: 'B2' },
      { cx: 86, cy: 50, c: '#EAB308', t: 'B3' },
      { cx: 81, cy: 68, c: '#84CC16', t: 'B5' },
      { cx: 68, cy: 81, c: '#22C55E', t: 'B6' },
      { cx: 50, cy: 86, c: '#14B8A6', t: 'B9' },
      { cx: 32, cy: 81, c: '#06B6D4', t: 'B12' },
      { cx: 19, cy: 68, c: '#3B82F6', t: 'C' },
      { cx: 14, cy: 50, c: '#6366F1', t: 'D' },
      { cx: 19, cy: 32, c: '#A855F7', t: 'E' },
      { cx: 32, cy: 19, c: '#EC4899', t: 'K' }
    ];
    return `
      <svg viewBox="0 0 100 100" class="speciality-art-svg" aria-hidden="true">
        <circle cx="50" cy="50" r="46" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="1.5" />
        ${dots.map((d) => `
          <circle cx="${d.cx}" cy="${d.cy}" r="8" fill="${d.c}" />
          <text x="${d.cx}" y="${d.cy + 2.6}" text-anchor="middle" font-size="6.4" font-weight="800" fill="#FFFFFF" font-family="Arial,sans-serif">${d.t}</text>
        `).join('')}
        <g transform="rotate(-20 50 50)">
          <rect x="33" y="42" width="18" height="14" rx="7" fill="#F59E0B" />
          <rect x="49" y="42" width="18" height="14" rx="7" fill="#FDE047" />
        </g>
        <ellipse cx="52" cy="57" rx="14" ry="8" fill="#FB923C" stroke="#FFFFFF" stroke-width="1.5" />
      </svg>
    `;
  }

  // Antibiotics & Anti-Infectives (deep burgundy petri dish)
  if (name.includes('antibiotic') || name.includes('infective')) {
    return makeCircleArt(
      '#881337',
      '#4C0519',
      'M32 72 L68 32 L98 62 L98 98 L58 98 Z',
      `
        <circle cx="50" cy="50" r="28" fill="#FFFFFF" />
        <ellipse cx="43" cy="40" rx="11" ry="4.5" transform="rotate(-28 43 40)" fill="#881337" />
        <circle cx="37" cy="58" r="5" fill="#881337" />
        <circle cx="60" cy="56" r="7" fill="#881337" />
        <circle cx="60" cy="56" r="2.6" fill="#FFFFFF" />
        <circle cx="59" cy="36" r="3.2" fill="#881337" />
        <circle cx="48" cy="67" r="2.6" fill="#881337" />
      `,
      uid
    );
  }

  // Gastro (purple stomach + bubbles)
  if (name.includes('gastro') || name.includes('stomach') || name.includes('hepat')) {
    return makeCircleArt(
      '#9333EA',
      '#581C87',
      'M34 68 L62 24 L98 60 L98 98 L62 98 Z',
      `
        <path d="M44 26v10c0 5-10 8-12 18-3 14 7 24 20 22 9-1 15-7 18-16 3-10-3-20-12-20-4 0-7 2-9 5v-19h-5z" fill="#FFFFFF" />
        <circle cx="42" cy="21" r="2" fill="#FFFFFF" opacity="0.9" />
        <circle cx="52" cy="17" r="2.6" fill="#FFFFFF" opacity="0.85" />
        <circle cx="58" cy="24" r="1.8" fill="#FFFFFF" opacity="0.85" />
      `,
      uid
    );
  }

  // Cough, Cold & Respiratory (sky blue lungs + droplets)
  if (name.includes('cough') || name.includes('cold') || name.includes('respiratory')) {
    return makeCircleArt(
      '#0EA5E9',
      '#0369A1',
      'M26 70 L54 24 L98 68 L98 98 L54 98 Z',
      `
        <rect x="47.5" y="25" width="5" height="20" rx="2.5" fill="#FFFFFF" />
        <path d="M46 42 C34 42 26 52 25 66 C24 72 29 76 36 74 C42 72 46 66 46 58 Z" fill="#FFFFFF" />
        <path d="M54 42 C66 42 74 52 75 66 C76 72 71 76 64 74 C58 72 54 66 54 58 Z" fill="#FFFFFF" />
        <circle cx="26" cy="36" r="3.4" fill="#FFFFFF" opacity="0.9" />
        <circle cx="34" cy="28" r="2.5" fill="#FFFFFF" opacity="0.85" />
        <circle cx="23" cy="46" r="2.2" fill="#FFFFFF" opacity="0.8" />
      `,
      uid
    );
  }

  // Respules / Asthma (vivid purple detailed lungs)
  if (name.includes('respule') || name.includes('asthma') || name.includes('pulmo')) {
    return makeCircleArt(
      '#7C3AED',
      '#4C1D95',
      'M28 72 L55 24 L98 67 L98 98 L54 98 Z',
      `
        <path d="M47 24h6v18l-10 8M53 42l10 8" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" fill="none" />
        <path d="M45 39 C32 40 24 52 24 67 C24 74 30 77 38 74 C43 72 46 66 46 57 Z" fill="#FFFFFF" />
        <path d="M55 39 C68 40 76 52 76 67 C76 74 70 77 62 74 C57 72 54 66 54 57 Z" fill="#FFFFFF" />
        <path d="M36 53l-6 9M40 58l-4 9M64 53l6 9M60 58l4 9" stroke="#7C3AED" stroke-width="2" stroke-linecap="round" />
      `,
      uid
    );
  }

  // Ortho & Bone (cyan knee/bone joint)
  if (name.includes('ortho') || name.includes('bone') || name.includes('joint')) {
    return makeCircleArt(
      '#06B6D4',
      '#0E7490',
      'M39 76 L62 24 L98 60 L98 98 L61 98 Z',
      `
        <path d="M57 22 L65 27 L55 45 C57 48 55 52 51 52 C47 52 44 49 45 45 Z" fill="#FFFFFF" />
        <path d="M43 52 C47 51 52 54 52 58 L46 78 L37 75 L42 56 Z" fill="#FFFFFF" />
        <circle cx="42" cy="49" r="4.5" fill="#FFFFFF" />
      `,
      uid
    );
  }

  // General (ocean blue medical cross with swoosh)
  if (name.includes('general')) {
    return makeCircleArt(
      '#0284C7',
      '#075985',
      'M26 70 L66 30 L98 62 L98 98 L54 98 Z',
      `
        <path d="M41 26h18v15h15v18H59v15H41V59H26V41h15V26z" fill="none" stroke="#FFFFFF" stroke-width="4.5" stroke-linejoin="round" />
        <path d="M24 68 C40 62 56 44 68 24 C63 44 47 64 24 72 Z" fill="#FFFFFF" />
      `,
      uid
    );
  }

  // Gynecology (coral pink hand + mother & child)
  if (name.includes('gyn') || name.includes('fertil') || name.includes('obs')) {
    return makeCircleArt(
      '#F472B6',
      '#BE185D',
      'M28 76 L68 32 L98 62 L98 98 L50 98 Z',
      `
        <circle cx="50" cy="44" r="19" fill="#FFFFFF" />
        <path d="M45 35c3 0 5 2 5 5 0 4-4 7-7 10 3 2 8 2 11 0-2-3-1-8 2-10-4-4-8-5-11-5z" fill="#F472B6" />
        <circle cx="45" cy="36" r="2.5" fill="#F472B6" />
        <path d="M26 67 C34 64 42 69 50 69 L68 65 C71 64 73 67 70 69 L53 76 C43 78 32 74 26 71 Z" fill="#FFFFFF" />
      `,
      uid
    );
  }

  // Pediatric (royal blue kids + medical cross)
  if (name.includes('ped') || name.includes('child') || name.includes('paed')) {
    return makeCircleArt(
      '#1D4ED8',
      '#1E3A8A',
      'M26 74 L68 32 L98 62 L98 98 L50 98 Z',
      `
        <rect x="46" y="22" width="8" height="16" rx="1.5" fill="#FFFFFF" />
        <rect x="42" y="26" width="16" height="8" rx="1.5" fill="#FFFFFF" />
        <circle cx="37" cy="43" r="5" fill="#FFFFFF" />
        <path d="M31 50h12l2 14h-4v9h-8v-9h-4z" fill="#FFFFFF" />
        <circle cx="63" cy="43" r="5" fill="#FFFFFF" />
        <path d="M57 50h12l3 16h-6v7h-6v-7h-6z" fill="#FFFFFF" />
      `,
      uid
    );
  }

  // Dermatology / Skincare (vivid magenta feather & droplet)
  if (name.includes('derm') || name.includes('skin') || name.includes('acne') || name.includes('cosmetic')) {
    return makeCircleArt(
      '#DB2777',
      '#831843',
      'M24 68 L74 32 L98 56 L98 98 L54 98 Z',
      `
        <path d="M38 24 C38 24 44 33 44 37 A6 6 0 1 1 32 37 C32 33 38 24 38 24 Z" fill="#FFFFFF" />
        <path d="M22 60 C38 64 62 56 76 38 C64 40 48 45 38 52 C44 48 56 44 70 40 C58 58 38 67 22 60 Z" fill="#FFFFFF" />
      `,
      uid
    );
  }

  // Cardiac (crimson red heart + ECG line)
  if (name.includes('card') || name.includes('heart')) {
    return makeCircleArt(
      '#EF4444',
      '#991B1B',
      'M28 70 L74 32 L98 56 L98 98 L52 98 Z',
      `
        <path d="M50 74 C50 74 22 57 22 39 C22 30 29 24 37 24 C43 24 48 28 50 32 C52 28 57 24 63 24 C71 24 78 30 78 39 C78 57 50 74 50 74 Z" fill="#FFFFFF" />
        <polyline points="26,46 39,46 44,35 49,56 55,40 59,46 74,46" fill="none" stroke="#EF4444" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" />
      `,
      uid
    );
  }

  // Diabetic (indigo drop + wellness figure)
  if (name.includes('diab') || name.includes('sugar') || name.includes('endocrin')) {
    return makeCircleArt(
      '#6366F1',
      '#312E81',
      'M34 72 L64 26 L98 60 L98 98 L56 98 Z',
      `
        <path d="M50 20 C50 20 71 45 71 58 A21 21 0 1 1 29 58 C29 45 50 20 50 20 Z" fill="#FFFFFF" />
        <circle cx="50" cy="48" r="5" fill="#6366F1" />
        <path d="M36 53 C42 63 58 63 64 53 C60 68 53 74 50 78 C47 74 40 68 36 53 Z" fill="#6366F1" />
      `,
      uid
    );
  }

  // Dental (lime green gleaming tooth)
  if (name.includes('dent') || name.includes('tooth') || name.includes('oral')) {
    return makeCircleArt(
      '#65A30D',
      '#365314',
      'M34 72 L68 28 L98 58 L98 98 L56 98 Z',
      `
        <path d="M36 27 C27 27 24 37 26 49 C28 59 32 74 37 74 C41 74 43 60 50 60 C57 60 59 74 63 74 C68 74 72 59 74 49 C76 37 73 27 64 27 C57 27 54 31 50 31 C46 31 43 27 36 27 Z" fill="#FFFFFF" />
        <path d="M62 34 L64 40 L70 42 L64 44 L62 50 L60 44 L54 42 L60 40 Z" fill="#65A30D" />
      `,
      uid
    );
  }

  // Injectable / Critical Care (teal IV drip + syringe)
  if (name.includes('inject') || name.includes('critical') || name.includes('infus')) {
    return makeCircleArt(
      '#0D9488',
      '#115E59',
      'M30 72 L74 28 L98 52 L98 98 L52 98 Z',
      `
        <rect x="26" y="29" width="16" height="23" rx="3" fill="#FFFFFF" />
        <rect x="29" y="34" width="10" height="12" rx="1.5" fill="#0D9488" opacity="0.35" />
        <path d="M34 52v14c0 4 6 4 6 0v-6" stroke="#FFFFFF" stroke-width="2.5" fill="none" stroke-linecap="round" />
        <line x1="50" y1="24" x2="50" y2="76" stroke="#FFFFFF" stroke-width="1.6" opacity="0.4" />
        <g transform="rotate(35 66 50)">
          <rect x="61" y="36" width="10" height="24" rx="2" fill="#FFFFFF" />
          <rect x="64" y="28" width="4" height="8" fill="#FFFFFF" />
          <rect x="62" y="26" width="8" height="3" rx="1" fill="#FFFFFF" />
          <line x1="66" y1="60" x2="66" y2="71" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" />
        </g>
      `,
      uid
    );
  }

  // Analgesic & Anti-Inflammatory (orange/red capsule & relief spark)
  if (name.includes('analges') || name.includes('pain') || name.includes('inflam')) {
    return makeCircleArt(
      '#EA580C',
      '#9A3412',
      'M30 72 L70 30 L98 58 L98 98 L52 98 Z',
      `
        <g transform="rotate(-35 50 50)">
          <rect x="26" y="38" width="24" height="24" rx="12" fill="#FFFFFF" />
          <rect x="46" y="38" width="28" height="24" rx="12" fill="#FED7AA" />
          <line x1="50" y1="38" x2="50" y2="62" stroke="#EA580C" stroke-width="2.5" />
        </g>
        <path d="M68 24 L62 36 L69 36 L64 47" stroke="#FFFFFF" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round" />
      `,
      uid
    );
  }

  // Ayurvedic / Herbal
  if (name.includes('ayur') || name.includes('herb')) {
    return makeCircleArt(
      '#15803D',
      '#14532D',
      'M30 74 L74 30 L98 54 L98 98 L52 98 Z',
      `
        <path d="M30 53h40c0 14-9 22-20 22s-20-8-20-22z" fill="#FFFFFF" />
        <path d="M58 50 L72 30 L76 34 L63 50 Z" fill="#FFFFFF" />
        <path d="M36 46 C34 32 46 24 54 24 C54 36 45 45 36 46 Z" fill="#BBF7D0" />
      `,
      uid
    );
  }

  // Ophthalmology / Eye
  if (name.includes('eye') || name.includes('ophth')) {
    return makeCircleArt(
      '#0F766E',
      '#134E4A',
      'M24 62 L76 38 L98 60 L98 98 L52 98 Z',
      `
        <path d="M20 50 C30 34 70 34 80 50 C70 66 30 66 20 50 Z" fill="#FFFFFF" />
        <circle cx="50" cy="50" r="10" fill="#0F766E" />
        <circle cx="50" cy="50" r="4.5" fill="#FFFFFF" />
      `,
      uid
    );
  }

  // Nephrology / Urology
  if (name.includes('nephro') || name.includes('uro') || name.includes('kidney')) {
    return makeCircleArt(
      '#B91C1C',
      '#7F1D1D',
      'M30 70 L70 30 L98 58 L98 98 L52 98 Z',
      `
        <path d="M38 30c-9 0-14 9-14 20 0 11 5 20 13 20 5 0 8-4 8-10 0-4-2-6-2-10s2-6 2-10c0-6-3-10-7-10z" fill="#FFFFFF" />
        <path d="M62 30c9 0 14 9 14 20 0 11-5 20-13 20-5 0-8-4-8-10 0-4 2-6 2-10s-2-6-2-10c0-6 3-10 7-10z" fill="#FFFFFF" />
      `,
      uid
    );
  }

  // Neurology
  if (name.includes('neuro') || name.includes('brain')) {
    return makeCircleArt(
      '#F59E0B',
      '#B45309',
      'M26 70 L70 30 L98 58 L98 98 L52 98 Z',
      `
        <path d="M48 30c-10 0-18 8-18 17 0 6 3 11 8 14v8h10V30z" fill="#FFFFFF" />
        <path d="M52 30c10 0 18 8 18 17 0 6-3 11-8 14v8H52V30z" fill="#FEF3C7" />
      `,
      uid
    );
  }

  // Fallback colorful medallion using speciality's configured color
  const bg = sp?.color || '#0D47A1';
  return makeCircleArt(
    bg,
    '#0F172A',
    'M30 72 L70 30 L98 58 L98 98 L52 98 Z',
    `<path d="M43 27h14v16h16v14H57v16H43V57H27V43h16V27z" fill="#FFFFFF" />`,
    uid
  );
}

export function renderSpecialityScreen(container) {
  const config = store.getConfig();
  const { products } = store.getState();

  const countFor = (specName) =>
    products.filter((p) => (p.specialities || []).includes(specName)).length;

  container.innerHTML = `
    <div style="margin-bottom:14px;">
      <div class="section-header" style="margin-bottom:4px;">
        <h2 class="section-title" style="padding-left:10px;border-left:3.5px solid var(--brand-primary);">Specialities</h2>
        <span style="padding:4px 11px;border-radius:999px;background:var(--accent-soft-blue);color:var(--brand-primary);font-size:12px;font-weight:700;">
          ${config.specialities.length} specialities
        </span>
      </div>
    </div>

    <div class="speciality-grid">
      ${config.specialities.map((sp, idx) => {
        const count = countFor(sp.name);
        return `
          <button type="button" class="speciality-tile" data-spec="${esc(sp.name)}">
            ${count > 0 ? `<span class="speciality-count">${count}</span>` : ''}
            <div class="speciality-icon-circle">
              ${getSpecialityArt(sp, idx)}
            </div>
            <span class="speciality-name">${esc(sp.name)}</span>
          </button>
        `;
      }).join('')}
    </div>
  `;

  container.querySelectorAll('[data-spec]').forEach((tile) => {
    tile.addEventListener('click', () => {
      const specName = tile.dataset.spec;
      store.resetFilters();
      store.setFilters({ specialities: [specName] });
      store.navigate('products');
    });
  });
}
