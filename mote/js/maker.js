// jei-mote — 만들기: 달력 포스터 · 스티커 모음 포스터 · 아이폰 배경화면 (고해상도 Canvas 렌더)

import { roundRect, seededRandom, hashStr, tiltFor } from './util.js';

export const THEMES = [
  {
    id: 'cream',
    label: '크림 페이퍼',
    swatch: ['#FAF4E7', '#E98A6D'],
    bg: '#FAF4E7',
    glow: 'rgba(255,255,255,0.6)',
    glowEnd: 'rgba(255,255,255,0)',
    ink: '#57432F',
    sub: '#9C8672',
    accent: '#E98A6D',
    accent2: '#F3B562',
    line: '#E7DBC6',
    cell: '#FFFCF5',
    cellLine: '#EFE3D0',
    tape: '#F3B562',
    sun: '#E27963',
    sat: '#6E9AC4',
    night: false,
  },
  {
    id: 'night',
    label: '밤하늘',
    swatch: ['#1B2238', '#F6C56B'],
    bg: '#1B2238',
    glow: 'rgba(92,108,172,0.5)',
    glowEnd: 'rgba(92,108,172,0)',
    ink: '#F8EEDC',
    sub: '#AEB6D6',
    accent: '#F6C56B',
    accent2: '#F09A8C',
    line: 'rgba(255,255,255,0.16)',
    cell: 'rgba(255,255,255,0.065)',
    cellLine: 'rgba(255,255,255,0.12)',
    tape: '#F09A8C',
    sun: '#F09A8C',
    sat: '#8FB4E8',
    night: true,
  },
  {
    id: 'mint',
    label: '민트 파스텔',
    swatch: ['#E7F5EE', '#F49C8B'],
    bg: '#E7F5EE',
    glow: 'rgba(255,255,255,0.65)',
    glowEnd: 'rgba(255,255,255,0)',
    ink: '#2E5649',
    sub: '#7BA595',
    accent: '#F49C8B',
    accent2: '#F6C86B',
    line: '#C8E5D8',
    cell: '#FBFFFD',
    cellLine: '#D5EBE0',
    tape: '#F49C8B',
    sun: '#E27963',
    sat: '#5E93B8',
    night: false,
  },
];

export const POSTER_TYPES = [
  { id: 'calendar', emoji: '📅', label: '이번 달 달력 포스터', ratio: '1200 × 1600' },
  { id: 'stickers', emoji: '🧷', label: '스티커 모음 포스터', ratio: '1200 × 1600' },
  { id: 'wallpaper', emoji: '📱', label: '아이폰 배경화면', ratio: '1179 × 2556' },
];

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const FONT_HAND = `"Gaegu", "Apple SD Gothic Neo", "Noto Sans CJK KR", sans-serif`;
const FONT_BODY = `"Gowun Dodum", "Apple SD Gothic Neo", "Noto Sans CJK KR", sans-serif`;

export function themeById(id) {
  return THEMES.find((t) => t.id === id) || THEMES[0];
}

export function defaultTitle(type, year, month) {
  if (type === 'calendar') return `${year}년 ${month + 1}월의 그림일기`;
  if (type === 'stickers') return `${year}년의 그림일기`;
  return '그림일기';
}

let fontsPromise = null;
function ensureFonts() {
  if (!fontsPromise) {
    fontsPromise = (async () => {
      try {
        if (document.fonts && document.fonts.load) {
          await Promise.race([
            Promise.all([
              document.fonts.load(`700 80px Gaegu`, '그림일기 가나다'),
              document.fonts.load(`400 40px Gaegu`, '그림일기 가나다'),
              document.fonts.load(`400 30px "Gowun Dodum"`, '그림일기 가나다'),
            ]),
            new Promise((r) => setTimeout(r, 2500)),
          ]);
        }
      } catch (e) {}
    })();
  }
  return fontsPromise;
}

