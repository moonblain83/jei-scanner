// jei-mote — API 키 없이 100% 브라우저 Canvas로 동작하는 손그림 필터 3종
//   ① 색연필 일러스트  ② 따뜻한 수채화  ③ 귀여운 굵은 펜선

import { seededRandom } from './util.js';

export const FILTERS = [
  { id: 'pencil', emoji: '✏️', short: '색연필', name: '색연필 일러스트', desc: '부드러운 색감 · 연필 질감' },
  { id: 'watercolor', emoji: '💧', short: '수채화', name: '따뜻한 수채화', desc: '번지는 색면 · 종이 질감' },
  { id: 'pen', emoji: '🖍️', short: '굵은 펜선', name: '귀여운 굵은 펜선', desc: '또렷한 외곽선 · 팝 컬러' },
];

export const FILTER_NAME = { pencil: '색연필', watercolor: '수채화', pen: '굵은 펜선', ai: 'AI 손그림' };

export const FILTER_SIZE = 640;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function getData(canvas) {
  return canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height).data;
}

// 단일 채널 박스 블러 (분리 구현, 경계는 clamp)
function boxBlur(src, w, h, r, passes = 1) {
  if (r <= 0) return Float32Array.from(src);
  let a = Float32Array.from(src);
  let b = new Float32Array(w * h);
  const win = 2 * r + 1;
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let sum = 0;
      for (let x = -r; x <= r; x++) sum += a[row + clamp(x, 0, w - 1)];
      for (let x = 0; x < w; x++) {
        b[row + x] = sum / win;
        sum += a[row + clamp(x + r + 1, 0, w - 1)] - a[row + clamp(x - r, 0, w - 1)];
      }
    }
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let y = -r; y <= r; y++) sum += b[clamp(y, 0, h - 1) * w + x];
      for (let y = 0; y < h; y++) {
        a[y * w + x] = sum / win;
        sum += b[clamp(y + r + 1, 0, h - 1) * w + x] - b[clamp(y - r, 0, h - 1) * w + x];
      }
    }
  }
  return a;
}

// 캔버스 다운스케일→업스케일 블러 (부드러운 색면)
function blurCanvas(src, factor) {
  const w = src.width;
  const h = src.height;
  const sw = Math.max(1, Math.round(w / factor));
  const sh = Math.max(1, Math.round(h / factor));
  const small = document.createElement('canvas');
  small.width = sw;
  small.height = sh;
  const s1 = small.getContext('2d');
  s1.imageSmoothingEnabled = true;
  s1.imageSmoothingQuality = 'high';
  s1.drawImage(src, 0, 0, w, h, 0, 0, sw, sh);
  let cur = small;
  while (cur.width * 2 < w || cur.height * 2 < h) {
    const nw = Math.min(w, cur.width * 2);
    const nh = Math.min(h, cur.height * 2);
    const nxt = document.createElement('canvas');
    nxt.width = nw;
    nxt.height = nh;
    const c = nxt.getContext('2d');
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';
    c.drawImage(cur, 0, 0, nw, nh);
    cur = nxt;
  }
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d');
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(cur, 0, 0, w, h);
  return out;
}

// Sobel 경사 크기 (0..~1.41)
function sobel(gray, w, h) {
  const out = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    const row = y * w;
    for (let x = 1; x < w - 1; x++) {
      const i = row + x;
      const tl = gray[i - w - 1], tc = gray[i - w], tr = gray[i - w + 1];
      const ml = gray[i - 1], mr = gray[i + 1];
      const bl = gray[i + w - 1], bc = gray[i + w], br = gray[i + w + 1];
      const gx = tr + 2 * mr + br - tl - 2 * ml - bl;
      const gy = bl + 2 * bc + br - tl - 2 * tc - tr;
      out[i] = Math.sqrt(gx * gx + gy * gy) / 1020;
    }
  }
  return out;
}

function grayFromRGBA(d, n) {
  const g = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const j = i * 4;
    g[i] = 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2];
  }
  return g;
}

