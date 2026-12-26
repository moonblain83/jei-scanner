// jei-mote — 제이의 종이 일기장 · 메인 앱 (Lei 감성 종이 일기장 v2)

import {
  $,
  $$,
  esc,
  pad2,
  uid,
  toDateStr,
  parseDateStr,
  todayStr,
  WEEKDAYS,
  fmtDateKo,
  fmtShort,
  fmtDot,
  hashStr,
  tiltFor,
  debounce,
  downloadBlob,
  photoFromFile,
  canvasToPhoto,
  showToast,
} from './util.js';
import { getAllEntries, putEntry, deleteEntry, clearAllEntries, bulkPutEntries } from './db.js';
import { SAMPLE_META, getSampleCanvas } from './samples.js';

// ---------------------------------------------------------------- constants
export const TAPES = [
  { id: 'cream', label: '크림', css: '232, 213, 176' },
  { id: 'sage', label: '세이지', css: '164, 189, 147' },
  { id: 'rose', label: '로즈', css: '227, 167, 163' },
  { id: 'sky', label: '스카이', css: '156, 191, 220' },
  { id: 'mustard', label: '머스타드', css: '222, 180, 86' },
  { id: 'lavender', label: '라벤더', css: '185, 167, 213' },
];
export const FONTS = [
  { id: 'sans', label: '고딕', sample: '가나다 고딕' },
  { id: 'serif', label: '명조', sample: '가나다 명조' },
  { id: 'hand', label: '손글씨', sample: '가나다 손글씨' },
];
const MOODS = [
  { e: '😊', l: '좋음' },
  { e: '😌', l: '편안' },
  { e: '🥰', l: '설렘' },
  { e: '🤩', l: '신남' },
  { e: '😴', l: '피곤' },
  { e: '🥲', l: '울적' },
  { e: '😤', l: '화남' },
  { e: '😐', l: '평온' },
];
const WEATHERS = [
  { e: '☀️', l: '맑음' },
  { e: '⛅', l: '구름' },
  { e: '🌧️', l: '비' },
  { e: '❄️', l: '눈' },
  { e: '🌫️', l: '안개' },
  { e: '🌙', l: '밤' },
];
const QUESTIONS = [
  '오늘 가장 마음에 남은 장면은?',
  '오늘 나를 웃게 한 작은 일은?',
  '오늘 먹은 것 중 제일 맛있었던 건?',
  '오늘 누구와 어떤 이야기를 나눴나요?',
  '오늘 하늘은 어떤 색이었나요?',
  '오늘 내가 수고한 일 하나를 칭찬해 본다면?',
  '오늘 문득 떠오른 생각은?',
  '내일의 나에게 한마디 남긴다면?',
  '오늘 가장 좋았던 소리는?',
  '오늘 아쉬웠던 건 뭐였나요?',
  '오늘의 작은 발견은?',
  '오늘 몸과 마음은 몇 점이었나요? 왜?',
  '오늘 다시 돌아가고 싶은 순간은?',
  '오늘 고마웠던 사람이나 순간은?',
];
const CLOSINGS = ['그런 하루였어요.', '잔잔하게 마음에 남는 하루였어요.', '별일 없어도 괜찮은 하루였어요.', '오늘도 수고했어요.'];

const MAX_PHOTOS = 6;
const SETTINGS_KEY = 'jei-mote-settings-v2';
const DEFAULT_SETTINGS = { fontStyle: 'serif', tapeColor: 'sage', titleSize: 1, bodySize: 1 };

const tapeById = (id) => TAPES.find((t) => t.id === id) || TAPES.find((t) => t.id === DEFAULT_SETTINGS.tapeColor);
const fontById = (id) => FONTS.find((f) => f.id === id) || FONTS.find((f) => f.id === DEFAULT_SETTINGS.fontStyle);

// ---------------------------------------------------------------- settings
function loadSettings() {
  let raw = {};
  try {
    raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') || {};
  } catch (e) {
    raw = {};
  }
  const num = (v, lo, hi, def) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : def;
  };
  return {
    fontStyle: FONTS.some((f) => f.id === raw.fontStyle) ? raw.fontStyle : DEFAULT_SETTINGS.fontStyle,
    tapeColor: TAPES.some((t) => t.id === raw.tapeColor) ? raw.tapeColor : DEFAULT_SETTINGS.tapeColor,
    titleSize: num(raw.titleSize, 0.85, 1.4, DEFAULT_SETTINGS.titleSize),
    bodySize: num(raw.bodySize, 0.9, 1.35, DEFAULT_SETTINGS.bodySize),
  };
}
function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(state.settings));
  } catch (e) {
    console.warn('settings save', e);
  }
}

// ---------------------------------------------------------------- state
const now = new Date();
const state = {
  tab: 'calendar',
  entries: [],
  calYear: now.getFullYear(),
  calMonth: now.getMonth(),
  settings: loadSettings(),
};
let readerDate = null;
window.__jeiMote = state;

const byDateCreated = (a, b) => (a.date === b.date ? (a.createdAt || 0) - (b.createdAt || 0) : a.date < b.date ? -1 : 1);
const entriesByDate = (date) => state.entries.filter((e) => e.date === date).sort(byDateCreated);
const entriesInMonth = (y, m) => state.entries.filter((e) => e.date.startsWith(`${y}-${pad2(m + 1)}-`));

