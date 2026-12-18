// jei-mote — 제이의 그림일기 · 메인 앱

import {
  $,
  $$,
  esc,
  pad2,
  toDateStr,
  parseDateStr,
  todayStr,
  WEEKDAYS,
  fmtDateKo,
  fmtShort,
  fmtDot,
  tiltFor,
  debounce,
  downloadBlob,
  loadImage,
  canvasToDataURL,
  canvasToBlob,
  toSquareCanvas,
  showToast,
} from './util.js';
import { getAllEntries, putEntry, deleteEntry, clearAllEntries, bulkPutEntries } from './db.js';
import { SAMPLE_META, SAMPLE_MEMOS, getSampleCanvas } from './samples.js';
import { FILTERS, FILTER_NAME, applyFilter, FILTER_SIZE } from './filters.js';
import { FRAMES, FRAME_NAME, composeSticker, makeThumbCanvas } from './sticker.js';
import { THEMES, POSTER_TYPES, defaultTitle, renderPoster } from './maker.js';
import { getAISettings, saveAISettings, AI_PROVIDERS, aiTransform } from './ai.js';

// ---------------------------------------------------------------- state
const today = new Date();
const state = {
  tab: 'calendar',
  entries: [],
  calYear: today.getFullYear(),
  calMonth: today.getMonth(),
  galYear: today.getFullYear(),
  galView: 'grid',
  maker: {
    type: 'calendar',
    themeId: 'cream',
    title: '',
    titleTouched: false,
    year: today.getFullYear(),
    month: today.getMonth(),
  },
};
state.maker.title = defaultTitle('calendar', state.maker.year, state.maker.month);
window.__jeiMote = state;

const byDateCreated = (a, b) => (a.date === b.date ? (a.createdAt || 0) - (b.createdAt || 0) : a.date < b.date ? -1 : 1);
const entriesByDate = (date) => state.entries.filter((e) => e.date === date).sort(byDateCreated);
const entriesInMonth = (y, m) => state.entries.filter((e) => e.date.startsWith(`${y}-${pad2(m + 1)}-`));
const entriesInYear = (y) => state.entries.filter((e) => e.date.startsWith(`${y}-`));

// ---------------------------------------------------------------- init
async function init() {
  const t = new Date();
  $('#todayChip').textContent = `${t.getMonth() + 1}월 ${t.getDate()}일 ${WEEKDAYS[t.getDay()]}`;

  bindTabbar();
  bindCalendar();
  bindGallery();
  bindMaker();
  bindSettings();
  bindGlobal();

  try {
    state.entries = (await getAllEntries()).sort(byDateCreated);
  } catch (e) {
    console.error(e);
    showToast('저장된 그림일기를 불러오지 못했어요');
  }
  renderAll();
  switchTab('calendar');

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => console.warn('SW', err));
    });
  }
}

function renderAll() {
  renderCalendar();
  renderGallery();
  renderSettings();
  if (state.tab === 'maker') {
    renderMakerControls();
    scheduleMakerPreview();
  }
}

async function refreshData() {
  state.entries = (await getAllEntries()).sort(byDateCreated);
  renderAll();
}

// ---------------------------------------------------------------- tabs
function bindTabbar() {
  $$('#tabbar .tab').forEach((b) => b.addEventListener('click', () => switchTab(b.dataset.tab)));
}

function switchTab(tab) {
  state.tab = tab;
  $$('.panel').forEach((p) => p.classList.toggle('active', p.dataset.panel === tab));
  $$('#tabbar .tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  $('#fabToday').classList.toggle('hidden', tab !== 'calendar');
  window.scrollTo(0, 0);
  if (tab === 'calendar') renderCalendar();
  if (tab === 'gallery') renderGallery();
  if (tab === 'maker') {
    renderMakerControls();
    scheduleMakerPreview();
  }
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
    handleDayClick(cell.dataset.date);
  });
  $('#fabToday').addEventListener('click', () => openEditor({ date: todayStr() }));
}

function shiftCalendarMonth(delta) {
  const d = new Date(state.calYear, state.calMonth + delta, 1);
  state.calYear = d.getFullYear();
  state.calMonth = d.getMonth();
  renderCalendar();
}

function handleDayClick(date) {
  if (entriesByDate(date).length) openDetailSheet(date);
  else openEditor({ date });
}

function renderCalendar() {
  const y = state.calYear;
  const m = state.calMonth;
  $('#calMonthLabel').innerHTML = `<span>${y}년</span> <strong>${m + 1}월</strong>`;
  const monthEntries = entriesInMonth(y, m);
  $('#calCount').textContent = `이달의 스티커 ${monthEntries.length}개`;
  const filledDays = new Set(monthEntries.map((e) => e.date)).size;
  $('#calSummaryText').textContent = monthEntries.length
    ? `${filledDays}일의 순간이 모였어요`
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
    const dow = i % 7;
    const cls = ['day-cell'];
    if (!inMonth) cls.push('muted');
    if (date === todayS) cls.push('today');
    if (main) cls.push('has-entry');
    if (dow === 0) cls.push('sun');
    if (dow === 6) cls.push('sat');
    const rot = main ? tiltFor(main.id || date, 4).toFixed(1) : '0';
    html += `<button type="button" class="${cls.join(' ')}" data-date="${date}" aria-label="${esc(fmtDateKo(date))}${main ? ' 그림일기 있음' : ' 그림일기 쓰기'}">`;
    html += `<span class="dnum">${label}</span>`;
    if (main) {
      html += `<img class="cell-sticker" alt="" src="${main.thumb || main.sticker}" style="transform: rotate(${rot}deg)">`;
    }
    if (list.length > 1) html += `<span class="cell-more">+${list.length - 1}</span>`;
    html += '</button>';
  }
  $('#calGrid').innerHTML = html;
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

