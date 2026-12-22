// 색 테마 CSS를 자동으로 만들어요 → css/themes.css
//   밝은 테마(종이 · 숲 · 벚꽃): css/app.css의 색을 테마 색으로 바꿔 html.t-<이름> 아래에 넣어요
//   어두운 테마(밤 서재): css/dark.css(어둡게)의 색을 다시 바꿔 html.dark.t-night 아래에 넣어요
// `npm run stamp`가 dark.js 다음에 이 스크립트를 돌려요. themes.css는 직접 고치지 말고 아래 THEMES 표를 고쳐요.
// 상태 색(빨강 · 주황 · 초록 알림)과 표지 · 사진 색은 그대로 둬요. 바꾸는 건 파랑 계열(강조색)과 회색 계열(바탕 · 선 · 글자)이에요.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

/* 테마 표
   map: 자주 쓰는 색 → [바탕/선에 쓸 때, 글자에 쓸 때]. 표에 없는 색은 hue(색상)를 테마 쪽으로 돌려요.
   accent: 파랑 계열을 돌릴 색상(0~1)과 채도 배율, neutral: 회색 계열을 물들일 색상과 채도 */
const THEMES = {
  paper: { label: '종이', from: 'light', bg: '#F4EEE4', accent: [0.07, 0.95], neutral: [0.09, 0.22],
    map: { ffffff: ['#FFFCF6', '#FFFFFF'], f3f6f9: ['#F4EEE4'], eef2f7: ['#EFE7DA'], e6ebf1: ['#E8DFD1'], dce3ea: ['#E2D8C8'], dce4ee: ['#E2D8C8'], c3cdd8: ['#CDBFAA'], c9d3df: ['#D2C5B2'],
      '0e1621': ['#2A231C'], '334155': ['#4A4036'], '1e2a38': ['#352C23'], '2b3a55': ['#4A3A2A'], '556270': ['#6E6255'], '5f6b79': ['#6E6255'], '8793a0': ['#9A8C7C'],
      '2a56c6': ['#9A5A2B'], dde7fa: ['#F3E3D0'], '1d3f8f': ['#6E3D18'], f4f7fe: ['#FBF3E9'], f4f7fd: ['#FBF3E9'], eef3fd: ['#F7ECDF'], eaf0fd: ['#F7ECDF'], f1f5fd: ['#F7ECDF'], '7cc4ff': ['#E0A86A'] } },
  forest: { label: '숲', from: 'light', bg: '#EFF4F0', accent: [0.41, 0.9], neutral: [0.39, 0.16],
    map: { f3f6f9: ['#EFF4F0'], eef2f7: ['#E8EFEA'], e6ebf1: ['#E0E9E3'], dce3ea: ['#D3E0D7'], dce4ee: ['#D3E0D7'], c3cdd8: ['#B9CBBF'], c9d3df: ['#BFD0C4'],
      '0e1621': ['#12201A'], '334155': ['#2F4339'], '1e2a38': ['#1E3329'], '2b3a55': ['#2B4A3B'], '556270': ['#4F6358'], '5f6b79': ['#4F6358'], '8793a0': ['#829488'],
      '2a56c6': ['#2B7A52'], dde7fa: ['#DCEFE3'], '1d3f8f': ['#1B5A3B'], f4f7fe: ['#F1F9F4'], f4f7fd: ['#F1F9F4'], eef3fd: ['#E9F5EE'], eaf0fd: ['#E9F5EE'], f1f5fd: ['#E9F5EE'], '7cc4ff': ['#7FD1A8'] } },
  blossom: { label: '벚꽃', from: 'light', bg: '#FBF4F5', accent: [0.95, 0.85], neutral: [0.96, 0.2],
    map: { f3f6f9: ['#FBF4F5'], eef2f7: ['#F6EBED'], e6ebf1: ['#F0E1E4'], dce3ea: ['#EBD7DC'], dce4ee: ['#EBD7DC'], c3cdd8: ['#D9BCC4'], c9d3df: ['#DEC4CB'],
      '0e1621': ['#24161B'], '334155': ['#4A3239'], '1e2a38': ['#3A2229'], '2b3a55': ['#5A3443'], '556270': ['#6E5560'], '5f6b79': ['#6E5560'], '8793a0': ['#9C8790'],
      '2a56c6': ['#C03A64'], dde7fa: ['#FBE1E9'], '1d3f8f': ['#8A1F42'], f4f7fe: ['#FEF4F7'], f4f7fd: ['#FEF4F7'], eef3fd: ['#FCEBF1'], eaf0fd: ['#FCEBF1'], f1f5fd: ['#FCEBF1'], '7cc4ff': ['#F29BB6'] } },
  night: { label: '밤 서재', from: 'dark', bg: '#14110D', accent: [0.08, 0.75], neutral: [0.09, 0.14],
    map: { '0f1318': ['#14110D'], '1a2029': ['#1E1A15'], '232a35': ['#28231C'], '2a3240': ['#302A22'], '323c4b': ['#3A3329'], '46515f': ['#55493B'], '3a4553': ['#4A4034'], '6b7785': ['#8A7D6C'],
      e8edf3: ['#F1E9DC'], c5ceda: ['#D9CDBB'], d5dce5: ['#E3D8C7'], c9d3e3: ['#DCCFBC'], a3aebb: ['#B8AA96'], '7f8b98': ['#958774'], '8c98a5': ['#9F917E'],
      '3e6ad8': ['#9C5A24'], '8fb0f5': ['#E9AE6E'], '1e2c4c': ['#3A2A19'], a9c2f7: ['#F2C99A'], '172038': ['#2A2016'], '1a2440': ['#2E2318'], '3a4454': ['#463D32'], '2c4a8f': ['#7A4E25'], '7cc4ff': ['#E9AE6E'] } },
};

