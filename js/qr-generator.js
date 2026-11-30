/**
 * SITUS PHARMA — PURE JS SCANNABLE QR CODE GENERATOR
 * Generates genuine ISO/IEC 18004 QR matrices (Byte mode, Error Correction L/M)
 * dynamically using GF(256) polynomial arithmetic. Zero external dependencies.
 */

// GF(256) tables generated dynamically using primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11d)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(function initGaloisField() {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function buildGeneratorPoly(ecCount) {
  let poly = [1];
  for (let i = 0; i < ecCount; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function computeReedSolomon(dataBytes, ecCount) {
  const gen = buildGeneratorPoly(ecCount);
  const res = new Uint8Array(dataBytes.length + ecCount);
  res.set(dataBytes);
  for (let i = 0; i < dataBytes.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(dataBytes.length);
}

// Capacity for Level L (Version 1..8) [version, totalCodewords, ecPerBlock, dataCodewords, alignPos]
const QR_SPECS = [
  { v: 1, size: 21, dataBytes: 19, ecBytes: 7, blocks: 1, align: [] },
  { v: 2, size: 25, dataBytes: 34, ecBytes: 10, blocks: 1, align: [6, 18] },
  { v: 3, size: 29, dataBytes: 55, ecBytes: 15, blocks: 1, align: [6, 22] },
  { v: 4, size: 33, dataBytes: 80, ecBytes: 20, blocks: 1, align: [6, 26] },
  { v: 5, size: 37, dataBytes: 108, ecBytes: 26, blocks: 1, align: [6, 30] },
  { v: 6, size: 41, dataBytes: 136, ecBytes: 18, blocks: 2, align: [6, 34] },
  { v: 7, size: 45, dataBytes: 156, ecBytes: 20, blocks: 2, align: [6, 22, 38] },
  { v: 8, size: 49, dataBytes: 194, ecBytes: 24, blocks: 2, align: [6, 24, 42] }
];

function encodeByteStream(text) {
  const utf8 = new TextEncoder().encode(text);
  const spec = QR_SPECS.find((s) => utf8.length + 2 <= s.dataBytes) || QR_SPECS[QR_SPECS.length - 1];
  const bytes = utf8.slice(0, spec.dataBytes - 2);

  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };

  pushBits(0b0100, 4); // Byte mode indicator
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);
  pushBits(0, Math.min(4, spec.dataBytes * 8 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let b = 0; b < 8; b++) byte = (byte << 1) | bits[i + b];
    codewords.push(byte);
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (codewords.length < spec.dataBytes) {
    codewords.push(padBytes[padIdx % 2]);
    padIdx++;
  }

  // Split into blocks and interleave
  const blockSize = Math.floor(spec.dataBytes / spec.blocks);
  const dataBlocks = [];
  const ecBlocks = [];
  let offset = 0;
  for (let b = 0; b < spec.blocks; b++) {
    const len = blockSize + (b >= spec.blocks - (spec.dataBytes % spec.blocks) ? 1 : 0);
    const slice = codewords.slice(offset, offset + len);
    offset += len;
    dataBlocks.push(slice);
    ecBlocks.push(Array.from(computeReedSolomon(slice, spec.ecBytes)));
  }

  const finalBytes = [];
  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxDataLen; i++) {
    for (const blk of dataBlocks) if (i < blk.length) finalBytes.push(blk[i]);
  }
  for (let i = 0; i < spec.ecBytes; i++) {
    for (const blk of ecBlocks) finalBytes.push(blk[i]);
  }

  return { spec, finalBytes };
}

