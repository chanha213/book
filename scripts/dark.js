// 다크모드 CSS를 app.css에서 자동으로 만들어요 → css/dark.css
// app.css(또는 app.js의 style="" 색)를 고치면 `npm run stamp`가 이 스크립트를 먼저 돌려요. dark.css는 직접 고치지 마세요.
// 색을 바꾸고 싶으면 아래 FIX 표(자주 쓰는 색 → 어두운 화면 색)를 고쳐요. 표에 없는 색은 밝기를 뒤집어 계산해요.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const css = fs.readFileSync(path.join(ROOT, 'css/app.css'), 'utf8');
const js = fs.readFileSync(path.join(ROOT, 'js/app.js'), 'utf8');

// 배경 · 선 · 글자에 두루 쓰는 색. [배경/선에 쓸 때, 글자에 쓸 때]
const FIX = {
  ffffff: ['#1A2029', '#FFFFFF'],   // 카드 / 색 버튼 위 흰 글자는 그대로
  f3f6f9: ['#232A35', '#232A35'],   // 카드 안의 연한 칸(아이콘 칸 · 인용 · 책 고르기) → 카드보다 살짝 밝게. 화면 바탕(--bg)은 아래에서 따로
  eef2f7: ['#232A35', '#232A35'],   // 보조 바탕
  e6ebf1: ['#2A3240', '#2A3240'],   // 헤어라인
  dce3ea: ['#323C4B', '#323C4B'],   // 선
  dce4ee: ['#323C4B', '#323C4B'],
  c3cdd8: ['#46515F', '#6B7785'],
  c9d3df: ['#3A4553', '#6B7785'],
  '0e1621': ['#E8EDF3', '#E8EDF3'], // 본문 글자
  '334155': ['#C5CEDA', '#C5CEDA'],
  '1e2a38': ['#D5DCE5', '#D5DCE5'],
  '2b3a55': ['#C9D3E3', '#C9D3E3'],
  '556270': ['#A3AEBB', '#A3AEBB'], // 보조 글자
  '5f6b79': ['#A3AEBB', '#A3AEBB'],
  '8793a0': ['#7F8B98', '#8C98A5'],
  '2a56c6': ['#3E6AD8', '#8FB0F5'], // 꽂다 파랑: 버튼 바탕(흰 글자가 또렷하게) / 글자
  dde7fa: ['#1E2C4C', '#1E2C4C'],   // 파랑 칩 바탕
  '1d3f8f': ['#A9C2F7', '#A9C2F7'], // 파랑 칩 글자
  f4f7fe: ['#172038', '#172038'],
  f4f7fd: ['#172038', '#172038'],
  eef3fd: ['#1A2440', '#1A2440'],
  eaf0fd: ['#1A2440', '#1A2440'],
  f1f5fd: ['#1A2440', '#1A2440'],
  '7cc4ff': ['#7CC4FF', '#7CC4FF'],
};
const COLOR_PROPS = /^(--[\w-]+|color|background|background-color|background-image|border|border-(top|right|bottom|left)(-color)?|border-color|outline|outline-color|box-shadow|fill|stroke|caret-color|text-decoration-color|accent-color|column-rule|scrollbar-color)$/i;

const hex6 = h => { h = h.toLowerCase(); if (h.length === 3 || h.length === 4) h = h.slice(0, 3).split('').map(c => c + c).join(''); return h.slice(0, 6); };
const toHsl = (r, g, b) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0; const l = (mx + mn) / 2;
  if (mx !== mn){ const d = mx - mn; s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; } return [h, s, l]; };
