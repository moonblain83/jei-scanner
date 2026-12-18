// jei-mote — (선택) AI 손그림 변환
// 사용자가 직접 넣은 API 키를 이 브라우저(localStorage)에만 저장하고,
// 변환할 때만 각 회사 공식 API로 브라우저에서 바로 호출합니다. (제이의 서버 없음)

import { toSquareCanvas, loadImage } from './util.js';

const LS_ENABLED = 'jeiMote.aiEnabled';
const LS_PROVIDER = 'jeiMote.aiProvider';
const LS_KEY = 'jeiMote.aiKey';

export const AI_PROVIDERS = {
  gemini: {
    label: 'Google Gemini',
    model: 'gemini-2.5-flash-image',
    endpoint: 'generativelanguage.googleapis.com',
  },
  openai: {
    label: 'OpenAI',
    model: 'gpt-image-1',
    endpoint: 'api.openai.com',
  },
};

export function getAISettings() {
  let provider = 'gemini';
  try {
    const p = localStorage.getItem(LS_PROVIDER);
    if (p && AI_PROVIDERS[p]) provider = p;
  } catch (e) {}
  let key = '';
  try {
    key = localStorage.getItem(LS_KEY) || '';
  } catch (e) {}
  let enabled = false;
  try {
    enabled = localStorage.getItem(LS_ENABLED) === '1';
  } catch (e) {}
  return { enabled, provider, key };
}

export function saveAISettings({ enabled, provider, key }) {
  try {
    if (enabled !== undefined) localStorage.setItem(LS_ENABLED, enabled ? '1' : '0');
    if (provider !== undefined) localStorage.setItem(LS_PROVIDER, provider);
    if (key !== undefined) {
      if (key) localStorage.setItem(LS_KEY, key);
      else localStorage.removeItem(LS_KEY);
    }
  } catch (e) {}
  return getAISettings();
}

const STYLE_PROMPTS = {
  pencil:
    'Turn this photo into a cozy colored-pencil illustration for a Korean picture diary. Soft pastel colors, visible gentle pencil strokes and hatching, light hand-drawn outlines, warm cream paper feel. Keep the main subject from the photo. No text, no watermark. Output a single square image.',
  watercolor:
    'Turn this photo into a warm watercolor painting for a Korean picture diary. Soft bleeding color washes, visible paper texture, pigment pooling at the edges, dreamy pastel palette. Keep the main subject from the photo. No text, no watermark. Output a single square image.',
  pen:
    'Turn this photo into a cute bold marker-pen cartoon sticker for a Korean picture diary. Thick clean dark outlines, bright cheerful flat colors, simple kawaii shapes. Keep the main subject from the photo. No text, no watermark. Output a single square image.',
};

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => {
      const s = String(fr.result);
      resolve(s.split(',')[1] || '');
    };
    fr.onerror = () => reject(new Error('사진을 읽지 못했어요'));
    fr.readAsDataURL(blob);
  });
}

async function readError(res) {
  let detail = '';
  try {
    const data = await res.json();
    detail = (data && data.error && (data.error.message || data.error)) || '';
  } catch (e) {}
  return detail ? String(detail).slice(0, 220) : '';
}

async function callGemini(blob, style, key) {
  const prompt = STYLE_PROMPTS[style] || STYLE_PROMPTS.pencil;
  const b64 = await blobToBase64(blob);
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': key,
    },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [{ inlineData: { mimeType: 'image/png', data: b64 } }, { text: prompt }],
        },
      ],
    }),
  });
  if (!res.ok) {
    const detail = await readError(res);
    throw new Error(`Gemini API 오류 (${res.status})${detail ? ' · ' + detail : ''}`);
  }
  const data = await res.json();
  const parts = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
  for (const p of parts) {
    const inline = p.inlineData || p.inline_data;
    if (inline && inline.data) {
      const mime = inline.mimeType || inline.mime_type || 'image/png';
      return `data:${mime};base64,${inline.data}`;
    }
  }
  throw new Error('Gemini 응답에 이미지가 없어요');
}

async function callOpenAI(blob, style, key) {
  const prompt = STYLE_PROMPTS[style] || STYLE_PROMPTS.pencil;
  const fd = new FormData();
  fd.append('model', 'gpt-image-1');
  fd.append('image', blob, 'photo.png');
  fd.append('prompt', prompt);
  fd.append('size', '1024x1024');
  const res = await fetch('https://api.openai.com/v1/images/edits', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}` },
    body: fd,
  });
  if (!res.ok) {
    const detail = await readError(res);
    throw new Error(`OpenAI API 오류 (${res.status})${detail ? ' · ' + detail : ''}`);
  }
  const data = await res.json();
  const item = data && data.data && data.data[0];
  if (item && item.b64_json) return `data:image/png;base64,${item.b64_json}`;
  if (item && item.url) return item.url;
  throw new Error('OpenAI 응답에 이미지가 없어요');
}

/**
 * sourceCanvas(정사각)와 스타일(pencil|watercolor|pen)로 AI 손그림 이미지를 만든다.
 * @returns {Promise<HTMLCanvasElement>} 640x640 캔버스
 */
export async function aiTransform(sourceCanvas, style) {
  const { provider, key } = getAISettings();
  if (!key) throw new Error('설정 탭에서 API 키를 먼저 저장해 주세요');
  const square = toSquareCanvas(sourceCanvas, 768);
  const blob = await new Promise((resolve) => square.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('사진을 준비하지 못했어요');
  const dataURL = provider === 'openai' ? await callOpenAI(blob, style, key) : await callGemini(blob, style, key);
  const img = await loadImage(dataURL);
  return toSquareCanvas(img, 640);
}