// v2 스키마로 정리 (예전 레거시 기록이 남아 있으면 가볍게 읽어 오기)
function normalizeEntry(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.date !== 'string') return null;
  let photos = [];
  if (Array.isArray(raw.photos)) {
    photos = raw.photos
      .map((p) => (typeof p === 'string' ? { src: p, thumb: p, w: 0, h: 0 } : p))
      .filter((p) => p && (p.src || p.thumb))
      .map((p) => ({ src: p.src || p.thumb, thumb: p.thumb || p.src, w: p.w || 0, h: p.h || 0 }));
  } else if (raw.photo) {
    photos = [{ src: raw.photo, thumb: raw.thumb || raw.photo, w: 0, h: 0 }];
  } else if (raw.sticker || raw.thumb) {
    photos = [{ src: raw.sticker || raw.thumb, thumb: raw.thumb || raw.sticker, w: 0, h: 0 }];
  }
  const legacyTitle = raw.title === undefined ? raw.memo || '' : raw.title;
  const legacyBody = raw.body === undefined ? (raw.title === undefined ? '' : raw.memo || '') : raw.body;
  return {
    id: raw.id || uid(`e-${raw.date}`),
    date: raw.date,
    title: legacyTitle || '',
    body: legacyBody || '',
    mood: raw.mood || '',
    weather: raw.weather || '',
    photos,
    tapeColor: TAPES.some((t) => t.id === raw.tapeColor) ? raw.tapeColor : null,
    fontStyle: FONTS.some((f) => f.id === raw.fontStyle) ? raw.fontStyle : null,
    createdAt: raw.createdAt || 0,
    updatedAt: raw.updatedAt || 0,
  };
}

const entryTape = (e) => tapeById(e.tapeColor || state.settings.tapeColor);
const entryFont = (e) => fontById(e.fontStyle || state.settings.fontStyle);
const entryThumb = (e) => (e.photos[0] && (e.photos[0].thumb || e.photos[0].src)) || '';
const questionFor = (date) => QUESTIONS[hashStr(date) % QUESTIONS.length];

function applySettings() {
  const s = state.settings;
  document.documentElement.style.setProperty('--title-scale', String(s.titleSize));
  document.documentElement.style.setProperty('--body-scale', String(s.bodySize));
}

// ---------------------------------------------------------------- init
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('SW', err));
}

async function init() {
  const t = new Date();
  $('#todayChip').textContent = `${t.getMonth() + 1}월 ${t.getDate()}일 ${WEEKDAYS[t.getDay()]}`;
  applySettings();

  bindTabbar();
  bindCalendar();
  bindDiary();
  bindReader();
  bindSettings();
  bindGlobal();

  try {
    const raw = await getAllEntries();
    state.entries = raw.map(normalizeEntry).filter(Boolean).sort(byDateCreated);
  } catch (e) {
    console.error(e);
    showToast('저장된 일기를 불러오지 못했어요');
  }
  renderAll();
  switchTab('calendar');
}

function renderAll() {
  renderCalendar();
  renderDiary();
  renderSettings();
}

async function refreshData() {
  const raw = await getAllEntries();
  state.entries = raw.map(normalizeEntry).filter(Boolean).sort(byDateCreated);
  renderAll();
  if (readerDate && !$('#reader').hidden) renderReader(readerDate);
}

// ---------------------------------------------------------------- tabs
function bindTabbar() {
  $$('#tabbar .tab').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));
  $('#fabToday').addEventListener('click', () => openEditor({ date: todayStr() }));
}

