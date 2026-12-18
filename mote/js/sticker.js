// jei-mote — 손그림 결과를 스티커로 오려내기 (프레임 · 흰 테두리 · 그림자)

import { roundRect, seededRandom } from './util.js';

export const FRAMES = [
  { id: 'circle', emoji: '⚪', label: '원형' },
  { id: 'square', emoji: '🔲', label: '둥근 사각' },
  { id: 'polaroid', emoji: '📷', label: '폴라로이드' },
  { id: 'heart', emoji: '💗', label: '하트' },
  { id: 'cloud', emoji: '☁️', label: '구름' },
];
export const FRAME_NAME = Object.fromEntries(FRAMES.map((f) => [f.id, f.label]));

export const STICKER_SIZE = 720;

function heartPath(ctx, cx, cy, size) {
  const s = size / 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.84);
  ctx.bezierCurveTo(cx - s * 1.12, cy + s * 0.14, cx - s * 0.94, cy - s * 0.82, cx, cy - s * 0.34);
  ctx.bezierCurveTo(cx + s * 0.94, cy - s * 0.82, cx + s * 1.12, cy + s * 0.14, cx, cy + s * 0.84);
  ctx.closePath();
}

function cloudPath(ctx, cx, cy) {
  const circles = [
    [-104, 24, 94],
    [-28, -38, 116],
    [76, -8, 104],
    [130, 42, 80],
    [12, 58, 92],
    [-62, 60, 82],
  ];
  ctx.beginPath();
  circles.forEach(([dx, dy, r]) => {
    ctx.moveTo(cx + dx + r, cy + dy);
    ctx.arc(cx + dx, cy + dy, r, 0, Math.PI * 2);
  });
}

function geomFor(frame, b) {
  const S = STICKER_SIZE;
  const cx = S / 2;
  const cy = S / 2;
  if (frame === 'square') {
    const a = 466;
    const x = cx - a / 2;
    const y = cy - a / 2;
    return { type: 'path', path: (c) => roundRect(c, x, y, a, a, 82), img: { x, y, w: a, h: a } };
  }
  if (frame === 'heart') {
    const size = 520;
    return {
      type: 'path',
      path: (c) => heartPath(c, cx, cy + 4, size),
      img: { x: cx - size / 2 + 6, y: cy - size / 2 + 26, w: size - 12, h: size - 12 },
    };
  }
  if (frame === 'cloud') {
    return {
      type: 'path',
      path: (c) => cloudPath(c, cx, cy + 8),
      img: { x: cx - 232, y: cy - 226, w: 464, h: 464 },
    };
  }
  if (frame === 'polaroid') {
    const photo = 420;
    const m = Math.round(18 + b * 0.8);
    const W = photo + 2 * m;
    const extra = m + 40;
    const H = m + photo + extra;
    const x = cx - W / 2;
    const y = cy - H / 2;
    return {
      type: 'polaroid',
      photo,
      m,
      x,
      y,
      W,
      H,
      path: (c) => roundRect(c, x, y, W, H, 28),
      photoPath: (c) => roundRect(c, cx - photo / 2, y + m, photo, photo, 16),
      img: { x: cx - photo / 2, y: y + m, w: photo, h: photo },
      labelY: y + m + photo + extra * 0.54,
      labelSize: Math.round(24 + m * 0.2),
    };
  }
  // circle
  const r = 224;
  return {
    type: 'path',
    path: (c) => {
      c.beginPath();
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.closePath();
    },
    img: { x: cx - r, y: cy - r, w: r * 2, h: r * 2 },
  };
}

/**
 * 손그림 캔버스(정사각) → 스티커 캔버스(720x720)
 * opts: { frame, border(0..36), bg('transparent'|'cream'), label(폴라로이드 아래 작은 날짜) }
 */
export function composeSticker(filtered, opts = {}) {
  const S = STICKER_SIZE;
  const { frame = 'circle', bg = 'transparent', label = '' } = opts;
  const b = Math.max(0, Math.min(36, Math.round(Number(opts.border ?? 18))));
  const geom = geomFor(frame, b);

  const out = document.createElement('canvas');
  out.width = S;
  out.height = S;
  const ctx = out.getContext('2d');

  // 1) 크림색 종이 배경 (선택)
  if (bg === 'cream') {
    ctx.fillStyle = '#FBF5E8';
    roundRect(ctx, 8, 8, S - 16, S - 16, 58);
    ctx.fill();
    const rnd = seededRandom(11);
    ctx.save();
    roundRect(ctx, 8, 8, S - 16, S - 16, 58);
    ctx.clip();
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = `rgba(188,162,132,${0.05 + rnd() * 0.08})`;
      ctx.beginPath();
      ctx.arc(rnd() * S, rnd() * S, 0.6 + rnd() * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(186,160,128,0.5)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.setLineDash([1, 12]);
    roundRect(ctx, 27, 27, S - 54, S - 54, 44);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 2) 마스크(도형 실루엣) 만들기
  const mask = document.createElement('canvas');
  mask.width = S;
  mask.height = S;
  const mctx = mask.getContext('2d');
  mctx.fillStyle = '#ffffff';
  geom.path(mctx);
  mctx.fill();

  // 3) 흰색 스티커 외곽선(마스크를 원형으로 팽창) + 드롭 섀도우
  let layer = mask;
  if (b > 0) {
    layer = document.createElement('canvas');
    layer.width = S;
    layer.height = S;
    const lctx = layer.getContext('2d');
    const N = Math.max(28, Math.ceil(b * 4));
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      lctx.drawImage(mask, Math.cos(a) * b, Math.sin(a) * b);
    }
    lctx.drawImage(mask, 0, 0);
  }
  ctx.save();
  ctx.shadowColor = 'rgba(84,58,32,0.30)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 8;
  ctx.drawImage(layer, 0, 0);
  ctx.restore();

  // 4) 내용 그리기
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (geom.type === 'polaroid') {
    // 폴라로이드 카드
    ctx.fillStyle = '#FFFDF8';
    geom.path(ctx);
    ctx.fill();
    ctx.strokeStyle = 'rgba(206,188,164,0.75)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.save();
    geom.photoPath(ctx);
    ctx.clip();
    ctx.drawImage(filtered, geom.img.x, geom.img.y, geom.img.w, geom.img.h);
    ctx.restore();

    if (label) {
      ctx.fillStyle = '#8D7662';
      ctx.font = `700 ${geom.labelSize}px Gaegu, "Apple SD Gothic Neo", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, S / 2, geom.labelY);
    }
  } else {
    ctx.save();
    geom.path(ctx);
    ctx.clip();
    ctx.drawImage(filtered, geom.img.x, geom.img.y, geom.img.w, geom.img.h);
    // 아주 옅은 안쪽 하이라이트 라인
    ctx.restore();
  }

  return out;
}

// 스티커 캔버스 → 작은 썸네일 캔버스
export function makeThumbCanvas(stickerCanvas, size = 240) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(stickerCanvas, 0, 0, size, size);
  return c;
}