// ---------------------------------------------------------------- ① 색연필 일러스트
function pencilFilter(src, size) {
  const orig = getData(src);
  const softC = blurCanvas(src, 5);
  const soft = getData(softC);
  const n = size * size;
  const out = new ImageData(size, size);
  const o = out.data;
  const rnd = seededRandom(20261219);
  const grain = new Float32Array(n);
  for (let i = 0; i < n; i++) grain[i] = rnd();

  // 1) 부드럽게 뭉갠 색면 + 은은한 포스터라이즈 + 원본 디테일
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const p = y * size + x;
      const i = p * 4;
      let r = soft[i], g = soft[i + 1], b = soft[i + 2];
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      r = l + (r - l) * 1.28;
      g = l + (g - l) * 1.24;
      b = l + (b - l) * 1.18;
      // 밝은 영역은 크림 종이 쪽으로
      const lift = smoothstep(170, 250, l) * 0.32;
      r += (252 - r) * lift;
      g += (245 - g) * lift;
      b += (230 - b) * lift;
      // 아주 부드러운 포스터라이즈 (하늘 그라데이션에 밴딩이 생기지 않게 적게 섞음)
      const step = 30;
      const qr = Math.round(clamp(r, 0, 255) / step) * step;
      const qg = Math.round(clamp(g, 0, 255) / step) * step;
      const qb = Math.round(clamp(b, 0, 255) / step) * step;
      r = qr * 0.2 + r * 0.8;
      g = qg * 0.2 + g * 0.8;
      b = qb * 0.2 + b * 0.8;
      // 원본 디테일 살짝 되살리기
      r = r * 0.8 + orig[i] * 0.2;
      g = g * 0.8 + orig[i + 1] * 0.2;
      b = b * 0.8 + orig[i + 2] * 0.2;

      // 2) 연필 결: 미세 그레인 + 대각 해치(빗금) + 종이 결 하이라이트
      const gr = grain[p];
      const hatch = 0.5 + 0.5 * Math.sin((x * 0.62 + y * 0.86) * 0.9 + gr * 1.1);
      const k = 0.85 + 0.13 * gr + 0.075 * hatch;
      r *= k;
      g *= k;
      b *= k;
      if (gr > 0.9) {
        const m = ((gr - 0.9) / 0.1) * 0.32;
        r = r * (1 - m) + 246 * m;
        g = g * (1 - m) + 240 * m;
        b = b * (1 - m) + 226 * m;
      }
      o[i] = clamp(r, 0, 255);
      o[i + 1] = clamp(g, 0, 255);
      o[i + 2] = clamp(b, 0, 255);
      o[i + 3] = 255;
    }
  }

  // 3) 은은한 윤곽선 (원본 가장자리 → 따뜻한 흑연색)
  const gray = grayFromRGBA(orig, n);
  const gs = boxBlur(gray, size, size, 1, 1);
  const edge = sobel(gs, size, size);
  for (let p = 0; p < n; p++) {
    const e = smoothstep(0.085, 0.3, edge[p]);
    if (e <= 0.001) continue;
    const i = p * 4;
    const a = clamp(e * (0.72 + 0.42 * grain[p]), 0, 0.86);
    o[i] = o[i] * (1 - a) + 84 * a;
    o[i + 1] = o[i + 1] * (1 - a) + 66 * a;
    o[i + 2] = o[i + 2] * (1 - a) + 56 * a;
  }

  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  c.getContext('2d').putImageData(out, 0, 0);
  return c;
}