function switchTab(tab) {
  state.tab = tab;
  $$('.panel').forEach((p) => p.classList.toggle('active', p.dataset.panel === tab));
  $$('#tabbar .tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  $('#fabToday').classList.toggle('hidden', tab !== 'calendar');
  window.scrollTo(0, 0);
  if (tab === 'calendar') renderCalendar();
  if (tab === 'diary') renderDiary();
  if (tab === 'settings') renderSettings();
}

// ---------------------------------------------------------------- calendar
function bindCalendar() {
  $('#calPrev').addEventListener('click', () => shiftCalendarMonth(-1));
  $('#calNext').addEventListener('click', () => shiftCalendarMonth(1));
  $('#calMonthLabel').addEventListener('click', () => {
    const n = new Date();
    state.calYear = n.getFullYear();
    state.calMonth = n.getMonth();
    renderCalendar();
  });
  $('#calGrid').addEventListener('click', (ev) => {
    const cell = ev.target.closest('.day-cell');
    if (!cell) return;
    const date = cell.dataset.date;
    if (entriesByDate(date).length) openDay(date);
    else openEditor({ date });
  });
}

function shiftCalendarMonth(delta) {
  const d = new Date(state.calYear, state.calMonth + delta, 1);
  state.calYear = d.getFullYear();
  state.calMonth = d.getMonth();
  renderCalendar();
}

function renderCalendar() {
  const y = state.calYear;
  const m = state.calMonth;
  $('#calMonthLabel').innerHTML = `<span>${y}년</span> <strong>${m + 1}월</strong>`;
  const monthEntries = entriesInMonth(y, m);
  $('#calCount').textContent = `이달의 일기 ${monthEntries.length}편`;
  const filledDays = new Set(monthEntries.map((e) => e.date)).size;
  $('#calSummaryText').textContent = monthEntries.length
    ? `${filledDays}일의 하루가 모였어요`
    : '아직 비어 있어요 — 오늘 한 장 남겨볼까요?';

  const first = new Date(y, m, 1);
  const startDow = first.getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const prevDays = new Date(y, m, 0).getDate();
  const totalCells = Math.ceil((startDow + daysInMonth) / 7) * 7;
  const todayS = todayStr();

  const map = new Map();
  state.entries.forEach((e) => {
    if (!map.has(e.date)) map.set(e.date, []);
    map.get(e.date).push(e);
  });

  let html = '';
  for (let i = 0; i < totalCells; i++) {
    const dNum = i - startDow + 1;
    let date;
    let inMonth = true;
    let label;
    if (dNum < 1) {
      const pm = new Date(y, m - 1, 1);
      const dd = prevDays + dNum;
      date = `${pm.getFullYear()}-${pad2(pm.getMonth() + 1)}-${pad2(dd)}`;
      inMonth = false;
      label = dd;
    } else if (dNum > daysInMonth) {
      const nm = new Date(y, m + 1, 1);
      const dd = dNum - daysInMonth;
      date = `${nm.getFullYear()}-${pad2(nm.getMonth() + 1)}-${pad2(dd)}`;
      inMonth = false;
      label = dd;
    } else {
      date = `${y}-${pad2(m + 1)}-${pad2(dNum)}`;
      label = dNum;
    }
    const list = (map.get(date) || []).sort(byDateCreated);
    const main = list[list.length - 1];
    const thumb = main ? entryThumb(main) : '';
    const tape = main ? entryTape(main) : null;
    const dow = i % 7;
    const cls = ['day-cell'];
    if (!inMonth) cls.push('muted');
    if (date === todayS) cls.push('today');
    if (main) cls.push('has-entry');
    if (dow === 0) cls.push('sun');
    if (dow === 6) cls.push('sat');
    const rot = main ? tiltFor(main.id || date, 1.6).toFixed(1) : '0';
    html += `<button type="button" class="${cls.join(' ')}" data-date="${date}" style="${tape ? `--tape:${tape.css}` : ''}" aria-label="${esc(fmtDateKo(date))}${main ? ' 일기 있음' : ' 일기 쓰기'}">`;
    html += `<span class="dnum">${label}</span>`;
    if (main) {
      if (thumb) {
        html += `<span class="cell-tape" aria-hidden="true"></span>`;
        html += `<img class="cell-thumb" alt="" src="${thumb}" style="rotate: ${rot}deg">`;
      }
      if (list.length > 1) html += `<span class="cell-more">+${list.length - 1}</span>`;
    }
    html += '</button>';
  }
  $('#calGrid').innerHTML = html;
}

// ---------------------------------------------------------------- diary list
function bindDiary() {
  $('#diaryList').addEventListener('click', (ev) => {
    const item = ev.target.closest('.dl-item');
    if (item) openDay(item.dataset.date, { focusId: item.dataset.id });
    const go = ev.target.closest('#diaryGoCal');
    if (go) switchTab('calendar');
  });
}

function firstLine(text) {
  return String(text || '').split('\n').map((s) => s.trim()).filter(Boolean)[0] || '';
}

function renderDiary() {
  const list = [...state.entries].sort((a, b) => (a.date === b.date ? (b.createdAt || 0) - (a.createdAt || 0) : a.date < b.date ? 1 : -1));
  $('#diaryCount').textContent = `${list.length}편`;
  const body = $('#diaryList');
  if (!list.length) {
    body.innerHTML = `<div class="empty-state"><div class="big">📖</div><p>아직 일기장이 비어 있어요.<br>달력에서 오늘의 종이 일기를 남겨볼까요?</p><button type="button" class="btn btn-primary" id="diaryGoCal">달력으로 가기</button></div>`;
    return;
  }
  const groups = new Map();
  list.forEach((e) => {
    const key = e.date.slice(0, 7);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(e);
  });
  let html = '';
  for (const [key, items] of groups) {
    const [gy, gm] = key.split('-').map(Number);
    html += `<div class="dl-month"><h3>${gy}년 ${gm}월</h3><span>${items.length}편</span></div><div class="dl-list">`;
    for (const e of items) {
      const d = parseDateStr(e.date);
      const thumb = entryThumb(e);
      const tape = entryTape(e);
      const titleText = e.title || firstLine(e.body) || '제목 없는 하루';
      const excerpt = e.title ? e.body : e.body.split('\n').slice(1).join(' ').trim() || (e.photos.length ? '사진으로 남긴 하루' : '');
      const chip = [e.mood, e.weather].filter(Boolean).join(' ');
      html += `<button type="button" class="dl-item" data-date="${e.date}" data-id="${esc(e.id)}" style="--tape:${tape.css}">
        <div class="dl-thumb-wrap">
          ${thumb ? `<img class="dl-thumb" src="${thumb}" alt="" style="transform: rotate(${tiltFor(e.id, 1.8).toFixed(1)}deg)">` : '<div class="dl-thumb-empty">📄</div>'}
          ${thumb ? '<span class="dl-tape" aria-hidden="true"></span>' : ''}
        </div>
        <div class="dl-text">
          <span class="dl-day">${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEKDAYS[d.getDay()]}요일${chip ? ` · ${esc(chip)}` : ''}</span>
          <p class="dl-title">${esc(titleText)}</p>
          ${excerpt ? `<p class="dl-excerpt">${esc(excerpt)}</p>` : ''}
        </div>
      </button>`;
    }
    html += '</div>';
  }
  body.innerHTML = html;
}

// ---------------------------------------------------------------- reader (책처럼 읽는 하루)
function bindReader() {
  $('#readerBack').addEventListener('click', closeReader);
  $('#readerWrite').addEventListener('click', () => readerDate && openEditor({ date: readerDate }));
  $('#readerAdd').addEventListener('click', () => readerDate && openEditor({ date: readerDate }));
  $('#readerPages').addEventListener('click', async (ev) => {
    const btn = ev.target.closest('[data-p]');
    if (!btn) return;
    const entry = state.entries.find((x) => x.id === btn.dataset.id);
    if (!entry) return;
    if (btn.dataset.p === 'edit') {
      openEditor({ date: entry.date, entry });
      return;
    }
    if (btn.dataset.p === 'delete') {
      const ok = await openConfirm({
        title: '이 일기를 지울까요?',
        message: `${fmtShort(entry.date)}의 종이 일기 한 장을 지워요. 되돌릴 수 없어요.`,
        confirmText: '지우기',
        danger: true,
      });
      if (!ok) return;
      await deleteEntry(entry.id);
      await refreshData();
      if (!entriesByDate(readerDate).length) {
        closeReader();
        showToast('일기를 지웠어요');
      }
    }
  });
}

function paperHTML(e, idx, total) {
  const tape = entryTape(e);
  const font = entryFont(e);
  const photos = e.photos || [];
  const photoHTML = photos.length
    ? `<div class="paper-photos ${photos.length > 1 ? 'multi' : 'single'}">
        ${photos
          .map(
            (p, i) =>
              `<figure class="photo-card"><span class="tape" aria-hidden="true"></span><img src="${p.src}" alt="${esc(e.title || '일기 사진')} ${i + 1}"></figure>`
          )
          .join('')}
      </div>`
    : '';
  const chips = [e.mood, e.weather].filter(Boolean);
  const d = parseDateStr(e.date);
  return `<article class="paper" data-tape="${tape.id}" data-font="${font.id}" data-id="${esc(e.id)}" style="--tape:${tape.css}">
    <span class="page-tape" aria-hidden="true"></span>
    <div class="paper-top">
      <span class="paper-date">${fmtDot(e.date)} · ${WEEKDAYS[d.getDay()]}요일</span>
      ${chips.length ? `<span class="paper-chips">${chips.map((c) => `<span class="paper-chip" aria-label="기분·날씨">${esc(c)}</span>`).join('')}</span>` : ''}
    </div>
    ${e.title ? `<h2 class="paper-title">${esc(e.title)}</h2>` : ''}
    ${photoHTML}
    ${e.body ? `<div class="paper-body">${esc(e.body).replace(/\n/g, '<br>')}</div>` : ''}
    ${!e.title && !e.body && !photos.length ? '<p class="paper-empty">내용이 비어 있는 페이지예요</p>' : ''}
    <div class="paper-foot">
      <span class="paper-sign">— 제이의 종이 일기장</span>
      ${total > 1 ? `<span class="paper-page">${idx + 1} / ${total}</span>` : ''}
    </div>
    <div class="paper-actions">
      <button type="button" class="paper-act" data-p="edit" data-id="${esc(e.id)}">✏️ 수정</button>
      <button type="button" class="paper-act danger" data-p="delete" data-id="${esc(e.id)}">🗑 삭제</button>
    </div>
  </article>`;
}

function renderReader(date) {
  const d = parseDateStr(date);
  $('#readerDate').textContent = `${fmtShort(date)} ${WEEKDAYS[d.getDay()]}요일`;
  const list = entriesByDate(date);
  const pages = $('#readerPages');
  if (!list.length) {
    pages.innerHTML = `<article class="paper" data-font="${state.settings.fontStyle}" style="--tape:${tapeById(state.settings.tapeColor).css}">
      <span class="page-tape" aria-hidden="true"></span>
      <p class="paper-empty">이 날의 종이 일기가 아직 없어요.<br>오늘의 순간을 한 장 남겨 볼까요?</p>
    </article>`;
  } else {
    pages.innerHTML = list.map((e, i) => paperHTML(e, i, list.length)).join('');
  }
  $('#readerAdd').textContent = list.length ? '＋ 이 날에 하나 더 쓰기' : '＋ 이 날 일기 쓰기';
}

function openDay(date, { focusId } = {}) {
  readerDate = date;
  renderReader(date);
  $('#reader').hidden = false;
  document.body.classList.add('reader-open');
  const scroll = $('#readerScroll');
  scroll.scrollTop = 0;
  if (focusId) {
    requestAnimationFrame(() => {
      const el = $('#readerPages').querySelector(`[data-id="${focusId}"]`);
      if (el && scroll) scroll.scrollTop = Math.max(0, el.offsetTop - 12);
    });
  }
}

function closeReader() {
  $('#reader').hidden = true;
  document.body.classList.remove('reader-open');
  readerDate = null;
}

// ---------------------------------------------------------------- sheets
const sheetStack = [];

function openSheet(inner, { onClose, dismissible = true } = {}) {
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  const sheet = document.createElement('div');
  sheet.className = 'sheet';
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.innerHTML = inner;
  backdrop.appendChild(sheet);
  document.getElementById('sheetRoot').appendChild(backdrop);
  document.body.classList.add('sheet-open');
  requestAnimationFrame(() => backdrop.classList.add('show'));

  let closed = false;
  const api = {
    backdrop,
    sheet,
    root: sheet,
    close() {
      if (closed) return;
      closed = true;
      const idx = sheetStack.indexOf(api);
      if (idx >= 0) sheetStack.splice(idx, 1);
      backdrop.classList.remove('show');
      setTimeout(() => {
        backdrop.remove();
        if (!sheetStack.length) document.body.classList.remove('sheet-open');
      }, 240);
      if (onClose) onClose();
    },
  };
  backdrop.addEventListener('click', (ev) => {
    if (ev.target === backdrop && dismissible) api.close();
  });
  sheetStack.push(api);
  return api;
}

function closeActiveSheet() {
  const top = sheetStack[sheetStack.length - 1];
  if (top) top.close();
}

function openConfirm({ title, message, confirmText = '확인', cancelText = '취소', danger = false }) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (v) => {
      if (done) return;
      done = true;
      resolve(v);
    };
    const html = `
      <div class="sheet-handle"></div>
      <h2 class="sheet-title">${esc(title)}</h2>
      <p class="confirm-msg">${esc(message)}</p>
      <div class="confirm-actions">
        <button type="button" class="btn btn-soft" data-c="0">${esc(cancelText)}</button>
        <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-c="1">${esc(confirmText)}</button>
      </div>`;
    const s = openSheet(html, { onClose: () => finish(false) });
    s.root.addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-c]');
      if (!b) return;
      const v = b.dataset.c === '1';
      finish(v);
      s.close();
    });
  });
}

