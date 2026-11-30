/**
 * SITUS PHARMA — PROCEDURAL 3D PACKAGING ARTWORK ENGINE
 * Realistic 3D-shaded packaging for Box, Syrup Bottle, Ointment Tube,
 * Soap, Drops, and Spray — with clean Brand Name & Composition in the center.
 */

const BRAND_COLORS = [
  '#0D47A1', '#0B4D10', '#B91C1C', '#6D28D9', '#0D9488',
  '#C2410C', '#1D4ED8', '#BE185D', '#0369A1', '#4338CA'
];

function escapeXml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function pickBrandColor(product) {
  if (product.accentColor) return product.accentColor;
  const seed = String(product.id || product.brandName || 'sp')
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return BRAND_COLORS[seed % BRAND_COLORS.length];
}

function classifyForm(form = '') {
  const f = form.toLowerCase();
  if (f.includes('soap')) return 'soap';
  if (f.includes('spray') || f.includes('roll')) return 'spray';
  if (f.includes('drop')) return 'dropper';
  if (f.includes('cream') || f.includes('gel') || f.includes('ointment') || f.includes('face wash') || f.includes('dental')) return 'tube';
  if (
    f.includes('syrup') || f.includes('suspension') || f.includes('juice') ||
    f.includes('solution') || f.includes('gargle') || f.includes('sanitizer') ||
    f.includes('oil') || f.includes('lotion') || f.includes('shampoo')
  ) return 'bottle';
  return 'box';
}

function stripFormFromBrand(brandName = '') {
  return String(brandName)
    .replace(/\s+(Dry\s+Syrup|Eye\s+Drops|Ear\s+Drops|Face\s+Wash|Protein\s+Powder|Support\s+Powder|DPI\s+Device|Anti-Dandruff\s+Shampoo|Herbal\s+Juice|Saline\s+Spray|Spray\s*&\s*Gel|Pain\s+Relief|Derma\s+Soap|Antiseptic|Mouthwash|Syrup|Ointment|Cream|Gel|Drops|Spray|Lotion|Shampoo|Soap|Powder|Suspension|Infusion|Inj|Capsules|Capsule|Tablets|Tablet|Softgel|Juice|Gargle|Pen|Shots|Roll-On|Roll\s+On|Respules|Rotacaps|Serum|Solution|Device)\s*$/i, '')
    .trim();
}