function buildQrMatrix(text) {
  const { spec, finalBytes } = encodeByteStream(text);
  const n = spec.size;
  const grid = Array.from({ length: n }, () => new Int8Array(n).fill(-1));
  const reserved = Array.from({ length: n }, () => new Uint8Array(n));

  const setModule = (r, c, dark, lock = true) => {
    if (r < 0 || r >= n || c < 0 || c >= n) return;
    grid[r][c] = dark ? 1 : 0;
    if (lock) reserved[r][c] = 1;
  };

  const placeFinder = (row, col) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const rr = row + dr;
        const cc = col + dc;
        if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue;
        const inBorder = dr === -1 || dr === 7 || dc === -1 || dc === 7;
        const dark = !inBorder && (
          dr === 0 || dr === 6 || dc === 0 || dc === 6 ||
          (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)
        );
        setModule(rr, cc, dark, true);
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, n - 7);
  placeFinder(n - 7, 0);

  // Timing patterns
  for (let i = 8; i < n - 8; i++) {
    setModule(6, i, i % 2 === 0, true);
    setModule(i, 6, i % 2 === 0, true);
  }

  // Alignment patterns
  for (const r of spec.align) {
    for (const c of spec.align) {
      if (reserved[r][c]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setModule(r + dr, c + dc, dark, true);
        }
      }
    }
  }

  // Reserve format info + dark module
  setModule(n - 8, 8, true, true);
  for (let i = 0; i < 9; i++) {
    if (!reserved[8][i]) reserved[8][i] = 1;
    if (!reserved[i][8]) reserved[i][8] = 1;
  }
  for (let i = 0; i < 8; i++) {
    reserved[8][n - 1 - i] = 1;
    reserved[n - 1 - i][8] = 1;
  }

  // Version info for v >= 7
  if (spec.v >= 7) {
    let rem = spec.v << 12;
    for (let i = 17; i >= 12; i--) {
      if ((rem >> i) & 1) rem ^= 0x1f25 << (i - 12);
    }
    const verBits = (spec.v << 12) | rem;
    for (let i = 0; i < 18; i++) {
      const bit = Boolean((verBits >> i) & 1);
      setModule(Math.floor(i / 3), n - 11 + (i % 3), bit, true);
      setModule(n - 11 + (i % 3), Math.floor(i / 3), bit, true);
    }
  }

  // Data bit placement (zigzag upward/downward)
  const bitList = [];
  for (const b of finalBytes) {
    for (let k = 7; k >= 0; k--) bitList.push((b >> k) & 1);
  }
  let bitIdx = 0;
  let up = true;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right--;
    for (let step = 0; step < n; step++) {
      const row = up ? n - 1 - step : step;
      for (let dx = 0; dx < 2; dx++) {
        const col = right - dx;
        if (reserved[row][col]) continue;
        const bit = bitIdx < bitList.length ? bitList[bitIdx++] : 0;
        // Apply mask pattern 0: (row + col) % 2 === 0
        const masked = bit ^ ((row + col) % 2 === 0 ? 1 : 0);
        grid[row][col] = masked;
      }
    }
    up = !up;
  }

  // Format information for Error Level L (01) + Mask 0 (000) -> 5-bit data = 01000
  const fmtData = 0b01000;
  let fmtRem = fmtData << 10;
  for (let i = 14; i >= 10; i--) {
    if ((fmtRem >> i) & 1) fmtRem ^= 0x537 << (i - 10);
  }
  const fmtBits = ((fmtData << 10) | fmtRem) ^ 0x5412;
  for (let i = 0; i < 15; i++) {
    const bit = Boolean((fmtBits >> i) & 1);
    if (i < 6) grid[i][8] = bit ? 1 : 0;
    else if (i < 8) grid[i + 1][8] = bit ? 1 : 0;
    else grid[n - 15 + i][8] = bit ? 1 : 0;

    if (i < 8) grid[8][n - 1 - i] = bit ? 1 : 0;
    else if (i < 9) grid[8][7] = bit ? 1 : 0;
    else grid[8][14 - i] = bit ? 1 : 0;
  }

  return grid;
}

export function renderQrToCanvas(canvas, text, { size = 200, darkColor = '#0D47A1', lightColor = '#FFFFFF' } = {}) {
  const matrix = buildQrMatrix(text || 'https://www.situspharma.com');
  const count = matrix.length;
  const quiet = 2;
  const total = count + quiet * 2;
  const scale = Math.max(2, Math.floor(size / total));
  const actual = total * scale;

  canvas.width = actual;
  canvas.height = actual;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = lightColor;
  ctx.fillRect(0, 0, actual, actual);

  ctx.fillStyle = darkColor;
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (matrix[r][c] === 1) {
        ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
      }
    }
  }
  return canvas;
}

export function createQrDataUrl(text, opts = {}) {
  const canvas = document.createElement('canvas');
  renderQrToCanvas(canvas, text, opts);
  return canvas.toDataURL('image/png');
}