// ---------------------------------------------------------------- detail
function openDetailSheet(date) {
  const list = entriesByDate(date);
  if (!list.length) {
    openEditor({ date });
    return;
  }
  const cards = list
    .map(
      (e) => `
    <article class="detail-card" data-id="${esc(e.id)}">
      <div class="detail-sticker-wrap"><img class="detail-sticker" src="${e.sticker}" alt="${esc(e.memo || '그림일기 스티커')}"></div>
      ${e.memo ? `<p class="detail-memo">“${esc(e.memo)}”</p>` : '<p class="detail-memo empty">메모 없이 남긴 그림이에요</p>'}
      <div class="detail-tags">
        <span class="tag">${esc(FILTER_NAME[e.filter] || '손그림')}</span>
        <span class="tag">${esc(FRAME_NAME[e.frame] || '스티커')}</span>
        <span class="tag">${esc(fmtDot(e.date))}</span>
      </div>
      <div class="detail-actions">
        <button type="button" class="btn btn-soft btn-sm" data-act="save">이미지 저장</button>
        <button type="button" class="btn btn-soft btn-sm" data-act="edit">수정</button>
        <button type="button" class="btn btn-danger-soft btn-sm" data-act="delete">삭제</button>
      </div>
    </article>`
    )
    .join('');

  const html = `
    <div class="sheet-handle"></div>
    <div class="sheet-head">
      <div>
        <h2 class="sheet-title">${esc(fmtDateKo(date))}</h2>
        <p class="sheet-sub">그림일기 ${list.length}장</p>
      </div>
      <button type="button" class="icon-btn" data-act="close" aria-label="닫기">✕</button>
    </div>
    <div class="detail-list">${cards}</div>
    <button type="button" class="btn btn-primary btn-block" data-act="add">＋ 이 날에 하나 더 그리기</button>`;

  const s = openSheet(html);
  s.root.addEventListener('click', async (ev) => {
    const btn = ev.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    if (act === 'close') {
      s.close();
      return;
    }
    if (act === 'add') {
      s.close();
      openEditor({ date });
      return;
    }
    const card = btn.closest('.detail-card');
    const entry = state.entries.find((x) => x.id === (card && card.dataset.id));
    if (!entry) return;
    if (act === 'edit') {
      s.close();
      openEditor({ date, entry });
      return;
    }
    if (act === 'save') {
      await saveEntryImage(entry);
      return;
    }
    if (act === 'delete') {
      const ok = await openConfirm({
        title: '그림일기를 지울까요?',
        message: `${fmtShort(entry.date)}의 그림일기 한 장을 지워요. 되돌릴 수 없어요.`,
        confirmText: '지우기',
        danger: true,
      });
      if (!ok) return;
      await deleteEntry(entry.id);
      await refreshData();
      const rest = entriesByDate(date);
      s.close();
      if (rest.length) openDetailSheet(date);
      showToast('그림일기를 지웠어요');
    }
  });
}

async function saveEntryImage(entry) {
  try {
    const img = await loadImage(entry.sticker);
    const c = document.createElement('canvas');
    c.width = 780;
    c.height = 780;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#FAF7F2';
    ctx.fillRect(0, 0, 780, 780);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 30, 30, 720, 720);
    const blob = await canvasToBlob(c, 'image/png');
    downloadBlob(blob, `jei-mote-${entry.date}.png`);
    showToast('스티커 이미지를 저장했어요 💾');
  } catch (e) {
    console.error(e);
    showToast('이미지를 저장하지 못했어요');
  }
}

// ---------------------------------------------------------------- editor
let currentEditor = null;