export function getProductPackagingSrc(product) {
  if (product.imageUrl) return product.imageUrl;

  const kind = classifyForm(product.form);
  const brandColor = pickBrandColor(product);
  const cleanName = stripFormFromBrand(product.brandName || 'PRODUCT') || product.brandName || 'PRODUCT';
  const name = escapeXml(cleanName.slice(0, 22));
  const rawComp = String(product.composition || '');
  const compLine1 = escapeXml(rawComp.slice(0, 28));
  const compLine2 = escapeXml(rawComp.length > 28 ? rawComp.slice(28, 56) : '');

  let shapeSvg = '';

  if (kind === 'bottle') {
    // Wider Realistic 3D Amber Glass Bottle
    shapeSvg = `
      <defs>
        <linearGradient id="amberBody" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#451A03"/>
          <stop offset="20%" stop-color="#92400E"/>
          <stop offset="40%" stop-color="#D97706"/>
          <stop offset="58%" stop-color="#B45309"/>
          <stop offset="85%" stop-color="#78350F"/>
          <stop offset="100%" stop-color="#451A03"/>
        </linearGradient>
        <linearGradient id="bCap" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#1E293B"/>
          <stop offset="40%" stop-color="#475569"/>
          <stop offset="100%" stop-color="#0F172A"/>
        </linearGradient>
        <filter id="dropShadow" x="-15%" y="-10%" width="130%" height="130%">
          <feDropShadow dx="0" dy="6" stdDeviation="5" flood-color="#0F172A" flood-opacity="0.2"/>
        </filter>
      </defs>
      <g filter="url(#dropShadow)">
        <rect x="76" y="14" width="48" height="18" rx="4" fill="url(#bCap)"/>
        <rect x="81" y="31" width="38" height="11" fill="#D97706" opacity="0.85"/>
        <path d="M52 55 C52 42, 148 42, 148 55 L152 154 C152 165, 142 170, 130 170 L70 170 C58 170, 48 165, 48 154 Z" fill="url(#amberBody)" stroke="#451A03" stroke-width="0.8"/>
        <path d="M60 58 L60 156" stroke="#FDE68A" stroke-width="3" stroke-linecap="round" opacity="0.28"/>
        <rect x="54" y="72" width="92" height="72" rx="4" fill="#FFFFFF" stroke="${brandColor}" stroke-width="1.2"/>
        <line x1="58" y1="77" x2="142" y2="77" stroke="${brandColor}" stroke-width="1.5" opacity="0.75"/>
        <line x1="58" y1="139" x2="142" y2="139" stroke="${brandColor}" stroke-width="1.5" opacity="0.75"/>
        <text x="100" y="100" text-anchor="middle" font-size="10" font-weight="800" fill="${brandColor}" font-family="Arial,sans-serif">${name}</text>
        <text x="100" y="114" text-anchor="middle" font-size="6.4" font-weight="600" fill="#334155" font-family="Arial,sans-serif">${compLine1}</text>
        ${compLine2 ? `<text x="100" y="124" text-anchor="middle" font-size="6.4" font-weight="600" fill="#334155" font-family="Arial,sans-serif">${compLine2}</text>` : ''}
      </g>
    `;
  } else if (kind === 'tube') {
    // Realistic 3D Ointment / Cream / Gel Squeeze Tube
    shapeSvg = `
      <defs>
        <linearGradient id="tubeBody" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#E2E8F0"/>
          <stop offset="28%" stop-color="#FFFFFF"/>
          <stop offset="72%" stop-color="#F8FAFC"/>
          <stop offset="100%" stop-color="#CBD5E1"/>
        </linearGradient>
        <linearGradient id="tubeCap" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#0F172A"/>
          <stop offset="45%" stop-color="#475569"/>
          <stop offset="100%" stop-color="#0F172A"/>
        </linearGradient>
        <filter id="tubeShadow" x="-15%" y="-10%" width="130%" height="130%">
          <feDropShadow dx="0" dy="6" stdDeviation="5" flood-color="#0F172A" flood-opacity="0.18"/>
        </filter>
      </defs>
      <g filter="url(#tubeShadow)">
        <!-- Crimped Top -->
        <rect x="56" y="18" width="88" height="12" rx="2" fill="#CBD5E1" stroke="#94A3B8" stroke-width="0.8"/>
        <line x1="60" y1="22" x2="140" y2="22" stroke="#94A3B8" stroke-width="0.8"/>
        <line x1="60" y1="26" x2="140" y2="26" stroke="#94A3B8" stroke-width="0.8"/>
        <!-- 3D Tapered Tube Body -->
        <path d="M56 30 L144 30 L130 148 L70 148 Z" fill="url(#tubeBody)" stroke="#CBD5E1" stroke-width="1"/>
        <!-- White Label Band -->
        <rect x="64" y="54" width="72" height="68" rx="4" fill="#FFFFFF" stroke="${brandColor}" stroke-width="1"/>
        <text x="100" y="82" text-anchor="middle" font-size="9.5" font-weight="800" fill="${brandColor}" font-family="Arial,sans-serif">${name}</text>
        <text x="100" y="96" text-anchor="middle" font-size="6" font-weight="600" fill="#334155" font-family="Arial,sans-serif">${compLine1}</text>
        ${compLine2 ? `<text x="100" y="106" text-anchor="middle" font-size="6" font-weight="600" fill="#334155" font-family="Arial,sans-serif">${compLine2}</text>` : ''}
        <!-- Screw Cap -->
        <rect x="83" y="148" width="34" height="20" rx="3" fill="url(#tubeCap)"/>
      </g>
    `;
  } else if (kind === 'soap') {
    // Realistic 3D Soap Bar / Carton
    shapeSvg = `
      <defs>
        <linearGradient id="soapFace" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#FFFFFF"/>
          <stop offset="65%" stop-color="#F8FAFC"/>
          <stop offset="100%" stop-color="#E2E8F0"/>
        </linearGradient>
        <filter id="soapShadow" x="-12%" y="-10%" width="130%" height="130%">
          <feDropShadow dx="0" dy="7" stdDeviation="5" flood-color="#0F172A" flood-opacity="0.18"/>
        </filter>
      </defs>
      <g filter="url(#soapShadow)">
        <!-- 3D Beveled Soap Base -->
        <rect x="24" y="48" width="152" height="96" rx="22" fill="#CBD5E1"/>
        <rect x="20" y="42" width="152" height="96" rx="22" fill="url(#soapFace)" stroke="#CBD5E1" stroke-width="1"/>
        <rect x="28" y="50" width="136" height="80" rx="16" fill="#FFFFFF" stroke="${brandColor}" stroke-width="1.2" opacity="0.9"/>
        <text x="96" y="84" text-anchor="middle" font-size="10.5" font-weight="800" fill="${brandColor}" font-family="Arial,sans-serif">${name}</text>
        <text x="96" y="100" text-anchor="middle" font-size="6.4" font-weight="600" fill="#334155" font-family="Arial,sans-serif">${compLine1}</text>
        ${compLine2 ? `<text x="96" y="110" text-anchor="middle" font-size="6.4" font-weight="600" fill="#334155" font-family="Arial,sans-serif">${compLine2}</text>` : ''}
      </g>
    `;
  } else if (kind === 'dropper') {
    // Realistic 3D Eye/Ear/Oral Drops Bottle
    shapeSvg = `
      <defs>
        <linearGradient id="dropBody" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#CBD5E1"/>
          <stop offset="30%" stop-color="#FFFFFF"/>
          <stop offset="75%" stop-color="#F8FAFC"/>
          <stop offset="100%" stop-color="#94A3B8"/>
        </linearGradient>
        <filter id="dropShad" x="-15%" y="-10%" width="130%" height="130%">
          <feDropShadow dx="0" dy="6" stdDeviation="5" flood-color="#0F172A" flood-opacity="0.18"/>
        </filter>
      </defs>
      <g filter="url(#dropShad)">
        <!-- Sterile Dropper Nozzle -->
        <path d="M94 14 L106 14 L111 40 L89 40 Z" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1"/>
        <rect x="82" y="40" width="36" height="14" rx="3" fill="${brandColor}"/>
        <!-- 3D Cylindrical Bottle -->
        <rect x="62" y="54" width="76" height="114" rx="14" fill="url(#dropBody)" stroke="#CBD5E1" stroke-width="1"/>
        <rect x="65" y="72" width="70" height="72" rx="4" fill="#FFFFFF" stroke="${brandColor}" stroke-width="1"/>
        <text x="100" y="100" text-anchor="middle" font-size="9.5" font-weight="800" fill="${brandColor}" font-family="Arial,sans-serif">${name}</text>
        <text x="100" y="114" text-anchor="middle" font-size="6" font-weight="600" fill="#334155" font-family="Arial,sans-serif">${compLine1}</text>
        ${compLine2 ? `<text x="100" y="124" text-anchor="middle" font-size="6" font-weight="600" fill="#334155" font-family="Arial,sans-serif">${compLine2}</text>` : ''}
      </g>
    `;
  } else if (kind === 'spray') {
    // Realistic 3D Mist / Nasal / Pain Spray Bottle
    shapeSvg = `
      <defs>
        <linearGradient id="sprayBody" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#CBD5E1"/>
          <stop offset="28%" stop-color="#FFFFFF"/>
          <stop offset="75%" stop-color="#F1F5F9"/>
          <stop offset="100%" stop-color="#94A3B8"/>
        </linearGradient>
        <filter id="sprayShad" x="-15%" y="-10%" width="130%" height="130%">
          <feDropShadow dx="0" dy="6" stdDeviation="5" flood-color="#0F172A" flood-opacity="0.18"/>
        </filter>
      </defs>
      <g filter="url(#sprayShad)">
        <!-- 3D Spray Actuator Nozzle -->
        <rect x="88" y="14" width="24" height="20" rx="4" fill="#F8FAFC" stroke="#94A3B8" stroke-width="1"/>
        <rect x="112" y="19" width="12" height="6" rx="2" fill="${brandColor}"/>
        <rect x="80" y="34" width="40" height="12" rx="2" fill="#334155"/>
        <!-- 3D Bottle Body -->
        <rect x="58" y="46" width="84" height="122" rx="14" fill="url(#sprayBody)" stroke="#CBD5E1" stroke-width="1"/>
        <rect x="62" y="68" width="76" height="74" rx="4" fill="#FFFFFF" stroke="${brandColor}" stroke-width="1"/>
        <text x="100" y="98" text-anchor="middle" font-size="9.5" font-weight="800" fill="${brandColor}" font-family="Arial,sans-serif">${name}</text>
        <text x="100" y="112" text-anchor="middle" font-size="6.2" font-weight="600" fill="#334155" font-family="Arial,sans-serif">${compLine1}</text>
        ${compLine2 ? `<text x="100" y="122" text-anchor="middle" font-size="6.2" font-weight="600" fill="#334155" font-family="Arial,sans-serif">${compLine2}</text>` : ''}
      </g>
    `;
  } else {
    // Wider 3D Rectangular White Box with Minimal Abstract Corner/Edge Design
    const seed = String(product.id || product.brandName || 'sp')
      .split('')
      .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const variant = seed % 3;
    const abstractArt =
      variant === 0
        ? `<path d="M14 52 L68 52 Q44 78 14 90 Z" fill="${brandColor}" opacity="0.14"/>
           <path d="M158 150 L108 150 Q132 126 158 114 Z" fill="${brandColor}" opacity="0.12"/>`
        : variant === 1
        ? `<circle cx="28" cy="66" r="22" fill="${brandColor}" opacity="0.1"/>
           <circle cx="146" cy="136" r="18" fill="${brandColor}" opacity="0.12"/>
           <rect x="14" y="52" width="144" height="4" fill="${brandColor}" opacity="0.7"/>`
        : `<polygon points="14,52 54,52 14,92" fill="${brandColor}" opacity="0.15"/>
           <polygon points="158,150 118,150 158,110" fill="${brandColor}" opacity="0.15"/>
           <rect x="14" y="146" width="144" height="4" fill="${brandColor}" opacity="0.7"/>`;

    shapeSvg = `
      <defs>
        <filter id="boxShadow" x="-12%" y="-10%" width="130%" height="130%">
          <feDropShadow dx="0" dy="6" stdDeviation="5" flood-color="#0F172A" flood-opacity="0.16"/>
        </filter>
      </defs>
      <g filter="url(#boxShadow)">
        <!-- Top 3D Face -->
        <polygon points="14,52 158,52 182,34 38,34" fill="#F1F5F9" stroke="#CBD5E1" stroke-width="0.9"/>
        <!-- Right 3D Face -->
        <polygon points="158,52 182,34 182,132 158,150" fill="#E2E8F0" stroke="#CBD5E1" stroke-width="0.9"/>
        <!-- Front Wider Rectangular White Face -->
        <rect x="14" y="52" width="144" height="98" rx="3" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="1"/>
        <!-- Minimal Abstract Design -->
        ${abstractArt}
        <!-- Centered Brand Name (small & bold) & Composition -->
        <text x="86" y="94" text-anchor="middle" font-size="10.5" font-weight="800" fill="${brandColor}" font-family="Arial,sans-serif">${name}</text>
        <text x="86" y="110" text-anchor="middle" font-size="6.5" font-weight="600" fill="#334155" font-family="Arial,sans-serif">${compLine1}</text>
        ${compLine2 ? `<text x="86" y="120" text-anchor="middle" font-size="6.5" font-weight="600" fill="#334155" font-family="Arial,sans-serif">${compLine2}</text>` : ''}
      </g>
    `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 185" width="200" height="185">${shapeSvg}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