// ---------------------------------------------------------------- editor
let currentEditor = null;

function tapeChipsHTML(selected, attr) {
  return TAPES.map(
    (t) =>
      `<button type="button" class="tape-chip${t.id === selected ? ' active' : ''}" data-${attr}="${t.id}" aria-label="${t.label} 테이프" aria-pressed="${t.id === selected}"><span class="tape-swatch" style="--tape:${t.css}"></span><span>${t.label}</span></button>`
  ).join('');
}

function fontChipsHTML(selected, attr) {
  return FONTS.map(
    (f) =>
      `<button type="button" class="font-chip font-${f.id}${f.id === selected ? ' active' : ''}" data-${attr}="${f.id}" aria-pressed="${f.id === selected}">${f.sample}</button>`
  ).join('');
}

function weaveMemo(raw, date) {
  const parts = String(raw)
    .split(/[\n/]+/)
    .map((s) => s.replace(/^[\s\-•·*]+/, '').trim())
    .filter(Boolean)
    .slice(0, 7);
  if (!parts.length) return '';
  const sents = parts.map((p, i) => {
    let line = p.replace(/[.!?…~]+$/, '').trim();
    if (i === 0 && !/^(오늘|아침|점심|저녁|밤|새벽|오전|오후|어제)/.test(line)) line = `오늘은 ${line}`;
    if (/함$/.test(line)) line = line.replace(/함$/, '했어요');
    else if (/음$/.test(line)) line = line.replace(/음$/, '었어요');
    else if (!/(다|요|죠|네|까|지|라|냐)$/.test(line)) line = `${line}이었어요`;
    return `${line}.`;
  });
  const closing = CLOSINGS[hashStr(date) % CLOSINGS.length];
  return `${sents.join(' ')} ${closing}`;
}

