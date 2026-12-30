/**
 * SITUS PHARMA — PURE JS A4 PDF 1.4 GENERATOR & HIGH-DPI RENDERERS
 * Renders print-ready A4 sheets to high-resolution Canvases and packages
 * them into genuine downloadable PDF (.pdf) Blobs with zero external dependencies.
 */

import { getProductPackagingSrc } from './packaging-art.js';
import { createQrDataUrl } from './qr-generator.js';

const A4_W = 1240; // 150 DPI Portrait A4 width
const A4_H = 1754; // 150 DPI Portrait A4 height
const PDF_PT_W = 595.28;
const PDF_PT_H = 841.89;

function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 4) {
  const words = String(text || '').split(/\s+/);
  let line = '';
  let linesDrawn = 0;
  let curY = y;

  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      linesDrawn++;
      if (linesDrawn >= maxLines) {
        ctx.fillText(line + '...', x, curY);
        return curY + lineHeight;
      }
      ctx.fillText(line, x, curY);
      line = words[i];
      curY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, curY);
    curY += lineHeight;
  }
  return curY;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function dataUrlToUint8(dataUrl) {
  const base64 = dataUrl.split(',')[1];
  const bin = atob(base64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * Packages an array of HTMLCanvasElement pages into a valid PDF 1.4 Blob.
 */
export function canvasesToPdfBlob(canvases, { landscape = false } = {}) {
  const ptW = landscape ? PDF_PT_H : PDF_PT_W;
  const ptH = landscape ? PDF_PT_W : PDF_PT_H;
  const encoder = new TextEncoder();
  const chunks = [];
  let offset = 0;
  const xrefOffsets = [0];

  const pushBytes = (bytes) => {
    chunks.push(bytes);
    offset += bytes.length;
  };
  const pushStr = (str) => pushBytes(encoder.encode(str));

  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  const pageObjNums = [];
  let nextObj = 3; // 1 = Catalog, 2 = Pages

  const pageAssets = canvases.map((canvas) => {
    const jpegBytes = dataUrlToUint8(canvas.toDataURL('image/jpeg', 0.92));
    const pageObj = nextObj++;
    const imgObj = nextObj++;
    const contentObj = nextObj++;
    pageObjNums.push(pageObj);
    return { canvas, jpegBytes, pageObj, imgObj, contentObj };
  });

  // Obj 1: Catalog
  xrefOffsets[1] = offset;
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Obj 2: Pages
  xrefOffsets[2] = offset;
  pushStr(`2 0 obj\n<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageObjNums.length} >>\nendobj\n`);

  for (const p of pageAssets) {
    // Page object
    xrefOffsets[p.pageObj] = offset;
    pushStr(
      `${p.pageObj} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW.toFixed(2)} ${ptH.toFixed(2)}] ` +
      `/Resources << /XObject << /Im0 ${p.imgObj} 0 R >> >> /Contents ${p.contentObj} 0 R >>\nendobj\n`
    );

    // Image XObject
    xrefOffsets[p.imgObj] = offset;
    pushStr(
      `${p.imgObj} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${p.canvas.width} /Height ${p.canvas.height} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpegBytes.length} >>\nstream\n`
    );
    pushBytes(p.jpegBytes);
    pushStr('\nendstream\nendobj\n');

    // Content stream
    const stream = `q ${ptW.toFixed(2)} 0 0 ${ptH.toFixed(2)} 0 0 cm /Im0 Do Q\n`;
    xrefOffsets[p.contentObj] = offset;
    pushStr(`${p.contentObj} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}endstream\nendobj\n`);
  }

  const xrefStart = offset;
  const totalObjs = nextObj;
  pushStr(`xref\n0 ${totalObjs}\n0000000000 65535 f \n`);
  for (let i = 1; i < totalObjs; i++) {
    const offStr = String(xrefOffsets[i] || 0).padStart(10, '0');
    pushStr(`${offStr} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`);

  return new Blob(chunks, { type: 'application/pdf' });
}

export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ================================================================
   1. A4 REMINDER CARDS SHEET RENDERER (Text & Image Modes)
================================================================ */
const REMINDER_ACCENTS = ['#0D47A1', '#D97706', '#16A34A', '#DC2626', '#7C3AED', '#0D9488', '#DB2777', '#EA580C'];

export async function renderReminderCardsCanvases({ selectedProducts, mode, config }) {
  const canvas = document.createElement('canvas');
  canvas.width = A4_W;
  canvas.height = A4_H;
  const ctx = canvas.getContext('2d');
  const brand = config.brand.appName;
  const primary = config.theme.primaryColor || '#0D47A1';

  // White A4 background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, A4_W, A4_H);

  // Situs Pharma Corporate Header Banner
  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, A4_W, 148);
  ctx.fillStyle = '#4CAF50';
  ctx.fillRect(0, 148, A4_W, 8);

  const logoImg = config.brand.logoUrl ? await loadImage(config.brand.logoUrl) : null;
  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(110, 74, 46, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(logoImg, 64, 28, 92, 92);
    ctx.restore();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 42px Inter, Arial, sans-serif';
    ctx.fillText(brand.toUpperCase(), 180, 72);
    ctx.font = '500 20px Inter, Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillText(config.brand.tagline, 180, 108);
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 42px Inter, Arial, sans-serif';
    ctx.fillText(brand.toUpperCase(), 60, 72);
    ctx.font = '500 20px Inter, Arial, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillText(config.brand.tagline, 60, 108);
  }

  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 22px Inter, Arial, sans-serif';
  ctx.fillText('CLINICAL REMINDER CARD SHEET', A4_W - 60, 68);
  ctx.font = '500 18px Inter, Arial, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(`${mode === 'image' ? 'Image Packaging Mode' : 'Typographic Text Mode'}  •  ${selectedProducts.length} Cards`, A4_W - 60, 104);
  ctx.textAlign = 'left';

  const cols = selectedProducts.length <= 2 ? 1 : 2;
  const rows = Math.ceil(selectedProducts.length / cols);
  const padX = 56;
  const startY = 196;
  const availH = A4_H - startY - 110;
  const gap = 28;
  const cardW = (A4_W - padX * 2 - gap * (cols - 1)) / cols;
  const cardH = Math.min(340, Math.floor((availH - gap * Math.max(0, rows - 1)) / Math.max(1, rows)));

  const loadedImgs = mode === 'image'
    ? await Promise.all(selectedProducts.map((p) => loadImage(getProductPackagingSrc(p, brand))))
    : [];

  selectedProducts.forEach((p, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x = padX + col * (cardW + gap);
    const y = startY + row * (cardH + gap);
    const accent = REMINDER_ACCENTS[idx % REMINDER_ACCENTS.length];

    // Card Shell
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, x, y, cardW, cardH, 18);
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Watermark
    ctx.save();
    ctx.fillStyle = 'rgba(13, 71, 161, 0.05)';
    ctx.font = '800 32px Inter, Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(brand, x + cardW - 22, y + cardH - 22);
    ctx.restore();
    ctx.textAlign = 'left';

    if (mode === 'image') {
      // Top Accent Strip
      ctx.fillStyle = accent;
      roundRect(ctx, x, y, cardW, 44, 14);
      ctx.fill();
      ctx.fillRect(x, y + 24, cardW, 20);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 17px Inter, Arial, sans-serif';
      ctx.fillText(`${brand.toUpperCase()}  •  ${p.form}`, x + 20, y + 29);

      const img = loadedImgs[idx];
      const imgSize = Math.min(165, cardH - 90);
      if (img) {
        ctx.drawImage(img, x + 20, y + 60, imgSize, imgSize);
      }

      const textX = x + imgSize + 36;
      const textW = cardW - imgSize - 56;
      ctx.fillStyle = accent;
      ctx.font = '800 26px Inter, Arial, sans-serif';
      wrapText(ctx, p.brandName, textX, y + 92, textW, 30, 2);

      ctx.fillStyle = '#334155';
      ctx.font = '500 18px Inter, Arial, sans-serif';
      wrapText(ctx, p.composition, textX, y + 148, textW, 24, 3);

      ctx.fillStyle = '#64748B';
      ctx.font = '700 16px Inter, Arial, sans-serif';
      ctx.fillText(`Pack: ${p.packing}   |   MRP: ${config.brand.currency}${p.mrp}`, textX, y + cardH - 30);
    } else {
      // Text Reminder Card Mode
      ctx.fillStyle = accent;
      ctx.fillRect(x, y + 16, 12, cardH - 32);

      ctx.fillStyle = '#64748B';
      ctx.font = '700 15px Inter, Arial, sans-serif';
      ctx.fillText(`${brand.toUpperCase()}  •  ${(p.specialities || ['General'])[0].toUpperCase()}`, x + 32, y + 40);

      ctx.fillStyle = accent;
      ctx.font = '800 32px Inter, Arial, sans-serif';
      wrapText(ctx, p.brandName, x + 32, y + 86, cardW - 58, 36, 2);

      ctx.fillStyle = '#0F172A';
      ctx.font = '600 20px Inter, Arial, sans-serif';
      wrapText(ctx, p.composition, x + 32, y + 148, cardW - 58, 28, 3);

      ctx.fillStyle = '#475569';
      ctx.font = '500 16px Inter, Arial, sans-serif';
      wrapText(ctx, `Indications: ${p.indications || 'Clinical therapeutic support'}`, x + 32, y + cardH - 72, cardW - 58, 22, 2);

      ctx.fillStyle = accent;
      ctx.font = '700 16px Inter, Arial, sans-serif';
      ctx.fillText(`${p.form}  •  ${p.packing}  •  MRP ${config.brand.currency}${p.mrp}`, x + 32, y + cardH - 24);
    }
  });

  // Footer
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(0, A4_H - 74, A4_W, 74);
  ctx.fillStyle = '#475569';
  ctx.font = '600 17px Inter, Arial, sans-serif';
  ctx.fillText(`${brand}  |  ${config.company.contact.phone}  |  ${config.company.contact.email}`, 60, A4_H - 30);

  return [canvas];
}

/* ================================================================
   2. CERTIFICATE GENERATOR A4 LANDSCAPE RENDERER
================================================================ */
export async function renderCertificateCanvas({ doctorName, qualification, certType, issueDate, certId, config }) {
  const W = A4_H; // Landscape A4
  const H = A4_W;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const brand = config.brand.appName;
  const primary = config.theme.primaryColor || '#0D47A1';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // Outer Corporate Double Frame
  ctx.strokeStyle = primary;
  ctx.lineWidth = 18;
  ctx.strokeRect(36, 36, W - 72, H - 72);
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 4;
  ctx.strokeRect(60, 60, W - 120, H - 120);

  // Corner ribbons
  ctx.fillStyle = primary;
  ctx.fillRect(36, 36, 260, 26);
  ctx.fillRect(W - 296, H - 62, 260, 26);

  // Watermark
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(-0.26);
  ctx.fillStyle = 'rgba(13, 71, 161, 0.045)';
  ctx.font = '900 120px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(brand.toUpperCase(), 0, 40);
  ctx.restore();

  // Header
  const certLogoImg = config.brand.logoUrl ? await loadImage(config.brand.logoUrl) : null;
  if (certLogoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(W / 2, 110, 46, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(certLogoImg, W / 2 - 46, 64, 92, 92);
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.fillStyle = primary;
    ctx.font = '800 40px Inter, Arial, sans-serif';
    ctx.fillText(brand.toUpperCase(), W / 2, 192);
    ctx.fillStyle = '#64748B';
    ctx.font = '600 18px Inter, Arial, sans-serif';
    ctx.fillText(config.brand.tagline, W / 2, 222);
  } else {
    ctx.textAlign = 'center';
    ctx.fillStyle = primary;
    ctx.font = '800 44px Inter, Arial, sans-serif';
    ctx.fillText(brand.toUpperCase(), W / 2, 160);
    ctx.fillStyle = '#64748B';
    ctx.font = '600 20px Inter, Arial, sans-serif';
    ctx.fillText(config.brand.tagline, W / 2, 198);
  }

  // Title
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 58px Georgia, serif';
  ctx.fillText(certType || 'CERTIFICATE OF APPRECIATION', W / 2, 310);

  ctx.fillStyle = '#D97706';
  ctx.fillRect(W / 2 - 180, 336, 360, 4);

  ctx.fillStyle = '#475569';
  ctx.font = '500 26px Inter, Arial, sans-serif';
  ctx.fillText('This prestigious recognition is proudly conferred upon', W / 2, 415);

  // Doctor Name & Qualification
  ctx.fillStyle = primary;
  ctx.font = '800 64px Georgia, serif';
  ctx.fillText(doctorName || 'Dr. Practitioner Name', W / 2, 510);

  ctx.fillStyle = '#334155';
  ctx.font = '700 28px Inter, Arial, sans-serif';
  ctx.fillText(qualification || 'MBBS, MD', W / 2, 560);

  ctx.fillStyle = '#475569';
  ctx.font = '500 24px Inter, Arial, sans-serif';
  wrapText(
    ctx,
    `In grateful recognition of exemplary clinical excellence, ethical medical practice, and continued scientific partnership with ${config.brand.certificateIssuer || brand}.`,
    W / 2,
    645,
    1200,
    36,
    3
  );

  // Bottom Row: Date/ID, Gold Seal, Signatory, Verification QR
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 20px Inter, Arial, sans-serif';
  ctx.fillText(`Issued By: ${config.brand.certificateIssuer || brand} (Auto Verified)`, 120, H - 210);
  ctx.fillStyle = '#64748B';
  ctx.font = '500 18px Inter, Arial, sans-serif';
  ctx.fillText(`Certificate ID: ${certId}`, 120, H - 172);
  ctx.fillText(`Issue Date: ${issueDate}`, 120, H - 140);

  // Corporate Seal
  ctx.save();
  ctx.beginPath();
  ctx.arc(W / 2 - 40, H - 200, 74, 0, Math.PI * 2);
  ctx.fillStyle = '#FEF3C7';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#D97706';
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#92400E';
  ctx.font = '800 18px Inter, Arial, sans-serif';
  ctx.fillText('OFFICIAL SEAL', W / 2 - 40, H - 205);
  ctx.font = '700 14px Inter, Arial, sans-serif';
  ctx.fillText(brand.toUpperCase(), W / 2 - 40, H - 180);
  ctx.restore();

  // Signatory
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0F172A';
  ctx.font = 'italic 700 32px Georgia, serif';
  ctx.fillText(config.brand.certificateSignatory, W - 430, H - 206);
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W - 600, H - 188);
  ctx.lineTo(W - 260, H - 188);
  ctx.stroke();
  ctx.fillStyle = '#334155';
  ctx.font = '700 18px Inter, Arial, sans-serif';
  ctx.fillText(config.brand.certificateSignatoryTitle, W - 430, H - 156);

  // Verification QR
  const qrData = createQrDataUrl(`CERT:${certId}|ISSUER:${brand}|DOCTOR:${doctorName}|DATE:${issueDate}`, {
    size: 130,
    darkColor: primary
  });
  const qrImg = await loadImage(qrData);
  if (qrImg) {
    ctx.drawImage(qrImg, W - 210, H - 260, 120, 120);
  }

  return canvas;
}

/* ================================================================
   3. PRICE LIST MASTER PDF (Multi-page A4)
================================================================ */
export async function renderPriceListCanvases({ products, title, config, mode = 'ptr' }) {
  const perPage = 18;
  const pages = [];
  const totalPages = Math.max(1, Math.ceil(products.length / perPage));
  const brand = config.brand.appName;
  const primary = config.theme.primaryColor || '#0D47A1';
  const cur = config.brand.currency || '₹';

  const modeLabels = {
    ptr: { col5: 'GST', col6: 'PTR', defaultTitle: 'Master PTR Price List' },
    net_rate: { col5: 'GST', col6: 'NET RATE', defaultTitle: 'Net Rate Price List' },
    scheme: { col5: 'PTR', col6: 'SCHEME', defaultTitle: 'Product Scheme List' }
  };
  const labels = modeLabels[mode] || modeLabels.ptr;

  for (let p = 0; p < totalPages; p++) {
    const slice = products.slice(p * perPage, (p + 1) * perPage);
    const canvas = document.createElement('canvas');
    canvas.width = A4_W;
    canvas.height = A4_H;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, A4_W, A4_H);

    // Header
    ctx.fillStyle = primary;
    ctx.fillRect(0, 0, A4_W, 132);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 36px Inter, Arial, sans-serif';
    ctx.fillText(brand.toUpperCase(), 50, 62);
    ctx.font = '600 20px Inter, Arial, sans-serif';
    ctx.fillText(title || labels.defaultTitle, 50, 100);
    ctx.textAlign = 'right';
    ctx.font = '600 18px Inter, Arial, sans-serif';
    ctx.fillText(`Page ${p + 1} of ${totalPages}`, A4_W - 50, 82);
    ctx.textAlign = 'left';

    // Table Header
    const startY = 170;
    const rowH = 76;
    ctx.fillStyle = '#E3F2FD';
    ctx.fillRect(46, startY, A4_W - 92, 52);
    ctx.fillStyle = primary;
    ctx.font = '800 16px Inter, Arial, sans-serif';
    ctx.fillText('SL', 58, startY + 32);
    ctx.fillText('BRAND NAME', 110, startY + 32);
    ctx.fillText('COMPOSITION', 340, startY + 32);
    ctx.fillText('PACKING / FORM', 735, startY + 32);
    ctx.textAlign = 'right';
    ctx.fillText(labels.col5, 995, startY + 32);
    ctx.fillText(labels.col6, 1095, startY + 32);
    ctx.fillText('MRP', 1182, startY + 32);
    ctx.textAlign = 'left';

    slice.forEach((item, i) => {
      const y = startY + 52 + i * rowH;
      const slNo = p * perPage + i + 1;
      if (i % 2 === 1) {
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(46, y, A4_W - 92, rowH);
      }
      ctx.strokeStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(46, y + rowH);
      ctx.lineTo(A4_W - 46, y + rowH);
      ctx.stroke();

      ctx.fillStyle = '#64748B';
      ctx.font = '700 15px Inter, Arial, sans-serif';
      ctx.fillText(String(slNo), 58, y + 42);

      ctx.fillStyle = '#0F172A';
      ctx.font = '700 16px Inter, Arial, sans-serif';
      ctx.fillText((item.brandName || '').slice(0, 20), 110, y + 34);
      ctx.fillStyle = '#64748B';
      ctx.font = '500 13px Inter, Arial, sans-serif';
      ctx.fillText((item.division || brand).slice(0, 22), 110, y + 56);

      ctx.fillStyle = '#334155';
      ctx.font = '500 15px Inter, Arial, sans-serif';
      wrapText(ctx, item.composition, 340, y + 30, 380, 20, 2);

      ctx.fillStyle = '#334155';
      ctx.font = '600 15px Inter, Arial, sans-serif';
      ctx.fillText((item.packing || '').slice(0, 18), 735, y + 32);
      ctx.fillStyle = '#64748B';
      ctx.font = '500 14px Inter, Arial, sans-serif';
      ctx.fillText((item.form || '').slice(0, 20), 735, y + 54);

      const ptrVal = Number(item.ptr ?? Math.round((item.mrp || 0) * 0.7));
      const netVal = Number(item.netRate ?? 0);

      ctx.textAlign = 'right';
      if (mode === 'scheme') {
        ctx.fillStyle = primary;
        ctx.font = '700 16px Inter, Arial, sans-serif';
        ctx.fillText(`${cur}${ptrVal}`, 995, y + 42);

        ctx.fillStyle = '#15803D';
        ctx.font = '800 16px Inter, Arial, sans-serif';
        ctx.fillText(String(item.scheme || '10+10'), 1095, y + 42);
      } else if (mode === 'net_rate') {
        ctx.fillStyle = primary;
        ctx.font = '700 16px Inter, Arial, sans-serif';
        ctx.fillText(`${item.gst ?? 5}%`, 995, y + 42);

        ctx.fillStyle = '#15803D';
        ctx.font = '800 16px Inter, Arial, sans-serif';
        ctx.fillText(`${cur}${netVal}`, 1095, y + 42);
      } else {
        ctx.fillStyle = primary;
        ctx.font = '700 16px Inter, Arial, sans-serif';
        ctx.fillText(`${item.gst ?? 5}%`, 995, y + 42);

        ctx.fillStyle = '#15803D';
        ctx.font = '700 16px Inter, Arial, sans-serif';
        ctx.fillText(`${cur}${ptrVal}`, 1095, y + 42);
      }

      ctx.fillStyle = '#0F172A';
      ctx.font = '700 16px Inter, Arial, sans-serif';
      ctx.fillText(`${cur}${item.mrp}`, 1182, y + 42);
      ctx.textAlign = 'left';
    });

    ctx.fillStyle = '#64748B';
    ctx.font = '500 15px Inter, Arial, sans-serif';
    ctx.fillText(`${brand}  •  ${config.company.contact.email}  •  ${config.company.contact.phone}`, 50, A4_H - 36);
    pages.push(canvas);
  }
  return pages;
}