const hex6 = h => { h = h.toLowerCase(); if (h.length === 3 || h.length === 4) h = h.slice(0, 3).split('').map(c => c + c).join(''); return h.slice(0, 6); };
const toHsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2;
  if (mx !== mn){ const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; } return [h, s, l]; };
const fromHsl = (h, s, l) => { const f = n => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; };
const hexOf = ([r, g, b]) => '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
const rgbOf = k => [0, 2, 4].map(i => parseInt(k.slice(i, i + 2), 16));

// 표에 없는 색: 파랑 계열(색상 190~255°, 채도 있는 색) → 테마 강조색 쪽으로, 푸른 회색(채도 낮은 색) → 테마 바탕 쪽으로 물들여요
function retint(rgb, T){
  const [h, s, l] = toHsl(...rgb), cool = h >= 0.52 && h <= 0.71;
  if (!cool || l > 0.985 || l < 0.03) return rgb;
  if (s >= 0.3) return fromHsl(T.accent[0], Math.min(1, s * T.accent[1]), l);
  return fromHsl(T.neutral[0], Math.min(s, T.neutral[1]) * (l > 0.5 ? 1 : 0.8), l);
}
function mapHex(h, isText, T){
  const k = hex6(h), f = T.map[k];
  if (f) return f[isText && f[1] ? 1 : 0];
  return hexOf(retint(rgbOf(k), T));
}
const COLOR_PROPS = /^(--[\w-]+|color|background|background-color|background-image|border|border-(top|right|bottom|left)(-color)?|border-color|outline|outline-color|box-shadow|fill|stroke|caret-color|text-decoration-color|accent-color|column-rule|scrollbar-color)$/i;
const isTextProp = p => /^(color|caret-color|text-decoration-color|fill)$/i.test(p) || /^--(ink|mute|faint|acc-ink|.*-ink)$/i.test(p);
function mapValue(prop, val, T){
  if (prop === '--bg') return T.bg;
  const isText = isTextProp(prop);
  let out = val.replace(/#([0-9a-f]{6}|[0-9a-f]{3,4})\b/gi, m => mapHex(m.slice(1), isText, T));
  if (T.from === 'light') out = out.replace(/\bwhite\b/gi, w => isText ? w : mapHex('ffffff', false, T));
  out = out.replace(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(,\s*[\d.]+\s*)?\)/gi, (m, r, g, b, a) => {
    if (/box-shadow/i.test(prop)) return m;   // 그림자는 그대로
    const v = retint([+r, +g, +b], T); return `rgba(${v.join(',')}${a || ''})`;
  });
  return out;
}
const hasColor = v => /#[0-9a-f]{3,8}\b|\bwhite\b|rgba?\(/i.test(v);