function openEditor({ date, entry = null }) {
  const s0 = state.settings;
  const ed = {
    date,
    entry,
    photos: entry ? entry.photos.map((p) => ({ ...p })) : [],
    title: entry ? entry.title || '' : '',
    body: entry ? entry.body || '' : '',
    mood: entry ? entry.mood || '' : '',
    weather: entry ? entry.weather || '' : '',
    tapeColor: (entry && entry.tapeColor) || s0.tapeColor,
    fontStyle: (entry && entry.fontStyle) || s0.fontStyle,
    question: questionFor(date),
    sheet: null,
    busy: false,
  };
  currentEditor = ed;

  const sampleBtns = SAMPLE_META.map(
    (s) => `<button type="button" class="btn btn-ghost btn-sm" data-sample="${s.id}" title="샘플 사진 붙이기">${s.emoji} ${esc(s.label)}</button>`
  ).join('');
  const moodBtns = MOODS.map(
    (m) => `<button type="button" class="emoji-chip${ed.mood === m.e ? ' active' : ''}" data-mood="${m.e}" aria-label="기분 ${m.l}" aria-pressed="${ed.mood === m.e}">${m.e}</button>`
  ).join('');
  const weatherBtns = WEATHERS.map(
    (w) => `<button type="button" class="emoji-chip${ed.weather === w.e ? ' active' : ''}" data-weather="${w.e}" aria-label="날씨 ${w.l}" aria-pressed="${ed.weather === w.e}">${w.e}</button>`
  ).join('');

  const html = `
    <div class="sheet-handle"></div>
    <div class="sheet-head">
      <div>
        <h2 class="sheet-title">${entry ? '종이 일기 고치기' : '오늘의 종이 일기'}</h2>
        <p class="sheet-sub">${esc(fmtDateKo(date))}</p>
      </div>
      <button type="button" class="icon-btn" data-act="close" aria-label="닫기">✕</button>
    </div>

    <div class="ed-label">사진 <span class="ed-label-sub">원본 그대로 · 여러 장 붙이기</span><span class="ed-label-sub" id="edPhotoCount"></span></div>
    <div class="ed-photos" id="edPhotos"></div>
    <div class="ed-photo-btns">
      <input type="file" id="edFile" accept="image/*" multiple class="visually-hidden">
      <label class="btn btn-soft btn-sm" for="edFile">📷 사진 고르기</label>
      ${sampleBtns}
    </div>

    <div class="ed-label">마스킹 테이프</div>
    <div class="tape-row" id="edTapes">${tapeChipsHTML(ed.tapeColor, 'tape')}</div>

    <div class="ed-label">기분 · 날씨</div>
    <div class="emoji-row" id="edMoods">${moodBtns}</div>
    <div class="emoji-row" id="edWeathers" style="margin-top:6px">${weatherBtns}</div>

    <div class="ed-label">한 줄 제목</div>
    <input type="text" class="input" id="edTitle" maxlength="60" placeholder="오늘을 한 줄로 (비워도 돼요)" value="${esc(ed.title)}" autocomplete="off">

    <div class="ed-label">오늘의 질문 <span class="ed-label-sub">답이 떠오르면 본문에 적어 보세요</span></div>
    <p class="ed-question" id="edQuestion">${esc(ed.question)}</p>

    <div class="ed-label">자유 일기</div>
    <textarea class="input textarea" id="edBody" rows="5" placeholder="오늘 있었던 일, 마음에 남은 장면을 편하게 적어 보세요">${esc(ed.body)}</textarea>

    <div class="memo-box">
      <div class="ed-label">메모로 모아 쓰기 <span class="ed-label-sub">한 줄씩 툭툭 적고 버튼을 누르면 일기 문단이 돼요</span></div>
      <textarea class="input textarea memo-drafts" id="edDrafts" rows="3" placeholder="예)&#10;아침에 커피가 유난히 맛있었다&#10;점심에 오랜만에 산책했다"></textarea>
      <button type="button" class="btn btn-accent btn-sm btn-block" id="edWeave">🪄 일기 문단으로 엮기</button>
    </div>

    <div class="ed-label">글꼴</div>
    <div class="font-row" id="edFonts">${fontChipsHTML(ed.fontStyle, 'font')}</div>
    <div class="ed-error" id="edError" hidden></div>

    <div class="sheet-actions">
      <button type="button" class="btn btn-soft" data-act="close">취소</button>
      <button type="button" class="btn btn-primary btn-save" id="edSave">${entry ? '수정 저장' : '종이에 붙이기'}</button>
    </div>`;

  const s = openSheet(html, {
    onClose: () => {
      if (currentEditor === ed) currentEditor = null;
    },
  });
  ed.sheet = s;
  const root = s.root;

  const setError = (msg) => {
    const el = root.querySelector('#edError');
    if (!el) return;
    if (!msg) {
      el.hidden = true;
      el.textContent = '';
    } else {
      el.hidden = false;
      el.textContent = msg;
    }
  };

  const renderPhotos = () => {
    const wrap = root.querySelector('#edPhotos');
    if (!wrap) return;
    wrap.innerHTML = ed.photos
      .map(
        (p, i) =>
          `<div class="ed-photo"><img src="${p.thumb || p.src}" alt="붙인 사진 ${i + 1}"><button type="button" class="ed-photo-remove" data-remove-photo="${i}" aria-label="사진 빼기">✕</button></div>`
      )
      .join('');
    const cnt = root.querySelector('#edPhotoCount');
    if (cnt) cnt.textContent = ed.photos.length ? `${ed.photos.length}장` : '';
  };
  renderPhotos();

  const syncUI = () => {
    root.querySelectorAll('[data-tape]').forEach((b) => {
      const on = b.dataset.tape === ed.tapeColor;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    root.querySelectorAll('[data-font]').forEach((b) => {
      const on = b.dataset.font === ed.fontStyle;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    root.querySelectorAll('[data-mood]').forEach((b) => {
      const on = b.dataset.mood === ed.mood;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
    root.querySelectorAll('[data-weather]').forEach((b) => {
      const on = b.dataset.weather === ed.weather;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    });
  };

  const handleFiles = async (files) => {
    const list = [...files].slice(0, Math.max(0, MAX_PHOTOS - ed.photos.length));
    if (!list.length) {
      showToast(`사진은 최대 ${MAX_PHOTOS}장까지 붙일 수 있어요`);
      return;
    }
    for (const f of list) {
      try {
        const p = await photoFromFile(f);
        if (currentEditor !== ed) return;
        ed.photos.push(p);
      } catch (e) {
        console.error(e);
        showToast('사진을 불러오지 못했어요. 다른 사진으로 다시 골라 주세요');
      }
    }
    if (currentEditor === ed) {
      renderPhotos();
      setError('');
    }
  };

  const addSample = (kind) => {
    if (ed.photos.length >= MAX_PHOTOS) {
      showToast(`사진은 최대 ${MAX_PHOTOS}장까지 붙일 수 있어요`);
      return;
    }
    const meta = SAMPLE_META.find((x) => x.id === kind);
    try {
      ed.photos.push(canvasToPhoto(getSampleCanvas(kind)));
      renderPhotos();
      setError('');
      showToast(`${meta ? `${meta.emoji} ${meta.label}` : '샘플'} 사진을 붙였어요`);
    } catch (e) {
      console.error(e);
      showToast('샘플 사진을 만들지 못했어요');
    }
  };

  const weave = () => {
    const drafts = root.querySelector('#edDrafts');
    const raw = drafts.value;
    if (!raw.trim()) {
      showToast('먼저 메모를 한 줄씩 적어 주세요');
      drafts.focus();
      return;
    }
    const text = weaveMemo(raw, ed.date);
    const bodyEl = root.querySelector('#edBody');
    const titleEl = root.querySelector('#edTitle');
    ed.body = ed.body.trim() ? `${ed.body.trim()}\n${text}` : text;
    bodyEl.value = ed.body;
    if (!ed.title.trim()) {
      const first = raw
        .split(/[\n/]+/)
        .map((x) => x.trim())
        .filter(Boolean)[0]
        .replace(/[.!?…~]+$/, '')
        .slice(0, 24);
      ed.title = first;
      titleEl.value = first;
    }
    drafts.value = '';
    showToast('메모를 한 편의 일기 문단으로 엮었어요 ✍️');
    bodyEl.focus();
  };

  const saveEditor = async () => {
    if (ed.busy) return;
    ed.title = root.querySelector('#edTitle').value.trim().slice(0, 60);
    ed.body = root.querySelector('#edBody').value.trim();
    if (!ed.photos.length && !ed.title && !ed.body) {
      setError('사진이나 글을 하나는 남겨 주세요');
      return;
    }
    ed.busy = true;
    const prev = ed.entry;
    const ts = Date.now();
    const entry = {
      id: prev ? prev.id : uid(`e-${ed.date}`),
      date: ed.date,
      title: ed.title,
      body: ed.body,
      mood: ed.mood,
      weather: ed.weather,
      photos: ed.photos.map((p) => ({ src: p.src, thumb: p.thumb || p.src, w: p.w || 0, h: p.h || 0 })),
      tapeColor: ed.tapeColor,
      fontStyle: ed.fontStyle,
      createdAt: prev ? prev.createdAt || ts : ts,
      updatedAt: ts,
    };
    try {
      await putEntry(entry);
      const y = Number(entry.date.slice(0, 4));
      const m = Number(entry.date.slice(5, 7)) - 1;
      state.calYear = y;
      state.calMonth = m;
      const readerOpenForDate = !$('#reader').hidden && readerDate === entry.date;
      s.close();
      await refreshData();
      if (!readerOpenForDate) openDay(entry.date, { focusId: entry.id });
      showToast(prev ? '종이 일기를 고쳤어요 ✏️' : '종이 일기에 붙였어요 📎');
    } catch (err) {
      console.error(err);
      ed.busy = false;
      setError('저장하지 못했어요 · ' + (err.message || err));
    }
  };

  // --- events
  root.addEventListener('click', (ev) => {
    const actBtn = ev.target.closest('[data-act]');
    if (actBtn && actBtn.dataset.act === 'close') {
      s.close();
      return;
    }
    const rm = ev.target.closest('[data-remove-photo]');
    if (rm) {
      const i = Number(rm.dataset.removePhoto);
      if (Number.isInteger(i)) {
        ed.photos.splice(i, 1);
        renderPhotos();
      }
      return;
    }
    const sampleBtn = ev.target.closest('[data-sample]');
    if (sampleBtn) {
      addSample(sampleBtn.dataset.sample);
      return;
    }
    const tapeBtn = ev.target.closest('[data-tape]');
    if (tapeBtn) {
      ed.tapeColor = tapeBtn.dataset.tape;
      syncUI();
      return;
    }
    const fontBtn = ev.target.closest('[data-font]');
    if (fontBtn) {
      ed.fontStyle = fontBtn.dataset.font;
      syncUI();
      return;
    }
    const moodBtn = ev.target.closest('[data-mood]');
    if (moodBtn) {
      ed.mood = ed.mood === moodBtn.dataset.mood ? '' : moodBtn.dataset.mood;
      syncUI();
      return;
    }
    const weatherBtn = ev.target.closest('[data-weather]');
    if (weatherBtn) {
      ed.weather = ed.weather === weatherBtn.dataset.weather ? '' : weatherBtn.dataset.weather;
      syncUI();
      return;
    }
    if (ev.target.closest('#edWeave')) {
      weave();
      return;
    }
    if (ev.target.closest('#edSave')) {
      saveEditor();
    }
  });

  root.querySelector('#edFile').addEventListener('change', (ev) => {
    const files = ev.target.files ? [...ev.target.files] : [];
    ev.target.value = '';
    if (files.length) handleFiles(files);
  });
  root.querySelector('#edTitle').addEventListener('input', (ev) => {
    ed.title = ev.target.value;
    setError('');
  });
  root.querySelector('#edBody').addEventListener('input', (ev) => {
    ed.body = ev.target.value;
    setError('');
  });

  return ed;
}

// ---------------------------------------------------------------- settings
const saveSettingsDebounced = debounce(() => saveSettings(), 200);

function bindSettings() {
  $('#setFonts').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-sfont]');
    if (!b) return;
    state.settings.fontStyle = b.dataset.sfont;
    saveSettings();
    applySettings();
    renderSettings();
    showToast(`기본 글꼴을 ${fontById(b.dataset.sfont).label}(으)로 바꿨어요`);
  });
  $('#setTapes').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-stape]');
    if (!b) return;
    state.settings.tapeColor = b.dataset.stape;
    saveSettings();
    renderSettings();
    showToast(`기본 테이프를 ${tapeById(b.dataset.stape).label}(으)로 바꿨어요 🎀`);
  });
  $('#setTitleSize').addEventListener('input', (ev) => {
    state.settings.titleSize = Number(ev.target.value) || 1;
    applySettings();
    saveSettingsDebounced();
    $('#setTitleSizeVal').textContent = `${Math.round(state.settings.titleSize * 100)}%`;
  });
  $('#setBodySize').addEventListener('input', (ev) => {
    state.settings.bodySize = Number(ev.target.value) || 1;
    applySettings();
    saveSettingsDebounced();
    $('#setBodySizeVal').textContent = `${Math.round(state.settings.bodySize * 100)}%`;
  });
  $('#exportBtn').addEventListener('click', exportJSON);
  $('#importBtn').addEventListener('click', () => $('#importFile').click());
  $('#importFile').addEventListener('change', handleImportFile);
  $('#fillSamplesBtn').addEventListener('click', fillSamples);
  $('#resetBtn').addEventListener('click', resetAll);
}