/* ================================================================
   4. SPECIAL OFFER PROMOTIONAL FLYER PDF
================================================================ */
export async function renderOfferFlyerCanvas({ offer, config }) {
  const canvas = document.createElement('canvas');
  canvas.width = A4_W;
  canvas.height = A4_H;
  const ctx = canvas.getContext('2d');
  const brand = config.brand.appName;
  const primary = config.theme.primaryColor || '#0D47A1';

  ctx.fillStyle = '#FFF7ED';
  ctx.fillRect(0, 0, A4_W, A4_H);

  ctx.fillStyle = '#E53935';
  ctx.fillRect(0, 0, A4_W, 250);
  ctx.fillStyle = primary;
  ctx.fillRect(0, 250, A4_W, 18);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 32px Inter, Arial, sans-serif';
  ctx.fillText(`${brand.toUpperCase()} — SPECIAL B2B OFFER`, 70, 84);
  ctx.font = '800 54px Inter, Arial, sans-serif';
  ctx.fillText(offer.badge || 'SPECIAL SCHEME', 70, 168);
  ctx.font = '600 22px Inter, Arial, sans-serif';
  ctx.fillText(`Valid Through: ${offer.validTill}`, 70, 214);

  ctx.fillStyle = '#FFFFFF';
  roundRect(ctx, 64, 320, A4_W - 128, 920, 26);
  ctx.fill();
  ctx.strokeStyle = '#FED7AA';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#0F172A';
  ctx.font = '800 42px Inter, Arial, sans-serif';
  wrapText(ctx, offer.title, 110, 420, A4_W - 220, 52, 3);

  ctx.fillStyle = '#334155';
  ctx.font = '500 28px Inter, Arial, sans-serif';
  wrapText(ctx, offer.description, 110, 610, A4_W - 220, 40, 5);

  ctx.fillStyle = primary;
  ctx.font = '800 26px Inter, Arial, sans-serif';
  ctx.fillText('Featured Qualifying Products:', 110, 880);

  (offer.highlightProducts || []).forEach((prod, i) => {
    ctx.fillStyle = '#EFF6FF';
    roundRect(ctx, 110, 920 + i * 74, A4_W - 220, 58, 12);
    ctx.fill();
    ctx.fillStyle = primary;
    ctx.font = '700 24px Inter, Arial, sans-serif';
    ctx.fillText(`✓  ${prod}`, 136, 958 + i * 74);
  });

  ctx.fillStyle = primary;
  ctx.fillRect(0, A4_H - 130, A4_W, 130);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 24px Inter, Arial, sans-serif';
  ctx.fillText(`Order Now via ${brand} App  |  ${config.company.contact.phone}`, 70, A4_H - 60);

  return canvas;
}