function openEditor({ date, entry = null }) {
  const ai = getAISettings();
  const ed = {
    date,
    entryId: entry ? entry.id : null,
    entry: entry || null,
    sourceCanvas: null,
    sourceDataURL: entry ? entry.photo || entry.sticker || null : null,
    filteredCanvas: null,
    filter: entry ? entry.filter || 'pencil' : 'pencil',
    isAI: entry ? entry.filter === 'ai' : false,
    frame: entry ? entry.frame || 'circle' : 'circle',
    border: entry ? Number(entry.border ?? 18) : 18,
    bg: entry ? entry.bg || 'transparent' : 'transparent',
    memo: entry ? entry.memo || '' : '',
    composed: null,
    busy: false,
    sheet: null,
  };
  currentEditor = ed;

  const sampleChips = SAMPLE_META.map(
    (s) => `<button type="button" class="sample-chip" data-sample="${s.id}"><span>${s.emoji}</span>${esc(s.label)}</button>`
  ).join('');
  const filterCards = FILTERS.map(
    (f) =>
      `<button type="button" class="filter-card" data-filter="${f.id}"><span class="filter-emoji">${f.emoji}</span><span class="filter-name">${f.short}</span><span class="filter-desc">${f.desc}</span></button>`
  ).join('');
  const frameChips = FRAMES.map(
    (f) => `<button type="button" class="chip" data-frame="${f.id}"><span>${f.emoji}</span>${f.label}</button>`
  ).join('');

  const html = `
    <div class="sheet-handle"></div>
    <div class="sheet-head">
      <div>
        <h2 class="sheet-title">${entry ? '그림일기 고치기' : '그림일기 쓰기'}</h2>
        <p class="sheet-sub">${esc(fmtDateKo(date))}</p>
      </div>
      <button type="button" class="icon-btn" data-act="close" aria-label="닫기">✕</button>
    </div>

    <input type="file" id="edFile" accept="image/*" class="visually-hidden">

    <div class="editor-photo-empty" id="edPhotoEmpty">
      <p class="ed-step" style="margin-top:4px">1 · 사진 한 장을 골라 주세요</p>
      <label class="photo-drop" for="edFile">
        <span class="photo-drop-emoji">📷</span>
        <strong>사진 고르기</strong>
        <small>카메라로 찍거나 앨범에서 선택</small>
      </label>
      <p class="ed-or">또는 샘플 사진으로 바로 체험</p>
      <div class="sample-row" id="edSamples">${sampleChips}</div>
    </div>

    <div class="editor-body" id="edBody" hidden>
      <div class="ed-photo-bar">
        <img id="edSourceThumb" class="ed-source-thumb" alt="원본 사진">
        <div class="ed-photo-meta">
          <strong id="edPhotoLabel">사진 준비 완료</strong>
          <span>스티커 모양과 테두리는 아래에서 바꿀 수 있어요</span>
        </div>
        <label class="btn btn-soft btn-sm" for="edFile">사진 바꾸기</label>
      </div>

      <p class="ed-step">2 · 손그림 스타일 (API 키 없이 바로!)</p>
      <div class="filter-grid" id="edFilters">${filterCards}</div>
      <div class="ai-row" id="edAiRow" ${ai.enabled ? '' : 'hidden'}>
        <button type="button" class="btn btn-ai btn-sm" id="edAiBtn">✨ AI 손그림 변환</button>
        <span class="ai-note" id="edAiNote"></span>
      </div>

      <p class="ed-step">3 · 스티커 오려내기</p>
      <div class="preview-stage">
        <span class="preview-badge" id="edPreviewBadge" hidden>✨ AI 손그림</span>
        <canvas id="edPreview" width="720" height="720" aria-label="스티커 미리보기"></canvas>
      </div>

      <div class="field-label">프레임</div>
      <div class="chip-row" id="edFrames">${frameChips}</div>

      <div class="slider-row">
        <label for="edBorder">흰 테두리</label>
        <input type="range" id="edBorder" min="0" max="36" step="2" value="${ed.border}">
        <span class="slider-val" id="edBorderVal">${ed.border}px</span>
      </div>

      <div class="field-label">스티커 배경</div>
      <div class="seg" id="edBgSeg">
        <button type="button" data-bg="transparent">투명 (오려내기)</button>
        <button type="button" data-bg="cream">크림색 종이</button>
      </div>

      <p class="ed-step">4 · 한 줄 메모</p>
      <input type="text" class="input memo-input" id="edMemo" maxlength="60" placeholder="오늘의 한 장면을 한 줄로 남겨보세요" value="${esc(ed.memo)}" autocomplete="off">
      <div class="ed-error" id="edError" hidden></div>

      <div class="sheet-actions">
        <button type="button" class="btn btn-soft" data-act="close">취소</button>
        <button type="button" class="btn btn-primary btn-save" id="edSave">${entry ? '수정 저장하기 🖍️' : '일기 저장하기 🖍️'}</button>
      </div>
    </div>`;

  const s = openSheet(html, {
    onClose: () => {
      if (currentEditor === ed) currentEditor = null;
    },
  });
  ed.sheet = s;
  const root = s.root;

  const showEditorBody = (label) => {
    root.querySelector('#edPhotoEmpty').hidden = true;
    root.querySelector('#edBody').hidden = false;
    const thumb = root.querySelector('#edSourceThumb');
    if (ed.sourceDataURL) thumb.src = ed.sourceDataURL;
    root.querySelector('#edPhotoLabel').textContent = label || '사진 준비 완료';
  };
  ed.showEditorBody = showEditorBody;

  const setError = (msg) => {
    const el = root.querySelector('#edError');
    if (!msg) {
      el.hidden = true;
      el.textContent = '';
    } else {
      el.hidden = false;
      el.textContent = msg;
    }
  };
  ed.setError = setError;

  const syncUI = () => {
    root.querySelectorAll('.filter-card').forEach((b) => b.classList.toggle('active', !ed.isAI && b.dataset.filter === ed.filter));
    root.querySelectorAll('[data-frame]').forEach((b) => b.classList.toggle('active', b.dataset.frame === ed.frame));
    root.querySelectorAll('#edBgSeg button').forEach((b) => b.classList.toggle('active', b.dataset.bg === ed.bg));
    const bv = root.querySelector('#edBorderVal');
    if (bv) bv.textContent = `${ed.border}px`;
    const br = root.querySelector('#edBorder');
    if (br && Number(br.value) !== ed.border) br.value = ed.border;
    const badge = root.querySelector('#edPreviewBadge');
    if (badge) badge.hidden = !ed.isAI;
    const note = root.querySelector('#edAiNote');
    if (note) {
      const cur = getAISettings();
      if (ed.isAI) {
        note.textContent = '✨ AI가 그린 결과를 보여주고 있어요';
        note.classList.remove('error');
      } else if (cur.key) {
        note.textContent = '현재 고른 스타일로 AI가 다시 그려줘요';
        note.classList.remove('error');
      } else {
        note.textContent = '설정 탭에서 API 키를 먼저 저장해 주세요';
        note.classList.add('error');
      }
    }
  };
  ed.syncUI = syncUI;

  const renderStickerPreview = () => {
    if (!ed.filteredCanvas) return;
    const label = `${Number(ed.date.slice(5, 7))}.${Number(ed.date.slice(8, 10))}`;
    ed.composed = composeSticker(ed.filteredCanvas, { frame: ed.frame, border: ed.border, bg: ed.bg, label });
    const prev = root.querySelector('#edPreview');
    const pctx = prev.getContext('2d');
    pctx.clearRect(0, 0, prev.width, prev.height);
    pctx.drawImage(ed.composed, 0, 0, prev.width, prev.height);
  };
  ed.renderStickerPreview = renderStickerPreview;

  const runCanvasFilter = () => {
    if (!ed.sourceCanvas) return;
    ed.isAI = false;
    ed.filteredCanvas = applyFilter(ed.sourceCanvas, ed.filter);
    syncUI();
    renderStickerPreview();
  };

  const handleSample = (kind) => {
    if (ed.busy) return;
    setError('');
    const meta = SAMPLE_META.find((x) => x.id === kind);
    const c = getSampleCanvas(kind);
    ed.sourceCanvas = c;
    ed.sourceDataURL = canvasToDataURL(toSquareCanvas(c, 800), 'image/jpeg', 0.85);
    ed.isAI = false;
    if (ed.filter === 'ai') ed.filter = 'pencil';
    if (!ed.memo.trim()) {
      const arr = SAMPLE_MEMOS[kind] || ['오늘의 한 장면'];
      ed.memo = arr[Math.floor(Math.random() * arr.length)];
      const mi = root.querySelector('#edMemo');
      if (mi) mi.value = ed.memo;
    }
    showEditorBody(meta ? `${meta.emoji} ${meta.label} 샘플 사진` : '샘플 사진');
    runCanvasFilter();
  };

  const handleFile = async (file) => {
    if (!file) return;
    setError('');
    try {
      const url = URL.createObjectURL(file);
      const img = await loadImage(url);
      URL.revokeObjectURL(url);
      ed.sourceCanvas = toSquareCanvas(img, 800);
      ed.sourceDataURL = canvasToDataURL(ed.sourceCanvas, 'image/jpeg', 0.85);
      ed.isAI = false;
      if (ed.filter === 'ai') ed.filter = 'pencil';
      showEditorBody(`📷 ${(file.name || '내 사진').slice(0, 24)}`);
      runCanvasFilter();
    } catch (e) {
      console.error(e);
      showToast('사진을 불러오지 못했어요. 다른 사진으로 다시 골라 주세요');
    }
  };

  const runAI = async () => {
    if (ed.busy || !ed.sourceCanvas) return;
    const settings = getAISettings();
    if (!settings.key) {
      setError('AI 변환을 쓰려면 설정 탭에서 API 키를 먼저 저장해 주세요. 키 없이도 위 3가지 손그림 필터는 바로 쓸 수 있어요.');
      return;
    }
    const style = ed.filter === 'ai' ? 'pencil' : ed.filter;
    ed.busy = true;
    setError('');
    const btn = root.querySelector('#edAiBtn');
    const note = root.querySelector('#edAiNote');
    if (btn) {
      btn.disabled = true;
      btn.textContent = '✨ 그리는 중…';
    }
    if (note) {
      note.textContent = `${AI_PROVIDERS[settings.provider].label} AI가 손그림으로 바꾸는 중이에요…`;
      note.classList.remove('error');
    }
    try {
      const result = await aiTransform(ed.sourceCanvas, style);
      if (currentEditor !== ed) return;
      ed.filteredCanvas = result;
      ed.isAI = true;
      syncUI();
      renderStickerPreview();
      showToast('AI 손그림 변환 완료 ✨');
    } catch (err) {
      console.error(err);
      if (currentEditor === ed) setError(`AI 변환에 실패했어요 · ${err.message || err}`);
    } finally {
      ed.busy = false;
      if (currentEditor === ed) {
        const b = root.querySelector('#edAiBtn');
        if (b) {
          b.disabled = false;
          b.textContent = '✨ AI 손그림 변환';
        }
        syncUI();
      }
    }
  };

  const saveEditor = async () => {
    if (ed.busy) return;
    if (!ed.sourceCanvas || !ed.filteredCanvas) {
      setError('먼저 사진을 골라 주세요');
      return;
    }
    const label = `${Number(ed.date.slice(5, 7))}.${Number(ed.date.slice(8, 10))}`;
    const composed = composeSticker(ed.filteredCanvas, { frame: ed.frame, border: ed.border, bg: ed.bg, label });
    const sticker = canvasToDataURL(composed, 'image/webp', 0.92);
    const thumb = canvasToDataURL(makeThumbCanvas(composed, 240), 'image/webp', 0.82);
    const prevEntry = ed.entry;
    const entry = {
      id: ed.entryId || `e-${ed.date}-${Date.now()}`,
      date: ed.date,
      memo: ed.memo.trim().slice(0, 60),
      sticker,
      thumb,
      photo: ed.sourceDataURL || (prevEntry && prevEntry.photo) || '',
      filter: ed.isAI ? 'ai' : ed.filter,
      frame: ed.frame,
      border: ed.border,
      bg: ed.bg,
      createdAt: prevEntry ? prevEntry.createdAt || Date.now() : Date.now(),
      updatedAt: Date.now(),
    };
    try {
      await putEntry(entry);
      s.close();
      await refreshData();
      state.calYear = Number(entry.date.slice(0, 4));
      state.calMonth = Number(entry.date.slice(5, 7)) - 1;
      if (state.tab !== 'calendar') switchTab('calendar');
      renderCalendar();
      showToast(prevEntry ? '그림일기를 고쳤어요 ✏️' : '그림일기를 저장했어요 🖍️');
    } catch (err) {
      console.error(err);
      setError('저장하지 못했어요 · ' + (err.message || err));
    }
  };

  // --- 이벤트
  root.addEventListener('click', (ev) => {
    const t = ev.target.closest('[data-act]');
    if (t && t.dataset.act === 'close') {
      s.close();
      return;
    }
    const sampleBtn = ev.target.closest('[data-sample]');
    if (sampleBtn) {
      handleSample(sampleBtn.dataset.sample);
      return;
    }
    const fbtn = ev.target.closest('.filter-card');
    if (fbtn && ed.sourceCanvas) {
      ed.filter = fbtn.dataset.filter;
      runCanvasFilter();
      return;
    }
    const frbtn = ev.target.closest('[data-frame]');
    if (frbtn) {
      ed.frame = frbtn.dataset.frame;
      syncUI();
      renderStickerPreview();
      return;
    }
    const bgbtn = ev.target.closest('[data-bg]');
    if (bgbtn) {
      ed.bg = bgbtn.dataset.bg;
      syncUI();
      renderStickerPreview();
      return;
    }
    if (ev.target.closest('#edAiBtn')) {
      runAI();
      return;
    }
    if (ev.target.closest('#edSave')) {
      saveEditor();
      return;
    }
  });

  root.querySelector('#edFile').addEventListener('change', (ev) => {
    const file = ev.target.files && ev.target.files[0];
    handleFile(file);
    ev.target.value = '';
  });

  root.querySelector('#edBorder').addEventListener('input', (ev) => {
    ed.border = Number(ev.target.value) || 0;
    const bv = root.querySelector('#edBorderVal');
    if (bv) bv.textContent = `${ed.border}px`;
    renderStickerPreview();
  });

  root.querySelector('#edMemo').addEventListener('input', (ev) => {
    ed.memo = ev.target.value;
  });

  // 기존 일기 수정: 사진과 필터 결과 불러오기
  if (entry) {
    (async () => {
      try {
        const srcURL = ed.sourceDataURL;
        const img = await loadImage(srcURL);
        ed.sourceCanvas = toSquareCanvas(img, 800);
        if (ed.isAI) {
          const st = await loadImage(entry.sticker);
          ed.filteredCanvas = toSquareCanvas(st, FILTER_SIZE);
        } else {
          ed.filteredCanvas = applyFilter(ed.sourceCanvas, ed.filter);
        }
        if (currentEditor !== ed) return;
        showEditorBody('저장된 그림일기 수정 중');
        syncUI();
        renderStickerPreview();
      } catch (e) {
        console.error(e);
        showToast('그림일기를 불러오지 못했어요');
      }
    })();
  }
  return ed;
}