function renderSettings() {
  const s = state.settings;
  const setFonts = $('#setFonts');
  if (setFonts) setFonts.innerHTML = fontChipsHTML(s.fontStyle, 'sfont');
  const setTapes = $('#setTapes');
  if (setTapes) setTapes.innerHTML = tapeChipsHTML(s.tapeColor, 'stape');
  const ts = $('#setTitleSize');
  const bs = $('#setBodySize');
  if (ts && document.activeElement !== ts) ts.value = s.titleSize;
  if (bs && document.activeElement !== bs) bs.value = s.bodySize;
  const tsv = $('#setTitleSizeVal');
  const bsv = $('#setBodySizeVal');
  if (tsv) tsv.textContent = `${Math.round(s.titleSize * 100)}%`;
  if (bsv) bsv.textContent = `${Math.round(s.bodySize * 100)}%`;
  const bytes = new Blob([JSON.stringify(state.entries)]).size;
  const kb = bytes / 1024;
  const info = $('#storageInfo');
  if (info) info.textContent = `저장된 일기 ${state.entries.length}편 · 약 ${kb < 1000 ? `${Math.max(1, Math.round(kb))}KB` : `${(kb / 1024).toFixed(1)}MB`}`;
}

function exportJSON() {
  const payload = { app: 'jei-mote', schema: 2, version: 2, exportedAt: new Date().toISOString(), entries: state.entries };
  const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
  downloadBlob(blob, `jei-mote-backup-${todayStr()}.json`);
  showToast(`종이 일기 ${state.entries.length}편을 내보냈어요`);
}