// ---------------------------------------------------------------- ② 따뜻한 수채화
function watercolorFilter(src, size) {
  const orig = getData(src);
  const n = size * size;

  // 1) 웜 파스텔 색 보정
  const graded = document.createElement('canvas');
  graded.width = size;
  graded.height = size;
  const gctx = graded.getContext('2d', { willReadFrequently: true });
  const gimg = new ImageData(size, size);
  const gd = gimg.data;
  for (let p = 0; p < n; p++) {
    const i = p * 4;
    let r = orig[i], g = orig[i + 1], b = orig[i + 2];
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    r = l + (r - l) * 1.32 + 12;
    g = l + (g - l) * 1.26 + 3;
    b = l + (b - l) * 1.16 - 8;
    // 파스텔하게 종이 쪽으로 살짝
    r += (250 - r) * 0.1;
    g += (244 - g) * 0.1;
    b += (232 - b) * 0.1;
    r = 128 + (r - 128) * 0.95;
    g = 128 + (g - 128) * 0.95;
    b = 128 + (b - 128) * 0.95;
    gd[i] = clamp(r, 0, 255);
    gd[i + 1] = clamp(g, 0, 255);
    gd[i + 2] = clamp(b, 0, 255);
    gd[i + 3] = 255;
  }
  gctx.putImageData(gimg, 0, 0);

  // 2) 번짐: 두 단계 블러를 섞어 물이 퍼진 색면
  const washC = blurCanvas(graded, 7);
  const bloomC = blurCanvas(graded, 15);
  const wd = getData(washC);
  const bd = getData(bloomC);
  const out = new ImageData(size, size);
  const o = out.data;
  for (let p = 0; p < n; p++) {
    const i = p * 4;
    o[i] = clamp(gd[i] * 0.4 + wd[i] * 0.44 + bd[i] * 0.16, 0, 255);
    o[i + 1] = clamp(gd[i + 1] * 0.4 + wd[i + 1] * 0.44 + bd[i + 1] * 0.16, 0, 255);
    o[i + 2] = clamp(gd[i + 2] * 0.4 + wd[i + 2] * 0.44 + bd[i + 2] * 0.16, 0, 255);
    o[i + 3] = 255;
  }

  // 3) 물고임 테두리(안료가 가장자리에 쌓인 느낌)
  const wgray = grayFromRGBA(wd, n);
  const wgs = boxBlur(wgray, size, size, 2, 1);
  const edge = sobel(wgs, size, size);
  for (let p = 0; p < n; p++) {
    const e = smoothstep(0.025, 0.2, edge[p]);
    if (e <= 0.001) continue;
    const i = p * 4;
    const k = 1 - e * 0.34;
    o[i] = o[i] * k + 112 * e * 0.06;
    o[i + 1] = o[i + 1] * k + 82 * e * 0.06;
    o[i + 2] = o[i + 2] * k + 66 * e * 0.06;
  }

  // 4) 종이 질감 (거친 결 + 미세 그레인 + 물감 알갱이)
  const rnd = seededRandom(909);
  const gw = 44;
  const gh = 44;
  const grid = new Float32Array((gw + 1) * (gh + 1));
  for (let i = 0; i < grid.length; i++) grid[i] = rnd();
  for (let y = 0; y < size; y++) {
    const fy = (y / size) * gh;
    const y0 = Math.floor(fy);
    const ty = fy - y0;
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * gw;
      const x0 = Math.floor(fx);
      const tx = fx - x0;
      const a = grid[y0 * (gw + 1) + x0];
      const b = grid[y0 * (gw + 1) + x0 + 1];
      const c2 = grid[(y0 + 1) * (gw + 1) + x0];
      const d2 = grid[(y0 + 1) * (gw + 1) + x0 + 1];
      const coarse = (a * (1 - tx) + b * tx) * (1 - ty) + (c2 * (1 - tx) + d2 * tx) * ty;
      const p = y * size + x;
      const fine = rnd();
      const paper = coarse * 0.62 + fine * 0.38;
      const i = p * 4;
      const l = 0.299 * o[i] + 0.587 * o[i + 1] + 0.114 * o[i + 2];
      // 어두운 물감 알갱이 결
      const gran = 1 - 0.055 * fine * (1 - Math.abs(l - 128) / 128);
      const k = (0.925 + 0.12 * paper) * gran;
      o[i] = clamp(o[i] * k + 250 * 0.012, 0, 255);
      o[i + 1] = clamp(o[i + 1] * k + 244 * 0.012, 0, 255);
      o[i + 2] = clamp(o[i + 2] * k + 230 * 0.012, 0, 255);
    }
  }

  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  c.getContext('2d').putImageData(out, 0, 0);
  return c;
}