/* ================================================================
   5. ORDER PROFORMA INVOICE PDF
================================================================ */
export async function renderOrderInvoiceCanvas({ order, user, config }) {
  const canvas = document.createElement('canvas');
  canvas.width = A4_W;
  canvas.height = A4_H;
  const ctx = canvas.getContext('2d');
  const brand = config.brand.appName;
  const primary = config.theme.primaryColor || '#0D47A1';
  const cur = config.brand.currency || '₹';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, A4_W, A4_H);

  ctx.fillStyle = primary;
  ctx.fillRect(0, 0, A4_W, 150);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 38px Inter, Arial, sans-serif';
  ctx.fillText(brand.toUpperCase(), 60, 68);
  ctx.font = '500 20px Inter, Arial, sans-serif';
  ctx.fillText('B2B Order Confirmation & Proforma Summary', 60, 108);

  ctx.textAlign = 'right';
  ctx.font = '800 26px Inter, Arial, sans-serif';
  ctx.fillText(`Order #${order.id}`, A4_W - 60, 68);
  ctx.font = '600 18px Inter, Arial, sans-serif';
  ctx.fillText(`Status: ${order.status.toUpperCase()}`, A4_W - 60, 106);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 20px Inter, Arial, sans-serif';
  ctx.fillText(`Ordered By: ${user.name} (${user.designation})`, 60, 210);
  ctx.fillStyle = '#475569';
  ctx.font = '500 18px Inter, Arial, sans-serif';
  ctx.fillText(`Date: ${new Date(order.createdAt).toLocaleString()}   |   Phone: ${user.phone}`, 60, 245);
  if (order.note) {
    ctx.fillText(`Note: ${order.note}`, 60, 280);
  }

  let y = 340;
  ctx.fillStyle = '#E3F2FD';
  ctx.fillRect(54, y, A4_W - 108, 52);
  ctx.fillStyle = primary;
  ctx.font = '800 17px Inter, Arial, sans-serif';
  ctx.fillText('PRODUCT', 74, y + 32);
  ctx.fillText('UNIT', 540, y + 32);
  ctx.fillText('QTY', 690, y + 32);
  ctx.fillText('RATE', 810, y + 32);
  ctx.fillText('GST', 940, y + 32);
  ctx.fillText('TOTAL', 1050, y + 32);
  y += 52;

  let subTotal = 0;
  let gstTotal = 0;
  order.items.forEach((item, idx) => {
    const lineBase = item.qty * item.unitPrice;
    const lineGst = lineBase * ((item.gst || 12) / 100);
    subTotal += lineBase;
    gstTotal += lineGst;

    if (idx % 2 === 1) {
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(54, y, A4_W - 108, 64);
    }
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 18px Inter, Arial, sans-serif';
    ctx.fillText(item.brandName, 74, y + 38);
    ctx.fillStyle = '#475569';
    ctx.font = '500 17px Inter, Arial, sans-serif';
    ctx.fillText(item.unitType, 540, y + 38);
    ctx.fillText(String(item.qty), 690, y + 38);
    ctx.fillText(`${cur}${item.unitPrice.toFixed(2)}`, 810, y + 38);
    ctx.fillText(`${item.gst}%`, 940, y + 38);
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 18px Inter, Arial, sans-serif';
    ctx.fillText(`${cur}${lineBase.toFixed(2)}`, 1050, y + 38);
    y += 64;
  });

  y += 40;
  ctx.fillStyle = '#F1F5F9';
  roundRect(ctx, A4_W - 500, y, 446, 175, 16);
  ctx.fill();
  ctx.fillStyle = '#334155';
  ctx.font = '600 20px Inter, Arial, sans-serif';
  ctx.fillText(`Subtotal: ${cur}${subTotal.toFixed(2)}`, A4_W - 465, y + 48);
  ctx.fillText(`Estimated GST: ${cur}${gstTotal.toFixed(2)}`, A4_W - 465, y + 88);
  ctx.fillStyle = primary;
  ctx.font = '800 28px Inter, Arial, sans-serif';
  ctx.fillText(`Grand Total: ${cur}${(subTotal + gstTotal).toFixed(2)}`, A4_W - 465, y + 140);

  return canvas;
}