async function handleImportFile(ev) {
  const file = ev.target.files && ev.target.files[0];
  ev.target.value = '';
  if (!file) return;
  try {
    const text = await file.text();
    const json = JSON.parse(text);
    const raw = Array.isArray(json) ? json : json && Array.isArray(json.entries) ? json.entries : null;
    if (!raw) throw new Error('jei-mote 백업 JSON 형식이 아니에요');
    const valid = raw.map(normalizeEntry).filter((e) => e && e.id && e.date);
    if (!valid.length) throw new Error('가져올 일기가 없어요');
    const merged = new Map(state.entries.map((e) => [e.id, e]));
    let added = 0;
    let updated = 0;
    valid.forEach((e) => {
      const prev = merged.get(e.id);
      if (!prev) {
        merged.set(e.id, e);
        added++;
      } else if ((e.updatedAt || 0) >= (prev.updatedAt || 0)) {
        merged.set(e.id, e);
        updated++;
      }
    });
    await bulkPutEntries([...merged.values()]);
    await refreshData();
    showToast(`일기 ${added + updated}편을 가져왔어요 (새로 ${added} · 갱신 ${updated})`);
  } catch (e) {
    console.error(e);
    showToast('가져오지 못했어요 · ' + (e.message || 'JSON 파일을 확인해 주세요'));
  }
}