// ---------------------------------------------------------------- gallery
function bindGallery() {
  $('#galPrev').addEventListener('click', () => {
    state.galYear -= 1;
    renderGallery();
  });
  $('#galNext').addEventListener('click', () => {
    state.galYear += 1;
    renderGallery();
  });
  $('#galleryViewSeg').addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-view]');
    if (!b) return;
    state.galView = b.dataset.view;
    renderGallery();
  });
}

function renderGallery() {
  const y = state.galYear;
  $('#galYearLabel').textContent = `${y}년`;
  const yearEntries = entriesInYear(y);
  $('#galCount').textContent = `${yearEntries.length}장`;
  $$('#galleryViewSeg button').forEach((b) => b.classList.toggle('active', b.dataset.view === state.galView));
  const body = $('#galleryBody');

  if (state.galView === 'grid') {
    let html = '<div class="mini-grid">';
    for (let m = 0; m < 12; m++) {
      const list = yearEntries
        .filter((e) => Number(e.date.slice(5, 7)) === m + 1)
        .sort(byDateCreated);
      const thumbs = list
        .slice(0, 4)
        .map((e) => `<img src="${e.thumb || e.sticker}" style="transform: rotate(${tiltFor(e.id, 4).toFixed(1)}deg)" alt="">`)
        .join('');
      html += `<button type="button" class="mini-month ${list.length ? 'has' : 'empty'}" data-month="${m + 1}" aria-label="${y}년 ${m + 1}월 ${list.length}장">
        <div class="mini-head"><strong>${m + 1}월</strong><span>${list.length ? `${list.length}장` : '—'}</span></div>
        <div class="mini-thumbs">${thumbs || '<span class="mini-empty">· · ·</span>'}${list.length > 4 ? `<span class="mini-more">+${list.length - 4}</span>` : ''}</div>
      </button>`;
    }
    html += '</div>';
    body.innerHTML = html;
    body.querySelectorAll('.mini-month').forEach((btn) =>
      btn.addEventListener('click', () => {
        const m = Number(btn.dataset.month);
        state.calYear = y;
        state.calMonth = m - 1;
        switchTab('calendar');
        renderCalendar();
      })
    );
    return;
  }

  // 타임라인
  const months = [];
  for (let m = 11; m >= 0; m--) {
    const list = yearEntries.filter((e) => Number(e.date.slice(5, 7)) === m + 1).sort(byDateCreated);
    if (list.length) months.push({ m, list });
  }
  if (!months.length) {
    body.innerHTML = `<div class="empty-state"><div class="big">🖍️</div><p>${y}년에는 아직 그림일기가 없어요.<br>달력에서 첫 그림일기를 남겨볼까요?</p><button type="button" class="btn btn-primary" id="galGoCal">달력으로 가기</button></div>`;
    const b = $('#galGoCal');
    if (b) b.addEventListener('click', () => switchTab('calendar'));
    return;
  }
  body.innerHTML = months
    .map(
      ({ m, list }) => `
    <div class="tl-month">
      <div class="tl-head"><h3>${m + 1}월</h3><span>${list.length}장</span></div>
      <div class="tl-list">
        ${list
          .map(
            (e) => `<button type="button" class="tl-item" data-date="${e.date}">
              <img src="${e.sticker}" style="transform: rotate(${tiltFor(e.id, 3).toFixed(1)}deg)" alt="">
              <div class="tl-text">
                <span class="tl-day">${Number(e.date.slice(8, 10))}일 ${WEEKDAYS[parseDateStr(e.date).getDay()]}요일</span>
                <p>${esc(e.memo || '메모 없이 남긴 그림')}</p>
              </div>
            </button>`
          )
          .join('')}
      </div>
    </div>`
    )
    .join('');
  body.querySelectorAll('.tl-item').forEach((b) => b.addEventListener('click', () => openDetailSheet(b.dataset.date)));
}

