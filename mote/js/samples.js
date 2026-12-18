// jei-mote — API 키 없이 바로 체험할 수 있는 내장 샘플 사진 3종 (100% Canvas)

import { roundRect, seededRandom } from './util.js';

export const SAMPLE_META = [
  { id: 'sunset', emoji: '🌅', label: '노을 바다' },
  { id: 'cat', emoji: '🐱', label: '고양이' },
  { id: 'flowers', emoji: '💐', label: '꽃다발' },
];

export const SAMPLE_MEMOS = {
  sunset: ['노을이 유난히 예뻤던 날', '바다 색이 사탕 같았던 저녁', '파도 소리 듣다가 집에 간 날'],
  cat: ['퇴근길 고양이와 눈이 마주쳤다', '동네 대장 고양이 오늘도 쿨하게', '계단참에 앉아있던 치즈냥'],
  flowers: ['주말 아침 꽃시장 구경 다녀왔어요', '집에 두고 온 봄', '꽃 한 다발로 기분 좋아진 하루'],
};

function drawSunset(ctx, S) {
  // 하늘
  const sky = ctx.createLinearGradient(0, 0, 0, S * 0.66);
  sky.addColorStop(0, '#F3A6B4');
  sky.addColorStop(0.35, '#F9C6A2');
  sky.addColorStop(0.75, '#FFE2A6');
  sky.addColorStop(1, '#FFD49B');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, S, S * 0.66);

  // 해
  const sunX = S * 0.5;
  const sunY = S * 0.48;
  const glow = ctx.createRadialGradient(sunX, sunY, S * 0.05, sunX, sunY, S * 0.38);
  glow.addColorStop(0, 'rgba(255,244,205,0.95)');
  glow.addColorStop(0.45, 'rgba(255,224,160,0.45)');
  glow.addColorStop(1, 'rgba(255,224,160,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, S * 0.38, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFF4D2';
  ctx.beginPath();
  ctx.arc(sunX, sunY, S * 0.115, 0, Math.PI * 2);
  ctx.fill();

  // 구름
  const cloud = (cx, cy, sc, alpha, color) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    [
      [0, 0, 1],
      [0.55, -0.16, 0.78],
      [-0.55, 0.08, 0.7],
      [0.18, 0.16, 0.62],
      [-0.22, -0.1, 0.62],
    ].forEach(([dx, dy, r]) => {
      ctx.beginPath();
      ctx.ellipse(cx + dx * sc, cy + dy * sc, sc * r, sc * 0.42 * r, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  };
  cloud(S * 0.2, S * 0.2, S * 0.16, 0.72, '#FFE9DA');
  cloud(S * 0.8, S * 0.16, S * 0.13, 0.66, '#FFD9D6');
  cloud(S * 0.72, S * 0.36, S * 0.1, 0.55, '#FFF0D8');
  cloud(S * 0.18, S * 0.42, S * 0.09, 0.5, '#FFE8C8');

  // 바다
  const sea = ctx.createLinearGradient(0, S * 0.62, 0, S);
  sea.addColorStop(0, '#F3A8A2');
  sea.addColorStop(0.28, '#B9A5C9');
  sea.addColorStop(0.62, '#7F93C4');
  sea.addColorStop(1, '#4F6C9F');
  ctx.fillStyle = sea;
  ctx.fillRect(0, S * 0.62, S, S * 0.38);

  // 수평선 살짝
  ctx.fillStyle = 'rgba(255,236,200,0.5)';
  ctx.fillRect(0, S * 0.62, S, S * 0.008);

  // 노을 반짝임
  const refl = ['#FFE7AF', '#FFD79A', '#FFC78F', '#FFE9C0'];
  const rows = 12;
  for (let i = 0; i < rows; i++) {
    const t = i / (rows - 1);
    const y = S * (0.645 + t * 0.32);
    const w = S * (0.26 - t * 0.14) * (0.75 + ((i * 37) % 10) / 20);
    ctx.globalAlpha = 0.75 - t * 0.3;
    ctx.fillStyle = refl[i % refl.length];
    roundRect(ctx, sunX - w / 2 + Math.sin(i * 2.1) * S * 0.02, y, w, S * 0.011, S * 0.006);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 왼쪽 언덕 실루엣
  ctx.fillStyle = '#6E5C8E';
  ctx.beginPath();
  ctx.moveTo(0, S * 0.74);
  ctx.bezierCurveTo(S * 0.1, S * 0.6, S * 0.24, S * 0.56, S * 0.36, S * 0.66);
  ctx.bezierCurveTo(S * 0.42, S * 0.7, S * 0.44, S * 0.75, S * 0.46, S * 0.8);
  ctx.lineTo(0.46 * S, S * 0.9);
  ctx.lineTo(0, S * 0.9);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5A4A7E';
  ctx.beginPath();
  ctx.moveTo(0, S * 0.82);
  ctx.bezierCurveTo(S * 0.12, S * 0.7, S * 0.26, S * 0.7, S * 0.4, S * 0.84);
  ctx.lineTo(S * 0.4, S);
  ctx.lineTo(0, S);
  ctx.closePath();
  ctx.fill();

  // 먼 섬
  ctx.fillStyle = '#7E6E9E';
  ctx.beginPath();
  ctx.ellipse(S * 0.84, S * 0.635, S * 0.1, S * 0.028, 0, 0, Math.PI * 2);
  ctx.fill();

  // 갈매기
  ctx.strokeStyle = '#5B4868';
  ctx.lineWidth = S * 0.008;
  ctx.lineCap = 'round';
  [
    [0.66, 0.16, 0.045],
    [0.74, 0.24, 0.035],
    [0.6, 0.27, 0.028],
  ].forEach(([x, y, s]) => {
    ctx.beginPath();
    ctx.moveTo(S * (x - s), S * y);
    ctx.quadraticCurveTo(S * (x - s * 0.4), S * (y - s * 0.7), S * x, S * y);
    ctx.quadraticCurveTo(S * (x + s * 0.4), S * (y - s * 0.7), S * (x + s), S * y);
    ctx.stroke();
  });
}

function drawCat(ctx, S) {
  // 배경
  const bg = ctx.createLinearGradient(0, 0, 0, S);
  bg.addColorStop(0, '#E6F5E6');
  bg.addColorStop(1, '#C2E5DA');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  // 배경 점박이
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  const rnd = seededRandom('cat-bg');
  for (let i = 0; i < 26; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const r = S * (0.008 + rnd() * 0.014);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 몸통
  ctx.fillStyle = '#F0A058';
  ctx.beginPath();
  ctx.ellipse(S * 0.5, S * 0.9, S * 0.3, S * 0.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // 앞발
  ctx.fillStyle = '#FFF6EA';
  ctx.beginPath();
  ctx.ellipse(S * 0.37, S * 0.86, S * 0.1, S * 0.055, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(S * 0.63, S * 0.86, S * 0.1, S * 0.055, 0.1, 0, Math.PI * 2);
  ctx.fill();

  // 귀
  const ear = (sx) => {
    const m = (a) => (sx ? 1 - a : a);
    ctx.fillStyle = '#F0A058';
    ctx.beginPath();
    ctx.moveTo(S * m(0.29), S * 0.42);
    ctx.quadraticCurveTo(S * m(0.31), S * 0.14, S * m(0.35), S * 0.11);
    ctx.quadraticCurveTo(S * m(0.42), S * 0.15, S * m(0.53), S * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#F8B7B0';
    ctx.beginPath();
    ctx.moveTo(S * m(0.32), S * 0.38);
    ctx.quadraticCurveTo(S * m(0.34), S * 0.2, S * m(0.36), S * 0.18);
    ctx.quadraticCurveTo(S * m(0.4), S * 0.21, S * m(0.47), S * 0.31);
    ctx.closePath();
    ctx.fill();
  };
  ear(false);
  ear(true);

  // 얼굴
  ctx.fillStyle = '#F2A55F';
  ctx.beginPath();
  ctx.ellipse(S * 0.5, S * 0.57, S * 0.32, S * 0.27, 0, 0, Math.PI * 2);
  ctx.fill();

  // 이마 줄무늬
  ctx.fillStyle = '#D67E3E';
  const stripe = (x, w, h, rot) => {
    ctx.save();
    ctx.translate(S * x, S * 0.36);
    ctx.rotate(rot);
    roundRect(ctx, -S * w * 0.5, -S * h * 0.5, S * w, S * h, S * 0.02);
    ctx.fill();
    ctx.restore();
  };
  stripe(0.5, 0.035, 0.1, 0);
  stripe(0.44, 0.032, 0.085, 0.18);
  stripe(0.56, 0.032, 0.085, -0.18);

  // 볼터치
  ctx.fillStyle = 'rgba(247,150,150,0.75)';
  ctx.beginPath();
  ctx.ellipse(S * 0.335, S * 0.66, S * 0.055, S * 0.034, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(S * 0.665, S * 0.66, S * 0.055, S * 0.034, 0, 0, Math.PI * 2);
  ctx.fill();

  // 주둥이
  ctx.fillStyle = '#FFF7EC';
  ctx.beginPath();
  ctx.ellipse(S * 0.5, S * 0.665, S * 0.13, S * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();

  // 눈
  const eye = (x) => {
    ctx.fillStyle = '#3B2A24';
    ctx.beginPath();
    ctx.ellipse(S * x, S * 0.55, S * 0.037, S * 0.052, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(S * (x + 0.012), S * 0.535, S * 0.014, 0, Math.PI * 2);
    ctx.fill();
  };
  eye(0.385);
  eye(0.615);

  // 코
  ctx.fillStyle = '#E77979';
  ctx.beginPath();
  ctx.moveTo(S * 0.48, S * 0.63);
  ctx.quadraticCurveTo(S * 0.5, S * 0.615, S * 0.52, S * 0.63);
  ctx.quadraticCurveTo(S * 0.5, S * 0.655, S * 0.48, S * 0.63);
  ctx.fill();

  // 입
  ctx.strokeStyle = '#6B4A3A';
  ctx.lineWidth = S * 0.008;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(S * 0.5, S * 0.648);
  ctx.quadraticCurveTo(S * 0.47, S * 0.69, S * 0.44, S * 0.675);
  ctx.moveTo(S * 0.5, S * 0.648);
  ctx.quadraticCurveTo(S * 0.53, S * 0.69, S * 0.56, S * 0.675);
  ctx.stroke();

  // 수염
  ctx.strokeStyle = 'rgba(110,80,64,0.85)';
  ctx.lineWidth = S * 0.006;
  [
    [0.3, 0.62, 0.14, 0.6],
    [0.3, 0.655, 0.14, 0.66],
    [0.3, 0.69, 0.14, 0.72],
    [0.7, 0.62, 0.86, 0.6],
    [0.7, 0.655, 0.86, 0.66],
    [0.7, 0.69, 0.86, 0.72],
  ].forEach(([x1, y1, x2, y2]) => {
    ctx.beginPath();
    ctx.moveTo(S * x1, S * y1);
    ctx.lineTo(S * x2, S * y2);
    ctx.stroke();
  });

  // 하트 한 조각
  ctx.fillStyle = '#F58FA2';
  ctx.save();
  ctx.translate(S * 0.82, S * 0.22);
  ctx.rotate(0.2);
  ctx.beginPath();
  ctx.moveTo(0, S * 0.035);
  ctx.bezierCurveTo(-S * 0.06, -S * 0.02, -S * 0.035, -S * 0.06, 0, -S * 0.025);
  ctx.bezierCurveTo(S * 0.035, -S * 0.06, S * 0.06, -S * 0.02, 0, S * 0.035);
  ctx.fill();
  ctx.restore();
}

function drawFlowers(ctx, S) {
  // 배경
  const bg = ctx.createLinearGradient(0, 0, 0, S);
  bg.addColorStop(0, '#E9F3FC');
  bg.addColorStop(1, '#CFE0F4');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, S, S);

  // 창가 햇살
  ctx.fillStyle = 'rgba(255,244,206,0.7)';
  ctx.beginPath();
  ctx.arc(S * 0.14, S * 0.14, S * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(S * 0.8, S * 0.2, S * 0.14, S * 0.05, -0.5, 0, Math.PI * 2);
  ctx.fill();

  // 테이블
  ctx.fillStyle = '#E7BC90';
  ctx.fillRect(0, S * 0.8, S, S * 0.2);
  ctx.fillStyle = '#D9A97B';
  ctx.fillRect(0, S * 0.8, S, S * 0.015);

  // 꽃병 뒤 줄기
  ctx.strokeStyle = '#6EA36A';
  ctx.lineWidth = S * 0.018;
  ctx.lineCap = 'round';
  const blooms = [
    { x: 0.29, y: 0.36, s: 1.0, a: '#F58FB4', b: '#E4669A' },
    { x: 0.52, y: 0.24, s: 1.12, a: '#FFB08A', b: '#F27B5B' },
    { x: 0.73, y: 0.4, s: 0.95, a: '#FFD46E', b: '#F1AE38' },
  ];
  blooms.forEach(({ x, y }) => {
    ctx.beginPath();
    ctx.moveTo(S * 0.5, S * 0.66);
    ctx.quadraticCurveTo(S * (0.5 + (x - 0.5) * 0.6), S * 0.5, S * x, S * y);
    ctx.stroke();
  });

  // 잎사귀
  const leaf = (x, y, rot, sc, color) => {
    ctx.save();
    ctx.translate(S * x, S * y);
    ctx.rotate(rot);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, S * 0.035 * sc, S * 0.085 * sc, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  leaf(0.41, 0.52, -0.6, 1.05, '#79B274');
  leaf(0.6, 0.51, 0.55, 1.0, '#86BD7C');
  leaf(0.33, 0.55, -0.95, 0.8, '#8CC283');
  leaf(0.68, 0.56, 0.9, 0.82, '#79B274');

  // 꽃 (튤립)
  blooms.forEach(({ x, y, s, a, b }) => {
    const cx = S * x;
    const cy = S * y;
    ctx.save();
    // 옆 꽃잎
    ctx.fillStyle = b;
    ctx.beginPath();
    ctx.ellipse(cx - S * 0.04 * s, cy + S * 0.005 * s, S * 0.045 * s, S * 0.095 * s, -0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx + S * 0.04 * s, cy + S * 0.005 * s, S * 0.045 * s, S * 0.095 * s, 0.38, 0, Math.PI * 2);
    ctx.fill();
    // 가운데 꽃잎
    ctx.fillStyle = a;
    ctx.beginPath();
    ctx.ellipse(cx, cy - S * 0.012 * s, S * 0.06 * s, S * 0.112 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // 꽃병
  ctx.fillStyle = '#F8F3EA';
  ctx.beginPath();
  ctx.moveTo(S * 0.43, S * 0.6);
  ctx.lineTo(S * 0.57, S * 0.6);
  ctx.bezierCurveTo(S * 0.58, S * 0.68, S * 0.7, S * 0.72, S * 0.69, S * 0.8);
  ctx.bezierCurveTo(S * 0.68, S * 0.86, S * 0.58, S * 0.87, S * 0.5, S * 0.87);
  ctx.bezierCurveTo(S * 0.42, S * 0.87, S * 0.32, S * 0.86, S * 0.31, S * 0.8);
  ctx.bezierCurveTo(S * 0.3, S * 0.72, S * 0.42, S * 0.68, S * 0.43, S * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#B9C6D8';
  ctx.lineWidth = S * 0.008;
  ctx.stroke();
  // 꽃병 줄무늬
  ctx.strokeStyle = '#9FB6D4';
  ctx.lineWidth = S * 0.012;
  ctx.beginPath();
  ctx.moveTo(S * 0.36, S * 0.76);
  ctx.quadraticCurveTo(S * 0.5, S * 0.79, S * 0.64, S * 0.76);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(S * 0.35, S * 0.81);
  ctx.quadraticCurveTo(S * 0.5, S * 0.84, S * 0.65, S * 0.81);
  ctx.stroke();
  ctx.fillStyle = '#F2D7B7';
  ctx.beginPath();
  ctx.ellipse(S * 0.5, S * 0.6, S * 0.07, S * 0.016, 0, 0, Math.PI * 2);
  ctx.fill();

  // 작은 꽃가루
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  const rnd = seededRandom('flower-dots');
  for (let i = 0; i < 14; i++) {
    ctx.beginPath();
    ctx.arc(rnd() * S, rnd() * S * 0.7, S * (0.005 + rnd() * 0.008), 0, Math.PI * 2);
    ctx.fill();
  }
}

export function getSampleCanvas(kind) {
  const S = 800;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  if (kind === 'sunset') drawSunset(ctx, S);
  else if (kind === 'cat') drawCat(ctx, S);
  else drawFlowers(ctx, S);
  return c;
}