const SAMPLE_DRAFTS = [
  {
    offset: 0,
    kind: 'sunset',
    title: '노을이 번진 저녁',
    mood: '😌',
    weather: '🌙',
    tapeColor: 'rose',
    fontStyle: 'serif',
    body: '퇴근길에 하늘이 분홍빛으로 물들었다. 오늘은 아무것도 못 한 것 같았는데, 이 노을 한 장면은 마음에 오래 남을 것 같다. 내일은 조금 더 여유 있게 걸어 봐야지.',
  },
  {
    offset: -2,
    kind: 'flowers',
    title: '꽃 한 다발 들고 집에 오는 길',
    mood: '🥰',
    weather: '☀️',
    tapeColor: 'sage',
    fontStyle: 'hand',
    body: '지나가다 꽃집 앞에서 발이 멈췄다. 별 이유 없이 한 다발 샀는데 집에 오는 내내 기분이 좋았다. 꽃병에 꽂아 두니 방이 조금 환해진 느낌.',
  },
  {
    offset: -5,
    kind: 'cat',
    title: '계단참의 치즈냥',
    mood: '😊',
    weather: '⛅',
    tapeColor: 'mustard',
    fontStyle: 'sans',
    body: '퇴근길 계단참에 치즈냥이 앉아 있었다. 오늘도 쿨하게 한 번 쳐다보고 지나갔지만, 그 눈빛 덕분에 피곤함이 조금 풀렸다.',
  },
  {
    offset: -9,
    kind: 'sunset',
    title: '바다 색이 사탕 같던 날',
    mood: '🤩',
    weather: '☀️',
    tapeColor: 'sky',
    fontStyle: 'serif',
    body: '바다 색이 사탕 같았다. 파도 소리를 한참 듣다가 집에 갔다. 사진으로 담으면 절반만 남는 게 아쉽지만, 그래도 이 한 장이면 충분하다.',
  },
  {
    offset: -13,
    kind: 'flowers',
    title: '주말 아침 꽃시장 구경',
    mood: '😌',
    weather: '⛅',
    tapeColor: 'lavender',
    fontStyle: 'hand',
    body: '주말 아침 일찍 꽃시장에 다녀왔다. 사람도 꽃도 많아서 구경만 해도 즐거웠다. 다음엔 물뿌리개도 하나 사 와야지.',
  },
  {
    offset: -18,
    kind: 'cat',
    title: '동네 대장 고양이',
    mood: '😐',
    weather: '🌫️',
    tapeColor: 'cream',
    fontStyle: 'sans',
    body: '동네 대장 고양이를 만났다. 오늘도 아무 일도 없었다는 듯 앉아 있었다. 별일 없어도 괜찮은 하루였다.',
  },
];

async function fillSamples() {
  const base = new Date();
  const entries = [];
  for (let i = 0; i < SAMPLE_DRAFTS.length; i++) {
    const d = SAMPLE_DRAFTS[i];
    const dt = new Date(base.getFullYear(), base.getMonth(), base.getDate() + d.offset);
    const date = toDateStr(dt);
    const id = `sample2-${date}-${d.kind}`;
    if (state.entries.some((e) => e.date === date)) continue; // 이미 일기가 있는 날은 건드리지 않아요
    const photo = canvasToPhoto(getSampleCanvas(d.kind));
    entries.push({
      id,
      date,
      title: d.title,
      body: d.body,
      mood: d.mood,
      weather: d.weather,
      photos: [photo],
      tapeColor: d.tapeColor,
      fontStyle: d.fontStyle,
      createdAt: Date.now() + i,
      updatedAt: Date.now() + i,
      sample: true,
    });
  }
  if (!entries.length) {
    showToast('샘플 일기는 이미 채워져 있어요');
    return;
  }
  await bulkPutEntries(entries);
  state.calYear = base.getFullYear();
  state.calMonth = base.getMonth();
  await refreshData();
  showToast(`샘플 종이 일기 ${entries.length}편을 채웠어요 📖`);
}

async function resetAll() {
  const ok = await openConfirm({
    title: '모든 일기를 지울까요?',
    message: '이 기기에 저장된 종이 일기와 사진이 모두 사라져요. 되돌릴 수 없어요. (먼저 JSON 내보내기로 백업할 수 있어요)',
    confirmText: '전부 지우기',
    danger: true,
  });
  if (!ok) return;
  await clearAllEntries();
  await refreshData();
  showToast('모든 일기를 지웠어요');
}

// ---------------------------------------------------------------- global
function bindGlobal() {
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    if (sheetStack.length) closeActiveSheet();
    else if (readerDate) closeReader();
  });
}

init();