// ---------------------------------------------------------------- ③ 귀여운 굵은 펜선
function maxFilter(src, w, h, r) {
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let m = 0;
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(w - 1, x + r);
      for (let k = x0; k <= x1; k++) {
        const v = src[row + k];
        if (v > m) m = v;
      }
      tmp[row + x] = m;
    }
  }
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      let m = 0;
      const y0 = Math.max(0, y - r);
      const y1 = Math.min(h - 1, y + r);
      for (let k = y0; k <= y1; k++) {
        const v = tmp[k * w + x];
        if (v > m) m = v;
      }
      out[y * w + x] = m;
    }
  }
  return out;
}

// 저해상도 Kuwahara 필터: 질감은 뭉개고 색면 경계만 남긴다
function kuwaharaRGB(rgb, w, h, r) {
  const out = new Float32Array(rgb.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let bestVar = Infinity;
      let br = 0, bg = 0, bb = 0;
      for (let q = 0; q < 4; q++) {
        const qx = q & 1;
        const qy = q >> 1;
        let sr = 0, sg = 0, sb = 0, sl = 0, sl2 = 0, cnt = 0;
        const ya = qy ? 0 : -r;
        const yb = qy ? r : 0;
        const xa = qx ? 0 : -r;
        const xb = qx ? r : 0;
        for (let dy = ya; dy <= yb; dy++) {
          const yy = clamp(y + dy, 0, h - 1);
          for (let dx = xa; dx <= xb; dx++) {
            const xx = clamp(x + dx, 0, w - 1);
            const j = (yy * w + xx) * 3;
            const R = rgb[j], G = rgb[j + 1], B = rgb[j + 2];
            sr += R;
            sg += G;
            sb += B;
            const L = 0.299 * R + 0.587 * G + 0.114 * B;
            sl += L;
            sl2 += L * L;
            cnt++;
          }
        }
        const mean = sl / cnt;
        const varr = sl2 / cnt - mean * mean;
        if (varr < bestVar) {
          bestVar = varr;
          br = sr / cnt;
          bg = sg / cnt;
          bb = sb / cnt;
        }
      }
      const o = (y * w + x) * 3;
      out[o] = br;
      out[o + 1] = bg;
      out[o + 2] = bb;
    }
  }
  return out;
}