// ---------------------------------------------------------------- maker
let makerToken = 0;
let makerBusy=false;

function bindMaker() {
  $('#makerTypes').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-maker-type]');
    if (!b) return;
    const mk = state.maker;
    mk.type = b.dataset.makerType;
    if (!mk.titleTouched) mk.title = defaultTitle(mk.type, mk.year, mk.month);
    renderMakerControls();
    scheduleMakerPreview();
  });
  $('#makerThemes').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-theme]');
    if (!b) return;
    state.maker.themeId = b.dataset.theme;
    renderMakerControls();
    scheduleMakerPreview();
  });
  $('#makerMonthPrev').addEventListener('click', () => shiftMakerMonth(-1));
  $('#makerMonthNext').addEventListener('click', () => shiftMakerMonth(1));
  $('#makerTitle').addEventListener('input', (ev) => {
    state.maker.title = ev.target.value;
    state.maker.titleTouched = true;
    scheduleMakerPreview();
  });
  $('#makerDownload').addEventListener('click', exportMaker);
}

function shiftMakerMonth(delta) {
  const mk = state.maker;
  const d = new Date(mk.year, mk.month + delta, 1);
  mk.year = d.getFullYear();
  mk.month = d.getMonth();
  if (!mk.titleTouched) mk.title = defaultTitle(mk.type, mk.year, mk.month);
  renderMakerControls();
  scheduleMakerPreview();
}