// 아주 단순한 CSS 읽기 (dark.js와 같은 방식): 색과 관련된 선언만 골라 범위를 붙여 다시 써요
function walk(src, T, scope){
  src = src.replace(/\/\*[\s\S]*?\*\//g, '');
  let i = 0;
  function skip(){ let depth = 1; while (i < src.length && depth){ const c = src[i++]; if (c === '{') depth++; else if (c === '}') depth--; } }
  function block(){
    let res = '';
    while (i < src.length){
      const open = src.indexOf('{', i), close = src.indexOf('}', i);
      if (close !== -1 && (open === -1 || close < open)) { i = close + 1; return res; }
      if (open === -1) { i = src.length; return res; }
      const head = src.slice(i, open).trim(); i = open + 1;
      if (/^@(media|supports|container)/i.test(head)) { const inner = block(); if (inner) res += `${head}{\n${inner}}\n`; continue; }
      if (/^@/.test(head)) { skip(); continue; }
      const end = src.indexOf('}', i), body = src.slice(i, end); i = end + 1;
      const decls = body.split(';').map(d => d.trim()).filter(Boolean).map(d => { const c = d.indexOf(':'); return c < 0 ? null : [d.slice(0, c).trim(), d.slice(c + 1).trim()]; }).filter(Boolean);
      const colorDecls = decls.filter(([p, v]) => COLOR_PROPS.test(p) && !/url\(/i.test(v));
      // 범위를 붙이면 우선순위가 올라가요: 바뀌지 않는 색 선언(var(--acc) 등)도 함께 옮겨야 더 구체적인 원래 규칙을 덮지 않아요
      const keep = colorDecls.filter(([p, v]) => !/^--/.test(p) || (hasColor(v) && mapValue(p, v, T) !== v)).map(([p, v]) => `${p}:${hasColor(v) ? mapValue(p, v, T) : v}`);
      if (keep.length) res += `${scope(head)}{${keep.join(';')}}\n`;
    }
    return res;
  }
  return block();
}
const scoper = cls => sel => sel.split(',').map(s => s.trim()).filter(Boolean).map(s => /^(:root|html)\b/.test(s) ? s.replace(/^(:root|html)(\.dark)?/, `html${cls}`) : `html${cls} ` + s).join(',');

const css = read('css/app.css'), dark = read('css/dark.css'), js = read('js/app.js');
let out = `/* 자동 생성 파일 · 직접 고치지 마세요 (scripts/themes.js → npm run stamp) */\n`;
for (const [name, T] of Object.entries(THEMES)){
  out += `\n/* ${T.label} */\n`;
  if (T.from === 'light'){
    out += walk(css, T, scoper(`.t-${name}`));
    // app.js 안 style="" 에 직접 쓴 색
    const inl = new Set();
    for (const m of js.matchAll(/(background|color|border(?:-[a-z]+)?)\s*:\s*(#[0-9A-Fa-f]{3,6})\b/g)) inl.add(m[1] + ':' + m[2]);
    for (const k of [...inl].sort()){
      const p = k.slice(0, k.indexOf(':')), v = k.slice(k.indexOf(':') + 1), nv = mapValue(p, v, T);
      if (nv !== v) out += `html.t-${name} [style*="${k}"]:not(img):not(.ssp):not(.cover):not(.sp):not(.mini){${p}:${nv}!important}\n`;
    }
  } else {
    // 어둡게(dark.css)의 규칙을 모두 가져와 색만 다시 바꿔요: html.dark → html.dark.t-night
    // (색이 그대로인 규칙도 빼지 않아요 — 범위가 붙어 우선순위가 같이 올라가야 서로 덮지 않아요)
    out += dark.replace(/\/\*[\s\S]*?\*\//g, '').replace(/([^{}]+)\{([^{}]*)\}/g, (m, sel, body) => {
      if (/^\s*@/.test(sel)) return m;
      const nb = body.split(';').filter(Boolean).map(d => { const c = d.indexOf(':'); if (c < 0) return d; const p = d.slice(0, c).trim(), v = d.slice(c + 1); return `${p}:${hasColor(v) ? mapValue(p, v, T) : v}`; }).join(';');
      return sel.replace(/html\.dark/g, `html.dark.t-${name}`) + `{${nb}}`;
    }).replace(/\n{2,}/g, '\n');
  }
}
fs.writeFileSync(path.join(ROOT, 'css/themes.css'), out);
console.log('themes.css 만듦 (' + Object.keys(THEMES).length + '개 테마, ' + out.split('\n').length + '줄)');
module.exports = { THEMES };