function penFilter(src, size) {
  const n = size * size;
  const smoothC = blurCanvas(src, 7);
  const sd = getData(smoothC);
  const out = new ImageData(size, size);
  const o = out.data;

  // 1) 통통 튀는 팝 컬러 (채도·대비 업 + 단계별 플랫 컬러)
  for (let p = 0; p < n; p++) {
    const i = p * 4;
    let r = sd[i], g = sd[i + 1], b = sd[i + 2];
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    r = l + (r - l) * 1.58;
    g = l + (g - l) * 1.58;
    b = l + (b - l) * 1.58;
    r = (r - 128) * 1.14 + 128 + 8;
    g = (g - 128) * 1.14 + 128 + 8;
    b = (b - 128) * 1.14 + 128 + 8;
    if (l > 222) {
      const t = smoothstep(222, 246, l) * 0.78;
      r += (255 - r) * t;
      g += (255 - g) * t;
      b += (255 - b) * t;
    }
    r = clamp(r, 0, 255);
    g = clamp(g, 0, 255);
    b = clamp(b, 0, 255);
    const step = 48;
    const qr = Math.round(r / step) * step;
    const qg = Math.round(g / step) * step;
    const qb = Math.round(b / step) * step;
    o[i] = clamp(qr * 0.86 + r * 0.14, 0, 255);
    o[i + 1] = clamp(qg * 0.86 + g * 0.14, 0, 255);
    o[i + 2] = clamp(qb * 0.86 + b * 0.14, 0, 255);
    o[i + 3] = 255;
  }

  // 2) 선명한 굵은 외곽선: 저해상도(144px)에서 Kuwahara로 질감을 날린 뒤 큰 윤곽만 Sobel → 굵게
  //    (작은 글자·돌·모래 질감은 뭉개져서 진짜 ‘그림’ 윤곽만 남는다)
  const eC = blurCanvas(src, 3);
  const es = 144;
  const low = document.createElement('canvas');
  low.width = es;
  low.height = es;
  const lctx = low.getContext('2d', { willReadFrequently: true });
  lctx.imageSmoothingEnabled = true;
  lctx.imageSmoothingQuality = 'high';
  lctx.drawImage(eC, 0, 0, size, size, 0, 0, es, es);
  const ldata = lctx.getImageData(0, 0, es, es).data;
  let lrgb = new Float32Array(es * es * 3);
  for (let i = 0; i < es * es; i++) {
    lrgb[i * 3] = ldata[i * 4];
    lrgb[i * 3 + 1] = ldata[i * 4 + 1];
    lrgb[i * 3 + 2] = ldata[i * 4 + 2];
  }
  lrgb = kuwaharaRGB(lrgb, es, es, 3);
  lrgb = kuwaharaRGB(lrgb, es, es, 2);
  const lgray = new Float32Array(es * es);
  for (let i = 0; i < es * es; i++) {
    lgray[i] = 0.299 * lrgb[i * 3] + 0.587 * lrgb[i * 3 + 1] + 0.114 * lrgb[i * 3 + 2];
  }
  const lgs = boxBlur(lgray, es, es, 1, 1);
  const ledge = sobel(lgs, es, es);
  const lbin = new Float32Array(es * es);
  for (let i = 0; i < es * es; i++) lbin[i] = smoothstep(0.075, 0.19, ledge[i]);
  const up = new Float32Array(n);
  const sc = es / size;
  for (let y = 0; y < size; y++) {
    const fy = (y + 0.5) * sc - 0.5;
    const y0 = Math.max(0, Math.min(es - 1, Math.floor(fy)));
    const y1 = Math.min(es - 1, y0 + 1);
    const ty = clamp(fy - y0, 0, 1);
    for (let x = 0; x < size; x++) {
      const fx = (x + 0.5) * sc - 0.5;
      const x0 = Math.max(0, Math.min(es - 1, Math.floor(fx)));
      const x1 = Math.min(es - 1, x0 + 1);
      const tx = clamp(fx - x0, 0, 1);
      const a = lbin[y0 * es + x0], b = lbin[y0 * es + x1], c = lbin[y1 * es + x0], d = lbin[y1 * es + x1];
      up[y * size + x] = (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
    }
  }
  const bin = new Float32Array(n);
  for (let p = 0; p < n; p++) bin[p] = up[p] > 0.42 ? 1 : 0;
  const dil = maxFilter(bin, size, size, 1);
  const dilS = boxBlur(dil, size, size, 1, 1);
  for (let p = 0; p < n; p++) {
    const e = smoothstep(0.1, 0.45, dilS[p]);
    if (e <= 0.001) continue;
    const i = p * 4;
    const a = clamp(e * 0.97, 0, 1);
    o[i] = o[i] * (1 - a) + 52 * a;
    o[i + 1] = o[i + 1] * (1 - a) + 36 * a;
    o[i + 2] = o[i + 2] * (1 - a) + 32 * a;
  }

  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  c.getContext('2d').putImageData(out, 0, 0);
  return c;
}

// 원본(정사각) 캔버스를 받아 640x640 손그림 캔버스로 변환
export function applyFilter(sourceCanvas, filterId) {
  const size = FILTER_SIZE;
  const base = document.createElement('canvas');
  base.width = size;
  base.height = size;
  const bctx = base.getContext('2d', { willReadFrequently: true });
  bctx.imageSmoothingEnabled = true;
  bctx.imageSmoothingQuality = 'high';
  bctx.drawImage(sourceCanvas, 0, 0, size, size);

  if (filterId === 'watercolor') return watercolorFilter(base, size);
  if (filterId === 'pen') return penFilter(base, size);
  return pencilFilter(base, size);
}