function renderMakerControls() {
  const mk = state.maker;
  $('#makerTypes').innerHTML = POSTER_TYPES.map(
    (t) =>
      `<button type="button" class="maker-type ${mk.type === t.id ? 'active' : ''}" data-maker-type="${t.id}"><span class="mt-emoji">${t.emoji}</span><span class="mt-label">${t.label}</span><span class="mt-ratio">${t.ratio}</span></button>`
  ).join('');
  $('#makerMonthField').hidden = mk.type !== 'calendar';
  $('#makerMonthLabel').textContent = `${mk.year}년 ${mk.month + 1}월`;
  const ti = $('#makerTitle');
  if (ti.value !== mk.title) ti.value = mk.title;
  $('#makerThemes').innerHTML = THEMES.map(
    (t) =>
      `<button type="button" class="theme-chip ${mk.themeId === t.id ? 'active' : ''}" data-theme="${t.id}"><span class="swatch" style="background:${t.swatch[0]}"><i style="background:${t.swatch[1]}"></i></span>${t.label}</button>`
  ).join('');
  const wrap = $('#makerPreviewWrap');
  wrap.dataset.type = mk.type;
  wrap.dataset.theme = mk.themeId;
}

function getMakerEntries() {
  const mk = state.maker;
  if (mk.type === 'calendar') return entriesInMonth(mk.year, mk.month);
  return state.entries;
}