const fromHsl = (h, s, l) => { const f = n => { const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; };
const hexOf = ([r, g, b]) => '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();

// 표에 없는 색: 밝은 색은 어두운 바탕으로, 어두운 색은 밝은 글자로, 중간 색(강조색)은 조금 밝게
function flip(rgb, isText){
  let [h, s, l] = toHsl(...rgb);
  if (isText){
    if (l > .62) return rgb;                              // 원래 밝은 글자(어두운 바탕 위)는 그대로
    if (l < .42) l = Math.min(.9, .94 - l * .5); else l = Math.min(.82, l + .2);
  } else {
    if (l < .42) return rgb;                              // 원래 어두운 바탕(카메라 화면 등)은 그대로
    if (l > .62) { l = .12 + (1 - l) * .55; s *= .55; } else l = Math.min(.7, l + .04);
  }
  return fromHsl(h, s, l);
}
function mapHex(h, isText){
  const k = hex6(h), f = FIX[k];
  if (f) return f[isText ? 1 : 0];
  return hexOf(flip([0, 2, 4].map(i => parseInt(k.slice(i, i + 2), 16)), isText));
}
function mapValue(prop, val){
  if (prop === '--bg') return '#0F1318';   // 화면 바탕
  const isText = /^(color|caret-color|text-decoration-color|fill)$/i.test(prop) || /^--(ink|mute|faint|acc-ink|.*-ink)$/i.test(prop);
  const shadow = /box-shadow/i.test(prop);
  let out = val.replace(/#([0-9a-f]{6}|[0-9a-f]{3,4})\b/gi, m => mapHex(m.slice(1), isText))
    .replace(/\bwhite\b/gi, isText ? 'white' : '#1A2029');
  out = out.replace(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(,\s*[\d.]+\s*)?\)/gi, (m, r, g, b, a) => {
    const rgb = [+r, +g, +b], lum = (rgb[0] + rgb[1] + rgb[2]) / 3;
    if (shadow) return lum < 80 ? `rgba(0,0,0${a ? a.replace(/[\d.]+/, x => Math.min(1, +x * 2.2).toFixed(2)) : ''})` : m;
    if (!isText && lum > 200 && (!a || +a.replace(/[^\d.]/g, '') >= .5)) { const c = hex6(hexOf(rgb).slice(1)); const d = FIX[c] ? FIX[c][0] : hexOf(flip(rgb, false)); const v = [1, 3, 5].map(i => parseInt(d.slice(i, i + 2), 16)); return `rgba(${v.join(',')}${a || ''})`; }
    if (isText && lum < 120) { const v = flip(rgb, true); return `rgba(${v.join(',')}${a || ''})`; }
    return m;
  });
  return out;
}
const hasColor = v => /#[0-9a-f]{3,8}\b|\bwhite\b|rgba?\(/i.test(v);

function scope(sel){
  return sel.split(',').map(s => s.trim()).filter(Boolean).map(s => {
    if (/^:root\b/.test(s)) return s.replace(/^:root/, 'html.dark');
    if (/^html\b/.test(s)) return s.replace(/^html/, 'html.dark');
    return 'html.dark ' + s;
  }).join(',');
}

// 아주 단순한 CSS 읽기 (주석 제거 → 블록 단위)
function walk(src){
  src = src.replace(/\/\*[\s\S]*?\*\//g, '');
  let i = 0, out = '';
  function block(){
    let res = '';
    while (i < src.length){
      const open = src.indexOf('{', i), close = src.indexOf('}', i);
      if (close !== -1 && (open === -1 || close < open)) { i = close + 1; return res; }
      if (open === -1) { i = src.length; return res; }
      const head = src.slice(i, open).trim(); i = open + 1;
      if (/^@(media|supports|container)/i.test(head)) { const inner = block(); if (inner) res += `${head}{\n${inner}}\n`; continue; }
      if (/^@/.test(head)) { skip(); continue; }   // @keyframes · @font-face 등은 그대로 둬요
      const end = src.indexOf('}', i), body = src.slice(i, end); i = end + 1;
      const decls = body.split(';').map(d => d.trim()).filter(Boolean).map(d => { const c = d.indexOf(':'); return c < 0 ? null : [d.slice(0, c).trim(), d.slice(c + 1).trim()]; }).filter(Boolean);
      // 색과 관련된 선언은 바뀌지 않은 것(var(--acc) 등)도 함께 옮겨요.
      // html.dark를 붙이면 우선순위가 올라가서, 안 옮기면 더 구체적인 원래 규칙(.pri 버튼 등)을 덮어 버려요.
      const colorDecls = decls.filter(([p, v]) => COLOR_PROPS.test(p) && !/url\(/i.test(v));
      const changed = colorDecls.some(([p, v]) => hasColor(v) && mapValue(p, v) !== v);
      const keep = colorDecls.filter(([p, v]) => !/^--/.test(p) || (hasColor(v) && mapValue(p, v) !== v)).map(([p, v]) => `${p}:${hasColor(v) ? mapValue(p, v) : v}`);      // 바탕이 밝게 바뀐 곳(선택된 검정 칩 등)의 흰 글자는 어두운 글자로
      const bgLight = decls.some(([p, v]) => /^background(-color)?$/i.test(p) && (/var\(--ink\)/.test(v) || (() => { const m = mapValue(p, v).match(/#([0-9a-f]{6})/i); if (!m || !/#[0-9a-f]{3,6}/i.test(v)) return false; const c = m[1]; return (parseInt(c.slice(0, 2), 16) + parseInt(c.slice(2, 4), 16) + parseInt(c.slice(4, 6), 16)) / 3 > 150; })()));
      if (bgLight){
        for (const [p, v] of decls) if (/^color$/i.test(p) && /^(#fff(fff)?|white)(\s*!important)?$/i.test(v)) keep.push('color:#0E1621' + (/!important/.test(v) ? '!important' : ''));
        if (!decls.some(([p]) => /^color$/i.test(p))) keep.push('color:#0E1621');   // 글자색을 다른 규칙(흰색)에서 물려받는 경우
      }
      if (/^:root\b|^html\b/.test(head) && decls.some(([p]) => p === 'color-scheme')) keep.unshift('color-scheme:dark');
      // 세그먼트 · 탭에서 선택된 흰 칸은 어두운 화면에서 바탕보다 밝게 (안 그러면 눌려 들어간 구멍처럼 보여요)
      if (/\[aria-(current|checked|pressed|selected)=(true|page)\]/.test(head)) for (let i = 0; i < keep.length; i++) keep[i] = keep[i].replace(/^(background(?:-color)?):#1A2029/, '$1:#3A4454');
      if (keep.length) res += `${scope(head)}{${keep.join(';')}}\n`;
    }
    return res;
  }
  function skip(){ let depth = 1; while (i < src.length && depth){ const c = src[i++]; if (c === '{') depth++; else if (c === '}') depth--; } }
  out = block();
  return out;
}

let out = `/* 자동 생성 파일 · 직접 고치지 마세요 (scripts/dark.js → npm run stamp) */\n` + walk(css);

// app.js 안 style="" 에 직접 쓴 색
const inl = new Set();
for (const m of js.matchAll(/(background|color|border(?:-[a-z]+)?)\s*:\s*(#[0-9A-Fa-f]{3,6})\b/g)) inl.add(m[1] + ':' + m[2]);
for (const k of [...inl].sort()){
  const [p, v] = [k.slice(0, k.indexOf(':')), k.slice(k.indexOf(':') + 1)];
  const nv = mapValue(p, v); if (nv === v) continue;
  out += `html.dark [style*="${k}"]:not(img):not(.ssp):not(.cover):not(.sp):not(.mini){${p}:${nv}!important}\n`;
}
// 표지 · 사진은 살짝만 어둡게
// 화면 전체 바탕으로 쓰는 곳은 연한 칸 색 대신 화면 바탕색으로
out += `html.dark .gm .gm-cta,html.dark .gm .gm-qv{background:#0F1318}\n`;
out += `html.dark img:not([src*="qrserver"]){filter:brightness(.92)}\nhtml.dark ::selection{background:#2C4A8F;color:#fff}\n`;
fs.writeFileSync(path.join(ROOT, 'css/dark.css'), out);
console.log('dark.css 만듦 (' + out.split('\n').length + '줄)');