const imgCache = new Map();
function getImg(src) {
  if (!imgCache.has(src)) {
    imgCache.set(
      src,
      new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('sticker load fail'));
        img.src = src;
      }).catch(() => null)
    );
  }
  return imgCache.get(src);
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// ---------------------------------------------------------------- 배경/장식
function drawBackground(ctx, W, H, th, seedStr) {
  ctx.fillStyle = th.bg;
  ctx.fillRect(0, 0, W, H);

  const g = ctx.createRadialGradient(W * 0.5, H * 0.2, 30, W * 0.5, H * 0.32, Math.max(W, H) * 0.8);
  g.addColorStop(0, th.glow);
  g.addColorStop(1, th.glowEnd);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  const rnd = seededRandom(seedStr + th.id);
  if (th.night) {
    // 별
    for (let i = 0; i < 130; i++) {
      const x = rnd() * W;
      const y = rnd() * H;
      const r = 1 + rnd() * 3.2;
      ctx.globalAlpha = 0.25 + rnd() * 0.65;
      ctx.fillStyle = rnd() > 0.8 ? '#FCE7B2' : '#FFFFFF';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // 초승달
    const mx = W * 0.84;
    const my = H * 0.085;
    const mr = W * 0.045;
    ctx.fillStyle = 'rgba(252,231,178,0.9)';
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = th.bg;
    ctx.beginPath();
    ctx.arc(mx - mr * 0.42, my - mr * 0.2, mr * 0.86, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 종이 결
    for (let i = 0; i < 900; i++) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = `rgba(150,118,84,${0.03 + rnd() * 0.06})`;
      ctx.beginPath();
      ctx.arc(rnd() * W, rnd() * H, 0.8 + rnd() * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // 아주 옅은 섬유 선
    ctx.strokeStyle = 'rgba(150,118,84,0.05)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 46; i++) {
      const x = rnd() * W;
      const y = rnd() * H;
      const len = 20 + rnd() * 60;
      const a = rnd() * Math.PI;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

function drawTape(ctx, cx, cy, w, h, color, rotDeg) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotDeg * Math.PI) / 180);
  ctx.shadowColor = 'rgba(60,40,20,0.18)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.rect(-w / 2, -h / 2, w, h);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = '#FFFFFF';
  for (let x = -w / 2 + 12; x < w / 2 - 8; x += 26) {
    ctx.save();
    ctx.translate(x, 0);
    ctx.rotate(0.4);
    ctx.fillRect(-5, -h / 2, 10, h);
    ctx.restore();
  }
  ctx.restore();
}

function drawHeart(ctx, x, y, s, color, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.9);
  ctx.bezierCurveTo(-s * 1.25, s * 0.1, -s * 1.0, -s * 0.95, 0, -s * 0.35);
  ctx.bezierCurveTo(s * 1.0, -s * 0.95, s * 1.25, s * 0.1, 0, s * 0.9);
  ctx.fill();
  ctx.restore();
}

function drawStar(ctx, x, y, r, color, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.38;
    const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- 텍스트
function wrapLines(ctx, text, maxW) {
  const lines = [];
  let cur = '';
  for (const ch of String(text)) {
    if (ch === '\n') {
      lines.push(cur);
      cur = '';
      continue;
    }
    const test = cur + ch;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = ch.trim() === '' ? '' : ch;
    } else {
      cur = test;
    }
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

function drawTitleBlock(ctx, text, cx, topY, maxW, th, maxSize = 104, maxLines = 2) {
  const str = String(text || '').trim() || '그림일기';
  const minOne = Math.round(maxSize * 0.62);
  let size = maxSize;
  let lines = [];
  // 1) 한 줄에 예쁘게 들어가는 가장 큰 크기부터 시도
  for (; size >= minOne; size -= 2) {
    ctx.font = `700 ${size}px ${FONT_HAND}`;
    lines = wrapLines(ctx, str, maxW);
    if (lines.length === 1) break;
  }
  if (size < minOne || lines.length > 1) {
    // 2) 두 줄: 가운데에서 균형있게 나누기
    size = maxSize;
    for (; size >= 40; size -= 2) {
      ctx.font = `700 ${size}px ${FONT_HAND}`;
      const total = ctx.measureText(str).width;
      if (total <= maxW * maxLines) {
        // 두 줄로 균형 분할 시도
        let best = null;
        let bestW = Infinity;
        for (let i = 1; i < str.length; i++) {
          const a = str.slice(0, i).trim();
          const b = str.slice(i).trim();
          if (!a || !b) continue;
          const wa = ctx.measureText(a).width;
          const wb = ctx.measureText(b).width;
          if (wa <= maxW && wb <= maxW) {
            const m = Math.max(wa, wb);
            if (m < bestW) {
              bestW = m;
              best = [a, b];
            }
          }
        }
        if (best) {
          lines = best;
          break;
        }
      }
      lines = wrapLines(ctx, str, maxW);
      if (lines.length <= maxLines) break;
    }
    if (lines.length === 1) {
      ctx.font = `700 ${size}px ${FONT_HAND}`;
      lines = wrapLines(ctx, str, maxW);
    }
  }
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = last.slice(0, Math.max(1, last.length - 1)) + '…';
  }
  const lh = size * 1.14;
  let y = topY + size * 0.52;
  ctx.fillStyle = th.ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${size}px ${FONT_HAND}`;
  for (const line of lines) {
    ctx.fillText(line, cx, y);
    y += lh;
  }
  return { lines, size, endY: topY + lines.length * lh };
}

// ---------------------------------------------------------------- 스티커 그리기
async function drawSticker(ctx, entry, cx, cy, size, rotDeg, shadowScale = 1) {
  const img = await getImg(entry.sticker || entry.thumb);
  if (!img) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((rotDeg * Math.PI) / 180);
  ctx.shadowColor = 'rgba(60,40,20,0.28)';
  ctx.shadowBlur = size * 0.055 * shadowScale;
  ctx.shadowOffsetY = size * 0.03 * shadowScale;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, -size / 2, -size / 2, size, size);
  ctx.restore();
}

function memoLinesFor(ctx, memo, fontPx, maxW, maxLines) {
  ctx.font = `700 ${fontPx}px ${FONT_HAND}`;
  const lines = wrapLines(ctx, memo, maxW);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + '…';
  }
  return lines;
}

// ---------------------------------------------------------------- ① 이번 달 달력 포스터
async function renderCalendarPoster({ th, title, year, month, entries }) {
  const W = 1200;
  const H = 1600;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  drawBackground(ctx, W, H, th, `cal-${year}-${month}`);

  drawTape(ctx, W / 2, 58, 340, 52, th.tape, -2.2);

  const tb = drawTitleBlock(ctx, title, W / 2, 104, W - 240, th, 102, 2);

  ctx.font = `400 32px ${FONT_BODY}`;
  ctx.fillStyle = th.sub;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${year}년 ${month + 1}월 · ${entries.length}장의 그림일기`, W / 2, tb.endY + 40);

  const gridX = 66;
  const gridW = W - 132;
  const colW = gridW / 7;
  const headY = tb.endY + 108;

  ctx.font = `700 34px ${FONT_HAND}`;
  WEEKDAYS.forEach((wd, i) => {
    ctx.fillStyle = i === 0 ? th.sun : i === 6 ? th.sat : th.sub;
    ctx.fillText(wd, gridX + colW * i + colW / 2, headY);
  });

  const first = new Date(year, month, 1);
  const startDow = first.getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const rows = Math.ceil((startDow + daysInMonth) / 7);
  const gridTop = headY + 32;
  const footerH = 96;
  const rowH = Math.min(200, (H - gridTop - footerH) / rows);

  const byDate = new Map();
  entries.forEach((e) => {
    if (!byDate.has(e.date)) byDate.set(e.date, e);
  });

  for (let d = 1; d <= daysInMonth; d++) {
    const idx = startDow + d - 1;
    const row = Math.floor(idx / 7);
    const col = idx % 7;
    const x = gridX + col * colW + 5;
    const y = gridTop + row * rowH + 5;
    const w = colW - 10;
    const h = rowH - 10;
    roundRect(ctx, x, y, w, h, 18);
    ctx.fillStyle = th.cell;
    ctx.fill();
    ctx.strokeStyle = th.cellLine;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = `700 27px ${FONT_HAND}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = col === 0 ? th.sun : col === 6 ? th.sat : th.ink;
    ctx.fillText(String(d), x + 13, y + 10);

    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const e = byDate.get(dateStr);
    if (e) {
      const size = Math.min(w * 0.9, h * 0.76);
      await drawSticker(ctx, e, x + w / 2, y + h / 2 + 11, size, tiltFor(e.id || dateStr, 5));
    }
  }

  // 푸터
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = th.sub;
  ctx.font = `400 27px ${FONT_BODY}`;
  const footText = 'jei-mote · 사진으로 그리는 그림일기';
  ctx.fillText(footText, W / 2, H - 52);
  const fw = ctx.measureText(footText).width / 2 + 34;
  drawHeart(ctx, W / 2 - fw, H - 54, 12, th.accent, -0.15);
  drawHeart(ctx, W / 2 + fw, H - 54, 12, th.accent2, 0.2);

  return c;
}

// ---------------------------------------------------------------- ② 스티커 모음 포스터
async function renderStickerPoster({ th, title, entries, year }) {
  const W = 1200;
  const H = 1600;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  drawBackground(ctx, W, H, th, `stickers-${year}`);

  drawTape(ctx, W / 2, 56, 320, 50, th.tape, 2.0);

  const tb = drawTitleBlock(ctx, title, W / 2, 98, W - 240, th, 100, 2);

  const list = [...entries].sort((a, b) => (a.date < b.date ? -1 : 1));
  const shown = list.length > 15 ? list.slice(list.length - 15) : list;

  ctx.font = `400 31px ${FONT_BODY}`;
  ctx.fillStyle = th.sub;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const range = list.length ? `${list[0].date.slice(0, 4)}.${list[0].date.slice(5, 7)}.${list[0].date.slice(8, 10)} — ${list[list.length - 1].date.slice(0, 4)}.${list[list.length - 1].date.slice(5, 7)}.${list[list.length - 1].date.slice(8, 10)}` : '';
  const subText = list.length
    ? `${list.length}장의 순간${list.length > 15 ? ` · 최근 15장` : ''}${range ? ` · ${range}` : ''}`
    : '아직 모은 스티커가 없어요';
  ctx.fillText(subText, W / 2, tb.endY + 40);

  const areaTop = tb.endY + 104;
  const areaBottom = H - 112;
  const areaH = areaBottom - areaTop;
  const cols = 3;
  const colW = (W - 120) / cols;
  const count = shown.length;
  const rows = Math.max(1, Math.ceil(count / cols));
  const cellH = areaH / rows;
  const size = count === 0 ? 0 : Math.min(colW * 0.82, cellH * 0.68, 290);

  if (count === 0) {
    ctx.font = `700 54px ${FONT_HAND}`;
    ctx.fillStyle = th.sub;
    ctx.fillText('달력에서 첫 그림일기를 써 보세요', W / 2, (areaTop + areaBottom) / 2);
  } else {
    for (let i = 0; i < count; i++) {
      const e = shown[i];
      const r = Math.floor(i / cols);
      const col = i % cols;
      const cx = 60 + colW * col + colW / 2 + (((hashStr(e.id || e.date) % 21) - 10) * 0.8);
      const rowMid = areaTop + cellH * r + cellH / 2;
      const rot = tiltFor(e.id || e.date, 6);

      const memo = (e.memo || '').trim();
      const memoPx = Math.max(22, Math.min(31, Math.round(size * 0.115)));
      const lines = memo ? memoLinesFor(ctx, memo, memoPx, colW - 46, 2) : [];
      const textBlockH = lines.length * memoPx * 1.18 + (memo ? 8 : 0) + 24;

      const stickerCy = rowMid - textBlockH / 2 + size * 0.04;
      await drawSticker(ctx, e, cx, stickerCy, size, rot);

      let ty = stickerCy + size / 2 + 8 + memoPx * 0.5;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = th.ink;
      ctx.font = `700 ${memoPx}px ${FONT_HAND}`;
      for (const line of lines) {
        ctx.fillText(line, cx, ty);
        ty += memoPx * 1.18;
      }
      ctx.fillStyle = th.sub;
      ctx.font = `400 ${Math.max(19, memoPx - 5)}px ${FONT_BODY}`;
      ctx.fillText(`${Number(e.date.slice(5, 7))}월 ${Number(e.date.slice(8, 10))}일`, cx, ty + 10);
    }
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = th.sub;
  ctx.font = `400 27px ${FONT_BODY}`;
  const footText = 'jei-mote · 사진으로 그리는 그림일기';
  ctx.fillText(footText, W / 2, H - 52);
  const fw = ctx.measureText(footText).width / 2 + 36;
  drawStar(ctx, W / 2 - fw, H - 54, 13, th.accent2, 0.2);
  drawStar(ctx, W / 2 + fw, H - 54, 13, th.accent, -0.15);

  return c;
}

// ---------------------------------------------------------------- ③ 아이폰 배경화면 (9 : 19.5)
async function renderWallpaper({ th, title, entries, todayLabel }) {
  const W = 1179;
  const H = 2556;
  const c = makeCanvas(W, H);
  const ctx = c.getContext('2d');
  drawBackground(ctx, W, H, th, `wall-${todayLabel}`);

  // 잠금화면 시계 영역(위쪽)은 비워 두고, 타이틀은 그 아래에
  const topPad = 330;
  const tb = drawTitleBlock(ctx, title, W / 2, topPad, W - 240, th, 104, 2);

  // 작은 장식 점선
  ctx.strokeStyle = th.line;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.setLineDash([2, 20]);
  ctx.beginPath();
  ctx.moveTo(W / 2 - 190, tb.endY + 44);
  ctx.lineTo(W / 2 + 190, tb.endY + 44);
  ctx.stroke();
  ctx.setLineDash([]);
  drawHeart(ctx, W / 2, tb.endY + 44, 15, th.accent, 0.1);

  const list = [...entries].sort((a, b) => (a.date < b.date ? -1 : 1));
  const shown = list.length > 10 ? list.slice(list.length - 10) : list;
  const n = shown.length;
  const areaTop = tb.endY + 112;
  const areaBottom = H - 300;
  const areaH = areaBottom - areaTop;
  const cx = W / 2;

  if (n === 0) {
    ctx.font = `700 48px ${FONT_HAND}`;
    ctx.fillStyle = th.sub;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('그림일기를 모으면', cx, areaTop + areaH * 0.42);
    ctx.fillText('여기에 스티커가 모여요', cx, areaTop + areaH * 0.42 + 70);
  } else if (n === 1) {
    await drawSticker(ctx, shown[0], cx, areaTop + areaH * 0.46, 560, tiltFor(shown[0].id || shown[0].date, 5));
  } else if (n === 2) {
    await drawSticker(ctx, shown[0], cx - 250, areaTop + areaH * 0.3, 430, -6);
    await drawSticker(ctx, shown[1], cx + 230, areaTop + areaH * 0.68, 430, 5);
  } else if (n === 3) {
    await drawSticker(ctx, shown[0], cx - 230, areaTop + areaH * 0.18, 400, -7);
    await drawSticker(ctx, shown[1], cx + 230, areaTop + areaH * 0.46, 400, 6);
    await drawSticker(ctx, shown[2], cx - 40, areaTop + areaH * 0.76, 400, 2);
  } else {
    // 2열 지그재그 콜라주
    const cols = 2;
    const rows = Math.ceil(n / cols);
    const cellH = areaH / rows;
    const size = Math.min((W / cols) * 0.84, cellH * 0.78, 400);
    for (let i = 0; i < n; i++) {
      const e = shown[i];
      const r = Math.floor(i / cols);
      const col = i % cols;
      const rnd = seededRandom(e.id || e.date);
      const jx = (rnd() - 0.5) * 70;
      const jy = (rnd() - 0.5) * 50;
      const px = col === 0 ? W * 0.28 : W * 0.72;
      const py = areaTop + cellH * r + cellH / 2;
      await drawSticker(ctx, e, px + jx, py + jy, size, tiltFor(e.id || e.date, 9));
    }
  }

  // 아래쪽 브랜드
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = th.ink;
  ctx.font = `700 52px ${FONT_HAND}`;
  ctx.fillText(todayLabel, cx, H - 200);
  ctx.fillStyle = th.sub;
  ctx.font = `400 30px ${FONT_BODY}`;
  ctx.fillText('jei-mote · 사진으로 그리는 그림일기', cx, H - 132);
  drawStar(ctx, cx - 300, H - 200, 16, th.accent2, 0.1);
  drawStar(ctx, cx + 300, H - 200, 16, th.accent, -0.1);

  return c;
}

/**
 * 포스터 렌더 진입점.
 * @param {object} o { type, themeId, title, year, month, entries, todayLabel }
 * @returns {Promise<HTMLCanvasElement>}
 */
export async function renderPoster(o) {
  await ensureFonts();
  const th = themeById(o.themeId);
  if (o.type === 'stickers') {
    return renderStickerPoster({ th, title: o.title, entries: o.entries || [], year: o.year });
  }
  if (o.type === 'wallpaper') {
    return renderWallpaper({ th, title: o.title, entries: o.entries || [], todayLabel: o.todayLabel || '' });
  }
  return renderCalendarPoster({ th, title: o.title, year: o.year, month: o.month, entries: o.entries || [] });
}