function makerOptions() {
  const mk = state.maker;
  return {
    type: mk.type,
    themeId: mk.themeId,
    title: mk.title,
    year: mk.year,
    month: mk.month,
    entries: getMakerEntries(),
    todayLabel: fmtDot(todayStr()),
  };
}

const scheduleMakerPreview = debounce(() => runMakerPreview(), 140);

async function runMakerPreview() {
  const token = ++makerToken;
  const mk = state.maker;
  const opts = makerOptions();
  makerBusy = true;
  try {
    const out = await renderPoster(opts);
    if (token !== makerToken) return;
    const canvas = $('#makerPreview');
    canvas.width = out.width;
    canvas.height = out.height;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, out.width, out.height);
    ctx.drawImage(out, 0, 0);
    canvas.dataset.ready = '1';
    const typeLabel = POSTER_TYPES.find((t) => t.id === mk.type).label;
    $('#makerMeta').textContent = `${typeLabel} · 스티커 ${opts.entries.length}장 · ${out.width}×${out.height} PNG`;
  } catch (e) {
    console.error(e);
    if (token === makerToken) $('#makerMeta').textContent = '미리보기를 만들지 못했어요';
  } finally {
    if (token === makerToken) makerBusy = false;
  }
}

async function exportMaker() {
  const btn = $('#makerDownload');
  const mk = state.maker;
  btn.disabled = true;
  btn.textContent = '만드는 중…';
  try {
    const out = await renderPoster(makerOptions());
    const blob = await canvasToBlob(out, 'image/png');
    const name =
      mk.type === 'calendar'
        ? `jei-mote-calendar-${mk.year}-${pad2(mk.month + 1)}.png`
        : mk.type === 'stickers'
          ? `jei-mote-stickers-${todayStr()}.png`
          : `jei-mote-wallpaper-${todayStr()}.png`;
    downloadBlob(blob, name);
    showToast('고해상도 PNG를 저장했어요 🎉');
  } catch (e) {
    console.error(e);
    showToast('저장하지 못했어요 · ' + (e.message || e));
  } finally {
    btn.disabled = false;
    btn.textContent = 'PNG 저장하기';
  }
}

// ---------------------------------------------------------------- settings
function bindSettings() {
  $('#aiToggle').addEventListener('change', (ev) => {
    saveAISettings({ enabled: ev.target.checked });
    renderSettings();
    showToast(ev.target.checked ? 'AI 손그림 변환을 켰어요 ✨' : '자체 손그림 필터 3종만 사용해요');
  });
  $('#aiProviderSeg').addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-provider]');
    if (!b) return;
    saveAISettings({ provider: b.dataset.provider });
    renderSettings();
  });
  $('#aiKeyToggle').addEventListener('click', () => {
    const inp = $('#aiKeyInput');
    const showing = inp.type === 'text';
    inp.type = showing ? 'password' : 'text';
    $('#aiKeyToggle').textContent = showing ? '보기' : '숨기기';
  });
  $('#aiKeySave').addEventListener('click', () => {
    const inp = $('#aiKeyInput');
    const key = inp.value.trim();
    if (!key) {
      showToast('API 키를 붙여넣어 주세요');
      inp.focus();
      return;
    }
    saveAISettings({ key, enabled: true });
    inp.value = '';
    renderSettings();
    showToast('API 키를 이 브라우저에만 저장했어요 🔐');
  });
  $('#aiKeyDelete').addEventListener('click', () => {
    saveAISettings({ key: '' });
    renderSettings();
    showToast('저장된 API 키를 지웠어요');
  });
  $('#exportBtn').addEventListener('click', exportJSON);
  $('#importBtn').addEventListener('click', () => $('#importFile').click());
  $('#importFile').addEventListener('change', handleImportFile);
  $('#fillSamplesBtn').addEventListener('click', fillSamples);
  $('#resetBtn').addEventListener('click', resetAll);
}

function renderSettings() {
  const ai = getAISettings();
  $('#aiToggle').checked = ai.enabled;
  $('#aiPanel').hidden = !ai.enabled;
  $$('#aiProviderSeg button').forEach((b) => b.classList.toggle('active', b.dataset.provider === ai.provider));
  const prov = AI_PROVIDERS[ai.provider];
  $('#aiEndpointNote').textContent = prov.endpoint;
  $('#aiModelNote').textContent = prov.model;
  const status = $('#aiKeyStatus');
  if (ai.key) {
    status.textContent = `저장됨 · ${ai.key.slice(0, 4)}••••${ai.key.slice(-4)} (${prov.label})`;
    status.style.color = '#3F7D5B';
  } else {
    status.textContent = '저장된 키 없음 — 키 없이도 자체 손그림 필터 3종은 무료로 바로 써요';
    status.style.color = '';
  }
  const bytes = new Blob([JSON.stringify(state.entries)]).size;
  const kb = bytes / 1024;
  $('#storageInfo').textContent = `저장된 그림일기 ${state.entries.length}편 · 약 ${kb < 1000 ? `${Math.max(1, Math.round(kb))}KB` : `${(kb / 1024).toFixed(1)}MB`}`;
  const keyInput = $('#aiKeyInput');
  keyInput.placeholder = ai.key ? '새 키로 바꾸려면 여기에 붙여넣기' : 'API 키를 붙여넣어 주세요';
  if (keyInput.type === 'text') {
    keyInput.type = 'password';
    $('#aiKeyToggle').textContent = '보기';
  }
}

function exportJSON() {
  const payload = { app: 'jei-mote', version: 1, exportedAt: new Date().toISOString(), entries: state.entries };
  const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
  downloadBlob(blob, `jei-mote-backup-${todayStr()}.json`);
  showToast(`그림일기 ${state.entries.length}편을 내보냈어요`);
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
    const valid = raw.filter((e) => e && typeof e === 'object' && e.id && e.date && (e.sticker || e.thumb));
    if (!valid.length) throw new Error('가져올 그림일기가 없어요');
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
    showToast(`그림일기 ${added + updated}편을 가져왔어요 (새로 ${added} · 갱신 ${updated})`);
  } catch (e) {
    console.error(e);
    showToast('가져오지 못했어요 · ' + (e.message || 'JSON 파일을 확인해 주세요'));
  }
}

async function fillSamples() {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const todayD = now.getDate();
  let days = [2, 4, 7, 10, 13, 16, 18].filter((d) => d <= daysInMonth && d <= todayD);
  if (days.length < 2) days = Array.from({ length: Math.max(1, Math.min(todayD, 4)) }, (_, i) => i + 1);

  const kinds = ['sunset', 'cat', 'flowers', 'sunset', 'flowers', 'cat', 'sunset'];
  const filterIds = ['pencil', 'watercolor', 'pen', 'watercolor', 'pencil', 'pen', 'watercolor'];
  const frameIds = ['circle', 'polaroid', 'heart', 'square', 'cloud', 'circle', 'polaroid'];
  const borders = [18, 20, 16, 22, 18, 20, 16];
  const entries = [];
  let k = 0;
  for (const d of days) {
    const date = `${y}-${pad2(m + 1)}-${pad2(d)}`;
    const id = `sample-${date}`;
    if (state.entries.some((e) => e.id === id)) {
      k++;
      continue;
    }
    const kind = kinds[k % kinds.length];
    const filterId = filterIds[k % filterIds.length];
    const frame = frameIds[k % frameIds.length];
    const border = borders[k % borders.length];
    const bg = k % 4 === 3 ? 'cream' : 'transparent';
    const src = getSampleCanvas(kind);
    const filtered = applyFilter(src, filterId);
    const composed = composeSticker(filtered, { frame, border, bg, label: `${m + 1}.${d}` });
    const memo = SAMPLE_MEMOS[kind][k % SAMPLE_MEMOS[kind].length];
    entries.push({
      id,
      date,
      memo,
      sticker: canvasToDataURL(composed, 'image/webp', 0.9),
      thumb: canvasToDataURL(makeThumbCanvas(composed, 240), 'image/webp', 0.82),
      photo: canvasToDataURL(toSquareCanvas(src, 800), 'image/jpeg', 0.82),
      filter: filterId,
      frame,
      border,
      bg,
      createdAt: Date.now() + k,
      updatedAt: Date.now() + k,
      sample: true,
    });
    k++;
  }
  if (!entries.length) {
    showToast('샘플 그림일기는 이미 채워져 있어요');
    return;
  }
  await bulkPutEntries(entries);
  state.calYear = y;
  state.calMonth = m;
  await refreshData();
  showToast(`샘플 그림일기 ${entries.length}편을 채웠어요 🌅`);
}

async function resetAll() {
  const ok = await openConfirm({
    title: '모든 그림일기를 지울까요?',
    message: '이 기기에 저장된 그림일기와 스티커가 모두 사라져요. 되돌릴 수 없어요. (먼저 JSON 내보내기로 백업할 수 있어요)',
    confirmText: '전부 지우기',
    danger: true,
  });
  if (!ok) return;
  await clearAllEntries();
  await refreshData();
  showToast('모든 그림일기를 지웠어요');
}

// ---------------------------------------------------------------- global
function bindGlobal() {
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && sheetStack.length) closeActiveSheet();
  });
}

init();
