{
/* 친구들과 같이 쓰려면 여기에 키를 넣어도 돼요. 단, 페이지 소스를 보면 누구나 키를 볼 수 있어요. */
const KAKAO_KEY = '';
/* 새 책 구매 제휴 링크: 서점 제휴 프로그램(예스24는 링크프라이스)에서 받은 딥링크 주소 형식을 넣으세요. {isbn} 자리에 ISBN이 들어가요.
   비워 두면 세 서점 모두 일반 검색 링크로 열려요(수수료 없음). 하나라도 넣으면 제휴된 서점만 보이고 광고 안내 문구가 표시돼요. */
const AFFIL = { aladin: '', yes24: '', kyobo: '' };
/* 꽂다 공식 판매 사업자 정보 (전자상거래법상 판매 화면에 표시해야 해요) */
/* 토스페이먼츠 결제위젯 클라이언트 키(공개돼도 되는 키). 지금은 토스 문서의 공개 테스트 키예요 → 내 상점 키로 바꾸면 돼요.
   시크릿 키는 Supabase private.app_secrets 'toss_secret_key' 에만 넣어요 (18_toss.sql) */
const TOSS_CK = 'test_gck_docs_Ovk5rk1EwkEbP0W43n07xlzm';
const SHOP = { name: '꽂다', ceo: '박찬하', bizNo: '833-47-01234', mailOrderNo: '신고 면제 (간이과세자)', addr: '제주특별자치도 제주시 조천읍 조천18길 23-2', tel: '',email: 'contact@kkotda.cloud' };
/* Supabase 프로젝트 주소와 anon(public) 키. anon 키는 공개돼도 되는 키예요(데이터는 RLS 규칙으로 보호). service_role 키는 절대 넣지 마세요. */
const SB_URL = 'https://kxvryczwhcyxbcxifhln.supabase.co';
const SB_KEY = 'sb_publishable_-7WdffAiOTX44UWRw7QZ-Q_yJEwLCW9';

const $ = id => document.getElementById(id);
/* 공유: 링크를 url 칸에 따로 넣으면 안드로이드 크롬이 자기 공유 화면(Gmail · LinkedIn …)을 띄워요.
   링크를 글 안에 넣으면 폰 기본 공유 화면(카카오톡 대화방이 맨 위)이 떠요 */
const shareIt = d => { if (!d.url || d.files) return navigator.share(d); const t = d.text || ''; return navigator.share({ title: d.title, text: t.includes(d.url) ? t : (t ? t + '\n' : '') + d.url }); };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const unent = s => { s = String(s ?? ''); if (!/&[#a-z0-9]+;/i.test(s)) return s; const t = document.createElement('textarea'); t.innerHTML = s; return t.value; };   // 책 소개의 &middot; &lsquo; 같은 기호 코드를 글자로 (textarea라 스크립트는 실행되지 않아요)
const tossRet = (() => { const q = new URLSearchParams(location.search); const t = q.get('toss'); if (!t) return null;
  const r = { t, paymentKey: q.get('paymentKey'), orderId: q.get('orderId'), amount: +q.get('amount'), code: q.get('code'), message: q.get('message') };
  history.replaceState(null, '', location.pathname + '#home'); return r; })();
const store = {
  get(k, d){ try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } },
  set(k, v){ try { localStorage.setItem(k, JSON.stringify(v)) } catch {} }
};
// 옛 주소(kkotda.raphaintelligence.com)에서 옮겨 온 이 기기 기록: #import=… (gzip · base64url) — 주소창에서 바로 지워요
const importAtEntry = location.hash.startsWith('#import=') ? location.hash.slice(8) : '';
if (importAtEntry) history.replaceState(null, '', location.pathname + location.search + '#home');
const shareLink = (params, go = '') => location.origin + '/#~' + params + (go ? '&go=' + go : '');   // 공유용 링크 (미리보기 카드가 늘 뜨게)
if (location.hash.startsWith('#~')){
  const h = new URLSearchParams(location.hash.slice(2)), go = h.get('go') || ''; h.delete('go');
  if (go === 'rwrite' && !store.get('profile', null)) store.set('browse', true);
  const q = new URLSearchParams(location.search); for (const [k, v] of h) q.set(k, v);
  history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + (go ? '#' + go : ''));
}
const creatorInviteAtEntry = new URLSearchParams(location.search).get('creator');
if (creatorInviteAtEntry) store.set('creatorInvitePending', creatorInviteAtEntry);
const rvAtEntry = new URLSearchParams(location.search).get('rv');
if (rvAtEntry && !store.get('profile', null)) setTimeout(() => toast('가입하거나 로그인하면 독후감 전체를 이어서 읽을 수 있어요'), 1500);   // 검색 페이지(/r/…)의 「전체 읽기」 → 로그인 뒤 그 글을 열어요
if (rvAtEntry && /^[0-9a-f-]{36}:[\w-]{1,40}$/.test(rvAtEntry)) store.set('rvPending', rvAtEntry);
const getKey = () => store.get('kakaoKey', '') || KAKAO_KEY;
/* 앱 설치(TWA · 홈 화면)와 오프라인 첫 화면을 위한 서비스 워커 — 자동 테스트(navigator.webdriver)에서는 안 써요 */
if ('serviceWorker' in navigator && location.protocol === 'https:' && !navigator.webdriver) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
/* 화면 테마: auto(기기 설정대로) · 기본 · 종이 · 숲 · 벚꽃 · 어둡게 · 밤 서재 — 첫 적용은 index.html <head>에서 해요
   색은 scripts/dark.js(어둡게) · scripts/themes.js(나머지)가 app.css에서 만들어요. bg는 화면 바탕(주소창 색) */
const THEMES = { light: { bg: '#F3F6F9' }, paper: { bg: '#F4EEE4' }, forest: { bg: '#EFF4F0' }, blossom: { bg: '#FBF4F5' }, dark: { bg: '#0F1318', dark: true }, night: { bg: '#14110D', dark: true } };
const darkMQ = matchMedia('(prefers-color-scheme: dark)');
const themeNow = (t = store.get('theme', 'auto')) => t === 'auto' || !THEMES[t] ? (darkMQ.matches ? 'dark' : 'light') : t;
function applyTheme(t = store.get('theme', 'auto')){
  const r = themeNow(t), T = THEMES[r], h = document.documentElement;
  h.classList.toggle('dark', !!T.dark);
  for (const k in THEMES) h.classList.toggle('t-' + k, k === r && k !== 'light' && k !== 'dark');
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', T.bg);
  document.querySelectorAll('#themeSeg [data-theme]').forEach(b => b.setAttribute('aria-checked', String(b.dataset.theme === t)));
}
darkMQ.addEventListener?.('change', () => applyTheme());
document.addEventListener('click', e => { const b = e.target.closest('#themeSeg [data-theme]'); if (!b) return; store.set('theme', b.dataset.theme); applyTheme(b.dataset.theme); });
setTimeout(() => applyTheme(), 0);
const chipHint = el => el?.classList?.toggle('more', el.scrollWidth - el.clientWidth - el.scrollLeft > 4);
document.addEventListener('scroll', e => { if (e.target?.classList?.contains('chips')) chipHint(e.target); }, true);
addEventListener('resize', () => document.querySelectorAll('.chips').forEach(chipHint));
let RV_RW = { points: 500, min_chars: 200 };   // 공개 독후감 보상 (운영자 화면에서 바꿔요 · 서버 값으로 덮어써요)
let sb = null, sbUser = null, sbProviders = {}, syncState = '동기화 준비 중', pushT = 0, pushing = null;
let pushed = store.get('cloudPushed', { b: {}, r: {} });
/* 저자 칸 다듬기: 국립중앙도서관 자료는 「지은이: 찰리 맥커시 ;옮긴이: 이진경」 「한강 지음」처럼 역할이 붙어 와요.
   지은 사람 이름만 남기고, 옮긴이 · 그림 · 감수는 빼요 (작가 화면이 「지은이: … ;옮긴이: …」로 열리지 않게) */
const AU_ROLE_OUT = /^(옮긴이|옮김|역자|역|번역|그림|그린이|삽화|사진|감수|엮은이|엮음|편|편저|기획|해설)\s*[:：]|\s(옮김|역|번역|그림|그림책|감수|엮음|편)$/;
function auClean(list){
  const out = [];
  for (const raw of [].concat(list || [])) for (let a of String(raw || '').split(/\s*[;；]\s*|\s*,\s*|\s+\/\s+/)){
    a = a.trim(); if (!a || AU_ROLE_OUT.test(a)) continue;
    a = a.replace(/^(지은이|지음|저자|저|글|글쓴이|작가|원작|원저|시)\s*[:：]\s*/, '').replace(/\s*\[.*?\]\s*/g, ' ').replace(/\s+(지음|저|글|著|외|외\s*\d+인|등)$/, '').replace(/^[:：\s]+|[:：\s]+$/g, '').trim();
    if (a && !out.includes(a)) out.push(a);
  }
  return out;
}
let lib = store.get('library', []);
{ let fixed = false; for (const b of lib){ if (!Array.isArray(b.authors)) continue; const c = auClean(b.authors); if (c.join('|') !== b.authors.join('|')){ b.authors = c; fixed = true; } } if (fixed) store.set('library', lib); }   // 예전에 저장된 책도 한 번 다듬어요
const saveLib = () => {
  // 다 읽은 날(doneAt): 독서 결산 카드에 써요. 예전 기록은 마지막으로 고친 날로 채워요
  // doneOld: '예전에 읽은 책'(가입하면서 옛날 책을 한꺼번에 꽂을 때) → 이번 달 · 올해 결산 숫자에서 빼요
  for (const b of lib){ if (b.status === 'done'){ if (!b.doneAt) b.doneAt = b.touched || b.addedAt || Date.now(); } else { if (b.doneAt) delete b.doneAt; if (b.doneOld) delete b.doneOld; } }
  store.set('library', lib); schedulePush();
};
const findBook = isbn => lib.find(b => b.isbn === isbn);
const STATUS = [['want', '읽고 싶어요', '읽고 싶음'], ['reading', '읽는 중', '읽는 중'], ['done', '다 읽었어요', '다 읽음']];
const badgeOf = s => (STATUS.find(x => x[0] === s) || STATUS[0])[2];
const owns = b => b?.own !== false && !b?.gone;
const reads = b => owns(b) || (!!b?.borrowed && !b?.gone);   // 빌려 읽는 책(도서관 · 친구 · 전자책)도 읽기 기록은 해요   // own false = 아직 없는 책(갖고 싶은 책), gone = 팔았거나 준 책(읽은 기록만 남김)
const ownBadge = b => b.gone ? '떠나보냄' : !owns(b) && b.borrowed ? badgeOf(b.status) + ' · 빌림' : owns(b) ? badgeOf(b.status) : b.status === 'want' ? '갖고 싶음' : badgeOf(b.status) + ' · 없음';
let toastT;
function toast(t){ const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2600); }

/* ---------- 표지 ---------- */
const PAL = [['#DCE4EE','#1A2533'],['#4A6FA5','#F4F7FB'],['#2A56C6','#EEF2F7'],['#3C4A6B','#EEF2F7'],['#A9C4CF','#142430'],['#0E1621','#DDE5EE'],['#24324A','#F4D35E'],['#C9D3DF','#1E2A38'],['#5B6B8C','#F4F7FB']];
const palOf = b => { let h = 2166136261; for (const c of (b.isbn || b.title || '')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return PAL[(h >>> 0) % PAL.length]; };
const authorsOf = b => (b.authors || []).join(', ');
/* 예스24 사진 (supabase/53): 책등 · 뒷표지가 있는 책은 앞표지도 예스24 것으로 맞춰요 (도서관 · 카카오 표지와 섞이지 않게) */
let ART = store.get('art3', {});
const y24 = a => a?.f && a.i ? `https://image.yes24.com/goods/${a.i}/L` : '';   // 데이터 아끼기: 목록 · 책장 · 홈은 L, 크게 볼 때만 coverHi로 XL
function cover(b, badge){
  const yu = y24(ART[b.isbn]); if (yu && !/#hi$/.test(b.cover || '')) b = { ...b, cover: yu };
  else if (/^https:\/\/image\.yes24\.com\/goods\/\d+\/XL$/.test(b.cover || '')) b = { ...b, cover: b.cover.replace(/\/XL$/, '/L') };   // 예전에 XL로 저장한 표지도 작게
  const [bg, ink] = palOf(b);
  return `<div class="cover${badge ? ' hasb' : ''}" style="background:${bg};color:${ink}">
    ${badge ? `<span class="badge">${esc(badge)}</span>` : ''}
    <span class="ct serif">${esc(b.title)}</span><span class="ca">${esc(authorsOf(b))}</span>
    ${b.cover ? `<img src="${esc(b.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ''}</div>`;
}
document.addEventListener('error', e => { if (e.target.tagName === 'IMG' && e.target.closest('.cover,.mini')) e.target.remove(); }, true);

/* ---------- ISBN ---------- */
function normalize(raw){
  const s = String(raw).toUpperCase().replace(/[^0-9X]/g, '');
  if (s.length === 13 && /^97[89]\d{10}$/.test(s)){
    let sum = 0; for (let i = 0; i < 12; i++) sum += +s[i] * (i % 2 ? 3 : 1);
    return (10 - sum % 10) % 10 === +s[12] ? s : null;
  }
  if (s.length === 10 && /^\d{9}[\dX]$/.test(s)){
    let sum = 0; for (let i = 0; i < 10; i++) sum += (s[i] === 'X' ? 10 : +s[i]) * (10 - i);
    if (sum % 11) return null;
    const b = '978' + s.slice(0, 9); let t = 0; for (let i = 0; i < 12; i++) t += +b[i] * (i % 2 ? 3 : 1);
    return b + ((10 - t % 10) % 10);
  }
  return null;
}

/* ---------- 책 정보 검색 ---------- */
const T = () => ({ signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined });
const won = n => n > 0 ? n.toLocaleString('ko-KR') + '원' : '';
/* 카카오 호출: 실패하면 카카오가 보낸 이유를 그대로 담아서 알려줘요 */
async function kakaoSearch(key, isbn){
  let r;
  try { r = await fetch('https://dapi.kakao.com/v3/search/book?target=isbn&size=1&query=' + isbn, { ...T(), headers: { Authorization: 'KakaoAK ' + key } }); }
  catch (e){ throw Object.assign(new Error('network'), { kind: 'net', detail: e?.name === 'TimeoutError' ? '응답 시간 초과' : '인터넷 연결 또는 접속 차단' }); }
  const body = await r.json().catch(() => ({}));
  if (!r.ok){
    const detail = `${r.status} ${body.errorType || ''} ${body.message || body.msg || ''}`.replace(/\s+/g, ' ').trim();
    throw Object.assign(new Error('kakao'), { kind: r.status === 401 ? 'key' : r.status === 429 ? 'quota' : r.status === 403 ? 'perm' : 'other', detail });
  }
  return body;
}
function kakaoHelp(e){
  const d = e.detail ? ` (${e.detail})` : '';
  return { key: '카카오 키가 올바르지 않아요. REST API 키인지 확인해주세요', perm: '카카오 앱에서 이 검색 기능이 꺼져 있거나 접근이 막혀 있어요', quota: '카카오 검색 한도를 넘었어요. 잠시 후 다시 해주세요',
    net: '카카오 서버에 연결하지 못했어요', other: '카카오 검색 중 오류가 났어요' }[e.kind || 'other'] + d;
}
/* 서버가 대신 조회 (09_book_lookup.sql): 기기에 키가 없어도 국립중앙도서관 · 카카오 정보를 받아요 */
let srvLook = store.get('srvLook', { nl: false, kakao: false });
const srvMemo = new Map();
function srvInfo(isbn){
  if (!sb || !/^97[89]\d{10}$/.test(isbn || '')) return Promise.resolve(null);
  if (!srvMemo.has(isbn)) srvMemo.set(isbn, sb.rpc('book_info', { p_isbn: isbn }).then(({ data, error }) => error ? null : data).catch(() => null));
  return srvMemo.get(isbn);
}
async function loadSrvLook(){
  if (!sb) return;
  const { data, error } = await sb.rpc('lookup_status');
  srvLook = !error && data ? { nl: !!data.nl, kakao: !!data.kakao, lib: !!data.lib } : { nl: false, kakao: false, lib: false };
  store.set('srvLook', srvLook); if (view === 'home') $('keyNotice').classList.add('hide');
}
async function fromKakao(isbn){
  const key = getKey();
  const d = key ? (await kakaoSearch(key, isbn)).documents?.[0] : srvLook.kakao ? (await srvInfo(isbn))?.kakao : null;
  if (!d) return null;
  return { src: '카카오', title: d.title, authors: d.authors, translators: d.translators, publisher: d.publisher,
    date: d.datetime?.slice(0, 10), desc: d.contents, cover: d.thumbnail, price: won(d.price), link: d.url };
}
async function fromGoogle(isbn){
  const r = await fetch('https://www.googleapis.com/books/v1/volumes?q=isbn:' + isbn, T()); if (!r.ok) throw new Error('g');
  const v = (await r.json()).items?.[0]?.volumeInfo; if (!v) return null;
  return { src: 'Google Books', title: [v.title, v.subtitle].filter(Boolean).join(': '), authors: v.authors, publisher: v.publisher,
    date: v.publishedDate, pages: v.pageCount, desc: v.description, cats: v.categories,
    cover: (v.imageLinks?.thumbnail || '').replace('http:', 'https:'), link: v.infoLink };
}
async function fromOpenLibrary(isbn){
  const r = await fetch('https://openlibrary.org/api/books?format=json&jscmd=data&bibkeys=ISBN:' + isbn, T()); if (!r.ok) throw new Error('ol');
  const v = (await r.json())['ISBN:' + isbn]; if (!v) return null;
  return { src: 'Open Library', title: v.title, authors: v.authors?.map(a => a.name), publisher: v.publishers?.[0]?.name,
    date: v.publish_date, pages: v.number_of_pages, cover: v.cover?.medium, link: v.url };
}
/* 국립중앙도서관 ISBN 서지정보: 국내 책 쪽수(PAGE)가 들어 있어요. 인증키 필요 */
const getSeoji = () => store.get('seojiKey', '');
async function seojiDoc(isbn, key = getSeoji()){
  let r; try { r = await fetch(`https://www.nl.go.kr/seoji/SearchApi.do?cert_key=${encodeURIComponent(key)}&result_style=json&page_no=1&page_size=1&isbn=${isbn}`, T()); }
  catch { throw new Error('국립중앙도서관에 연결하지 못했어요 (네트워크)'); }
  if (!r.ok) throw new Error(`국립중앙도서관 오류 (HTTP ${r.status})`);
  const d = await r.json();
  if (d.RESULT === 'ERROR') throw new Error(d.ERR_MESSAGE || '인증키 오류');
  return d.docs?.[0] || null;
}
const pagesOf = s => { const m = String(s || '').replace(/,/g, '').match(/(\d{2,5})\s*(p|쪽|페이지)/i) || String(s || '').match(/^\s*(\d{2,5})\s*$/); return m ? +m[1] : 0; };
/* 장르: ISBN 부가기호(EA_ADD_CODE, 예: 03810)의 끝 세 자리(한국십진분류)와 첫 자리(독자 대상)로 나눠요. 없으면 KDC를 써요 */
const GENRES = ['한국문학', '외국문학', '시', '에세이', '어린이', '인문', '사회', '경제·경영', '교육', '과학', '기술·실용', '예술', '언어', '역사', '여행', '종교', '학습', '총류'];
function genreOf(add, kdc){
  const a = String(add || '').replace(/\D/g, ''); let c3 = '', rd = '';
  if (a.length === 5){ rd = a[0]; c3 = a.slice(2); }
  else { const k = String(kdc || '').match(/^\d{1,3}/); if (k) c3 = k[0].padEnd(3, '0'); }
  if (!/^\d{3}$/.test(c3)) return '';
  if (rd === '7') return '어린이';
  if (rd === '5' || rd === '6') return '학습';
  const [d1, d2, d3] = c3;
  if (d1 === '8'){ if (d3 === '1') return '시'; if (d3 === '4' || d3 === '6') return '에세이'; return d2 === '1' ? '한국문학' : '외국문학'; }
  return { 0: '총류', 1: '인문', 2: '종교', 3: d2 === '2' ? '경제·경영' : d2 === '7' ? '교육' : '사회', 4: '과학', 5: '기술·실용', 6: '예술', 7: '언어', 9: d2 === '8' ? '여행' : '역사' }[d1] || '';
}
const nlDoc = async isbn => getSeoji() ? seojiDoc(isbn) : (await srvInfo(isbn))?.nl || null;
async function fromSeoji(isbn){
  if (!getSeoji() && !srvLook.nl) return null;
  const v = await nlDoc(isbn); if (!v) return null;
  const dt = String(v.PUBLISH_PREDATE || v.REAL_PUBLISH_DATE || '');
  return { src: '국립중앙도서관', title: v.TITLE, authors: v.AUTHOR ? auClean(v.AUTHOR) : [], publisher: v.PUBLISHER,
    date: dt.length >= 8 ? `${dt.slice(0, 4)}-${dt.slice(4, 6)}-${dt.slice(6, 8)}` : dt, pages: pagesOf(v.PAGE) || undefined, cover: v.TITLE_URL || undefined, price: v.PRE_PRICE ? won(+String(v.PRE_PRICE).replace(/\D/g, '')) : undefined,
    addCode: v.EA_ADD_CODE || undefined, genre: genreOf(v.EA_ADD_CODE, v.KDC) || undefined };
}
async function lookup(isbn){
  const res = await Promise.allSettled([fromKakao(isbn), fromGoogle(isbn), fromOpenLibrary(isbn), fromSeoji(isbn)]);
  const kerr = res[0].status === 'rejected' ? res[0].reason : null;
  store.set('kakaoLast', kerr ? kakaoHelp(kerr) : (getKey() ? (res[0].value ? '정상' : '카카오에 이 ISBN 정보가 없음') : '키 없음'));
  const hits = res.filter(r => r.status === 'fulfilled' && r.value).map(r => r.value);
  if (!hits.length) return { book: null, kerr };
  const book = { isbn, srcs: hits.map(h => h.src) };
  const empty = v => v == null || v === '' || (Array.isArray(v) && !v.length);
  for (const h of hits) for (const [k, v] of Object.entries(h)) if (k !== 'src' && empty(book[k]) && !empty(v)) book[k] = v;
  const sj = hits.find(h => h.src === '국립중앙도서관'); if (sj?.pages) book.pages = sj.pages;
  if (book.desc) book.desc = unent(String(book.desc).replace(/<[^>]*>/g, ''));
  return { book, kerr };
}

/* ---------- 라우팅 ---------- */
const VIEWS = ['login', 'signup', 'home', 'scan', 'result', 'library', 'friends', 'libfind', 'reviews', 'rwrite', 'rpost', 'market', 'sell', 'fshelf', 'author', 'loans', 'my', 'set', 'trust', 'pay', 'checkout', 'goal', 'groups', 'gcreate', 'gassign', 'gq', 'glog', 'gcorr', 'gwait', 'welcome', 'purpose', 'camintro', 'shelved', 'save', 'game', 'gmake', 'gadmin', 'creatoradmin'];
let gPend = null;
const PRE_AUTH = ['login', 'signup', 'welcome', 'purpose', 'camintro', 'game'];   // game: 가입 전에도 책 제목 맞히기를 할 수 있어요   // 만 14세 미만 · 보호자 동의 대기 중
const SPLIT = { result: ['library', 'home', 'reviews', 'my', 'friends', 'groups'], rpost: ['reviews', 'home', 'my', 'library'], gq: ['groups'], glog: ['groups'], gcorr: ['groups'], gassign: ['groups'] };
const SPLIT_PH = { library: '책을 고르면 여기에서 바로 볼 수 있어요', reviews: '독후감을 고르면 여기에서 읽을 수 있어요' };
const wideQ = matchMedia('(min-width:1024px)'), midQ = matchMedia('(min-width:768px)');
let splitLeft = '';
let au = { name: '' };   // 보고 있는 작가 (renderAuthor)
let view = '', resFrom = 'home', resChild = '', current = null, isOwned = false, libFilter = 'all';
function route(){
  const raw = location.hash.slice(1) || 'home';
  let h = raw;
  if (raw === 'want'){ libFilter = 'want'; h = 'library'; }
  if (!VIEWS.includes(h) || (h === 'result' && !current) || (h === 'rpost' && !rpKey) || (h === 'fshelf' && !fsId) || (h === 'author' && !au.name) || (h === 'checkout' && !coId)){
    h = 'home'; if (raw !== 'home') history.replaceState(null, '', location.pathname + location.search + '#home');   // 주소도 홈으로 맞춰야 다음 이동이 먹혀요
  }
  if (gPend && h !== 'gwait'){ h = 'gwait'; history.replaceState(null, '', location.pathname + location.search + '#gwait'); }
  if (!gPend && h === 'gwait') h = 'home';
  if (h === 'signup' && !signupVia && h !== 'gwait'){ if (raw !== 'login'){ location.replace('#login'); return; } h = 'login'; }
  else if (h !== 'gwait' && !profile && !store.get('browse', false) && !PRE_AUTH.includes(h)){   // 처음 온 사람은 가입 없이 시작 화면부터
    if (raw !== 'welcome'){ location.replace('#welcome'); return; }
    h = 'welcome';
  }
  if (view === 'scan' && h !== 'scan') stopCam();
  if (view === 'rwrite' && h !== 'rwrite') autosaveDraft();
  if (view !== h) closeSheet();
  // 책 정보에서 뒤로 가면 들어오기 전 화면으로. 책 정보에서 잠깐 들른 화면(독후감 보기 등)에서 돌아온 건 '들어온 곳'으로 치지 않아요
  if (view === 'result' && h !== 'result') resChild = h;
  if (h === 'result' && view && view !== 'result' && !['login', 'signup'].includes(view)){ if (view !== resChild) resFrom = view; resChild = ''; }
  const prevView = view, prevLeft = splitLeft || view;
  if (h === 'scan' && prevView !== 'scan' && prevView !== 'result' && prevView !== 'shelved'){ if (prevView !== 'camintro'){ scanSess = 0; scanBatch = []; } scanCard = null; drawScanCard(); }
  view = h;
  // 넓은 화면(1024px 이상): 목록은 왼쪽에 두고, 고른 책·글·숙제는 오른쪽 칸에 열어요
  const allow = SPLIT[h];
  if (!allow) splitLeft = '';
  else if (allow.includes(prevView)) splitLeft = prevView;
  else if (!allow.includes(splitLeft)) splitLeft = '';
  const wide = wideQ.matches, split = wide && !!splitLeft, ph = wide && !split && !!SPLIT_PH[h];
  for (const v of VIEWS){
    const el = $('v-' + v);
    el.classList.toggle('on', v === h || (split && v === splitLeft));
    el.classList.toggle('right', split && v === h);
    el.classList.toggle('left', split && v === splitLeft);
  }
  document.body.classList.toggle('split', split);
  document.body.classList.toggle('rwide', split && ['gq', 'glog', 'gcorr', 'gassign'].includes(h));
  document.body.classList.toggle('splitPh', ph);
  if (ph) $('splitPhT').textContent = SPLIT_PH[h];
  document.body.classList.toggle('noNav', ['scan', 'login', 'signup', 'gwait', 'welcome', 'purpose', 'camintro', 'shelved', 'save'].includes(h));
  document.body.classList.toggle('noTabs', ['scan', 'result', 'login', 'signup', 'libfind', 'rwrite', 'rpost', 'sell', 'fshelf', 'author', 'loans', 'set', 'trust', 'pay', 'checkout', 'goal', 'gcreate', 'gassign', 'gq', 'glog', 'gcorr', 'gwait', 'welcome', 'purpose', 'camintro', 'shelved', 'save', 'game', 'gmake', 'gadmin', 'creatoradmin'].includes(h));
  { const r = themeNow();   // 주소창 색: 스캔은 늘 어둡게, 나머지는 테마 바탕색 (기본 테마에서만 화면별 색)
    document.querySelector('meta[name=theme-color]').content = h === 'scan' ? '#0B1118' : r !== 'light' ? THEMES[r].bg : h === 'libfind' ? '#E3EAF1' : ['reviews', 'rwrite', 'rpost'].includes(h) ? '#FFFFFF' : '#F3F6F9'; }
  const th = split ? splitLeft : h, tab = th === 'friends' ? 'my' : th === 'market' ? 'reviews' : ['groups', 'gq', 'glog', 'gcorr', 'gassign', 'gcreate'].includes(th) ? (midQ.matches ? 'groups' : 'reviews') : th;
  for (const a of document.querySelectorAll('nav.tabs a[data-tab]')) a.classList.toggle('on', a.dataset.tab === tab);
  ({ login: renderLogin, signup: renderSignup, home: renderHome, scan: startCam, result: renderResult, library: renderLib, friends: renderFriends, libfind: renderLibFind, reviews: renderReviews, rwrite: renderWrite, rpost: renderPost, market: renderMarket, sell: renderSell, fshelf: renderFShelf, author: renderAuthor, loans: renderLoans, my: renderMy, set: renderSet, trust: renderTrust, pay: renderPay, checkout: renderCheckout, goal: renderGoal, groups: renderGroups, gcreate: renderGCreate, gassign: renderGAssign, gq: renderGQ, glog: renderGLog, gcorr: renderGCorr, gwait: renderGWait, welcome: () => {}, purpose: renderPurpose, camintro: () => {}, shelved: renderShelved, save: renderSave, game: renderGame, gmake: renderGmake, gadmin: renderGadmin, creatoradmin: renderCreatorAdmin })[h]();
  updateReqDot(); drawNavMe();
  if (split) $('v-' + h).scrollTop = 0;
  if (!(split && splitLeft === prevLeft) && !(wide && !split && h === prevLeft && prevView !== h && SPLIT[prevView])) window.scrollTo(0, 0);
}
addEventListener('hashchange', route);
function drawNavMe(){
  const el = $('navMe'); if (!el) return;
  if (sbUser && !(sbUser.id in PC) && !drawNavMe.ld){ drawNavMe.ld = 1; loadProfiles([sbUser.id]).then(() => { drawNavMe.ld = 0; if (PC[sbUser.id]?.avatar){ drawNavMe(); if (view === 'my') renderMy(); if (view === 'set') renderSet(); } }, () => { drawNavMe.ld = 0; }); }
  // 둘러보는 중(프로필 없음)에도 빈 상자가 아니라 '가입하기'가 보여요
  el.innerHTML = profile ? `<span class="av">${avIn(sbUser?.id, profile.nick)}</span><span><b>${esc(profile.nick)}</b><small>${sbUser ? '로그인됨' : '이 기기에 저장 중'}</small></span>`
    : '<span class="av">?</span><span><b>둘러보는 중</b><small>가입하면 서재가 저장돼요</small></span>';
}
wideQ.addEventListener('change', () => { if (view) route(); });
document.querySelector('nav.tabs a[data-tab=library]').addEventListener('click', () => { libFilter = 'all'; });

/* ---------- 00 로그인 · 가입 ----------
   지금은 서버가 없어서 소셜 계정과 실제로 연결하지는 않아요.
   어떤 버튼으로 시작했는지만 기억하고, 프로필(닉네임·약관 동의)은 이 기기에 저장해요. */
let profile = store.get('profile', null), signupVia = '', agree = {};
const PROV = { kakao: '카카오', naver: '네이버', google: 'Google', apple: 'Apple', email: '이메일' };
const TERMS = [['tos', true, '서비스 이용약관'], ['privacy', true, '개인정보 수집·이용 동의'], ['marketing', false, '신간·이벤트 소식 받기']];
const DOCS = {
  tos: ['서비스 이용약관', '꽂다는 책 기록·독후감·모임·수업 서비스와 도서 판매, 회원 간 중고 거래 중개를 제공해요. 회원이 쓴 글의 저작권은 회원에게 있고, 회원 간 중고 거래에서 꽂다는 중개자예요. 구매한 책은 받은 날부터 7일 안에 반품할 수 있어요. 책 정보는 외부 자료에서 가져와 정확하지 않을 수 있어요. 자세한 내용은 전문을 확인해 주세요.'],
  privacy: ['개인정보 수집·이용 동의', '로그인하면 계정 정보(이메일 또는 소셜 계정 식별값), 닉네임, 서재·독후감 기록을 Supabase 서버에 저장해 여러 기기에서 불러와요. 독후감은 공개 범위에 맞게 보여요: 전체 공개는 로그인한 모든 사용자, 친구 공개는 친구, 나만 보기는 나만. 독후감 사진도 서버에 올라가요(주소를 아는 사람은 볼 수 있으니 민감한 사진은 올리지 마세요). 좋아요와 댓글은 그 글을 볼 수 있는 사람에게 보여요. 수업에서 선생님이 AI 첨삭 초안을 쓰면 독서록 본문이 Anthropic(Claude)으로 보내지며, 학습에는 쓰이지 않아요. 둘러보기로 쓰면 이 기기에만 저장돼요. 기기에 넣은 API 키는 이 기기에만 저장돼요. 마이에서 회원 탈퇴하면 서버의 정보가 모두 지워져요.'],
  age: ['만 14세 이상 확인', '만 14세 미만은 보호자 동의가 필요해요.'],
  marketing: ['신간·이벤트 소식', '선택 항목이에요. 지금은 알림을 보내는 기능이 없어서 동의 여부만 기억해요.']
};
function showDoc(id){ const [t, b] = DOCS[id]; sheet(`<h3>${esc(t)}</h3><p style="margin:0;color:var(--mute);font-size:14px">${esc(b)}</p>${{ tos: 'terms.html', privacy: 'privacy.html' }[id] ? `<p style="margin:8px 0 0;font-size:14px"><a href="${{ tos: 'terms.html', privacy: 'privacy.html' }[id]}" target="_blank" rel="noopener" style="color:var(--acc);text-decoration:underline">전문 보기</a></p>` : ''}<div class="acts"><button class="sbtn ghostb" data-x>닫기</button></div>`); }
function renderLogin(){
  const last = store.get('lastProv', '');
  document.querySelectorAll('[data-recent]').forEach(el => el.classList.toggle('hide', el.dataset.recent !== last));
}
document.querySelectorAll('[data-prov]').forEach(btn => btn.addEventListener('click', () => {
  if (sb) return cloudLogin(btn.dataset.prov);
  signupVia = btn.dataset.prov; agree = { tos: false, privacy: false, age: false, marketing: false };
  if (signupVia !== 'email') toast(`${PROV[signupVia]} 계정 연결은 아직 준비 중이에요. 이 기기에 서재를 만들어 시작할게요`);
  location.hash = 'signup';
}));
$('hSearch').addEventListener('submit', e => {
  e.preventDefault(); const v = $('hsIn').value.trim(); if (!v) return $('hsIn').focus();
  $('hsIn').blur();
  const isbn = normalize(v);
  if (!isbn) return showCands(v);
  const own = findBook(isbn); if (own) return openResult(own, true);   // ISBN이면 바로 책 정보
  toast('책 정보를 찾는 중…');
  lookup(isbn).then(({ book }) => book ? openResult({ ...book, status: 'want', progress: 0, own: true, shelf: store.get('lastShelf', '') }, false) : toast(`ISBN ${isbn}에 해당하는 책을 찾지 못했어요`))
    .catch(() => toast('검색 중 오류가 났어요. 인터넷 연결을 확인해주세요'));
});
$('browseBtn').addEventListener('click', () => { store.set('browse', true); location.hash = 'home'; });
document.querySelectorAll('[data-doc]').forEach(b => b.addEventListener('click', () => showDoc(b.dataset.doc)));
function renderSignup(){
  $('via').textContent = sbUser ? `${PROV[signupVia] || '계정'}${euro(PROV[signupVia] || '계정')} 로그인했어요 · 닉네임만 정하면 끝나요` : signupVia === 'email' ? '이 기기에서 시작해요' : `${PROV[signupVia]}로 시작 · 계정 연결은 준비 중이라 이 기기에 저장돼요`;
  if (!$('nick').value){ const m = sbUser?.user_metadata || {}; $('nick').value = (profile?.nick || m.nickname || m.name || m.full_name || m.preferred_username || '책벌레').slice(0, 10); }
  renderTerms();
}
function renderTerms(){
  const all = TERMS.every(([id]) => agree[id]);
  const tick = '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path class="tick" d="M6 12.5l4 4L18 8.5"/></svg>';
  $('terms').innerHTML = `<button class="chk all" role="checkbox" aria-checked="${all}" data-t="all"><span class="dot"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>약관 전체 동의</button>` +
    TERMS.map(([id, req, label]) => `<div class="trow"><button class="chk" role="checkbox" aria-checked="${!!agree[id]}" data-t="${id}">${tick}<span><em class="${req ? 'rq' : ''}">${req ? '[필수]' : '[선택]'}</em> ${esc(label)}</span></button>
      <button class="more" data-doc2="${id}" aria-label="${esc(label)} 보기"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8793A0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button></div>`).join('');
  const nick = $('nick').value.trim();
  $('nickLen').textContent = `${$('nick').value.length}/10`;
  document.querySelectorAll('[data-age]').forEach(b => b.setAttribute('aria-checked', b.dataset.age === ageSel));
  $('grdBox').classList.toggle('hide', ageSel !== 'kid');
  const kid = ageSel === 'kid', gOk = !kid || ($('gName').value.trim() && contactOk($('gContact').value));
  const terms = TERMS.filter(t => t[1]).every(([id]) => agree[id]);
  const ready = terms && nick.length > 0 && !!ageSel && gOk;
  $('startBtn').disabled = !ready;
  $('startBtn').textContent = ready ? (kid && sbUser ? '보호자에게 동의 요청하기' : '내 서재 시작하기') : !nick ? '닉네임을 입력해 주세요' : !ageSel ? '나이를 골라 주세요' : !gOk ? '보호자 정보를 적어 주세요' : '필수 약관에 동의해 주세요';
}
$('terms').addEventListener('click', e => {
  const d = e.target.closest('[data-doc2]'); if (d) return showDoc(d.dataset.doc2);
  const c = e.target.closest('[data-t]'); if (!c) return;
  if (c.dataset.t === 'all'){ const v = !TERMS.every(([id]) => agree[id]); TERMS.forEach(([id]) => agree[id] = v); }
  else agree[c.dataset.t] = !agree[c.dataset.t];
  renderTerms();
});
$('nick').addEventListener('input', renderTerms);
let ageSel = '';
const contactOk = v => { v = String(v || '').trim(); return /^01[016789][- ]?\d{3,4}[- ]?\d{4}$/.test(v) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); };
document.querySelector('.agebox').addEventListener('click', e => { const b = e.target.closest('[data-age]'); if (!b) return; ageSel = b.dataset.age; renderTerms(); if (ageSel === 'kid') setTimeout(() => $('gName').focus(), 50); });
$('gName').addEventListener('input', renderTerms); $('gContact').addEventListener('input', renderTerms);
$('startBtn').addEventListener('click', async () => {
  if (sbUser){
    const nick = $('nick').value.trim();
    $('startBtn').disabled = true; $('startBtn').textContent = '저장 중…';
    const { error } = await sb.from('profiles').update({ nick, marketing: !!agree.marketing, agreed_at: new Date().toISOString() }).eq('id', sbUser.id);
    if (error){ toast('저장하지 못했어요: ' + error.message); renderTerms(); return; }
    if (ageSel === 'kid'){   // 만 14세 미만: 보호자 동의를 받을 때까지 기다려요(서재 동기화 등은 하지 않아요)
      const { error: ge } = await sb.rpc('request_guardian', { p_name: $('gName').value.trim(), p_contact: $('gContact').value.trim() });
      if (ge){ toast('보호자 동의 요청을 만들지 못했어요: ' + '잠시 뒤 다시 해 주세요'); renderTerms(); return; }
      gPend = { nick }; location.hash = 'gwait'; return;
    }
    await afterCloudProfile({ nick, marketing: !!agree.marketing }); return;
  }
  profile = { nick: $('nick').value.trim(), via: signupVia, marketing: !!agree.marketing, agreedAt: Date.now() };
  store.set('profile', profile); store.set('lastProv', signupVia); store.set('browse', false);
  toast(`${profile.nick}님, 환영해요!`); location.hash = 'home';
});

/* ---------- 만 14세 미만: 보호자 동의 대기 (17_guardian.sql) ---------- */
let gwRow = null, gwPoll = 0;
const gwUrl = t => location.origin + location.pathname.replace(/[^/]*$/, '') + 'guardian.html?t=' + t;
async function renderGWait(){
  const box = $('gwBody');
  if (!sbUser){ box.innerHTML = '<p>로그인 정보를 불러오는 중…</p>'; return; }
  const { data } = await sb.from('guardian_consents').select('token,guardian_name,guardian_contact,status,requested_at').eq('user_id', sbUser.id).maybeSingle();
  gwRow = data;
  if (!data){ box.innerHTML = `<h1>보호자 정보를 다시 적어 주세요</h1><p>보호자 동의 요청을 찾지 못했어요.</p><button class="sbtn" id="gwEdit">보호자 정보 적기</button><button class="gw-out" id="gwOut">로그아웃</button>`; return; }
  const left = Math.max(0, Math.ceil((new Date(data.requested_at).getTime() + 5 * 864e5 - Date.now()) / 864e5));
  const url = gwUrl(data.token), phone = /^01/.test(data.guardian_contact) ? data.guardian_contact.replace(/\D/g, '') : '', mail = /@/.test(data.guardian_contact) ? data.guardian_contact : '';
  const msg = `[꽂다] ${gPend?.nick || profile?.nick || ''}이(가) 독서 앱 꽂다에 가입하려고 해요. 만 14세 미만이라 보호자님의 동의가 필요해요. 아래 링크에서 내용을 확인하고 동의해 주세요.\n${url}`;
  box.innerHTML = data.status === 'denied'
    ? `<div class="gw-ic deny">✕</div><h1>보호자가 동의하지 않았어요</h1><p>보호자 동의 없이는 꽂다 계정을 쓸 수 없어요. 가입 정보는 곧 지워져요.<br>보호자와 이야기한 뒤 다시 요청할 수 있어요.</p>
       <button class="sbtn" id="gwEdit">다시 요청하기</button><div class="gw-sub"><button id="gwOut">로그아웃</button><span aria-hidden="true">·</span><button id="gwDel">가입 취소</button></div>`
    : `<div class="gw-ic">✉</div><h1>보호자 동의를 기다리고 있어요</h1>
       <p><b>${esc(data.guardian_name)}</b>님께 아래 링크를 보내 주세요. 보호자가 동의하면 바로 꽂다를 쓸 수 있어요.</p>
       <div class="gw-link"><span>${esc(url)}</span></div>
       <div class="gw-acts">${phone ? `<a class="sbtn" href="sms:${phone}?body=${encodeURIComponent(msg)}">문자로 보내기</a>` : ''}${mail ? `<a class="sbtn" href="mailto:${esc(mail)}?subject=${encodeURIComponent('[꽂다] 보호자 동의 요청')}&body=${encodeURIComponent(msg)}">이메일로 보내기</a>` : ''}
         <button class="sbtn ghostb" id="gwShare">${navigator.share ? '카카오톡 등으로 공유' : '링크 복사'}</button></div>
       <p class="gw-note">동의 기한: <b>${left}일</b> 남았어요. 기한 안에 동의가 없으면 가입 정보가 지워져요.</p>
       <button class="sbtn ghostb" id="gwCheck">보호자가 동의했는지 확인</button>
       <div class="gw-sub"><button id="gwEdit">보호자 정보 고치기</button><span aria-hidden="true">·</span><button id="gwOut">로그아웃</button><span aria-hidden="true">·</span><button id="gwDel">가입 취소</button></div>`;
  clearInterval(gwPoll); gwPoll = setInterval(() => { if (view === 'gwait' && !document.hidden) gwCheck(true); else if (view !== 'gwait') clearInterval(gwPoll); }, 15000);
  box.dataset.msg = msg;
}
async function gwCheck(quiet){
  if (!sbUser) return;
  const { data: prof } = await sb.from('profiles').select('*').eq('id', sbUser.id).maybeSingle();
  if (prof?.guardian_ok){ clearInterval(gwPoll); toast('보호자 동의가 끝났어요! 이제 꽂다를 쓸 수 있어요'); gPend = null; await afterCloudProfile(prof); location.hash = 'home'; return; }
  if (!quiet){ toast('아직 동의 전이에요. 보호자에게 링크를 보냈는지 확인해 주세요'); renderGWait(); }
  else if (gwRow?.status === 'pending'){ const { data } = await sb.from('guardian_consents').select('status').eq('user_id', sbUser.id).maybeSingle(); if (data?.status === 'denied') renderGWait(); }
}
function gwEditSheet(){
  sheet(`<h3>보호자 정보</h3><p style="margin:0 0 8px;color:var(--mute);font-size:14px">새 동의 링크가 만들어지고, 전에 보낸 링크는 쓸 수 없게 돼요.</p>
    <form id="gwForm" style="display:flex;flex-direction:column;gap:8px"><input class="inp" id="gwN" maxlength="30" placeholder="보호자 성함" value="${esc(gwRow?.guardian_name || '')}" aria-label="보호자 성함"><input class="inp" id="gwC" maxlength="80" placeholder="보호자 휴대폰 번호 또는 이메일" value="${esc(gwRow?.guardian_contact || '')}" aria-label="보호자 연락처"><button class="sbtn">새 링크 만들기</button></form>`, s => s.querySelector('#gwForm').addEventListener('submit', async ev => {
      ev.preventDefault(); const n = s.querySelector('#gwN').value.trim(), c = s.querySelector('#gwC').value.trim();
      if (!n || !contactOk(c)) return toast('보호자 성함과 휴대폰 번호(또는 이메일)를 확인해 주세요');
      const { error } = await sb.rpc('request_guardian', { p_name: n, p_contact: c });
      if (error) return toast('실패했어요: ' + error.message);
      closeSheet(); toast('새 동의 링크를 만들었어요'); renderGWait();
    }));
}
$('gwBody').addEventListener('click', async e => {
  if (e.target.closest('#gwShare')){ const msg = $('gwBody').dataset.msg || ''; if (navigator.share){ try { await shareIt({ title: '꽂다 보호자 동의 요청', text: msg }); } catch {} } else navigator.clipboard?.writeText(msg).then(() => toast('링크를 복사했어요. 보호자에게 붙여 넣어 보내 주세요'), () => toast(msg)); return; }
  if (e.target.closest('#gwCheck')) return gwCheck(false);
  if (e.target.closest('#gwEdit')) return gwEditSheet();
  if (e.target.closest('#gwOut')){ clearInterval(gwPoll); gPend = null; try { await sb.auth.signOut(); } catch {} clearCloudLocal(); profile = null; store.set('profile', null); store.set('browse', false); location.hash = 'login'; }
  if (e.target.closest('#gwDel')) return sheet(`<h3>가입을 취소할까요?</h3><p style="margin:0;color:var(--mute)">지금까지 적은 정보(닉네임, 보호자 정보)가 바로 지워져요.</p><div class="acts"><button class="sbtn ghostb" data-x>아니요</button><button class="sbtn" id="gwDelGo" style="background:#B3261E">가입 취소</button></div>`,
    s2 => s2.querySelector('#gwDelGo').addEventListener('click', async () => { const { error } = await sb.rpc('delete_me'); if (error) return toast('실패했어요: ' + error.message); clearInterval(gwPoll); gPend = null; await sb.auth.signOut().catch(() => {}); clearCloudLocal(); profile = null; store.set('profile', null); store.set('browse', false); closeSheet(); toast('가입을 취소하고 정보를 지웠어요'); location.hash = 'login'; }));
});

/* ---------- 연말 독서 결산 카드 (1080×1920 · 인스타 스토리 크기) ----------
   평균 비교: 2023 국민 독서실태조사(문화체육관광부) · 학생 연 36권, 성인 연 3.9권 */
const WRAP_TIERS = [[100, '100권 클럽', '상위 다독가'], [52, '일주일에 한 권', '다독가'], [36, '학생 평균 넘음', '열혈 독서가'], [12, '한 달에 한 권 이상', '꾸준한 독서가'], [1, '책과 친해지는 중', '새싹 독서가'], [0, '이제 시작이에요', '첫 장을 넘길 차례']];
function wrapData(Y = new Date().getFullYear()){
  const done = lib.filter(b => owns(b) || b.status === 'done').filter(b => b.status === 'done' && !b.doneOld && new Date(b.doneAt || b.touched || b.addedAt || 0).getFullYear() === Y)
    .sort((a, b) => (a.doneAt || 0) - (b.doneAt || 0));
  const months = Array(12).fill(0); done.forEach(b => months[new Date(b.doneAt || b.touched || b.addedAt).getMonth()]++);
  const pages = done.reduce((t, b) => t + (parseInt(b.pages, 10) || 0), 0), noPages = done.filter(b => !parseInt(b.pages, 10)).length;
  const revs = reviews.filter(r => r.status === 'pub' && new Date(r.at).getFullYear() === Y).length;
  const authors = {}; done.forEach(b => (b.authors || []).slice(0, 1).forEach(a => { a = String(a).replace(/\s*\(.*?\)\s*/g, '').trim(); if (a) authors[a] = (authors[a] || 0) + 1; }));
  const topA = Object.entries(authors).sort((a, b) => b[1] - a[1])[0];
  const best = months.indexOf(Math.max(...months));
  const n = done.length, tier = WRAP_TIERS.find(([k]) => n >= k);
  return { Y, n, done, months, pages, noPages, revs, topA: topA && topA[1] > 1 ? topA : null, best: n ? best : -1, tier };
}
function wrapCompare(n){
  if (n >= 36) return `학생 평균(36권)보다 ${n - 36}권 더 읽었어요`;
  if (n >= 4) return `성인 평균(3.9권)의 ${(n / 3.9).toFixed(1)}배를 읽었어요`;
  return n ? '내년엔 한 달에 한 권 어때요?' : '올해 첫 책을 꽂아 볼까요?';
}
const shadeHex = (hex, p) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(v + (p < 0 ? v : 255 - v) * p)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
/* 표지: 카카오 썸네일은 원본(daumcdn)으로 바꿔 선명하게. 캔버스에 그리려면 CORS가 필요해서 Supabase 'cover' 함수로 받아와요(로그인 필요) */
const coverHi = u => { try { const q = new URL(u); if (/kakaocdn\.net$/.test(q.hostname) && q.searchParams.get('fname')) return q.searchParams.get('fname'); const m = u.match(/^(https:\/\/image\.yes24\.com\/goods\/\d+)\/(?:L|M|S|XL)$/); if (m) return m[1] + '/XL#hi'; } catch {} return u; };   // 크게 볼 때: 카카오 원본 · 예스24 XL
async function loadCoverBmp(b, token){
  if (!b.cover || !token) return null;
  try {
    const r = await fetch(`${SB_URL}/functions/v1/cover?u=${encodeURIComponent(coverHi(b.cover))}`, { headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(9000) });
    if (!r.ok) return null; const bm = await createImageBitmap(await r.blob());
    return bm.width < 40 || bm.height < 40 ? null : bm;   // 표지 없음 대신 오는 1×1 그림은 버려요
  } catch { return null; }
}
function coverColors(bm){   // 표지 그림에서 바탕색(평균)과 강조색(가장 진한 색들)을 뽑아요
  const cv = document.createElement('canvas'); cv.width = 24; cv.height = 36; const g = cv.getContext('2d'); g.drawImage(bm, 0, 0, 24, 36);
  const px = g.getImageData(0, 0, 24, 36).data, all = [];
  for (let i = 0; i < px.length; i += 4){ const r = px[i], gg = px[i + 1], b = px[i + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); all.push([r, gg, b, mx ? (mx - mn) / mx : 0, (r * 299 + gg * 587 + b * 114) / 1000]); }
  const avg = a => a.reduce((t, p) => [t[0] + p[0], t[1] + p[1], t[2] + p[2]], [0, 0, 0]).map(v => Math.round(v / a.length));
  const base = avg(all), sat = [...all].sort((a, b) => b[3] - a[3]).slice(0, Math.ceil(all.length * .15)), acc = avg(sat);
  const hex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join(''), lum = c => (c[0] * 299 + c[1] * 587 + c[2] * 114) / 1000;
  return { bg: hex(base), acc: hex(acc), ink: lum(base) > 150 ? '#15181D' : '#FFFFFF', accInk: lum(acc) > 150 ? '#15181D' : '#FFFFFF' };
}
/* ---------- 공유 카드 (디자인: ShareMonth · ShareYear) ----------
   540×960 좌표로 그리고 2배(1080×1920)로 저장해요. 표지는 실제 표지를 쓰고, 없으면 표지 색·글자로 만들어요 */
const CARD_FONTS = 'https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@500;700;900&family=Gowun+Batang:wght@700&family=Nanum+Myeongjo:wght@800&family=Black+Han+Sans&family=Do+Hyeon&family=Nanum+Pen+Script&display=swap';
const CF = [["'Noto Serif KR'", 900, 0], ["'Nanum Myeongjo'", 800, 1], ["'Black Han Sans'", 400, 0], ["'Gowun Batang'", 700, 2], ["'Do Hyeon'", 400, 1]];
async function cardFonts(text){
  let l = document.querySelector('link[data-cardfonts]');
  if (!l){ l = document.createElement('link'); l.rel = 'stylesheet'; l.href = CARD_FONTS; l.dataset.cardfonts = '1'; document.head.appendChild(l); }
  if (!l.sheet) await new Promise(r => { l.addEventListener('load', r, { once: true }); setTimeout(r, 3000); });
  const t = (text || '') + '0123456789권쪽월년올해나는을넘겼어요하루평균읽었가장두꺼운책독후감연속기록꽂다에서내책장쌓기의·@,';
  const fams = ['900 40px "Noto Serif KR"', '700 40px "Noto Serif KR"', '700 40px "Gowun Batang"', '800 40px "Nanum Myeongjo"', '400 40px "Black Han Sans"', '400 40px "Do Hyeon"', '400 40px "Nanum Pen Script"', '700 40px "Noto Sans KR"', '500 40px "Noto Sans KR"'];
  await Promise.race([Promise.all(fams.map(f => document.fonts.load(f, t).catch(() => {}))), new Promise(r => setTimeout(r, 5000))]);
}
const hashOf = s => Math.abs([...String(s)].reduce((a, ch) => a * 31 + ch.charCodeAt(0) | 0, 7));
const shadeRGB = (hex, amt) => { const n = parseInt(String(hex).replace('#', '').slice(0, 6), 16) || 0, c = v => Math.max(0, Math.min(255, Math.round(v + amt))); return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`; };
let grainPat = null;
function grain(x, a, mode = 'overlay'){
  if (!grainPat){ const g = document.createElement('canvas'); g.width = g.height = 160; const gc = g.getContext('2d'), im = gc.createImageData(160, 160);
    for (let i = 0; i < im.data.length; i += 4){ const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } gc.putImageData(im, 0, 0); grainPat = g; }
  x.save(); x.globalAlpha = a; x.globalCompositeOperation = mode; x.fillStyle = x.createPattern(grainPat, 'repeat'); x.fillRect(0, 0, 540, 960); x.restore();
}
const rrect = (x, X, Y, w, h, r) => { x.beginPath(); x.roundRect ? x.roundRect(X, Y, w, h, r) : x.rect(X, Y, w, h); };
function pillHead(x, label){
  x.font = '700 14px "Noto Sans KR"'; const w = x.measureText(label).width + 44;
  x.fillStyle = 'rgba(0,0,0,.32)'; rrect(x, 0, 0, w, 32, 16); x.fill(); x.strokeStyle = 'rgba(255,240,220,.2)'; x.lineWidth = 1; x.stroke();
  x.fillStyle = '#7FB6FF'; [[10, 10, 3.5, 12], [15, 8, 3.5, 14]].forEach(([X, Y, w2, h]) => { rrect(x, X, Y, w2, h, 1); x.fill(); });
  x.save(); x.translate(23.5, 22); x.rotate(.24); x.fillStyle = '#B5D8FF'; rrect(x, -1.7, -12, 3.5, 12, 1); x.fill(); x.restore();
  x.fillStyle = '#fff'; x.fillRect(9, 23, 18, 1.6);
  x.fillStyle = '#fff'; x.fillText(label, 34, 21);
}
function statBox(x, X, Y, w, h, label, value, sub, dark){
  x.fillStyle = dark ? 'rgba(18,10,4,.68)' : 'rgba(255,240,220,.1)'; rrect(x, X, Y, w, h, 14); x.fill();
  x.strokeStyle = dark ? 'rgba(255,255,255,.08)' : 'rgba(255,240,220,.2)'; x.lineWidth = 1; x.stroke();
  x.fillStyle = 'rgba(246,235,221,.78)'; x.font = '500 12px "Noto Sans KR"'; x.fillText(label, X + 12, Y + 22);
  x.fillStyle = '#FFF6EA'; x.font = '700 17px "Noto Sans KR"'; let v = String(value); while (v.length > 1 && x.measureText(v).width > w - 22) v = v.slice(0, -2) + '…'; x.fillText(v, X + 12, Y + 46);
  if (sub){ x.fillStyle = 'rgba(255,240,220,.75)'; x.font = '400 12px "Noto Sans KR"'; x.fillText(sub, X + 12, Y + 64); }
}
function bookLook(b, bm){   // 표지가 있으면 표지에서 색을, 없으면 정해진 색을 써요
  const h = hashOf(b.isbn || b.title), f = CF[h % CF.length];
  if (bm){ const c = coverColors(bm); return { bg: c.bg, ink: c.ink, band: h % 3 === 0 ? c.acc : '', font: f, h }; }
  const [bg, ink] = palOf(b); return { bg, ink, band: h % 3 === 0 ? shadeRGB(bg, -40) : '', font: f, h };
}
/* ---- 이번 달: 나무벽 앞 탁자 위에 쌓은 책 ---- */
const SAFE_T = 128, SAFE_B = 812, CARD_MARK = '꽂다';   // 인스타 스토리 안전 영역 · 카드 아래 표시 (새 도메인이 생기면 여기에)
const WALLS = { teal: ['#6E9993', '#3E766F', '청록 나무벽'], cream: ['#CBBFA8', '#9C8A6C', '크림 벽'], ink: ['#3A3F45', '#23282D', '먹색 벽'] };
function monthData(Y, M){
  const inM = b => { if (b.doneOld) return false; const t = new Date(b.doneAt || b.touched || b.addedAt || 0); return t.getFullYear() === Y && t.getMonth() === M; };
  const done = lib.filter(b => b.status === 'done' && inM(b)).sort((a, b) => (a.doneAt || 0) - (b.doneAt || 0));
  const pages = done.reduce((t, b) => t + (parseInt(b.pages, 10) || 0), 0), now = new Date();
  const days = Y === now.getFullYear() && M === now.getMonth() ? now.getDate() : new Date(Y, M + 1, 0).getDate();
  const revs = reviews.filter(r => r.status === 'pub' && new Date(r.at).getFullYear() === Y && new Date(r.at).getMonth() === M).length;
  const thick = done.reduce((a, b) => (parseInt(b.pages, 10) || 0) > (parseInt(a?.pages, 10) || 0) ? b : a, null);
  return { Y, M, done, n: done.length, pages, perDay: days ? Math.round(pages / days) : 0, revs, thick };
}
async function drawMonth(x, d, opt, bmOf){
  const [wall, beam] = WALLS[opt.wall] || WALLS.teal;
  x.fillStyle = wall; x.fillRect(0, 0, 540, 960);
  // 세로 판자
  for (let X = 0; X < 540; X += 96){ x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(X, 0, 2, 680); x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(X + 2, 0, 1, 680); }
  const sh = x.createLinearGradient(0, 0, 540, 0); [[0, 'rgba(255,255,255,.04)'], [.3, 'rgba(0,0,0,.06)'], [.55, 'rgba(255,255,255,.05)'], [1, 'rgba(0,0,0,.08)']].forEach(([p, c]) => sh.addColorStop(p, c)); x.fillStyle = sh; x.fillRect(0, 0, 540, 680);
  // 비스듬한 계단 판
  x.save(); x.translate(-120, 330); x.rotate(-38 * Math.PI / 180); x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 30; x.shadowOffsetY = 18; x.fillStyle = beam; x.fillRect(0, 0, 900, 150); x.restore();
  x.save(); x.translate(-120, 330); x.rotate(-38 * Math.PI / 180); x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(0, 0, 900, 2); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, 147, 900, 3); x.restore();
  // 창문 빛
  let rg = x.createRadialGradient(119, 173, 10, 119, 173, 420); rg.addColorStop(0, 'rgba(255,236,200,.42)'); rg.addColorStop(1, 'rgba(255,236,200,0)'); x.fillStyle = rg; x.fillRect(0, 0, 540, 960);
  let lg = x.createLinearGradient(0, 0, 540, 0); lg.addColorStop(.6, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(0,0,0,.28)'); x.fillStyle = lg; x.fillRect(0, 0, 540, 960);
  // 탁자
  const T0 = 676; let tg = x.createLinearGradient(0, T0, 0, 960); tg.addColorStop(0, '#7A5638'); tg.addColorStop(.4, '#5E3F27'); tg.addColorStop(1, '#3E2817'); x.fillStyle = tg; x.fillRect(0, T0, 540, 960 - T0);
  let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 46; i++){ const yy = T0 + 4 + rnd() * (956 - T0); x.strokeStyle = rnd() < .5 ? `rgba(30,14,4,${.1 + rnd() * .18})` : `rgba(255,220,170,${.03 + rnd() * .05})`; x.lineWidth = .6 + rnd() * 1.6; x.beginPath(); x.moveTo(0, yy); x.bezierCurveTo(180, yy + (rnd() - .5) * 6, 360, yy + (rnd() - .5) * 6, 540, yy + (rnd() - .5) * 4); x.stroke(); }
  lg = x.createLinearGradient(0, 0, 540, 0); lg.addColorStop(0, 'rgba(255,226,180,.25)'); lg.addColorStop(.4, 'rgba(255,226,180,.55)'); lg.addColorStop(1, 'rgba(255,226,180,.2)'); x.fillStyle = lg; x.fillRect(0, T0, 540, 3);
  rg = x.createRadialGradient(135, T0, 0, 135, T0, 320); rg.addColorStop(0, 'rgba(255,214,160,.22)'); rg.addColorStop(1, 'rgba(255,214,160,0)'); x.fillStyle = rg; x.fillRect(0, T0, 540, 960 - T0);
  // 책 쌓기
  const list = d.done.slice(-9), sumP = list.reduce((t, b) => t + (parseInt(b.pages, 10) || 260), 0);
  const scale = Math.min(.12, 320 / Math.max(1, sumP)), base = 680;
  const Ts = list.map(b => Math.max(26, Math.min(80, (parseInt(b.pages, 10) || 260) * scale))), stackH = Ts.reduce((a, b) => a + b, 0);
  // 바닥 접촉 그림자 · 벽 그림자
  if (list.length){ x.save(); x.filter = 'blur(6px)'; x.translate(285, base + 3); x.scale(1, .1); rg = x.createRadialGradient(0, 0, 0, 0, 0, 215); rg.addColorStop(0, 'rgba(0,0,0,.7)'); rg.addColorStop(.45, 'rgba(0,0,0,.35)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = rg; x.beginPath(); x.arc(0, 0, 215, 0, 7); x.fill(); x.restore();
    x.save(); x.filter = 'blur(22px)'; x.fillStyle = 'rgba(0,0,0,.28)'; x.transform(1, 0, -.21, 1, 0, 0); x.fillRect(150 + 160, base - stackH - 30, 380, stackH + 40); x.restore(); }
  const offs = [0, -14, 10, -6, 16, -10, 6, -4, 12], rots = [0, .8, -.6, 1.1, -1.2, .5, -.9, .7, -.4];
  let y = base;
  list.forEach((b, i) => {
    const lk = bookLook(b, bmOf(b)), T = Ts[i], L = 340 + (lk.h % 70), left = (540 - L - 36) / 2 + offs[i] + 6, top = y - T - 13;
    x.save(); x.translate(left + (L + 36) * .4, y); x.rotate(rots[i] * Math.PI / 180); x.translate(-(L + 36) * .4, -(T + 13));
    x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 3; x.shadowOffsetY = 2;
    // 윗면(표지)
    let g2 = x.createLinearGradient(0, 0, L + 36, 0); g2.addColorStop(0, shadeRGB(lk.bg, 18)); g2.addColorStop(.6, shadeRGB(lk.bg, 38)); g2.addColorStop(1, shadeRGB(lk.bg, 18));
    x.fillStyle = g2; x.beginPath(); x.moveTo(0, 13); x.lineTo(L, 13); x.lineTo(L + 36, 0); x.lineTo(36, 0); x.closePath(); x.fill();
    x.shadowColor = 'transparent';
    // 옆면(책장 묶음)
    x.save(); x.beginPath(); x.moveTo(L, 13); x.lineTo(L + 36, 0); x.lineTo(L + 36, T); x.lineTo(L, T + 13); x.closePath(); x.clip();
    g2 = x.createLinearGradient(L, 0, L + 36, 0); g2.addColorStop(0, '#E9DFC8'); g2.addColorStop(1, '#D8CBAE'); x.fillStyle = g2; x.fillRect(L, 0, 36, T + 13);
    for (let p = 3; p < T + 13; p += 2.6){ x.strokeStyle = 'rgba(90,70,40,.16)'; x.lineWidth = 1; x.beginPath(); x.moveTo(L, p + 13); x.lineTo(L + 36, p); x.stroke(); }
    const bp = T > 50 ? 4 : 2.5; x.fillStyle = shadeRGB(lk.bg, -10); x.beginPath(); x.moveTo(L, 13); x.lineTo(L + 36, 0); x.lineTo(L + 36, bp); x.lineTo(L, 13 + bp); x.fill(); x.beginPath(); x.moveTo(L, T + 13 - bp); x.lineTo(L + 36, T - bp); x.lineTo(L + 36, T); x.lineTo(L, T + 13); x.fill();
    g2 = x.createLinearGradient(L, 0, L + 8, 0); g2.addColorStop(0, 'rgba(0,0,0,.28)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g2; x.fillRect(L, 0, 8, T + 13);
    x.restore();
    // 책등
    x.save(); rrect(x, 0, 13, L, T, T > 55 ? 3 : 2); x.clip(); x.fillStyle = lk.bg; x.fillRect(0, 13, L, T);
    const bandW = lk.band ? (lk.h % 2 ? 54 : 10) : 0; if (bandW){ x.fillStyle = lk.band; x.fillRect(0, 13, bandW, T); }
    const [fam, fw, ls] = lk.font, fs = Math.min(32, T * .5); x.fillStyle = lk.ink; x.font = `${fw} ${fs}px ${fam}, "Noto Sans KR", sans-serif`; if ('letterSpacing' in x) x.letterSpacing = (ls + .5) + 'px';
    const author = String(b.authors?.[0] || '').replace(/\s*\(.*?\)/g, '').trim(); let title = String(b.title || '');
    const aFs = T > 50 ? 14 : 13, mk = T > 50 ? 18 : 13;
    x.save(); x.font = `500 ${aFs}px "Noto Sans KR"`; if ('letterSpacing' in x) x.letterSpacing = '1px'; const aw = author ? Math.min(110, x.measureText(author).width) : 0; x.restore();
    const tx = bandW + 18, maxTw = L - tx - 16 - mk - 12 - aw - 30;
    while (title.length > 1 && x.measureText(title).width > maxTw) title = title.slice(0, -1); if (title !== b.title) title = title.slice(0, -1) + '…';
    const cy = 13 + T / 2, tw = x.measureText(title).width; x.fillText(title, tx, cy + fs * .36);
    if ('letterSpacing' in x) x.letterSpacing = '0px';
    const ax = L - 16 - mk - 12 - aw; x.fillStyle = lk.ink === '#15181D' || /^#2A1E0F/i.test(lk.ink) ? 'rgba(42,30,15,.25)' : 'rgba(255,255,255,.18)'; x.fillRect(tx + tw + 12, cy, Math.max(0, ax - 12 - (tx + tw + 12)), 1);
    x.fillStyle = lk.ink; x.globalAlpha = .9; x.font = `500 ${aFs}px "Noto Sans KR"`; let a2 = author; while (a2.length > 1 && x.measureText(a2).width > 110) a2 = a2.slice(0, -1); x.fillText(a2, ax, cy + aFs * .36);
    x.globalAlpha = .75; x.strokeStyle = lk.ink; x.lineWidth = 1.5; if (lk.h % 2){ x.beginPath(); x.arc(L - 16 - mk / 2, cy, mk / 2, 0, 7); x.stroke(); } else { rrect(x, L - 16 - mk, cy - mk / 2, mk, mk, 3); x.stroke(); } x.globalAlpha = 1;
    g2 = x.createLinearGradient(0, 13, 0, 13 + T); g2.addColorStop(0, 'rgba(255,255,255,.22)'); g2.addColorStop(.22, 'rgba(255,255,255,.06)'); g2.addColorStop(.55, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(0,0,0,.26)'); x.fillStyle = g2; x.fillRect(0, 13, L, T);
    g2 = x.createLinearGradient(0, 0, L, 0); g2.addColorStop(0, 'rgba(0,0,0,.22)'); g2.addColorStop(.03, 'rgba(255,236,205,.14)'); g2.addColorStop(.45, 'rgba(0,0,0,0)'); g2.addColorStop(.85, 'rgba(0,0,0,.16)'); g2.addColorStop(1, 'rgba(0,0,0,.34)'); x.fillStyle = g2; x.fillRect(0, 13, L, T);
    x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(0, 13 + Math.round(T * .12), L, 1);
    x.restore(); x.restore();
    y -= T;
  });
  if (!list.length){ x.fillStyle = 'rgba(255,255,255,.8)'; x.font = '700 20px "Noto Sans KR"'; x.textAlign = 'center'; x.fillText('이번 달 첫 책을 기다리고 있어요', 270, 520); x.textAlign = 'left'; }
  // 머리 그림자와 글자
  lg = x.createLinearGradient(0, 0, 0, 400); lg.addColorStop(0, 'rgba(8,20,20,.62)'); lg.addColorStop(.6, 'rgba(8,20,20,.38)'); lg.addColorStop(1, 'rgba(8,20,20,0)'); x.fillStyle = lg; x.fillRect(0, 0, 540, 400);
  x.save(); x.translate(36, SAFE_T); pillHead(x, `꽂다 · ${d.Y}년 ${d.M + 1}월`); x.restore();
  x.save(); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 14; x.shadowOffsetY = 3; x.fillStyle = '#fff'; x.font = '900 44px "Noto Serif KR", serif'; if ('letterSpacing' in x) x.letterSpacing = '-1px';
  x.fillText(`${d.M + 1}월엔`, 36, 222); x.fillText(`${d.n}권을 읽었어요`, 36, 273); if ('letterSpacing' in x) x.letterSpacing = '0px';
  x.font = '700 18px "Noto Sans KR"'; const p1 = `${d.pages.toLocaleString('ko-KR')}쪽을 넘겼어요 `; x.fillText(p1, 36, 312); x.globalAlpha = .85; x.font = '500 18px "Noto Sans KR"'; x.fillText(`· 하루 평균 ${d.perDay}쪽`, 36 + (x.font = '700 18px "Noto Sans KR"', x.measureText(p1).width), 312); x.restore();
  // 탁자 위 숫자
  const gw = 484 - 16, w1 = gw * 1.45 / 3.45, w2 = gw / 3.45, by = 702;
  statBox(x, 28, by, w1, 58, '가장 두꺼운 책', d.thick ? `${d.thick.title} ${parseInt(d.thick.pages, 10) || ''}쪽` : '-', '', true);
  statBox(x, 28 + w1 + 8, by, w2, 58, '독후감', `${d.revs}편`, '', true);
  statBox(x, 28 + w1 + w2 + 16, by, w2, 58, '연속 기록', `${typeof streakOf === 'function' ? streakOf() : 0}일`, '', true);
  x.fillStyle = 'rgba(246,235,221,.85)'; x.font = '400 13px "Noto Sans KR"'; x.fillText(opt.showNick && profile?.nick ? `@${profile.nick}의 책장` : '나의 책장', 30, SAFE_B); x.textAlign = 'right'; x.fillText(CARD_MARK, 510, SAFE_B); x.textAlign = 'left';
  if (opt.showNick && profile?.nick){ x.font = '700 13px "Noto Sans KR"'; x.fillStyle = '#F6EBDD'; x.fillText(`@${profile.nick}`, 30, SAFE_B); }
  // 사진 같은 마무리
  rg = x.createRadialGradient(270, 432, 230, 270, 432, 560); rg.addColorStop(0, 'rgba(10,6,2,0)'); rg.addColorStop(1, 'rgba(10,6,2,.42)'); x.fillStyle = rg; x.fillRect(0, 0, 540, 960);
  x.save(); x.globalCompositeOperation = 'soft-light'; lg = x.createLinearGradient(0, 0, 0, 960); lg.addColorStop(0, 'rgba(255,190,120,.10)'); lg.addColorStop(.6, 'rgba(255,170,90,.06)'); lg.addColorStop(1, 'rgba(60,30,0,.12)'); x.fillStyle = lg; x.fillRect(0, 0, 540, 960); x.restore();
  grain(x, .1);
}
/* ---- 올해: 바닥에 흩어 놓은 표지들 ---- */
const KICK = ['장편소설', 'A NOVEL', '에세이', '개정판', '세계문학', '교양', '소설', 'BOOK'];
function drawFakeCover(x, b, w, h, k, night){   // 표지가 없을 때 디자인 규칙대로 만든 표지
  const lk = bookLook(b, null), variant = k % 5, second = shadeRGB(lk.bg, -45);
  if (variant === 1){ x.fillStyle = lk.bg; x.fillRect(0, 0, w, h); x.fillStyle = second; x.beginPath(); x.moveTo(w, h * .3); x.lineTo(w, h); x.lineTo(0, h); x.lineTo(0, h * .85); x.fill(); }
  else if (variant === 3){ const g = x.createRadialGradient(w * .7, h * .3, 0, w * .7, h * .3, w * .9); g.addColorStop(0, second); g.addColorStop(1, lk.bg); x.fillStyle = g; x.fillRect(0, 0, w, h); }
  else { x.fillStyle = lk.bg; x.fillRect(0, 0, w, h); }
  if (variant === 2){ x.globalAlpha = .85; x.fillStyle = lk.ink; x.beginPath(); x.arc(w * .55, h * .45, w * .25, 0, 7); x.fill(); x.globalAlpha = 1; }
  if (variant === 0){ x.strokeStyle = lk.ink; x.lineWidth = 1; x.strokeRect(9, 9, w - 18, h - 18); }
  const [fam, fw] = lk.font, center = variant === 0 || variant === 4, t = String(b.title || ''), size = t.length <= 3 ? 40 : t.length <= 6 ? 26 : 19;
  x.fillStyle = lk.ink; x.textAlign = center ? 'center' : 'left'; const X = center ? w / 2 : 14;
  x.globalAlpha = .8; x.font = '500 9px "Noto Sans KR"'; if ('letterSpacing' in x) x.letterSpacing = '2px'; x.fillText(KICK[k % KICK.length], X, variant === 2 ? h - 18 : 26); x.globalAlpha = 1;
  x.font = `${fw} ${size}px ${fam}, "Noto Sans KR", sans-serif`; if ('letterSpacing' in x) x.letterSpacing = '0px';
  const lines = []; let cur = ''; for (const ch of t){ if (x.measureText(cur + ch).width > w - 28 && cur){ lines.push(cur); cur = ''; } cur += ch; } if (cur) lines.push(cur);
  const L3 = lines.slice(0, 4), ty = variant === 2 ? h * .58 : center ? h / 2 - (L3.length - 1) * size * .56 : 34 + size;
  L3.forEach((l, i) => x.fillText(l, X, ty + i * size * 1.12));
  x.globalAlpha = .9; x.font = '700 11px "Noto Serif KR", serif'; if ('letterSpacing' in x) x.letterSpacing = '3px'; x.fillText(String(b.authors?.[0] || '').slice(0, 10), X, variant === 2 ? 40 : h - 18); x.globalAlpha = 1;
  if ('letterSpacing' in x) x.letterSpacing = '0px'; x.textAlign = 'left';
}
async function drawYear(x, d, opt, bmOf){
  const night = opt.mood !== 'day';
  x.fillStyle = night ? '#2A241F' : '#D9CFC0'; x.fillRect(0, 0, 540, 960); grain(x, .25, 'overlay');
  const src = d.done.length ? d.done.slice().reverse() : [];
  let s = 20261231; const rnd = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
  if (src.length){
    const slots = []; for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) slots.push([r, c]);
    const n = Math.min(24, Math.max(src.length, Math.min(24, src.length * 3)));   // 책이 적으면 같은 책을 몇 번 더 흩어 놓아요(최대 3번)
    slots.slice(0, n).forEach(([r, c], k) => {
      const b = src[k % src.length], w = 140 + Math.round(rnd() * 38), h = Math.round(w * (1.42 + rnd() * .12));
      const X = -46 + c * 148 + Math.round((rnd() - .5) * 60) + (r % 2) * 40, Y = -60 + r * 150 + Math.round((rnd() - .5) * 50);
      let rot = (rnd() - .5) * 46; if (rnd() < .22) rot += 180;
      x.save(); x.translate(X + w / 2, Y + h / 2); x.rotate(rot * Math.PI / 180); x.translate(-w / 2, -h / 2);
      x.save(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 26; x.shadowOffsetY = 14; x.fillStyle = '#B9AB8C'; rrect(x, 3, 3, w, h, 3); x.fill(); x.restore();
      x.fillStyle = '#E8DDC4'; rrect(x, 2, 2, w, h, 3); x.fill();
      x.save(); rrect(x, 0, 0, w, h, 3); x.clip();
      const bm = bmOf(b);
      if (bm){ const sc = Math.max(w / bm.width, h / bm.height); x.drawImage(bm, (w - bm.width * sc) / 2, (h - bm.height * sc) / 2, bm.width * sc, bm.height * sc); } else drawFakeCover(x, b, w, h, k, night);
      let g = x.createLinearGradient(0, 0, 9, 0); g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(.6, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(0,0,0,.15)'); x.fillStyle = g; x.fillRect(0, 0, 9, h);
      const ang = (100 + rnd() * 60) * Math.PI / 180, dx = Math.cos(ang) * w, dy = Math.sin(ang) * h; g = x.createLinearGradient(w / 2 - dx / 2, h / 2 - dy / 2, w / 2 + dx / 2, h / 2 + dy / 2);
      g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(.38, 'rgba(255,255,255,0)'); g.addColorStop(.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.22)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.restore(); x.restore();
    });
  }
  // 조명
  let g = x.createRadialGradient(313, 288, 0, 313, 288, night ? 380 : 520); g.addColorStop(0, night ? 'rgba(255,214,160,.20)' : 'rgba(255,236,200,.42)'); g.addColorStop(1, 'rgba(255,214,160,0)'); x.fillStyle = g; x.fillRect(0, 0, 540, 960);
  g = x.createRadialGradient(270, 336, 170, 270, 336, 560); g.addColorStop(0, 'rgba(6,4,2,0)'); g.addColorStop(1, `rgba(6,4,2,${night ? .7 : .45})`); x.fillStyle = g; x.fillRect(0, 0, 540, 960);
  g = x.createLinearGradient(0, 0, 0, 960); (night ? [[0, .72], [.2, 0], [.3, 0], [.5, .9], [.62, .97], [1, 1]] : [[0, .4], [.18, 0], [.34, 0], [.52, .82], [.64, .94], [1, .98]]).forEach(([p, a]) => g.addColorStop(p, night ? `rgba(8,6,4,${a})` : `rgba(38,24,12,${a})`)); x.fillStyle = g; x.fillRect(0, 0, 540, 960);
  x.save(); x.globalCompositeOperation = 'soft-light'; g = x.createLinearGradient(0, 0, 0, 960); g.addColorStop(0, night ? 'rgba(255,170,90,.14)' : 'rgba(255,200,120,.3)'); g.addColorStop(1, night ? 'rgba(255,150,70,.08)' : 'rgba(255,180,100,.16)'); x.fillStyle = g; x.fillRect(0, 0, 540, 960); x.restore();
  // 머리
  x.save(); x.translate(32, SAFE_T); pillHead(x, `꽂다 · ${d.Y} 독서 결산`); x.restore();
  x.fillStyle = '#F4E3C3'; x.font = '700 14px "Noto Serif KR", serif'; if ('letterSpacing' in x) x.letterSpacing = '4px'; x.textAlign = 'right'; x.fillText(String(d.Y), 508, SAFE_T + 21); x.textAlign = 'left'; if ('letterSpacing' in x) x.letterSpacing = '0px';
  // 제목
  x.save(); x.shadowColor = 'rgba(0,0,0,.7)'; x.shadowBlur = 24; x.shadowOffsetY = 4;
  x.fillStyle = '#F4E3C3'; x.font = '700 19px "Noto Sans KR"'; x.fillText('올해 나는', 32, 520);
  x.font = '900 86px "Noto Serif KR", serif'; if ('letterSpacing' in x) x.letterSpacing = '-3px'; const cw = x.measureText(`${d.n}권`).width; x.fillText(`${d.n}권`, 30, 614);
  x.font = '900 40px "Noto Serif KR", serif'; x.fillText(',', 36 + cw, 614); if ('letterSpacing' in x) x.letterSpacing = '0px';
  x.fillStyle = '#fff'; x.font = '700 29px "Noto Serif KR", serif'; x.fillText(`${d.pages.toLocaleString('ko-KR')}쪽을 넘겼어요`, 32, 660); x.restore();
  // 숫자 3칸
  const bm2 = d.best >= 0 ? d.months[d.best] : 0, season = d.best === 6 || d.best === 7 ? '여름방학 독서' : [11, 0, 1].includes(d.best) ? '겨울방학 독서' : '한 달 최고 기록';
  const gcnt = {}; d.done.forEach(b => { if (b.genre) gcnt[b.genre] = (gcnt[b.genre] || 0) + 1; }); const topG = Object.entries(gcnt).sort((a, b) => b[1] - a[1])[0];
  const fav = topG ? [topG[0], `${topG[1]}권 · ${Math.round(topG[1] / d.n * 100)}%`] : d.topA ? [`${d.topA[0]}`, `${d.topA[1]}권 · 가장 많이 읽은 작가`] : d.thickest ? [`${parseInt(d.thickest.pages, 10)}쪽`, '가장 두꺼운 책'] : ['-', ''];
  const one = d.oneBook ? [`『${d.oneBook.title}』`, d.oneBook.why] : ['-', ''];
  const upto = d.Y === new Date().getFullYear() ? new Date().getMonth() + 1 : 12;
  const ST = {   // 카드 아래 숫자 칸: 사용자가 3개까지 골라요 (YEAR_STATS)
    best: ['가장 많이 읽은 달', d.best >= 0 ? `${d.best + 1}월 · ${bm2}권` : '-', d.best >= 0 ? season : ''],
    fav: [topG ? '최애 장르' : d.topA ? '최애 작가' : '가장 긴 여행', fav[0], fav[1]],
    one: ['올해의 한 권', one[0], one[1]],
    thick: ['가장 두꺼운 책', d.thickest ? `${parseInt(d.thickest.pages, 10)}쪽` : '-', d.thickest ? `『${d.thickest.title}』` : ''],
    avg: ['한 달 평균', `${(d.n / upto).toFixed(1)}권`, `${upto}개월 동안`],
    revs: ['쓴 독후감', `${d.revs}편`, d.n ? `읽은 책의 ${Math.round(d.revs / d.n * 100)}%` : ''],
    streak: ['연속 기록', `${typeof streakOf === 'function' ? streakOf() : 0}일`, '하루도 안 빠지고']
  };
  const keys = (opt.stats || YEAR_STATS_DEF).filter(k => ST[k]).slice(0, 3);
  const gap = 8, bw = (492 - gap * (keys.length - 1)) / Math.max(1, keys.length), by = 692;
  keys.forEach((k, i) => statBox(x, 24 + (bw + gap) * i, by, bw, 76, ST[k][0], ST[k][1], ST[k][2], false));
  x.fillStyle = 'rgba(255,240,220,.85)'; x.font = '400 13px "Noto Sans KR"'; const me = sbUser ? PC[sbUser.id] : null;
  const left = `${opt.showNick && profile?.nick ? `@${profile.nick}` : '나의 책장'}${me?.pages != null ? ` · 책 두께 ${me.pages}쪽` : ''}`;
  x.fillText(left, 28, SAFE_B); x.textAlign = 'right'; x.fillText(CARD_MARK, 512, SAFE_B); x.textAlign = 'left';
  if (opt.showNick && profile?.nick){ x.fillStyle = '#F4E3C3'; x.font = '700 13px "Noto Sans KR"'; x.fillText(`@${profile.nick}`, 28, SAFE_B); }
  grain(x, .1);
}
async function shareDraw(kind, opt){
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const x = c.getContext('2d'); x.scale(2, 2);
  const now = new Date(), d = kind === 'month' ? monthData(opt.Y ?? now.getFullYear(), opt.M ?? now.getMonth()) : wrapData(opt.Y ?? now.getFullYear());
  if (kind === 'year'){   // 올해의 한 권: 별점이 가장 높은 독후감 → 없으면 가장 두꺼운 책
    d.thickest = d.done.reduce((a, b) => (parseInt(b.pages, 10) || 0) > (parseInt(a?.pages, 10) || 0) ? b : a, null);
    const rv = reviews.filter(r => r.status === 'pub' && new Date(r.at).getFullYear() === d.Y && r.book?.title).sort((a, b) => (b.rating || 0) - (a.rating || 0))[0];
    const STARS = ['', '별 한 개', '별 두 개', '별 세 개', '별 네 개', '별 다섯 개'];
    d.oneBook = rv && rv.rating ? { title: rv.book.title, why: STARS[Math.min(5, rv.rating)] || '' }
      : d.thickest ? { title: d.thickest.title, why: '가장 두꺼운 책' } : null;
    const fb = favOf(d.Y, d.done);   // 내가 고른 올해의 한 권이 있으면 그걸로
    if (fb){ const r = reviews.find(x => x.status === 'pub' && x.isbn === fb.isbn && x.rating); d.oneBook = { title: fb.title, why: r ? `내가 고른 책 · ${STARS[Math.min(5, r.rating)]}` : '내가 고른 책' }; }
  }
  const books = kind === 'month' ? d.done.slice(-9) : d.done.slice(-24);
  await cardFonts(books.map(b => (b.title || '') + (b.authors?.[0] || '')).join('') + (profile?.nick || ''));
  let token = null; try { token = (await sb?.auth.getSession())?.data?.session?.access_token || null; } catch {}
  const bms = await Promise.all(books.map(b => loadCoverBmp(b, token))), map = new Map(books.map((b, i) => [b, bms[i]]));
  const bmOf = b => map.get(b) || null;
  if (kind === 'month') await drawMonth(x, d, opt, bmOf); else await drawYear(x, d, opt, bmOf);
  return { c, d };
}
const YEAR_STATS = [['best', '가장 많이 읽은 달'], ['fav', '최애 장르 · 작가'], ['one', '올해의 한 권'], ['thick', '가장 두꺼운 책'], ['avg', '한 달 평균'], ['revs', '쓴 독후감'], ['streak', '연속 기록']];
const YEAR_STATS_DEF = ['best', 'fav', 'one'];
/* 올해의 한 권: 사용자가 직접 고르면 그 책을 써요 (해마다 따로 기억) */
const favOf = (Y, done) => { const i = store.get('cardFav', {})[Y]; return i ? (done || wrapData(Y).done).find(b => b.isbn === i) || null : null; };
function favPickSheet(Y, after){
  const list = wrapData(Y).done.slice().reverse(), cur = store.get('cardFav', {})[Y] || '';
  if (!list.length) return toast(`${Y}년에 다 읽은 책이 아직 없어요`);
  sheet(`<h3 style="margin-bottom:8px">올해의 한 권</h3><p style="margin:0;color:var(--mute);font-size:14px">${Y}년에 읽은 책 중 하나를 골라요. 결산 카드의 「올해의 한 권」 칸에 들어가요.</p>
    <div class="fbooks" style="margin-top:8px"><div data-fav="" style="cursor:pointer"><span>자동으로 골라요<br><small>별점이 가장 높은 독후감 → 없으면 가장 두꺼운 책</small></span>${cur ? '' : '<b style="color:var(--acc)">✓</b>'}</div>
      ${list.map(b => `<div data-fav="${esc(b.isbn)}" style="cursor:pointer"><span>${esc(b.title)}<br><small>${esc(authorsOf(b))}</small></span>${cur === b.isbn ? '<b style="color:var(--acc)">✓</b>' : ''}</div>`).join('')}</div>
    <div class="acts"><button class="sbtn ghostb" data-x>닫기</button></div>`, s => s.querySelector('.fbooks').addEventListener('click', e => {
      const d = e.target.closest('[data-fav]'); if (!d) return;
      const m = store.get('cardFav', {}); if (d.dataset.fav) m[Y] = d.dataset.fav; else delete m[Y]; store.set('cardFav', m);
      if (d.dataset.fav && !shareOpt.stats.includes('one')){ shareOpt.stats = [...shareOpt.stats.slice(0, 2), 'one']; store.set('cardStats', shareOpt.stats); }   // 카드에 꼭 보이게
      closeSheet(); toast(d.dataset.fav ? '올해의 한 권을 골랐어요' : '자동으로 고를게요'); after?.();
    }));
}
let shareOpt = { kind: 'year', showNick: true, wall: 'teal', mood: 'night', M: null, stats: store.get('cardStats', YEAR_STATS_DEF) };
/* 읽은 때 정리: 예전에 읽은 책이 이번 달로 잡히지 않게, 책마다 다 읽은 달을 고르거나 '예전에'로 빼요 */
const doneWhenLabel = b => b.doneOld ? '예전에 읽음' : b.doneAt ? `${new Date(b.doneAt).getFullYear()}년 ${new Date(b.doneAt).getMonth() + 1}월` : '모름';
function doneFixSheet(list, after){
  const now = new Date(), Y = now.getFullYear(), M = now.getMonth();
  const cur = b => b.doneOld ? 'old' : b.doneAt && new Date(b.doneAt).getFullYear() === Y ? 'm' + new Date(b.doneAt).getMonth() : b.doneAt && new Date(b.doneAt).getFullYear() === Y - 1 ? 'last' : 'old';
  const opts = [...[...Array(M + 1).keys()].reverse().map(m => ['m' + m, m === M ? `이번 달(${m + 1}월)` : `${m + 1}월`]), ['last', `작년(${Y - 1}년)`], ['old', '그 전 · 모름']];
  sheet(`<h3 style="margin-bottom:8px">언제 다 읽었어요?</h3><p style="margin:0;color:var(--mute);font-size:14px;line-height:1.6">예전에 읽은 책을 한꺼번에 꽂으면 모두 이번 달에 읽은 걸로 잡혀요. 읽은 때를 고르면 이번 달 · 올해 카드 숫자가 정확해져요.</p>
    ${list.length > 1 ? '<button type="button" class="fl-link" id="dfAllOld" style="width:100%;margin-top:8px">모두 「그 전 · 모름」으로</button>' : ''}
    <div class="fbooks" style="margin-top:8px">${list.map((b, i) => `<div><span style="min-width:0">${esc(b.title)}<br><small>${esc(authorsOf(b))}</small></span><select class="inp" data-df="${i}" aria-label="『${esc(b.title)}』 다 읽은 때" style="width:auto;max-width:48%;padding:8px">${opts.map(([v, l]) => `<option value="${v}"${cur(b) === v ? ' selected' : ''}>${l}</option>`).join('')}</select></div>`).join('')}</div>
    <div class="acts"><button class="sbtn ghostb" data-x>닫기</button><button class="sbtn" id="dfSave">저장</button></div>`, s => {
    s.querySelector('#dfAllOld')?.addEventListener('click', () => s.querySelectorAll('[data-df]').forEach(el => { el.value = 'old'; }));
    s.querySelector('#dfSave').addEventListener('click', () => {
      let n = 0;
      s.querySelectorAll('[data-df]').forEach(el => {
        const b = list[+el.dataset.df], v = el.value; if (v === cur(b)) return;
        if (v === 'old') b.doneOld = true;
        else { delete b.doneOld; b.doneAt = v === 'last' ? new Date(Y - 1, 6, 1).getTime() : (+v.slice(1) === M && b.doneAt && new Date(b.doneAt).getMonth() === M && new Date(b.doneAt).getFullYear() === Y ? b.doneAt : new Date(Y, +v.slice(1), +v.slice(1) === M ? now.getDate() : 15).getTime()); }
        b.touched = Date.now(); n++;
      });
      if (n) saveLib();
      closeSheet(); toast(n ? `${n}권의 읽은 때를 바꿨어요` : '바뀐 게 없어요'); after?.();
    });
  });
}
async function wrapSheet(kind){
  if (kind) shareOpt.kind = kind;
  const now = new Date(), Y = now.getFullYear();
  const months = [...Array(now.getMonth() + 1).keys()].filter(m => monthData(Y, m).n).reverse();
  if (shareOpt.M == null || !months.includes(shareOpt.M)) shareOpt.M = months.includes(now.getMonth()) || !months.length ? now.getMonth() : months[0];
  sheet(`<h3>독서 카드 만들기</h3>
    <div class="seg" role="radiogroup" aria-label="카드 종류" style="grid-template-columns:repeat(2,minmax(0,1fr))"><button role="radio" data-sk="month" aria-checked="${shareOpt.kind === 'month'}">이번 달</button><button role="radio" data-sk="year" aria-checked="${shareOpt.kind === 'year'}">${Y} 결산</button></div>
    <div class="share-opts" id="shOpts"></div>
    <div class="wrap-prev"><p>카드를 만드는 중…</p></div>
    <label class="wrap-opt"><input type="checkbox" id="wrapNick" ${shareOpt.showNick ? 'checked' : ''}> 카드에 닉네임 넣기</label>
    <div class="acts"><button class="sbtn ghostb" id="wrapSave">이미지 저장</button><button class="sbtn ghostb" id="wrapCopy">링크 복사</button><button class="sbtn" id="wrapShare">공유하기</button></div>
    <div class="ig-tip"><b>${sbUser ? '이 링크는 내 친구 초대 링크예요' : '인스타 스토리에서 탭하면 꽂다로 오게 하려면'}</b><span>${sbUser ? `친구가 이 링크로 가입해서 책을 3권 꽂으면 <em>${ptN(INVITE_PT)}</em>를 드려요. ` : ''}스토리 편집 화면에서 <em>스티커 → 링크 → 붙여넣기</em>를 하면 친구들이 탭해서 들어와요.</span></div>`, async s => {
    let blob = null, d = null, busy = 0;
    const opts = () => { s.querySelector('#shOpts').innerHTML = shareOpt.kind === 'month'
      ? `<div class="chips">${(months.length ? months : [now.getMonth()]).map(m => `<button type="button" data-sm="${m}" aria-pressed="${shareOpt.M === m}">${m + 1}월</button>`).join('')}</div><div class="chips">${Object.entries(WALLS).map(([k, v]) => `<button type="button" data-sw="${k}" aria-pressed="${shareOpt.wall === k}">${v[2]}</button>`).join('')}</div>`
      : `<div class="chips">${[['night', '밤 조명'], ['day', '오후 햇살']].map(([k, l]) => `<button type="button" data-sd="${k}" aria-pressed="${shareOpt.mood === k}">${l}</button>`).join('')}</div>
        <small style="display:block;margin:8px 0 8px;color:var(--mute)">카드 아래에 넣을 것 · 3개까지</small><div class="chips" id="shStats">${YEAR_STATS.map(([k, l]) => `<button type="button" data-sx="${k}" aria-pressed="${shareOpt.stats.includes(k)}">${l}</button>`).join('')}</div>
        <button type="button" class="line-btn" id="shFav" style="margin-top:8px"><span class="k">올해의 한 권</span><span class="v">${esc(favOf(Y)?.title || '자동으로 골라요')}</span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#556270" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>`;
      const curN = monthData(Y, now.getMonth()).n, fix = lib.filter(b => b.status === 'done' && !b.doneOld && b.doneAt && new Date(b.doneAt).getFullYear() === Y && new Date(b.doneAt).getMonth() === now.getMonth());
      if (curN >= 5) s.querySelector('#shOpts').insertAdjacentHTML('beforeend', `<button type="button" class="wrap-fix" id="wrapFix"><b>이번 달에 ${curN}권을 읽은 걸로 잡혀 있어요</b><span>예전에 읽은 책을 한꺼번에 꽂았다면, 읽은 때를 정리해야 카드 숫자가 맞아요. <em>읽은 때 정리하기 ›</em></span></button>`);
      fixList = fix; };
    let fixList = [];
    const draw = async () => { const my = ++busy; s.querySelector('.wrap-prev').innerHTML = '<p>카드를 만드는 중…</p>';
      const r = await shareDraw(shareOpt.kind, { ...shareOpt, Y }); if (my !== busy) return; d = r.d; blob = await new Promise(res => r.c.toBlob(res, 'image/png'));
      s.querySelector('.wrap-prev').innerHTML = `<img src="${URL.createObjectURL(blob)}" alt="독서 카드">`; };
    opts(); await draw();
    s.addEventListener('click', async e => {
      const k = e.target.closest('[data-sk]'); if (k && shareOpt.kind !== k.dataset.sk){ shareOpt.kind = k.dataset.sk; s.querySelectorAll('[data-sk]').forEach(b => b.setAttribute('aria-checked', b === k)); opts(); return draw(); }
      const m = e.target.closest('[data-sm]'); if (m){ shareOpt.M = +m.dataset.sm; opts(); return draw(); }
      const w = e.target.closest('[data-sw]'); if (w){ shareOpt.wall = w.dataset.sw; opts(); return draw(); }
      const md = e.target.closest('[data-sd]'); if (md){ shareOpt.mood = md.dataset.sd; opts(); return draw(); }
      const sx = e.target.closest('[data-sx]');
      if (sx){ const k = sx.dataset.sx, on = shareOpt.stats.includes(k);
        if (!on && shareOpt.stats.length >= 3) return toast('3개까지 고를 수 있어요. 하나를 먼저 빼 주세요');
        if (on && shareOpt.stats.length <= 1) return toast('하나는 남겨 주세요');
        shareOpt.stats = on ? shareOpt.stats.filter(x => x !== k) : [...shareOpt.stats, k]; store.set('cardStats', shareOpt.stats); opts(); return draw(); }
      if (e.target.closest('#wrapFix')) return doneFixSheet(fixList, () => wrapSheet());
      if (e.target.closest('#shFav')) return favPickSheet(Y, () => wrapSheet());
    });
    s.querySelector('#wrapNick').addEventListener('change', async e => { shareOpt.showNick = e.target.checked; await draw(); });
    const fname = () => shareOpt.kind === 'month' ? `kkotda-${Y}-${String(shareOpt.M + 1).padStart(2, '0')}.png` : `kkotda-${Y}-year.png`;
    const save = () => { if (!blob) return; const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname(); document.body.appendChild(a); a.click(); a.remove(); toast('이미지를 저장했어요'); };
    s.querySelector('#wrapSave').addEventListener('click', save);
    const copyLink = async quiet => { const u = cardLink(); try { await navigator.clipboard.writeText(u); if (!quiet) toast(sbUser ? '초대 링크를 복사했어요 · 스토리의 링크 스티커나 카톡에 붙여넣어 주세요' : '꽂다 링크를 복사했어요 · 스토리에서 스티커 → 링크에 붙여넣어 주세요'); return true; } catch { if (!quiet) sheetLink(u); return false; } };
    s.querySelector('#wrapCopy').addEventListener('click', () => copyLink(false));
    s.querySelector('#wrapShare').addEventListener('click', async () => {
      if (!blob) return; const file = new File([blob], fname(), { type: 'image/png' });
      const copied = await copyLink(true), u = cardLink();
      const text = (shareOpt.kind === 'month' ? `${shareOpt.M + 1}월엔 ${d?.n ?? 0}권 읽었어요 📚 #꽂다` : `올해 ${d?.n ?? 0}권 읽었어요 📚 #꽂다 #독서결산`) + '\n' + u;
      if (copied) toast('링크를 복사했어요 · 인스타 스토리에서 스티커 → 링크에 붙여넣어 주세요');
      if (navigator.canShare?.({ files: [file] })){ try { await shareIt({ files: [file], text }); } catch {} } else { save(); toast('이 기기는 바로 공유가 안 돼요. 저장한 이미지를 올려 주세요'); }
    });
  });
}
$('wrapBan').addEventListener('click', () => wrapSheet('year'));
function cardLink(){
  const q = new URLSearchParams();
  if (sbUser && myCode){ q.set('add', myCode); if (inviteTok) q.set('t', inviteTok); }
  q.set('utm_source', 'instagram'); q.set('utm_medium', 'story'); q.set('utm_campaign', 'card');
  return shareLink(q.toString());
}
function sheetLink(u){ sheet(`<h3>꽂다 링크</h3><p style="margin:0 0 8px;color:var(--mute);font-size:14px">길게 눌러 복사한 뒤, 스토리의 링크 스티커에 붙여넣어 주세요.</p><textarea class="inp" readonly style="width:100%">${esc(u)}</textarea><div class="acts"><button class="sbtn ghostb" data-x>닫기</button></div>`); }

/* ---------- 01 홈 ---------- */
function renderHome(){
  { const mo = new Date().getMonth(); $('wrapBan').classList.toggle('hide', !(mo === 11 || mo === 0)); $('wrapBanT').textContent = `${new Date().getFullYear() - (mo === 0 ? 1 : 0)} 독서 결산 카드 만들기`; }
  $('hello').textContent = `안녕하세요, ${profile?.nick || '독서가'}님`;
  drawTodo();
  if (sbUser && !rvChecked){ rvChecked = true; checkReviewPts(true).catch(() => {}); }
  if (sb && gmOpen == null){ gmOpen = false; sb.rpc('game_status').then(r => { gmOpen = !!(r.data && (r.data.open || r.data.admin)); if (gmOpen && view === 'home') drawTodo(); }, () => {}); }
  $('keyNotice').classList.add('hide');   // API 키는 운영자 일이에요: 홈에서 사용자에게 키 이야기를 하지 않아요
  const mine = lib.filter(owns), n = s => mine.filter(b => b.status === s).length;
  // 아직 꽂은 책이 없으면 0 · 0 · 0 숫자와 빈 '최근 꽂은 책', 결산 배너는 숨겨요 (첫 책 카드가 할 일을 알려 줘요)
  $('homeStats').classList.toggle('hide', !mine.length); $('recentSec').classList.toggle('hide', !mine.length);
  if (!n('done')) $('wrapBan').classList.add('hide');
  $('stAll').innerHTML = `${mine.length}<small> 권</small>`;
  $('stReading').innerHTML = `${n('reading')}<small> 권</small>`;
  $('stDone').innerHTML = `${n('done')}<small> 권</small>`;
  const recent = lib.filter(owns).sort((a, b) => b.addedAt - a.addedAt).slice(0, 3);
  $('recent').innerHTML = recent.length ? recent.map(b => `<button class="bk" data-isbn="${esc(b.isbn)}">${cover(b)}<span class="t">${esc(b.title)}</span></button>`).join('')
    : `<div class="empty">아직 꽂은 책이 없어요<br><a href="#scan">첫 책 스캔하기</a></div>`;
  const sk = streakOf(), gp = curPlan(), gst = gp && planState(gp);
  $('goalPill').innerHTML = `${FLAME}<span>${sk ? `${sk}일` : '출석'}</span>${gst && gst.kind === 'read' && !gst.doneToday && !gst.finished ? '<i></i>' : gst && gst.kind !== 'read' ? '<i></i>' : ''}`;
  if (profile && store.get('goalPopDay', '') !== todayS()){ store.set('goalPopDay', todayS()); setTimeout(() => { if (view === 'home' && !$('veil').classList.contains('on')) goalPopup(); }, 400); }
  drawPopular(); loadPopular(); drawSaseo(); loadSaseo();
  const r = lib.filter(b => b.status === 'reading').sort((a, b) => (b.touched || 0) - (a.touched || 0))[0];
  $('readingCard').innerHTML = r && !todoList.some(c => c.k === 'rd:' + r.isbn) ? `<button class="reading" data-isbn="${esc(r.isbn)}">
    <span class="mini" style="background:${palOf(r)[0]}">${r.cover ? `<img src="${esc(r.cover)}" alt="" referrerpolicy="no-referrer">` : ''}</span>
    <span class="grow"><span class="row"><b>읽는 중 · ${esc(r.title)}</b><span style="color:var(--mute)">${pageText(r)}</span></span>
    <span class="bar"><i style="width:${+r.progress || 0}%"></i></span></span></button>` : '';
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-isbn]'); if (!b) return;
  const book = findBook(b.dataset.isbn); if (!book) return;
  if (b.closest('#books') && owns(book) && !wideQ.matches) return bookSheet(book);   // 넓은 화면은 오른쪽 칸에 책 정보를 열어요
  openResult(book, true);
});

/* ---------- 02 스캔 ----------
   1) 안드로이드 크롬 등에 들어 있는 기본 바코드 인식기(BarcodeDetector)
   2) ZXing(정밀 모드)로 사각형 부분만 잘라서 확대해 읽기
   둘을 번갈아 써서 어느 한쪽이 놓쳐도 잡히게 해요. */
let stream = null, track = null, camOn = false, busy = false, lastCode = '', torch = false, loopT = 0, tickN = 0;
const video = document.createElement('video');
video.muted = true; video.playsInline = true; video.setAttribute('playsinline', ''); video.setAttribute('aria-hidden', 'true');
$('reader').appendChild(video);
const pill = (t, kind) => { $('pillText').textContent = t; $('pill').className = 'pill' + (kind ? ' ' + kind : ''); };
let native = null;
const nativeReady = (async () => {
  try { if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes('ean_13')) native = new BarcodeDetector({ formats: ['ean_13'] }); } catch {}
})();
let zx = null;
function zxDecode(canvas){
  if (!window.ZXing) return null;
  if (!zx){
    const h = new Map();
    h.set(ZXing.DecodeHintType.POSSIBLE_FORMATS, [ZXing.BarcodeFormat.EAN_13]);
    h.set(ZXing.DecodeHintType.TRY_HARDER, true);
    zx = new ZXing.MultiFormatReader(); zx.setHints(h);
  }
  try {
    const bmp = new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(new ZXing.HTMLCanvasElementLuminanceSource(canvas)));
    return zx.decodeWithState(bmp).getText();
  } catch { return null; } finally { try { zx.reset(); } catch {} }
}
const work = document.createElement('canvas');
const wctx = work.getContext('2d', { willReadFrequently: true });
/* 바코드가 사각형 밖으로 삐져나와도 잡히게, 세 가지 영역을 번갈아 읽어요
   0: 사각형 + 좌우로 넉넉하게   1: 사각형 높이의 가로 띠 전체   2: 화면 전체 */
function cropFrame(mode){
  const vw = video.videoWidth, vh = video.videoHeight, R = $('reader').getBoundingClientRect(), F = $('frame').getBoundingClientRect();
  let x = 0, y = 0, w = vw, h = vh;
  if (mode < 2){
    const sc = Math.max(R.width / vw, R.height / vh), ox = (R.width - vw * sc) / 2, oy = (R.height - vh * sc) / 2;
    const padX = mode === 0 ? F.width * .5 : 9999, padY = F.height * .5;
    x = (F.left - R.left - padX - ox) / sc; y = (F.top - R.top - padY - oy) / sc;
    w = (F.width + padX * 2) / sc; h = (F.height + padY * 2) / sc;
    x = Math.max(0, x); y = Math.max(0, y); w = Math.min(vw - x, w); h = Math.min(vh - y, h);
  }
  const k = Math.min(2, 1100 / w);
  work.width = Math.round(w * k); work.height = Math.round(h * k);
  wctx.drawImage(video, x, y, w, h, 0, 0, work.width, work.height);
  return work;
}
async function readCanvasOrVideo(src, framed){
  if (native){ try { const r = (await native.detect(src)).filter(x => !framed || inFrame(x.boundingBox)); const hit = r.find(x => normalize(x.rawValue)) || r[0]; if (hit) return hit.rawValue; } catch {} }
  return null;
}
/* 바코드가 사각형 근처에 있을 때만 읽어요 (옆에 놓인 다른 책 바코드를 스쳐 읽어 꽂히지 않게) */
function inFrame(box){
  if (!box) return true;
  const vw = video.videoWidth, vh = video.videoHeight, R = $('reader').getBoundingClientRect(), F = $('frame').getBoundingClientRect();
  const sc = Math.max(R.width / vw, R.height / vh), ox = (R.width - vw * sc) / 2, oy = (R.height - vh * sc) / 2;
  const cx = R.left + ox + (box.x + box.width / 2) * sc, cy = R.top + oy + (box.y + box.height / 2) * sc;
  return cx >= F.left - F.width * .15 && cx <= F.right + F.width * .15 && cy >= F.top - F.height * .35 && cy <= F.bottom + F.height * .35;
}
/* 비추면 바로 꽂히니까, 같은 바코드를 연달아 두 번 읽어야 인정해요. 꽂은 직후 잠깐은 쉬어요 */
let seenCode = '', seenAt = 0, scanRest = 0;
async function tick(){
  if (!camOn) return;
  if (!busy && mode === 'bar' && video.readyState >= 2 && video.videoWidth && Date.now() > scanRest){
    tickN++;
    let code = null;
    if (native) code = await readCanvasOrVideo(video, true);
    if (!code && window.ZXing && (!native || tickN % 3 === 0)) code = zxDecode(cropFrame(tickN % 2));   // 화면 전체(2)는 읽지 않아요
    if (code && code !== lastCode && camOn){
      const now = Date.now();
      if (code !== seenCode || now - seenAt > 1500){ seenCode = code; seenAt = now; }
      else {
        seenCode = ''; lastCode = code; setTimeout(() => lastCode = '', 3000); scanRest = now + 1200;
        handle(code);
      }
    }
  }
  loopT = setTimeout(tick, native ? 100 : 40);
}
function engineLabel(){
  const parts = [native ? '기본 인식기' : '', window.ZXing ? 'ZXing' : ''].filter(Boolean).join(' + ') || '없음';
  $('engine').textContent = `인식 엔진: ${parts}` + (video.videoWidth ? ` · 화질 ${video.videoWidth}×${video.videoHeight}` : '');
}
async function startCam(){
  drawScanCard();
  busy = false; torch = false; $('flashBtn').classList.remove('lit'); $('flashBtn').setAttribute('aria-pressed', 'false');
  if (camOn){ pill(mode === 'cover' ? '표지를 맞추고 셔터를 눌러주세요' : '바코드를 찾는 중… 15~20cm 떨어져서 비춰주세요'); return; }
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia){ pill('이 브라우저에서는 카메라를 쓸 수 없어요. 앨범이나 ISBN 입력을 써주세요.', 'err'); camNoSheet('none'); return; }
  pill('카메라를 켜는 중…', 'busy');
  await nativeReady;
  if (!native && !window.ZXing){ pill('인식기를 불러오지 못했어요. 새로고침 해주세요.', 'err'); return; }
  try {
    stream = await openCamera();
    if (view !== 'scan'){ stream.getTracks().forEach(t => t.stop()); stream = null; return; }
    track = stream.getVideoTracks()[0];
    curCam = track.getSettings?.().deviceId || '';
    video.srcObject = stream; await video.play();
    camOn = true; tickN = 0;
    $('frame').classList.add('live'); pill(mode === 'cover' ? '표지를 맞추고 셔터를 눌러주세요' : '바코드를 찾는 중… 15~20cm 떨어져서 비춰주세요');
    await tuneCamera(); engineLabel(); tick();
  } catch (e){
    pill(e?.name === 'NotAllowedError' ? '카메라 권한이 꺼져 있어요. 브라우저 설정에서 카메라를 허용해주세요.' : '카메라를 켤 수 없어요. 앨범이나 ISBN 입력을 써주세요.', 'err');
    if (e?.name === 'NotAllowedError') camNoSheet('denied');
  }
}
function camNoSheet(kind){   // 카메라를 못 쓸 때: 막히지 않게 바로 다른 길로
  if (view !== 'scan' || $('veil').classList.contains('on')) return;
  const ios = isIOS(), how = kind === 'denied' ? (ios ? '<b>설정 앱 → Safari → 카메라</b>를 「허용」으로 바꾸고 다시 열어 주세요.' : '주소창 왼쪽 <b>자물쇠(또는 조절) 아이콘 → 권한 → 카메라</b>를 「허용」으로 바꿔 주세요.')
    : kind === 'none' ? (inAppBrowser() ? '카카오톡 · 인스타 안의 브라우저는 카메라를 못 쓸 때가 있어요. <b>브라우저로 열기</b>를 해 주세요.' : '이 브라우저는 카메라를 쓸 수 없어요.') : '다른 앱이 카메라를 쓰고 있거나, 기기에 문제가 있을 수 있어요.';
  sheet(`<h3>카메라 없이도 책을 꽂을 수 있어요</h3><p style="margin:0 0 12px;color:var(--mute);font-size:14px;line-height:1.6">${how}</p>
    <div class="fr-pick" style="max-height:none">
      <button type="button" data-cn="find"><span class="tx"><b>제목 · 지은이로 찾기</b><br><small style="color:var(--mute)">책 이름 몇 글자면 돼요</small></span></button>
      <button type="button" data-cn="isbn"><span class="tx"><b>ISBN 숫자 넣기</b><br><small style="color:var(--mute)">책 뒷면 바코드 아래 13자리 숫자 (978 · 979로 시작)</small></span></button>
      ${kind === 'none' && inAppBrowser() ? '<button type="button" data-cn="browser"><span class="tx"><b>브라우저로 열기</b></span></button>' : '<button type="button" data-cn="retry"><span class="tx"><b>카메라 다시 켜 보기</b><br><small style="color:var(--mute)">권한을 바꿨다면 눌러 주세요</small></span></button>'}
    </div><button class="fl-link" data-x style="width:100%">닫기</button>`, s2 => s2.querySelector('.fr-pick').addEventListener('click', e => {
    const b = e.target.closest('[data-cn]'); if (!b) return; closeSheet();
    if (b.dataset.cn === 'find') return showCands('');
    if (b.dataset.cn === 'isbn') return sheet(`<h3>ISBN 넣기</h3><form class="inrow" id="isbnF"><input class="inp" id="isbnIn" inputmode="numeric" maxlength="17" placeholder="978…" aria-label="ISBN"><button class="sbtn">찾기</button></form><p style="margin:8px 0 0;color:var(--mute);font-size:13px">바코드 아래 숫자 13자리를 넣어 주세요. 띄어쓰기 · 붙임표는 괜찮아요.</p>`,
      s3 => { const i = s3.querySelector('#isbnIn'); i.focus(); s3.querySelector('#isbnF').addEventListener('submit', ev => { ev.preventDefault(); const v = i.value.replace(/[^0-9Xx]/g, ''); if (!normalize(v)) return toast('ISBN 13자리를 확인해 주세요'); closeSheet(); handle(v); }); });
    if (b.dataset.cn === 'browser') return openInBrowser();
    if (b.dataset.cn === 'retry') return startCam();
  }));
}
/* 렌즈 고르기: 뒷면 렌즈가 여러 개면 브라우저가 초점 고정 광각 렌즈를 고를 때가 있어서,
   저장해 둔 렌즈 → 메인 렌즈(번호가 가장 작은 뒷면 카메라) 순서로 열어요 */
let backs = [], curCam = '', zoomOn = false;
const HQ = { width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } };
const open = c => navigator.mediaDevices.getUserMedia({ audio: false, video: { ...HQ, ...c } });
async function listBacks(){
  const all = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
  const isFront = d => /front|user|전면|facetime/i.test(d.label);
  let list = all.filter(d => /back|rear|environment|후면/i.test(d.label));
  if (!list.length) list = all.filter(d => !isFront(d));
  const num = d => +((d.label.match(/(\d+)/) || [0, 99])[1]);
  return list.sort((a, b) => num(a) - num(b));
}
async function openCamera(){
  const saved = store.get('camId', '');
  if (saved){ try { const s0 = await open({ deviceId: { exact: saved } }); backs = await listBacks(); return s0; } catch { store.set('camId', ''); } }
  let s0 = await open({ facingMode: { ideal: 'environment' } });
  backs = await listBacks();
  const now = s0.getVideoTracks()[0].getSettings?.().deviceId;
  if (backs.length > 1 && backs[0].deviceId && backs[0].deviceId !== now){
    s0.getTracks().forEach(t => t.stop());
    try { s0 = await open({ deviceId: { exact: backs[0].deviceId } }); }
    catch { s0 = await open({ facingMode: { ideal: 'environment' } }); }
  }
  return s0;
}
/* 연속 초점만 켜요. 확대는 디지털이라 화질이 떨어져서 사용자가 고를 때만 */
async function tuneCamera(){
  zoomOn = false;
  try {
    const cap = track.getCapabilities?.() || {};
    if (cap.focusMode?.includes('continuous')) await track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] });
  } catch {}
  camTools();
}
function camTools(){
  const cap = track?.getCapabilities?.() || {};
  $('zoomBtn').classList.toggle('hide', !(cap.zoom && cap.zoom.max >= 1.5));
  $('zoomBtn').textContent = zoomOn ? '2×' : '1×';
  $('zoomBtn').setAttribute('aria-pressed', String(zoomOn));
  const i = backs.findIndex(d => d.deviceId === curCam);
  $('lensBtn').classList.toggle('hide', backs.length < 2);
  $('lensBtn').textContent = `렌즈 ${i < 0 ? 1 : i + 1}/${backs.length}`;
}
$('zoomBtn').addEventListener('click', async () => {
  if (!track) return;
  const cap = track.getCapabilities?.() || {};
  zoomOn = !zoomOn;
  try { await track.applyConstraints({ advanced: [{ zoom: zoomOn ? Math.min(2, cap.zoom.max) : Math.max(1, cap.zoom.min || 1) }] }); } catch { zoomOn = false; }
  camTools();
});
$('lensBtn').addEventListener('click', async () => {
  if (backs.length < 2) return;
  const i = backs.findIndex(d => d.deviceId === curCam);
  const next = backs[(i + 1) % backs.length];
  store.set('camId', next.deviceId);
  stopCam(); await startCam();
  toast('선명하게 보이는 렌즈로 골라주세요. 다음에도 이 렌즈로 열려요');
});
function stopCam(){
  camOn = false; clearTimeout(loopT);
  if (stream){ stream.getTracks().forEach(t => t.stop()); stream = null; track = null; }
  video.srcObject = null;
  $('frame').classList.remove('live');
}
$('flashBtn').addEventListener('click', async () => {
  if (!camOn || !track) return toast('카메라가 켜져 있을 때 쓸 수 있어요');
  try {
    if (!track.getCapabilities?.().torch) return toast('이 기기에서는 플래시를 켤 수 없어요');
    torch = !torch; await track.applyConstraints({ advanced: [{ torch }] });
    $('flashBtn').classList.toggle('lit', torch); $('flashBtn').setAttribute('aria-pressed', String(torch));
  } catch { toast('이 기기에서는 플래시를 켤 수 없어요'); }
});
/* 사진 한 장에서 찾기: 기본 인식기 → ZXing(원본, 축소, 90도 회전) 순서로 시도 */
async function decodeImage(img, w, h){
  const c = document.createElement('canvas'), ctx = c.getContext('2d', { willReadFrequently: true });
  const tries = [[1, 0], [.5, 0], [1, 90], [.5, 90]];
  const base = Math.min(1, 2000 / Math.max(w, h));
  for (const [s, rot] of tries){
    const k = base * s, W = Math.round(w * k), H = Math.round(h * k);
    c.width = rot ? H : W; c.height = rot ? W : H;
    ctx.save(); if (rot){ ctx.translate(H, 0); ctx.rotate(Math.PI / 2); } ctx.drawImage(img, 0, 0, W, H); ctx.restore();
    const code = (await readCanvasOrVideo(c)) || zxDecode(c);
    if (code) return code;
  }
  throw new Error('no barcode');
}
/* 셔터: 미리보기 영상은 브라우저가 화질을 낮춰 보내는 경우가 많아서,
   카메라 센서 원본 해상도로 사진을 찍어요(ImageCapture). 안 되면 폰 기본 카메라 앱을 열어요. */
async function takePhoto(){
  const ic = new ImageCapture(track);
  let opts = {};
  try { const pc = await ic.getPhotoCapabilities(); if (pc.imageWidth?.max) opts = { imageWidth: pc.imageWidth.max, imageHeight: pc.imageHeight.max }; } catch {}
  const blob = await Promise.race([ic.takePhoto(opts), new Promise((_, j) => setTimeout(() => j(new Error('timeout')), 6000))]);
  return createImageBitmap(blob, { imageOrientation: 'from-image' });
}
$('shutter').addEventListener('click', async () => {
  if (!camOn || !video.videoWidth || !track) return $('camIn').click();
  if (!('ImageCapture' in window)) return $('camIn').click();
  busy = true;
  pill('사진 찍는 중… 움직이지 마세요', 'busy');
  let bmp = null;
  try { bmp = await takePhoto(); } catch {}
  if (!camOn){ busy = false; return; }
  try {
    if (mode === 'cover'){
      if (bmp) await coverFlow(prepCanvas(bmp, bmp.width, bmp.height), `${bmp.width}×${bmp.height}`);
      else await coverFlow(prepCanvas(video, video.videoWidth, video.videoHeight), `${video.videoWidth}×${video.videoHeight} (영상)`);
      busy = false; return;
    }
    pill('사진에서 바코드 읽는 중…', 'busy');
    busy = false;
    handle(bmp ? await decodeImage(bmp, bmp.width, bmp.height) : await decodeImage(video, video.videoWidth, video.videoHeight));
  } catch { busy = false; pill('바코드를 못 찾았어요. 사각형 가운데에 바코드 전체가 선명하게 들어오게 해주세요.', 'err'); }
});
$('camIn').addEventListener('change', e => photoIn(e));
$('fileIn').addEventListener('change', e => photoIn(e));
async function photoIn(e){
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  pill('사진에서 바코드 읽는 중…', 'busy');
  await nativeReady;
  try {
    const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' });
    if (mode === 'cover'){ busy = true; await coverFlow(prepCanvas(bmp, bmp.width, bmp.height), `${bmp.width}×${bmp.height}`); busy = false; return; }
    handle(await decodeImage(bmp, bmp.width, bmp.height));
  } catch { pill('사진에서 바코드를 못 찾았어요. 바코드가 크고 선명하게 나오게 찍어주세요.', 'err'); }
}
$('isbnBtn').addEventListener('click', () => showCands('', null));

/* ---------- 표지로 찾기 ----------
   표지 사진 → 폰 안에서 글자 인식(Tesseract.js, 한국어+영어) → 큰 글씨(제목) 위주로 카카오 제목 검색 → 후보에서 고르기 */
let mode = 'bar';
function setMode(m){
  mode = m;
  $('v-scan').classList.toggle('coverMode', m === 'cover');
  $('mBar').setAttribute('aria-pressed', String(m === 'bar')); $('mCov').setAttribute('aria-pressed', String(m === 'cover'));
  $('scanHint').innerHTML = m === 'cover' ? '책 <b>앞표지</b>가 사각형에<br>꽉 차게 맞추고 셔터를 눌러주세요' : '책 뒷면의 <b>ISBN 바코드</b>를 가로로<br>사각형 가운데에 맞춰주세요';
  $('sheetHint').textContent = m === 'cover' ? '표지 글자를 읽어서 비슷한 책을 찾아요' : '바코드가 인식되면 자동으로 책 정보를 찾아요';
  pill(m === 'cover' ? '표지를 맞추고 셔터를 눌러주세요' : '바코드를 찾는 중… 15~20cm 떨어져서 비춰주세요');
  if (m === 'cover') loadOCR().catch(() => {});
}
$('mBar').addEventListener('click', () => setMode('bar'));
$('mCov').addEventListener('click', () => setMode('cover'));

let ocrWorker = null, ocrLoading = null;
function loadOCR(){
  return ocrLoading ??= new Promise((res, rej) => {
    const sc = document.createElement('script');
    sc.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
    sc.onload = res; sc.onerror = () => { ocrLoading = null; rej(new Error('ocr load')); };
    document.head.appendChild(sc);
  }).then(async () => {
    ocrWorker = await Tesseract.createWorker(['kor', 'eng'], 1, {
      logger: m => { if (m.status === 'loading language traineddata' && m.progress < 1 && mode === 'cover') pill(`글자 인식 준비 중… ${Math.round(m.progress * 100)}% (처음 한 번만)`, 'busy'); }
    });
    return ocrWorker;
  });
}
/* 그림을 회색조로, 긴 변 1600px 안팎으로 맞추고 대비를 올려요 */
function prepCanvas(img, w, h, crop){
  const [sx, sy, sw, sh] = crop || [0, 0, w, h];
  const k = Math.min(2, 2000 / Math.max(sw, sh));
  const c = document.createElement('canvas'); c.width = Math.round(sw * k); c.height = Math.round(sh * k);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.filter = 'grayscale(1) contrast(1.35)';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c;
}
const cleanLine = t => t.replace(/[^0-9A-Za-z가-힣\s:·,'&-]/g, ' ').replace(/\s+/g, ' ').trim();
/* 글자 크기(줄 높이)가 큰 줄부터 = 제목일 가능성이 높아요 */
async function readCover(canvas){
  const w = ocrWorker || await loadOCR();
  pill('표지 글자를 읽는 중…', 'busy');
  const { data } = await w.recognize(canvas);
  const lines = (data.lines || []).map(l => ({ t: cleanLine(l.text), h: l.bbox.y1 - l.bbox.y0, c: l.confidence }))
    .filter(l => l.t.replace(/\s/g, '').length >= 2 && l.c > 35);
  lines.sort((a, b) => b.h - a.h);
  return lines.slice(0, 4).map(l => l.t);
}
async function coverFlow(canvas, size){
  try {
    const lines = await readCover(canvas);
    pill(lines.length ? '비슷한 책을 찾는 중…' : '표지 글자를 못 읽었어요', lines.length ? 'busy' : 'err');
    lastPhoto = size || '';
    const q = lines.slice(0, 2).join(' ').slice(0, 60);
    await showCands(q, lines, coverQueries(lines));
    pill('표지를 맞추고 셔터를 눌러주세요');
  } catch { pill('글자 인식을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 해주세요.', 'err'); }
}

/* 제목·저자로 검색: 카카오(키가 있으면) + Google Books, ISBN이 있는 책만 */
const isbn13Of = s => { const t = String(s || '').split(/\s+/); return t.filter(x => x.replace(/\D/g, '').length === 13).map(normalize).find(Boolean) || t.map(normalize).find(Boolean) || null; };   // 카카오 "10자리 13자리": 13자리 먼저 (979 책을 978로 바꾸지 않게)
const kakaoDoc = d => ({ src: '카카오', isbn: isbn13Of(d.isbn), title: d.title, authors: d.authors, translators: d.translators,
  publisher: d.publisher, date: d.datetime?.slice(0, 10), desc: d.contents, cover: d.thumbnail, price: won(d.price), link: d.url, srcs: ['카카오'] });
async function searchText(q){
  const out = [], seen = new Set();
  const add = b => { if (b.isbn && !seen.has(b.isbn)){ seen.add(b.isbn); out.push(b); } };
  const key = getKey();
  const jobs = [];
  if (key || (sb && srvLook.kakao)) jobs.push((key ? fetch('https://dapi.kakao.com/v3/search/book?size=10&query=' + encodeURIComponent(q), { ...T(), headers: { Authorization: 'KakaoAK ' + key } })
    .then(r => r.ok ? r.json() : Promise.reject(r.status)) : sb.rpc('book_search', { q }).then(({ data, error }) => error ? Promise.reject(error) : { documents: data || [] })).then(j => (j.documents || []).map(kakaoDoc)));
  jobs.push(fetch('https://www.googleapis.com/books/v1/volumes?maxResults=8&q=' + encodeURIComponent(q), T())
    .then(r => r.ok ? r.json() : Promise.reject(r.status)).then(j => (j.items || []).map(it => { const v = it.volumeInfo || {};
      const id = (v.industryIdentifiers || []).map(x => normalize(x.identifier)).find(Boolean);
      return { src: 'Google Books', isbn: id, title: [v.title, v.subtitle].filter(Boolean).join(': '), authors: v.authors, publisher: v.publisher, date: v.publishedDate,
        pages: v.pageCount, desc: v.description, cats: v.categories, cover: (v.imageLinks?.thumbnail || '').replace('http:', 'https:'), link: v.infoLink, srcs: ['Google Books'] }; })));
  const res = await Promise.allSettled(jobs);
  for (const r of res) if (r.status === 'fulfilled') r.value.forEach(add);
  return out;
}
/* 글자 인식이 한두 글자 틀려도 찾게, 여러 조합으로 검색해서 여러 번 나온 책을 위로 */
function coverQueries(lines){
  const L = lines.slice(0, 4), qs = [];
  if (L[0] && L[1]) qs.push(L[0] + ' ' + L[1]);
  if (L[0]) qs.push(L[0]);
  if (L[1]) qs.push(L[1]);
  if (L[0] && L[2]) qs.push(L[0] + ' ' + L[2]);
  return [...new Set(qs.map(x => x.slice(0, 60)))].slice(0, 4);
}
async function searchMulti(qs){
  const score = new Map(), book = new Map();
  const res = await Promise.all(qs.map(q => searchText(q).catch(() => [])));
  res.forEach((list, qi) => list.forEach((b, rank) => {
    if (!book.has(b.isbn)) book.set(b.isbn, b);
    score.set(b.isbn, (score.get(b.isbn) || 0) + 10 - qi - rank * .5 + (b.src === '카카오' ? 1 : 0));
  }));
  return [...book.values()].sort((a, b) => score.get(b.isbn) - score.get(a.isbn)).slice(0, 12);
}
let candList = [], lastPhoto = '';
async function showCands(q, ocrLines, multi){
  const render = (list, state) => {
    candList = list;
    const body = state ? `<p class="empty" style="margin-top:16px">${esc(state)}</p>`
      : `<div class="cands">${list.map((b, i) => `<button class="cand" data-c="${i}">${cover(b)}<span><b>${esc(b.title)}</b><small>${esc([authorsOf(b), b.publisher, (b.date || '').slice(0, 4)].filter(Boolean).join(' · '))}</small></span></button>`).join('')}</div>`;
    sheet(`<h3>${ocrLines ? '이 책인가요?' : '책 검색'}</h3>
      <form id="qForm" class="inrow"><input class="inp" id="qIn" value="${esc(q)}" placeholder="제목, 저자 또는 ISBN" aria-label="검색어" autocomplete="off"><button class="sbtn">검색</button></form>
      ${ocrLines && lastPhoto ? `<p class="ocr">사진 화질: ${esc(lastPhoto)}</p>` : ''}
      ${ocrLines?.length ? `<p class="ocr">표지에서 읽은 글자: ${esc(ocrLines.join(' / '))} · 틀렸으면 고쳐서 다시 검색하세요</p>` : ''}
      ${!getKey() && !srvLook.kakao ? '<p class="ocr">카카오 키가 없어서 국내 책은 잘 안 나올 수 있어요 (마이에서 설정)</p>' : ''}${body}`,
    s => {
      const inp = s.querySelector('#qIn');
      if (!q) inp.focus();
      s.querySelector('#qForm').addEventListener('submit', ev => {
        ev.preventDefault(); const v = inp.value.trim(); if (!v) return;
        if (normalize(v)){ closeSheet(); handle(v); return; }
        q = v; render([], '찾는 중…'); searchText(v).then(l => render(l, l.length ? '' : '검색 결과가 없어요. 검색어를 줄이거나 바꿔보세요.'));
      });
      s.querySelectorAll('[data-c]').forEach(btn => btn.addEventListener('click', () => {
        const b = candList[+btn.dataset.c]; closeSheet();
        const owned = findBook(b.isbn);
        if (owned) openResult(owned, true);
        else openResult({ ...b, status: 'want', progress: 0, own: !(view === 'library' && libFilter === 'wish'), shelf: store.get('lastShelf', '') }, false);
      }));
    });
  };
  if (!q){ render([], '제목이나 저자, ISBN을 넣고 검색하세요.'); return; }
  render([], '찾는 중…');
  const list = multi?.length ? await searchMulti(multi) : await searchText(q);
  render(list, list.length ? '' : '비슷한 책을 못 찾았어요. 검색어를 고쳐서 다시 검색해보세요.');
}

async function handle(raw){
  const isbn = normalize(raw);
  if (!isbn){ pill(/^\d{8,13}$/.test(String(raw).trim()) ? '책 바코드가 아니에요 · 가격표 바코드 같아요. 978이나 979로 시작하는 바코드를 비춰 주세요' : `책 바코드가 아니에요 (${raw}). 978이나 979로 시작하는 바코드를 비춰 주세요`, 'err'); return; }
  if (busy) return; busy = true;
  if (navigator.vibrate) navigator.vibrate(60);
  const gone = findBook(isbn)?.gone ? findBook(isbn) : null, cont = view === 'scan';
  if (gone){ delete gone.gone; gone.own = true; if (cont){ scanCard = { book: gone, owned: false, added: false }; shelveScanned(scanCard); pill('다시 꽂았어요 · 읽은 기록은 그대로예요', 'ok'); drawScanCard(); busy = false; return; } saveLib(); openResult(gone, true); toast('다시 서재에 꽂았어요'); return; }
  const owned = findBook(isbn);   // 스캔 화면에서는 카메라를 켠 채로 아래 카드에 보여줘요(연속 스캔)
  if (cont && scanCard?.book.isbn === isbn){ busy = false; return; }
  if (owned){ if (cont){ showScanCard(owned, owns(owned)); busy = false; return; } openResult(owned, true); return; }   // 갖고 싶은 책이면 고르는 카드로 (샀으면 왼쪽으로 밀어 서재로)
  pill(`ISBN ${isbn} · 책 정보를 찾는 중…`, 'busy');
  try {
    const { book, kerr } = await lookup(isbn);
    if (kerr) toast(kakaoHelp(kerr));
    if (!book){ pill(`ISBN ${isbn} 책을 찾지 못했어요. 아래 '직접 검색'에서 제목으로 찾아 주세요`, 'err'); busy = false; return; }
    const nb = { ...book, status: 'want', progress: 0, own: !(!cont && view === 'library' && libFilter === 'wish'), shelf: store.get('lastShelf', '') };   // 「갖고 싶은 책」 칸에서 찾으면 갖고 싶은 책으로
    if (cont){ showScanCard(nb, false); busy = false; return; }
    openResult(nb, false);
  } catch { pill('검색 중 오류가 났어요. 인터넷 연결을 확인해주세요.', 'err'); busy = false; }
}

/* 연속 스캔: 비추면 아래에 책 카드가 떠요. 왼쪽으로 밀면 서재에, 오른쪽으로 밀면 갖고 싶은 책에 (버튼으로도). 읽기 상태와 위치는 「꽂은 책 정리」에서 한 번에 */
let scanCard = null, scanSess = 0, scanBatch = [];
function shelveScanned(c){
  const b = c.book; b.addedAt = Date.now(); b.touched = Date.now();
  lib = lib.filter(x => x.isbn !== b.isbn); lib.unshift(b); saveLib();
  c.added = true; scanSess++; scanBatch = [...scanBatch.filter(x => x !== b.isbn), b.isbn];
  if (navigator.vibrate) navigator.vibrate(30);
}
function showScanCard(book, owned){
  scanCard = { book, owned, added: false, wish: false, pending: !owned };
  pill(owned ? '이미 서재에 있는 책이에요' : findBook(book.isbn) ? '갖고 싶은 책에 있는 책이에요 · 샀으면 왼쪽으로 밀어 서재로' : '찾았어요 · 왼쪽으로 밀면 서재, 오른쪽은 갖고 싶은 책', 'ok');
  drawScanCard();
}
function scanDecide(dir){   // 'lib' 서재에 꽂기 (왼쪽으로 밀기) · 'wish' 갖고 싶은 책 (오른쪽으로 밀기)
  const c = scanCard; if (!c?.pending) return;
  c.pending = false;
  c.wasWish = findBook(c.book.isbn) && !owns(findBook(c.book.isbn));
  if (dir === 'lib'){ c.book.own = true; shelveScanned(c); pill('서재에 꽂았어요 · 다음 책도 이어서 비춰 주세요', 'ok'); }
  else { const b = c.book; b.own = false; b.status = 'want'; delete b.borrowed; b.addedAt = Date.now(); b.touched = Date.now(); lib = lib.filter(x => x.isbn !== b.isbn); lib.unshift(b); saveLib(); c.wish = true; if (navigator.vibrate) navigator.vibrate(30); pill('갖고 싶은 책에 담았어요 · 다음 책도 이어서 비춰 주세요', 'ok'); }
  drawScanCard();
}
function drawScanCard(){
  const box = $('scanCard'), c = scanCard, n = scanBatch.length;
  box.classList.toggle('hide', !c && !n); $('v-scan').classList.toggle('carded', !!c || !!n); if (!c?.pending) scanBig(null); if (!c && !n) return;
  const go = n ? `<a class="sc-go" href="#shelved">${n}권 정리하기 ›</a>` : '<a class="sc-done" href="#library">서재 보기 ›</a>';
  if (!c){ box.innerHTML = `<div class="sc-top"><span class="sc-n">이번에 <b>${scanSess}권</b> 꽂았어요</span><button class="sc-isbn" data-sc="isbn">ISBN 입력</button></div>${go}`; return; }
  const b = c.book;
  const head = c.owned ? '<span class="sc-h"><i class="ok"></i>이미 서재에 있는 책이에요</span>' : c.pending ? `<span class="sc-h">${findBook(b.isbn) && !owns(findBook(b.isbn)) ? '갖고 싶은 책에 있어요 · 샀나요?' : '이 책을 어디에 둘까요?'}</span>` : c.added ? '<span class="sc-ok">✓ 서재에 꽂았어요</span>' : c.wish ? '<span class="sc-ok wish">♡ 갖고 싶은 책에 담았어요</span>' : '<span class="sc-h">뺐어요</span>';
  const act = c.owned ? '<button class="sc-undo" data-sc="info">자세히</button>' : c.pending ? '' : (c.added || c.wish) ? '<button class="sc-undo" data-sc="undo">되돌리기</button>' : '<button class="sc-undo" data-sc="again">다시 고르기</button>';
  box.innerHTML = `<div class="sc-top">${head}<span class="sc-n">이번에 <b>${scanSess}권</b></span><button class="sc-isbn" data-sc="isbn">ISBN 입력</button><button class="sc-x" data-sc="close" aria-label="카드 닫기">✕</button></div>
    <div class="sc-book${c.pending ? ' sc-swipe' : ''}">${c.pending ? '<span class="sc-hint l" aria-hidden="true">✓ 서재에 꽂기</span><span class="sc-hint r" aria-hidden="true">갖고 싶은 책 ♡</span>' : ''}${spineHTML(b, b.isbn)}<div><b>${esc(b.title)}</b><small>${esc([authorsOf(b), b.publisher, b.pages ? b.pages + '쪽' : ''].filter(Boolean).join(' · '))}</small></div>${act}</div>
    ${c.pending ? '<div class="sc-two"><button type="button" class="sc-add" data-sc="add">← 서재에 꽂기</button><button type="button" class="sc-wish" data-sc="wish">갖고 싶은 책 →</button></div><p class="sc-tip">카드를 왼쪽 · 오른쪽으로 밀어도 돼요</p>' : '<p class="sc-tip">읽기 상태와 위치는 다음 화면에서 한 번에 정해요</p>'}${go}`;
  if (c.pending) scanSwipe(box.querySelector('.sc-swipe'));
  scanBig(c);
}
function scanBig(c){   // 찍은 책을 고르는 동안: 카메라 대신 표지를 크게 (표지도 밀어서 고를 수 있어요)
  let sc = $('scanCover');
  if (!sc){ sc = document.createElement('div'); sc.id = 'scanCover'; sc.className = 'scan-cover'; $('v-scan').appendChild(sc); }
  if (!c?.pending){ sc.classList.remove('on'); sc.innerHTML = ''; return; }
  const b = c.book;
  sc.innerHTML = `<div class="scv-in sc-swipe">${cover({ ...b, cover: coverHi(y24(ART[b.isbn]) || b.cover || '') })}</div><p class="scv-t">${esc(b.title)}</p>`;
  sc.classList.add('on'); scanSwipe(sc.querySelector('.scv-in'));
}
$('scanCard').addEventListener('click', e => {
  const a = e.target.closest('[data-sc]'); if (!a) return;
  const k = a.dataset.sc, c = scanCard;
  if (k === 'isbn') return $('isbnBtn').click();
  if (k === 'close'){ scanCard = null; drawScanCard(); pill('바코드를 찾는 중… 15~20cm 떨어져서 비춰주세요'); return; }
  if (!c) return;
  if (k === 'info') return openResult(c.book, true);
  if (k === 'undo'){ if (c.wasWish){ c.book.own = false; c.book.status = 'want'; saveLib(); } else { lib = lib.filter(x => x.isbn !== c.book.isbn); saveLib(); } if (c.added){ scanSess = Math.max(0, scanSess - 1); scanBatch = scanBatch.filter(x => x !== c.book.isbn); } c.added = c.wish = false; c.pending = true; toast('되돌렸어요 · 다시 골라 주세요'); }
  if (k === 'again') c.pending = true;
  if (k === 'add') return scanDecide('lib');
  if (k === 'wish') return scanDecide('wish');
  drawScanCard();
});
$('scanCard').addEventListener('click', e => { if (e.target.closest('.sc-done')) libFilter = 'all'; });
function scanSwipe(el){   // 카드 밀기: 왼쪽 = 서재, 오른쪽 = 갖고 싶은 책
  if (!el) return; let x0 = null, dx = 0;
  const set = v => { el.style.transform = v ? `translateX(${v}px) rotate(${v / 30}deg)` : ''; el.classList.toggle('to-r', v > 30); el.classList.toggle('to-l', v < -30); };
  el.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; x0 = e.clientX; dx = 0; el.setPointerCapture(e.pointerId); el.style.transition = 'none'; });
  el.addEventListener('pointermove', e => { if (x0 == null) return; dx = e.clientX - x0; set(dx); });
  const end = () => { if (x0 == null) return; x0 = null; el.style.transition = '';
    if (Math.abs(dx) > 80){ const dir = dx < 0 ? 'lib' : 'wish'; el.style.transform = `translateX(${dx > 0 ? 120 : -120}%) rotate(${dx > 0 ? 8 : -8}deg)`; el.style.opacity = '0'; setTimeout(() => scanDecide(dir), 180); }
    else set(0); };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}
/* 업데이트 안내 (한 번만): 스캔한 책을 밀어서 정리해요 */
function swipeTip(){
  if (store.get('tipSwipe', false) || $('swTip')) return;
  const box = document.createElement('div'); box.id = 'swTip'; box.className = 'swtip'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-labelledby', 'swTipT');
  box.innerHTML = `<div class="swtip-card"><span class="swtip-new">업데이트</span><b id="swTipT">이제 찍은 책을 밀어서 정리해요</b>
    <div class="swtip-demo" aria-hidden="true"><span class="l">✓ 서재에 꽂기</span><i class="swtip-book"><em></em><span></span></i><span class="r">갖고 싶은 책 ♡</span></div>
    <p>바코드를 찍어도 바로 꽂지 않아요.<br><b>왼쪽</b>으로 밀면 <b>내 서재</b>에, <b>오른쪽</b>으로 밀면 <b>갖고 싶은 책</b>에 담겨요.<br>안 읽은 책 · 서점에서 본 책도 편하게 찍어 보세요.</p>
    <button type="button" class="sbtn" id="swTipGo" style="width:100%">알겠어요</button></div>`;
  document.body.appendChild(box);
  box.querySelector('#swTipGo').addEventListener('click', () => { store.set('tipSwipe', true); box.remove(); });
}
addEventListener('hashchange', () => { if (view === 'scan') setTimeout(swipeTip, 400); });
setTimeout(() => { if (view === 'scan') swipeTip(); }, 800);

/* ---------- 03 결과 ---------- */
function openResult(book, owned){ current = book; isOwned = owned; if (view === 'result') renderResult(); else if (location.hash === '#result') route(); else location.hash = 'result'; }
/* 이 책의 독후감: 다른 사람들이 쓴 글, 좋아요 많은 순 (11_book_reviews.sql) */
const bookRevs = {};   // isbn → { at, list: [posts] }
async function loadBookRevs(isbn){
  if (!sbUser || !isbn || bookRevs[isbn]?.loading) return;
  (bookRevs[isbn] ||= {}).loading = true;
  const { data, error } = await sb.rpc('book_reviews', { p_isbn: isbn, p_limit: 20 });
  bookRevs[isbn] = { at: Date.now(), off: !!error, list: (data || []).filter(r => r.data).map(r => ({ ...r.data, id: r.id, key: `c:${r.author}:${r.id}`, owner: r.author, writer: r.nick || '알 수 없음', code: r.author,
    cloud: true, friend: false, likesN: r.likes, cmtsN: r.comments, liked: r.liked, at: r.data.at || Date.parse(r.at) })) };
  if (view === 'result' && current?.isbn === isbn) $('bookRevs').innerHTML = bookRevsHTML(current);
}
/* 책 소개: 첫 문장은 크게, 나머지는 두 문장씩 나눠요. 검색 결과라 끝이 잘린 소개는 마지막 온전한 문장까지만 보여요 */
function descParts(raw){
  const t = unent(raw || '').replace(/[ \t]+/g, ' ').trim(), END = /[.!?…]['"’”』》)\]]*$/;
  const split = x => x.replace(/([가-힣'"’”』》)\]][.!?…]+['"’”』》)\]]*) +/g, '$1\u0001').split('\u0001').filter(Boolean);
  const lines = t.split(/\n+/).map(x => x.trim()).filter(Boolean).map(split);
  if (!lines.length) return { lead: '', rest: '', cut: false };
  const last = lines[lines.length - 1], cut = t.length >= 150 && !END.test(t);
  if (cut){ if (last.length > 1) last.pop(); else last[0] += '…'; }
  const lead = lines[0][0].length <= 90 && lines.flat().length > 1 ? lines[0].shift() : '';
  const paras = lines.length > 1 ? lines.map(l => l.join(' ')) : lines[0].reduce((a, x, i) => { if (i % 2) a[a.length - 1] += ' ' + x; else a.push(x); return a; }, []);
  return { lead, rest: paras.filter(Boolean).join('\n\n'), cut };
}
function descHTML(b){
  const { lead, rest, cut } = descParts(b.desc);
  return `${lead ? `<p class="desc-lead">${esc(lead)}</p>` : ''}${rest ? `<p class="desc-rest">${esc(rest)}</p>` : ''}${cut && b.link ? `<a class="desc-src" href="${esc(b.link)}" target="_blank" rel="noopener">소개 이어서 읽기</a>` : ''}`;
}
/* 사서 추천 글 (국립중앙도서관): "…에게 추천한다" 문장을 크게 뽑고, 전체 글은 펼쳐 읽어요. 추천 글이 없는 책은 아무것도 안 보여요 */
const SASEO_SRC = '국립중앙도서관 사서 추천';
const recIsDesc = b => (b.srcs || []).includes(SASEO_SRC) && !!b.desc;   // 사서 추천에서 꽂은 책은 소개 자리에 추천 글이 들어 있어요
function recHTML(b){
  const raw = recIsDesc(b) ? b.desc : b.isbn && Object.values(saseo.lists || {}).flat().find(x => x.isbn === b.isbn)?.desc;
  const t = unent(raw || '').replace(/\s+/g, ' ').trim(); if (!t) return '';
  const all = t.replace(/([가-힣'"’”』》)\]][.!?…]+['"’”』》)\]]*) +/g, '$1\u0001').split('\u0001').filter(Boolean);
  if (all.length > 1 && !/([.!?…]['"’”』》)\]]*|다)$/.test(all[all.length - 1])) all.pop();   // 끝이 잘린 문장은 빼요
  const pick = [...all].reverse().find(x => x.length <= 120 && /추천|권한다|권하고|권합니다/.test(x)) || all[0];
  const paras = all.reduce((a, x, i) => { if (i % 2) a[a.length - 1] += ' ' + x; else a.push(x); return a; }, []);
  return `<section class="desc-box rec-box"><h2>사서 추천 글</h2><p class="desc-lead">${esc(pick)}</p><p class="rec-by">국립중앙도서관 사서</p>${all.length > 1 ? `<details><summary>추천 글 모두 읽기</summary><p class="desc-rest">${esc(paras.join('\n\n'))}</p></details>` : ''}</section>`;
}
function bookRevsHTML(b){
  if (!b?.isbn) return '';
  if (!sbUser) return `<h2>이 책의 독후감</h2><p class="brv-empty">로그인하면 이 책을 읽은 사람들의 독후감을 볼 수 있어요.</p>`;
  const c = bookRevs[b.isbn];
  if (!c || (!c.loading && Date.now() - c.at > 60e3)) setTimeout(() => loadBookRevs(b.isbn), 0);
  if (c?.off) return '';
  const list = c?.list;
  if (!list) return `<h2>이 책의 독후감</h2><p class="brv-empty">불러오는 중…</p>`;
  if (!list.length) return `<h2>이 책의 독후감</h2><p class="brv-empty">아직 이 책의 독후감이 없어요.${findBook(b.isbn) ? ' 첫 독후감의 주인공이 되어보세요.' : ''}</p>`;
  return `<h2>이 책의 독후감 <small>${list.length}개 · 좋아요 많은 순</small></h2>` + list.map(p => {
    const [bg, ink] = avc(p);
    return `<button class="brv-item" data-brv="${esc(p.key)}"><span class="av3" style="background:${bg};color:${ink}">${esc(p.writer.slice(0, 1))}</span>
      <span class="tx"><b>${esc(p.title || '제목 없음')}</b><span>${esc(plain(p.body).slice(0, 90))}</span>
      <small>${esc(p.writer)}${badgeHTML(postOwner(p))}${p.rating ? ` · ${'★'.repeat(p.rating)}` : ''} · ♥ ${p.likesN || 0} · 댓글 ${p.cmtsN || 0}</small></span></button>`;
  }).join('') + (needBadges(list.map(postOwner), () => { if (view === 'result' && current?.isbn === b.isbn) $('bookRevs').innerHTML = bookRevsHTML(current); }), '');
}
/* 학교 도서관(독서로): 공개 API가 없어서 '우리 학교 도서검색' 결과 화면으로 바로 연결해요 */
const R365 = 'https://read365.edunet.net';
const getSchool = () => store.get('r365School', null);
function schoolUrl(b, sc = getSchool()){
  const kw = String(b.title || '').split(/\s*[:(\[]/)[0].trim() || b.isbn;
  const q = new URLSearchParams({ searchKeyword: kw, isbn: '', author: '', publisher: '', startPubYear: '', endPubYear: '', pubFormCode: '', provCode: sc.provCode, neisCode: sc.neisCode, schoolName: sc.schoolName });
  return `${R365}/SchoolSearchResult?${q.toString().replace(/\+/g, '%20')}`;
}
function schoolLink(b){
  const sc = getSchool();
  return sc ? `<a href="${esc(schoolUrl(b, sc))}" target="_blank" rel="noopener">${esc(sc.schoolName)} 도서관</a><button type="button" class="lk2" data-school="edit" aria-label="학교 바꾸기">학교 변경</button>`
    : `<button type="button" class="lk2 strong" data-school="set">학교 도서관</button>`;
}
function parseSchool(txt){
  try {
    const u = new URL(String(txt).trim()); if (!/read365\.edunet\.net$/.test(u.hostname)) return null;
    const g = k => u.searchParams.get(k) || '';
    return g('neisCode') && g('provCode') ? { neisCode: g('neisCode'), provCode: g('provCode'), schoolName: g('schoolName') || '우리 학교' } : null;
  } catch { return null; }
}
function schoolSheet(b){
  const sc = getSchool(), kw = String(b?.title || '').split(/\s*[:(\[]/)[0].trim();
  sheet(`<h3>학교 도서관에서 찾기</h3>
    <p class="gsub" style="margin:0 0 8px">학교 도서관은 교육청 '독서로'에서 찾아요. 우리 학교를 한 번만 정해두면 다음부터 책 제목으로 바로 검색돼요.</p>
    <ol class="steps"><li><button type="button" class="lk2 strong" id="scOpen">독서로 열기</button> → 지역·학교를 고르고 아무 책이나 검색해요</li>
      <li>검색 결과 화면의 <b>주소(링크)를 복사</b>해서 아래에 붙여넣어요</li></ol>
    <form id="scForm"><input class="inp" id="scIn" placeholder="https://read365.edunet.net/SchoolSearchResult?..." aria-label="독서로 검색 결과 주소" autocomplete="off" style="width:100%"><p id="scErr" class="gsub" style="margin:8px 0 0;color:#C0392B;min-height:18px"></p>
    <div class="acts">${sc ? '<button type="button" class="sbtn ghostb" id="scDel">학교 지우기</button>' : '<button type="button" class="sbtn ghostb" data-x>닫기</button>'}<button class="sbtn">우리 학교로 저장</button></div></form>
    ${sc ? `<p class="gsub" style="margin:8px 0 0">지금 학교: <b>${esc(sc.schoolName)}</b></p>` : ''}`, s => {
    s.querySelector('#scOpen').addEventListener('click', async () => {
      if (kw) { try { await navigator.clipboard.writeText(kw); toast(`「${kw}」 제목을 복사했어요 · 독서로 검색창에 붙여넣으세요`); } catch {} }
      window.open(R365 + '/SchoolSearch', '_blank', 'noopener');
    });
    s.querySelector('#scDel')?.addEventListener('click', () => { store.set('r365School', null); closeSheet(); toast('학교를 지웠어요'); if (view === 'result') renderResult(); });
    s.querySelector('#scForm').addEventListener('submit', e => {
      e.preventDefault(); const v = parseSchool(s.querySelector('#scIn').value);
      if (!v) return s.querySelector('#scErr').textContent = '독서로 "우리학교 도서검색" 결과 화면의 주소를 붙여넣어 주세요';
      store.set('r365School', v); closeSheet(); toast(`${v.schoolName}로 저장했어요`);
      if (view === 'result') renderResult();
      if (b) window.open(schoolUrl(b, v), '_blank', 'noopener');
    });
  });
}
function resBanners(b){
  const q = encodeURIComponent(b.isbn);
  return `<button class="libbanner" id="toLib"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>
      <span>${libCache[b.isbn] != null ? (libCache[b.isbn] ? `근처 도서관 <b>${libCache[b.isbn]}곳</b>에서 빌릴 수 있어요` : '근처 도서관에서 빌릴 수 있는지 다시 보기') : '근처 도서관에서 빌릴 수 있는지 보기'}</span>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>
    <button class="libbanner buyb" id="toBuy"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0"/></svg>
      <span class="bt"><b>이 책 사기</b><small id="buyTxt">서점 새 책 · 꽂다 공식 중고</small></span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>`;
}
/* 책 정보 화면 표지도: 앞 · 책등 · 뒤가 다 있으면 손으로 돌리고, 톡 누르면 크게 (카드와 같아요) */
async function resSpin(b){
  if (!b?.isbn) return;
  if (!ART[b.isbn]) await loadArt([b.isbn]);
  const a = ART[b.isbn]; if (!(a?.i && a.ar && a.b) || current !== b || view !== 'result') return;
  const cv = $('res')?.querySelector('.cover'); if (!cv || cv.dataset.spin) return;
  const im = new Image(); im.referrerPolicy = 'no-referrer'; im.src = artFront(a, 'L');
  try { await im.decode(); } catch { return; }
  if (!cv.isConnected) return;
  const rf = im.naturalWidth / im.naturalHeight || .67, H = cv.clientHeight || 280;
  cv.dataset.spin = 1; cv.classList.add('spin3d'); cv.replaceChildren();
  const stage = document.createElement('div'); stage.className = 'b3 b3-card'; cv.append(stage);
  make3D(stage, [artBack(a, 'L'), artSide(a, 'L'), artFront(a, 'L')], rf, a.ar, rf, H, { auto: false, tilt: false, ry0: 18, onTap: () => jacketView(b) });
  cv.insertAdjacentHTML('beforeend', '<span class="qs-open">밀어서 돌려 보기 · 누르면 크게</span>');
}
function renderResult(){ renderResult0(); setTimeout(() => resSpin(current).catch(() => {}), 0); }
function renderResult0(){
  const b = current; if (!b) return;
  const year = b.date ? String(b.date).slice(0, 4) + '년' : '–';
  const fact = (k, v) => `<div><span>${k}</span>${v ? `<b>${esc(v)}</b>` : '<b class="na">정보 없음</b>'}</div>`;
  const by = (b.translators || []).length ? b.translators.join(', ') + ' 옮김' : '';
  const desc = unent(b.desc || '').trim(), descLong = desc.length > 140;   // 긴 소개는 5줄까지 보여 주고 '더보기'로 펼쳐요
  const q = encodeURIComponent(b.isbn);
  $('res').innerHTML = `
    ${b.gone ? `<div class="tag wishg">떠나보낸 책 · ${esc(GONE_WHY[b.gone.why] || '')} · ${mdShort(b.gone.at)}</div>`
      : isOwned && reads(b) && !owns(b) ? `<button type="button" class="tag here" id="boughtTag" aria-label="샀어요, 내 책으로 옮기기"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2zM22 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z"/></svg>빌려 읽는 책이에요<span class="chg">샀어요</span></button>`
      : isOwned && !owns(b) ? `<div class="tag wishg"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.4C1.4 7.6 3.6 4 7.2 4c2 0 3.6 1.1 4.8 2.8C13.2 5.1 14.8 4 16.8 4c3.6 0 5.8 3.6 4.5 7.1-1.8 4.8-9.3 9.4-9.3 9.4z"/></svg>갖고 싶은 책 목록에 있어요</div>`
      : isOwned ? `<button type="button" class="tag here" id="hereTag" aria-label="꽂은 곳 바꾸기"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h4v16H4zM10 4h4v16h-4zM16 5l3.5-1 3 15.5-3.5 1z"/></svg>${b.shelf ? `${esc(b.shelf)}에 꽂혀 있어요` : '내 서재에 있어요 · 꽂은 곳 정하기'}<span class="chg">바꾸기</span></button>`
      : `<div class="tag new"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>책을 찾았어요</div>`}
    ${cover(b)}
    <h1 class="serif">${esc(b.title || '제목 정보 없음')}</h1>
    ${(b.authors || []).length ? `<div class="by-au">${auBtns(b)}</div>` : ''}
    <p class="by">${esc(by)}${by ? ' · ' : ''}ISBN ${esc(b.isbn)}</p>
    ${b.genre || isOwned ? `<button class="gtag" id="genreBtn" type="button"${isOwned ? '' : ' disabled'}>${esc(b.genre || '장르 정하기')}${isOwned ? ' ▾' : ''}</button>` : ''}
    <div class="facts">${fact('출판사', b.publisher)}${fact('출간', b.date ? year : '')}${fact('쪽수', +b.pages > 0 ? b.pages + '쪽' : '')}${fact('정가', b.price)}</div>
    ${b.gone ? '' : `<div class="field"><span>${isOwned ? '읽기 상태' : '먼저 읽기 상태를 골라 주세요'}</span><div class="seg" role="radiogroup" aria-label="읽기 상태">
      ${STATUS.map(([id, label]) => `<button role="radio" aria-checked="${b.status === id}" data-st="${id}">${label}</button>`).join('')}</div></div>`}
    ${isOwned && !b.gone && b.status === 'done' ? `<button type="button" class="gtag" id="doneWhen" aria-label="다 읽은 때 바꾸기">다 읽은 때 · ${esc(doneWhenLabel(b))} ▾</button>` : ''}
    ${isOwned && reads(b) ? '' : `<div class="res-buy">${resBanners(b)}</div>`}
    ${isOwned && reads(b) && b.status === 'reading' ? (() => {   // 진행은 보여 주기만, 기록은 아래 큰 버튼 한 곳에서
      const cur = +b.pages ? curPage(b) : +b.page || 0, pct = +b.pages ? Math.round(cur / b.pages * 100) : 0;
      return `<button type="button" class="rd-prog" id="rdProg"><span class="rd-row"><b>${+b.pages ? `${cur} / ${b.pages}쪽` : cur ? `${cur}쪽까지 읽었어요` : '아직 기록이 없어요'}</b><small>${+b.pages ? (b.pages - cur > 0 ? `${pct}% · ${b.pages - cur}쪽 남았어요` : '끝까지 읽었어요') : '전체 쪽수를 넣으면 진행 막대가 보여요'}</small></span>${+b.pages ? `<span class="rd-bar"><i style="width:${pct}%"></i></span>` : ''}</button>`; })() : ''}
    ${isOwned && owns(b) ? `<div class="bk-acts"><button type="button" data-bk="lend">빌려주기</button><button type="button" data-bk="sell">중고로 팔기</button><button type="button" data-bk="brag">자랑하기</button></div>` : ''}
    ${reviews.some(r => isMyRevFor(r, b) && r.status === 'draft') && !reviews.some(r => isMyRevFor(r, b) && r.status === 'pub') ? revPrompt(b) : ''}
    <button class="line-btn" id="shelfBtn"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#556270" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h4v16H4zM10 4h4v16h-4zM16 5l3.5-1 3 15.5-3.5 1z"/></svg>
      <span class="k">꽂을 위치</span><span class="v">${esc(b.shelf || '정하기')}</span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#556270" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>
    ${isOwned && reads(b) ? `<div class="res-buy">${resBanners(b)}</div>` : ''}
    ${recHTML(b)}
    ${desc && !recIsDesc(b) ? `<div class="desc-box"><h2>책 소개</h2><div class="desc${descLong ? ' clamp' : ''}" id="resDesc">${descHTML(b)}</div>${descLong ? '<button type="button" class="desc-more" id="descMore" aria-expanded="false" aria-controls="resDesc">더보기</button>' : ''}</div>` : ''}
    <section class="brv" id="bookRevs" aria-label="이 책의 독후감">${bookRevsHTML(b)}</section>
    <div class="ext">${b.link ? `<a href="${esc(b.link)}" target="_blank" rel="noopener">${b.srcs?.[0] === '카카오' ? '다음 책' : '자세히 보기'}</a>` : ''}
      <a href="https://www.aladin.co.kr/search/wsearchresult.aspx?SearchWord=${q}" target="_blank" rel="noopener">알라딘</a>
      <a href="https://search.kyobobook.co.kr/search?keyword=${q}" target="_blank" rel="noopener">교보문고</a>
      <a href="https://www.nl.go.kr/NL/contents/search.do?kwd=${q}" target="_blank" rel="noopener">국립중앙도서관</a>
      ${schoolLink(b)}</div>
    ${(b.srcs || []).length ? `<p class="src">정보 출처: ${esc(b.srcs.join(', '))}</p>` : ''}`;
  officialFor(b.isbn).then(list => { if (current !== b || !list.length || !$('buyTxt')) return; $('buyTxt').innerHTML = `꽂다 공식 중고 <b>${wonN(Math.min(...list.map(l => l.price)))}부터</b> · 새 책`; });
  $('shelfBtn').classList.toggle('hide', !owns(b) || isOwned);   // 서재에 있는 책은 맨 위 '꽂혀 있어요'에서 바꿔요
  const myPub = reviews.find(r => isMyRevFor(r, b) && r.status === 'pub');
  $('primary').textContent = b.gone ? '다시 서재에 꽂기' : isOwned ? (reads(b) ? { want: '읽기 시작하기', reading: '오늘 읽은 쪽 기록하기', done: myPub ? '내 독후감 보기' : '한 줄 독후감 남기기' }[b.status] || '읽기 시작하기' : '샀어요 · 서재에 꽂기') : b.own === false ? '♡ 갖고 싶은 책에 담기' : '내 서재에 꽂기';
  $('resAlt').classList.toggle('hide', isOwned);
  const gap = !b.pages || !b.price || !b.publisher || !b.date;
  if (gap && !b.pgTried && (getSeoji() || (sb && (srvLook.nl || srvLook.kakao)))){   // 비어 있는 쪽수·정가·출판사·출간일을 채워요
    b.pgTried = true;
    Promise.allSettled([fromKakao(b.isbn), fromSeoji(b.isbn)])   // 정가는 카카오(현재 가격) 먼저, 쪽수는 국립중앙도서관
   .then(rs => {
      const hits = rs.filter(r => r.status === 'fulfilled' && r.value).map(r => r.value); if (!hits.length || current !== b) return;
      let ch = false;
      for (const h of hits) for (const k of ['pages', 'price', 'publisher', 'date']) if (!b[k] && h[k]){ b[k] = h[k]; ch = true; }
      const sj = hits.find(h => h.src === '국립중앙도서관'); if (sj?.pages && b.pages !== sj.pages){ b.pages = sj.pages; ch = true; }
      if (ch){ if (isOwned) touch(); renderResult(); }
    }).catch(() => {});
  }
  $('delBtn').style.visibility = isOwned ? 'visible' : 'hidden';
  $('backBtn').href = '#' + (resFrom || 'home');
}
function touch(){ current.touched = Date.now(); if (isOwned) saveLib(); }
$('res').addEventListener('click', e => {
  const aut = e.target.closest('[data-author]'); if (aut) return openAuthor(aut.dataset.author);
  const st = e.target.closest('[data-st]');
  if (st){ current.status = st.dataset.st; if (current.status === 'done') current.progress = 100;
    if (isOwned && !owns(current) && !current.borrowed && !current.gone && current.status !== 'want'){ current.borrowed = true; toast('갖고 있지 않은 책이라 빌려 읽는 책으로 기록해요'); }
    touch(); renderResult(); if (current.status === 'done') $('res').querySelector('.rvp')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return; }
  const ow = e.target.closest('[data-own]');
  if (ow){ const v = ow.dataset.own === '1'; if (owns(current) === v) return; current.own = v; if (v) delete current.gone; touch(); renderResult(); if (isOwned) toast(v ? '내 서재로 옮겼어요' : '갖고 싶은 책으로 옮겼어요'); return; }
  if (e.target.closest('#shelfBtn') || e.target.closest('#hereTag')) pickShelf();
  if (e.target.closest('#rdProg')) return recordSheet(current);
  if (e.target.closest('#genreBtn') && isOwned) sheet(`<h3>장르</h3><div class="chips" style="flex-wrap:wrap">${GENRES.map(g => `<button type="button" data-pg="${g}" aria-pressed="${current.genre === g}">${g}</button>`).join('')}</div>`,
    s => s.addEventListener('click', ev => { const c = ev.target.closest('[data-pg]'); if (!c) return; current.genre = c.dataset.pg; current.genreSet = true; touch(); closeSheet(); renderResult(); toast(`장르를 「${current.genre}」(으)로 바꿨어요`); }));
  if (e.target.closest('#toLib')){ libBook = current; libFrom = 'result'; location.hash = 'libfind'; }
  const bk = e.target.closest('[data-bk]');
  if (bk){ const k = bk.dataset.bk; if (k === 'lend') lendSheet(current); else if (k === 'sell') sellSheet(current); else wrapSheet(current.status === 'done' ? 'month' : 'year'); }
});
$('res').addEventListener('input', e => {
  if (e.target.id !== 'prog') return;
  if (current.pages){ setPage(+e.target.value); $('progV').textContent = `${current.page} / ${current.pages}쪽`; const left = current.pages - current.page; $('progV').closest('.field').firstElementChild.textContent = `얼마나 읽었나요 · ${left > 0 ? left + '쪽 남았어요' : '끝까지 읽었어요'}`; }
  else { current.progress = +e.target.value; $('progV').textContent = current.progress + '%'; }
  touch();
});
/* 다 읽은 책: 독후감 쓰기 · 이어 쓰기 · 보기 */
const titleKey = t => String(t || '').replace(/\(.*?\)|\[.*?\]|:.*$/g, '').replace(/\s+/g, '').toLowerCase();
const isMyRevFor = (r, b) => (b.isbn && r.isbn === b.isbn) || (!!titleKey(b.title) && titleKey(r.book?.title) === titleKey(b.title));   // 다른 판(특별판 등)도 제목으로 찾아요
function revPrompt(b){
  const pub = reviews.find(r => isMyRevFor(r, b) && r.status === 'pub'), dr = reviews.find(r => isMyRevFor(r, b) && r.status === 'draft');
  const [t, sub, lbl, act] = pub ? ['독후감을 남긴 책이에요', esc(pub.title || '제목 없음'), '내 독후감 보기', 'view']
    : dr ? ['쓰던 독후감이 있어요', '임시저장한 글을 이어서 써요', '이어 쓰기', 'write']
    : ['다 읽었어요!', '느낀 점이 사라지기 전에 남겨볼까요?', '독후감 쓰기', 'write'];
  return `<div class="rvp"><div><b>${t}</b><small>${sub}</small></div><button class="sbtn" data-rvp="${act}">${lbl}</button></div>`;
}
function curPage(b){ return b.page != null ? Math.min(b.page, b.pages) : Math.round((+b.progress || 0) * b.pages / 100); }
function pageText(b){   // 진행 상황은 쪽수로 보여줘요 (쪽수를 모르는 예전 기록만 %)
  if (+b.pages > 0) return `${curPage(b)} / ${b.pages}쪽`;
  if (+b.page > 0) return `${b.page}쪽까지`;
  return +b.progress ? `${b.progress}%` : '';
}
function setPage(n){ current.page = Math.max(0, Math.min(current.pages, n)); current.progress = Math.round(current.page / current.pages * 100); }
$('res').addEventListener('click', e => {
  if (e.target.closest('#progV.pgbtn')) sheet(`<h3>몇 쪽까지 읽었나요?</h3><form class="inrow" id="pgForm"><input class="inp" id="pgIn" inputmode="numeric" value="${curPage(current)}" aria-label="읽은 쪽수"><button class="sbtn">확인</button></form><p style="margin:8px 0 0;color:var(--mute);font-size:13px">전체 ${current.pages}쪽 · <button type="button" id="pgEdit" style="border:0;background:none;color:var(--acc);font-weight:700;padding:0">전체 쪽수 고치기</button></p>`,
    s => { const i = s.querySelector('#pgIn'); i.select();
      s.querySelector('#pgForm').addEventListener('submit', ev => { ev.preventDefault(); const n = parseInt(i.value, 10); if (isNaN(n)) return; setPage(n); if (current.page >= current.pages){ current.status = 'done'; toast('다 읽었어요! 🎉'); } touch(); closeSheet(); renderResult(); });
      s.querySelector('#pgEdit').addEventListener('click', askPages); });
  if (e.target.closest('#setPages')) askPages();
  if (e.target.closest('[data-school]')) return schoolSheet(current);
  const br = e.target.closest('[data-brv]');
  if (br){ rpKey = br.dataset.brv; rpFrom = 'result'; location.hash = 'rpost'; return; }
  const rv = e.target.closest('[data-rvp]');
  if (rv){
    const b = current, pub = reviews.find(r => isMyRevFor(r, b) && r.status === 'pub');
    if (rv.dataset.rvp === 'view' && pub){ rpKey = 'm:' + pub.id; rpFrom = 'result'; location.hash = 'rpost'; return; }
    const d = reviews.find(r => isMyRevFor(r, b) && r.status === 'draft');
    if (d) draft = structuredClone(d); else { draft = newDraft(); draft.isbn = b.isbn; draft.book = pickBook(b); }
    draftDirty = false; location.hash = 'rwrite';
  }
  if (e.target.closest('#pgNoTotal')) sheet(`<h3>몇 쪽까지 읽었나요?</h3><form id="pnForm"><div class="inrow"><input class="inp" id="pnIn" inputmode="numeric" value="${+current.page || ''}" placeholder="읽은 쪽" aria-label="읽은 쪽수"><input class="inp" id="pnTot" inputmode="numeric" placeholder="전체 쪽수 (선택)" aria-label="전체 쪽수"></div><button class="sbtn" style="width:100%;margin-top:8px">기록</button></form>`,
    s => { const i = s.querySelector('#pnIn'); i.focus();
      s.querySelector('#pnForm').addEventListener('submit', ev => { ev.preventDefault();
        const n = parseInt(i.value, 10), t = parseInt(s.querySelector('#pnTot').value, 10);
        if (!(n >= 0)) return toast('쪽수를 숫자로 넣어주세요');
        if (t > 0 && t < 20000){ current.pages = t; setPage(n); if (current.page >= current.pages){ current.status = 'done'; toast('다 읽었어요! 🎉'); } }
        else { current.page = n; current.progress = 0; }
        touch(); closeSheet(); renderResult(); }); });
});
function askPages(){
  sheet(`<h3>책 전체 쪽수</h3><form class="inrow" id="tpForm"><input class="inp" id="tpIn" inputmode="numeric" value="${current.pages || ''}" placeholder="예: 216" aria-label="전체 쪽수"><button class="sbtn">저장</button></form>
    <p style="margin:8px 0 0;color:var(--mute);font-size:13px">쪽수 정보가 없는 책이에요. 책 맨 뒤 쪽 번호를 보고 적어 주세요.</p>`,
    s => { const i = s.querySelector('#tpIn'); i.focus();
      s.querySelector('#tpForm').addEventListener('submit', ev => { ev.preventDefault(); const n = parseInt(i.value, 10); if (!(n > 0 && n < 20000)) return toast('쪽수를 숫자로 넣어주세요');
        const pg = curPage({ ...current, pages: n }); current.pages = n; setPage(pg); touch(); closeSheet(); renderResult(); }); });
}
function pickShelf(bk = current, done = () => { touch(); renderResult(); }){
  const shelves = [...new Set([...lib.map(b => b.shelf), bk.shelf].filter(Boolean))];
  sheet(`<h3>꽂을 위치</h3>
    <form id="shelfForm" class="inrow"><input class="inp" id="shelfIn" value="${esc(bk.shelf || '')}" placeholder="예: 거실 책장 · 2단" aria-label="꽂을 위치"><button class="sbtn">확인</button></form>
    ${shelves.length ? `<div class="chips">${shelves.map(s => `<button type="button" data-shelf="${esc(s)}">${esc(s)}</button>`).join('')}</div>` : ''}`,
  s => {
    const set = v => { bk.shelf = v.trim(); store.set('lastShelf', bk.shelf); closeSheet(); done(); };
    s.querySelector('#shelfForm').addEventListener('submit', ev => { ev.preventDefault(); set(s.querySelector('#shelfIn').value); });
    s.querySelectorAll('[data-shelf]').forEach(btn => btn.addEventListener('click', () => set(btn.dataset.shelf)));
  });
}
$('primary').addEventListener('click', () => {
  if (current.gone){ delete current.gone; current.own = true; touch(); renderResult(); return toast('다시 서재에 꽂았어요 · 읽은 기록은 그대로예요'); }
  if (isOwned && reads(current)){   // 지금 할 일: 읽기 시작 → 쪽 기록 → 한 줄 독후감
    const b = current, pub = reviews.find(r => isMyRevFor(r, b) && r.status === 'pub');
    if (b.status === 'done'){ if (pub){ rpKey = 'm:' + pub.id; rpFrom = 'result'; location.hash = 'rpost'; } else quickReview(b); return; }
    if (b.status !== 'reading'){ b.status = 'reading'; touch(); renderResult(); toast('읽기 시작했어요 · 홈에서 진도를 챙겨 드릴게요'); }
    return recordSheet(b);
  }
  if (isOwned && !owns(current)){ delete current.borrowed; current.own = true; current.status = current.status || 'want'; touch(); renderResult(); return toast('서재에 꽂았어요'); }
  if (!isOwned){
    if (current.own !== false) current.own = true;   // 서재의 「갖고 싶은 책」 칸에서 찾은 책은 갖고 싶은 책으로 담아요
    if (!current.own){ delete current.borrowed; current.status = 'want'; }
    current.addedAt = Date.now(); current.touched = Date.now();
    lib = lib.filter(b => b.isbn !== current.isbn); lib.unshift(current); saveLib();
    toast(owns(current) ? `「${current.title}」${josa(current.title, '을', '를')} 서재에 꽂았어요` : `「${current.title}」${josa(current.title, '을', '를')} 갖고 싶은 책에 담았어요`);
  }
  libFilter = owns(current) ? 'all' : 'wish'; location.hash = 'library';
});
$('delBtn').addEventListener('click', () => removeSheet(current));
$('resAlt').addEventListener('click', () => {   // 내 책이 아니에요: 빌려 읽는 중 · 예전에 읽음 · 갖고 싶음
  if (isOwned || !current) return;
  const stL = { want: '읽고 싶은', reading: '읽는 중인', done: '다 읽은' }[current.status] || '읽고 싶은';
  sheet(`<h3>『${esc(current.title)}』${josa(current.title, '은', '는')} 어떤 책인가요?</h3>
    <p style="margin:0 0 8px;color:var(--mute);font-size:14px">${stL} 책으로 기록해요. 읽기 상태는 위에서 바꿀 수 있어요.</p>
    <div class="fr-pick" style="max-height:none">
      <button type="button" data-nb="read"><span class="tx"><b>빌렸거나 전자책이에요</b><br><small style="color:var(--mute)">도서관 · 친구 · 전자책 · 읽은 쪽과 독후감을 남겨요</small></span></button>
      <button type="button" data-nb="wish"><span class="tx"><b>♡ 갖고 싶어요</b><br><small style="color:var(--mute)">나중에 사거나 빌릴 책으로 담아요</small></span></button></div>
    <button class="fl-link" data-x style="width:100%">취소</button>`, s => s.querySelector('.fr-pick').addEventListener('click', e => {
    const x = e.target.closest('[data-nb]'); if (!x) return;
    const k = x.dataset.nb, b = current, t = `『${b.title}』`;
    b.own = false; b.addedAt = Date.now(); b.touched = Date.now();
    if (k === 'wish'){ delete b.borrowed; b.status = 'want'; } else { b.borrowed = true; b.status ||= 'want'; if (b.status === 'done') b.progress = 100; }
    lib = lib.filter(y => y.isbn !== b.isbn); lib.unshift(b); saveLib(); isOwned = true; closeSheet(); renderResult();
    toast(k === 'wish' ? `${t}${josa(b.title, '을', '를')} 갖고 싶은 책에 담았어요` : `${t}${josa(b.title, '을', '를')} 빌려 읽는 책으로 기록했어요`);
  }));
});
$('res').addEventListener('click', e => {   // 빌려 읽던 책을 샀어요 → 내 책으로
  if (!e.target.closest('#boughtTag') || !current) return;
  delete current.borrowed; current.own = true; touch(); renderResult(); toast('내 책으로 옮겼어요 · 꽂은 곳을 정해 보세요');
});

/* ---------- 04 서재 ---------- */
let libSort = 'recent', libMode = store.get('libMode', 'grid');
const FILTERS = [['all', '전체'], ['reading', '읽는 중'], ['done', '다 읽음'], ['want', '읽고 싶음'], ['wish', '갖고 싶은 책'], ['gone', '떠나보낸 책']];
const libIn = (b, f) => f === 'gone' ? !!b.gone : f === 'wish' ? !reads(b) && !b.gone : reads(b) && (f === 'all' || b.status === f);
function renderLib(){
  drawLibLoans();
  if (sbUser && Date.now() - (loansAt || 0) > 30e3){ loansAt = Date.now(); loadLoans().then(() => { if (view === 'library'){ drawLibLoans(); renderLib(); } }).catch(() => {}); }
  if (libFilter === 'gone' && !lib.some(b => b.gone)) libFilter = 'all';
  const q = $('q').value.trim().toLowerCase();
  const match = lib.filter(b => !q || (b.title || '').toLowerCase().includes(q) || authorsOf(b).toLowerCase().includes(q));
  let shown = match.filter(b => libIn(b, libFilter) && (!libGenre || (b.genre || '기타') === libGenre));
  shown = libSort === 'title' ? shown.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'ko')) : shown.sort((a, b) => b.addedAt - a.addedAt);
  $('filters').innerHTML = FILTERS.filter(([id]) => id !== 'gone' || lib.some(b => b.gone)).map(([id, label]) => `<button role="tab" data-f="${id}" aria-selected="${libFilter === id}"${id === 'wish' ? ' class="wishc"' : ''}>${id === 'wish' ? '♡ ' : ''}${label} <span>${match.filter(b => libIn(b, id)).length}</span></button>`).join('');
  { const own = match.filter(b => libIn(b, libFilter)), cnt = {}; own.forEach(b => { if (b.genre) cnt[b.genre] = (cnt[b.genre] || 0) + 1; }); const un = own.filter(b => !b.genre).length;
    const gs2 = Object.entries(cnt).sort((a, b) => b[1] - a[1]); if (libGenre && !cnt[libGenre] && !(libGenre === '기타' && un)) libGenre = '';
    $('genreChips').innerHTML = gs2.length ? [`<button data-g="" aria-pressed="${!libGenre}">모든 장르</button>`, ...gs2.map(([g, n]) => `<button data-g="${esc(g)}" aria-pressed="${libGenre === g}">${esc(g)} <span>${n}</span></button>`), un ? `<button data-g="기타" aria-pressed="${libGenre === '기타'}">분류 전 <span>${un}</span></button>` : ''].join('') : ''; }
  $('shownCount').textContent = shown.length + '권';
  requestAnimationFrame(() => { chipHint($('filters')); chipHint($('genreChips')); });
  genreFill();
  $('sortLabel').textContent = libSort === 'title' ? '제목순' : '최근 추가순';
  $('gridBtn').setAttribute('aria-pressed', libMode === 'grid'); $('listBtn').setAttribute('aria-pressed', libMode === 'list'); $('shelfBtn').setAttribute('aria-pressed', libMode === 'shelf');
  if (!lib.length){ $('books').innerHTML = `<div class="lib-empty"><h2>아직 꽂은 책이 없어요</h2><p>책 뒷면 바코드를 비추면 표지, 지은이, 쪽수가 저절로 채워져요.</p>
    <ol><li>책장 앞에서 바코드를 비춰요</li><li>꽂은 곳과 읽기 상태를 한 번에 골라요</li><li>친구를 부르면 서로의 책을 빌릴 수 있어요</li></ol>
    <a class="sbtn fl-go" href="#scan">바코드로 첫 책 꽂기</a><button class="fl-link" type="button" id="libFindT" style="width:100%">제목이나 ISBN으로 찾을게요</button></div>`; return; }
  if (!shown.length){ $('books').innerHTML = `<div class="lib-grid"><div class="empty">${libFilter === 'wish' ? '갖고 싶은 책이 없어요<br><small>「새 책 찾기」로 찾거나, 책 화면에서 「내 책이 아니에요 → 갖고 싶어요」를 고르면 여기에 모여요</small>' : libFilter === 'gone' ? '떠나보낸 책이 없어요' : q ? `'${esc(q)}'에 맞는 책이 서재에 없어요` : '이 조건에 맞는 책이 없어요'}<br>${q ? `<button type="button" class="sbtn" id="libFindQ" style="margin-top:10px">'${esc(q)}' 새 책 찾아 꽂기</button>` : '<a href="#scan">바코드로 꽂기</a>'}</div></div>`; return; }
  $('v-library').classList.toggle('shelfmode', libMode === 'shelf');
  if (libMode === 'shelf'){
    const mineSh = shown.filter(owns), nPh = mineSh.filter(b => b.spine?.id || ART[b.isbn]?.ar).length;
    $('books').innerHTML = ''   // 책등 진행 카드는 없앴어요 (책등 찍기는 책등이 없는 책의 카드에서)
      + (() => { const on = store.get('shelfCls', false); return `<div class="shelf-bar"><span>${shown.length}권</span><button type="button" class="shelf-cls" data-scls aria-pressed="${on}">${on ? '분류 끄기' : '도서관 분류로 보기'}</button></div>` + shelfHTML(shown, { width: $('books').clientWidth, by: 'kdc', groups: on }); })();
    fillSpines($('books')); return;
  }
  $('books').innerHTML = libMode === 'grid'
    ? `<div class="lib-grid">${shown.map(b => `<button class="bk" data-isbn="${esc(b.isbn)}"><span class="cvw">${cover(b, ownBadge(b))}${loanTag(b)}</span><span class="t">${esc(b.title)}</span><span class="s">${esc((owns(b) && b.shelf) || authorsOf(b))}</span></button>`).join('')}</div>`
    : `<div class="lib-list">${shown.map(b => `<button class="li" data-isbn="${esc(b.isbn)}">${cover(b)}<span><b>${esc(b.title)}</b><small>${esc([authorsOf(b), b.genre, b.shelf].filter(Boolean).join(' · '))}</small></span><em>${esc(ownBadge(b))}</em></button>`).join('')}</div>`;
}
/* ---------- 서재: 상호 대출 줄 · 책 빠른 메뉴 ---------- */
let loansAt = 0;
const myActiveLoans = () => sbUser ? loans.filter(l => l.status === 'active' && (l.lender === sbUser.id || l.borrower === sbUser.id)) : [];
const loanOfIsbn = isbn => myActiveLoans().find(l => l.isbn === isbn);
function loanInfo(l){
  const out = l.lender === sbUser.id, nk = nickOf(out ? l.borrower : l.lender), d = l.due ? dLeft(l.due) : null, late = d != null && d < 0;
  const due = l.return_claimed_at ? '반납 확인 중' : d == null ? '' : late ? `${-d}일 연체` : d === 0 ? 'D-day' : `D-${d}`;
  const md = l.due ? `${+l.due.slice(5, 7)}/${+l.due.slice(8, 10)}` : '';
  return { out, nk, late, due, tone: late ? ['#FBE3E6', '#A1263A'] : d != null && d <= 3 ? ['#FBEBD3', '#7A4A0C'] : ['#E6EBF1', '#334155'],
    dir: out ? '빌려준 책' : '빌린 책', who: `${nk}에게 ${out ? '빌려줌' : '빌림'}${md && !late ? ' · ' + md : ''}` };
}
function loanTag(b){
  const l = owns(b) && loanOfIsbn(b.isbn); if (!l) return '';
  const i = loanInfo(l);
  return `<span class="loantag ${i.late ? 'late' : i.out ? 'out' : 'in'}">${i.out ? (i.late ? '빌려줌 · 연체' : '빌려줌 · ' + i.due) : '빌린 책 · ' + i.due}</span>`;
}
function drawLibLoans(){
  const box = $('libLoanStrip'), act = myActiveLoans();
  box.classList.toggle('hide', !act.length); if (!act.length){ box.innerHTML = ''; return; }
  act.sort((a, b) => (a.due || '9') < (b.due || '9') ? -1 : 1);
  box.innerHTML = `<div class="ll-hd"><h2 id="llH">상호 대출 중 <span>${act.length}</span>${act.some(l => loanInfo(l).late) ? `<em>연체 ${act.filter(l => loanInfo(l).late).length}</em>` : ''}</h2><a href="#loans">대출 관리 ›</a></div>
    <div class="ll-row">${act.map(l => { const i = loanInfo(l); return `<button class="ll-card${i.late ? ' late' : ''}" data-loan="${l.id}">${spineHTML(l.book, l.isbn)}<span class="tx"><span class="top"><span class="dir ${i.out ? 'out' : 'in'}">${i.dir}</span><span class="due" style="background:${i.tone[0]};color:${i.tone[1]}">${esc(i.due)}</span></span><b>${esc(l.book?.title || '책')}</b><small>${esc(i.who)}</small></span></button>`; }).join('')}</div>`;
}
$('libLoanStrip').addEventListener('click', e => {
  const c = e.target.closest('[data-loan]'); if (!c) return;
  const l = loans.find(x => x.id === c.dataset.loan); if (!l) return;
  const b = findBook(l.isbn);
  bookSheet(b && owns(b) ? b : null, l);
});
const auBtns = b => auClean(b.authors).map(a => `<button type="button" data-author="${esc(a)}" aria-label="${esc(a)} 작가 보기">${esc(a)}<span aria-hidden="true">›</span></button>`).join('');
function qsHero(bk, b){   // 책 카드 머리: 큰 표지(누르면 펼쳐 보기 · 3D) + 책 정보 + 별점 · 독후감
  const meta = [bk.publisher, (bk.date || '').slice(0, 4), +bk.pages ? bk.pages + '쪽' : ''].filter(Boolean).join(' · ');
  if (bk.isbn && !ART[bk.isbn]) loadArt([bk.isbn]).then(ch => { const c = $('sheet').querySelector('.qs-cv'); if (ch && c && !c.querySelector('.qs-open')) c.insertAdjacentHTML('beforeend', '<span class="qs-open">펼쳐 보기</span>'); cardSpin(bk); });
  setTimeout(() => { cardSpin(bk); const s = $('sheet'); s.querySelector('.qs-au')?.addEventListener('click', e => { const a = e.target.closest('[data-author]'); if (a){ e.stopPropagation(); closeSheet(); openAuthor(a.dataset.author); } }); if (s.querySelector('.qs-grab') && !s.dataset.more){ s.dataset.more = 1; cardMore(s, bk); } }, 0);
  return `<button type="button" class="qs-grab" aria-label="위로 올려 책 정보 보기"><i></i><span>위로 올리면 책 소개 · 독후감</span></button><div class="qs-hero"><button type="button" class="qs-cv" data-qa="jacket" aria-label="표지 펼쳐 보기">${cover({ ...bk, cover: coverHi(y24(ART[bk.isbn]) || bk.cover || '') })}${ART[bk.isbn]?.b || ART[bk.isbn]?.ar ? '<span class="qs-open">펼쳐 보기</span>' : ''}</button><div class="qs-info"><b>${esc(bk.title || '책')}</b><span class="qs-au">${auBtns(bk)}</span>${meta ? `<small>${esc(meta)}</small>` : ''}${b?.shelf && owns(b) ? `<small>${esc(b.shelf)}에 꽂혀 있어요</small>` : ''}<div class="qs-stat" id="qsStat">${qsStatHTML(bk)}</div></div></div>`;
}
/* 서재에 없는 책 카드 (홈의 추천 · 인기 책): 갖고 싶은 책에 담기 · 내 책이면 꽂기 · 자세히 */
function previewSheet(book){
  sheet(`${qsHero(book)}
    <div class="qs-two"><button type="button" class="sbtn ghostb" data-pv="wish">♡ 갖고 싶은 책</button><button type="button" class="sbtn" data-pv="own">내 책이에요 · 꽂기</button></div>
    <div class="qs-list"><button data-pv="info"><span>책 정보 · 이 책의 독후감</span><i>›</i></button></div>`, s => s.addEventListener('click', e => {
    const q = e.target.closest('[data-qa="jacket"]'); if (q) return jacketView(book, q);
    const v = e.target.closest('[data-pv]'); if (!v) return;
    if (v.dataset.pv === 'wish'){
      const b = { ...book, own: false, status: 'want', progress: 0, addedAt: Date.now(), touched: Date.now() }; delete b.borrowed;
      lib = lib.filter(x => x.isbn !== b.isbn); lib.unshift(b); saveLib(); closeSheet(true);
      toast(`『${b.title}』${josa(b.title, '을', '를')} 갖고 싶은 책에 담았어요`); if (view === 'home') renderHome(); return;
    }
    if (v.dataset.pv === 'own'){
      const b = { ...book, own: true, status: book.status || 'want', progress: 0, shelf: store.get('lastShelf', ''), addedAt: Date.now(), touched: Date.now() }; delete b.borrowed;
      lib = lib.filter(x => x.isbn !== b.isbn); lib.unshift(b); saveLib(); closeSheet(true);
      toast(`『${b.title}』${josa(b.title, '을', '를')} 서재에 꽂았어요 · 읽기 상태는 서재에서 책을 눌러 바꿔요`); if (view === 'home') renderHome(); return;
    }
    closeSheet(); openResult({ ...book }, false);
  }));
}
/* 책 카드: 평균 별점 · 독후감 수 · 내 독후감 (다른 사람 글은 book_reviews, 로그인했을 때) */
function qsStatHTML(b){
  const mine = reviews.filter(r => isMyRevFor(r, b)), my = mine.find(r => r.status === 'pub') || mine[0];
  const c = b.isbn && sbUser ? bookRevs[b.isbn] : null;
  if (b.isbn && sbUser && (!c || (!c.loading && Date.now() - c.at > 60e3))) loadBookRevs(b.isbn).then(() => { const el = $('qsStat'); if (el) el.innerHTML = qsStatHTML(b); });
  const others = (c?.list || []).filter(p => p.owner !== sbUser?.id), rs = [...others.map(p => +p.rating || 0), ...(my ? [+my.rating || 0] : [])].filter(Boolean);
  const avg = rs.length ? (rs.reduce((a, x) => a + x, 0) / rs.length) : 0, n = others.length + (my && my.status === 'pub' ? 1 : 0);
  return `${avg ? `<span class="qs-star"><b>★ ${avg.toFixed(1)}</b><small>${rs.length}명</small></span>` : ''}<span class="qs-rv">${c?.loading && !c.list ? '독후감 불러오는 중…' : n ? `독후감 ${n}편` : '아직 독후감이 없어요'}</span>${my ? `<span class="qs-my">${my.status === 'draft' ? '내 독후감 쓰는 중' : '내 독후감 있어요'}</span>` : ''}`;
}
/* 표지 펼쳐 보기: 뒷표지 · 책등 · 앞표지를 한 장으로 (예스24 사진, 없으면 있는 것만) */
async function jacketView(b, from){
  if (!ART[b.isbn] && b.isbn) await loadArt([b.isbn]);
  const a = ART[b.isbn] || {}, front = a.i && (a.f || a.s) ? artFront(a) : coverHi(b.cover || '');
  const parts = [a.b && ['back', artBack(a), '뒷표지'], a.ar && ['spine', artSide(a, 'XL'), '책등'], front && ['front', front, '앞표지']].filter(Boolean);
  if (parts.length < 2) return toast('이 책은 뒷표지 · 책등 사진이 없어요');
  const box = document.createElement('div'); box.id = 'jkBox'; box.className = 'jk'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', '표지 펼쳐 보기');
  box.innerHTML = `<div class="jk-row">${parts.map(([k, u, lb]) => `<figure class="jk-${k}"><img src="${esc(u)}" alt="${lb}" referrerpolicy="no-referrer"></figure>`).join('')}</div><p class="jk-cap">${esc(b.title || '')} · ${parts.map(x => x[2]).join(' · ')}</p><button type="button" class="jk-x" aria-label="닫기">${'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>'}</button>`;
  document.body.appendChild(box); history.pushState({ sheet: 1, jk: 1 }, '');
  const close = () => { if (box.isConnected){ box.remove(); if (history.state?.jk) history.back(); } };
  box.addEventListener('click', e => { if (e.target === box || e.target.closest('.jk-x')) close(); });
  const row = box.querySelector('.jk-row'), ims = [...row.querySelectorAll('img')];
  row.style.visibility = 'hidden';
  await Promise.all(ims.map(im => im.decode().catch(() => {})));
  const sum = ims.reduce((t, im) => t + (im.naturalWidth && im.naturalHeight ? im.naturalWidth / im.naturalHeight : .67), 0);
  const H = Math.min(innerHeight * .62, 560, (Math.min(innerWidth, 900) - 32) / sum);   // 펼친 한 장이 화면 폭에 다 들어오게
  ims.forEach(im => { im.style.height = H + 'px'; }); row.style.visibility = '';
  if (parts.length === 3){   // 앞 · 책등 · 뒤가 다 있으면 360도로 돌려 봐요 (펼쳐 보기는 버튼으로)
    const r = k => { const im = row.querySelector(`.jk-${k} img`); return im.naturalWidth / im.naturalHeight || .67; };
    book3D(box, ims.map(im => im.src), r('back'), r('spine'), r('front'));
    return;
  }
  const fr = box.querySelector('.jk-front'), sp = box.querySelector('.jk-spine'), bk = box.querySelector('.jk-back');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // 앞표지가 먼저 놓이고, 책등 → 뒷표지 순서로 왼쪽으로 접혀 있던 게 펼쳐져요
  fr?.animate([{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
  sp?.animate([{ transform: 'rotateY(-90deg)' }, { transform: 'rotateY(-90deg)', offset: .35 }, { transform: 'none' }], { duration: 560, easing: 'cubic-bezier(.3,.6,.2,1)', fill: 'backwards' });
  bk?.animate([{ transform: 'rotateY(-90deg)' }, { transform: 'rotateY(-90deg)', offset: .55 }, { transform: 'none' }], { duration: 820, easing: 'cubic-bezier(.3,.6,.2,1)', fill: 'backwards' });
}
/* 3D 책: 손가락으로 좌우로 밀면 돌아가고, 가만두면 천천히 돌아요 */
function make3D(stage, [backU, spineU, frontU], rb, rs, rf, H, { auto = true, tilt = true, ry0 = 26, onTap } = {}){   // stage 안에 3D 책을 만들고 손으로 돌려요
  const W = H * rf, T = Math.max(6, H * rs);
  const face = (cls, w, h, tf, inner) => `<div class="b3-f ${cls}" style="width:${w}px;height:${h}px;left:${(W - w) / 2}px;top:${(H - h) / 2}px;transform:${tf}">${inner}</div>`;
  const img = u => `<img src="${esc(u)}" alt="" referrerpolicy="no-referrer" draggable="false">`;
  stage.innerHTML = `<div class="b3-book" style="width:${W}px;height:${H}px">${
    face('b3-front', W, H, `translateZ(${T / 2}px)`, img(frontU))}${
    face('b3-back', W * rb / rf, H, `rotateY(180deg) translateZ(${T / 2}px)`, img(backU))}${
    face('b3-spine', T, H, `rotateY(-90deg) translateZ(${W / 2}px)`, img(spineU))}${
    face('b3-edge', T, H - 4, `rotateY(90deg) translateZ(${W / 2 - 2}px)`, '')}${
    face('b3-edge b3-top', W - 4, T, `rotateX(90deg) translateZ(${H / 2 - 2}px)`, '')}${
    face('b3-edge b3-top', W - 4, T, `rotateX(-90deg) translateZ(${H / 2 - 2}px)`, '')}</div>`;
  const bookEl = stage.firstChild, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let ry = ry0, rx = tilt ? -8 : -4, vx = 0, drag = null, idleAt = 0, moved = 0;
  const draw = () => { bookEl.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`; };
  const tick = t => {
    if (!stage.isConnected) return;
    if (!drag){ if (Math.abs(vx) > .05){ ry += vx; vx *= .94; } else if (auto && !still && t > idleAt) ry += .35; }
    draw(); requestAnimationFrame(tick);
  };
  stage.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, ry, rx }; vx = 0; moved = 0; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; moved = Math.max(moved, Math.abs(dx), tilt ? Math.abs(dy) : 0);
    const nry = drag.ry + dx * .6; vx = nry - ry; ry = nry; if (tilt) rx = Math.max(-35, Math.min(35, drag.rx - dy * .3)); });
  const up = () => { if (!drag) return; drag = null; idleAt = performance.now() + 2500; if (moved < 6) onTap?.(); else stage.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); }, { capture: true, once: true }); };   // 돌린 뒤의 클릭은 무시
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', () => { drag = null; });
  draw(); requestAnimationFrame(tick);
}
function book3D(box, urls, rb, rs, rf){
  const row = box.querySelector('.jk-row'); row.hidden = true;
  const H = Math.min(innerHeight * .5, 440, (Math.min(innerWidth, 600) - 64) / Math.max(rf, rb) * .8);
  const stage = document.createElement('div'); stage.className = 'b3'; row.before(stage);
  make3D(stage, urls, rb, rs, rf, H);
  const flat = document.createElement('button'); flat.type = 'button'; flat.className = 'b3-flat'; flat.textContent = '펼쳐서 보기';
  box.querySelector('.jk-cap').after(flat);
  flat.addEventListener('click', () => { const on = !row.hidden; row.hidden = on; stage.hidden = !on; flat.textContent = on ? '펼쳐서 보기' : '돌려서 보기'; });
}
/* 카드 안 표지: 앞 · 책등 · 뒤가 다 있으면 그 자리에서 좌우로 밀어 돌려요 (톡 누르면 크게 보기) */
async function cardSpin(b){
  const a = ART[b.isbn], cv = $('sheet').querySelector('.qs-cv');
  if (!cv || cv.dataset.spin || !(a?.i && a.ar && a.b)) return;
  const im = new Image(); im.referrerPolicy = 'no-referrer'; im.src = artFront(a, 'L');
  try { await im.decode(); } catch { return; }
  if (!cv.isConnected) return;
  const rf = im.naturalWidth / im.naturalHeight || .67, H = cv.clientHeight || 168;
  cv.dataset.spin = 1; cv.classList.add('spin');
  const stage = document.createElement('div'); stage.className = 'b3 b3-card'; cv.replaceChildren(stage);
  make3D(stage, [artBack(a, 'L'), artSide(a, 'L'), artFront(a, 'L')], rf, a.ar, rf, H, { auto: false, tilt: false, ry0: 18 });   // 톡 누르면 카드 버튼(data-qa=jacket)이 크게 보기를 열어요
  cv.insertAdjacentHTML('beforeend', '<span class="qs-open">밀어서 돌려 보기</span>');
}
/* 카드를 위로 밀면: 책 소개 · 이 책의 독후감이 펼쳐져요 */
function cardMore(s, bk){
  let y0 = null;
  const more = () => {
    if (s.querySelector('.qs-more-info')) return;
    s.querySelector('.qs-grab')?.classList.add('on');
    s.insertAdjacentHTML('beforeend', `<div class="qs-more-info">${recHTML(bk)}${bk.desc && !recIsDesc(bk) ? `<div class="desc-box qs-desc"><h2>책 소개</h2><div class="desc">${descHTML(bk)}</div></div>` : ''}<div id="qsRevs">${bookRevsHTML(bk)}</div><button type="button" class="sbtn ghostb" data-pv="info" data-qa="info" style="width:100%;margin-top:16px">책 화면에서 자세히 보기</button></div>`);
    requestAnimationFrame(() => s.scrollTo({ top: s.querySelector('.qs-more-info').offsetTop - 24, behavior: 'smooth' }));
  };
  s.addEventListener('touchstart', e => { y0 = s.scrollTop <= 0 && !e.target.closest('.b3') ? e.touches[0].clientY : null; }, { passive: true });
  s.addEventListener('touchmove', e => { if (y0 != null && y0 - e.touches[0].clientY > 40){ y0 = null; more(); } }, { passive: true });   // 손을 떼기 전에 펼쳐요 (폰은 스크롤로 넘어가면 touchend가 안 올 때가 있어요)
  s.addEventListener('touchend', e => { if (y0 != null && y0 - e.changedTouches[0].clientY > 40) more(); y0 = null; }, { passive: true });
  s.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' && !e.target.closest('.b3') && s.scrollTop <= 0) s.dataset.py = e.clientY; });
  s.addEventListener('pointermove', e => { if (s.dataset.py && s.dataset.py - e.clientY > 40){ delete s.dataset.py; more(); } });
  s.addEventListener('pointercancel', () => delete s.dataset.py); s.addEventListener('pointerup', () => delete s.dataset.py);
  s.addEventListener('wheel', e => { if (e.deltaY > 20 && s.scrollTop <= 0) more(); }, { passive: true });
  s.addEventListener('scroll', () => { if (s.scrollTop > 24) more(); }, { passive: true });   // 카드가 길어 스크롤되는 폰: 조금만 내려도 펼쳐요
  s.querySelector('.qs-grab')?.addEventListener('click', more);
  s.addEventListener('click', e => { const r = e.target.closest('.qs-more-info [data-brv]'); if (r){ closeSheet(); openResult(findBook(bk.isbn) || bk, !!findBook(bk.isbn)); } });
}
/* 책장에서 책을 누르면: 책등을 살짝 들어 꺼낸 뒤, 돌려서 표지가 보이게 카드 자리로 옮겨요 */
function pullBook(el, b, open = bookSheet){
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches || !el.animate) return open(b);
  const r = el.getBoundingClientRect(), g = document.createElement('div');
  g.className = 'pull'; Object.assign(g.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  const sp = el.cloneNode(true); sp.removeAttribute('data-ssp'); sp.classList.add('pull-sp'); sp.style.width = sp.style.height = '100%';
  const fr = document.createElement('div'); fr.className = 'pull-cv'; fr.innerHTML = cover({ ...b, cover: coverHi(y24(ART[b.isbn]) || b.cover || '') });
  g.append(sp, fr); document.body.appendChild(g); el.style.visibility = 'hidden';
  const done = () => { g.remove(); el.style.visibility = ''; };
  g.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${-Math.min(28, r.height * .18)}px)` }], { duration: 200, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' }).finished.then(() => {
    open(b);
    const t = $('sheet').querySelector('.qs-cv'); if (!t){ done(); return; }
    const tr = t.getBoundingClientRect(); t.style.visibility = 'hidden';
    const up = -Math.min(28, r.height * .18), ms = 460, ease = 'cubic-bezier(.3,.6,.2,1)';
    g.getAnimations().forEach(a => a.cancel());
    g.animate([{ left: r.left + 'px', top: r.top + up + 'px', width: r.width + 'px', height: r.height + 'px' }, { left: tr.left + 'px', top: tr.top + 'px', width: tr.width + 'px', height: tr.height + 'px' }], { duration: ms, easing: ease, fill: 'forwards' });
    sp.animate([{ opacity: 1, transform: 'rotateY(0)' }, { opacity: 0, transform: 'rotateY(80deg)' }], { duration: ms * .5, easing: 'ease-in', fill: 'forwards' });
    fr.animate([{ opacity: 0, transform: 'rotateY(-80deg)' }, { opacity: 0, transform: 'rotateY(-80deg)', offset: .4 }, { opacity: 1, transform: 'rotateY(0)' }], { duration: ms, easing: ease, fill: 'forwards' })
      .finished.then(() => { t.style.visibility = ''; done(); }, done);
  }, done);
}
/* 책 빠른 메뉴 (좁은 화면의 서재에서 책을 누르면) */
function bookSheet(b, l = b ? loanOfIsbn(b.isbn) : null){
  const bk = b || { ...(l?.book || {}), isbn: l?.isbn }, i = l ? loanInfo(l) : null;
  let acts = [];
  if (l && i.out) acts = l.return_claimed_at ? [['conf', '반납 확인', true]] : [['nudge', l.nudged_at && Date.now() - new Date(l.nudged_at) < 864e5 ? '알림 보냈어요 ✓' : '반납 알림', false, l.nudged_at && Date.now() - new Date(l.nudged_at) < 864e5], ['conf', '돌려받았어요', true]];
  else if (l) acts = l.return_claimed_at ? [['', '반납 확인 기다리는 중', false, true]] : [['ext', l.extend_weeks ? '연장 요청함 ✓' : '연장 요청', false, !!l.extend_weeks], ['ret', '돌려줬어요', true]];
  sheet(`${qsHero(bk, b)}
    ${l ? `<div class="qs-loan ${i.late ? 'late' : i.out ? 'out' : 'in'}"><span>${esc(i.who)}${i.due ? ' · ' + esc(i.due) : ''}</span><div>${acts.map(([k, lb, pri, dis]) => `<button data-qla="${k}"${pri ? ' class="pri"' : ''}${dis ? ' disabled' : ''}>${esc(lb)}</button>`).join('')}</div></div>` : ''}
    ${b && !owns(b) && !b.borrowed ? '<button type="button" class="sbtn qs-own" data-qa="own">샀어요 · 서재로 옮기기</button>' : ''}${b ? `<div class="seg qs-st" role="radiogroup" aria-label="읽기 상태">${[['reading', '읽는 중'], ['done', '다 읽음'], ['want', '읽고 싶음']].map(([id, lb]) => `<button role="radio" aria-checked="${b.status === id}" data-qst="${id}">${lb}</button>`).join('')}</div>
    <div class="qs-acts"><button data-qa="write"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>독후감 쓰기</button><button data-qa="lend"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h11l-3-3M17 17H6l3 3"/></svg>빌려주기</button><button data-qa="sell"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8zM7.5 7.5h.01"/></svg>중고로 팔기</button></div>
    <div class="qs-list"><button data-qa="info"><span>책 정보 · 이 책의 독후감</span><i>›</i></button>${owns(b) ? `${b.spine?.id ? '<button data-qa="spine"><span>책등 다시 찍기</span><i>›</i></button><button data-qa="spdel"><span>책등 사진 지우기</span><i>›</i></button>' : !ART[b.isbn]?.ar ? '<button data-qa="spine"><span>책등 찍기</span><i>›</i></button>' : ''}<button data-qa="wish"><span>갖고 싶은 책으로 옮기기</span><i>›</i></button>` : ''}<button class="qs-rm" data-qa="remove"><span>서재에서 빼기</span><i>›</i></button></div>` : '<div class="acts"><a class="sbtn ghostb" href="#loans" style="flex:1;display:flex;align-items:center;justify-content:center">대출 관리로 가기</a></div>'}`, s => s.addEventListener('click', async e => {
    const st = e.target.closest('[data-qst]');
    if (st && b){ b.status = st.dataset.qst; if (b.status === 'done') b.progress = 100; b.touched = Date.now(); saveLib(); s.querySelectorAll('[data-qst]').forEach(x => x.setAttribute('aria-checked', x === st)); renderLib(); return; }
    const la = e.target.closest('[data-qla]');
    if (la && l && !la.disabled){ const k = la.dataset.qla; if (!k) return; if (k === 'conf'){ closeSheet(); return returnSheet(l); } la.disabled = true; if (await loanAct(l, k)){ closeSheet(); renderLib(); } else la.disabled = false; return; }
    const qa = e.target.closest('[data-qa]'); if (!qa || !b) return;
    if (qa.dataset.qa === 'jacket') return jacketView(bk, qa);
    closeSheet();
    if (qa.dataset.qa === 'info') return openResult(b, true);
    if (qa.dataset.qa === 'spine') return spineShoot(b);
    if (qa.dataset.qa === 'spdel'){ const id = b.spine?.id; delete b.spine; b.touched = Date.now(); saveLib(); if (id) idb.del(id).catch(() => {}); toast('책등 사진을 지웠어요'); return renderLib(); }
    if (qa.dataset.qa === 'wish') return toWish(b);
    if (qa.dataset.qa === 'own') return toOwn(b);
    if (qa.dataset.qa === 'write'){ const d = reviews.find(r => isMyRevFor(r, b) && r.status === 'draft'); if (d) draft = structuredClone(d); else { draft = newDraft(); draft.isbn = b.isbn; draft.book = pickBook(b); } draftDirty = false; location.hash = 'rwrite'; return; }
    if (qa.dataset.qa === 'lend') return lendSheet(b);
    if (qa.dataset.qa === 'sell') return sellSheet(b);
    if (qa.dataset.qa === 'remove') return removeSheet(b);
  }));
}
$('q').addEventListener('input', renderLib);
let libGenre = '', gfBusy = false;
$('genreChips').addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (!b) return; libGenre = b.dataset.g; renderLib(); });
async function genreFill(){   // 장르가 없는 책을 국립중앙도서관 서지로 천천히 채워요(한 번에 30권, 실패한 책은 7일 뒤 다시)
  if (gfBusy || (!getSeoji() && !srvLook.nl)) return;
  const todo = lib.filter(b => !b.genre && /^97[89]\d{10}$/.test(b.isbn || '') && !(b.genreTried > Date.now() - 7 * 864e5)).slice(0, 30); if (!todo.length) return;
  gfBusy = true; let got = 0;
  for (const b of todo){
    try { const v = await nlDoc(b.isbn); const g = v ? genreOf(v.EA_ADD_CODE, v.KDC) : ''; if (g){ b.genre = g; b.addCode = v.EA_ADD_CODE; got++; } else b.genreTried = Date.now(); } catch { b.genreTried = Date.now(); }
    await new Promise(r => setTimeout(r, 1500));
  }
  gfBusy = false; saveLib(); if (got && view === 'library') renderLib();
}
$('filters').addEventListener('click', e => { const f = e.target.closest('[data-f]'); if (f){ libFilter = f.dataset.f; renderLib(); } });
$('sortBtn').addEventListener('click', () => { libSort = libSort === 'recent' ? 'title' : 'recent'; renderLib(); });
$('gridBtn').addEventListener('click', () => { libMode = 'grid'; store.set('libMode', libMode); renderLib(); });
$('listBtn').addEventListener('click', () => { libMode = 'list'; store.set('libMode', libMode); renderLib(); });
$('shelfBtn').addEventListener('click', () => { libMode = 'shelf'; libGenre = ''; store.set('libMode', libMode); renderLib(); });   // 책장 보기에서는 장르 칩이 없어서 장르 거르기를 풀어요
$('books').addEventListener('click', e => {
  if (e.target.closest('[data-spgo]')){ const todo = lib.filter(b => owns(b) && !b.spine?.id && !ART[b.isbn]?.ar && libIn(b, libFilter)); if (todo.length) spineShoot(todo[0], todo.slice(1).map(b => b.isbn)); return; }
  if (e.target.closest('[data-scls]')){ store.set('shelfCls', !store.get('shelfCls', false)); return renderLib(); }
  const s = e.target.closest('[data-ssp]'); if (!s) return;
  const b = findBook(s.dataset.ssp); if (b) pullBook(s, b);
});
addEventListener('hashchange', () => { if ($('spCam')) spClose(); });
let shelfRT = 0; addEventListener('resize', () => { if (view !== 'library' || libMode !== 'shelf') return; clearTimeout(shelfRT); shelfRT = setTimeout(renderLib, 150); });

/* ---------- 마이 ---------- */
function renderSet(){
  // 책 정보 · 도서관 API 키는 운영자만 봐요. 일반 사용자에게는 서버가 대신 찾아줘요
  $('devKeys').classList.toggle('hide', !(sbUser && isOff(sbUser.id)));
  drawBlocks().catch(() => {});
  $('seoCard')?.classList.toggle('hide', !sbUser);
  if (sbUser && $('seoOk')) $('seoOk').checked = PC[sbUser.id]?.search_ok !== false;
  $('profCard').innerHTML = profile
    ? `<div class="prof"><button type="button" class="av av-edit" id="avEdit" aria-label="프로필 사진 바꾸기">${avIn(sbUser?.id, profile.nick)}${sbUser ? '<i aria-hidden="true">+</i>' : ''}</button><input type="file" id="avFile" accept="image/*" hidden><span style="flex:1"><b style="display:block;font-size:17px">${esc(profile.nick)}</b><small style="color:var(--mute)">${sbUser ? `${esc(PROV[profile.via] || '계정')} 로그인 · ${esc(syncState)}` : `${esc(PROV[profile.via] || '이 기기')}로 시작 · 이 기기에 저장 중`}</small></span></div>
       <div class="inrow" style="margin-top:16px"><button class="sbtn ghostb" id="editNick" type="button">닉네임 바꾸기</button><button class="sbtn ghostb" id="logout" type="button">로그아웃</button></div>
       ${sbUser ? '<button id="delAcct" type="button" style="margin-top:8px;border:0;background:none;color:#8793A0;font-size:12px;padding:8px 0">회원 탈퇴</button>' : sb ? '<p style="margin:16px 0 0;font-size:13px;color:var(--mute)">지금은 이 기기에만 저장 중이에요. 로그아웃 후 계정으로 로그인하면 지금 서재를 계정에 옮겨 저장해요.</p>' : ''}`
    : `<h2>둘러보는 중이에요</h2><p>닉네임을 만들면 홈에서 이름으로 불러드려요. 서재 기록은 그대로 유지돼요.</p><button class="sbtn" id="goLogin" type="button">시작하기</button>`;
  const k = getKey();
  $('keyState').className = 'state' + (k ? ' ok' : '');
  $('keyState').lastElementChild.textContent = k ? `키 사용 중 (…${k.slice(-4)})` : srvLook.kakao ? '꽂다 서버가 대신 찾아줘요 · 따로 넣지 않아도 돼요' : '키가 없어요 · 지금은 해외 DB로만 찾아요';
  renderNl();
  const sk = getSeoji();
  $('sjState').className = 'state' + (sk ? ' ok' : '');
  $('sjState').lastElementChild.textContent = sk ? `인증키 사용 중 (…${sk.slice(-4)})` : srvLook.nl ? '꽂다 서버가 대신 찾아줘요 · 따로 넣지 않아도 돼요' : '인증키가 없어요 · 국내 책 쪽수가 비어 있을 수 있어요';
}
$('sjForm').addEventListener('submit', async e => {
  e.preventDefault();
  const k = $('sjIn').value.trim(); if (!k) return;
  $('sjOut').textContent = '「소년이 온다」로 확인 중…';
  try {
    const v = await seojiDoc('9788936434120', k);
    store.set('seojiKey', k); $('sjIn').value = '';
    $('sjOut').textContent = `✓ 정상이에요: 「${v?.TITLE || '소년이 온다'}」 ${pagesOf(v?.PAGE) ? pagesOf(v.PAGE) + '쪽' : ''}`;
    lib.forEach(b => delete b.pgTried); renderSet();
  } catch (er){ $('sjOut').textContent = '저장 안 됨 · ' + er.message; }
});
$('keyForm').addEventListener('submit', async e => {
  e.preventDefault();
  const k = $('keyIn').value.trim().replace(/^KakaoAK\s+/i, ''); if (!k) return;
  toast('키 확인 중…');
  try { await kakaoSearch(k, '9788936434120'); }
  catch (er){ $('testOut').textContent = '저장 안 됨 · ' + kakaoHelp(er); return toast('이 키로는 검색이 안 돼요. 아래 이유를 확인해주세요'); }
  $('testOut').textContent = '';
  store.set('kakaoKey', k); $('keyIn').value = ''; renderSet(); toast('카카오 키를 저장했어요');
});
$('testKey').addEventListener('click', async () => {
  const k = getKey();
  if (!k){ $('testOut').textContent = '저장된 키가 없어요. 먼저 키를 넣고 저장해주세요.'; return; }
  $('testOut').textContent = '「소년이 온다」로 검색해 보는 중…';
  try {
    const d = (await kakaoSearch(k, '9788936434120')).documents?.[0];
    $('testOut').textContent = d ? `✓ 정상이에요: 「${d.title}」 ${d.publisher || ''}` : '연결은 되지만 결과가 비어 있어요.';
  } catch (er){ $('testOut').textContent = '✕ ' + kakaoHelp(er); }
  const last = store.get('kakaoLast', ''); if (last) $('testOut').textContent += `\n마지막 스캔 때 카카오 결과: ${last}`;
});
$('profCard').addEventListener('change', async e => {
  if (e.target.id !== 'avFile' || !e.target.files[0] || !sbUser) return;
  try { toast('사진을 올리는 중…'); await setAvatar(e.target.files[0]); toast('프로필 사진을 바꿨어요'); } catch (er){ toast('사진을 올리지 못했어요 · ' + (er.message || '')); }
  renderSet();
});
$('profCard').addEventListener('click', e => {
  if (e.target.closest('#avEdit')){ if (!sbUser) return toast('로그인하면 프로필 사진을 넣을 수 있어요'); return PC[sbUser.id]?.avatar ? sheet(`<h3>프로필 사진</h3><div class="acts" style="flex-direction:column"><button class="sbtn" id="avNew">새 사진 고르기</button><button class="sbtn ghostb" id="avDel" style="color:#C0392B">사진 지우기</button></div>`, s => {
      s.querySelector('#avNew').addEventListener('click', () => { closeSheet(); $('avFile').click(); });
      s.querySelector('#avDel').addEventListener('click', async () => { closeSheet(); await setAvatar(null).catch(() => {}); toast('프로필 사진을 지웠어요'); renderSet(); }); }) : $('avFile').click(); }
  if (e.target.closest('#goLogin')){ store.set('browse', false); location.hash = 'login'; }
  if (e.target.closest('#logout')) logoutSheet();
  if (e.target.closest('#delAcct')) delSheet();
  if (e.target.closest('#editNick')) nickSheet();
});
function logoutSheet(){ sheet(`<h3>로그아웃할까요?</h3><p style="margin:0;color:var(--mute)">${sbUser ? '서재와 독후감은 계정에 저장돼 있어요. 이 기기에서는 지워지고, 다시 로그인하면 불러와요.' : '서재 기록은 이 기기에 그대로 남아요.'}</p><div class="acts"><button class="sbtn ghostb" data-x>취소</button><button class="sbtn" id="doOut">로그아웃</button></div>`,
    s => s.querySelector('#doOut').addEventListener('click', async () => {
      if (sbUser){ try { await pushDiff(); } catch {} await sb.auth.signOut().catch(() => {}); clearCloudLocal(); }
      profile = null; store.set('profile', null); store.set('browse', false); closeSheet(); location.hash = 'login'; })); }
async function removeMyPhotos(){   // photos/{uid}/ 아래 모든 파일 (하위 폴더 포함)
  const uid = sbUser?.id; if (!uid) return;
  const walk = async dir => {
    const { data } = await sb.storage.from('photos').list(dir, { limit: 1000 }); const out = [];
    for (const f of data || []){ const p = dir + '/' + f.name; if (f.id) out.push(p); else out.push(...await walk(p)); }
    return out;
  };
  const files = await walk(uid);
  for (let i = 0; i < files.length; i += 100) await sb.storage.from('photos').remove(files.slice(i, i + 100));
}
function delSheet(){ sheet(`<h3>정말 탈퇴할까요?</h3><p style="margin:0;color:var(--mute)">계정과 서버에 저장된 서재·독후감·친구 관계가 모두 지워지고 되돌릴 수 없어요.</p><div class="acts"><button class="sbtn ghostb" data-x>취소</button><button class="sbtn" id="doDel" style="background:#C0392B">탈퇴</button></div>`,
    s => s.querySelector('#doDel').addEventListener('click', async e => {
      e.currentTarget.disabled = true; toast('지우는 중…');
      await removeMyPhotos().catch(() => {});   // 서버에 올린 사진(독후감 · 책등 · 중고)도 함께 지워요
      const { error } = await sb.rpc('delete_me'); if (error) return toast('탈퇴하지 못했어요: ' + error.message);
      await sb.auth.signOut().catch(() => {}); clearCloudLocal(); profile = null; store.set('profile', null); closeSheet(); toast('탈퇴했어요. 그동안 고마웠어요'); location.hash = 'login'; })); }
function nickSheet(){ sheet(`<h3>닉네임 바꾸기</h3><form class="inrow" id="nickForm"><input class="inp" id="nick2" maxlength="10" value="${esc(profile.nick)}" aria-label="닉네임"><button class="sbtn">저장</button></form>`,
    s => s.querySelector('#nickForm').addEventListener('submit', ev => { ev.preventDefault(); const v = s.querySelector('#nick2').value.trim(); if (!v) return; profile.nick = v; store.set('profile', profile); if (sbUser) sb.from('profiles').update({ nick: v }).eq('id', sbUser.id).then(({ error }) => error && toast('서버에 저장하지 못했어요')); closeSheet(); view === 'my' ? renderMy() : renderSet(); toast('닉네임을 바꿨어요'); })); }
$('clearKey').addEventListener('click', () => { store.set('kakaoKey', ''); renderSet(); toast('카카오 키를 지웠어요'); });
$('copyBak').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(JSON.stringify(lib)); toast(`책 ${lib.length}권을 복사했어요. 메모장 등에 붙여넣어 보관하세요`); }
  catch { sheet(`<h3>백업 내용</h3><p style="margin:0 0 8px;color:var(--mute)">아래 글을 길게 눌러 전체 복사하세요.</p><textarea class="inp" readonly>${esc(JSON.stringify(lib))}</textarea><div class="acts"><button class="sbtn ghostb" data-x>닫기</button></div>`); }
});
setTimeout(async () => {   // 옛 주소에서 넘어온 서재 · 독후감 합치기
  if (!importAtEntry) return;
  try {
    const bin = Uint8Array.from(atob(importAtEntry.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const d = JSON.parse(await new Response(new Blob([bin]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
    let n = 0, m = 0;
    for (const b of Array.isArray(d.lib) ? d.lib : []) if (b && typeof b.isbn === 'string' && typeof b.title === 'string' && !findBook(b.isbn)){ lib.push({ ...b, addedAt: +b.addedAt || Date.now() }); n++; }
    if (n) saveLib();
    for (const r of Array.isArray(d.reviews) ? d.reviews : []) if (r && r.id && !reviews.some(x => x.id === r.id)){ reviews.push(r); m++; }
    if (m){ store.set('reviews', reviews); schedulePush(); }
    if (!store.get('profile', null) && d.profile?.nick){ profile = d.profile; store.set('profile', profile); store.set('browse', true); }
    toast(n || m ? `옛 주소의 기록을 옮겼어요 · 책 ${n}권${m ? ` · 독후감 ${m}편` : ''}` : '옮길 새 기록이 없었어요 · 이미 다 있어요');
    route();
  } catch { toast('옛 주소의 기록을 옮기지 못했어요 · 옛 주소의 설정 → 백업 복사로 옮겨 주세요'); }
}, 0);
$('openRestore').addEventListener('click', () => sheet(`<h3>백업 붙여넣기</h3><p style="margin:0 0 8px;color:var(--mute)">복사해 둔 백업을 붙여넣으면 지금 서재에 합쳐져요.</p>
  <textarea class="inp" id="bakIn" aria-label="백업 내용"></textarea><div class="acts"><button class="sbtn ghostb" data-x>취소</button><button class="sbtn" id="doRestore">합치기</button></div>`,
  s => s.querySelector('#doRestore').addEventListener('click', () => {
    try {
      const arr = JSON.parse(s.querySelector('#bakIn').value);
      if (!Array.isArray(arr)) throw 0;
      let n = 0;
      for (const b of arr) if (b && typeof b.isbn === 'string' && typeof b.title === 'string' && !findBook(b.isbn)){ lib.push({ ...b, addedAt: +b.addedAt || Date.now() }); n++; }
      saveLib(); closeSheet(); toast(`책 ${n}권을 가져왔어요`);
    } catch { toast('백업 형식이 아니에요'); }
  })));


/* ---------- 05 친구 ----------
   서버가 없어서 '초대 링크'로 친구를 맺어요. 링크에는 닉네임·친구 코드·서재 목록이 압축돼 들어가요.
   링크를 열면 받은 요청에 뜨고, 수락하면 친구 목록에 저장돼요(이 기기에만). */
let myCode = (() => { let c = store.get('friendCode', ''); if (!c){ c = 'BOOK-' + String(1000 + Math.floor(Math.random() * 9000)); store.set('friendCode', c); } return c; })();
let friends = store.get('friends', []), friendReqs = store.get('friendReqs', []), reqDone = [];
const saveFriends = () => { store.set('friends', friends); store.set('friendReqs', friendReqs); };
const AVC = [['#DDE7FA', '#1D3F8F'], ['#E6EBF1', '#334155'], ['#D6EEF2', '#0E5566'], ['#E4E2F3', '#3F3A75']];
const avOf = c => { let h = 0; for (const ch of c) h = (h * 31 + ch.charCodeAt(0)) | 0; return AVC[Math.abs(h) % AVC.length]; };
const b64u = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function pipeBytes(u8, stream){ return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer()); }
const euro = w => { const c = (w || '').charCodeAt(w.length - 1), j = (c - 0xAC00) % 28; return c >= 0xAC00 && c <= 0xD7A3 && j && j !== 8 ? '으로' : '로'; };   // '네이버로', '이메일로', '계정으로'
const josa = (w, a, b) => { const c = (w || '').charCodeAt(w.length - 1); return c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? a : b; };
async function inviteURL(){
  const books = lib.filter(owns).sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0)).slice(0, 200)
    .map(b => [b.isbn, b.title, (b.authors || [])[0] || '', b.status || 'want', b.progress || 0]);
  const raw = new TextEncoder().encode(JSON.stringify({ v: 1, n: profile?.nick || '독서가', c: myCode, t: Date.now(), b: books, r: packReviews(reviews.filter(r => r.status === 'pub' && r.vis !== 'me').slice(0, 10)) }));
  let tok;
  try { tok = 'z' + b64u(await pipeBytes(raw, new CompressionStream('deflate-raw'))); } catch { tok = 'j' + b64u(raw); }
  return shareLink('f=' + tok);
}
async function decodeInvite(tok){
  const bytes = unb64u(tok.slice(1));
  const raw = tok[0] === 'z' ? await pipeBytes(bytes, new DecompressionStream('deflate-raw')) : bytes;
  const d = JSON.parse(new TextDecoder().decode(raw));
  if (!d || typeof d.c !== 'string' || !/^BOOK-\d{4,6}$/.test(d.c) || !Array.isArray(d.b)) throw 0;
  return { nick: String(d.n || '친구').slice(0, 10), code: d.c, at: +d.t || Date.now(), reviews: unpackReviews(d.r),
    books: d.b.filter(x => Array.isArray(x) && /^\d{13}$/.test(x[0])).slice(0, 300).map(x => ({ isbn: x[0], title: String(x[1] || '').slice(0, 120), author: String(x[2] || '').slice(0, 60), status: ['want', 'reading', 'done'].includes(x[3]) ? x[3] : 'want', progress: Math.max(0, Math.min(100, +x[4] || 0)) })) };
}
async function takeInvite(text){
  const m = String(text).match(/[?&]f=([zj][A-Za-z0-9_-]+)/) || String(text).trim().match(/^([zj][A-Za-z0-9_-]{8,})$/);
  if (!m) throw new Error('초대 링크가 아니에요');
  let f; try { f = await decodeInvite(m[1]); } catch { throw new Error('링크가 잘렸거나 망가졌어요'); }
  if (f.code === myCode) throw new Error('내 초대 링크예요. 친구에게 보내주세요');
  const old = friends.find(x => x.code === f.code);
  if (old){ Object.assign(old, f); saveFriends(); return `${f.nick}님의 서재를 최신으로 바꿨어요`; }
  friendReqs = friendReqs.filter(x => x.code !== f.code); friendReqs.unshift(f); saveFriends();
  return `${f.nick}님이 친구 요청을 보냈어요`;
}
const sharedCount = f => { const mine = new Set(lib.map(b => b.isbn)); return f.books.filter(b => mine.has(b.isbn)).length; };
function recentLine(f){
  const r = f.books.find(b => b.status === 'reading');
  if (r) return `「${r.title}」 읽는 중`;
  const b = f.books[0]; return b ? `최근에 「${b.title}」${josa(b.title, '을', '를')} 꽂았어요` : '아직 꽂은 책이 없어요';
}
function updateReqDot(){ const n = sbUser ? cf.incoming.length : friendReqs.length; $('reqDot').classList.toggle('hide', !(n || loanReqN() || (sbUser && orderAlerts().length))); const la = loanAttn(); $('libLoanN').textContent = la; $('libLoanN').classList.toggle('hide', !la); $('bellDot').classList.toggle('hide', !alertsN()); $('loanCnt').textContent = loanReqN(); $('loanCnt').classList.toggle('hide', !loanReqN()); }
function renderFriends(){
  $('loanBtn').classList.toggle('hide', !sbUser);
  if (sbUser) return renderCloudFriends();
  $('myCode').textContent = myCode;
  const avatar = (f, sz) => { const [bg, fg] = avOf(f.code); return `<span class="av2" style="background:${bg};color:${fg}${sz ? `;width:${sz}px;height:${sz}px` : ''}">${esc(f.nick.slice(0, 1))}</span>`; };
  const reqs = [...friendReqs.map(f => ({ f, done: '' })), ...reqDone];
  $('reqSec').innerHTML = reqs.length ? `<h2>받은 요청 <span>${friendReqs.length}</span></h2>` + reqs.map(({ f, done }) => `<div class="req">${avatar(f)}
      <span class="grow"><b>${esc(f.nick)}</b><small>${done ? esc(done) : `서재 ${f.books.length}권 · 같은 책 ${sharedCount(f)}권`}</small></span>
      ${done ? '' : `<button class="mini-btn" data-rej="${esc(f.code)}">거절</button><button class="mini-btn pri" data-acc="${esc(f.code)}">수락</button>`}</div>`).join('') : '';
  const q = $('fq').value.trim().toLowerCase();
  const list = friends.map(f => ({ f, n: sharedCount(f) })).sort((a, b) => b.n - a.n)
    .filter(({ f }) => !q || f.nick.toLowerCase().includes(q) || f.code.toLowerCase().includes(q));
  $('fCount').textContent = friends.length;
  $('fList').innerHTML = list.length ? `<div class="flist">${list.map(({ f, n }) => `<button class="frow" data-fr="${esc(f.code)}">${avatar(f)}
      <span class="grow" style="min-width:0"><b>${esc(f.nick)} <span>· 서재 ${f.books.length}권</span></b><small>${esc(recentLine(f))}</small></span>
      <span class="chip">같은 책 ${n}</span></button>`).join('')}</div>`
    : `<div class="empty" style="padding:24px 16px;background:#fff;border:1px solid var(--line);border-radius:16px;text-align:center;color:var(--mute);font-size:14px">${q ? `「${esc(q)}」에 맞는 친구가 없어요.<br>처음 보는 친구 코드는 서버가 없어 찾을 수 없어요. 초대 링크를 받아주세요.` : '아직 친구가 없어요.<br>위의 초대 버튼으로 링크를 보내고, 친구 링크도 받아서 열어보세요.<br><small>서로 링크를 주고받으면 둘 다 친구가 돼요</small>'}</div>`;
  updateReqDot();
}
$('fq').addEventListener('input', () => sbUser ? cloudSearch() : renderFriends());
$('copyCode').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(myCode); } catch {}
  $('copyCode').textContent = '복사됨'; setTimeout(() => $('copyCode').textContent = '복사', 1600);
});
async function shareInvite(viaKakao, go = ''){   // go: 'rwrite'면 링크를 열자마자 독후감 쓰기 화면
  if (sbUser && !inviteTok){ const r = await Promise.resolve(sb.rpc('my_invite_token')).catch(() => ({})); if (r?.data) inviteTok = r.data; }
  const url = sbUser ? (inviteQS() ? shareLink(inviteQS(), go) : location.origin + '/' + (go ? '#' + go : '')) : go ? location.origin + '/#' + go : await inviteURL();
  const nick = profile?.nick || '독서가';
  const text = go === 'rwrite' ? `${nick}님이 꽂다에서 독후감 같이 쓰자고 초대했어요. 링크를 열면 바로 독후감 쓰기 화면이 열려요. 들어오면 ${nick}님과 친구가 되고, 전체 공개로 ${RV_RW.min_chars}자 넘게 쓰면 ${ptN(RV_RW.points)}도 받아요.`
    : `${nick}님이 꽂다에 초대했어요. 링크를 열고 들어오면 바로 친구가 돼서 서로의 서재를 볼 수 있어요.`;
  if (viaKakao && navigator.share){ try { await shareIt({ title: go === 'rwrite' ? '꽂다 독후감 같이 쓰기' : '꽂다 친구 초대', text, url }); return; } catch (e){ if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); toast(viaKakao ? '링크를 복사했어요. 카카오톡 대화방에 붙여넣어 보내주세요' : '초대 링크를 복사했어요'); }
  catch { sheet(`<h3>초대 링크</h3><p style="margin:0 0 8px;color:var(--mute)">길게 눌러 전체 복사하세요.</p><textarea class="inp" readonly>${esc(url)}</textarea><div class="acts"><button class="sbtn ghostb" data-x>닫기</button></div>`); }
}
$('inviteKakao').addEventListener('click', () => shareInvite(true));
$('inviteWrite').addEventListener('click', () => shareInvite(true, 'rwrite'));
$('rvInvite').addEventListener('click', () => shareInvite(true, 'rwrite'));   // 독후감 화면에서도: 친구에게 '독후감 같이 쓰자' 초대 링크
$('inviteLink').addEventListener('click', () => shareInvite(false));
$('addFriend').addEventListener('click', () => sbUser ? cloudAddSheet() : sheet(`<h3>친구 추가</h3><p style="margin:0 0 8px;color:var(--mute);font-size:14px">친구에게 받은 초대 링크를 붙여넣어 주세요. 친구 코드만으로는 찾을 수 없어요(서버가 없어서요).</p>
  <textarea class="inp" id="invIn" placeholder="${location.origin}/?f=…" aria-label="초대 링크"></textarea>
  <p id="invErr" style="margin:8px 0 0;color:#C0392B;font-size:13px"></p>
  <div class="acts"><button class="sbtn ghostb" data-x>취소</button><button class="sbtn" id="invGo">추가</button></div>`,
  s => s.querySelector('#invGo').addEventListener('click', async () => {
    try { const msg = await takeInvite(s.querySelector('#invIn').value); closeSheet(); toast(msg); renderFriends(); }
    catch (e){ s.querySelector('#invErr').textContent = e.message; }
  })));
$('v-friends').addEventListener('click', e => {
  const a = e.target.closest('[data-acc]'), r = e.target.closest('[data-rej]'), fr = e.target.closest('[data-fr]');
  if (a || r){
    const code = (a || r).dataset[a ? 'acc' : 'rej'], f = friendReqs.find(x => x.code === code); if (!f) return;
    friendReqs = friendReqs.filter(x => x !== f);
    if (a) friends.push(f);
    reqDone.push({ f, done: a ? '친구가 되었어요' : '요청을 거절했어요' });
    saveFriends(); renderFriends();
    if (a) toast(`${f.nick}님과 친구가 되었어요. 나도 초대 링크를 보내면 서로 보여요`);
  }
  if (fr){
    const f = friends.find(x => x.code === fr.dataset.fr); if (!f) return;
    const mine = new Set(lib.map(b => b.isbn));
    const books = [...f.books].sort((x, y) => mine.has(y.isbn) - mine.has(x.isbn));
    sheet(`<h3>${esc(f.nick)}님의 서재</h3><p style="margin:0;color:var(--mute);font-size:13px">${esc(f.code)} · ${f.books.length}권 · 같은 책 ${sharedCount(f)}권 · ${new Date(f.at).toLocaleDateString('ko-KR')} 기준</p>
      <div class="fbooks">${books.map(b => `<div><span>${mine.has(b.isbn) ? '<b style="color:var(--acc)">●</b> ' : ''}${esc(b.title)}<br><small>${esc(b.author)}</small></span><small style="white-space:nowrap">${esc(badgeOf(b.status))}</small></div>`).join('') || '<div>아직 꽂은 책이 없어요</div>'}</div>
      <p style="margin:8px 0 0;color:var(--mute);font-size:12px">최신 서재를 보려면 친구에게 새 초대 링크를 받아 열면 돼요.</p>
      <div class="acts"><button class="sbtn ghostb" id="delF">친구 삭제</button><button class="sbtn" data-x>닫기</button></div>`,
      s => s.querySelector('#delF').addEventListener('click', () => { friends = friends.filter(x => x !== f); saveFriends(); closeSheet(); renderFriends(); toast('친구를 삭제했어요'); }));
  }
});
(async () => {
  const tok = new URLSearchParams(location.search).get('f'); if (!tok) return;
  history.replaceState(null, '', location.pathname + location.hash);
  try { toast(await takeInvite('?f=' + tok)); } catch (e){ toast(e.message); }
  if (profile || store.get('browse', false)) location.hash = 'friends'; else updateReqDot();
})();

/* ---------- 07 독후감 ----------
   글과 사진은 이 기기에 저장해요(사진은 IndexedDB). 서버가 없어서
   친구 글은 친구의 초대 링크에, 공개 글 하나는 '공유 링크'에 담겨 전해져요(사진 제외).
   좋아요·댓글도 지금은 이 기기에만 남아요. */
let reviews = store.get('reviews', []), sharedRevs = store.get('sharedRevs', []), revLikes = store.get('revLikes', {}), revCmts = store.get('revCmts', {});
{ // 한 줄 독후감 초기 버전이 본문을 <p>…</p>로 저장했던 것을 일반 글로 되돌려요
  const un = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  let fixed = false; for (const r of reviews) if (/^<p>[\s\S]*<\/p>$/.test(r.body || '')){ r.body = un(r.body.slice(3, -4)); r.up = Date.now(); fixed = true; }
  if (fixed) store.set('reviews', reviews); }
const saveRevs = () => { store.set('reviews', reviews); schedulePush(); };
let rvTab = 'rec', rpKey = '', rpFrom = 'reviews', draft = null, draftDirty = false;
const VIS = [['all', '전체 공개'], ['friends', '친구만'], ['me', '나만 보기']];
const visLabel = v => (VIS.find(x => x[0] === v) || VIS[0])[1];
const idb = (() => {
  let p;
  const open = () => p ||= new Promise((ok, no) => { const r = indexedDB.open('kkotda', 1); r.onupgradeneeded = () => r.result.createObjectStore('photos'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const tx = async (mode, fn) => { const db = await open(); return new Promise((ok, no) => { const t = db.transaction('photos', mode); const rq = fn(t.objectStore('photos')); t.oncomplete = () => ok(rq?.result); t.onerror = () => no(t.error); }); };
  return { get: k => tx('readonly', s => s.get(k)), put: (k, v) => tx('readwrite', s => s.put(v, k)), del: k => tx('readwrite', s => s.delete(k)), keys: () => tx('readonly', s => s.getAllKeys()) };
})();
const urlCache = {};
async function photoURL(id){ if (urlCache[id]) return urlCache[id]; const b = await idb.get(id).catch(() => null); return b ? (urlCache[id] = URL.createObjectURL(b)) : ''; }
function fillPhotos(root){   // 이 기기에 있으면 그대로, 없으면 서버에 올라간 사진을 불러와요
  root.querySelectorAll('img[data-pid]').forEach(async im => {
    const pid = im.dataset.pid, own = im.dataset.own || (sbUser && im.closest('#rwBody') ? sbUser.id : '');
    const u = await photoURL(pid) || (own && SB_URL ? `${SB_URL}/storage/v1/object/public/photos/${own}/rv/${pid}.jpg` : '');
    if (!u){ im.closest('[data-phw]')?.remove(); return; }
    im.onerror = () => im.closest('[data-phw]')?.remove(); im.src = u;
  });
}
async function gcPhotos(){
  const used = new Set([...reviews.flatMap(r => r.photos || []), ...(draft?.photos || []), ...lib.map(b => b.spine?.id).filter(Boolean)]);   // 책등 사진도 지우지 않아요
  try { for (const k of await idb.keys()) if (!used.has(k)) idb.del(k); } catch {}
}
async function shrink(file){
  let img;
  try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { img = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = URL.createObjectURL(file); }); }
  const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise(ok => c.toBlob(ok, 'image/jpeg', .85));
}
function packReviews(arr){ return arr.map(r => [r.id, r.isbn, r.book?.title || '', (r.book?.authors || [])[0] || '', r.title, r.body.slice(0, 1500), r.rating || 0, r.vis, r.at]); }
function unpackReviews(a){
  return (Array.isArray(a) ? a : []).filter(x => Array.isArray(x) && x[0]).slice(0, 20).map(x => ({
    id: String(x[0]).slice(0, 20), isbn: /^\d{13}$/.test(x[1]) ? x[1] : '', book: { title: String(x[2] || '').slice(0, 120), authors: x[3] ? [String(x[3]).slice(0, 60)] : [] },
    title: String(x[4] || '').slice(0, 60), body: String(x[5] || '').slice(0, 1500), rating: Math.max(0, Math.min(5, Math.round(+x[6] || 0))),
    vis: x[7] === 'friends' ? 'friends' : 'all', at: +x[8] || Date.now(), photos: [], status: 'pub' }));
}
async function encTok(obj){
  const raw = new TextEncoder().encode(JSON.stringify(obj));
  try { return 'z' + b64u(await pipeBytes(raw, new CompressionStream('deflate-raw'))); } catch { return 'j' + b64u(raw); }
}
async function decTok(tok){
  const bytes = unb64u(tok.slice(1));
  return JSON.parse(new TextDecoder().decode(tok[0] === 'z' ? await pipeBytes(bytes, new DecompressionStream('deflate-raw')) : bytes));
}
/* 서버 피드: 친구 글 · 전체 공개 글 · 내 글의 좋아요·댓글 수 (10_reviews_cloud.sql) */
let feed = store.get('feed', { friends: [], all: [], mine: {}, at: 0 }), feedLoading = null, postCmts = {};
function loadGuestFeed(force){   // 로그인 전: 전체 공개 독후감의 앞부분만 (전문 · 좋아요 · 댓글은 로그인 뒤)
  if (!sb && !sbUser){ if (!loadGuestFeed.w){ loadGuestFeed.w = 1; setTimeout(() => { loadGuestFeed.w = 0; if (['reviews', 'rpost'].includes(view)) view === 'reviews' ? renderReviews() : renderPost(); }, 800); } return null; }   // 서버 연결 전이면 잠시 뒤 다시
  if (sbUser || feedLoading || (!force && Date.now() - (feed.gat || 0) < 120e3)) return feedLoading;
  feedLoading = (async () => {
    const { data, error } = await sb.rpc('seo_reviews', { p_limit: 60 }); if (error) return;
    feed.guest = (data || []).map(r => ({ id: r.id, key: `g:${r.owner}:${r.id}`, owner: r.owner, writer: r.nick || '꽂다 회원', title: r.title, body: (r.excerpt || '') + '…', chars: r.chars,
      book: r.book, isbn: r.book?.isbn, rating: r.rating, status: 'pub', vis: 'all', photos: [], preview: true, likesN: r.likes, cmtsN: 0, at: Date.parse(r.at) }));
    feed.gat = Date.now();
    if (view === 'reviews') renderReviews(); else if (view === 'rpost') renderPost();
  })().catch(() => {}).finally(() => { feedLoading = null; });
  return feedLoading;
}
function askLogin(what){   // 로그인이 필요한 동작을 누르면
  sheet(`<h3>${esc(what)} 로그인이 필요해요</h3><p style="margin:0;color:var(--mute);font-size:15px;line-height:1.6">카카오 · 구글로 10초면 시작해요. 꽂아 둔 책은 그대로 계정에 옮겨져요.</p>
    <div class="acts"><button class="sbtn ghostb" data-x>나중에 할게요</button><a class="sbtn" href="#login" id="alGo" style="display:flex;align-items:center;justify-content:center">로그인 · 가입하기</a></div>`,
    s => s.querySelector('#alGo').addEventListener('click', () => closeSheet()));
}
function loadFeed(force){
  if (!sbUser) return loadGuestFeed(force);
  if (feedLoading || (!force && Date.now() - (feed.at || 0) < 60e3)) return feedLoading;
  feedLoading = (async () => {
    const [fr, al, mi] = await Promise.all(['friends', 'all', 'mine'].map(k => sb.rpc('review_feed', { p_kind: k, p_limit: k === 'mine' ? 200 : 60 })));
    if (fr.error || al.error) return;
    const mapP = (rows, friend) => (rows || []).filter(r => r.data).map(r => ({ ...r.data, id: r.id, key: `c:${r.author}:${r.id}`, owner: r.author, writer: r.nick || '알 수 없음', code: r.author,
      cloud: true, friend, likesN: r.likes, cmtsN: r.comments, liked: r.liked, at: r.data.at || Date.parse(r.at) }));
    feed = { friends: mapP(fr.data, true), all: mapP(al.data, false), mine: Object.fromEntries((mi.data || []).map(r => [r.id, { likesN: r.likes, cmtsN: r.comments, liked: r.liked }])), at: Date.now() };
    store.set('feed', feed);
    if (view === 'reviews') renderReviews(); else if (view === 'rpost') renderPost();
  })().catch(() => {}).finally(() => { feedLoading = null; });
  return feedLoading;
}
const cloudFeedPosts = () => { const m = new Map(); for (const p of [...feed.friends, ...feed.all]) if (!m.has(p.key)) m.set(p.key, p); return [...m.values()]; };
function allPosts(){
  const out = reviews.map(r => ({ ...r, key: 'm:' + r.id, mine: true, writer: profile?.nick || '나', code: myCode, owner: sbUser?.id,
    ...(sbUser && feed.mine?.[r.id] && r.status === 'pub' ? { cloud: true, ...feed.mine[r.id] } : {}) }));
  if (sbUser) out.push(...cloudFeedPosts()); else out.push(...(feed.guest || []));
  const seen = new Set();
  for (const f of friends) for (const r of (f.reviews || [])){ const k = f.code + ':' + r.id; seen.add(k); out.push({ ...r, key: 'f:' + k, friend: true, writer: f.nick, code: f.code }); }
  for (const x of sharedRevs){ const k = x.code + ':' + x.id; if (!seen.has(k) && x.code !== myCode) out.push({ ...x, key: 's:' + k, writer: x.nick }); }
  return out;
}
const postBy = key => allPosts().find(p => p.key === key) || Object.values(bookRevs).flatMap(c => c.list || []).find(p => p.key === key);
const readMin = b => Math.max(1, Math.round(plain(b).length / 500));
const shortDate = t => {   // 올린 시각: 방금 · n분 전 · n시간 전 · 어제 · n일 전 · 날짜
  const d = new Date(t), n = new Date(), m = Math.floor((n - d) / 60e3);
  if (!(m >= 0)) return `${d.getMonth() + 1}월 ${d.getDate()}일`;
  if (m < 1) return '방금';
  if (m < 60) return `${m}분 전`;
  const days = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  if (days === 0) return `${Math.floor(m / 60)}시간 전`;
  if (days === 1) return '어제';
  if (days < 7) return `${days}일 전`;
  return d.getFullYear() === n.getFullYear() ? `${d.getMonth() + 1}월 ${d.getDate()}일` : `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`;
};
const avc = p => p.mine ? ['#DDE7FA', '#1D3F8F'] : avOf(p.code || p.writer);
/* 이름 옆 배지: 꽂다 운영자 · 작가 · 크리에이터 */
const postOwner = p => p.owner || (p.mine && sbUser ? sbUser.id : '');
function badgeHTML(id){
  const b = id && PC[id]; if (!b) return '';
  const staff = b.badge === 'staff' || b.is_official ? '<span class="nbadge staff">꽂다 운영자</span>' : '';
  const note = (b.badge_note || '').trim(), short = note && [...note].length <= 6 && !/[『』]/.test(note);   // 짧은 문구만 배지에, 긴 설명(『책』 작가)은 눌렀을 때 설명으로
  const author = b.badge === 'author' ? `<span class="nbadge author" title="${esc(note || '작가')}">${esc(short ? note : '작가')}</span>` : '';
  const creator = b.creator_badge ? `<span class="nbadge creator" title="운영자가 부여한 크리에이터 배지">${esc(b.creator_badge)}</span>` : '';
  return staff + author + creator;
}
function needBadges(ids, redraw){   // 배지를 아직 모르는 글쓴이만 불러오고, 새로 알게 되면 다시 그려요
  if (!sbUser) return;
  const miss = [...new Set(ids)].filter(id => id && !(PC[id] && 'badge' in PC[id]));
  if (!miss.length) return;
  for (const id of miss) (PC[id] ||= {}).badge ??= undefined;
  loadProfiles(miss, false, true).then(() => { for (const id of miss) if (!('badge' in PC[id]) || PC[id].badge === undefined) PC[id].badge = PC[id].badge ?? null; if (miss.some(id => PC[id]?.badge || PC[id]?.creator_badge)) redraw(); }).catch(() => {});
}
const HEART = w => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.3-9.4C1.4 7.6 3.6 4 7.2 4c2 0 3.6 1.1 4.8 2.8C13.2 5.1 14.8 4 16.8 4c3.6 0 5.8 3.6 4.5 7.1-1.8 4.8-9.3 9.4-9.3 9.4z"/></svg>`;
const CMT = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>';

function rvItemHTML(p){
    const [bg, ink] = avc(p), liked = p.cloud ? !!p.liked : !!revLikes[p.key], nl = p.cloud ? p.likesN || 0 : liked ? 1 : 0, nc = p.cloud ? p.cmtsN || 0 : (revCmts[p.key] || []).length;
    return `<article class="rv-item"><span class="bk">『${esc(p.book?.title)}』 ${esc(authorsOf(p.book || {}))}</span>
      <button class="lnk" data-open="${esc(p.key)}"><span class="tx"><h2>${p.status === 'draft' ? '<span class="rv-draft">임시저장 · 이어 쓰기</span>' : ''}${esc(p.title || '제목 없음')}</h2><p>${esc(plain(p.body).slice(0, 200))}</p></span>
      ${p.photos?.length ? `<span data-phw><img class="rv-thumb" data-pid="${esc(p.photos[0])}"${p.owner ? ` data-own="${esc(p.owner)}"` : ''} alt=""></span>` : ''}</button>
      <div class="rv-meta">${p.cloud && p.owner && !p.mine ? `<button type="button" class="rv-who" data-prof="${esc(p.owner)}" aria-label="${esc(p.writer)} 프로필">` : ''}<span class="av3" style="background:${bg};color:${ink}">${avIn(p.mine ? sbUser?.id : p.owner, p.writer)}</span><b>${esc(p.writer)}</b>${p.cloud && p.owner && !p.mine ? '</button>' : ''}${badgeHTML(postOwner(p))}<span class="rv-when">· ${shortDate(p.at)} · ${readMin(p.body)}분 읽기${p.mine && p.vis !== 'all' ? ' · ' + visLabel(p.vis) : ''}</span>
        <span style="flex:1"></span>
        ${p.status === 'pub' ? `<button class="rv-act" data-like="${esc(p.key)}" aria-label="좋아요" aria-pressed="${liked}">${HEART(17)}${nl}</button>
        <button class="rv-act" data-open="${esc(p.key)}" aria-label="댓글 ${nc}개">${CMT}${nc}</button>` : ''}</div></article>`;
}
function renderReviews(){
  loadFeed();
  document.querySelectorAll('[data-rt]').forEach(b => b.setAttribute('aria-selected', b.dataset.rt === rvTab));
  if (rvTab === 'author') return renderAuthorFeed();
  const all = allPosts();
  const list = (rvTab === 'mine' ? all.filter(p => p.mine).sort((a, b) => (a.status === 'draft') - (b.status === 'draft') || (b.up || b.at) - (a.up || a.at))
    : rvTab === 'friends' ? all.filter(p => p.friend)
    : all.filter(p => p.status === 'pub' && p.vis === 'all')).sort((a, b) => rvTab === 'mine' ? 0 : b.at - a.at);
  const empty = { rec: sbUser ? '아직 전체 공개 독후감이 없어요.<br>첫 번째 공개 독후감을 써보세요.' : '아직 볼 수 있는 공개 독후감이 없어요.<br><small>로그인하면 다른 사람들의 공개 독후감도 볼 수 있어요.</small>',
    friends: (sbUser ? cf.friends.length : friends.length) ? '친구가 아직 독후감을 쓰지 않았어요.<br><small>친구가 전체 공개나 친구 공개로 글을 쓰면 여기에 떠요.</small>' : '아직 친구가 없어요.<br><a class="lk" href="#friends" style="color:var(--acc);font-weight:700">친구 추가하러 가기</a>',
    mine: '아직 쓴 독후감이 없어요.<br>오른쪽 위 <b>글쓰기</b>로 시작해 보세요.' }[rvTab];
  needBadges(list.map(postOwner), () => { if (view === 'reviews') renderReviews(); });
  $('rvFeed').innerHTML = list.length ? list.map(rvItemHTML).join('') : `<div class="rv-empty">${empty}</div>`;
  fillPhotos($('rvFeed'));
}
document.querySelector('.rv-tabs').addEventListener('click', e => { const b = e.target.closest('[data-rt]'); if (b){ rvTab = b.dataset.rt; if (rvTab === 'author') auFeed.at = 0; renderReviews(); } });
$('rvFeed').addEventListener('click', e => {
  const l = e.target.closest('[data-like]'); if (l){ if (postBy(l.dataset.like)?.preview) return askLogin('좋아요를 누르려면'); toggleLike(l.dataset.like); return renderReviews(); }
  const pr = e.target.closest('[data-prof]'); if (pr) return sbUser ? openProfile(pr.dataset.prof) : askLogin('프로필을 보려면');
  const o = e.target.closest('[data-open]'); if (!o) return;
  const p = postBy(o.dataset.open); if (!p) return;
  if (p.mine && p.status === 'draft'){ draft = structuredClone(reviews.find(r => r.id === p.id)); draftDirty = false; location.hash = 'rwrite'; return; }
  rpKey = p.key; rpFrom = 'reviews'; location.hash = 'rpost';
});
function toggleLike(k){
  const p = postBy(k);
  if (p?.cloud && sbUser){
    const on = !p.liked, objs = postObjs(p);
    const set = v => objs.forEach(o => { if (o){ o.liked = v; o.likesN = Math.max(0, (o.likesN || 0) + (v ? 1 : -1)); } });
    set(on); store.set('feed', feed);
    (on ? sb.from('review_likes').insert({ author: p.owner, review_id: p.id }) : sb.from('review_likes').delete().eq('author', p.owner).eq('review_id', p.id).eq('user_id', sbUser.id))
      .then(({ error }) => { if (error){ set(!on); store.set('feed', feed); toast('좋아요를 저장하지 못했어요'); if (view === 'reviews') renderReviews(); else if (view === 'rpost') renderPost(); } });
    return;
  }
  if (revLikes[k]) delete revLikes[k]; else revLikes[k] = true; store.set('revLikes', revLikes);
}
async function loadCmts(p){
  if (postCmts[p.key]?.loading) return; (postCmts[p.key] ||= {}).loading = true;
  const { data, error } = await sb.from('review_comments').select('id,user_id,body,created_at').eq('author', p.owner).eq('review_id', p.id).order('created_at');
  if (!error){ await loadProfiles(data.map(c => c.user_id)).catch(() => {}); postCmts[p.key] = { at: Date.now(), list: data }; }
  else postCmts[p.key] = { at: Date.now(), list: postCmts[p.key]?.list || [] };
  if (view === 'rpost' && rpKey === p.key) renderPost();
}
$('rvNew').addEventListener('click', () => { draft = null; });

/* 쓰기 */
const pickBook = b => ({ title: b.title, authors: b.authors || [], publisher: b.publisher || '', cover: b.cover || '' });
function newDraft(){
  const b = defaultLibBook();
  return { id: Date.now().toString(36), isbn: b?.isbn || '', book: b ? pickBook(b) : null, title: '', body: '', rating: 0, photos: [], vis: 'all', status: 'draft', at: Date.now(), up: Date.now() };
}
function renderWrite(){
  if (!draft){ draft = newDraft(); draftDirty = false; }
  setTimeout(rwCountDraw, 0);
  const pub = reviews.some(r => r.id === draft.id && r.status === 'pub');
  $('rwHead').textContent = pub ? '독후감 고치기' : '독후감 쓰기';
  $('rwSave').classList.toggle('hide', pub);
  $('rwPub').textContent = pub ? '저장' : '발행';
  $('rwTitle').value = draft.title; setEditor(parseBody(draft.body, draft.photos));
  drawWriteBook(); drawStars(); drawPhotos(); $('rwVis').innerHTML = visIcon + visLabel(draft.vis);
  $('rwStyle').classList.add('hide'); $('rwAa').setAttribute('aria-pressed', false); $('rwSave').textContent = '임시저장';
  setTimeout(pubReady);
}
const visIcon = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#334155" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>';
function spine(b){ const [bg] = palOf(b || {}); return `<span class="sp" style="background:${bg}">${b?.cover ? `<img src="${esc(b.cover)}" alt="" referrerpolicy="no-referrer">` : ''}</span>`; }
function drawWriteBook(){
  const b = draft.book;
  $('rwBook').innerHTML = `${spine(b && { ...b, isbn: draft.isbn })}<span class="tx"><small>어떤 책에 대한 글인가요?</small><b>${b ? esc(b.title + (authorsOf(b) ? ' · ' + authorsOf(b) : '')) : '책을 골라 주세요'}</b></span><em>${b ? '바꾸기' : '고르기'}</em>`;
}
function drawStars(){
  $('rwStars').innerHTML = [1, 2, 3, 4, 5].map(n => `<button role="radio" class="${n <= draft.rating ? 'on' : ''}" aria-checked="${n === draft.rating}" aria-label="${n}점" data-star="${n}"><svg width="24" height="24" viewBox="0 0 24 24" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg></button>`).join('');
}
const dTouch = () => { draftDirty = true; draft.up = Date.now(); $('rwSave').textContent = '임시저장'; };
$('rwTitle').addEventListener('input', e => { draft.title = e.target.value; dTouch(); });
$('rwStars').addEventListener('click', e => { const b = e.target.closest('[data-star]'); if (!b) return; const n = +b.dataset.star; draft.rating = draft.rating === n ? 0 : n; dTouch(); drawStars(); });
$('rwVis').addEventListener('click', () => { const i = VIS.findIndex(x => x[0] === draft.vis); draft.vis = VIS[(i + 1) % 3][0]; dTouch(); $('rwVis').innerHTML = visIcon + visLabel(draft.vis); toast({ all: '전체 공개: 친구와 공유 링크로 볼 수 있어요', friends: '친구만: 친구 초대 링크로만 전해져요', me: '나만 보기: 이 기기에서만 보여요' }[draft.vis]); });
$('rwBook').addEventListener('click', () => {   // 서재에 없는 책도 검색해서 고를 수 있어요 (서재에는 꽂지 않아요)
  const mine = [...lib].sort((a, b) => (b.touched || b.addedAt || 0) - (a.touched || a.addedAt || 0));
  if (current && !findBook(current.isbn)) mine.unshift(current);
  let found = [], state = '';
  const row = (b, k) => `<div class="rpk-row" data-pick="${k}"><span class="rpk-cv" style="background:${palOf(b)[0]}">${b.cover ? `<img src="${esc(b.cover)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</span><span class="rpk-tx">${esc(b.title)}<br><small>${esc(authorsOf(b))}</small></span><small>${esc(k[0] === 'm' ? badgeOf(b.status) : '검색')}</small></div>`;
  const pick = b => { draft.isbn = b.isbn; draft.book = pickBook(b); dTouch(); closeSheet(); drawWriteBook(); };
  const draw = (sh, q = '') => {
    sh.querySelector('#rpkList').innerHTML = (state ? `<p class="empty" style="margin:8px 0">${esc(state)}</p>` : found.length ? `<h4 class="sh-h">찾은 책</h4><div class="fbooks">${found.map((b, i) => row(b, 'f' + i)).join('')}</div>` : '')
      + (mine.length ? `<h4 class="sh-h">내 서재</h4><div class="fbooks">${mine.map((b, i) => row(b, 'm' + i)).join('')}</div>` : found.length || state ? '' : '<p class="empty" style="margin:8px 0">서재에 없는 책도 괜찮아요. 제목이나 지은이로 찾아 주세요</p>');
  };
  sheet(`<h3>어떤 책에 대한 글인가요?</h3>
    <form id="rpkForm" class="inrow"><input class="inp" id="rpkQ" placeholder="제목, 지은이 또는 ISBN으로 찾기" aria-label="책 찾기" autocomplete="off"><button class="sbtn">찾기</button></form>
    <div id="rpkList"></div><div class="acts"><button class="sbtn ghostb" data-x>닫기</button></div>`, sh => {
    draw(sh);
    if (!mine.length) sh.querySelector('#rpkQ').focus();
    sh.querySelector('#rpkForm').addEventListener('submit', async e => {
      e.preventDefault(); const q = sh.querySelector('#rpkQ').value.trim(); if (!q) return;
      state = '찾는 중…'; draw(sh);
      const isbn = normalize(q);
      try { found = isbn ? [(await lookup(isbn)).book].filter(Boolean).map(b => ({ ...b, isbn })) : await searchText(q); } catch { found = []; }
      state = found.length ? '' : '책을 못 찾았어요. 검색어를 바꿔 보세요'; draw(sh);
    });
    sh.querySelector('#rpkList').addEventListener('click', e => { const d = e.target.closest('[data-pick]'); if (!d) return; const k = d.dataset.pick; pick(k[0] === 'm' ? mine[+k.slice(1)] : found[+k.slice(1)]); });
  });
});
/* ---------- 독후감 에디터 (보이는 그대로 편집) ----------
   저장 형식은 기존과 같은 한 줄 단위 텍스트예요.
   문단: 글자 · **굵게** · [[c:red,f:serif,s:lg|꾸민 글자]]   인용구: "> 문장"
   책 속 문장: "| 문장 ·p.12"(형광펜) / "|~ 문장 ·p.12"(형광펜 없이)   사진: "[사진 N] 설명" */
const STY = {
  c: { red: ['빨강', '#D92D20'], orange: ['주황', '#E8590C'], green: ['초록', '#2F9E44'], blue: ['파랑', '#2A56C6'], purple: ['보라', '#7048E8'], gray: ['회색', '#868E96'] },
  f: { serif: ['명조', "'Noto Serif KR',serif"], pen: ['손글씨', "'Nanum Pen Script',cursive"], round: ['둥근', "'Gowun Dodum',sans-serif"] },
  s: { sm: ['작게', .875], lg: ['크게', 1.25], xl: ['아주 크게', 1.55] }
};
let fontsOn = false;
function ensureFonts(){
  if (fontsOn) return; fontsOn = true;
  const l = document.createElement('link'); l.rel = 'stylesheet';
  l.href = 'https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@400;700&family=Nanum+Pen+Script&family=Gowun+Dodum&display=swap';
  document.head.appendChild(l);
}
function parseInline(str){
  const runs = [], st = []; let b = false, buf = '';
  const push = () => { if (buf){ runs.push({ x: buf, b, ...Object.assign({}, ...st) }); buf = ''; } };
  for (let i = 0; i < str.length;){
    if (str.startsWith('**', i)){ push(); b = !b; i += 2; continue; }
    if (str.startsWith('[[', i)){
      const j = str.indexOf('|', i), spec = j > 0 ? str.slice(i + 2, j) : '';
      if (/^[cfs]:[a-z]+(,[cfs]:[a-z]+)*$/.test(spec)){
        push(); const o = {}; for (const kv of spec.split(',')){ const [k, v] = kv.split(':'); if (STY[k][v]) o[k] = v; }
        st.push(o); i = j + 1; continue;
      }
    }
    if (st.length && str.startsWith(']]', i)){ push(); st.pop(); i += 2; continue; }
    buf += str[i++];
  }
  push(); return runs;
}
const sameRun = (a, b) => !!a.b === !!b.b && a.c === b.c && a.f === b.f && a.s === b.s;
function mergeRuns(runs){
  const out = [];
  for (const r of runs){ if (!r.x) continue; const l = out[out.length - 1]; if (l && sameRun(l, r) && !r.pend && !l.pend) l.x += r.x; else out.push({ ...r }); }
  return out;
}
function runsMarkup(runs){
  return mergeRuns(runs).map(r => {
    let t = r.x.replace(/​/g, ''); if (!t) return '';
    const spec = ['c', 'f', 's'].filter(k => r[k]).map(k => `${k}:${r[k]}`).join(',');
    if (spec) t = `[[${spec}|${t}]]`;
    return r.b ? `**${t}**` : t;
  }).join('');
}
function runStyle(r){
  const css = [];
  if (r.c) css.push(`color:${STY.c[r.c][1]}`);
  if (r.f) css.push(`font-family:${STY.f[r.f][1]}`);
  const k = (r.s ? STY.s[r.s][1] : 1) * (r.f === 'pen' ? 1.3 : 1);
  if (k !== 1) css.push(`font-size:${k}em`);
  return css.join(';');
}
function runsHTML(runs){
  return mergeRuns(runs).map(r => {
    let h = esc(r.x); const css = runStyle(r);
    if (css || r.pend) h = `<span${r.c ? ` data-c="${r.c}"` : ''}${r.f ? ` data-f="${r.f}"` : ''}${r.s ? ` data-s="${r.s}"` : ''}${r.pend ? ' data-pend' : ''}${css ? ` style="${css}"` : ''}>${h}</span>`;
    return r.b ? `<b>${h}</b>` : h;
  }).join('');
}
function parseBody(body, photos = []){
  const out = [], used = new Set();
  for (const ln of (body || '').split('\n')){
    let m;
    if ((m = ln.match(/^\[사진 (\d+)\]\s*(.*)$/))){ const pid = photos[+m[1] - 1]; if (pid && !used.has(pid)){ used.add(pid); out.push({ t: 'img', pid, cap: m[2].trim() }); } continue; }
    if ((m = ln.match(/^>\s?(.*)$/))){ out.push({ t: 'q', runs: parseInline(m[1]) }); continue; }
    if ((m = ln.match(/^\|(~)?\s?(.*?)(?:\s*·p\.(\d+))?$/))){ out.push({ t: 'ul', x: m[2], pg: m[3] || '', hl: !m[1] }); continue; }
    out.push({ t: 'p', runs: parseInline(ln) });
  }
  photos.forEach(pid => { if (!used.has(pid)) out.push({ t: 'img', pid, cap: '' }); });
  return out;
}
function blocksMarkup(blocks){
  const photos = [], lines = blocks.map(k => {
    if (k.t === 'img'){ photos.push(k.pid); return `[사진 ${photos.length}]${k.cap ? ' ' + k.cap.replace(/\n/g, ' ') : ''}`; }
    if (k.t === 'ul') return `|${k.hl ? '' : '~'} ${k.x}${k.pg ? ' ·p.' + k.pg : ''}`;
    if (k.t === 'q') return '> ' + runsMarkup(k.runs);
    return runsMarkup(k.runs);
  });
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  return { body: lines.join('\n'), photos };
}
const plain = b => (b || '').replace(/^\[사진 \d+\].*$/gm, '').replace(/^(>|\|~?) ?/gm, '').replace(/·p\.\d+/g, '').replace(/\[\[[cfs]:[a-z,:]+\|/g, '').replace(/\]\]/g, '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();

/* 보기 화면 */
function bodyHTML(p){
  if (/\[\[[cfs]:/.test(p.body || '')) ensureFonts();
  const out = [], para = [];
  const flush = () => { if (para.length) out.push(`<p class="rp-p">${para.join('<br>')}</p>`); para.length = 0; };
  for (const k of parseBody(p.body, p.photos || [])){
    if (k.t === 'p'){ const h = runsHTML(k.runs); if (h.trim()) para.push(h); else flush(); continue; }
    flush();
    if (k.t === 'q') out.push(`<p class="rp-q">${runsHTML(k.runs)}</p>`);
    else if (k.t === 'ul') out.push(`<blockquote class="rp-ul${k.hl ? ' hl' : ''}"><span>${esc(k.x)}</span>${k.pg ? `<small>p.${k.pg}</small>` : ''}</blockquote>`);
    else out.push(`<figure class="rp-fig" data-phw><img data-pid="${esc(k.pid)}"${p.owner ? ` data-own="${esc(p.owner)}"` : ''} alt="${esc(k.cap || '첨부 사진')}">${k.cap ? `<figcaption>${esc(k.cap)}</figcaption>` : ''}</figure>`);
  }
  flush();
  return out.join('');
}

/* 편집 화면 */
const ED = () => $('rwBody');
const isWidget = n => n?.nodeType === 1 && (n.classList.contains('ed-ul') || n.classList.contains('ed-fig'));
function blockEl(k){
  if (k.t === 'ul') return `<div class="ed-ul${k.hl ? ' hl' : ''}" contenteditable="false" data-x="${esc(k.x)}" data-pg="${esc(k.pg)}"><span>${esc(k.x)}</span>${k.pg ? `<small>p.${esc(k.pg)}</small>` : ''}<em>탭해서 고치기</em></div>`;
  if (k.t === 'img') return `<figure class="ed-fig" contenteditable="false" data-pid="${esc(k.pid)}" data-cap="${esc(k.cap)}"><img data-pid="${esc(k.pid)}" alt=""><figcaption class="${k.cap ? '' : 'ph'}">${esc(k.cap || '사진 설명 쓰기 · 탭해서 고치기')}</figcaption></figure>`;
  const h = runsHTML(k.runs);
  return `<p${k.t === 'q' ? ' class="ed-q"' : ''}>${h || '<br>'}</p>`;
}
function setEditor(blocks){
  if (!blocks.length || isWidgetBlock(blocks[blocks.length - 1])) blocks.push({ t: 'p', runs: [] });
  ED().innerHTML = blocks.map(blockEl).join('');
  fillPhotos(ED()); edEmpty();
  if (blocks.some(k => k.runs?.some(r => r.f))) ensureFonts();
}
const isWidgetBlock = k => k.t === 'ul' || k.t === 'img';
function collect(n, a, out){
  if (n.nodeType === 3){ const x = n.nodeValue.replace(/​/g, ''); if (x) out.push({ x, ...a }); return out; }
  if (n.nodeType !== 1) return out;
  if (n.tagName === 'BR'){ out.push({ br: 1 }); return out; }
  if (isWidget(n)) return out;
  const b = { ...a };
  if (/^(B|STRONG)$/.test(n.tagName)) b.b = true;
  for (const k of ['c', 'f', 's']) if (n.dataset?.[k] && STY[k][n.dataset[k]]) b[k] = n.dataset[k];
  const blockish = /^(P|DIV|LI|H\d|BLOCKQUOTE)$/.test(n.tagName);
  for (const c of n.childNodes) collect(c, b, out);
  if (blockish) out.push({ br: 1 });
  return out;
}
function splitLines(items){
  while (items.length && items[items.length - 1].br) items.pop();
  const lines = [[]];
  for (const it of items){ if (it.br) lines.push([]); else lines[lines.length - 1].push(it); }
  return lines;
}
function readEditor(){
  const blocks = []; let loose = null;
  const flush = () => { if (loose){ splitLines(loose).forEach(runs => blocks.push({ t: 'p', runs })); loose = null; } };
  for (const n of ED().childNodes){
    if (isWidget(n)){
      flush();
      if (n.classList.contains('ed-ul')) blocks.push({ t: 'ul', x: n.dataset.x || '', pg: n.dataset.pg || '', hl: n.classList.contains('hl') });
      else blocks.push({ t: 'img', pid: n.dataset.pid, cap: n.dataset.cap || '' });
      continue;
    }
    if (n.nodeType === 1 && /^(P|DIV|LI|H\d|BLOCKQUOTE)$/.test(n.tagName)){
      flush(); const q = n.classList.contains('ed-q');
      const items = []; for (const c of n.childNodes) collect(c, {}, items);
      splitLines(items).forEach(runs => blocks.push({ t: q ? 'q' : 'p', runs }));
      continue;
    }
    collect(n, {}, (loose ||= []));
  }
  flush(); return blocks;
}
function edEmpty(){ const e = ED(); e.classList.toggle('empty', !e.textContent.replace(/​/g, '').trim() && !e.querySelector('.ed-ul,.ed-fig')); }
function syncEditor(){
  const { body, photos } = blocksMarkup(readEditor());
  draft.body = body; draft.photos = photos; dTouch(); edEmpty(); drawPhotos(); rwCountDraw();
}
const revChars = body => { const t = plain(body || '').replace(/[\r\n]/g, ''); return { n: [...t].length, ns: [...t.replace(/\s/g, '')].length }; };
function rwCountDraw(){   // 서평 글자 수: 1,000자 기준 (학교 졸업 독서)
  const el = $('rwCount'); if (!el || !draft) return;
  const goal = 1000, { n, ns } = revChars(draft.body), ok = n >= goal;
  el.innerHTML = `<span class="rc-n"><b class="${ok ? 'ok' : ''}">${n.toLocaleString('ko-KR')}</b> / ${goal.toLocaleString('ko-KR')}자</span><small>공백 포함 · 공백 빼면 ${ns.toLocaleString('ko-KR')}자</small>${ok ? '<span class="rc-ok">서평 기준을 넘었어요</span>' : `<span class="rc-left">${(goal - n).toLocaleString('ko-KR')}자 더 쓰면 서평 기준이에요</span>`}<i class="rc-bar"><i style="width:${Math.min(100, n / goal * 100)}%"></i></i>`;
}
/* 선택 영역 ↔ (블록 번호, 글자 위치) */
let edRange = null;
document.addEventListener('selectionchange', () => {
  const s = getSelection(); if (!s.rangeCount) return;
  const r = s.getRangeAt(0); if (ED().contains(r.startContainer) && ED().contains(r.endContainer)) edRange = r.cloneRange();
});
const topBlock = n => { const ed = ED(); while (n && n.parentNode !== ed) n = n.parentNode; return n; };
function offIn(block, node, off){ const r = document.createRange(); r.setStart(block, 0); r.setEnd(node, off); return r.toString().replace(/​/g, '').length; }
function edSel(){
  const s = getSelection();
  let r = s.rangeCount ? s.getRangeAt(0) : null;
  if (!r || !ED().contains(r.startContainer)) r = edRange;
  if (!r || !ED().contains(r.startContainer)) return null;
  const kids = [...ED().childNodes];
  let sb = topBlock(r.startContainer), eb = topBlock(r.endContainer);
  if (r.startContainer === ED()){ sb = kids[Math.min(r.startOffset, kids.length - 1)]; }
  if (r.endContainer === ED()){ eb = kids[Math.max(0, Math.min(r.endOffset, kids.length) - 1)]; }
  const si = kids.indexOf(sb), ei = kids.indexOf(eb);
  if (si < 0 || ei < 0) return null;
  const so = r.startContainer === ED() ? 0 : offIn(sb, r.startContainer, r.startOffset);
  const eo = r.endContainer === ED() ? (eb.textContent || '').replace(/​/g, '').length : offIn(eb, r.endContainer, r.endOffset);
  return { si, so, ei, eo, collapsed: r.collapsed };
}
function placeCaret(bi, off, endOff){
  const kids = [...ED().childNodes], b = kids[bi]; if (!b) return;
  const find = (target) => {
    const w = document.createTreeWalker(b, NodeFilter.SHOW_TEXT); let n, pos = 0, last = null;
    while ((n = w.nextNode())){ const len = n.nodeValue.replace(/​/g, '').length; last = n;
      if (pos + len >= target){ let k = 0, c = 0; while (c < target - pos && k < n.nodeValue.length){ if (n.nodeValue[k] !== '​') c++; k++; } return [n, k]; }
      pos += len; }
    return last ? [last, last.nodeValue.length] : [b, 0];
  };
  const r = document.createRange(), [n1, o1] = find(off); r.setStart(n1, o1);
  if (endOff != null && endOff !== off){ const [n2, o2] = find(endOff); r.setEnd(n2, o2); } else r.collapse(true);
  const s = getSelection(); s.removeAllRanges(); s.addRange(r); edRange = r.cloneRange();
}
function sliceRuns(runs, a, b, fn){
  const out = []; let pos = 0;
  for (const r of runs){
    const s = pos, e = pos + r.x.length; pos = e;
    if (e <= a || s >= b){ out.push(r); continue; }
    if (a > s) out.push({ ...r, x: r.x.slice(0, a - s) });
    out.push(fn({ ...r, x: r.x.slice(Math.max(a, s) - s, Math.min(b, e) - s) }));
    if (b < e) out.push({ ...r, x: r.x.slice(b - s) });
  }
  return out;
}
const runsLen = runs => runs.reduce((n, r) => n + r.x.length, 0);
function styleAt(){
  const sel = edSel(); if (!sel) return {};
  const k = readEditor()[sel.si]; if (!k?.runs) return {};
  let pos = 0, at = Math.max(0, sel.so - (sel.collapsed ? 1 : 0));
  for (const r of k.runs){ if (at < pos + r.x.length) return r; pos += r.x.length; }
  return k.runs[k.runs.length - 1] || {};
}
function applyStyle(prop, val){
  const sel = edSel(); if (!sel) return toast('글을 쓰는 자리를 먼저 눌러 주세요');
  const blocks = readEditor();
  const ranges = [];
  for (let i = sel.si; i <= sel.ei; i++){ const k = blocks[i]; if (!k?.runs) continue; ranges.push([k, i === sel.si ? sel.so : 0, i === sel.ei ? sel.eo : runsLen(k.runs)]); }
  if (!ranges.length) return;
  if (prop === 'b' && val == null){   // 굵게는 전부 굵으면 풀고, 아니면 굵게
    let all = true; for (const [k, a, b] of ranges) sliceRuns(k.runs, a, b, r => { if (!r.b) all = false; return r; });
    val = sel.collapsed ? !styleAt().b : !all;
  }
  if (sel.collapsed){
    const [k, a] = ranges[0], base = styleAt();
    const pend = { x: '​', b: base.b, c: base.c, f: base.f, s: base.s, pend: true, [prop]: val || undefined };
    let pos = 0, out = [], done = false;
    for (const r of k.runs){ const s = pos, e = pos + r.x.length; pos = e;
      if (!done && a >= s && a <= e && a < e){ out.push({ ...r, x: r.x.slice(0, a - s) }, pend, { ...r, x: r.x.slice(a - s) }); done = true; }
      else out.push(r); }
    if (!done) out.push(pend);
    k.runs = out;
  } else for (const [k, a, b] of ranges) k.runs = sliceRuns(k.runs, a, b, r => ({ ...r, [prop]: val || undefined }));
  setEditor(blocks);
  if (sel.collapsed){
    const sp = ED().querySelector('[data-pend]');
    if (sp){ const t = sp.firstChild; const r = document.createRange(); r.setStart(t, t.nodeValue.length); r.collapse(true); const s = getSelection(); s.removeAllRanges(); s.addRange(r); edRange = r.cloneRange(); sp.removeAttribute('data-pend'); }
  } else if (sel.si === sel.ei) placeCaret(sel.si, sel.so, sel.eo);
  else placeCaret(sel.ei, sel.eo);
  ED().focus({ preventScroll: true }); syncEditor(); drawStylePanel();
}
function curBlockIndex(){ const sel = edSel(); return sel ? sel.ei : ED().childNodes.length - 1; }
function insertBlocks(newBlocks){
  const blocks = readEditor(), i = Math.min(curBlockIndex(), blocks.length - 1), cur = blocks[i];
  const emptyCur = cur && cur.runs && !runsLen(cur.runs);
  blocks.splice(emptyCur ? i : i + 1, emptyCur ? 1 : 0, ...newBlocks);
  const after = (emptyCur ? i : i + 1) + newBlocks.length;
  if (!blocks[after] || isWidgetBlock(blocks[after])) blocks.splice(after, 0, { t: 'p', runs: [] });
  setEditor(blocks); ED().focus({ preventScroll: true }); placeCaret(after, 0); syncEditor(); keepCaret();
}
function toggleQuote(){
  const sel = edSel(), blocks = readEditor();
  const a = sel ? sel.si : blocks.length - 1, b = sel ? sel.ei : a;
  const tgt = blocks.slice(a, b + 1).filter(k => k.runs);
  if (!tgt.length) return;
  const to = tgt.every(k => k.t === 'q') ? 'p' : 'q';
  tgt.forEach(k => k.t = to);
  setEditor(blocks); ED().focus({ preventScroll: true });
  if (sel) placeCaret(sel.ei, sel.eo); syncEditor();
}
/* 커서가 위쪽 바나 아래 도구 막대·키보드에 가리지 않게 */
let caretRaf = 0;
function keepCaret(){
  cancelAnimationFrame(caretRaf);
  caretRaf = requestAnimationFrame(() => {
    if (view !== 'rwrite' || !ED().contains(document.activeElement) && document.activeElement !== ED()) return;
    const s = getSelection(); if (!s.rangeCount) return;
    const r = s.getRangeAt(0).cloneRange(); r.collapse(false);
    let rc = r.getClientRects()[0];
    if (!rc || !rc.height){ const b = topBlock(r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentNode) || ED(); rc = b.getBoundingClientRect(); }
    const vv = window.visualViewport, visTop = vv ? vv.offsetTop : 0, visBot = vv ? vv.offsetTop + vv.height : innerHeight;
    const barB = $('v-rwrite').querySelector('.rv-bar').getBoundingClientRect().bottom;
    const toolT = Math.min($('v-rwrite').querySelector('.rw-tools').getBoundingClientRect().top, $('rwStyle').classList.contains('hide') ? 1e9 : $('rwStyle').getBoundingClientRect().top);
    const top = rc.top, bot = Math.max(rc.bottom, rc.top + 28), lo = Math.min(visBot, toolT) - 16, hi = Math.max(visTop, barB) + 12;
    if (bot > lo) scrollBy(0, bot - lo); else if (top < hi) scrollBy(0, top - hi);
  });
}
const edEl = ED();
['click', 'keyup', 'focus'].forEach(ev => edEl.addEventListener(ev, () => { keepCaret(); drawStylePanel(); }));
window.visualViewport?.addEventListener('resize', keepCaret);
edEl.addEventListener('input', () => { syncEditor(); keepCaret(); });
edEl.addEventListener('paste', e => {
  e.preventDefault();
  const t = (e.clipboardData || window.clipboardData).getData('text/plain'); if (!t) return;
  document.execCommand('insertText', false, t.replace(/\r/g, ''));
});
edEl.addEventListener('keydown', e => {
  if (e.isComposing || e.keyCode === 229) return;
  const s = getSelection(); if (!s.rangeCount || !s.isCollapsed) return;
  const r = s.getRangeAt(0), b = topBlock(r.startContainer); if (!b) return;
  const atStart = offIn(b, r.startContainer, r.startOffset) === 0;
  if (e.key === 'Backspace' && atStart && isWidget(b.previousSibling)){   // 사진·책 속 문장이 실수로 지워지지 않게
    e.preventDefault();
    if (!b.textContent.replace(/​/g, '').trim() && b.nextSibling){ const i = [...ED().childNodes].indexOf(b); b.remove(); placeCaret(i, 0); syncEditor(); }
    else toast('사진·책 속 문장은 눌러서 지울 수 있어요');
    return;
  }
  if (e.key === 'Enter' && !e.shiftKey && b.classList?.contains('ed-q')){   // 인용구 다음 줄은 보통 글로
    const end = offIn(b, r.startContainer, r.startOffset) === (b.textContent || '').replace(/​/g, '').length;
    if (end){ e.preventDefault(); const p = document.createElement('p'); p.innerHTML = '<br>'; b.after(p); const i = [...ED().childNodes].indexOf(p); placeCaret(i, 0); syncEditor(); keepCaret(); }
  }
});
edEl.addEventListener('click', e => {
  const w = e.target.closest('.ed-ul,.ed-fig'); if (!w) return;
  const i = [...ED().childNodes].indexOf(w);
  if (w.classList.contains('ed-ul')) return ulSheet(i);
  figSheet(i);
});
function moveBlock(i, d){
  const blocks = readEditor(), j = i + d; if (j < 0 || j >= blocks.length) return;
  [blocks[i], blocks[j]] = [blocks[j], blocks[i]]; setEditor(blocks); syncEditor();
}
function figSheet(i){
  const k = readEditor()[i]; if (k?.t !== 'img') return;
  sheet(`<h3>사진</h3><input class="inp" id="capIn" maxlength="80" placeholder="사진 설명 (선택)" aria-label="사진 설명" value="${esc(k.cap)}" style="width:100%">
    <div class="acts" style="flex-wrap:wrap"><button class="sbtn ghostb" id="figUp">위로</button><button class="sbtn ghostb" id="figDn">아래로</button><button class="sbtn ghostb" id="figDel" style="color:#C0392B">삭제</button><button class="sbtn" id="figOk">저장</button></div>`, s => {
    s.querySelector('#figOk').addEventListener('click', () => { const blocks = readEditor(); blocks[i].cap = s.querySelector('#capIn').value.trim(); setEditor(blocks); syncEditor(); closeSheet(); });
    s.querySelector('#figDel').addEventListener('click', () => { const blocks = readEditor(); blocks.splice(i, 1); setEditor(blocks); syncEditor(); closeSheet(); toast('사진을 뺐어요'); });
    s.querySelector('#figUp').addEventListener('click', () => { moveBlock(i, -1); closeSheet(); });
    s.querySelector('#figDn').addEventListener('click', () => { moveBlock(i, 1); closeSheet(); });
  });
}
function ulSheet(i){
  const k = i != null ? readEditor()[i] : null, hl = k ? k.hl : store.get('ulHl', true);
  sheet(`<h3>책 속 문장</h3><p style="margin:0 0 8px;color:var(--mute);font-size:14px">책에서 마음에 남은 문장을 옮겨 적어주세요.</p>
    <textarea class="inp" id="ulText" maxlength="300" placeholder="문장" aria-label="책 속 문장" style="width:100%;min-height:90px;padding:16px">${esc(k?.x || '')}</textarea>
    <input class="inp" id="ulPage" inputmode="numeric" maxlength="5" placeholder="쪽수 (선택)" aria-label="쪽수" style="margin-top:8px;width:100%" value="${esc(k?.pg || '')}">
    <label class="ulhl"><input type="checkbox" id="ulHl" ${hl ? 'checked' : ''}><span class="mk">형광펜</span> 형광펜으로 칠하기</label>
    <div class="acts">${k ? '<button class="sbtn ghostb" id="ulDel" style="color:#C0392B">삭제</button>' : '<button class="sbtn ghostb" data-x>취소</button>'}<button class="sbtn" id="ulGo">${k ? '저장' : '넣기'}</button></div>`, s => {
    if (!k) s.querySelector('#ulText').focus();
    s.querySelector('#ulDel')?.addEventListener('click', () => { const blocks = readEditor(); blocks.splice(i, 1); setEditor(blocks); syncEditor(); closeSheet(); });
    s.querySelector('#ulGo').addEventListener('click', () => {
      const x = s.querySelector('#ulText').value.replace(/\s+/g, ' ').trim(), pg = s.querySelector('#ulPage').value.replace(/\D/g, ''), on = s.querySelector('#ulHl').checked;
      if (!x) return; store.set('ulHl', on); closeSheet();
      const nk = { t: 'ul', x, pg, hl: on };
      if (k){ const blocks = readEditor(); blocks[i] = nk; setEditor(blocks); syncEditor(); }
      else insertBlocks([nk]);
    });
  });
}
/* 글꼴 · 크기 · 색 패널 */
function drawStylePanel(){
  const p = $('rwStyle'); if (p.classList.contains('hide')) return;
  const cur = styleAt();
  p.querySelectorAll('[data-st]').forEach(b => { const [k, v] = b.dataset.st.split(':'); b.setAttribute('aria-pressed', (cur[k] || '') === v); });
}
$('rwStyle').innerHTML = `<div class="row"><span>글꼴</span><div>${[['', '기본'], ...Object.entries(STY.f).map(([k, v]) => [k, v[0]])].map(([k, l]) => `<button type="button" data-st="f:${k}" style="${k ? `font-family:${STY.f[k][1]}` : ''}">${l}</button>`).join('')}</div></div>
  <div class="row"><span>크기</span><div>${[['sm', '작게'], ['', '보통'], ['lg', '크게'], ['xl', '아주 크게']].map(([k, l]) => `<button type="button" data-st="s:${k}">${l}</button>`).join('')}</div></div>
  <div class="row"><span>색</span><div class="sw">${[['', '기본', '#1E2A38'], ...Object.entries(STY.c).map(([k, v]) => [k, v[0], v[1]])].map(([k, l, c]) => `<button type="button" data-st="c:${k}" aria-label="${l}" title="${l}" style="background:${c}"></button>`).join('')}</div></div>`;
$('rwStyle').addEventListener('pointerdown', e => { if (e.target.closest('button')) e.preventDefault(); });
$('rwStyle').addEventListener('click', e => { const b = e.target.closest('[data-st]'); if (!b) return; const [k, v] = b.dataset.st.split(':'); if (k === 'f' && v) ensureFonts(); applyStyle(k, v || null); });
$('rwAa').addEventListener('pointerdown', e => e.preventDefault());
$('rwAa').addEventListener('click', () => { const p = $('rwStyle'); p.classList.toggle('hide'); $('rwAa').setAttribute('aria-pressed', !p.classList.contains('hide')); ensureFonts(); drawStylePanel(); keepCaret(); });
['rwBold', 'rwQuote', 'rwUl', 'rwPhotoBtn'].forEach(id => $(id).addEventListener('pointerdown', e => e.preventDefault()));
$('rwBold').addEventListener('click', () => applyStyle('b', null));
$('rwQuote').addEventListener('click', toggleQuote);
$('rwUl').addEventListener('click', () => ulSheet(null));
const photoCount = () => ED().querySelectorAll('.ed-fig').length;
const pickPhotos = () => { if (photoCount() >= 10) return toast('사진은 10장까지 넣을 수 있어요'); $('rwFile').click(); };
$('rwPhotoBtn').addEventListener('click', pickPhotos);
$('rwFile').addEventListener('change', async e => {
  const files = [...e.target.files].slice(0, 10 - photoCount()); e.target.value = '';
  if (!files.length) return;
  toast('사진을 넣는 중…');
  const add = [];
  for (const f of files){
    try { const blob = await shrink(f), id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); await idb.put(id, blob); add.push({ t: 'img', pid: id, cap: '' }); }
    catch { toast('사진 한 장을 읽지 못했어요'); }
  }
  if (add.length){ insertBlocks(add); toast('글 사이에 사진을 넣었어요 · 사진을 누르면 설명을 쓰거나 옮길 수 있어요'); }
});
function drawPhotos(){ $('rwPhCount').textContent = `사진 ${draft.photos.length}/10`; }

function commit(status){
  const i = reviews.findIndex(r => r.id === draft.id), was = reviews[i];
  const r = { ...structuredClone(draft), status, up: Date.now(), at: was?.status === 'pub' ? was.at : status === 'pub' ? Date.now() : draft.at };
  if (i >= 0) reviews[i] = r; else reviews.unshift(r);
  saveRevs(); draftDirty = false; return r;
}
const hasContent = d => d && (d.title.trim() || d.body.trim() || d.photos.length);
function autosaveDraft(){
  if (!draftDirty || !hasContent(draft)) return;
  const pub = reviews.some(r => r.id === draft.id && r.status === 'pub');
  if (pub) return;
  commit('draft'); toast('쓰던 글을 임시저장했어요');
}
$('rwSave').addEventListener('click', () => {
  if (!hasContent(draft)) return toast('아직 쓴 내용이 없어요');
  commit('draft'); $('rwSave').textContent = '저장됨'; toast('임시저장했어요 · 독후감 > 내 글에서 이어 쓸 수 있어요');
});
// 책 · 제목 · 본문 10자가 채워지기 전에는 '발행' 버튼을 흐리게 둬요 (눌러도 무엇이 빠졌는지 알려 줘요)
const pubReady = () => { if (!draft) return; const ok = !!draft.book && !!(draft.title || '').trim() && plain(draft.body || '').length >= 10; $('rwPub').classList.toggle('off', !ok); $('rwPub').setAttribute('aria-disabled', String(!ok)); };
$('v-rwrite').addEventListener('input', () => setTimeout(pubReady));
$('v-rwrite').addEventListener('click', () => setTimeout(pubReady));
$('rwPub').addEventListener('click', () => {
  if (!draft.book) return toast('어떤 책에 대한 글인지 골라 주세요');
  if (!draft.title.trim()) return $('rwTitle').focus(), toast('제목을 적어 주세요');
  if (plain(draft.body).length < 10) return ED().focus(), toast('내용을 10자 이상 적어 주세요');
  draft.title = draft.title.trim();
  const r = commit('pub'); rpKey = 'm:' + r.id; rpFrom = 'reviews'; rvTab = 'mine';
  const g = goalReviewDone(r);
  const ev = sbUser && r.vis === 'all' && plain(r.body).replace(/\s/g, '').length < RV_RW.min_chars && RV_RW.points > 0 ? ` · ${RV_RW.min_chars}자 넘게 쓰면 ${ptN(RV_RW.points)}를 받아요` : '';
  toast(g || (r.vis === 'me' ? '나만 보는 글로 저장했어요' : '발행했어요' + ev)); location.replace('#rpost');
});
$('rwClose').addEventListener('click', () => {
  const leave = () => { draftDirty = false; draft = null; gcPhotos(); location.hash = 'reviews'; };
  if (!draftDirty || !hasContent(draft)) return leave();
  const pub = reviews.some(r => r.id === draft.id && r.status === 'pub');
  sheet(`<h3>${pub ? '고친 내용을 버릴까요?' : '쓰던 글을 어떻게 할까요?'}</h3><div class="acts" style="flex-wrap:wrap">
    <button class="sbtn ghostb" data-x>계속 쓰기</button><button class="sbtn ghostb" id="cDrop">버리기</button>${pub ? '' : '<button class="sbtn" id="cKeep">임시저장</button>'}</div>`,
    s => { s.querySelector('#cDrop').addEventListener('click', () => { closeSheet(); leave(); });
      s.querySelector('#cKeep')?.addEventListener('click', () => { commit('draft'); closeSheet(); toast('임시저장했어요'); leave(); }); });
});

/* 보기 */
function renderPost(){
  const p = postBy(rpKey); if (!p){ location.replace('#reviews'); return; }
  const owned = p.isbn && findBook(p.isbn), [bg, ink] = avc(p), d = new Date(p.at);
  const tags = [...new Set([...(p.body || '').matchAll(/#([가-힣A-Za-z0-9_]{1,20})/g)].map(m => m[1]))];
  if (!tags.length && p.book?.authors?.[0]) tags.push(p.book.authors[0].replace(/\s/g, ''));
  const cloudC = p.cloud && sbUser, pc = postCmts[p.key];
  needBadges([postOwner(p), ...((pc?.list || []).map(c => c.user_id))], () => { if (view === 'rpost' && rpKey === p.key) renderPost(); });
  if (cloudC && (!pc || (!pc.loading && Date.now() - pc.at > 30e3))) loadCmts(p);
  const cm = cloudC ? (pc?.list || []).map(c => ({ t: c.body, at: Date.parse(c.created_at), who: c.user_id, id: c.id, del: c.user_id === sbUser.id || p.owner === sbUser.id }))
    : (revCmts[p.key] || []).map(c => ({ ...c, who: null, del: true }));
  $('rpArt').innerHTML = `<button class="rp-book" id="rpBook">${spine({ ...(owned || p.book), isbn: p.isbn })}<span class="tx"><b>${esc(p.book?.title)}</b><small>${esc([authorsOf(p.book || {}), owned?.publisher || p.book?.publisher].filter(Boolean).join(' · '))}</small></span><em class="${owned ? '' : 'no'}">${owned ? '내 서재에 있음' : '내 서재에 없음'}</em></button>
    <div style="display:flex;flex-direction:column;gap:16px"><h1>${esc(p.title)}</h1>
      <div class="rp-who"><span class="av3"${p.cloud && p.owner && !p.mine ? ` data-prof="${esc(p.owner)}" role="button" tabindex="0" aria-label="${esc(p.writer)} 프로필"` : ''} style="background:${bg};color:${ink}">${avIn(p.mine ? sbUser?.id : p.owner, p.writer)}</span><span class="tx"><b>${esc(p.writer)}${badgeHTML(postOwner(p))}</b><small>${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 · ${readMin(p.body)}분 읽기${p.mine && p.vis !== 'all' ? ' · ' + visLabel(p.vis) : ''}</small></span>
      ${p.cloud && sbUser && p.owner && p.owner !== sbUser.id ? '<button type="button" class="rp-more" data-rpmore aria-label="신고 · 차단">신고</button>' : ''}
      ${p.rating ? `<span class="st" aria-label="별점 ${p.rating}점">${'★'.repeat(p.rating)}<span style="color:#C3CDD8">${'★'.repeat(5 - p.rating)}</span></span>` : ''}</div></div>
    <div class="rp-hr"></div>
    ${bodyHTML(p)}
    ${tags.length ? `<div class="rp-tags">${tags.map(t => `<span>#${esc(t)}</span>`).join('')}</div>` : ''}
    ${p.preview ? `<div class="rp-gate"><p>앞부분만 보여요${p.chars ? ` · 전체 ${Number(p.chars).toLocaleString('ko-KR')}자` : ''}</p><button type="button" class="sbtn" data-gate>로그인하고 전체 읽기</button><small>댓글 · 좋아요도 로그인하면 남길 수 있어요</small></div>` : ''}
    <section class="rp-cm${p.preview ? ' hide' : ''}" aria-label="댓글"><h2>댓글 ${cloudC && !pc?.list ? (p.cmtsN || 0) : cm.length}</h2>
      ${cm.map((c, i) => { const nk = c.who ? nickOf(c.who) : (profile?.nick || '나'), [cb, ci] = c.who && c.who !== sbUser?.id ? avOf(PC[c.who]?.friend_code || c.who) : ['#DDE7FA', '#1D3F8F'];
        return `<div class="c"><span class="av3"${c.who && c.who !== sbUser?.id ? ` data-prof="${esc(c.who)}" role="button" tabindex="0"` : ''} style="background:${cb};color:${ci}">${avIn(c.who || sbUser?.id, nk)}</span><div><b>${esc(nk)}${badgeHTML(c.who || sbUser?.id)} <small>${shortDate(c.at)}</small></b><span>${esc(c.t)}</span></div>${c.del ? `<button data-delc="${i}" aria-label="댓글 삭제">삭제</button>` : ''}${c.who && sbUser && c.who !== sbUser.id ? `<button data-repc="${i}" aria-label="댓글 신고">신고</button>` : ''}</div>`; }).join('')}
      <p>${cloudC ? '댓글과 좋아요는 글쓴이와 이 글을 볼 수 있는 사람에게 보여요.' : sbUser ? '서버에 올라가기 전 글이라 댓글과 좋아요가 이 기기에만 저장돼요.' : '로그인하면 댓글과 좋아요가 글쓴이에게 전달돼요. 지금은 이 기기에만 저장돼요.'}</p></section>`;
  fillPhotos($('rpArt'));
  const liked = p.cloud ? !!p.liked : !!revLikes[p.key];
  $('rpLike').setAttribute('aria-pressed', liked); $('rpLike').querySelector('span').textContent = p.cloud ? p.likesN || 0 : liked ? 1 : 0;
  $('rpSend').classList.toggle('on', !!$('rpIn').value.trim());
}
/* ---------- 신고 · 차단 (사용자 글 정책) ---------- */
const REPORT_WHY = [['spam', '광고 · 도배'], ['abuse', '욕설 · 괴롭힘 · 혐오'], ['sexual', '음란하거나 부적절한 내용'], ['privacy', '개인정보 노출'], ['fraud', '사기 · 거래 문제'], ['etc', '기타']];
function modSheet(t){   // t: { kind: review|comment|listing|user, ref, user, nick, snap }
  if (!sbUser) return toast('로그인하면 신고 · 차단할 수 있어요');
  sheet(`<h3>${t.kind === 'user' ? `${esc(t.nick || '회원')}님` : t.kind === 'comment' ? '이 댓글' : t.kind === 'listing' ? '이 중고 글' : t.kind === 'author' ? '이 글' : '이 독후감'}을 어떻게 할까요?</h3>
    <div class="fr-pick" style="max-height:none">
      ${t.kind !== 'user' ? '<button type="button" data-mod="report"><span class="tx"><b>신고하기</b><br><small style="color:var(--mute)">운영자가 확인하고 규칙에 어긋나면 숨겨요</small></span></button>' : ''}
      <button type="button" data-mod="block"><span class="tx"><b>${esc(t.nick || '이 회원')}님 차단하기</b><br><small style="color:var(--mute)">서로의 독후감 · 댓글 · 중고 글이 보이지 않아요. 설정에서 풀 수 있어요</small></span></button></div>
    <button class="fl-link" data-x style="width:100%">취소</button>`, s => s.querySelector('.fr-pick').addEventListener('click', async e => {
    const b = e.target.closest('[data-mod]'); if (!b) return;
    if (b.dataset.mod === 'report') return reportSheet(t);
    if (!confirm(`${t.nick || '이 회원'}님을 차단할까요?`)) return;
    const { error } = await sb.rpc('block_user', { p_user: t.user, p_on: true });
    if (error) return toast(error.message.replace(/^.*?: /, ''));
    closeSheet(); toast(`${t.nick || '회원'}님을 차단했어요`); feed.at = 0;
    if (t.kind === 'author') auBlocked(t.user);
    if (view === 'rpost') location.hash = rpFrom || 'reviews'; else if (view === 'market') renderMarket();
  }));
}
function reportSheet(t){
  sheet(`<h3>신고하는 이유를 골라 주세요</h3><div class="fr-pick" style="max-height:none">${REPORT_WHY.map(([k, l]) => `<button type="button" data-why="${k}"><span class="tx"><b>${l}</b></span></button>`).join('')}</div>
    <textarea class="inp" id="repDetail" maxlength="500" placeholder="자세한 내용 (선택)" aria-label="자세한 내용" style="font-family:inherit;font-size:15px;min-height:72px;margin-top:8px"></textarea>
    <p class="gsub" style="margin:8px 0 0">신고한 사람은 알리지 않아요. 운영자가 24시간 안에 확인해요.</p>
    <button class="fl-link" data-x style="width:100%">취소</button>`, s => s.querySelector('.fr-pick').addEventListener('click', async e => {
    const b = e.target.closest('[data-why]'); if (!b) return; b.disabled = true;
    const { error } = await sb.rpc('report_content', { p_kind: t.kind, p_ref: String(t.ref), p_user: t.user, p_reason: b.dataset.why, p_detail: s.querySelector('#repDetail').value, p_snapshot: String(t.snap || '').slice(0, 500) });
    if (error){ b.disabled = false; return toast(error.message.replace(/^.*?: /, '')); }
    closeSheet(); toast('신고했어요. 운영자가 확인할게요');
    if (confirm(`${t.nick || '이 회원'}님을 차단할까요? 차단하면 서로의 글이 보이지 않아요`)){ const r = await sb.rpc('block_user', { p_user: t.user, p_on: true }); if (!r.error){ toast('차단했어요'); feed.at = 0; if (t.kind === 'author') auBlocked(t.user);if (view === 'rpost') location.hash = rpFrom || 'reviews'; } }
  }));
}
async function drawBlocks(){
  const box = $('blkCard'); if (!box) return;
  if (!sbUser){ box.classList.add('hide'); return; }
  const { data } = await sb.rpc('my_blocks'); const list = Array.isArray(data) ? data : [];
  box.classList.toggle('hide', !list.length);
  $('blkList').innerHTML = list.map(x => `<div class="blk-row"><span>${esc(x.nick || '회원')}</span><button type="button" class="sbtn ghostb" data-unblk="${esc(x.user_id)}">차단 풀기</button></div>`).join('');
}
$('seoOk')?.addEventListener('change', async e => {
  const on = e.target.checked, { error } = await sb.from('profiles').update({ search_ok: on }).eq('id', sbUser.id);
  if (error){ e.target.checked = !on; return toast('바꾸지 못했어요'); }
  PC[sbUser.id] = { ...PC[sbUser.id], search_ok: on }; toast(on ? '전체 공개 독후감의 앞부분이 검색에 보여요' : '내 독후감을 검색에서 뺄게요 · 하루 안에 반영돼요');
});
$('blkList')?.addEventListener('click', async e => { const b = e.target.closest('[data-unblk]'); if (!b) return; const { error } = await sb.rpc('block_user', { p_user: b.dataset.unblk, p_on: false }); if (error) return toast('풀지 못했어요'); toast('차단을 풀었어요'); feed.at = 0; drawBlocks(); });
$('rpBack').addEventListener('click', () => { location.hash = rpFrom; });
$('rpArt').addEventListener('click', e => {
  if (e.target.closest('#rpBook')){
    const p = postBy(rpKey); if (!p?.isbn) return;
    const own = findBook(p.isbn); openResult(own || { isbn: p.isbn, ...p.book, srcs: [], status: 'want', progress: 0, own: false }, !!own);
  }
  if (e.target.closest('[data-gate]')){ const p = postBy(rpKey); if (p?.owner) store.set('rvPending', `${p.owner}:${p.id}`); location.hash = 'login'; return; }
  const pf = e.target.closest('[data-prof]'); if (pf) return sbUser ? openProfile(pf.dataset.prof) : askLogin('프로필을 보려면');
  if (e.target.closest('[data-rpmore]')){ const p = postBy(rpKey); if (p) modSheet({ kind: 'review', ref: p.id, user: p.owner, nick: p.writer, snap: `${p.title || ''} · ${plain(p.body || '')}` }); return; }
  const rc = e.target.closest('[data-repc]');
  if (rc){ const p = postBy(rpKey), c = postCmts[p?.key]?.list?.[+rc.dataset.repc]; if (c) modSheet({ kind: 'comment', ref: String(c.id), user: c.user_id, nick: nickOf(c.user_id), snap: c.body }); return; }
  const dc = e.target.closest('[data-delc]');
  if (dc){
    const p = postBy(rpKey);
    if (p?.cloud && sbUser){
      const c = postCmts[p.key]?.list?.[+dc.dataset.delc]; if (!c) return;
      sb.from('review_comments').delete().eq('id', c.id).then(({ error }) => { if (error) return toast('댓글을 지우지 못했어요');
        const pc2 = (postCmts[p.key] ||= { at: Date.now(), list: [] }); pc2.list = (pc2.list || []).filter(x => x.id !== c.id); bumpCmts(p, -1); renderPost(); });
      return;
    }
    revCmts[rpKey].splice(+dc.dataset.delc, 1); store.set('revCmts', revCmts); renderPost();
  }
});
$('rpIn').addEventListener('input', () => $('rpSend').classList.toggle('on', !!$('rpIn').value.trim()));
$('rpForm').addEventListener('submit', e => {
  e.preventDefault(); const t = $('rpIn').value.trim(); if (!t) return;
  const p = postBy(rpKey);
  if (p?.cloud && sbUser){
    $('rpSend').disabled = true;
    sb.from('review_comments').insert({ author: p.owner, review_id: p.id, body: t.slice(0, 300) }).select('id,user_id,body,created_at').single().then(({ data, error }) => {
      $('rpSend').disabled = false;
      if (error) return toast('댓글을 남기지 못했어요');
      ((postCmts[p.key] ||= { at: Date.now(), list: [] }).list ||= []).push(data); bumpCmts(p, 1); $('rpIn').value = ''; renderPost();
      window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
    });
    return;
  }
  (revCmts[rpKey] ||= []).push({ t, at: Date.now() }); store.set('revCmts', revCmts); $('rpIn').value = ''; renderPost();
  window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
});
const postObjs = p => p.mine ? [feed.mine[p.id]] : [...feed.friends, ...feed.all, ...Object.values(bookRevs).flatMap(c => c.list || [])].filter(x => x.key === p.key);
function bumpCmts(p, d){ const objs = postObjs(p); objs.forEach(o => { if (o) o.cmtsN = Math.max(0, (o.cmtsN || 0) + d); }); store.set('feed', feed); }
$('rpLike').addEventListener('click', () => { if (postBy(rpKey)?.preview) return askLogin('좋아요를 누르려면'); toggleLike(rpKey); renderPost(); });
async function sharePost(){
  const p = postBy(rpKey); if (!p) return;
  if (p.status !== 'pub' || p.vis === 'me') return toast('나만 보기 글은 공유할 수 없어요. ⋯ 에서 공개 범위를 바꿀 수 있어요');
  if (p.vis === 'friends') return toast(p.mine ? '친구만 공개 글은 친구 초대 링크로만 전해져요' : '친구에게만 공개된 글이라 공유할 수 없어요');
  const tok = await encTok({ v: 1, n: p.writer, c: p.code || '', r: packReviews([p]) });
  const url = shareLink('r=' + tok);
  if (navigator.share){ try { await shareIt({ title: p.title, text: `『${p.book?.title}』 독후감 · ${p.title}`, url }); return; } catch (er){ if (er.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); toast('글 링크를 복사했어요' + (p.photos?.length ? ' (사진은 빼고 전해져요)' : '')); }
  catch { sheet(`<h3>글 링크</h3><textarea class="inp" readonly>${esc(url)}</textarea><div class="acts"><button class="sbtn ghostb" data-x>닫기</button></div>`); }
}
$('rpShare1').addEventListener('click', sharePost); $('rpShare2').addEventListener('click', sharePost);
$('rpMore').addEventListener('click', () => {
  const p = postBy(rpKey); if (!p) return;
  if (p.mine) return sheet(`<h3>내 독후감</h3><div class="acts" style="flex-direction:column">
      <button class="sbtn ghostb" id="mEdit">수정하기</button><button class="sbtn ghostb" id="mVis">공개 범위: ${visLabel(p.vis)} → ${visLabel(VIS[(VIS.findIndex(x => x[0] === p.vis) + 1) % 3][0])}</button>
      <button class="sbtn ghostb" id="mDel" style="color:#C0392B">삭제하기</button></div>`, s => {
    s.querySelector('#mEdit').addEventListener('click', () => { draft = structuredClone(reviews.find(r => r.id === p.id)); draftDirty = false; closeSheet(); location.hash = 'rwrite'; });
    s.querySelector('#mVis').addEventListener('click', () => { const r = reviews.find(r => r.id === p.id); r.vis = VIS[(VIS.findIndex(x => x[0] === r.vis) + 1) % 3][0]; saveRevs(); closeSheet(); renderPost(); toast(`공개 범위를 「${visLabel(r.vis)}」로 바꿨어요`); });
    s.querySelector('#mDel').addEventListener('click', () => sheet(`<h3>이 독후감을 삭제할까요?</h3><p style="margin:0;color:var(--mute)">사진도 함께 지워지고 되돌릴 수 없어요.</p><div class="acts"><button class="sbtn ghostb" data-x>취소</button><button class="sbtn" id="mDel2" style="background:#C0392B">삭제</button></div>`,
      s2 => s2.querySelector('#mDel2').addEventListener('click', () => { reviews = reviews.filter(r => r.id !== p.id); saveRevs(); delete revCmts[p.key]; store.set('revCmts', revCmts); gcPhotos(); closeSheet(); toast('삭제했어요'); location.hash = 'reviews'; })));
  });
  if (p.key.startsWith('s:')) return sheet(`<h3>${esc(p.writer)}님의 글</h3><p style="margin:0;color:var(--mute);font-size:14px">공유 링크로 받은 글이에요.</p><div class="acts"><button class="sbtn ghostb" data-x>닫기</button><button class="sbtn" id="mHide">목록에서 지우기</button></div>`,
    s => s.querySelector('#mHide').addEventListener('click', () => { sharedRevs = sharedRevs.filter(x => 's:' + x.code + ':' + x.id !== p.key); store.set('sharedRevs', sharedRevs); closeSheet(); location.hash = 'reviews'; }));
  if (p.cloud) return sheet(`<h3>${esc(p.writer)}님의 글</h3><p style="margin:0;color:var(--mute);font-size:14px">${p.friend ? '친구가 쓴 글이에요.' : '전체 공개로 올라온 글이에요.'} 좋아요와 댓글은 글쓴이에게 전달돼요.</p><div class="acts"><button class="sbtn ghostb" data-x>닫기</button></div>`);
  sheet(`<h3>${esc(p.writer)}님의 글</h3><p style="margin:0;color:var(--mute);font-size:14px">친구가 보낸 초대 링크에 담겨 온 글이에요. 친구가 새 링크를 보내면 최신으로 바뀌어요.</p><div class="acts"><button class="sbtn" data-x>닫기</button></div>`);
});
(async () => {
  const tok = new URLSearchParams(location.search).get('r'); if (!tok || !/^[zj][A-Za-z0-9_-]+$/.test(tok)) return;
  history.replaceState(null, '', location.pathname + location.hash);
  try {
    const d = await decTok(tok), r = unpackReviews(d.r)[0]; if (!r) throw 0;
    const code = /^BOOK-\d{4,6}$/.test(d.c) ? d.c : 'X-' + String(d.n || '').slice(0, 10);
    const x = { ...r, nick: String(d.n || '익명').slice(0, 10), code, vis: 'all' };
    if (code === myCode){ const own = reviews.find(v => v.id === r.id); if (own){ rpKey = 'm:' + own.id; } else throw 0; }
    else { sharedRevs = [x, ...sharedRevs.filter(v => !(v.code === code && v.id === r.id))].slice(0, 100); store.set('sharedRevs', sharedRevs); rpKey = (friends.some(f => f.code === code && (f.reviews || []).some(v => v.id === r.id)) ? 'f:' : 's:') + code + ':' + r.id; }
    rpFrom = 'reviews';
    if (profile || store.get('browse', false)) location.hash = 'rpost'; else toast('로그인하면 공유받은 독후감을 볼 수 있어요');
  } catch { toast('독후감 링크가 잘렸거나 망가졌어요'); }
})();


/* ---------- 06 도서관 찾기 ----------
   정보나루 인증키가 있으면: 이 책을 가진 도서관(libSrchByBook) + 대출 가능 여부(bookExist).
   없으면: 카카오 로컬로 근처 도서관 위치만. */
const getNl = () => store.get('nlKey', '');
let lfHas = false, libBook = null, libFrom = 'home', libCache = store.get('libCache', {}), lfRows = [], lfSel = 0, lfOnly = false, lfMap = null, lfLayer = null, lfReq = 0, lfPos = null;
const REGIONS = [[11, 37.566, 126.978], [21, 35.18, 129.075], [22, 35.871, 128.601], [23, 37.456, 126.705], [24, 35.16, 126.851], [25, 36.35, 127.385], [26, 35.539, 129.311], [29, 36.48, 127.289], [31, 37.4, 127.2], [32, 37.8, 128.2], [33, 36.8, 127.7], [34, 36.5, 126.8], [35, 35.7, 127.1], [36, 34.9, 126.9], [37, 36.4, 128.9], [38, 35.4, 128.3], [39, 33.4, 126.55]];
const distKm = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const fmtKm = k => k < 1 ? Math.round(k * 1000) + 'm' : k.toFixed(1) + 'km';
const loadJs = src => new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = src; sc.onload = ok; sc.onerror = () => no(new Error('지도를 불러오지 못했어요')); document.head.appendChild(sc); });
const getPos = () => new Promise(ok => {
  if (!navigator.geolocation) return ok(null);
  navigator.geolocation.getCurrentPosition(p => ok([p.coords.latitude, p.coords.longitude]), () => ok(null), { enableHighAccuracy: false, timeout: 9000, maximumAge: 300000 });
});
function defaultLibBook(){
  const pick = s => lib.filter(b => b.status === s).sort((a, b) => (b.touched || b.addedAt || 0) - (a.touched || a.addedAt || 0))[0];
  const wishB = lib.filter(b => !owns(b)).sort((a, b) => (b.touched || b.addedAt || 0) - (a.touched || a.addedAt || 0))[0];
  return wishB || pick('want') || pick('reading') || [...lib].sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0))[0] || null;
}
async function renderLibFind(){
  if (!libBook) libBook = defaultLibBook();
  $('lfBack').href = libFrom === 'result' && current ? '#result' : '#home';
  const b = libBook;
  const [bg] = b ? palOf(b) : ['#DCE4EE'];
  $('lfSp').style.background = bg; $('lfSp').innerHTML = b?.cover ? `<img src="${esc(b.cover)}" alt="" referrerpolicy="no-referrer">` : '';
  $('lfTitle').textContent = b ? `${b.title}${authorsOf(b) ? ' · ' + authorsOf(b) : ''}` : '책을 골라 주세요';
  lfHas = !!(b && (getNl() || (sb && srvLook.lib)));   // 정보나루로 찾으면 '이 책을 가진' 도서관만 나와요
  $('lfSmall').textContent = lfHas ? '이 책이 있는 도서관' : '근처 도서관';
  lfRows = []; lfSel = 0; drawLf('위치를 확인하는 중…');
  const my = ++lfReq;
  try {
    if (!window.L) await loadJs('https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js');
  } catch (e){ $('map').innerHTML = `<p style="padding:120px 24px;text-align:center;color:var(--mute)">${esc(e.message)}</p>`; }
  const pos = await getPos();
  if (my !== lfReq) return;
  lfPos = pos || [37.5665, 126.978];
  if (window.L){
    if (!lfMap){
      lfMap = L.map('map', { zoomControl: false, attributionControl: true }).setView(lfPos, 14);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(lfMap);
      lfLayer = L.layerGroup().addTo(lfMap);
    }
    setTimeout(() => lfMap.invalidateSize(), 50);
    lfMap.setView(lfPos, 14);
  }
  const warn = pos ? '' : '서울시청 기준이에요 · 위치를 켜면 더 가까운 곳을 보여 드려요. ';
  try {
    if ((getNl() || (sb && srvLook.lib)) && b) await findByNl(b, my, warn);
    else if (getKey()) await findByKakao(my, warn + (b ? '' : '책을 고르면 어느 도서관에서 빌릴 수 있는지도 알려 드려요.'));
    else drawLf(warn + (b ? '지금은 이 책이 있는 도서관을 찾을 수 없어요. 잠시 뒤 다시 열어 주세요.' : '위에서 책을 고르면 그 책이 있는 도서관을 찾아 드려요.'));
  } catch (e){ console.warn(e); if (my === lfReq) drawLf(warn + '도서관 정보를 가져오지 못했어요. 잠시 뒤 다시 열어 주세요.'); }
}
async function nlGet(path, params){
  if (!getNl() && sb && srvLook.lib){   // 기기에 키가 없으면 꽂다 서버가 대신 물어봐요 (12_data4lib.sql)
    const { data, error } = await sb.rpc('nl_proxy', { p_path: path, p_params: Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])) });
    if (error) throw new Error('도서관 정보를 가져오지 못했어요');
    if (data?.error) throw new Error('정보나루: ' + data.error);
    return data || {};
  }
  const u = new URL('https://data4library.kr/api/' + path);
  Object.entries({ authKey: getNl(), ...params, format: 'json' }).forEach(([k, v]) => u.searchParams.set(k, v));
  let r; try { r = await fetch(u, T()); } catch { throw new Error('정보나루에 연결하지 못했어요 (네트워크)'); }
  if (!r.ok) throw new Error(`정보나루 오류 (HTTP ${r.status})`);
  const d = await r.json();
  if (d.response?.error) throw new Error('정보나루: ' + d.response.error + (/인증|key/i.test(d.response.error) ? ' · 마이에서 인증키를 확인해주세요' : ''));
  return d.response || {};
}
async function findByNl(b, my, warn){
  drawLf(warn + `「${b.title}」${josa(b.title, '을', '를')} 가진 도서관을 찾는 중…`);
  const regs = [...REGIONS].sort((x, y) => distKm(lfPos[0], lfPos[1], x[1], x[2]) - distKm(lfPos[0], lfPos[1], y[1], y[2])).slice(0, 2);
  const res = await Promise.all(regs.map(([code]) => nlGet('libSrchByBook', { isbn: b.isbn, region: code, pageSize: 200 }).catch(e => ({ err: e }))));
  if (my !== lfReq) return;
  if (res.every(x => x.err)) throw res[0].err;
  const seen = new Set(), libs = [];
  for (const x of res) for (const { lib: l } of (x.libs || [])){
    if (!l || seen.has(l.libCode)) continue; seen.add(l.libCode);
    const la = +l.latitude, lo = +l.longitude; if (!la || !lo) continue;
    libs.push({ id: l.libCode, name: l.libName, lat: la, lng: lo, km: distKm(lfPos[0], lfPos[1], la, lo), hours: l.operatingTime || '', closed: l.closed || '', home: l.homepage || '', state: 'own' });
  }
  libs.sort((x, y) => x.km - y.km);
  const near = libs.filter(l => l.km <= 50);   // 가까운 곳이 있으면 먼 곳(제주에서 본 육지 등)은 빼요
  lfRows = (near.length ? near : libs).slice(0, 10);
  drawLf(warn + (lfRows.length ? '대출 가능 여부 확인 중…' : `근처에 「${b.title}」${josa(b.title, '을', '를')} 가진 도서관이 없어요.`));
  await Promise.all(lfRows.slice(0, 6).map(async row => {
    try { const r = (await nlGet('bookExist', { libCode: row.id, isbn13: b.isbn })).result || {}; row.state = r.hasBook === 'N' ? 'none' : r.loanAvailable === 'Y' ? 'ok' : r.loanAvailable === 'N' ? 'out' : 'own'; } catch {}
  }));
  if (my !== lfReq) return;
  lfRows = lfRows.filter(r => r.state !== 'none');
  libCache[b.isbn] = lfRows.filter(r => r.state === 'ok').length; store.set('libCache', libCache);
  fitAll();
  drawLf(warn + (lfRows.length ? '이 책을 가진 도서관만 보여요. 가까운 6곳까지 대출 가능 여부를 확인했어요(실시간과 하루 정도 차이가 날 수 있어요).' : `근처에 「${b.title}」${josa(b.title, '을', '를')} 가진 도서관이 없어요.`));
}
async function findByKakao(my, note){
  drawLf('근처 도서관을 찾는 중…');
  const u = `https://dapi.kakao.com/v2/local/search/keyword.json?query=${encodeURIComponent('도서관')}&x=${lfPos[1]}&y=${lfPos[0]}&radius=5000&sort=distance&size=15`;
  let r; try { r = await fetch(u, { headers: { Authorization: 'KakaoAK ' + getKey() }, ...T() }); } catch { throw new Error('카카오에 연결하지 못했어요'); }
  if (!r.ok) throw new Error(r.status === 403 ? '카카오 앱에서 "카카오맵(로컬)" 사용 설정을 켜야 근처 도서관을 찾을 수 있어요.' : `카카오 오류 (HTTP ${r.status})`);
  const d = await r.json(); if (my !== lfReq) return;
  lfRows = (d.documents || []).filter(p => /도서관/.test(p.place_name) && !/(학교|대학|교회|키즈카페|스터디)/.test(p.category_name || '')).slice(0, 10)
    .map(p => ({ id: p.id, name: p.place_name, lat: +p.y, lng: +p.x, km: (+p.distance || 0) / 1000, hours: p.road_address_name || p.address_name || '', home: p.place_url, state: 'unk' }));
  fitAll();
  drawLf(note || '근처 도서관이에요.');
}
const CHIP = { ok: ['ok', '대출 가능'], out: ['out', '대출 중'], own: ['', '책 있음 · 대출 여부 모름'], unk: ['', '책 있는지 모름'] };
function drawLf(note){
  $('lfNote').textContent = note || '';
  $('lfAvail').setAttribute('aria-checked', lfOnly);
  $('lfAvail').classList.toggle('hide', !getNl());
  const rows = lfRows.map((r, i) => ({ r, i })).filter(({ r }) => !lfOnly || r.state === 'ok');
  if (!rows.some(x => x.i === lfSel) && rows.length) lfSel = rows[0].i;
  $('lfH').innerHTML = `${lfHas ? '이 책이 있는 도서관' : '근처 도서관'} <span>${rows.length}</span>곳`;
  const col = r => r.state === 'ok' ? 'var(--acc)' : r.state === 'out' ? '#C42D45' : '#334155';
  $('lfList').innerHTML = rows.map(({ r, i }) => `<button class="lrow" data-li="${i}" aria-pressed="${i === lfSel}"><span class="no" style="background:${col(r)}">${i + 1}</span>
    <span class="grow" style="min-width:0"><b>${esc(r.name)}</b><small style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${fmtKm(r.km)}${r.hours ? ' · ' + esc(r.hours) : ''}</small></span><em class="${CHIP[r.state][0]}">${CHIP[r.state][1]}</em></button>`).join('');
  const sel = lfRows[lfSel];
  $('lfGo').href = sel ? `https://map.kakao.com/link/to/${encodeURIComponent(sel.name)},${sel.lat},${sel.lng}` : '#';
  $('lfGo').style.opacity = sel ? 1 : .5;
  if (lfMap && window.L){
    lfLayer.clearLayers();
    if (lfPos) L.marker(lfPos, { icon: L.divIcon({ className: '', html: '<div class="me"><span></span></div>', iconSize: [44, 44], iconAnchor: [22, 22] }), interactive: false }).addTo(lfLayer);
    for (const { r, i } of rows){
      const on = i === lfSel, sz = on ? 40 : 32;
      L.marker([r.lat, r.lng], { zIndexOffset: on ? 1000 : 0, icon: L.divIcon({ className: '', html: `<div class="pin${on ? ' on' : ''}" style="background:${col(r)}"><span>${i + 1}</span></div>`, iconSize: [sz, sz], iconAnchor: [sz / 2, sz + 4] }) })
        .on('click', () => { lfSel = i; drawLf($('lfNote').textContent); scrollSel(); }).addTo(lfLayer);
    }
  }
}
function fitAll(){
  if (!lfMap || !lfRows.length) return;
  const pts = lfRows.map(r => [r.lat, r.lng]); if (lfPos) pts.push(lfPos);
  lfMap.fitBounds(pts, { paddingTopLeft: [30, 100], paddingBottomRight: [30, 40], maxZoom: 15 });
}
function scrollSel(){ document.querySelector(`.lrow[data-li="${lfSel}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
function panSel(){
  const r = lfRows[lfSel]; if (!r || !lfMap) return;
  const pts = [[r.lat, r.lng]]; if (lfPos) pts.push(lfPos);
  lfMap.fitBounds(pts, { paddingTopLeft: [40, 110], paddingBottomRight: [40, 40], maxZoom: 15 });
}
$('lfList').addEventListener('click', e => { const b = e.target.closest('[data-li]'); if (!b) return; lfSel = +b.dataset.li; drawLf($('lfNote').textContent); panSel(); });
$('lfAvail').addEventListener('click', () => { lfOnly = !lfOnly; drawLf($('lfNote').textContent); });
$('lfGo').addEventListener('click', e => { if (!lfRows[lfSel]) e.preventDefault(); });
$('lfChange').addEventListener('click', () => {
  const opts = [...lib].sort((a, b) => (b.touched || b.addedAt || 0) - (a.touched || a.addedAt || 0));
  if (current && !findBook(current.isbn)) opts.unshift(current);
  if (!opts.length) return toast('서재에 책이 없어요. 먼저 책을 스캔해 주세요');
  sheet(`<h3>어떤 책을 찾을까요?</h3><div class="fbooks">${opts.map((b, i) => `<div data-pick="${i}" style="cursor:pointer"><span>${esc(b.title)}<br><small>${esc(authorsOf(b))}</small></span><small>${esc(badgeOf(b.status))}</small></div>`).join('')}</div><div class="acts"><button class="sbtn ghostb" data-x>닫기</button></div>`,
    s => s.querySelector('.fbooks').addEventListener('click', e => { const d = e.target.closest('[data-pick]'); if (!d) return; libBook = opts[+d.dataset.pick]; closeSheet(); renderLibFind(); }));
});
$('homeLib').addEventListener('click', () => { libBook = null; libFrom = 'home'; });
function renderNl(){
  const k = getNl();
  $('nlState').className = 'state' + (k ? ' ok' : '');
  $('nlState').lastElementChild.textContent = k ? `인증키 사용 중 (…${k.slice(-4)})` : srvLook.lib ? '꽂다 서버가 대신 찾아줘요 · 따로 넣지 않아도 돼요' : '인증키가 없어요 · 근처 도서관 위치만 보여드려요';
}
$('nlForm').addEventListener('submit', async e => {
  e.preventDefault();
  const k = $('nlIn').value.trim(); if (!k) return;
  $('nlOut').textContent = '인증키 확인 중…';
  const prev = getNl(); store.set('nlKey', k);
  try { await nlGet('libSrchByBook', { isbn: '9788936434120', region: 11, pageSize: 1 }); }
  catch (er){
    if (/활성화/.test(er.message)){ $('nlIn').value = ''; $('nlOut').textContent = '저장했어요 · 아직 정보나루에서 활성화되기 전이에요. 활성화되면 따로 할 일 없이 바로 동작해요.'; renderNl(); return; }
    store.set('nlKey', prev); $('nlOut').textContent = '저장 안 됨 · ' + er.message; return; }
  $('nlIn').value = ''; $('nlOut').textContent = '✓ 정상이에요. 이제 도서관 찾기에서 대출 가능 여부를 볼 수 있어요.'; libCache = {}; store.set('libCache', libCache); renderNl();
});


/* ---------- 클라우드: Supabase 로그인 · 동기화 ----------
   로그인하면 서재와 독후감(사진 제외)을 계정에 저장해 여러 기기에서 같이 써요. */
let authReturn = false;
const SBJS = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.min.js';
async function sbInit(){
  if (!SB_URL || !SB_KEY) return;
  const fromAuth = /[?&](code|error_description)=/.test(location.search) || /access_token=|error_description=/.test(location.hash);
  if (fromAuth){ toast('로그인하는 중…'); authReturn = true; }   // 카카오 · 구글 · 네이버에서 돌아왔어요: 로그인이 끝나면 홈으로
  try { if (!window.supabase) await loadJs(SBJS); } catch { toast('로그인 서버에 연결하지 못했어요'); return; }
  sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' } });
  loadSrvLook().catch(() => {});
  sb.rpc('review_reward_info').then(({ data }) => { if (data && Number.isFinite(+data.points)) RV_RW = { points: +data.points, min_chars: +data.min_chars || 200 }; }, () => {});
  if (view === 'game') renderGame();   // 가입 전 손님도 서버가 연결되면 바로 게임을 보여줘요
  fetch(SB_URL + '/auth/v1/settings', { headers: { apikey: SB_KEY } }).then(r => r.json()).then(d => sbProviders = d.external || {}).catch(() => {});
  const err = new URLSearchParams(location.search).get('error_description') || new URLSearchParams(location.hash.slice(1)).get('error_description');
  if (err){
    const m = decodeURIComponent(err.replace(/\+/g, ' '));
    toast(/KOE205|account_email|email/i.test(m) && store.get('lastProv', '') === 'kakao' ? '카카오 로그인 설정이 아직 끝나지 않았어요(이메일 동의항목). 잠시 후 다시 해주세요'
      : /KOE00[46]|redirect/i.test(m) ? '로그인 주소 설정이 맞지 않아요. 관리자에게 알려주세요' : '로그인 실패: ' + m);
  }
  sb.auth.onAuthStateChange((ev, session) => {
    if (ev === 'PASSWORD_RECOVERY') setTimeout(askNewPassword, 300);
    setTimeout(() => onAuth(session), 0);
  });
  if (/[?&](code|error|error_description)=/.test(location.search)) setTimeout(() => history.replaceState(null, '', location.pathname + (location.hash.includes('access_token') ? '' : location.hash)), 1500);
}
async function cloudLogin(prov){
  store.set('lastProv', prov);
  if (prov === 'email') return emailSheet();
  if (sbProviders[prov] === false) return toast(`${PROV[prov]} 로그인은 아직 설정 중이에요. 이메일로 먼저 시작해 주세요`);
  // Google은 카카오톡·인스타 같은 앱 안의 브라우저에서 로그인을 막아요(403 disallowed_useragent) → 기본 브라우저로 열어요
  const ua = navigator.userAgent, here = location.origin + location.pathname + '#login';
  if (prov === 'google' && /KAKAOTALK|Instagram|FBAN|FBAV|NAVER\(inapp|Line\/|DaumApps|everytimeApp|; wv\)/i.test(ua)){
    if (/KAKAOTALK/i.test(ua)){ location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(here); return toast('기본 브라우저에서 Google로 다시 눌러주세요'); }
    if (/Android/i.test(ua)){ location.href = 'intent://' + here.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;end'; return toast('Chrome에서 Google로 다시 눌러주세요'); }
    return sheet(`<h3>Safari에서 열어주세요</h3><p style="margin:0 0 16px;color:var(--mute);font-size:14px;line-height:1.6">Google은 앱 안의 브라우저에서 로그인을 막아요. 오른쪽 위 ··· 메뉴에서 <b>Safari로 열기</b>를 누르거나, 주소를 복사해 Safari에 붙여넣어 주세요.</p><button class="sbtn" id="cpUrl" style="width:100%">주소 복사</button>`,
      s => s.querySelector('#cpUrl').addEventListener('click', () => navigator.clipboard?.writeText(here).then(() => toast('주소를 복사했어요'), () => toast(here))));
  }
  // 네이버는 Supabase 기본 목록에 없어서 '사용자 지정 OIDC 공급자(custom:naver)'로 연결해요
  const { error } = await sb.auth.signInWithOAuth({ provider: prov === 'naver' ? 'custom:naver' : prov, options: { redirectTo: location.origin + location.pathname } });
  if (error) toast(prov === 'naver' && /provider|not enabled|unsupported/i.test(error.message) ? '네이버 로그인은 아직 설정 중이에요. 카카오나 이메일로 먼저 시작해 주세요' : '로그인을 시작하지 못했어요: ' + error.message);
}
function emailSheet(mode = 'in'){
  const up = mode === 'up';
  sheet(`<h3>${up ? '이메일로 가입' : '이메일로 로그인'}</h3>
    <form id="emForm" style="display:flex;flex-direction:column;gap:8px">
      <input class="inp" id="emAddr" type="email" autocomplete="email" placeholder="이메일" aria-label="이메일" required>
      <input class="inp" id="emPw" type="password" autocomplete="${up ? 'new-password' : 'current-password'}" placeholder="비밀번호${up ? ' (6자 이상)' : ''}" aria-label="비밀번호" minlength="6" required>
      <p id="emErr" style="margin:0;color:#C0392B;font-size:13px;min-height:18px"></p>
      <button class="sbtn" id="emGo">${up ? '가입하기' : '로그인'}</button></form>
    <div style="display:flex;justify-content:space-between;margin-top:16px;font-size:13px">
      <button id="emSwap" style="border:0;background:none;color:var(--acc);font-weight:700;padding:8px 0">${up ? '이미 계정이 있어요 · 로그인' : '처음이에요 · 가입하기'}</button>
      ${up ? '' : '<button id="emReset" style="border:0;background:none;color:var(--mute);padding:8px 0">비밀번호를 잊었어요</button>'}</div>`, s => {
    s.querySelector('#emAddr').focus();
    s.querySelector('#emSwap').addEventListener('click', () => emailSheet(up ? 'in' : 'up'));
    s.querySelector('#emReset')?.addEventListener('click', async () => {
      const email = s.querySelector('#emAddr').value.trim(); if (!email) return s.querySelector('#emErr').textContent = '이메일을 먼저 입력해 주세요';
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      s.querySelector('#emErr').textContent = error ? authMsg(error) : '비밀번호 재설정 메일을 보냈어요. 메일의 링크를 눌러주세요';
    });
    s.querySelector('#emForm').addEventListener('submit', async e => {
      e.preventDefault();
      const email = s.querySelector('#emAddr').value.trim(), password = s.querySelector('#emPw').value, btn = s.querySelector('#emGo'), out = s.querySelector('#emErr');
      btn.disabled = true; out.textContent = '';
      const { data, error } = up ? await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } }) : await sb.auth.signInWithPassword({ email, password });
      btn.disabled = false;
      if (error) return out.textContent = authMsg(error);
      if (up && !data.session){ out.style.color = 'var(--acc)'; out.textContent = `${email}로 인증 메일을 보냈어요. 메일의 링크를 누르면 가입이 끝나요.`; return; }
      closeSheet();
    });
  });
}
function authMsg(e){
  const m = e?.message || String(e);
  if (/Invalid login/i.test(m)) return '이메일이나 비밀번호가 맞지 않아요';
  if (/not confirmed/i.test(m)) return '메일함에서 인증 링크를 먼저 눌러주세요';
  if (/already registered|already exists/i.test(m)) return '이미 가입된 이메일이에요. 로그인해 주세요';
  if (/rate limit|too many/i.test(m)) return '요청이 너무 많아요. 잠시 후 다시 해주세요';
  if (/Password should be/i.test(m)) return '비밀번호는 6자 이상이어야 해요';
  return m;
}
function askNewPassword(){
  sheet(`<h3>새 비밀번호</h3><form class="inrow" id="npForm"><input class="inp" id="npIn" type="password" minlength="6" autocomplete="new-password" placeholder="6자 이상" aria-label="새 비밀번호" required><button class="sbtn">바꾸기</button></form>`,
    s => s.querySelector('#npForm').addEventListener('submit', async e => { e.preventDefault(); const { error } = await sb.auth.updateUser({ password: s.querySelector('#npIn').value }); if (error) return toast(authMsg(error)); closeSheet(); toast('비밀번호를 바꿨어요'); }));
}
async function onAuth(session){
  const u = session?.user || null;
  if (!u){ if (sbUser){ sbUser = null; } if (view === 'home'){ loadPopular(); loadSaseo(); } return; }
  if (sbUser?.id === u.id) return;
  sbUser = u; gmOpen = null;
  const pendingCreator = store.get('creatorInvitePending', '');
  if (pendingCreator){ const { data: claimed, error: claimErr } = await Promise.resolve(sb.rpc('creator_invite_claim', { p_token: pendingCreator })).catch(e => ({ error: e }));
    if (!claimErr || !/fetch|network/i.test(claimErr.message || '')){ store.set('creatorInvitePending', ''); if (claimErr || claimed === false) toast('초대 혜택을 적용하지 못했어요. 링크가 잘못됐거나, 이미 다른 링크로 가입했거나, 초대 한도가 끝났을 수 있어요.'); } }
  const { data: prof, error } = await sb.from('profiles').select('*').eq('id', u.id).maybeSingle();
  if (error){ toast('프로필을 불러오지 못했어요: ' + error.message); return; }
  if (store.get('cloudUid', '') && store.get('cloudUid', '') !== u.id) clearCloudLocal();
  if (prof?.friend_code){ myCode = prof.friend_code; store.set('friendCode', myCode); }
  if (!prof?.nick){
    signupVia = (u.app_metadata?.provider || 'email').replace(/^custom:/, ''); agree = { tos: false, privacy: false, age: false, marketing: false };
    location.hash = 'signup'; if (view === 'signup') renderSignup();
    return;
  }
  if (prof.under14 && !prof.guardian_ok){ gPend = { nick: prof.nick }; if (view !== 'gwait') location.hash = 'gwait'; else renderGWait(); return; }
  await afterCloudProfile(prof);
}
async function afterCloudProfile(prof){
  gPend = null;
  profile = { nick: prof.nick, via: (sbUser.app_metadata?.provider || 'email').replace(/^custom:/, ''), marketing: !!prof.marketing, uid: sbUser.id };
  store.set('profile', profile); store.set('browse', false); store.set('cloudUid', sbUser.id);
  PC[sbUser.id] = { ...PC[sbUser.id], ...prof }; pop.checked = 0;
  loadGoalCloud().catch(() => {});
  try { await pullMerge(); } catch (e){ syncState = '동기화 실패 · ' + (e.message || e); toast('서버와 동기화하지 못했어요'); }
  const saved = sessionStorage.getItem('afterSave'); sessionStorage.removeItem('afterSave');
  const back = authReturn; authReturn = false;
  if (back || ['login', 'signup', 'save', 'welcome', 'purpose', 'camintro'].includes(view)){ toast(saved ? '서재를 저장했어요 · 이제 홈에서 오늘 챙길 일을 알려 드릴게요' : `${profile.nick}님, 반가워요!`); location.hash = store.get('gameGuest', null) ? 'game' : 'home';
    if (canInstall() && !store.get('installAsked', false)){ store.set('installAsked', true); setTimeout(() => { if (view === 'home' && !$('veil').classList.contains('on') && !$('tourBox')) installIntro(); }, 1800); } }
  else route();
  refreshBadges(); checkPendingAdd(); tossReturn(); openPendingReview().catch(() => {});
  sb.rpc('my_invite_token').then(r => { if (!r.error && r.data) inviteTok = r.data; }, () => {});   // 내 초대 링크에 넣을 비밀 토큰 (25_invite_friend.sql)
}
let tossDone = false;
async function tossReturn(){   // 토스 결제창에서 돌아왔을 때: 서버가 결제를 승인해요
  if (!tossRet || tossDone || !sbUser) return; tossDone = true;
  if (tossRet.t !== 'ok'){
    if (tossRet.orderId) await Promise.resolve(sb.rpc('abandon_order', { p_order: tossRet.orderId })).catch(() => {});
    toast(tossRet.code === 'PAY_PROCESS_CANCELED' ? '결제를 취소했어요' : '결제하지 못했어요: ' + (tossRet.message || tossRet.code || '')); location.hash = 'market'; return;
  }
  toast('결제를 확인하는 중…');
  const { data, error } = await sb.rpc('confirm_payment', { p_order: tossRet.orderId, p_key: tossRet.paymentKey, p_amount: tossRet.amount });
  if (error){ toast('결제 승인에 실패했어요: ' + error.message); location.hash = 'market'; return; }
  const { data: o } = await sb.from('orders').select('*').eq('id', tossRet.orderId).maybeSingle();
  const { data: l } = await sb.from('listings').select('*').eq('id', data.listing_id).maybeSingle();
  coId = data.listing_id; coState = { l: l || { id: data.listing_id, price: o?.price || 0, book: o?.book || {}, meet: true, ship: true }, way: o?.way || 'meet', addr: '', paid: data.status === 'paid', receipt: o?.receipt_url, test: o?.test, used: o?.points_used || 0 };
  if (data.status !== 'paid') toast('입금을 기다리고 있어요. 입금되면 결제가 완료돼요');
  try { await loadOrders(); } catch {}
  location.hash = 'checkout'; if (view === 'checkout') renderCheckout(); updateReqDot();
}
function clearCloudLocal(){
  cf = { friends: [], incoming: [], outgoing: [], books: {}, at: 0 }; loans = []; market = []; sell = null;
  lib = []; reviews = []; pushed = { b: {}, r: {} }; feed = { friends: [], all: [], mine: {}, at: 0 }; store.set('feed', feed); store.set('upPh', {}); gs = {}; gsFix(); store.set("goal", gs);
  store.set('library', lib); store.set('reviews', reviews); store.set('cloudPushed', pushed); store.set('cloudUid', '');
}
const bookData = b => { const { pgTried, ...d } = b; return d; };
const revData = r => structuredClone(r);
const stamp = x => x.up || x.touched || x.addedAt || x.at || 0;
async function pullMerge(){
  syncState = '동기화 중…';
  const uid = sbUser.id;
  const [bq, rq] = await Promise.all([sb.from('books').select('isbn,data').eq('user_id', uid), sb.from('reviews').select('id,data').eq('user_id', uid)]);
  if (bq.error || rq.error) throw (bq.error || rq.error);
  const merge = (local, remote, key, known) => {
    const map = new Map(local.map(x => [x[key], x])), rem = new Map(remote.map(x => [x[key], x]));
    for (const [k, x] of rem){ const l = map.get(k); if (!l || stamp(x) > stamp(l)) map.set(k, x); }
    for (const k of [...map.keys()]) if (!rem.has(k) && known[k]) map.delete(k);   // 다른 기기에서 지운 것
    return [...map.values()];
  };
  lib = merge(lib, bq.data.map(x => x.data), 'isbn', pushed.b).sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
  reviews = merge(reviews, rq.data.map(x => x.data), 'id', pushed.r).sort((a, b) => (b.up || b.at) - (a.up || a.at));
  pushed = { b: Object.fromEntries(bq.data.map(x => [x.isbn, JSON.stringify(x.data)])), r: Object.fromEntries(rq.data.map(x => [x.id, JSON.stringify(x.data)])) };
  store.set('library', lib); store.set('reviews', reviews); store.set('cloudPushed', pushed);
  await pushDiff();
}
function schedulePush(){ if (!sbUser) return; clearTimeout(pushT); syncState = '저장 중…'; pushT = setTimeout(() => pushDiff().catch(e => { syncState = '저장 실패 · 다시 시도할게요'; setTimeout(schedulePush, 15000); }), 900); }
async function pushDiff(){
  if (!sbUser) return;
  if (pushing) await pushing.catch(() => {});
  pushing = (async () => {
    const uid = sbUser.id, now = new Date().toISOString();
    const bNow = {}, rNow = {}, bUp = [], rUp = [];
    for (const b of lib){ const d = bookData(b), h = JSON.stringify(d); bNow[b.isbn] = h; if (pushed.b[b.isbn] !== h) bUp.push({ user_id: uid, isbn: b.isbn, data: d, updated_at: now }); }
    for (const r of reviews){ const d = revData(r), h = JSON.stringify(d); rNow[r.id] = h; if (pushed.r[r.id] !== h) rUp.push({ user_id: uid, id: r.id, status: r.status, vis: r.vis, data: d, created_at: new Date(r.at || Date.now()).toISOString(), updated_at: now }); }
    const bDel = Object.keys(pushed.b).filter(k => !bNow[k]), rDel = Object.keys(pushed.r).filter(k => !rNow[k]);
    // 독후감 사진: 아직 안 올린 사진은 올리고, 더 이상 안 쓰는 사진은 지워요
    const upPh = store.get('upPh', {}), usedPh = new Set(reviews.flatMap(r => r.photos || []));
    for (const pid of usedPh) if (!upPh[pid]){
      const blob = await idb.get(pid).catch(() => null); if (!blob) continue;
      const { error } = await sb.storage.from('photos').upload(`${uid}/rv/${pid}.jpg`, blob, { contentType: 'image/jpeg', upsert: true });
      if (!error){ upPh[pid] = 1; store.set('upPh', upPh); }
    }
    const gonePh = Object.keys(upPh).filter(k => !usedPh.has(k));
    if (gonePh.length){ await sb.storage.from('photos').remove(gonePh.map(k => `${uid}/rv/${k}.jpg`)).catch(() => {}); gonePh.forEach(k => delete upPh[k]); store.set('upPh', upPh); }
    // 책등 사진도 같은 방식으로 올리고 지워요
    const upSp = store.get('upSp', {}), usedSp = new Set(lib.map(b => b.spine?.id).filter(Boolean));
    for (const id of usedSp) if (!upSp[id]){
      const blob = await idb.get(id).catch(() => null); if (!blob) continue;
      const { error } = await sb.storage.from('photos').upload(`${uid}/sp/${id}.jpg`, blob, { contentType: 'image/jpeg', upsert: true });
      if (!error){ upSp[id] = 1; store.set('upSp', upSp); }
    }
    const goneSp = Object.keys(upSp).filter(k => !usedSp.has(k));
    if (goneSp.length){ await sb.storage.from('photos').remove(goneSp.map(k => `${uid}/sp/${k}.jpg`)).catch(() => {}); goneSp.forEach(k => delete upSp[k]); store.set('upSp', upSp); }
    for (let i = 0; i < bUp.length; i += 200){ const { error } = await sb.from('books').upsert(bUp.slice(i, i + 200)); if (error) throw error; }
    for (let i = 0; i < rUp.length; i += 100){ const { error } = await sb.from('reviews').upsert(rUp.slice(i, i + 100)); if (error) throw error; }
    if (bDel.length){ const { error } = await sb.from('books').delete().eq('user_id', uid).in('isbn', bDel); if (error) throw error; }
    if (rDel.length){ const { error } = await sb.from('reviews').delete().eq('user_id', uid).in('id', rDel); if (error) throw error; }
    pushed = { b: bNow, r: rNow }; store.set('cloudPushed', pushed); if (rUp.length || rDel.length) feed.at = 0;
    if (rUp.some(x => x.status === 'pub' && x.vis === 'all')){ checkReviewPts().catch(() => {}); gmReviewPopup().catch(() => {}); }
    syncState = '클라우드에 저장됨 · ' + new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
    if (view === 'my') renderSet();
  })();
  try { await pushing; } finally { pushing = null; }
}
addEventListener('online', () => sbUser && schedulePush());

/* ---------- 서버 친구 · 상호 대출 · 중고 거래 (로그인했을 때) ---------- */
const PC = {};   // 프로필 캐시 id → {nick, friend_code}
let cf = { friends: [], incoming: [], outgoing: [], books: {}, at: 0 }, loans = [], fsId = '', fsTab = 'avail', lnTab = 'borrowed';
let market = [], myLikes = new Set(), mk = { official: false, near: false, ship: false, wish: false, liked: false }, mkPos = null, sell = null;
const COND = { best: ['최상', '새 책 같아요'], good: ['상', '사용감 조금 있어요'], mid: ['중', '밑줄·필기 있어요'], low: ['하', '찢김·얼룩 있어요'] };
const COND_RATE = { best: .6, good: .5, mid: .35, low: .2 };
const photoUrl = path => `${SB_URL}/storage/v1/object/public/photos/${path}`;
const nickOf = id => PC[id]?.nick || '알 수 없음';
const today0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const isoDate = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const fmtD = d => { d = new Date(d); return `${d.getMonth() + 1}월 ${d.getDate()}일 (${'일월화수목금토'[d.getDay()]})`; };
const dLeft = due => Math.round((new Date(due + 'T00:00:00') - today0()) / 864e5);
// 불러오기 실패: 사용자에게는 무슨 일인지 + 어떻게 하면 되는지만, 자세한 원인은 개발자 콘솔에 남겨요
const loadFail = (el, e) => { console.warn('불러오지 못했어요', e); el.innerHTML = '<div class="mk-empty">불러오지 못했어요<br><small>인터넷 연결을 확인하고 잠시 뒤 다시 열어 주세요</small></div>'; };
// 가입이 필요한 화면: 무엇을 할 수 있는지 한 줄로 말하고, 가입 버튼 하나만 둬요 (조사는 받침에 맞춰요)
const NEED_WHY = { '친구 서재': '친구 서재를 보고 빌려 달라고 할 수 있어요', '상호 대출': '빌려준 책과 반납일을 꽂다가 대신 챙겨요', '중고 거래': '동네 사람과 책을 사고팔 수 있어요', '중고책 판매': '다 읽은 책을 올려 팔 수 있어요', '책 두께': '약속을 지킨 기록이 책 두께로 쌓여요', '결제 · 정산': '판 돈과 산 내역을 한곳에서 봐요', '안전결제': '책을 받은 뒤에 판매자에게 돈이 가요' };
const needLogin = (el, what) => { el.innerHTML = `<div class="need"><b>${what}${josa(what.replace(/[^가-힣]+$/, ''), '은', '는')} 가입하면 쓸 수 있어요</b><small>${NEED_WHY[what] || '둘러보며 꽂은 책은 그대로 옮겨져요'}</small><button class="sbtn" onclick="location.hash='login'">가입하고 시작하기</button></div>`; };
/* 프로필 사진: photos 저장소 {id}/av/… (없으면 이름 첫 글자) */
const avURL = path => path && SB_URL ? `${SB_URL}/storage/v1/object/public/photos/${path}` : '';
const avIn = (id, name) => { const a = id && PC[id]?.avatar; return a ? `<img src="${esc(avURL(a))}" alt="" loading="lazy" onerror="this.remove()">` : esc(String(name || (id ? nickOf(id) : '') || '?').slice(0, 1)); };
function avatarHTML(id, sz = 44){ const [bg, fg] = avOf(PC[id]?.friend_code || id); return `<span class="av2" style="background:${bg};color:${fg};width:${sz}px;height:${sz}px;border-radius:${sz / 2}px">${avIn(id, nickOf(id))}</span>`; }
async function loadProfiles(ids, fresh = false, badgeOnly = false){
  const all = [...new Set(ids)].filter(Boolean), need = all.filter(id => !PC[id]?.nick || PC[id].badge === undefined || !('creator_badge' in PC[id]));
  if (need.length){ let r = await sb.from('profiles').select('id,nick,friend_code,is_official,badge,badge_note,creator_badge,avatar').in('id', need); if (r.error) r = await sb.from('profiles').select('id,nick,friend_code,is_official,badge,badge_note,creator_badge').in('id', need); if (r.error) r = await sb.from('profiles').select('id,nick,friend_code,is_official').in('id', need); if (r.error) r = await sb.from('profiles').select('id,nick,friend_code').in('id', need);
    for (const p of r.data || []) PC[p.id] = { ...PC[p.id], ...p, badge: p.badge ?? null }; }
  if (badgeOnly) return;
  const tn = all.filter(id => fresh || PC[id]?.pages == null);
  if (tn.length){ const { data: tp } = await sb.rpc('trust_pages', { ids: tn }); for (const t of tp || []) (PC[t.id] ||= {}).pages = t.pages; }
}
const isOff = id => !!PC[id]?.is_official;
const pagesB = id => PC[id]?.pages != null ? `<b style="color:#1D3F8F">${PC[id].pages}쪽</b>` : '';
function spineHTML(b, isbn){ const [bg] = palOf({ ...b, isbn }); return `<span class="sp" style="background:${bg}">${b?.cover ? `<img src="${esc(b.cover)}" alt="" referrerpolicy="no-referrer">` : ''}</span>`; }

/* ---------- 책장 보기 · 책등 찍기 ----------
   책등 사진: 이 기기 IndexedDB(idb)에 'sp_…' 키로 두고, 로그인하면 photos/{uid}/sp/{id}.jpg 로 올려요.
   책 정보에는 b.spine = { id, ar(가로/세로) } 만 남겨요. 사진이 없으면 표지 색 + 세로 제목으로 그려요. */
const hashN = s => { let h = 0; for (const c of String(s || '')) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
function shelfSpine(b, own = sbUser?.id || ''){   // { w, html } — 너비를 알아야 줄을 나눌 수 있어요
  const H = 168 + hashN(b.isbn) % 40, lb = esc(b.title) + (b.spine?.id ? '' : ' · 책등 사진 없음');   // 책마다 키가 조금씩 달라요
  if (b.spine?.id){   // 사진 비율 그대로 (틀에 맞춰 자르면 책등 위아래가 잘려요)
    const ar = b.spine.ar || .14; let hh = H, w = hh * ar;
    if (w > 90){ w = 90; hh = w / ar; } if (w < 8){ w = 8; hh = Math.min(240, w / ar); }
    return { w: Math.round(w), html: `<button class="ssp photo" data-ssp="${esc(b.isbn)}" style="height:${Math.round(hh)}px;width:${(Math.round(w * 10) / 10)}px" aria-label="${esc(b.title)}"><img data-spid="${esc(b.spine.id)}" data-own="${esc(own)}" alt=""></button>` };
  }
  const ya = ART[b.isbn];
  if (ya?.ar){ const w = Math.max(10, Math.min(70, H * ya.ar));   // 예스24 책등 (실제 두께 비율)
    return { w: Math.round(w), html: `<button class="ssp photo yes" data-ssp="${esc(b.isbn)}" style="height:${H}px;width:${Math.round(w * 10) / 10}px" aria-label="${esc(b.title)}"><img src="${artSide(ya)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentNode.classList.add('nophoto');this.remove()"></button>` }; }
  const [bg, ink] = palOf(b), pg = +b.pages || 0, hv = hashN(b.isbn + 'w');
  const w = pg ? Math.round(Math.max(18, Math.min(44, H * (.035 + pg / 6000)))) : 16 + hv % 6;   // 쪽수를 모르면 얇은 책 쪽으로 (시집 · 그림책이 두꺼워 보이지 않게)   // 진짜 책등(가로/세로 0.04~0.12)에 가깝게
  const au = authorsOf(b).split(/[,·]/)[0].trim().slice(0, 5);
  return { w, html: `<button class="ssp${hv % 3 ? '' : ' band'}${w < 30 ? ' thin' : ''}" data-ssp="${esc(b.isbn)}" style="height:${H}px;width:${w}px;background:${bg};color:${ink}" aria-label="${lb}"><span class="ssp-t">${esc(b.title)}</span>${w >= 36 && au ? `<span class="ssp-a">${esc(au)}</span>` : ''}</button>` };
}
/* 책장 묶어 보기: 장르 · 꽂은 곳 · 읽기 상태 (고른 것은 기억해요. 처음엔 꽂은 곳을 넣은 책이 절반 미만이면 장르로) */
const SHELF_BY = [['genre', '장르'], ['shelf', '꽂은 곳'], ['status', '읽기 상태']];
/* 도서관 분류(KDC) 10개: ISBN 부가기호 셋째 자리가 KDC 대분류예요. 없으면 장르로 짐작해요 */
const KDC10 = ['총류', '철학', '종교', '사회과학', '자연과학', '기술과학', '예술', '언어', '문학', '역사'];
const G2K = { 총류: 0, 인문: 1, 종교: 2, '경제·경영': 3, 교육: 3, 사회: 3, 과학: 4, '기술·실용': 5, 예술: 6, 언어: 7, 시: 8, 에세이: 8, 한국문학: 8, 외국문학: 8, 여행: 9, 역사: 9 };
const kdcOf = b => { const a = String(b.addCode || '').replace(/\D/g, ''); if (a.length === 5) return +a[2]; const g = G2K[b.genre]; return g ?? -1; };
const shelfByNow = books => { const v = store.get('shelfBy', ''); if (v) return v; const mine = books.filter(owns); return mine.filter(b => b.shelf).length * 2 >= mine.length && mine.length ? 'shelf' : 'genre'; };
const shelfKey = (b, by) => by === 'kdc' ? (kdcOf(b) >= 0 ? `${kdcOf(b)}00 ${KDC10[kdcOf(b)]}` : '분류 미정')
  : !owns(b) && by !== 'status' ? '갖고 싶은 책'
  : by === 'genre' ? (b.genre || '기타') : by === 'status' ? ({ reading: '읽는 중', done: '다 읽음', want: '읽고 싶음' }[b.status] || '읽고 싶음') : (b.shelf || '꽂은 곳 미정');
function shelfHTML(books, { own, groups = true, width, by = 'shelf' } = {}){
  const map = new Map();
  for (const b of books){ const k = groups ? shelfKey(b, by) : ''; if (!map.has(k)) map.set(k, []); map.get(k).push(b); }
  const LAST = ['기타', '꽂은 곳 미정', '갖고 싶은 책', '분류 미정'], ORDER = { '읽는 중': 0, '다 읽음': 1, '읽고 싶음': 2 };
  const by2 = new Map([...map].sort(([a, x], [b, y]) => by === 'kdc' ? (a === '분류 미정') - (b === '분류 미정') || a.localeCompare(b) : by === 'status' ? (ORDER[a] ?? 9) - (ORDER[b] ?? 9) : (LAST.indexOf(a) - LAST.indexOf(b)) || (by === 'genre' ? y.length - x.length : 0)));
  const avail = Math.max(200, (width || 342) - 34), GAP = 2;   // 카드 안쪽 16 · 16 + 선 1 · 1
  return `<div class="shelfv">${[...by2].map(([k, bs]) => {
    const rows = [[]]; let used = 0;
    for (const b of bs){ const sp = shelfSpine(b, own); if (rows.at(-1).length && used + sp.w > avail){ rows.push([]); used = 0; } rows.at(-1).push(sp.html); used += sp.w + GAP; }
    const ph = bs.filter(b => b.spine?.id).length;
    return `<section class="shelf-card">${k ? `<div class="shelf-hd"><h3>${esc(k)}</h3><span>${bs.length}권${ph ? ` · 책등 사진 ${ph}` : ''}</span></div>` : ''}${rows.map(r => `<div class="shelf-row">${r.join('')}</div>`).join('')}</section>`;
  }).join('')}</div>`;
}
const spineURL = (id, own) => own && SB_URL ? `${SB_URL}/storage/v1/object/public/photos/${own}/sp/${id}.jpg` : '';
/* 예스24 책등 · 뒷표지 (supabase/53 · 함수 spine): ISBN → 상품 번호 · 책등 비율. 이 기기에 30일 기억해요 */
const artSide = (a, z = 'L') => `https://image.yes24.com/goods/${a.s || a.i}/SIDE/${z}`, artBack = (a, z = 'XL') => `https://image.yes24.com/goods/${a.s || a.i}/BACK/${z}`, artFront = (a, z = 'XL') => `https://image.yes24.com/goods/${a.s || a.i}/${z}`;   // 책장 책등은 L(약 2KB)   // 펼쳐 보기 · 3D는 책등과 같은 판으로
async function loadArt(isbns){
  const now = Date.now(), need = [...new Set(isbns)].filter(i => /^97[89]\d{10}$/.test(i) && !(ART[i] && now - ART[i].at < (ART[i].i ? 30 : 7) * 864e5));
  if (!need.length) return false;
  for (let k = 0; !sb && k < 20; k++) await new Promise(r => setTimeout(r, 300));   // 서버 연결 전이면 잠깐 기다려요
  if (!sb) return false;
  let fixed = 0;
  const put = r => { const a = ART[r.isbn] = { i: r.item_id || '', s: r.side_id || '', ar: r.side_ar || 0, b: !!r.has_back, f: !!r.front_ok, at: now };
    const mine = findBook(r.isbn), yu = y24(a); if (mine && yu && mine.cover !== yu){ mine.cover = yu; fixed++; } };   // 내 서재 표지도 예스24로 (다른 화면도 같은 표지)
  const { data } = await sb.from('book_art').select('isbn,item_id,side_id,side_ar,has_back,front_ok').in('isbn', need.slice(0, 200));
  (data || []).forEach(put);
  const left = need.filter(i => !(data || []).some(r => r.isbn === i));
  if (sbUser) for (let k = 0; k < left.length && k < 60; k += 20){   // 처음 보는 책만 서버가 예스24에서 찾아요
    try { const { data: d } = await sb.functions.invoke('spine?isbn=' + left.slice(k, k + 20).join(','), { method: 'GET' }); Object.values(d || {}).forEach(put); } catch {}
  }
  store.set('art3', ART); if (fixed) saveLib(); return need.some(i => ART[i]?.ar) || fixed > 0;   // 새 책등이 생겼을 때만 다시 그려요
}
function artSpines(root){   // 내 책등 사진이 없는 책은 예스24 책등으로 바꿔 끼워요
  root.querySelectorAll('.ssp[data-ssp]:not(.photo)').forEach(bt => {
    const a = ART[bt.dataset.ssp]; if (!a?.ar) return;
    const H = parseFloat(bt.style.height) || 180, w = Math.max(10, Math.min(70, H * a.ar));
    bt.className = 'ssp photo yes'; bt.style.background = ''; bt.style.width = Math.round(w * 10) / 10 + 'px';
    bt.innerHTML = `<img src="${artSide(a)}" alt="" loading="lazy" referrerpolicy="no-referrer">`;
    bt.querySelector('img').onerror = () => { a.ar = 0; bt.classList.remove('photo', 'yes'); bt.classList.add('nophoto'); bt.innerHTML = ''; };
  });
}
function fillSpines(root){
  artSpines(root);
  const isb = [...root.querySelectorAll('.ssp[data-ssp]:not(.photo)')].map(b => b.dataset.ssp);
  if (isb.length) loadArt(isb).then(ch => { if (!ch || !root.isConnected) return; if (view === 'library' && libMode === 'shelf') renderLib(); else artSpines(root); });
  root.querySelectorAll('img[data-spid]').forEach(async im => {
    if (im.src) return;
    const u = await photoURL(im.dataset.spid) || spineURL(im.dataset.spid, im.dataset.own);
    const fail = () => { const bt = im.closest('.ssp'); if (bt){ bt.classList.remove('photo'); bt.classList.add('nophoto'); } im.remove(); };
    if (!u) return fail();
    im.onerror = fail; im.src = u;
  });
}
// 네 점(사각형)을 반듯한 직사각형으로 펴요 (원근 보정)
function homography(src, W, H){   // 출력 (0,0)(W,0)(W,H)(0,H) → 원본 네 점
  const dst = [[0, 0], [W, 0], [W, H], [0, H]], A = [], bb = [];
  for (let i = 0; i < 4; i++){ const [x, y] = dst[i], [u, v] = src[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); bb.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); bb.push(v); }
  for (let c = 0; c < 8; c++){   // 가우스 소거
    let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [bb[c], bb[p]] = [bb[p], bb[c]];
    for (let r = 0; r < 8; r++){ if (r === c) continue; const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; bb[r] -= f * bb[c]; }
  }
  return bb.map((v, i) => v / A[i][i]);
}
function warpQuad(srcCanvas, q){
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const sw = (d(q[0], q[1]) + d(q[3], q[2])) / 2, sh = (d(q[0], q[3]) + d(q[1], q[2])) / 2;
  const H = Math.round(Math.min(1600, Math.max(360, sh))), W = Math.round(Math.max(16, Math.min(H * 1.2, H * sw / sh)));
  const [a, b, c, dd, e, f, g, h] = homography(q, W, H);
  const sc = srcCanvas.getContext('2d', { willReadFrequently: true }), S = sc.getImageData(0, 0, srcCanvas.width, srcCanvas.height), sd = S.data, SW = S.width, SH = S.height;
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  const oc = out.getContext('2d'), O = oc.createImageData(W, H), od = O.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++){
    const z = g * x + h * y + 1, u = (a * x + b * y + c) / z, v = (dd * x + e * y + f) / z;
    const x0 = Math.max(0, Math.min(SW - 2, u | 0)), y0 = Math.max(0, Math.min(SH - 2, v | 0)), fx = Math.max(0, Math.min(1, u - x0)), fy = Math.max(0, Math.min(1, v - y0));
    const i00 = (y0 * SW + x0) * 4, i10 = i00 + 4, i01 = i00 + SW * 4, i11 = i01 + 4, o = (y * W + x) * 4;
    for (let k = 0; k < 3; k++) od[o + k] = (sd[i00 + k] * (1 - fx) + sd[i10 + k] * fx) * (1 - fy) + (sd[i01 + k] * (1 - fx) + sd[i11 + k] * fx) * fy;
    od[o + 3] = 255;
  }
  // 살짝 선명하게 (언샤프 마스크)
  const src2 = new Uint8ClampedArray(od), A = .35;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++){ const o = (y * W + x) * 4;
    for (let k2 = 0; k2 < 3; k2++){ const m = (src2[o - 4 + k2] + src2[o + 4 + k2] + src2[o - W * 4 + k2] + src2[o + W * 4 + k2]) / 4; od[o + k2] = src2[o + k2] + (src2[o + k2] - m) * A; } }
  oc.putImageData(O, 0, 0);
  return out;
}
/* 책등 자동 찾기: 사진에서 책등의 양옆 세로선 · 위아래 가로선을 찾아 네 모서리를 돌려줘요.
   frame(점선 틀, 원본 좌표 네 점)이 있으면 그 둘레에서, 없으면(앨범) 사진 가운데에서 찾아요. */
function autoSpine(src, frame){
  const SW = src.width, SH = src.height;
  let fx0, fx1, fy0, fy1;
  if (frame){ fx0 = Math.min(frame[0][0], frame[3][0]); fx1 = Math.max(frame[1][0], frame[2][0]); fy0 = Math.min(frame[0][1], frame[1][1]); fy1 = Math.max(frame[2][1], frame[3][1]); }
  else { fx0 = SW * .4; fx1 = SW * .6; fy0 = SH * .05; fy1 = SH * .95; }
  const fw = fx1 - fx0, fh = fy1 - fy0;
  const rx0 = Math.max(0, fx0 - (frame ? fw * .25 : SW * .4)), rx1 = Math.min(SW, fx1 + (frame ? fw * .25 : SW * .4));
  const ry0 = Math.max(0, fy0 - fh * (frame ? .1 : .05)), ry1 = Math.min(SH, fy1 + fh * (frame ? .1 : .05));
  const sc = Math.min(360 / (ry1 - ry0), 480 / (rx1 - rx0)), w = Math.max(8, Math.round((rx1 - rx0) * sc)), h = Math.max(8, Math.round((ry1 - ry0) * sc));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const cx = cv.getContext('2d', { willReadFrequently: true }); cx.filter = 'blur(1px)'; cx.drawImage(src, rx0, ry0, rx1 - rx0, ry1 - ry0, 0, 0, w, h);
  const px = cx.getImageData(0, 0, w, h).data;
  // 색 차이로 경계를 봐요 (밝기만 보면 회색 · 보라처럼 밝기가 비슷한 책을 못 나눠요)
  const gx = new Float32Array(w * h), gy = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++){
    const i = y * w + x; let sx = 0, sy = 0;
    for (let c = 0; c < 3; c++){
      const P = o => px[(i + o) * 4 + c];
      sx += Math.abs((P(-w + 1) + 2 * P(1) + P(w + 1)) - (P(-w - 1) + 2 * P(-1) + P(w - 1)));
      sy += Math.abs((P(w - 1) + 2 * P(w) + P(w + 1)) - (P(-w - 1) + 2 * P(-w) + P(-w + 1)));
    }
    gx[i] = sx / 2; gy[i] = sy / 2;
  }
  // 세로선: 위 x0 → 아래 x1 (기울기 ±17° 정도까지)
  // 경계 문턱값: 사진 전체 세로 경계 세기의 중간값 기준 (잡음 · 천 무늬는 넘지 못하게)
  const GT = (() => { const a = []; for (let i = w + 1; i < w * h - w - 1; i += 7) a.push(gx[i]); a.sort((p, q) => p - q); return Math.max(18, a[a.length >> 1] * 2.5); })();
  const D = Math.round(h * .3), lines = [];
  for (let x0 = 1; x0 < w - 1; x0++) for (let dx = -D; dx <= D; dx += 2){
    const x1 = x0 + dx; if (x1 < 1 || x1 >= w - 1) continue;
    let s = 0, n = 0, cv = 0;
    let m2 = 0;
    for (let y = 2; y < h - 2; y += 2){ const x = Math.round(x0 + dx * y / h), i = y * w + x, v = gx[i] - .5 * gy[i]; s += v; n++; if (y > h * .2 && y < h * .8){ m2++; if (v > GT) cv++; } }
    lines.push([x0, x1, s / n, cv / Math.max(1, m2)]);
  }
  const k = sc, ccx = ((fx0 + fx1) / 2 - rx0) * k, half = fw * k / 2;
  // 가운데 위치(mid)마다 가장 뚜렷한 선 하나 → 주변보다 뚜렷한 봉우리만 후보로
  // 사진 속 책들은 대개 같은 각도로 서 있어요 → 기울기마다 뚜렷한 선 5개의 합이 가장 큰 기울기 쪽 선만 써요
  const byDx = new Map();
  for (const l of lines){ const d = l[1] - l[0]; if (!byDx.has(d)) byDx.set(d, []); byDx.get(d).push(l[2]); }
  let dxDom = 0, dScore = -1;
  for (const [d, arr] of byDx){ const t = arr.sort((a, b) => b - a).slice(0, 5).reduce((a, b) => a + b, 0); if (t > dScore){ dScore = t; dxDom = d; } }
  // 비스듬히 찍으면 왼쪽 · 오른쪽 선이 평행하지 않아요(원근) → 선마다 기울기를 따로 두고, (위치, 기울기) 둘 다에서 주변보다 뚜렷한 선만 후보로
  const tol = Math.max(4, h * .15), grid = new Map(), key = (m, d) => m * 4096 + (d + 2048);
  const band = lines.filter(l => Math.abs((l[1] - l[0]) - dxDom) <= tol);
  for (const l of band){ const kk = key(Math.round((l[0] + l[1]) / 2), l[1] - l[0]); if (!grid.has(kk) || grid.get(kk)[2] < l[2]) grid.set(kk, l); }
  const peaks = [...grid.values()].filter(l => { const m = Math.round((l[0] + l[1]) / 2), d0 = l[1] - l[0];
    for (let dm = -4; dm <= 4; dm++) for (let dd = -4; dd <= 4; dd += 2){ if (!dm && !dd) continue; const o = grid.get(key(m + dm, d0 + dd)); if (o && o[2] > l[2]) return false; } return true; });
  const pick = (cand, want) => {   // 뚜렷한 봉우리 가운데 기대 위치(점선 틀 가장자리 · 가운데)에 가장 가까운 것
    if (!cand.length) return null;
    const mx = Math.max(...cand.map(l => l[2])); if (mx < 8) return null;
    return cand.filter(l => l[2] >= Math.max(7, mx * .32)).sort((a, b) => Math.abs((a[0] + a[1]) / 2 - want) - Math.abs((b[0] + b[1]) / 2 - want))[0];
  };
  const minHalf = Math.max(2, w * .015);
  const mid = l => (l[0] + l[1]) / 2;
  const colAt = (x, y) => { const i = (Math.max(0, Math.min(h - 1, Math.round(y))) * w + Math.max(0, Math.min(w - 1, Math.round(x)))) * 4; return [px[i], px[i + 1], px[i + 2]]; };
  const cdist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const med = cs => [0, 1, 2].map(c => cs.map(v => v[c]).sort((a, b) => a - b)[cs.length >> 1]);
  const lineX = (l, y) => l[0] + (l[1] - l[0]) * y / h;
  const side = (l, dir) => { const cs = []; for (let y = h * .2; y <= h * .8; y += 3) cs.push(colAt(lineX(l, y) + dir * 3, y)); return med(cs); };
  // 책등은 양쪽 가장자리 안쪽 색이 같고, 위아래로 길게 이어진 경계예요.
  // 그런 짝(왼쪽 · 오른쪽) 가운데 바깥쪽을 골라요 → 라벨 테두리(안쪽 짝)나 옆 책 경계(색이 다른 짝)를 피해요
  const longs = peaks.filter(l => l[3] >= .45 && l[2] >= 6);
  const near = (arr, dir) => arr.sort((a, b) => dir * (mid(b) - mid(a))).slice(0, 10);
  const Ls = near(longs.filter(l => mid(l) < ccx - minHalf), 1), Rs = near(longs.filter(l => mid(l) > ccx + minHalf), -1);
  const maxW = frame ? fw * k * 1.3 : w * .3;
  let L = null, R = null, bestS = -1e9;
  const inL = new Map(Ls.map(l => [l, side(l, 1)])), inR = new Map(Rs.map(l => [l, side(l, -1)]));
  for (const a of Ls) for (const b of Rs){
    const wd = mid(b) - mid(a); if (wd > maxW || wd < minHalf * 2) continue;
    const sc2 = (a[3] + b[3]) / 2 - cdist(inL.get(a), inR.get(b)) / 120 + .1 * wd / maxW;
    if (sc2 > bestS){ bestS = sc2; L = a; R = b; }
  }
  const Lc = peaks.filter(l => mid(l) < ccx - minHalf), Rc = peaks.filter(l => mid(l) > ccx + minHalf);
  if (!L) L = pick(Lc, frame ? ccx - half : ccx - minHalf);
  if (!R) R = pick(Rc, frame ? ccx + half : ccx + minHalf);
  const lx = y => L ? L[0] + (L[1] - L[0]) * y / h : ccx - half, rxF = y => R ? R[0] + (R[1] - R[0]) * y / h : ccx + half;
  // 가로선: 왼쪽 선의 yA → 오른쪽 선의 yB
  const hl = (yA, yB) => { let s = 0, n = 0; const xa = lx(yA), xb = rxF(yB); for (let t = .12; t <= .88; t += .04){ const x = Math.round(xa + (xb - xa) * t), y = Math.round(yA + (yB - yA) * t); if (x < 1 || x >= w - 1 || y < 1 || y >= h - 1) continue; const i = y * w + x; s += gy[i] - .5 * gx[i]; n++; } return n ? s / n : 0; };
  const sw = Math.max(4, rxF(h / 2) - lx(h / 2)), E = Math.max(2, Math.round(sw * .3)), top = [], bot = [];   // 위 · 아래 끝도 비스듬할 수 있어요
  const dPerp = -Math.round(sw * ((L ? L[1] - L[0] : 0) + (R ? R[1] - R[0] : 0)) / 2 / h);   // 위 · 아래 끝은 책등과 직각에 가까워요
  for (let yA = 1; yA < h - 1; yA++) for (let d = dPerp - E; d <= dPerp + E; d += 1){ const yB = yA + d; if (yB < 1 || yB >= h - 1) continue; (yA + yB < h ? top : bot).push([yA, yB, hl(yA, yB)]); }
  // 책 몸통 색(가운데 부분의 중간값) — 위 · 아래 끝 바로 안쪽이 이 색과 이어지는 선을 골라요 (띠 무늬 · 선반 끝 대신)
  const refs = []; for (let y = h * .15; y <= h * .85; y += 4) for (const t of [.25, .5, .75]) refs.push(colAt(lx(y) + (rxF(y) - lx(y)) * t, y));
  const inside = (l, dy) => { let d = 0, n = 0; for (let t = .2; t <= .8; t += .1){ const y = l[0] + (l[1] - l[0]) * t + dy, x = lx(y) + (rxF(y) - lx(y)) * t, c = colAt(x, y); d += Math.min(...refs.map(r => cdist(c, r))); n++; } return d / n; };
  const outer = (c, isTop) => {
    if (!c.length) return null; const mx = Math.max(...c.map(l => l[2])); if (mx < 12) return null;
    const ok = c.filter(l => l[2] >= Math.max(9, mx * .12)).sort((a, b) => isTop ? (a[0] + a[1]) - (b[0] + b[1]) : (b[0] + b[1]) - (a[0] + a[1]));
    return ok.find(l => inside(l, isTop ? 4 : -4) < 32) || ok[0];
  };
  // 책등이 어디서 시작해 어디서 끝나는지: 양옆 경계선이 실제로 보이는 줄들의 가장 긴 구간 (손 · 배경까지 늘어나지 않게)
  let T = null, B = null;
  if (L && R){
    const sL = side(L, 1), sR = side(R, -1), tL = Math.max(20, Math.min(48, cdist(sL, side(L, -1)) * .5)), tR = Math.max(20, Math.min(48, cdist(sR, side(R, 1)) * .5));
    const th = Math.max(22, Math.min(45, Math.min(tL, tR)));
    const edgeAt = (fx, y) => { const x = Math.round(fx(y)); let m = 0; for (let d = -1; d <= 1; d++){ const xx = x + d; if (xx > 0 && xx < w - 1) m = Math.max(m, gx[y * w + xx] - .5 * gy[y * w + xx]); } return m > GT * .7; };
    const cIn = y => { const a = colAt(lx(y) + 3, y), b2 = colAt(rxF(y) - 3, y); return [(a[0] + b2[0]) / 2, (a[1] + b2[1]) / 2, (a[2] + b2[2]) / 2]; };
    // 가운데에서 위 · 아래로 한 줄씩 넓혀요: 바로 앞 줄들 색과 이어지고(그늘처럼 서서히 바뀌는 건 따라가요) 옆 경계가 보이는 동안
    const grow = (y0, dir) => {
      let ref = med([-4, -2, 0, 2, 4].map(d => cIn(Math.max(1, Math.min(h - 2, y0 + d))))), last = y0, gap = 0; const G = Math.max(3, Math.round(h * .03));
      for (let y = y0; y > 0 && y < h - 1; y += dir){
        const c = cIn(y), ok = cdist(c, ref) < th && (edgeAt(lx, y) || edgeAt(rxF, y));
        if (ok){ last = y; gap = 0; ref = ref.map((v, i) => v * .85 + c[i] * .15); } else if (++gap > G) break;
      }
      return last;
    };
    const y0 = Math.round(frame ? ((fy0 + fy1) / 2 - ry0) * k : h / 2);
    const bS = grow(y0, -1), bE = grow(y0, 1);
    if (bS >= 0 && bE - bS > h * .2){
      const ref = sL.map((v, i) => (v + sR[i]) / 2);
      const segMed = (l, dy) => { const cs = []; for (let t = .15; t <= .85; t += .05){ const y = l[0] + (l[1] - l[0]) * t + dy, x = lx(y) + (rxF(y) - lx(y)) * t; cs.push(colAt(x, y)); } return med(cs); };
      const near = (c, y0, dir) => {   // dir: 안쪽 방향 (위 끝 +1, 아래 끝 -1)
        const r = Math.max(5, h * .1), cs = c.filter(l => Math.abs((l[0] + l[1]) / 2 - y0) <= r);
        let bb = null, bv = 14;
        for (const l of cs){ const ci = segMed(l, 3 * dir), co = segMed(l, -3 * dir), con = cdist(ci, co), din = cdist(ci, ref);
          if (din > Math.max(26, con * .6)) continue;
          if (con < 20) continue;   // 경계라고 할 만한 것 중 책등이 끝나는 곳(구간 끝)에 가장 가까운 것, 기울기는 책등과 직각에 가까울수록
          const v = -Math.abs((l[0] + l[1]) / 2 - y0) - Math.abs((l[1] - l[0]) - dPerp) * .6 + con * .02; if (bb === null || v > bv){ bv = v; bb = l; } }
        return bb || [y0, y0 + dPerp, 0];
      };
      T = near(top, bS, 1); B = near(bot, bE, -1);
    }
  }
  if (!T) T = outer(top, true); if (!B) B = outer(bot, false);
  const yT = T ? [T[0], T[1]] : [frame ? (fy0 - ry0) * k : 1, frame ? (fy0 - ry0) * k : 1];
  const yB2 = B ? [B[0], B[1]] : [frame ? (fy1 - ry0) * k : h - 1, frame ? (fy1 - ry0) * k : h - 1];
  const back = (x, y) => [rx0 + x / k, ry0 + y / k];
  return { q: [back(lx(yT[0]), yT[0]), back(rxF(yT[1]), yT[1]), back(rxF(yB2[1]), yB2[1]), back(lx(yB2[0]), yB2[0])], sure: !!(L && R && bestS > -1e9) };
}
globalThis.kkAutoSpine = autoSpine;
let spStream = null;
function spClose(){ spStream?.getTracks().forEach(t => t.stop()); spStream = null; $('spCam')?.remove(); document.body.classList.remove('sp-open'); }
async function spineShoot(b, queue = []){   // queue: 이어서 찍을 책 isbn 목록
  spClose();
  const total = queue.length + 1;
  const box = document.createElement('div'); box.id = 'spCam'; box.className = 'spcam';
  document.body.appendChild(box); document.body.classList.add('sp-open');
  const X = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  const toCanvas = src => { const sw = src.videoWidth || src.width, sh = src.height && !src.videoHeight ? src.height : src.videoHeight, k = Math.min(1, 3200 / Math.max(sw, sh)), c = document.createElement('canvas'); c.width = Math.round(sw * k); c.height = Math.round(sh * k); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c; };
  // 1) 카메라
  const camStep = async () => {
    box.innerHTML = `<div class="sp-top"><button class="sp-x" data-spx aria-label="닫기">${X}</button><span style="flex:1">책등 하나를 점선 안에 맞춰 주세요</span>${queue.length ? `<button class="sp-auto" data-spskip>건너뛰기</button>` : ''}</div>
      <div class="sp-stage"><video playsinline muted autoplay></video><div class="sp-frame" aria-hidden="true"></div></div>
      <p class="sp-name">${total > 1 ? `${total - queue.length} / ${total}권 · ` : ''}『${esc(b.title)}』</p>
      <div class="sp-bar"><label class="sp-alb">앨범<input type="file" accept="image/*" hidden></label><button class="sp-shut" aria-label="찍기"><span></span></button><span class="sp-alb" style="visibility:hidden">앨범</span></div>`;
    const v = box.querySelector('video');
    box.querySelector('[data-spskip]')?.addEventListener('click', nextBook);
    box.querySelector('input[type=file]').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const bm = await createImageBitmap(f, { imageOrientation: 'from-image' }); spStream?.getTracks().forEach(t => t.stop()); autoStep(toCanvas(bm), null); } catch { toast('사진을 열지 못했어요'); } };
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw 0;
      spStream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 } } });
      v.srcObject = spStream; await v.play().catch(() => {});
      const tr = spStream.getVideoTracks()[0], cap = tr.getCapabilities?.() || {};
      if (cap.focusMode?.includes('continuous')) tr.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
    } catch { box.querySelector('.sp-stage').insertAdjacentHTML('beforeend', '<p class="sp-nocam">카메라를 쓸 수 없어요.<br>앨범에서 책등 사진을 골라 주세요.</p>'); box.querySelector('.sp-shut').disabled = true; }
    box.querySelector('.sp-shut').onclick = async e => {
      if (!v.videoWidth) return;
      const sh = e.currentTarget; sh.disabled = true; box.querySelector('.sp-stage').classList.add('flash');
      // 화면의 점선 틀이 영상의 어디인지 (영상 좌표, 0~1)
      const st = v.getBoundingClientRect(), fr = box.querySelector('.sp-frame').getBoundingClientRect(), VW = v.videoWidth, VH = v.videoHeight;
      const k = Math.max(st.width / VW, st.height / VH), ox = (st.width - VW * k) / 2, oy = (st.height - VH * k) / 2;
      const N = (x, y) => [(x - st.left - ox) / k / VW, (y - st.top - oy) / k / VH];
      const nq = [N(fr.left, fr.top), N(fr.right, fr.top), N(fr.right, fr.bottom), N(fr.left, fr.bottom)];
      // 카메라 원본 사진이 영상보다 훨씬 선명해요 (안드로이드 크롬 등). 안 되면 영상 장면을 써요
      let c = null;
      try {
        if (!window.ImageCapture) throw 0;
        const blob = await Promise.race([new ImageCapture(spStream.getVideoTracks()[0]).takePhoto(), new Promise((_, no) => setTimeout(() => no(0), 4000))]);
        const bm = await createImageBitmap(blob, { imageOrientation: 'from-image' });
        if (Math.max(bm.width, bm.height) > Math.max(VW, VH)) c = toCanvas(bm);
      } catch {}
      if (!c) c = toCanvas(v);
      // 영상은 원본 사진의 가운데를 잘라낸 것으로 보고 좌표를 옮겨요
      const PW = c.width, PH = c.height, s2 = (VW / VH < PW / PH) ? PH / VH : PW / VW, ex = (PW - VW * s2) / 2, ey = (PH - VH * s2) / 2;
      const q = nq.map(([u, w2]) => [ex + u * VW * s2, ey + w2 * VH * s2]);
      spStream?.getTracks().forEach(t => t.stop()); spStream = null;
      autoStep(c, q);
    };
  };
  // 다음 책으로 (이어서 찍기)
  const nextBook = () => {
    spStream?.getTracks().forEach(t => t.stop()); spStream = null;
    let nb = null; while (queue.length && !(nb = findBook(queue.shift())));
    if (!nb){ spClose(); if (view === 'library') renderLib(); return; }
    b = nb; camStep();
  };
  // 2) 자동으로 잘라서 바로 미리 보기 (어긋나면 직접 맞추기)
  const autoStep = (c, frame) => {
    let r; try { r = autoSpine(c, frame); } catch { r = null; }
    let q = r?.q || frame || null;
    if (q && frame){   // 점선 틀에 맞춰 찍었으니: 틀에서 크게 벗어난 변은 틀 가장자리로 돌려요
      const fx0 = Math.min(frame[0][0], frame[3][0]), fx1 = Math.max(frame[1][0], frame[2][0]), fy0 = Math.min(frame[0][1], frame[1][1]), fy1 = Math.max(frame[2][1], frame[3][1]), fw = fx1 - fx0, fh = fy1 - fy0;
      const lx = (q[0][0] + q[3][0]) / 2, rx = (q[1][0] + q[2][0]) / 2, ty = (q[0][1] + q[1][1]) / 2, by = (q[2][1] + q[3][1]) / 2;
      const badL = lx < fx0 - fw * .2 || lx > fx0 + fw * .75, badR = rx > fx1 + fw * .2 || rx < fx1 - fw * .75, narrow = rx - lx < fw * .12;
      if (badL || narrow){ q[0] = [fx0, q[0][1]]; q[3] = [fx0, q[3][1]]; }
      if (badR || narrow){ q[1] = [fx1, q[1][1]]; q[2] = [fx1, q[2][1]]; }
      if (ty < fy0 - fh * .15 || ty > fy0 + fh * .35){ q[0] = [q[0][0], fy0]; q[1] = [q[1][0], fy0]; }
      if (by > fy1 + fh * .15 || by < fy1 - fh * .35){ q[2] = [q[2][0], fy1]; q[3] = [q[3][0], fy1]; }
    }
    adjStep(c, q, true);
  };
  // 2-1) 네 모서리 직접 맞추기
  const adjStep = (c, q, fromAuto) => {
    const W = c.width, H = c.height;
    if (!q) q = [[W * .4, H * .1], [W * .6, H * .1], [W * .6, H * .9], [W * .4, H * .9]];
    q = q.map(([x, y]) => [Math.max(0, Math.min(W, x)), Math.max(0, Math.min(H, y))]);
    box.innerHTML = `<div class="sp-top"><button class="sp-x" data-spx aria-label="닫기">${X}</button><span style="flex:1">${fromAuto ? '책등이 맞게 잘렸는지 봐 주세요 · 어긋나면 모서리를 끌어요' : '네 모서리를 끌어 책등에 맞춰 주세요'}</span><button class="sp-auto" data-spauto>자동 맞추기</button></div>
      <div class="sp-stage sp-adj"><div class="sp-img"><svg class="sp-poly" preserveAspectRatio="none"><polygon/></svg>${[0, 1, 2, 3].map(i => `<i class="sp-h" data-h="${i}"></i>`).join('')}</div><div class="sp-mini" aria-label="잘린 책등 미리 보기"></div></div>
      <div class="sp-bar"><button class="sp-btn sp-gh" data-spre>다시 찍기</button><button class="sp-btn" data-spok>${queue.length ? '꽂고 다음 책 찍기' : '이대로 꽂기'}</button></div>`;
    const wrap = box.querySelector('.sp-img'), stage = box.querySelector('.sp-stage');
    c.className = 'sp-canvas'; wrap.prepend(c);
    const fit = () => { const cs = getComputedStyle(stage), pw = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight), ph = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
      const k = Math.min((stage.clientWidth - pw) / W, (stage.clientHeight - ph) / H); wrap.style.width = W * k + 'px'; wrap.style.height = H * k + 'px'; return k; };
    let k = fit();
    const svg = wrap.querySelector('svg'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const mini = box.querySelector('.sp-mini');
    const pv = () => { try { const o = warpQuad(c, q); o.className = 'sp-out'; mini.replaceChildren(o); } catch { mini.replaceChildren(); } };
    const draw = () => { wrap.querySelectorAll('.sp-h').forEach((h, i) => { h.style.left = q[i][0] * k + 'px'; h.style.top = q[i][1] * k + 'px'; }); svg.querySelector('polygon').setAttribute('points', q.map(p => p.join(',')).join(' ')); };
    pv();
    draw(); addEventListener('resize', () => { k = fit(); draw(); }, { once: true });
    wrap.addEventListener('pointerdown', e => {
      const h = e.target.closest('.sp-h'); if (!h) return; e.preventDefault(); h.setPointerCapture(e.pointerId); h.classList.add('on');
      const i = +h.dataset.h, r = wrap.getBoundingClientRect();
      const mv = ev => { q[i] = [Math.max(0, Math.min(W, (ev.clientX - r.left) / k)), Math.max(0, Math.min(H, (ev.clientY - r.top) / k))]; draw(); };
      const up = () => { h.classList.remove('on'); h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); pv(); };
      h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    });
    box.querySelector('[data-spre]').onclick = camStep;
    box.querySelector('[data-spauto]').onclick = () => { try { const r = autoSpine(c, null); r.q.forEach((p, i) => { q[i] = [Math.max(0, Math.min(W, p[0])), Math.max(0, Math.min(H, p[1]))]; }); draw(); pv(); if (!r.sure) toast('책등 가장자리를 잘 못 찾았어요. 직접 맞춰 주세요'); } catch { toast('자동으로 찾지 못했어요'); } };
    box.querySelector('[data-spok]').onclick = e => { let out; try { out = warpQuad(c, q); } catch { return toast('책등을 펴지 못했어요. 모서리를 다시 맞춰 주세요'); } saveSp(out, e.currentTarget); };
  };
  // 3) 미리 보기 → 저장
  const prevStep = (out, c, q, sure) => {
    box.innerHTML = `<div class="sp-top"><button class="sp-x" data-spx aria-label="닫기">${X}</button><span>${sure === undefined ? '책등 미리 보기' : '자동으로 잘랐어요'}</span></div>
      <div class="sp-stage sp-prev"><div class="sp-pv"></div></div>
      ${sure === undefined ? '' : `<p class="sp-name">${sure ? '잘못 잘렸으면 「직접 맞추기」로 고쳐 주세요' : '책등 가장자리가 흐릿해요. 「직접 맞추기」로 확인해 주세요'}</p>`}
      <div class="sp-bar"><button class="sp-btn sp-gh" data-spback>${sure === undefined ? '모서리 다시 맞추기' : '직접 맞추기'}</button><button class="sp-btn" data-spuse>${queue.length ? '꽂고 다음 책 찍기' : '이 책등 꽂기'}</button></div>`;
    const pv = box.querySelector('.sp-pv'); out.className = 'sp-out'; pv.appendChild(out);
    box.querySelector('[data-spback]').onclick = () => adjStep(c, q);
    box.querySelector('[data-spuse]').onclick = e => saveSp(out, e.target);
  };
  const saveSp = async (out, btn) => {
    {
      btn.disabled = true; const e = { target: btn };
      const blob = await new Promise(ok => out.toBlob(ok, 'image/jpeg', .92));
      const id = 'sp_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      try { await idb.put(id, blob); } catch { e.target.disabled = false; return toast('책등을 저장하지 못했어요'); }
      const bk = findBook(b.isbn) || b, old = bk.spine?.id;
      bk.spine = { id, ar: +(out.width / out.height).toFixed(4) }; bk.touched = Date.now();
      saveLib(); if (old) idb.del(old).catch(() => {});
      if (view === 'library') renderLib();
      if (queue.length){ toast(`『${bk.title}』 책등을 꽂았어요`); return nextBook(); }
      spClose(); toast('책등을 꽂았어요');
    };
  };
  box.addEventListener('click', e => { if (e.target.closest('[data-spx]')) spClose(); });
  camStep();
}

/* 친구 */
async function loadCloudFriends(){
  const uid = sbUser.id;
  const { data, error } = await sb.from('friendships').select('*').or(`requester.eq.${uid},addressee.eq.${uid}`);
  if (error) throw error;
  const other = r => r.requester === uid ? r.addressee : r.requester;
  await loadProfiles(data.map(other));
  cf.friends = data.filter(r => r.status === 'accepted').map(other);
  cf.incoming = data.filter(r => r.status === 'pending' && r.addressee === uid).map(r => r.requester);
  cf.outgoing = data.filter(r => r.status === 'pending' && r.requester === uid).map(r => r.addressee);
  cf.books = {};
  if (cf.friends.length){
    const { data: bs } = await sb.from('books').select('user_id,isbn,title:data->>title,status:data->>status,progress:data->>progress,page:data->>page,pages:data->>pages,added:data->>addedAt,own:data->>own').in('user_id', cf.friends);
    for (const b of (bs || []).filter(b => b.own !== 'false')) (cf.books[b.user_id] ||= []).push(b);
    for (const k in cf.books) cf.books[k].sort((a, b) => (+b.added || 0) - (+a.added || 0));
  }
  cf.at = Date.now();
}
function cloudRecent(list){
  const r = list.find(b => b.status === 'reading');
  if (r) return `「${r.title}」 읽는 중${pageText(r) ? ' · ' + pageText(r) : ''}`;
  return list[0] ? `최근에 「${list[0].title}」${josa(list[0].title, '을', '를')} 꽂았어요` : '아직 꽂은 책이 없어요';
}
async function renderCloudFriends(refresh = true){
  $('myCode').textContent = myCode;
  document.querySelector('.codecard p').textContent = `초대 링크를 보내세요. 친구가 링크로 가입해서 책을 3권 꽂으면 ${ptN(INVITE_PT)}를 드려요.`;
  if (!cf.at){ $('fList').innerHTML = '<div class="mk-empty">불러오는 중…</div>'; try { await loadCloudFriends(); } catch (e){ $('fList').innerHTML = `<div class="mk-empty">친구 목록을 불러오지 못했어요<br><small>${esc(e.message || '')}</small></div>`; return; } refresh = false; }
  else if (refresh && Date.now() - cf.at > 3000) Promise.all([loadCloudFriends(), loadLoans()]).then(() => view === 'friends' && renderCloudFriends(false)).catch(() => {});
  if (view !== 'friends') return;
  const mine = new Set(lib.map(b => b.isbn)), shared = id => (cf.books[id] || []).filter(b => mine.has(b.isbn)).length;
  $('reqSec').innerHTML = (cf.incoming.length ? `<h2>받은 요청 <span>${cf.incoming.length}</span></h2>` + cf.incoming.map(id => `<div class="req">${avatarHTML(id)}
      <span class="grow"><b>${esc(nickOf(id))}${badgeHTML(id)}</b><small>${esc(PC[id]?.friend_code || '')}</small></span>
      <button class="mini-btn" data-crej="${id}">거절</button><button class="mini-btn pri" data-cacc="${id}">수락</button></div>`).join('') : '')
    + (cf.outgoing.length ? `<h2 style="margin-top:8px">보낸 요청 <span style="color:var(--mute)">${cf.outgoing.length}</span></h2>` + cf.outgoing.map(id => `<div class="req">${avatarHTML(id)}
      <span class="grow"><b>${esc(nickOf(id))}${badgeHTML(id)}</b><small>수락을 기다리는 중</small></span><button class="mini-btn" data-ccan="${id}">취소</button></div>`).join('') : '')
    + '<div id="cSearch"></div>';
  const q = $('fq').value.trim().toLowerCase();
  const list = cf.friends.map(id => ({ id, n: shared(id) })).sort((a, b) => b.n - a.n).filter(({ id }) => !q || nickOf(id).toLowerCase().includes(q) || (PC[id]?.friend_code || '').toLowerCase().includes(q));
  $('fCount').textContent = cf.friends.length;
  $('fList').innerHTML = list.length ? `<div class="flist">${list.map(({ id, n }) => `<button class="frow" data-cfr="${id}">${avatarHTML(id, 40)}
      <span class="grow" style="min-width:0"><b>${esc(nickOf(id))}${badgeHTML(id)} <span>· 서재 ${(cf.books[id] || []).length}권</span></b><small>${esc(cloudRecent(cf.books[id] || []))}</small></span>
      <span class="chip">같은 책 ${n}</span></button>`).join('')}</div>`
    : `<div class="empty" style="padding:24px 16px;background:#fff;border:1px solid var(--line);border-radius:16px;text-align:center;color:var(--mute);font-size:14px">${q ? `내 친구 중에 「${esc(q)}」는 없어요` : '아직 친구가 없어요.<br>위의 초대 버튼으로 링크를 보내거나, 오른쪽 위 + 로 친구 코드를 입력하세요.'}</div>`;
  if (q.length >= 2) cloudSearch();
  updateReqDot();
}
let csT = 0;
function cloudSearch(){
  clearTimeout(csT);
  csT = setTimeout(async () => {
    if (view !== 'friends') return;
    const q = $('fq').value.trim();
    if (!$('cSearch')) return renderCloudFriends();
    if (q.length < 2){ $('cSearch').innerHTML = ''; return renderCloudFriends(); }
    const code = q.toUpperCase().replace(/\s/g, '');
    const { data } = /^BOOK-\d{4,6}$/.test(code) ? await sb.from('profiles').select('id,nick,friend_code,badge,badge_note,creator_badge,is_official').eq('friend_code', code)
      : await sb.from('profiles').select('id,nick,friend_code,badge,badge_note,creator_badge,is_official').ilike('nick', `%${q.replace(/[%_]/g, '')}%`).limit(10);
    const rows = (data || []).filter(p => p.id !== sbUser.id && p.nick);
    rows.forEach(p => PC[p.id] = { ...(PC[p.id] || {}), ...p, badge: p.badge ?? null });
    $('cSearch').innerHTML = rows.length ? `<h2 style="margin-top:8px">찾은 사람</h2>` + rows.map(p => {
      const st = cf.friends.includes(p.id) ? '친구' : cf.outgoing.includes(p.id) ? '요청 보냄' : cf.incoming.includes(p.id) ? '' : null;
      return `<div class="req">${avatarHTML(p.id)}<span class="grow"><b>${esc(p.nick)}${badgeHTML(p.id)}</b><small>${esc(p.friend_code)}</small></span>
        ${st === null ? `<button class="mini-btn pri" data-creq="${p.id}">친구 요청</button>` : st === '' ? `<button class="mini-btn pri" data-cacc="${p.id}">수락</button>` : `<small style="color:var(--mute)">${st}</small>`}</div>`;
    }).join('') : `<p style="margin:8px 0 0;font-size:13px;color:var(--mute)">「${esc(q)}」로 찾은 사람이 없어요. 친구 코드(BOOK-000000)로 찾으면 정확해요.</p>`;
  }, 350);
}
async function friendAct(kind, id){
  const uid = sbUser.id;
  let r;
  if (kind === 'req'){
    if (cf.incoming.includes(id)) return friendAct('acc', id);
    r = await sb.from('friendships').insert({ requester: uid, addressee: id });
    if (!r.error) toast(`${nickOf(id)}님에게 친구 요청을 보냈어요`);
  } else if (kind === 'acc'){
    r = await sb.from('friendships').update({ status: 'accepted' }).eq('requester', id).eq('addressee', uid);
    if (!r.error) toast(`${nickOf(id)}님과 친구가 되었어요`);
  } else if (kind === 'rej' || kind === 'can' || kind === 'del'){
    r = await sb.from('friendships').delete().or(`and(requester.eq.${uid},addressee.eq.${id}),and(requester.eq.${id},addressee.eq.${uid})`);
    if (!r.error) toast({ rej: '요청을 거절했어요', can: '요청을 취소했어요', del: '친구를 끊었어요' }[kind]);
  }
  if (r?.error) toast(/duplicate/.test(r.error.message) ? '이미 요청했어요' : '실패했어요: ' + r.error.message);
  cf.at = 0; $('fq').value = ''; if (view === 'friends') renderCloudFriends();
}
$('v-friends').addEventListener('click', e => {
  if (!sbUser) return;
  for (const k of ['req', 'acc', 'rej', 'can']){ const b = e.target.closest(`[data-c${k}]`); if (b){ b.disabled = true; return friendAct(k, b.getAttribute(`data-c${k}`)); } }
  const fr = e.target.closest('[data-cfr]'); if (fr){ openProfile(fr.dataset.cfr); }
});
function cloudAddSheet(prefill = ''){
  sheet(`<h3>친구 추가</h3><p style="margin:0 0 8px;color:var(--mute);font-size:14px">친구의 친구 코드를 입력하세요. 친구 화면 위쪽 파란 카드에 있어요.</p>
    <form class="inrow" id="caForm"><input class="inp" id="caIn" value="${esc(prefill)}" placeholder="BOOK-000000" autocapitalize="characters" aria-label="친구 코드"><button class="sbtn">찾기</button></form><div id="caOut" style="margin-top:16px"></div>`, s => {
    const go = async () => {
      const code = s.querySelector('#caIn').value.toUpperCase().replace(/\s/g, ''), out = s.querySelector('#caOut');
      if (code === myCode) return out.innerHTML = '<p style="margin:0;color:var(--mute)">내 코드예요 🙂</p>';
      const { data } = await sb.from('profiles').select('id,nick,friend_code').eq('friend_code', code).maybeSingle();
      if (!data?.nick) return out.innerHTML = '<p style="margin:0;color:#C0392B">이 코드를 쓰는 사람이 없어요</p>';
      PC[data.id] = data;
      const st = cf.friends.includes(data.id) ? '이미 친구예요' : cf.outgoing.includes(data.id) ? '이미 요청을 보냈어요' : '';
      out.innerHTML = `<div class="req">${avatarHTML(data.id)}<span class="grow"><b>${esc(data.nick)}</b><small>${esc(data.friend_code)}</small></span>${st ? `<small>${st}</small>` : `<button class="mini-btn pri" id="caReq">${cf.incoming.includes(data.id) ? '수락' : '친구 요청'}</button>`}</div>`;
      out.querySelector('#caReq')?.addEventListener('click', () => { closeSheet(); friendAct('req', data.id); });
    };
    s.querySelector('#caForm').addEventListener('submit', e => { e.preventDefault(); go(); });
    if (prefill) go(); else s.querySelector('#caIn').focus();
  });
}
/* 초대 링크(?add=친구코드&t=비밀토큰)로 들어오면: 가입·로그인 뒤 바로 친구가 돼요. 토큰이 없거나 틀리면 친구 요청 창을 띄워요.
   소셜 로그인으로 다른 페이지에 다녀와도 남도록 localStorage에 하루 동안 둬요 */
let inviteTok = '';
const inviteQS = () => sbUser && myCode ? `add=${encodeURIComponent(myCode)}${inviteTok ? '&t=' + inviteTok : ''}` : '';
async function checkPendingAdd(){
  const p = store.get('pendingAdd', null); if (!p || !sbUser || !profile) return;
  store.set('pendingAdd', null);
  if (!p.code || p.code === myCode || Date.now() - (p.at || 0) > 864e5) return;
  sb.rpc('claim_invite', { p_code: p.code }).then(() => {}, () => {});   // 새로 가입했으면 초대한 친구에게 포인트(책 3권을 꽂으면)
  if (p.t){
    const { data, error } = await sb.rpc('accept_invite_friend', { p_code: p.code, p_token: p.t });
    if (!error && data === 'ok'){
      const { data: who } = await sb.from('profiles').select('id,nick,friend_code').eq('friend_code', p.code).maybeSingle();
      if (who) PC[who.id] = { ...(PC[who.id] || {}), ...who };
      cf.at = 0; try { await loadCloudFriends(); } catch {}
      toast(`${who?.nick || '친구'}님과 친구가 됐어요! 서로의 서재를 볼 수 있어요`); location.hash = 'friends'; return;
    }
  }
  location.hash = 'friends'; setTimeout(() => cloudAddSheet(p.code), 400);
}
(() => {
  const q = new URLSearchParams(location.search), add = q.get('add'), t = q.get('t');
  if (add && /^BOOK-\d{4,6}$/.test(add)){
    store.set('pendingAdd', { code: add, t: t && /^[0-9a-f-]{36}$/i.test(t) ? t : '', at: Date.now() });
    q.delete('add'); q.delete('t'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash);
    if (!SB_URL) toast('친구 추가는 로그인 서버가 연결돼야 해요');
  }
})();

async function openPendingReview(){   // 검색 페이지에서 온 글 열기
  const v = store.get('rvPending', ''); if (!v || !sbUser) return;
  store.set('rvPending', '');
  const [owner, id] = v.split(':');
  const { data } = await sb.rpc('user_reviews', { p_user: owner, p_limit: 200 });
  const r = (data || []).find(x => x.id === id && x.data);
  if (!r) return toast('그 독후감을 찾지 못했어요 · 글쓴이가 공개 범위를 바꿨을 수 있어요');
  const post = { ...r.data, id: r.id, key: `c:${r.author}:${r.id}`, owner: r.author, writer: r.nick || '알 수 없음', code: r.author, cloud: true, friend: cf.friends.includes(owner), likesN: r.likes, cmtsN: r.comments, liked: r.liked, at: r.data.at || Date.parse(r.at) };
  const box = (bookRevs['u:' + owner] ||= { list: [], at: Date.now() }); box.list = [post, ...(box.list || []).filter(x => x.key !== post.key)];
  rpKey = post.key; rpFrom = 'reviews'; location.hash = 'rpost';
}
async function setAvatar(file){   // 가운데를 정사각형으로 잘라 320px JPEG로 올려요. file이 null이면 지워요
  const uid = sbUser.id, old = PC[uid]?.avatar;
  let path = null;
  if (file){
    const bm = await createImageBitmap(file, { imageOrientation: 'from-image' }), m = Math.min(bm.width, bm.height), c = document.createElement('canvas'); c.width = c.height = 320;
    c.getContext('2d').drawImage(bm, (bm.width - m) / 2, (bm.height - m) / 2, m, m, 0, 0, 320, 320);
    const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .88));
    path = `${uid}/av/${Date.now().toString(36)}.jpg`;
    const up = await sb.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error;
  }
  const { error } = await sb.from('profiles').update({ avatar: path }).eq('id', uid); if (error) throw error;
  PC[uid] = { ...PC[uid], avatar: path };
  if (old && old !== path) sb.storage.from('photos').remove([old]).catch(() => {});
  drawNavMe(); if (view === 'my') renderMy?.();
}
function openProfile(id){
  if (!id) return; if (sbUser && id === sbUser.id){ location.hash = 'my'; return; }
  fsId = id; fsTab = cf.friends.includes(id) ? 'all' : 'rv'; location.hash = 'fshelf';
}

/* ---------- 작가 프로필 · 작가의 글 (55_authors.sql) ----------
   소개는 위키백과에서 가져와요. 동명이인이 섞이지 않게, 문서에 이 작가의 책 제목이 나올 때만 보여 줘요.
   글은 운영자가 본인 확인을 한 작가만 쓰고, 좋아요 · 답글은 로그인한 누구나 남겨요. */
const auKey = s => String(s || '').replace(/\s/g, '').toLowerCase();
const auTitle = t => unent(t || '').replace(/\s*[(\[].*$/, '').split(/\s*[:：]\s*|\s+-\s+/)[0].trim();   // 『아몬드(리커버)』와 『아몬드』는 같은 책
let auFeed = { at: 0, list: null, off: false };
const auWiki = new Map();
function openAuthor(name){
  name = auClean(name)[0] || String(name || '').trim();
  if (!name || (view === 'author' && auKey(au.name) === auKey(name))) return;
  au = { name, back: { view, current: view === 'result' ? current : null, isOwned, resFrom, au } };   // 작가 → 책 → 다른 작가로 이어져도 온 길 그대로 돌아가요
  if (view === 'author') renderAuthor(); else location.hash = 'author';
}
$('auBack').addEventListener('click', () => {
  const b = au.back || {};
  if (b.view === 'result' && b.current){ resFrom = b.resFrom; resChild = 'author'; if (resFrom === 'author') au = b.au; openResult(b.current, b.isOwned); }   // 작가 → 다른 책을 보고 왔어도 처음 책으로
  else if (b.view === 'author'){ au = b.au; renderAuthor(); }
  else location.hash = b.view || 'home';
});
const auMention = (text, t) => {   // 두세 글자 제목(『흰』 『모순』)은 따옴표 안이나 줄 맨 앞에 있을 때만 믿어요
  const n = s => s.replace(/[^0-9a-z가-힣]/gi, '').toLowerCase(), k = n(t); if (!k) return false;
  if (k.length >= 4) return n(text).includes(k);
  const e = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); return new RegExp(`(^|[《『〈「<"“‘'])[\\s*·-]*${e}\\s*([》』〉」>"”’'(,:–-]|$)`, 'm').test(text);
};
async function wikiAuthor(name, titles){
  const api = q => fetch('https://ko.wikipedia.org/w/api.php?origin=*&action=query&format=json&formatversion=2&' + q, T()).then(r => r.ok ? r.json() : Promise.reject(r.status));
  const cand = [`${name} (작가)`, `${name} (소설가)`, `${name} (시인)`, name].join('|');
  const j = await api('redirects=1&prop=extracts|pageimages|pageprops|info&exintro=1&explaintext=1&exlimit=max&piprop=thumbnail&pithumbsize=240&inprop=url&ppprop=disambiguation|wikibase_item&titles=' + encodeURIComponent(cand));
  const pages = (j.query?.pages || []).filter(p => !p.missing && p.extract && !(p.pageprops && 'disambiguation' in p.pageprops)).sort((a, b) => /\)$/.test(b.title) - /\)$/.test(a.title));
  for (const p of pages){
    const full = (await api('prop=extracts&explaintext=1&pageids=' + p.pageid)).query?.pages?.[0]?.extract || '';
    if (!titles.some(t => auMention(full, t))) continue;
    let bio = ''; for (const s of p.extract.replace(/\s+/g, ' ').match(/.+?(?:다\.|$)\s*/g) || []){ if (bio && (bio + s).length > 220) break; bio += s; }
    return { bio: bio.trim(), img: p.thumbnail?.source || '', url: p.fullurl || '', info: p.pageprops?.wikibase_item ? await wikiInfo(p.pageprops.wikibase_item).catch(() => null) : null };
  }
  return null;
}
/* 작가 정보 표: 작가 본인(또는 운영자)이 적은 정보가 먼저, 없으면 위키데이터 */
const AU_INFO = [['job', '직업', '예: 소설가'], ['alias', '다른 이름', '예: 필명, 영문 이름'], ['birth', '출생', '예: 1990.03.01. 서울'], ['field', '분야', '예: 청소년 소설'], ['org', '소속', ''], ['edu', '학력', ''], ['debut', '데뷔', '예: 2020년 소설 『제목』'], ['award', '수상', '예: 2026 제25회 유관순횃불상, 2024 용인시장 표창'], ['act', '활동', '예: 강연, 공연']];
const AU_LINK = [['site', '홈페이지'], ['blog', '블로그'], ['insta', '인스타그램'], ['youtube', '유튜브'], ['tiktok', '틱톡']];
async function wikiInfo(id){
  const api = q => fetch('https://www.wikidata.org/w/api.php?origin=*&action=wbgetentities&format=json&' + q, T()).then(r => r.ok ? r.json() : Promise.reject(r.status));
  const c = (await api('props=claims&ids=' + encodeURIComponent(id))).entities?.[id]?.claims || {};
  const all = p => { const l = (c[p] || []).filter(x => x.rank !== 'deprecated' && x.mainsnak?.datavalue), top = l.filter(x => x.rank === 'preferred'); return top.length ? top : l; };
  const val = x => x.mainsnak.datavalue.value, year = x => +(x.qualifiers?.P585?.[0]?.datavalue?.value?.time || '').slice(1, 5) || 0;
  const date = p => { const v = all(p)[0] && val(all(p)[0]), m = v?.time?.match(/^\+(\d{4})-(\d\d)-(\d\d)/); return !m || v.precision < 9 ? '' : v.precision >= 11 ? `${m[1]}.${m[2]}.${m[3]}.` : `${m[1]}년`; };
  const award = all('P166').sort((a, b) => year(b) - year(a)).slice(0, 4), ent = { job: all('P106').slice(0, 3), born: all('P19').slice(0, 1), org: all('P463').slice(0, 3), edu: all('P69').slice(0, 3), award };
  const ids = [...new Set(Object.values(ent).flat().map(x => val(x).id).filter(Boolean))];
  const L = ids.length ? (await api('props=labels&languages=ko&ids=' + ids.join('|'))).entities || {} : {}, ko = x => L[val(x).id]?.labels?.ko?.value || '';   // 한국어 이름이 없는 항목은 빼요
  const list = k => ent[k].map(ko).filter(Boolean).join(', '), one = (p, re) => all(p).map(val).find(v => typeof v === 'string' && re.test(v)) || '';
  const dead = date('P570'), ig = one('P2003', /^[\w.]+$/), yt = one('P2397', /^[\w-]+$/), tt = one('P7085', /^[\w.]+$/);
  const o = { job: list('job'), birth: [date('P569'), list('born')].filter(Boolean).join(' '), dead, org: list('org'), edu: list('edu'), award: award.map(x => ko(x) && `${year(x) ? year(x) + '년 ' : ''}${ko(x)}`).filter(Boolean).join(', '),
    site: one('P856', /^https?:\/\//), insta: ig && 'https://www.instagram.com/' + ig, youtube: yt && 'https://www.youtube.com/channel/' + yt, tiktok: tt && 'https://www.tiktok.com/@' + tt };
  return Object.values(o).some(Boolean) ? o : null;
}
/* 수상: 「2024 용인시장표창, 2026년 제25회 유관순횃불상」처럼 쉼표로 이어 적은 걸 연도별 한 줄씩, 최근 것부터 (사진 옆 좁은 칸이 아니라 카드 너비 전체로) */
function auAwardHTML(t){
  const l = String(t || '').split(/\s*[,，;；\n]\s*/).map(x => x.trim()).filter(Boolean).map(x => { const m = x.match(/^((?:19|20)\d{2})\s*년?\s*[.)·-]?\s*(.+)$/); return m ? { y: m[1], n: m[2] } : { y: '', n: x }; })
    .sort((a, b) => (b.y || '0').localeCompare(a.y || '0'));
  return l.length ? `<div class="au-aw"><h3>수상 <b>${l.length}</b></h3><ol>${l.map(a => `<li><span>${esc(a.y)}</span>${esc(a.n)}</li>`).join('')}</ol></div>` : '';
}
function auFactsHTML(o){
  const rows = AU_INFO.filter(([k]) => k !== 'job' && k !== 'alias' && k !== 'award').flatMap(([k, l]) => [[l, esc(o[k] || '')], ...(k === 'birth' ? [['사망', esc(o.dead || '')]] : [])]);
  rows.push(['사이트', AU_LINK.filter(([k]) => /^https?:\/\//i.test(o[k] || '')).map(([k, l]) => `<a href="${esc(o[k])}" target="_blank" rel="noopener nofollow">${l}</a>`).join('')]);
  return rows.filter(r => r[1]).map(([l, v]) => `<div${l === '사이트' ? ' class="lk"' : ''}><dt>${l}</dt><dd>${v}</dd></div>`).join('');
}
function auInfoSheet(){
  const me = au, o = me.info?.info || {}, own = me.page?.author?.user_id === sbUser?.id, fld = (k, l, ph, t = 'text') => `<label class="fld"><span>${l}</span><input class="inp" type="${t}" name="${k}" maxlength="200" value="${esc(o[k] || '')}" placeholder="${esc(ph)}" autocomplete="off"></label>`;
  sheet(`<h3>${esc(me.name)} 작가 정보</h3><p style="margin:0 0 16px;color:var(--mute);font-size:14px;line-height:1.6">${own ? '적은 정보는 누구나 볼 수 있어요. 공개하고 싶은 것만 적어 주세요.' : '작가가 공식적으로 공개한 정보만 적어 주세요. 누구나 볼 수 있어요.'}</p>
    <form id="auInfo" class="au-form"><div class="fld au-ph"><span>사진</span><div class="au-phrow"><span class="au-pic au-phv" style="background:${avOf(me.name)[0]};color:${avOf(me.name)[1]}">${esc(me.name.slice(0, 1))}${o.photo ? `<img src="${esc(avURL(o.photo))}" alt="">` : ''}</span>
      <div class="au-phbtn"><label class="sbtn ghostb">사진 고르기<input type="file" accept="image/*" id="auPhFile" hidden></label><button type="button" class="sbtn ghostb" id="auPhDel"${o.photo ? '' : ' hidden'}>사진 빼기</button>
      <small>작가가 공개한 사진이나 출판사 · 작가가 쓰도록 허락한 사진만 올려 주세요</small></div></div><input type="hidden" name="photo" value="${esc(o.photo || '')}"></div>${AU_INFO.map(x => fld(...x)).join('')}<label class="fld"><span>소개</span><textarea class="inp" name="intro" maxlength="500">${esc(o.intro || '')}</textarea></label>
    ${AU_LINK.map(([k, l]) => fld(k, l, 'https://', 'url')).join('')}
    <div class="acts"><button type="button" class="sbtn ghostb" data-x>취소</button><button class="sbtn">저장하기</button></div></form>`, s => {
    let pick = null; const f = s.querySelector('#auInfo'), pv = s.querySelector('.au-phv'), del = s.querySelector('#auPhDel');
    const show = url => { pv.querySelector('img')?.remove(); if (url){ const i = new Image(); i.src = url; i.alt = ''; pv.append(i); } del.hidden = !url; };
    s.querySelector('#auPhFile').addEventListener('change', e => { const file = e.target.files?.[0]; if (!file) return; pick = file; show(URL.createObjectURL(file)); });
    del.addEventListener('click', () => { pick = null; f.photo.value = ''; show(''); });
    f.addEventListener('submit', async e => {
    e.preventDefault(); const btn = e.target.querySelector('.sbtn:not(.ghostb)'); btn.disabled = true;
    const old = o.photo || '';
    if (pick) try {   // 가운데를 정사각형으로 잘라 480px JPEG로, 내 폴더(내 아이디/au/)에 올려요
      const bm = await createImageBitmap(pick, { imageOrientation: 'from-image' }), m = Math.min(bm.width, bm.height), c = document.createElement('canvas'); c.width = c.height = 480;
      c.getContext('2d').drawImage(bm, (bm.width - m) / 2, (bm.height - m) / 2, m, m, 0, 0, 480, 480);
      const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .88)), path = `${sbUser.id}/au/${Date.now().toString(36)}.jpg`;
      const up = await sb.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error;
      f.photo.value = path; pick = null;
    } catch { btn.disabled = false; return toast('사진을 올리지 못했어요 · 다른 사진으로 해 보세요'); }
    const { data, error } = await sb.rpc('author_info_save', { p_name: me.name, p_info: Object.fromEntries(new FormData(e.target)) }); btn.disabled = false; if (error) return auErr(error);
    if (old && old !== f.photo.value && old.startsWith(sbUser.id + '/')) sb.storage.from('photos').remove([old]).catch(() => {});   // 바꾼 예전 사진은 지워요 (내가 올린 것만)
    me.info = data || null; closeSheet(true); if (au === me && view === 'author') drawAuthor(); toast('작가 정보를 저장했어요');
  }); });
}
async function authorBooks(name){
  const key = getKey(); let docs = null;
  if (key) docs = await fetch('https://dapi.kakao.com/v3/search/book?target=person&size=50&query=' + encodeURIComponent(name), { ...T(), headers: { Authorization: 'KakaoAK ' + key } }).then(r => r.ok ? r.json() : null).then(j => j?.documents, () => null);
  else if (sb){ const { data } = await sb.rpc('author_books', { p_name: name }); docs = Array.isArray(data) ? data : null; }
  const list = docs ? docs.map(kakaoDoc).filter(b => b.isbn) : await searchText(name);
  const out = new Map(), by = b => (b.authors || []).some(a => auKey(a) === auKey(name));
  for (const b of [...lib.filter(by), ...list.filter(by)]){ const k = auKey(auTitle(b.title)); if (k && !out.has(k)) out.set(k, b); }   // 같은 책의 여러 판은 하나로, 내 서재에 있는 판 먼저
  return [...out.values()].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}
async function renderAuthor(){
  const me = au;
  drawAuthor(); if (me.ld) return; me.ld = true;
  const page = async () => { if (!sb) return; const [{ data, error }, inf] = await Promise.all([sb.rpc('author_page', { p_name: me.name }), sb.rpc('author_info', { p_name: me.name })]); me.infoOk = !inf.error && inf.data !== undefined; me.info = inf.data?.info ? inf.data : null; if (!error && data?.posts){ me.page = data; if (data.author) await loadProfiles(sbUser ? [data.author.user_id] : []).catch(() => {}); } };
  const books = async () => { me.books = await authorBooks(me.name).catch(() => null); if (!me.books){ me.books = []; me.err = true; } };
  const seen = me.back?.current?.title;
  await Promise.all([page().catch(() => {}).then(() => { if (au === me && view === 'author') drawAuthor(); }), books().then(() => { if (au === me && view === 'author') drawAuthor(); })]);
  const wkey = me.name + '|' + (seen || '');   // 같은 이름이라도 어떤 책에서 들어왔는지에 따라 다른 사람일 수 있어요
  if (!auWiki.has(wkey)){   // 서버(author 함수)가 위키백과 · 위키데이터에서 찾아 저장해 둔 걸 받아요. 서버가 안 되면 이 기기에서 직접 찾아요
    const titles = [...new Set([seen, ...me.books.map(b => b.title)].map(auTitle).filter(Boolean))].slice(0, 30);
    // 이름이 같은 작가를 나누는 기준: 누른 책 + 내 서재에 있는 이 작가의 책
    const mineT = [...new Set([seen, ...lib.filter(b => (b.authors || []).some(a => auKey(a) === auKey(me.name))).map(b => b.title)].map(auTitle).filter(Boolean))].slice(0, 10);
    let got;
    try { const r = await fetch(`${SB_URL}/functions/v1/author?name=${encodeURIComponent(me.name)}&titles=${encodeURIComponent(titles.join('|'))}&seen=${encodeURIComponent(mineT.join('|'))}`, { ...T(), cache: 'no-cache' }); /* 폰에 남은 예전 「정보 없음」 답 말고 서버에 새로 저장된 걸 받아요 */ const j = r.ok ? await r.json() : null; if (j && !j.error){ got = j.data || null; me.others = Array.isArray(j.others) ? j.others : []; } } catch {}
    if (got === undefined) try { got = await wikiAuthor(me.name, titles); } catch {}   // 연결이 안 되면 소개 없이 보여요
    if (got !== undefined) auWiki.set(wkey, { got, others: me.others || [] });
  }
  me.wiki = auWiki.get(wkey)?.got || null; me.others = auWiki.get(wkey)?.others || [];
  if (me.others.length){   // 「이름이 같은 다른 작가」의 책은 쓴 책에서 빼서 아래에 따로
    const tk = t => auKey(auTitle(t)), grp = me.others.map(o => ({ label: o.label, keys: new Set(o.titles.map(tk)), books: [] }));
    me.books = me.books.filter(b => { const g = grp.find(g => g.keys.has(tk(b.title))); if (!g) return true; g.books.push(b); return false; });
    me.otherBooks = grp.filter(g => g.books.length);
  }
  if (au === me && view === 'author') drawAuthor();
}
function drawAuthor(){
  const { name, wiki: w, books, page } = au, a = page?.author, mine = !!a && a.user_id === sbUser?.id, [bg, ink] = avOf(name), typed = $('auText')?.value || '';
  const img = au.info?.info?.photo ? avURL(au.info.info.photo) : a?.avatar ? avURL(a.avatar) : w?.img;   // 작가 정보에 올린 사진 → 작가 프로필 사진 → 위키백과
  const tab = a ? au.tab || 'posts' : 'books';
  const I = au.info, o = I?.info || w?.info || {}, aw = auAwardHTML(o.award), facts = auFactsHTML(o), has = facts || aw, intro = I?.info?.intro || '', bio = intro || w?.bio || '', wikiOn = (!I && has) || (!intro && w?.bio);
  const line = [o.alias, o.job].filter(Boolean).map(esc).join(' · ') || (books ? (books.length ? `찾은 책 ${books.length}권` : '') : '불러오는 중…');
  const pic = `<span class="au-pic" style="background:${bg};color:${ink}">${esc(name.slice(0, 1))}${img ? `<img src="${esc(img)}" alt="${esc(name)}" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}</span>`;
  $('auBody').innerHTML = `<div class="au-head"><h2>${esc(name)}${a ? '<span class="nbadge author">본인 확인된 작가</span>' : ''}</h2>${line ? `<p>${line}</p>` : ''}</div>
    <div class="desc-box au-card"><div class="au-info">${facts ? `<dl>${facts}</dl>` : bio ? `<p class="au-intro">${esc(bio)}</p>` : `<p class="au-none">${!au.page && !books ? '불러오는 중…' : aw ? '' : '아직 알려진 정보가 없어요'}</p>`}${pic}</div>${aw}
      ${facts && bio ? `<p class="au-intro">${esc(bio)}</p>` : ''}
      ${I ? `<p class="rec-by">${I.self ? '작가가 직접 관리하는 정보예요' : '꽂다 운영자가 정리한 정보예요'} · ${isoDate(new Date(I.at)).replaceAll('-', '.')}.</p>` : ''}
      ${w?.src === 'web' && (wikiOn || (!I && has)) ? `<p class="rec-by">AI(Claude)가 웹 검색으로 찾아 정리했어요 · 틀린 곳이 있을 수 있어요 · 출처 ${(w.sources || []).filter(u => /^https:\/\//.test(u)).slice(0, 4).map((u, i) => `<a href="${esc(u)}" target="_blank" rel="noopener nofollow">${i + 1}</a>`).join(' ')}</p>`
      : wikiOn || (!I && has && (w?.src === 'wikidata' || w?.src === 'nlk')) ? `<p class="rec-by">${w.src === 'enwiki' ? `<a href="${esc(w.url)}" target="_blank" rel="noopener">영어 위키백과</a>(CC BY-SA 4.0)를 우리말로 ` : w.src === 'nlk' ?`<a href="${esc(w.url)}" target="_blank" rel="noopener">국립중앙도서관 저자정보</a>` : w.src === 'wikidata' ? `<a href="${esc(w.url)}" target="_blank" rel="noopener">위키데이터</a>(CC0)` :`${w.url ? `<a href="${esc(w.url)}" target="_blank" rel="noopener">위키백과</a>` : '위키백과'} (CC BY-SA 4.0)${!I && has ? ' · 위키데이터' : ''}`}${w.src === 'enwiki' ? '옮겼어요' : '에서 가져왔어요'}</p>` : ''}
      ${au.infoOk && sbUser && (mine || isOff(sbUser.id)) ? `<button type="button" class="sbtn ghostb" data-auinfo>${I ? '작가 정보 고치기' : '작가 정보 적기'}</button>` : ''}</div>
    ${a ? `<div class="seg au-seg" role="radiogroup" aria-label="작가 보기"><button type="button" role="radio" data-autab="posts" aria-checked="${tab === 'posts'}">작가의 글</button><button type="button" role="radio" data-autab="books" aria-checked="${tab === 'books'}">쓴 책</button></div>` : ''}
    ${tab === 'posts' ?`${mine ? `<form class="au-write" id="auForm"><textarea class="inp" id="auText" maxlength="500" placeholder="독자에게 하고 싶은 말을 적어 보세요" aria-label="글 내용"></textarea><button class="sbtn">글 올리기</button></form>` : ''}
      <div class="au-posts">${page.posts.map(auPostHTML).join('') || `<div class="mk-empty">${mine ? '첫 글을 올려 보세요. 독자가 좋아요와 답글을 남길 수 있어요.' : '아직 올린 글이 없어요.'}</div>`}</div>`
    : `${a ? '' : '<h2 class="au-h">쓴 책</h2>'}${!books ? '<div class="mk-empty">책을 찾는 중…</div>' : books.length ? `<div class="lib-grid">${books.map((b, i) => `<button type="button" class="bk" data-aub="${i}">${cover(b, findBook(b.isbn) ? '내 서재' : '')}<span class="t">${esc(auTitle(b.title))}</span><span class="s">${esc(String(b.date || '').slice(0, 4))}</span></button>`).join('')}</div>`
      : `<div class="mk-empty">${au.err ? '책을 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요.' : '이 작가의 다른 책을 찾지 못했어요.'}</div>`}
      ${(au.otherBooks || []).map((g, gi) => g.label === '확인 안 됨' ? '' : `${au.otherBooks.findIndex(x => x.label !== '확인 안 됨') === gi ? `<h2 class="au-h au-oh">이름이 같은 다른 작가</h2><p class="au-osub">국립중앙도서관 저자정보나 웹 검색에서 이 작가와 다른 사람으로 확인된 책이에요</p>` : ''}<h3 class="au-olab">${g.label === '이름이 같은 다른 작가' ? `이름만 같은 ${esc(name)}` : `${esc(name)} · ${esc(g.label)}`}</h3>${auObGrid(g, gi)}`).join('')}
      ${(au.otherBooks || []).map((g, gi) => g.label !== '확인 안 됨' ? '' : `<h2 class="au-h au-oh">같은 이름으로 나온 책</h2><p class="au-osub">이 작가가 쓴 책인지 확인되지 않았어요 · 이름만 같은 다른 사람의 책일 수 있어요</p>${auObGrid(g, gi)}`).join('')}`}
    ${page && !a ? (page.mine?.status === 'wait' ? '<p class="au-claim">작가 확인을 기다리고 있어요. 운영자가 확인하면 글을 쓸 수 있어요.</p>' : page.mine?.status === 'ok' ? '' : '<button type="button" class="fl-link au-claim" data-auclaim>이 작가 본인이에요 · <b>글쓰기 신청하기</b></button>') : ''}`;
  if (typed && $('auText')) $('auText').value = typed;
}
const auObGrid = (g, gi) => `<div class="lib-grid">${g.books.map((b, i) => `<button type="button" class="bk" data-auob="${gi}:${i}">${cover(b, findBook(b.isbn) ? '내 서재' : '')}<span class="t">${esc(auTitle(b.title))}</span><span class="s">${esc(String(b.date || '').slice(0, 4))}</span></button>`).join('')}</div>`;
function auPostHTML(p){
  const nm = p.author || p.nick || '회원', [bg, ink] = avOf(p.author || p.user_id), my = p.user_id === sbUser?.id, R = auRep[p.id];
  return `<article class="au-post" data-aup="${esc(p.id)}"><span class="av3" style="background:${bg};color:${ink}">${esc(nm.slice(0, 1))}${p.avatar ? `<img src="${esc(avURL(p.avatar))}" alt="" loading="lazy" onerror="this.remove()">` : ''}</span>
    <div class="au-tx"><div class="au-by">${p.author ? `<button type="button" data-author="${esc(p.author)}"><b>${esc(nm)}</b><span class="nbadge author">작가</span></button>` : `<b>${esc(nm)}</b>`}<small>${shortDate(p.at)}</small></div>
      <p>${esc(p.body)}</p>${p.hidden ? '<small class="au-hid">운영자가 숨긴 글이라 다른 사람에게는 보이지 않아요</small>' : ''}
      <div class="au-acts"><button type="button" class="rv-act" data-aulike aria-label="좋아요 ${p.likes}개" aria-pressed="${!!p.liked}">${HEART(17)}${p.likes}</button>${p.parent ? '' : `<button type="button" class="rv-act" data-aurep aria-label="답글 ${p.replies}개" aria-expanded="${!!R}">${CMT}${p.replies}</button>`}<span style="flex:1"></span>
        ${my || (p.parent && auOwner(p.parent) === sbUser?.id && sbUser) ? '<button type="button" class="rv-act" data-audel>지우기</button>' : ''}${my ? '' : '<button type="button" class="rv-act" data-aumod>신고</button>'}</div>
      ${R ? `<div class="au-reps">${R.list ? R.list.map(auPostHTML).join('') : '<small>불러오는 중…</small>'}${R.list ? `<form class="inrow" data-aurf><input class="inp" maxlength="500" placeholder="답글 남기기" aria-label="답글" autocomplete="off"><button class="sbtn">등록</button></form>` : ''}</div>` : ''}</div></article>`;
}
const auRep = {};   // 펼친 답글: 글 id → { list }
const auAll = () => [...(au.page?.posts || []), ...(auFeed.list || []), ...Object.values(auRep).flatMap(r => r.list || [])];
const auOwner = id => auAll().find(p => p.id === id)?.user_id;
const auRedraw = () => { if (view === 'author') drawAuthor(); else if (view === 'reviews' && rvTab === 'author') drawAuthorFeed(); };
function auBlocked(uid){   // 차단한 사람의 글 · 답글을 바로 치워요
  const cut = l => l.filter(p => p.user_id !== uid);
  if (au.page){ au.page.posts = cut(au.page.posts); if (au.page.author?.user_id === uid) au.page.author = null; }
  if (auFeed.list) auFeed.list = cut(auFeed.list); for (const r of Object.values(auRep)) if (r.list) r.list = cut(r.list);
  auRedraw();
}
const auErr = e => toast(String(e?.message || '저장하지 못했어요. 잠시 뒤에 다시 해 주세요').replace(/^.*?: /, ''));
function renderAuthorFeed(){
  drawAuthorFeed();
  if (!sb || Date.now() - auFeed.at < 30e3) return; auFeed.at = Date.now();
  sb.rpc('author_feed').then(({ data, error }) => { auFeed.off = !!error || !Array.isArray(data); auFeed.list = Array.isArray(data) ? data : []; if (view === 'reviews' && rvTab === 'author') drawAuthorFeed(); }, () => { auFeed.off = true; auFeed.list ||= []; auRedraw(); });
}
function drawAuthorFeed(){
  const L = auFeed.list;
  $('rvFeed').innerHTML = !L && sb ? '<div class="rv-empty">불러오는 중…</div>' : L?.length ? `<div class="au-posts au-feed">${L.map(auPostHTML).join('')}</div>`
    : `<div class="rv-empty">${auFeed.off ? '작가의 글을 불러오지 못했어요.<br><small>잠시 뒤에 다시 열어 주세요.</small>' : '아직 작가가 올린 글이 없어요.<br><small>작가라면 책 정보에서 내 이름을 눌러 글쓰기를 신청해 보세요.</small>'}</div>`;
}
async function auClick(e){
  const pa = e.target.closest('[data-author]'); if (pa) return openAuthor(pa.dataset.author);
  const el = e.target.closest('[data-aup]'), p = el && auAll().find(x => x.id === el.dataset.aup); if (!p) return;
  if (e.target.closest('[data-aulike]')){
    if (!sbUser) return askLogin('좋아요를 누르려면');
    const on = !p.liked, set = v => auAll().filter(x => x.id === p.id).forEach(x => { if (!!x.liked !== v){ x.liked = v; x.likes = Math.max(0, x.likes + (v ? 1 : -1)); } });
    set(on); auRedraw(); const { error } = await sb.rpc('author_like', { p_id: p.id, p_on: on }); if (error){ set(!on); auRedraw(); auErr(error); }
  } else if (e.target.closest('[data-aurep]')){
    if (auRep[p.id]){ delete auRep[p.id]; return auRedraw(); }
    const R = auRep[p.id] = { list: null }; auRedraw();
    const { data, error } = await sb.rpc('author_replies', { p_post: p.id }); if (error){ delete auRep[p.id]; auErr(error); } else R.list = data || []; auRedraw();
  } else if (e.target.closest('[data-audel]')){
    if (!confirm(p.parent ? '이 답글을 지울까요?' : '이 글을 지울까요? 달린 답글도 함께 지워져요')) return;
    const { error } = await sb.rpc('author_delete', { p_id: p.id }); if (error) return auErr(error);
    if (p.parent) auAll().filter(x => x.id === p.parent).forEach(x => { x.replies = Math.max(0, x.replies - 1); });
    if (au.page) au.page.posts = au.page.posts.filter(x => x.id !== p.id); if (auFeed.list) auFeed.list = auFeed.list.filter(x => x.id !== p.id);
    for (const r of Object.values(auRep)) if (r.list) r.list = r.list.filter(x => x.id !== p.id); delete auRep[p.id]; auRedraw(); toast('지웠어요');
  } else if (e.target.closest('[data-aumod]')) modSheet({ kind: 'author', ref: p.id, user: p.user_id, nick: p.author || p.nick, snap: p.body });
}
async function auSubmit(e){
  const f = e.target, w = f.id === 'auForm', r = f.closest('[data-aurf]'); if (!w && !r) return; e.preventDefault();
  if (!sbUser) return askLogin('답글을 남기려면');
  const inp = f.querySelector('textarea,input'), body = inp.value.trim(), par = w ? null : f.closest('[data-aup]').dataset.aup; if (!body) return inp.focus();
  const btn = f.querySelector('button'); if (btn.disabled) return; btn.disabled = true;
  const { data, error } = await sb.rpc('author_write', { p_body: body, p_parent: par }); btn.disabled = false; if (error || !data) return auErr(error);
  inp.value = '';
  if (w){ au.page.posts.unshift(data); auFeed.at = 0; toast('글을 올렸어요'); }
  else { (auRep[par] ||= { list: [] }).list.push(data); auAll().filter(x => x.id === par).forEach(x => { x.replies++; }); }
  auRedraw();
}
for (const id of ['auBody', 'rvFeed']){ $(id).addEventListener('click', auClick); $(id).addEventListener('submit', auSubmit); }
$('auBody').addEventListener('click', e => {
  const t = e.target.closest('[data-autab]'); if (t){ au.tab = t.dataset.autab; return drawAuthor(); }
  const ob = e.target.closest('[data-auob]')?.dataset.auob.split(':');
  const b = ob ? au.otherBooks?.[+ob[0]]?.books[+ob[1]] : au.books?.[+e.target.closest('[data-aub]')?.dataset.aub];
  if (b){ const own = findBook(b.isbn); resChild = ''; return openResult(own || { ...b, status: 'want', progress: 0, shelf: store.get('lastShelf', '') }, !!own); }
  if (e.target.closest('[data-auinfo]')) return auInfoSheet();
  if (!e.target.closest('[data-auclaim]')) return;
  if (!sbUser) return askLogin('작가로 글을 쓰려면');
  sheet(`<h3>${esc(au.name)} 작가 본인인가요?</h3><p style="margin:0 0 8px;color:var(--mute);font-size:14px;line-height:1.6">운영자가 본인인지 확인한 뒤에 글을 쓸 수 있어요. 확인할 수 있는 내용을 적어 주세요.</p>
    <form id="auApply"><textarea class="inp" maxlength="300" required minlength="5" placeholder="예: 공식 인스타그램 주소, 출판사 이름과 담당자" aria-label="본인 확인 내용" style="font-family:inherit;font-size:15px;min-height:96px"></textarea>
    <p class="gsub" style="margin:8px 0 0">적은 내용은 운영자만 보고, 다른 사람에게는 보이지 않아요.</p>
    <div class="acts"><button type="button" class="sbtn ghostb" data-x>취소</button><button class="sbtn">글쓰기 신청하기</button></div></form>`, s => s.querySelector('#auApply').addEventListener('submit', async ev => {
    ev.preventDefault(); const btn = ev.target.querySelector('.sbtn:not(.ghostb)'), name = au.name; btn.disabled = true;
    const { error } = await sb.rpc('author_apply', { p_name: name, p_proof: ev.target.querySelector('textarea').value.trim() }); btn.disabled = false; if (error) return auErr(error);
    if (au.page) au.page.mine = { name, status: 'wait' }; closeSheet(true); drawAuthor(); toast('신청했어요. 운영자가 확인할게요');
  }));
});
/* 작가 본인 확인: 운영자 전용 (크리에이터 관리 화면) */
let auAdm = null;
async function loadAuAdmin(){ const { data, error } = await sb.rpc('author_admin_list'); auAdm = error || !Array.isArray(data) ? [] : data; if (view === 'creatoradmin') drawCreatorAdmin(); }
const auAdmHTML = () => `<h3>작가 본인 확인</h3><p class="gm-note">공식 계정이나 출판사로 본인인지 직접 확인한 뒤에 승인해 주세요. 승인하면 작가 배지가 붙고 글을 쓸 수 있어요.</p>${!auAdm ? '<small>불러오는 중…</small>'
  : auAdm.map(a => `<div class="gm-rep"><b>${esc(a.name)} · ${a.status === 'ok' ? '확인됨' : '기다리는 중'}</b><small>회원 ${esc(a.nick || '회원')} · ${new Date(a.at).toLocaleString('ko-KR')}</small><q>${esc(a.proof)}</q>
    <div class="acts">${a.status === 'ok' ? '' : `<button type="button" class="sbtn" data-aud="1" data-uid="${esc(a.user_id)}">승인하기</button>`}<button type="button" class="sbtn ghostb" data-aud="0" data-uid="${esc(a.user_id)}">${a.status === 'ok' ? '확인 풀기' : '거절하기'}</button></div></div>`).join('') || '<small>신청이 없어요.</small>'}`;

/* 친구 서재 · 대출 요청 → 프로필 (꽂은 책 · 쓴 독후감) */
async function renderFShelf(){
  if (!sbUser) return needLogin($('fsGrid'), '친구 프로필');
  const id = fsId, friend = cf.friends.includes(id);
  const head = () => { $('fsAv').outerHTML = avatarHTML(id, 40).replace('class="av2"', 'class="av2" id="fsAv"'); $('fsName').innerHTML = `${esc(nickOf(id))}${badgeHTML(id)}`; };
  head(); $('fsSub').textContent = '';
  $('fsGrid').innerHTML = '<div class="mk-empty" style="grid-column:1/-1">불러오는 중…</div>';
  const [bq, lq, rq] = await Promise.all([sb.from('books').select('isbn,data').eq('user_id', id), sb.rpc('lent_isbns', { owner: id }), sb.rpc('user_reviews', { p_user: id, p_limit: 60 })]);
  if (bq.error){ $('fsGrid').innerHTML = `<div class="mk-empty" style="grid-column:1/-1">불러오지 못했어요<br><small>${esc(bq.error.message)}</small></div>`; return; }
  if (view !== 'fshelf' || id !== fsId) return;
  await Promise.all([loadLoans(), loadProfiles([id], true)]);
  const lent = new Set((lq.data || []).map(x => typeof x === 'string' ? x : x.lent_isbns));
  const asked = new Set(loans.filter(l => l.borrower === sbUser.id && l.lender === id && l.status === 'requested').map(l => l.isbn));
  const mine = new Set(lib.filter(owns).map(b => b.isbn));
  const books = bq.data.map(x => x.data).filter(owns).sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0));
  // 이 사람의 독후감: 글 화면(postBy)에서도 찾을 수 있게 bookRevs에 함께 둬요
  const posts = (rq.data || []).filter(r => r.data).map(r => ({ ...r.data, id: r.id, key: `c:${r.author}:${r.id}`, owner: r.author, writer: r.nick || nickOf(id), code: r.author,
    cloud: true, friend, likesN: r.likes, cmtsN: r.comments, liked: r.liked, at: r.data.at || Date.parse(r.at) }));
  bookRevs['u:' + id] = { list: posts, at: Date.now() };
  head();
  $('fsSub').innerHTML = `${friend ? `꽂은 책 ${books.length}권 · ` : ''}독후감 ${posts.length}편${friend && books.some(b => mine.has(b.isbn)) ? ` · 같은 책 ${books.filter(b => mine.has(b.isbn)).length}권` : ''}`;
  const drawFs = () => {
    $('fsTabs').innerHTML = [['all', `서재 ${books.length || ''}`], ['rv', `독후감 ${posts.length || ''}`], ['shelf', '책장'], ['avail', '빌릴 수 있는 책']].map(([k, l]) => `<button aria-pressed="${fsTab === k}" data-fst="${k}">${l.trim()}</button>`).join('');
    if (fsTab === 'rv'){ $('fsGrid').innerHTML = `<div class="rv-feed fs-rv" style="grid-column:1/-1">${posts.length ? posts.map(rvItemHTML).join('') : '<div class="mk-empty">볼 수 있는 독후감이 아직 없어요</div>'}</div>`; fillPhotos($('fsGrid')); return; }
    if (!friend && !books.length){ $('fsGrid').innerHTML = `<div class="mk-empty" style="grid-column:1/-1">친구가 되면 서재와 책장을 볼 수 있어요<br><button type="button" class="sbtn" data-fsadd style="margin-top:12px">친구 신청하기</button></div>`; return; }
    if (fsTab === 'shelf'){ $('fsGrid').innerHTML = `<div style="grid-column:1/-1">${books.length ? shelfHTML(books, { own: id, width: $('fsGrid').clientWidth, by: 'kdc' }) : '<div class="mk-empty">아직 꽂은 책이 없어요</div>'}</div>`; fillSpines($('fsGrid')); return; }
    const shown = books.filter(b => fsTab === 'all' || !lent.has(b.isbn));
    $('fsGrid').innerHTML = shown.length ? shown.map(b => {
      const st = lent.has(b.isbn) ? ['대출 중', 'tg out'] : asked.has(b.isbn) ? ['요청함', 'tg wish'] : ['대출 가능', 'tg best'];
      return `<button class="${lent.has(b.isbn) ? 'off' : ''}" data-fsb="${esc(b.isbn)}" aria-label="${esc(b.title)} ${st[0]}">${cover(b)}<span class="${st[1]}" style="align-self:flex-start">${st[0]}</span></button>`;
    }).join('') : `<div class="mk-empty" style="grid-column:1/-1">${fsTab === 'all' ? '아직 꽂은 책이 없어요' : '빌릴 수 있는 책이 없어요'}</div>`;
  };
  drawFs();
  $('fsTabs').onclick = e => { const b = e.target.closest('[data-fst]'); if (b){ fsTab = b.dataset.fst; drawFs(); } };
  $('fsGrid').onclick = e => {
    if (e.target.closest('[data-fsadd]')) return cloudAddSheet(PC[id]?.friend_code || '');
    const lk = e.target.closest('[data-like]'); if (lk){ toggleLike(lk.dataset.like); return drawFs(); }
    const o = e.target.closest('[data-open]'); if (o){ rpKey = o.dataset.open; rpFrom = 'fshelf'; location.hash = 'rpost'; return; }
    const t = e.target.closest('[data-fsb],[data-ssp]'); if (!t) return;
    const b = books.find(x => x.isbn === (t.dataset.fsb || t.dataset.ssp)); if (!b) return;
    if (lent.has(b.isbn)) return toast('지금은 다른 친구가 빌려간 책이에요');
    if (asked.has(b.isbn)) return toast('이미 빌려달라고 요청했어요. 대출 현황에서 볼 수 있어요');
    loanSheet(id, b, () => { asked.add(b.isbn); drawFs(); });
  };
}
function loanSheet(lender, b, done){
  let weeks = 2;
  const draw = s => {
    s.querySelector('#lsSeg').innerHTML = [1, 2, 3].map(w => `<button role="radio" aria-checked="${w === weeks}" data-w="${w}">${w}주</button>`).join('');
    s.querySelector('#lsDue').textContent = fmtD(addDays(today0(), weeks * 7));
  };
  sheet(`<div style="display:flex;gap:16px;align-items:center;margin-bottom:16px"><span style="width:44px;height:64px;flex:none">${cover(b)}</span>
      <div style="display:flex;flex-direction:column;gap:0;min-width:0"><small style="color:var(--mute)">${esc(nickOf(lender))}님에게 빌려달라고 요청해요</small><b style="font-size:18px">${esc(b.title)}</b><small style="color:var(--mute)">${esc(authorsOf(b))}</small></div></div>
    <div id="lsForm"><b style="font-size:14px">빌리는 기간</b><div class="seg" role="radiogroup" aria-label="빌리는 기간" id="lsSeg" style="margin-top:8px"></div>
      <p style="margin:8px 0 16px;font-size:13px;color:var(--mute)">수락하면 반납 예정일 <b id="lsDue" style="color:var(--ink)"></b> (수락한 날부터 계산)<br><small>늦으면 하루 100원의 연체료가 청구돼요 · 지금은 테스트 모드라 실제 청구는 없어요</small></p>
      <input class="inp" id="lsMsg" maxlength="200" placeholder="메시지 (선택) 예: 주말에 카페에서 받을게요!" aria-label="메시지" style="width:100%">
      <button class="sbtn" id="lsGo" style="width:100%;margin-top:16px">대출 요청 보내기</button></div>`, s => {
    draw(s);
    s.querySelector('#lsSeg').addEventListener('click', e => { const w = e.target.closest('[data-w]'); if (w){ weeks = +w.dataset.w; draw(s); } });
    s.querySelector('#lsGo').addEventListener('click', async () => {
      s.querySelector('#lsGo').disabled = true;
      const { error } = await sb.from('loans').insert({ lender, borrower: sbUser.id, isbn: b.isbn, book: { title: b.title, authors: b.authors || [], cover: b.cover || '' }, weeks, message: s.querySelector('#lsMsg').value.trim() || null });
      if (error){ s.querySelector('#lsGo').disabled = false; return toast('요청하지 못했어요: ' + error.message); }
      s.querySelector('#lsForm').innerHTML = `<div style="text-align:center;padding:16px 0"><div style="font-size:36px">📮</div><b style="font-size:17px">요청을 보냈어요</b><p style="margin:8px 0 0;color:var(--mute);font-size:14px">${esc(nickOf(lender))}님이 수락하면 대출 현황과 홈 알림에서 알려드려요</p></div>
        <button class="sbtn" style="width:100%;margin-top:16px" onclick="location.hash='loans'">대출 현황 보기</button>`;
      s.querySelector('#lsForm button').addEventListener('click', closeSheet);
      loans = []; done?.();
    });
  });
}

/* 상호 대출 현황 */
async function loadLoans(){
  if (!sbUser) return;
  const uid = sbUser.id;
  const { data, error } = await sb.from('loans').select('*').or(`lender.eq.${uid},borrower.eq.${uid}`).in('status', ['requested', 'offered', 'active', 'declined']).order('created_at', { ascending: false }).limit(200);
  if (error) throw error;
  const hidden = store.get('loanHidden', []);
  loans = data.filter(l => !(l.status === 'declined' && (hidden.includes(l.id) || Date.now() - new Date(l.created_at) > 14 * 864e5)));
  await loadProfiles(loans.flatMap(l => [l.lender, l.borrower]));
  updateReqDot();
}
const loanReqN = () => sbUser ? loans.filter(l => (l.borrower === sbUser.id && l.status === 'offered') || l.lender === sbUser.id && (l.status === 'requested' || (l.status === 'active' && (l.extend_weeks || l.return_claimed_at)))).length : 0;
const lateDays = l => l.due ? Math.max(0, Math.round((new Date(isoDate(l.return_claimed_at ? new Date(l.return_claimed_at) : new Date()) + 'T00:00:00') - new Date(l.due + 'T00:00:00')) / 864e5)) : 0;
const loanAttn = () => sbUser ? loanReqN() + loans.filter(l => l.borrower === sbUser.id && l.status === 'active' && !l.return_claimed_at && dLeft(l.due) <= 3).length : 0;
/* 알림: 항목마다 고유 키를 두고, 알림 창을 열면 읽음으로 기록해요.
   act=true(해야 할 일: 대출 요청, 반납 확인 등)는 처리될 때까지 남고, 정보성 알림은 읽으면 사라져요. */
let seenA = store.get('seenAlerts', {});
const saveSeen = () => { const cut = Date.now() - 60 * 864e5; for (const k in seenA) if (seenA[k] < cut) delete seenA[k]; store.set('seenAlerts', seenA); };
function loanAlerts(){
  if (!sbUser) return [];
  const uid = sbUser.id, out = [], day = todayS();
  for (const l of loans){
    const t = l.book?.title || '책', A = (k, text, act) => out.push({ k, t: text, go: 'loans', act });
    if (l.borrower === uid && l.status === 'offered') A('of:' + l.id, `${nickOf(l.lender)}님이 「${t}」${josa(t, '을', '를')} 빌려준대요 · 받으면 눌러 주세요`, true);
    if (l.lender === uid && l.status === 'requested') A('lr:' + l.id, `${nickOf(l.borrower)}님이 「${t}」${josa(t, '을', '를')} 빌리고 싶어해요`, true);
    if (l.lender === uid && l.status === 'active' && l.return_claimed_at) A('rc:' + l.id + ':' + l.return_claimed_at, `${nickOf(l.borrower)}님이 「${t}」${josa(t, '을', '를')} 반납했다고 알렸어요 · 확인해 주세요`, true);
    if (l.lender === uid && l.status === 'active' && l.extend_weeks) A('ex:' + l.id + ':' + l.extend_weeks, `${nickOf(l.borrower)}님이 「${t}」 ${l.extend_weeks}주 연장을 요청했어요`, true);
    if (l.status === 'active' && l.due && !l.return_claimed_at){ const d = dLeft(l.due);
      if (l.borrower === uid && d <= 3) A('due:' + l.id + ':' + day, d < 0 ? `「${t}」 반납일이 ${-d}일 지났어요 (${nickOf(l.lender)}님 책)` : `「${t}」 반납까지 ${d ? d + '일' : '오늘'} 남았어요`, d <= 0);
      if (l.lender === uid && d < 0) A('od:' + l.id + ':' + day, `${nickOf(l.borrower)}님에게 빌려준 「${t}」 반납일이 ${-d}일 지났어요`, false);
      if (l.borrower === uid && l.nudged_at && Date.now() - new Date(l.nudged_at) < 7 * 864e5) A('nd:' + l.id + ':' + l.nudged_at, `${nickOf(l.lender)}님이 「${t}」 반납 알림을 보냈어요`, false); }
    if (l.borrower === uid && l.status === 'declined') A('dc:' + l.id, `${nickOf(l.lender)}님이 「${t}」 대출 요청을 거절했어요`, false);
  }
  return out;
}
let gAlerts = store.get('gAlerts', []);   // 모임·수업 알림 (첨삭 도착 · 응원 · 새 숙제), 알림 창을 열 때 새로 받아요
async function loadGAlerts(){
  if (!sbUser) return;
  try {
    const since = new Date(Date.now() - 14 * 864e5).toISOString();
    const [lg, nd] = await Promise.all([
      sb.from('reading_logs').select('id,group_id,assignment_id,status,returned_at').eq('user_id', sbUser.id).not('returned_at', 'is', null).gte('returned_at', since).order('returned_at', { ascending: false }).limit(10),
      sb.from('group_nudges').select('id,group_id,kind,created_at').eq('to_user', sbUser.id).gte('created_at', since).order('created_at', { ascending: false }).limit(10)]);
    if (lg.error && nd.error) return;
    if (!grp.at) await loadGroups().catch(() => {});
    const gname = id => grp.list.find(g => g.id === id)?.name || '모임·수업';
    gAlerts = [...(lg.data || []).map(l => ({ k: 'gl:' + l.id + ':' + l.returned_at, t: `${gname(l.group_id)} · 독서록에 ${l.status === 'revise' ? '고쳐 오기 요청이' : '첨삭이'} 도착했어요`, go: 'glog:' + l.id, act: l.status === 'revise', g: l.group_id })),
      ...(nd.data || []).map(n => ({ k: 'gn:' + n.id, t: `${gname(n.group_id)} · ${n.kind === 'log' ? '독서록 제출' : '읽기'}를 응원받았어요`, go: 'groups', act: false, g: n.group_id }))];
    store.set('gAlerts', gAlerts);
  } catch {}
}
function allAlerts(){
  const fr = sbUser ? cf.incoming : [], frN = sbUser ? fr.map(nickOf) : friendReqs.map(f => f.nick);
  const frK = 'fr:' + (sbUser ? fr.join(',') : friendReqs.map(f => f.code).join(','));
  return [...(frN.length ? [{ k: frK, t: `${frN.slice(0, 3).join(', ')}님이 친구 요청을 보냈어요${frN.length > 3 ? ` 외 ${frN.length - 3}명` : ''}`, go: 'friends', act: true }] : []),
    ...loanAlerts(), ...orderAlerts(), ...(sbUser ? gAlerts : [])];
}
const alertsN = () => allAlerts().filter(a => !seenA[a.k]).length;
async function renderLoans(){
  $('lnTabs').parentElement.classList.toggle('hide', !sbUser);   // 가입 전에는 빈 탭 막대를 보이지 않아요
  if (!sbUser) return needLogin($('lnList'), '상호 대출');
  $('lnList').innerHTML = '<div class="mk-empty">불러오는 중…</div>';
  try { await loadLoans(); } catch (e){ loadFail($('lnList'), e); return; }
  { // 비어 있는 탭 대신, 할 일이 있는 탭부터 열어요 (받은 요청 → 빌린 책 → 빌려준 책)
    const uid = sbUser.id, has = { requests: loans.some(l => l.lender === uid && l.status === 'requested'), borrowed: loans.some(l => l.borrower === uid), lent: loans.some(l => l.lender === uid && ['active', 'offered'].includes(l.status)) };
    if (!has[lnTab]) lnTab = ['requests', 'borrowed', 'lent'].find(k => has[k]) || lnTab; }
  drawLoans();
}
function drawLoans(){
  const uid = sbUser.id;
  const groups = {
    borrowed: loans.filter(l => l.borrower === uid),
    lent: loans.filter(l => l.lender === uid && ['active', 'offered'].includes(l.status)),
    requests: loans.filter(l => l.lender === uid && l.status === 'requested')
  };
  $('lnTabs').innerHTML = [['borrowed', '빌린 책'], ['lent', '빌려준 책'], ['requests', '받은 요청']].map(([k, l]) => `<button role="tab" aria-checked="${lnTab === k}" data-lt="${k}">${l} <span style="color:${k === 'requests' && groups[k].length ? '#C42D45' : 'inherit'}">${groups[k].length}</span></button>`).join('');
  const amber = ['#FBEBD3', '#7A4A0C'], blue = ['#DDE7FA', '#1D3F8F'], gray = ['#E6EBF1', '#334155'];
  const cards = groups[lnTab].map(l => {
    const t = l.book?.title || '책', other = l.lender === uid ? l.borrower : l.lender, nk = nickOf(other);
    let chip = gray, chipT = '', who = '', when = '', bar = null, note = '', acts = [];
    if (l.status === 'active'){
      const d = dLeft(l.due), acc = new Date(l.accepted_at || l.created_at), dueT = new Date(l.due + 'T23:59:59');
      chipT = d < 0 ? `${-d}일 지남` : d === 0 ? 'D-day' : `D-${d}`; chip = d < 0 ? ['#FBE3E6', '#A1263A'] : d <= 3 ? amber : l.lender === uid ? gray : blue;
      when = d < 0 ? `${fmtD(l.due + 'T00:00:00')} 반납 예정이었어요` : `${fmtD(l.due + 'T00:00:00')}까지 반납`;
      bar = [Math.max(3, Math.min(100, (Date.now() - acc) / (dueT - acc) * 100)), d < 0 ? '#C42D45' : d <= 3 ? '#D98A1C' : 'var(--acc)'];
      const late = lateDays(l), feeT = late ? `연체료 ${(late * 100).toLocaleString('ko-KR')}원 (하루 100원) · 반납이 확인되면 ${l.borrower === uid ? '' : nk + '님의 '}결제수단으로 청구돼요` : '';
      if (l.return_claimed_at){ chipT = '반납 확인 중'; chip = blue; bar = null; }
      if (l.borrower === uid){
        who = `${nk}에게 빌림`;
        if (l.return_claimed_at){ note = `반납했다고 알렸어요 · ${nk}님이 확인하면 끝나요${late ? '\n' + feeT : ''}`; acts = [['반납 알림 보냄', 'ret', true]]; }
        else {
          if (l.nudged_at && Date.now() - new Date(l.nudged_at) < 7 * 864e5) note = `🔔 ${nk}님이 반납 알림을 보냈어요`;
          if (l.extend_weeks) note = (note ? note + '\n' : '') + `${l.extend_weeks}주 연장을 요청했어요 · ${nk}님이 수락하면 바뀌어요`;
          if (feeT) note = (note ? note + '\n' : '') + feeT;
          acts = [[l.extend_weeks ? '연장 요청함' : '연장 요청', 'ext', !!l.extend_weeks], ['반납했어요', 'ret']];
        }
      } else {
        who = `${nk}에게 빌려줌`;
        if (l.return_claimed_at){ note = `${nk}님이 ${fmtD(l.return_claimed_at)}에 반납했다고 알렸어요. 책을 받았다면 확인해 주세요${late ? '\n' + feeT : ''}`; acts = [['반납 확인', 'conf']]; }
        else if (l.extend_weeks){ note = `${nk}님이 ${l.extend_weeks}주 연장을 요청했어요 → ${fmtD(addDays(new Date(l.due + 'T00:00:00'), l.extend_weeks * 7))}까지`; acts = [['거절', 'extNo'], ['연장 수락', 'extOk']]; }
        else { if (feeT) note = feeT; acts = [['돌려받았어요', 'conf'], [l.nudged_at && Date.now() - new Date(l.nudged_at) < 864e5 ? '알림 보냄' : '반납 알림 보내기', 'nudge', l.nudged_at && Date.now() - new Date(l.nudged_at) < 864e5]]; }
      }
    } else if (l.status === 'offered'){
      when = `${l.weeks}주 · 받은 날부터 ${fmtD(addDays(today0(), l.weeks * 7))}까지`;
      if (l.borrower === uid){ chipT = '빌려준대요'; chip = blue; who = `${nk}님이 빌려준대요`; note = '책을 받으면 「받았어요」를 눌러 주세요. 그때부터 대출이 시작돼요'; acts = [['괜찮아요', 'offNo'], ['받았어요', 'offOk']]; }
      else { chipT = '받기 전'; who = `${nk}에게 빌려주기로 함`; note = `${nk}님이 책을 받고 「받았어요」를 누르면 대출이 시작돼요`; acts = [['빌려주기 취소', 'offCan']]; }
    } else if (l.status === 'requested'){
      when = `${l.weeks}주 · 수락하면 ${fmtD(addDays(today0(), l.weeks * 7))}까지`;
      if (l.message) note = `“${l.message}”`;
      if (l.lender === uid){ chipT = '새 요청'; chip = blue; who = `${nk}${josa(nk, '이', '가')} 빌리고 싶어해요${PC[l.borrower]?.pages != null ? ` · 책 두께 ${PC[l.borrower].pages}쪽` : ''}`; acts = [['거절', 'dec'], ['빌려주기', 'acc']]; }
      else { chipT = '수락 대기'; who = `${nk}에게 요청함`; acts = [['요청 취소', 'can']]; }
    } else if (l.status === 'declined'){ chipT = '거절됨'; who = `${nk}님이 요청을 거절했어요`; when = ''; acts = [['확인', 'hide']]; }
    return `<div class="ln-card"><div class="top">${spineHTML(l.book, l.isbn)}<div class="tx"><div class="row"><b>${esc(t)}</b><span class="chip2" style="background:${chip[0]};color:${chip[1]}">${chipT}</span></div>
        <small style="color:var(--ink)">${esc(who)}</small>${when ? `<small>${esc(when)}</small>` : ''}${bar ? `<div class="bar"><i style="width:${bar[0]}%;background:${bar[1]}"></i></div>` : ''}</div></div>
      ${note ? `<p>${esc(note).replace(/\n/g, '<br>')}</p>` : ''}
      <div class="acts${acts.length === 1 ? ' one' : ''}">${acts.map(([lb, k, dis], i) => `<button class="${i === acts.length - 1 && acts.length > 1 ? 'pri' : ''}" data-la="${k}" data-lid="${l.id}" ${dis ? 'disabled style="opacity:.5"' : ''}>${lb}</button>`).join('')}</div></div>`;
  });
  $('lnList').innerHTML = (cards.join('') || `<div class="mk-empty">${{ borrowed: '빌린 책이 없어요.<br>친구 서재에서 빌리고 싶은 책을 눌러 요청해 보세요.', lent: '빌려준 책이 없어요.', requests: '받은 대출 요청이 없어요.' }[lnTab]}</div>`)
    + '<p class="ln-note">반납 예정일 3일 전부터 앱을 열면 홈의 알림(종)에서 알려드려요. 연장은 빌려준 친구가 수락해야 적용돼요. 반납은 빌려준 친구가 확인하면 끝나고, 약속을 지킨 기록은 <a href="#trust" style="text-decoration:underline">책 두께</a>에 쌓여요.</p>';
}
$('lnTabs').addEventListener('click', e => { const b = e.target.closest('[data-lt]'); if (b){ lnTab = b.dataset.lt; drawLoans(); } });
$('lnList').addEventListener('click', async e => {
  const b = e.target.closest('[data-la]'); if (!b || b.disabled) return;
  const l = loans.find(x => x.id === b.dataset.lid); if (!l) return;
  const k = b.dataset.la;
  if (k === 'conf') return returnSheet(l);
  if (k === 'hide'){ store.set('loanHidden', [...store.get('loanHidden', []), l.id].slice(-100)); loans = loans.filter(x => x !== l); return drawLoans(); }
  b.disabled = true;
  if (!(await loanAct(l, k))) b.disabled = false;
});
/* 대출 한 건에 대한 동작(연장 요청·반납했어요·반납 알림·수락 등). 대출 화면과 서재 빠른 메뉴가 같이 써요 */
async function loanAct(l, k){
  const now = new Date().toISOString(), nk = nickOf(l.lender === sbUser.id ? l.borrower : l.lender);
  if (['offOk', 'offNo', 'offCan'].includes(k)){   // 빌려주기 제안 (19_lend_offer.sql)
    const { data, error } = k === 'offCan' ? await sb.rpc('lend_withdraw', { p_loan: l.id }) : await sb.rpc('lend_answer', { p_loan: l.id, p_ok: k === 'offOk' });
    if (error){ toast('실패했어요: ' + error.message); return false; }
    if (k === 'offOk'){ l.status = 'active'; l.accepted_at = now; l.due = isoDate(addDays(today0(), l.weeks * 7)); toast(`대출이 시작됐어요 · ${fmtD(l.due + 'T00:00:00')}까지 돌려주면 돼요`); }
    else { loans = loans.filter(x => x !== l); toast(k === 'offNo' ? '괜찮다고 알렸어요' : '빌려주기를 취소했어요'); }
    if (view === 'loans') drawLoans(); if (view === 'library') drawLibLoans(); if (view === 'home') drawTodo(); updateReqDot(); return true;
  }
  const patch = { ext: { extend_weeks: 1 }, ret: { return_claimed_at: now }, can: { status: 'canceled' }, nudge: { nudged_at: now },
    dec: { status: 'declined' }, acc: { status: 'active', accepted_at: now, due: isoDate(addDays(today0(), l.weeks * 7)) },
    extOk: { due: l.due && isoDate(addDays(new Date(l.due + 'T00:00:00'), (l.extend_weeks || 1) * 7)), extend_weeks: null }, extNo: { extend_weeks: null } }[k];
  const msg = { ext: `${nk}님에게 1주 연장을 요청했어요`, ret: '반납했다고 알렸어요. 빌려준 친구가 확인하면 끝나요', can: '요청을 취소했어요', nudge: `${nk}님에게 반납 알림을 보냈어요`, dec: '요청을 거절했어요', acc: `빌려주기로 했어요 · 빌려준 책에 추가됐어요`, extOk: '연장을 수락했어요', extNo: '연장을 거절했어요' }[k];
  const { error } = await sb.from('loans').update(patch).eq('id', l.id);
  if (error){ toast('실패했어요: ' + error.message); return false; }
  toast(msg); Object.assign(l, patch);
  if (['can', 'dec'].includes(k)) loans = loans.filter(x => x !== l);
  if (k === 'acc') lnTab = 'lent';
  if (view === 'loans') drawLoans(); if (view === 'library') drawLibLoans(); if (view === 'home') drawTodo(); updateReqDot(); return true;
}

function returnSheet(l){
  const nk = nickOf(l.borrower), t = l.book?.title || '책', late = lateDays(l), tags = new Set();
  sheet(`<h3>「${esc(t)}」 반납 확인</h3>
    <p style="margin:0;color:var(--mute);font-size:14px;line-height:1.6">${late ? `약속한 날보다 <b style="color:#B42339">${late}일 늦었어요</b>. ${esc(nk)}님 책 두께 −${late * 3}쪽 · 연체료 ${(late * 100).toLocaleString('ko-KR')}원이 기록돼요.` : `약속한 날 안에 돌아왔어요. ${esc(nk)}님 책 두께 +6쪽, 내 책 두께 +2쪽이 쌓여요.`}</p>
    <b style="display:block;margin-top:16px;font-size:14px">${esc(nk)}님에게 칭찬 남기기 <small style="font-weight:400;color:var(--mute)">선택</small></b>
    <div class="praise">${[['time', '약속 시간을 잘 지켜요'], ['clean', '책을 깨끗하게 돌려줬어요']].map(([k, lb]) => `<button aria-pressed="false" data-tag="${k}">${lb}</button>`).join('')}</div>
    <div class="acts"><button class="sbtn ghostb" data-x>아직이에요</button><button class="sbtn" id="rtGo">책을 돌려받았어요</button></div>`, s => {
    s.querySelector('.praise').addEventListener('click', e => { const b = e.target.closest('[data-tag]'); if (!b) return; const on = !tags.has(b.dataset.tag); on ? tags.add(b.dataset.tag) : tags.delete(b.dataset.tag); b.setAttribute('aria-pressed', on); });
    s.querySelector('#rtGo').addEventListener('click', async () => {
      s.querySelector('#rtGo').disabled = true;
      const { error } = await sb.rpc('confirm_return', { lid: l.id, tags: [...tags] });
      if (error){ s.querySelector('#rtGo').disabled = false; console.warn(error); return toast('확인하지 못했어요 · 잠시 뒤 다시 해 주세요'); }
      closeSheet(); toast(late ? `반납을 확인했어요 · ${late}일 늦어 연체료가 기록됐어요` : '반납을 확인했어요 · 책 두께가 쌓였어요');
      loans = loans.filter(x => x !== l); if (PC[sbUser.id]) PC[sbUser.id].pages = null; drawLoans(); if (view === 'library') drawLibLoans(); if (view === 'home') drawTodo(); updateReqDot();
    });
  });
}

/* 알림 */
async function openBell(){
  if (sbUser){ try { await Promise.all([loadLoans(), cf.at ? null : loadCloudFriends(), loadOrders().catch(() => {}), loadGAlerts()]); } catch {} }
  const all = allAlerts(), items = all.filter(a => a.act || !seenA[a.k]);   // 읽은 정보성 알림은 빼요
  sheet(`<h3>알림</h3>${items.length ? `<div class="fbooks bell" style="border-top:0">${items.map((a, i) => `<div data-go="${i}" style="cursor:pointer" class="${seenA[a.k] ? 'seen' : ''}"><span>${seenA[a.k] ? '' : '<i class="newdot" aria-label="새 알림"></i>'}${esc(a.t)}</span><small>›</small></div>`).join('')}</div>`
    : '<p style="margin:0;color:var(--mute);font-size:14px">새 알림이 없어요.</p>'}<div class="acts"><button class="sbtn ghostb" data-x>닫기</button></div>`,
    s => s.addEventListener('click', e => { const d = e.target.closest('[data-go]'); if (!d) return; const a = items[+d.dataset.go]; closeSheet();
      if (a.go === 'loans') lnTab = loanReqN() ? 'requests' : 'borrowed';
      if (a.go.startsWith('glog:')){ if (a.g){ grp.sel = a.g; store.set('grpSel', a.g); } gcLog = a.go.slice(5); loadGroups(true).then(() => a.g && loadGroup(a.g, true)); location.hash = 'groups'; setTimeout(() => { if (gcFind().l) location.hash = 'gcorr'; }, 1500); return; }
      if (a.go === 'groups' && a.g){ grp.sel = a.g; store.set('grpSel', a.g); }
      location.hash = a.go; }));
  // 알림 창을 열면 지금 보이는 알림은 모두 읽음
  const now = Date.now(); for (const a of all) seenA[a.k] ||= now; saveSeen(); updateReqDot();
}
$('bell').addEventListener('click', openBell);
async function refreshBadges(){ if (!sbUser) return; try { await Promise.all([loadLoans(), loadCloudFriends(), loadOrders().catch(() => {})]); } catch {} updateReqDot(); if (view === 'home') drawTodo(); }
document.addEventListener('visibilitychange', () => { if (!document.hidden && sbUser && Date.now() - cf.at > 60000) refreshBadges(); });

/* 중고 거래 */
async function loadMarket(){
  const [lq, kq] = await Promise.all([
    sb.from('listings').select('*').in('status', ['on', 'reserved']).order('created_at', { ascending: false }).limit(300),
    sb.from('listing_likes').select('listing_id').eq('user_id', sbUser.id)]);
  if (lq.error) throw lq.error;
  market = lq.data; myLikes = new Set((kq.data || []).map(x => x.listing_id));
  await loadProfiles(market.map(l => l.seller));
}
async function renderMarket(){
  // 가입 전에는 '판매하기 · 내 판매 · 검색'을 보이지 않아요 (보이고 나서 "가입해야 돼요"라고 하면 앞뒤가 안 맞아요)
  document.querySelectorAll('#mySales, #v-market .mk-sellbtn, #v-market .mk-filter').forEach(x => x.classList.toggle('hide', !sbUser));
  if (!sbUser){
    $('mkChips').innerHTML = '';
    if (!sb) return needLogin($('mkList'), '중고 거래');
    $('mkList').innerHTML = '<div class="mk-empty">불러오는 중…</div>';
    const { data, error } = await sb.rpc('market_preview', { p_limit: 120 });
    if (error){ loadFail($('mkList'), error); return; }
    market = (data || []).map(x => ({ ...x, lat: null, lng: null, note: '' })); myLikes = new Set();
    for (const x of data || []) PC[x.seller] = { ...PC[x.seller], nick: x.nick, is_official: x.official };
    drawMarket();
    $('mkList').insertAdjacentHTML('afterbegin', '<div class="gate-bar"><span>로그인하면 관심 등록 · 구매 문의 · 판매를 할 수 있어요</span><a href="#login">로그인</a></div>');
    return;
  }
  drawChips();
  $('mkList').innerHTML = '<div class="mk-empty">불러오는 중…</div>';
  try { await loadMarket(); } catch (e){ loadFail($('mkList'), e); return; }
  const { count } = await sb.from('listings').select('id', { count: 'exact', head: true }).eq('seller', sbUser.id).neq('status', 'sold');
  $('mySaleN').textContent = count || 0;
  drawMarket();
}
function drawChips(){ $('mkChips').innerHTML = [['official', '꽂다 공식'], ['near', '내 근처 3km'], ['ship', '택배 가능'], ['wish', '읽고 싶은 책만'], ['liked', '관심 목록']].map(([k, l]) => `<button aria-pressed="${mk[k]}" data-mk="${k}">${l}</button>`).join(''); }
const distTo = l => mkPos && l.lat != null ? distKm(mkPos[0], mkPos[1], l.lat, l.lng) : null;
/* 꽂다에 팔기: 입력 매입 기준가 대비 재판매 120%, 현금 정산 90%, 포인트 정산 105% */
const PT_MAX = 0.5, INVITE_PT = 300;   // PT_MAX는 이전 주문 데이터 호환용 기본값이에요. 실제 한도는 서버 등급을 조회해요.
/* 공개 독후감 보상: 전체 공개 · 같은 책 1회 · 포인트와 글자 수는 운영자 화면에서 정해요 (RV_RW) */
const rvEvent = () => true;
let rvChecked = false;
async function checkReviewPts(quiet){   // 서버가 준 독후감 포인트가 새로 생겼으면 알려줘요 (quiet: 알림 없이 기록만)
  if (!sbUser) return;
  const { data, error } = await sb.from('points').select('id,label,delta,created_at').eq('user_id', sbUser.id).eq('kind', 'review');
  if (error || !data) return;
  const seen = new Set(store.get('rvPtSeen', [])), fresh = data.filter(x => !seen.has(x.id));
  if (data.some(x => isoDate(new Date(x.created_at)) === todayS())) store.set('rvPtDay', todayS());
  if (!fresh.length) return;
  store.set('rvPtSeen', data.map(x => x.id));
  if (quiet) return view === 'home' && drawTodo();
  toast(`${fresh[0].label} · ${ptN(fresh.reduce((a, x) => a + (+x.delta || 0), 0))} 받았어요!`);
  if (view === 'home') drawTodo();
}
const isShop = l => !!l && (isOff(l.seller) || !!l.buyback);
const bbPayout = p => Math.round(p * 0.9);
const bbPts = p => Math.round(p * 1.05);
const ptN = n => n.toLocaleString('ko-KR') + 'P';
const shopWho = l => isOff(l.seller) ? '꽂다 공식 · 검수 완료' : '꽂다 판매 · 회원이 바로 보내요';
function drawMarket(){
  const q = $('mkq').value.trim().toLowerCase(), wish = new Set(lib.filter(b => b.status === 'want' || !owns(b)).map(b => b.isbn));
  const rows = market.filter(l => (!q || (l.book.title + ' ' + authorsOf(l.book)).toLowerCase().includes(q)) && (!mk.ship || l.ship) && (!mk.wish || wish.has(l.isbn)) && (!mk.liked || myLikes.has(l.id)) && (!mk.official || isOff(l.seller)) && (!mk.near || (distTo(l) != null && distTo(l) <= 3)));
  const offs = market.filter(l => isOff(l.seller) && l.status === 'on'), anyF = q || Object.values(mk).some(Boolean);
  const strip = !anyF && offs.length ? `<div class="off-strip"><div class="hd"><b>꽂다 공식 중고</b><small>검수한 책을 안전결제로 · 7일 안에 반품 가능</small><button data-mk-off>모두 보기</button></div><div class="sc">${offs.slice(0, 10).map(l => `<button data-li="${l.id}"><span class="th">${l.photos[0] ? `<img src="${esc(photoUrl(l.photos[0]))}" alt="" loading="lazy">` : cover({ ...l.book, isbn: l.isbn })}</span><b>${esc(l.book.title)}</b><small><span class="tg ${l.cond}">${COND[l.cond][0]}</span> ${wonN(l.price)}</small></button>`).join('')}</div></div>` : '';
  const foot = market.some(isShop) ?`<p class="shopinfo">${shopLine()} · <button data-shop>사업자 정보</button></p>` : '';
  $('mkList').innerHTML = strip + (rows.length ? rows.map(l => {
    const d = distTo(l), liked = myLikes.has(l.id);
    return `<button class="mk-item" data-li="${l.id}"><span class="th">${l.photos[0] ? `<img src="${esc(photoUrl(l.photos[0]))}" alt="" loading="lazy">` : cover({ ...l.book, isbn: l.isbn })}</span>
      <span class="tx"><span class="tags">${isShop(l) ? `<span class="tg off">${isOff(l.seller) ? '꽂다 공식' : '꽂다 판매'}</span>` : ''}<span class="tg ${l.cond}">${COND[l.cond][0]}</span>${wish.has(l.isbn) ? '<span class="tg wish">읽고 싶은 책</span>' : ''}${l.status === 'reserved' ? '<span class="tg res">예약 중</span>' : ''}${l.seller === sbUser?.id ? `<span class="tg">${l.buyback ? '꽂다에 팔기' : '내 판매'}</span>` : ''}</span>
        <b class="t">${esc(l.book.title)}</b><small>${isShop(l) ? shopWho(l) : `${esc(nickOf(l.seller))} ${pagesB(l.seller)}`}${d != null && !isShop(l) ? ' · ' + fmtKm(d) : ''}</small>
        <span class="pr"><b>${l.price.toLocaleString('ko-KR')}원</b><span>${[l.meet && '직거래', l.ship && '택배'].filter(Boolean).join(' · ')}</span>
        <span class="heart" role="button" tabindex="0" aria-label="관심 목록" aria-pressed="${liked}" data-like="${l.id}">${HEART(20)}</span></span></span></button>`;
  }).join('') : `<div class="mk-empty">${market.length ? (mk.liked && !myLikes.size ? '관심 목록이 비어 있어요.<br>마음에 드는 책의 하트를 눌러 보세요.' : '조건에 맞는 책이 없어요') : '아직 올라온 중고책이 없어요.<br>다 읽은 책을 첫 번째로 올려보세요!'}</div>`) + foot;
}
$('mkq').addEventListener('input', () => sbUser && drawMarket());
$('mkChips').addEventListener('click', async e => {
  const b = e.target.closest('[data-mk]'); if (!b) return;
  const k = b.dataset.mk; mk[k] = !mk[k];
  if (k === 'near' && mk.near && !mkPos){ toast('내 위치를 확인하는 중…'); mkPos = await getPos(); if (!mkPos){ mk.near = false; toast('위치 권한이 있어야 근처 책을 볼 수 있어요'); } }
  drawChips(); drawMarket();
});
$('mkList').addEventListener('click', async e => {
  if (e.target.closest('[data-mk-off]')){ mk.official = true; drawChips(); return drawMarket(); }
  if (e.target.closest('[data-shop]')) return shopSheet();
  if (!sbUser && e.target.closest('[data-like],[data-li]')){ e.stopPropagation(); return askLogin(e.target.closest('[data-like]') ? '관심 목록에 담으려면' : '책 상태를 보고 구매 문의를 하려면'); }
  const h = e.target.closest('[data-like]');
  if (h){ e.stopPropagation(); const id = h.dataset.like, on = myLikes.has(id);
    const { error } = on ? await sb.from('listing_likes').delete().eq('listing_id', id).eq('user_id', sbUser.id) : await sb.from('listing_likes').insert({ listing_id: id });
    if (error) return toast('실패했어요'); on ? myLikes.delete(id) : myLikes.add(id); return drawMarket(); }
  const it = e.target.closest('[data-li]'); if (it) listingSheet(market.find(l => l.id === it.dataset.li));
});
async function listingSheet(l){
  if (!l) return;
  const mineL = l.seller === sbUser.id, d = distTo(l);
  const [{ data: offers }, { data: ords }] = await Promise.all([sb.from('listing_offers').select('*').eq('listing_id', l.id).order('created_at'), sb.from('orders').select('*').eq('listing_id', l.id).order('created_at', { ascending: false })]);
  await loadProfiles([l.seller, ...(offers || []).map(o => o.buyer), ...(ords || []).map(o => o.buyer)]);
  const ord = (ords || []).find(o => o.status !== 'canceled');
  sheet(`${l.photos.length ? `<div class="mk-photos">${l.photos.map(p => `<img src="${esc(photoUrl(p))}" alt="책 상태 사진">`).join('')}</div>` : ''}
    <h3 style="margin-bottom:8px">${esc(l.book.title)}</h3><small style="color:var(--mute)">${esc(authorsOf(l.book))}</small>
    <div class="kv"><span>가격</span><b>${l.price.toLocaleString('ko-KR')}원${l.offer ? ' <small style="color:var(--acc)">가격 제안 가능</small>' : ''}</b>
      <span>상태</span><span style="color:var(--ink)">${COND[l.cond][0]} · ${COND[l.cond][1]}</span>
      <span>거래</span><span style="color:var(--ink)">${[l.meet && '직거래', l.ship && '택배'].filter(Boolean).join(' · ')}${d != null ? ` · ${fmtKm(d)}` : ''}</span>
      <span>판매자</span><span style="color:var(--ink)">${l.buyback && mineL ? `나 · <b style="color:var(--acc)">꽂다에 팔기</b>` : isShop(l) ? `<b style="color:var(--acc)">${isOff(l.seller) ? '꽂다 공식</b> · 검수 완료' : '꽂다</b> · 회원에게 사서 팔아요'} <button data-shop style="border:0;background:none;padding:0;color:var(--mute);text-decoration:underline;font-size:13px">사업자 정보</button>` : `${esc(nickOf(l.seller))}${PC[l.seller]?.pages != null ? ` · 책 두께 ${pagesB(l.seller)}` : ''}`}</span>
      ${l.buyback && mineL ? `<span>받을 정산</span><b>${l.buyback_method === 'cash' ? `현금 ${wonN(l.payout ?? 0)}` : ptN(l.payout ?? 0)} <small style="color:var(--acc);font-weight:600">${l.buyback_method === 'cash' ? '현금 정산 90%' : '포인트 정산 105%'} · 택배비 별도</small></b>` : ''}</div>
    ${l.buyback && mineL ? '<p class="shint" style="margin:0 0 8px">구매자가 결제하면 알려 드려요. 책을 택배로 보내고 송장 번호를 적으면, 구매자가 받았다고 확인할 때(또는 보낸 뒤 7일) 포인트가 들어와요.</p>' : ''}
    ${isShop(l) && !mineL ? `<p class="refund">${REFUND}</p>` : ''}${l.buyback && !mineL ? '<p class="shint" style="margin:0 0 8px">꽂다가 회원에게 사서 파는 책이에요. 결제하면 책을 가진 회원이 바로 택배로 보내 드려요.</p>' : ''}
    ${ord ? `<button class="req" data-ord="${ord.id}" style="width:100%;border:1px solid #9DB5EC;background:#F4F7FD;text-align:left;margin:8px 0 8px"><span class="grow"><b>${l.buyback && mineL ? '꽂다 매입 주문' : `안전결제 ${mineL ? `· ${esc(nickOf(ord.buyer))}님 구매` : '· 내 주문'}`}</b><small>${ORDER_ST[ord.status][mineL ? 1 : 0]}</small></span><small>›</small></button>`
      : !mineL && l.status === 'on' && isShop(l) ? '<button class="sbtn" id="lsBuy" style="width:100%;margin:8px 0 8px">결제하기</button>'
      : !mineL && l.status === 'on' ? '<p style="margin:8px 0 8px;font-size:13px;color:var(--mute);line-height:1.6">회원끼리의 안전결제는 준비 중이에요. 아래 구매 문의로 판매자와 이야기해 직거래해 주세요.</p>' : ''}
    ${l.note ? `<p style="margin:0 0 8px;font-size:14px;line-height:1.6;white-space:pre-wrap">${esc(l.note)}</p>` : ''}
    <div id="lsOffers">${(offers || []).map(o => `<div class="req" style="flex-direction:column;align-items:stretch;gap:8px;margin-top:8px"><small><b>${esc(nickOf(o.buyer))}</b>${o.price != null ? ` · 제안 ${o.price.toLocaleString('ko-KR')}원` : ''}</small><span style="font-size:14px">${esc(o.message)}</span>
      ${o.reply ? `<small style="color:var(--acc)">판매자 답장: ${esc(o.reply)}</small>` : mineL ? `<form class="inrow" data-reply="${o.id}"><input class="inp" maxlength="300" placeholder="답장 (연락 방법 등)" aria-label="답장"><button class="sbtn">답장</button></form>` : '<small style="color:var(--mute)">답장을 기다리는 중</small>'}</div>`).join('')}</div>
    ${mineL && l.buyback ? (ord ? '' : '<div class="acts"><button class="sbtn ghostb" id="lsDel" style="color:#C0392B">판매 내리기</button></div>')
      : l.buyback ? ''
      : mineL ? `<div class="acts" style="flex-wrap:wrap"><button class="sbtn ghostb" data-st="${l.status === 'reserved' ? 'on' : 'reserved'}">${l.status === 'reserved' ? '판매 중으로' : '예약 중으로'}</button><button class="sbtn ghostb" data-st="sold">판매 완료</button><button class="sbtn ghostb" id="lsDel" style="color:#C0392B">삭제</button></div>`
      : `<form id="ofForm" style="display:flex;flex-direction:column;gap:8px;margin-top:16px"><textarea class="inp" id="ofMsg" maxlength="300" placeholder="판매자에게 보낼 메시지 · 연락 방법(오픈채팅 링크 등)을 함께 적어주세요" aria-label="구매 문의" style="font-family:inherit;font-size:15px;min-height:84px"></textarea>
        ${l.offer ? '<input class="inp" id="ofPrice" inputmode="numeric" placeholder="제안 가격 (선택)" aria-label="제안 가격">' : ''}<button class="sbtn${!ord && l.status === 'on' ? ' ghostb' : ''}">구매 문의 보내기</button></form>`}
    <p style="margin:8px 0 0;font-size:12px;color:var(--mute)">안전결제를 쓰면 책을 받고 구매 확정할 때까지 대금이 보관돼요(지금은 테스트 모드). 직거래는 사람 많은 곳에서 하세요.</p>
    ${!mineL && !isShop(l) ? '<button type="button" class="fl-link" data-lsrep style="width:100%">이 글 신고 · 판매자 차단</button>' : ''}`, s => {
    s.querySelector('[data-shop]')?.addEventListener('click', shopSheet);
    s.querySelector('[data-lsrep]')?.addEventListener('click', () => modSheet({ kind: 'listing', ref: l.id, user: l.seller, nick: nickOf(l.seller), snap: `${l.book?.title || ''} · ${l.price}원 · ${l.note || ''}` }));
    s.querySelector('#lsBuy')?.addEventListener('click', () => { coId = l.id; coState = null; closeSheet(); location.hash = 'checkout'; });
    s.querySelector('[data-ord]')?.addEventListener('click', () => orderSheet(ord, l));
    s.querySelectorAll('[data-reply]').forEach(f => f.addEventListener('submit', async ev => { ev.preventDefault(); const v = f.querySelector('input').value.trim(); if (!v) return;
      const { error } = await sb.from('listing_offers').update({ reply: v }).eq('id', f.dataset.reply); if (error) return toast('실패했어요'); toast('답장을 보냈어요'); listingSheet(l); }));
    s.querySelectorAll('[data-st]').forEach(b => b.addEventListener('click', async () => { const st = b.dataset.st;
      const { error } = await sb.from('listings').update({ status: st, updated_at: new Date().toISOString() }).eq('id', l.id); if (error) return toast('실패했어요');
      closeSheet(); toast({ on: '다시 판매 중이에요', reserved: '예약 중으로 바꿨어요', sold: '판매 완료! 축하해요' }[st]); renderMarket(); }));
    s.querySelector('#lsDel')?.addEventListener('click', async () => {
      if (l.photos.length) await sb.storage.from('photos').remove(l.photos).catch(() => {});
      const { error } = await sb.from('listings').delete().eq('id', l.id); if (error) return toast('실패했어요'); closeSheet(); toast('삭제했어요'); renderMarket(); });
    s.querySelector('#ofForm')?.addEventListener('submit', async ev => { ev.preventDefault(); const msg = s.querySelector('#ofMsg').value.trim(); if (!msg) return toast('메시지를 적어주세요');
      const pr = parseInt((s.querySelector('#ofPrice')?.value || '').replace(/\D/g, ''), 10);
      const { error } = await sb.from('listing_offers').insert({ listing_id: l.id, message: msg, price: isNaN(pr) ? null : pr }); if (error) return toast('실패했어요: ' + error.message);
      toast('판매자에게 문의를 보냈어요. 답장은 이 책을 다시 열면 보여요'); listingSheet(l); });
  });
}
$('mySales').addEventListener('click', () => openTrades());
async function openTrades(){
  if (!sbUser) return toast('로그인해야 볼 수 있어요');
  try { await loadOrders(); } catch {}
  const buys = orders.filter(o => o.buyer === sbUser.id);
  const { data } = await sb.from('listings').select('*').eq('seller', sbUser.id).order('created_at', { ascending: false });
  const { data: of } = await sb.from('listing_offers').select('listing_id,reply').in('listing_id', (data || []).map(l => l.id));
  const cnt = id => (of || []).filter(o => o.listing_id === id && !o.reply).length;
  sheet(`<h3>판매 · 구매 내역</h3><b style="font-size:13px;color:var(--mute)">판매</b>${(data || []).length ? `<div class="fbooks" style="border-top:0">${data.map(l => `<div data-my="${l.id}" style="cursor:pointer"><span>${esc(l.book.title)}<br><small>${l.price.toLocaleString('ko-KR')}원 · ${l.buyback ? '꽂다에 팔기 · ' : ''}${{ on: '판매 중', reserved: l.buyback ? '주문 들어옴' : '예약 중', sold: '판매 완료' }[l.status]}</small></span>${cnt(l.id) ? `<span class="tg wish">새 문의 ${cnt(l.id)}</span>` : '<small>›</small>'}</div>`).join('')}</div>` : '<p style="margin:8px 0 16px;color:var(--mute);font-size:14px">아직 올린 책이 없어요.</p>'}
    <b style="font-size:13px;color:var(--mute)">구매</b>${buys.length ? `<div class="fbooks" style="border-top:0">${buys.map(o => `<div data-buy="${o.id}" style="cursor:pointer"><span>${esc(o.book.title)}<br><small>${(o.price + o.ship_fee).toLocaleString('ko-KR')}원 · ${ORDER_ST[o.status][0]}</small></span><small>›</small></div>`).join('')}</div>` : '<p style="margin:8px 0 0;color:var(--mute);font-size:14px">안전결제로 산 책이 없어요.</p>'}
    <div class="acts"><button class="sbtn ghostb" data-x>닫기</button><button class="sbtn" onclick="location.hash='sell'">판매하기</button></div>`,
    s => s.addEventListener('click', e => { const d = e.target.closest('[data-my]'); if (d){ const l = data.find(x => x.id === d.dataset.my); PC[sbUser.id] ||= { nick: profile.nick }; listingSheet(l); }
      const bb = e.target.closest('[data-buy]'); if (bb) orderSheet(orders.find(o => o.id === bb.dataset.buy)); }));
}

/* 판매 등록 */
function newSell(){
  const b = lib.filter(owns).filter(x => x.status === 'done').sort((a, b) => (b.touched || b.addedAt || 0) - (a.touched || a.addedAt || 0))[0] || lib.filter(owns).sort((a, b) => (b.addedAt || 0) - (a.addedAt || 0))[0] || null;
  return { book: b, photos: [], cond: 'good', price: '', offer: true, meet: true, ship: false, note: '', buyback: true, buybackMethod: 'points' };
}
const sellBB = () => !!sell?.buyback && !isOff(sbUser?.id);
const bbLine = p => p >= 1000 ? `마켓 판매가 <b>${wonN(Math.round(p*1.2))}</b> · 현금 정산 <b>${wonN(bbPayout(p))}</b> · 포인트 정산 <b style="color:var(--acc)">${ptN(bbPts(p))}</b> (택배비 별도 보전)` : '매입 기준가는 1,000원부터 입력할 수 있어요';
const bbMethodPick = on => `<div class="fr-pick" role="radiogroup" aria-label="판매대금 정산 방식" style="max-height:none"><button type="button" role="radio" data-bbmethod="cash" aria-checked="${on==='cash'}" aria-pressed="${on==='cash'}"><b>현금 정산</b><small>매입 기준가의 90%를 계좌로 지급</small></button><button type="button" role="radio" data-bbmethod="points" aria-checked="${on==='points'}" aria-pressed="${on==='points'}"><b>포인트 정산</b><small>매입 기준가의 105%를 포인트로 자동 지급</small></button></div>`;
const BB_WAYS = [[true, '꽂다에 팔기', '안전결제로 바로 팔려요 · 택배로 보내고 포인트로 받아요'], [false, '직접 팔기', '구매 문의로 이야기해서 직거래 · 택배로 팔아요']];
const bbPick = on => `<div class="fr-pick" id="bbPick" role="radiogroup" aria-label="판매 방법" style="max-height:none">${BB_WAYS.map(([v, lb, ds]) => `<button type="button" role="radio" data-bb="${v}" aria-checked="${on === v}" aria-pressed="${on === v}"><b style="white-space:nowrap;flex:none">${lb}</b><small style="color:var(--mute)">${ds}</small></button>`).join('')}</div>`;
function renderSell(){
  if (!sbUser){ $('sellGo').classList.add('hide'); return needLogin($('sellBody'), '중고책 판매'); }
  $('sellGo').classList.remove('hide');
  if (!sell) sell = newSell();
  drawSell();
  if (PC[sbUser.id]?.is_official == null) loadProfiles([sbUser.id]).then(() => { if (view === 'sell' && isOff(sbUser.id)){ if (!sell.touchedWay){ sell.ship = true; } drawSell(); } });
}
function priceHint(){
  const b = sell.book; if (!b) return '';
  const same = market.filter(l => l.isbn === b.isbn && l.seller !== sbUser.id);
  if (same.length) return `지금 마켓에 같은 책 ${same.length}권 · 평균 ${(Math.round(same.reduce((a, l) => a + l.price, 0) / same.length / 100) * 100).toLocaleString('ko-KR')}원`;
  const list = parseInt(String(b.price || '').replace(/\D/g, ''), 10);
  if (list) return `정가 ${list.toLocaleString('ko-KR')}원 · 상태 「${COND[sell.cond][0]}」이면 보통 ${(Math.round(list * COND_RATE[sell.cond] / 500) * 500).toLocaleString('ko-KR')}원 안팎이에요 (대략)`;
  return { best: '최상은 높게 받을 수 있어요', good: '사용감이 조금 있으면 정가의 절반 정도가 보통이에요', mid: '밑줄·필기가 있으면 사진으로 꼭 보여주세요', low: '손상 부위를 사진으로 보여주면 거래가 빨라요' }[sell.cond];
}
function drawSell(){
  const b = sell.book;
  $('sellBody').innerHTML = `<button class="sell-book" id="sbBook">${b ? spineHTML(b, b.isbn) : '<span class="sp" style="background:#DCE4EE"></span>'}<span class="tx"><small>${b ? `내 서재에서 가져옴 · ${esc(badgeOf(b.status))}` : '어떤 책을 팔까요?'}</small><b>${b ? esc(b.title + (authorsOf(b) ? ' · ' + authorsOf(b) : '')) : '책을 골라주세요'}</b></span><em>${b ? '변경' : '선택'}</em></button>
    <div><h4>책 상태 사진<small>표지 · 옆면 · 안쪽 3장 이상 권장</small></h4><div class="ph-row">${sell.photos.map((p, i) => `<div class="th"><img src="${p.url}" alt="사진 ${i + 1}"><button data-rmp="${i}" aria-label="사진 ${i + 1} 삭제">✕</button></div>`).join('')}
      ${sell.photos.length < 10 ? '<button class="add" id="sbAddPh"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#556270" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="15" rx="2"/><circle cx="12" cy="12.5" r="3.5"/><path d="M8 5l1.5-2h5L16 5"/></svg>' + sell.photos.length + '/10</button>' : ''}</div></div>
    <div><h4>책 상태</h4><div class="conds" role="radiogroup" aria-label="책 상태">${Object.entries(COND).map(([k, [lb, ds]]) => `<button role="radio" aria-checked="${sell.cond === k}" data-cond="${k}"><b>${lb}</b><small>${ds}</small></button>`).join('')}</div></div>
    ${isOff(sbUser.id) ? '' : `<div><h4>판매 방법</h4>${bbPick(!!sell.buyback)}</div>`}
    <div><div style="display:flex;justify-content:space-between;align-items:center"><h4 style="margin:0"><label for="sbPrice">${sellBB() ? '매입 기준가' : '판매 가격'}</label></h4>
      ${sellBB() ? '' : `<button class="sw" role="switch" aria-checked="${sell.offer}" id="sbOffer">가격 제안 받기 <i aria-hidden="true"></i></button>`}</div>
      <div class="price"><input id="sbPrice" inputmode="numeric" placeholder="0" value="${sell.price ? (+sell.price).toLocaleString('ko-KR') : ''}" aria-label="판매 가격"><span>원</span></div><span class="hint" id="sbHint">${esc(priceHint())}</span>
      ${sellBB() ? `<span class="hint" id="sbBB" style="color:var(--ink)">${bbLine(+sell.price || 0)}</span>${bbMethodPick(sell.buybackMethod || 'points')}` : ''}</div>
    ${isOff(sbUser.id) ? '<p class="refund" style="margin:0">이 계정은 <b>꽂다 공식</b> 판매자예요. 올린 책은 마켓의 공식 코너에 보여요. 7일 반품 안내와 사업자 정보가 함께 표시돼요.</p>' : ''}
    ${sellBB() ? `<p class="refund" style="margin:0">구매자가 결제하면 알려 드려요. 3일 안에 구매자 주소로 택배를 보내고 송장 번호를 적어 주세요. 택배비는 구매자가 낸 배송비 ${wonN(SHIP_FEE)}만큼 포인트로 함께 돌려받아요. 구매자가 받았다고 확인하거나 보낸 뒤 7일이 지나면 포인트가 들어와요. 포인트 사용 한도는 회원 등급에 따라 결제 금액의 50~90%예요.</p>` : ''}
    <div ${sellBB() ? 'hidden' : ''}><h4>거래 방법<small>여러 개 선택 가능</small></h4><div class="ways"><button aria-pressed="${sell.meet}" data-way="meet">직거래</button><button aria-pressed="${sell.ship}" data-way="ship">택배 거래</button></div>
      <span class="hint">직거래를 고르면 대략적인 위치(약 1km 단위)가 함께 올라가 근처 사람에게 보여요.</span></div>
    <div><h4>설명<small>선택</small></h4><textarea class="inp" id="sbNote" maxlength="500" placeholder="예: 한 번 읽었어요. 띠지 있어요." style="font-family:inherit;font-size:15px;min-height:84px">${esc(sell.note)}</textarea></div>`;
}
$('sellBody').addEventListener('click', e => {
  if (e.target.closest('#sbBook')){
    const opts = lib.filter(owns).sort((a, b) => (b.touched || b.addedAt || 0) - (a.touched || a.addedAt || 0));
    if (!opts.length) return toast('서재에 책이 없어요. 먼저 책을 스캔해 주세요');
    return sheet(`<h3>어떤 책을 팔까요?</h3><div class="fbooks">${opts.map((b, i) => `<div data-pick="${i}" style="cursor:pointer"><span>${esc(b.title)}<br><small>${esc(authorsOf(b))}</small></span><small>${esc(badgeOf(b.status))}</small></div>`).join('')}</div><div class="acts"><button class="sbtn ghostb" data-x>닫기</button></div>`,
      s => s.querySelector('.fbooks').addEventListener('click', ev => { const d = ev.target.closest('[data-pick]'); if (!d) return; sell.book = opts[+d.dataset.pick]; closeSheet(); drawSell(); }));
  }
  if (e.target.closest('#sbAddPh')) return $('sellFile').click();
  const rm = e.target.closest('[data-rmp]'); if (rm){ URL.revokeObjectURL(sell.photos[+rm.dataset.rmp].url); sell.photos.splice(+rm.dataset.rmp, 1); return drawSell(); }
  const c = e.target.closest('[data-cond]'); if (c){ sell.cond = c.dataset.cond; return drawSell(); }
  const bb = e.target.closest('[data-bb]'); if (bb){ sell.buyback = bb.dataset.bb === 'true'; return drawSell(); }
  const bm = e.target.closest('[data-bbmethod]'); if (bm){ sell.buybackMethod = bm.dataset.bbmethod; return drawSell(); }
  const w = e.target.closest('[data-way]'); if (w){ sell[w.dataset.way] = !sell[w.dataset.way]; sell.touchedWay = true; return drawSell(); }
  if (e.target.closest('#sbOffer')){ sell.offer = !sell.offer; $('sbOffer').setAttribute('aria-checked', sell.offer); }
});
$('sellBody').addEventListener('input', e => {
  if (e.target.id === 'sbPrice'){ const n = e.target.value.replace(/\D/g, '').slice(0, 8); sell.price = n; e.target.value = n ? (+n).toLocaleString('ko-KR') : ''; if ($('sbBB')) $('sbBB').innerHTML = bbLine(+n || 0); }
  if (e.target.id === 'sbNote') sell.note = e.target.value;
});
$('sellFile').addEventListener('change', async e => {
  const files = [...e.target.files].slice(0, 10 - sell.photos.length); e.target.value = '';
  for (const f of files){ try { const blob = await shrink(f); sell.photos.push({ blob, url: URL.createObjectURL(blob) }); } catch { toast('사진 한 장을 읽지 못했어요'); } }
  drawSell();
});
$('sellGo').addEventListener('click', async () => {
  if (!sell?.book) return toast('어떤 책을 팔지 골라주세요');
  if (sell.price === '') return $('sbPrice').focus(), toast('판매 가격을 적어주세요');
  const bbOn = sellBB();
  if (bbOn && +sell.price < 1000) return $('sbPrice')?.focus(), toast('꽂다에 팔기는 1,000원부터 할 수 있어요');
  if (!bbOn && !sell.meet && !sell.ship) return toast('거래 방법을 하나 이상 골라주세요');
  const btn = $('sellGo'); btn.disabled = true; btn.textContent = '올리는 중…';
  try {
    let pos = null;
    if (!bbOn && sell.meet){ pos = mkPos || await getPos(); if (pos) mkPos = pos; }
    const id = crypto.randomUUID(), paths = [];
    for (let i = 0; i < sell.photos.length; i++){
      const path = `${sbUser.id}/${id}/${i + 1}.jpg`;
      const { error } = await sb.storage.from('photos').upload(path, sell.photos[i].blob, { contentType: 'image/jpeg', upsert: true });
      if (error) throw error; paths.push(path);
    }
    const b = sell.book;
    const { error } = await sb.from('listings').insert({ id, isbn: b.isbn, book: { title: b.title, authors: b.authors || [], publisher: b.publisher || '', cover: b.cover || '' },
      cond: sell.cond, price: +sell.price, offer: !bbOn && sell.offer, meet: !bbOn && sell.meet, ship: bbOn || sell.ship, buyback: bbOn, buyback_method: bbOn && sell.buybackMethod === 'cash' ? 'cash' : 'points', note: sell.note.trim() || null, photos: paths,
      lat: pos ? Math.round(pos[0] * 100) / 100 : null, lng: pos ? Math.round(pos[1] * 100) / 100 : null });
    if (error) throw error;
    sell.photos.forEach(p => URL.revokeObjectURL(p.url)); sell = null;
    toast(bbOn ? '꽂다에 팔기로 올렸어요! 주문이 들어오면 알려 드려요' : '판매 등록했어요!'); location.hash = 'market';
  } catch (er){ toast('올리지 못했어요: ' + (er.message || er)); }
  finally { btn.disabled = false; btn.textContent = '판매 등록하기'; }
});

/* ---------- 마이 · 책 두께 · 결제·정산 · 안전결제 (03_trust_pay.sql) ----------
   결제는 결제대행사(PG)와 연결되기 전까지 테스트 모드예요: 실제로 돈이 오가지 않고 주문·정산 기록만 남아요. */
let coId = '', coState = null, payFilter = 'all', trTab = 'how', orders = [], fees = [], payAcct = null, salesN = 0, myPts = 0;
/* 포인트: 꽂다에 팔기 · 가입 · 공개 독후감 등으로 받고, 꽂다 판매 책을 살 때 등급별 한도(50~90%)까지 써요 (1P = 1원) */
async function pointsSheet(){
  const [{ data: bal }, { data: rows }, { data: capData }] = await Promise.all([sb.rpc('my_points'), sb.from('points').select('*').eq('user_id', sbUser.id).order('created_at', { ascending: false }).limit(50), sb.rpc('my_points_usage_limit')]);
  myPts = Math.max(0, +bal || 0); const usagePct = Math.round(Number(capData ?? 0.5) * 100);
  sheet(`<h3 style="margin-bottom:0">포인트</h3><b style="font-size:28px;color:var(--acc)">${ptN(myPts)}</b>
    <div class="list2" style="margin-top:8px">${(rows || []).length ? rows.map(r => `<div><span class="tx"><span>${esc(r.label || '포인트')}</span><small>${mdShort(r.created_at)}</small></span><span class="v" style="color:${r.delta > 0 ? 'var(--acc)' : 'var(--ink)'}">${r.delta > 0 ? '+' : '−'}${ptN(Math.abs(r.delta))}</span></div>`).join('')
      : '<div><span class="tx"><small>아직 포인트가 없어요.</small></span></div>'}</div>
    <div class="list2" style="margin-top:8px"><div><span class="tx"><span>가입 축하</span><small>가입하고 책 3권을 꽂으면</small></span><span class="v" style="color:var(--acc)">+1,000P</span></div>
      <div><span class="tx"><span>공개 독후감 작성</span><small>공개 게시 · ${RV_RW.min_chars}자 이상 · 책당 1회</small></span><span class="v" style="color:var(--acc)">+${ptN(RV_RW.points)}</span></div>
      <div><span class="tx"><span>친구 초대</span><small>내 초대 링크로 가입한 친구가 책을 3권 꽂으면 (한 달에 20명까지)</small></span><span class="v" style="color:var(--acc)">+${ptN(INVITE_PT)}</span></div>
      <div><span class="tx"><span>꽂다에 팔기</span><small>다 읽은 책이 팔리면 선택한 정산 방식에 따라 현금 90% 또는 포인트 105% + 택배비</small></span><span class="v" style="color:var(--acc)">현금 90% · 포인트 105%</span></div></div>
    <button class="sbtn ghostb" id="ptInvite" style="width:100%;margin-top:8px">초대 링크 복사</button>
    <p class="foot-note">1P는 1원이에요. 현재 포인트 사용 한도는 결제 금액의 ${usagePct}%예요. 주문을 취소하면 쓴 포인트는 돌아와요. 현금으로 바꾸기는 아직 준비 중이에요.</p>
    <div class="acts"><button class="sbtn ghostb" data-x>닫기</button><button class="sbtn" onclick="location.hash='market'">꽂다 판매 책 보기</button></div>`,
    s => s.querySelector('#ptInvite').addEventListener('click', () => shareInvite(false)));
  if (view === 'my') drawMy();
}
const FEE_RATE = 0.01, SHIP_FEE = 3500;
const ORDER_ST = { paid: ['결제 완료 · 판매자가 보내기를 기다려요', '결제 완료 · 책을 보내주세요'], sent: ['판매자가 보냈어요 · 받으면 구매 확정', '보냈어요 · 구매 확정을 기다려요'], confirmed: ['구매 확정', '구매 확정 · 정산 완료'], canceled: ['취소됨', '취소됨'] };
const METHOD = { card: '신용카드', easy: '간편결제', bank: '계좌이체' };
const PRAISE = { time: '약속 시간을 잘 지켜요', asdesc: '책 상태가 설명과 같아요', clean: '책을 깨끗하게 돌려줬어요', pack: '포장이 꼼꼼해요' };
const TIERS = [[700, '전집'], [400, '양장본'], [150, '단행본'], [0, '문고본']];
const tierOf = p => TIERS.find(([m]) => p >= m)[1];
const feeOf = o => o.buyback || isOff(o.seller) ? 0 : Math.round(o.price * FEE_RATE), netOf = o => o.price + o.ship_fee - feeOf(o);
const paidOf = o => o.price + o.ship_fee - (o.points_used || 0);   // 구매자가 실제로 낸 돈 (포인트 뺀 값)
const bbCash = o => o.buyback_method === 'cash';
const ptsOf = o => (o.payout || 0) + (o.ship_fee || 0);   // 꽂다에 팔기: 회원이 받을 금액 (정산 방식에 따라 포인트 105% 또는 현금 90%, 택배비 포함)
const bbAmt = o => bbCash(o) ? wonN(ptsOf(o)) : ptN(ptsOf(o));
const bbSub = o => `${bbCash(o) ? '현금 정산 90%' : '포인트 정산 105%'} ${bbCash(o) ? wonN(o.payout || 0) : ptN(o.payout || 0)} · 택배비 ${wonN(o.ship_fee)}`;
const wonN = n => n.toLocaleString('ko-KR') + '원';
const mdShort = d => { d = new Date(d); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };
const TESTBAN = '<div class="testban"><span aria-hidden="true">🧪</span><span><b>테스트 모드</b> · 결제대행사(PG)와 연결하기 전이라 실제로 돈이 오가지 않아요. 결제·정산 흐름과 기록만 확인할 수 있어요.</span></div>';
const BOOK_IC = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/></svg>';
const CHEV = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8793A0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
const icon = d => `<span class="ic"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#334155" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg></span>`;
const TONE = { red: ['#FDE7EA', '#B42339'], amber: ['#FBEBD3', '#7A4A0C'], blue: ['#DDE7FA', '#1D3F8F'], gray: ['#E6EBF1', '#334155'] };
const bdg = (t, tone) => t ? `<span class="bdg" style="background:${TONE[tone][0]};color:${TONE[tone][1]}">${esc(t)}</span>` : '';

async function loadOrders(){
  if (!sbUser) return;
  const uid = sbUser.id;
  const [oq, fq, aq] = await Promise.all([
    sb.from('orders').select('*').or(`buyer.eq.${uid},seller.eq.${uid}`).neq('status', 'pending').order('created_at', { ascending: false }).limit(200),
    sb.from('fees').select('*').or(`payer.eq.${uid},payee.eq.${uid}`).order('created_at', { ascending: false }).limit(100),
    sb.from('pay_accounts').select('*').eq('user_id', uid).maybeSingle()]);
  if (oq.error) throw oq.error;
  orders = oq.data; fees = fq.data || []; payAcct = aq.data || null;
  await loadProfiles([...orders.flatMap(o => [o.buyer, o.seller]), ...fees.flatMap(f => [f.payer, f.payee])]);
}
const pendingSettle = () => sbUser ? orders.filter(o => o.seller === sbUser.id && !o.buyback && ['paid', 'sent'].includes(o.status)).reduce((a, o) => a + netOf(o), 0) : 0;
function orderAlerts(){
  if (!sbUser) return [];
  return orders.flatMap(o => {
    const t = o.book?.title || '책';
    if (o.seller === sbUser.id && o.status === 'paid' && o.buyback) return [{ k: 'op:' + o.id, t: `꽂다에 판 「${t}」 주문이 들어왔어요 · 택배로 보내고 송장 번호를 적어 주세요`, go: 'pay', act: true }];
    if (o.seller === sbUser.id && o.status === 'paid') return [{ k: 'op:' + o.id, t: `${nickOf(o.buyer)}님이 「${t}」${josa(t, '을', '를')} 안전결제로 샀어요 · 책을 보내주세요`, go: 'pay', act: true }];
    if (o.buyer === sbUser.id && o.status === 'sent') return [{ k: 'os:' + o.id, t: `판매자가 「${t}」${josa(t, '을', '를')} 보냈어요 · 받으면 구매 확정해 주세요`, go: 'pay', act: true }];
    return [];
  });
}

/* 04-1 마이 */
async function renderMy(){
  drawMy();
  if (!sbUser) return;
  await Promise.all([loadProfiles([sbUser.id], true), loadLoans(), cf.at ? null : loadCloudFriends(), loadOrders(),
    sb.from('listings').select('id', { count: 'exact', head: true }).eq('seller', sbUser.id).neq('status', 'sold').then(r => { salesN = r.count || 0; }),
    sb.rpc('my_points').then(r => { if (!r.error) myPts = Math.max(0, +r.data || 0); })].map(p => Promise.resolve(p).catch(() => {})));
  if (view === 'my') drawMy();
}
function drawMy(){
  const me = sbUser ? PC[sbUser.id] : null;
  const dot = { kakao: '#FEE500', naver: '#03C75A', google: '#FFFFFF', apple: '#000000', email: '#2A56C6' }[profile?.via] || '#C3CDD8';
  $('myProf').innerHTML = profile
    ? `<span class="av">${avIn(sbUser?.id, profile.nick)}</span><div style="flex:1;min-width:0"><div class="nm"><b>${esc(profile.nick)}</b>${badgeHTML(sbUser?.id)}${sbUser ? `<a class="tpill" href="#trust">${BOOK_IC}${me?.pages != null ? me.pages + '쪽' : '책 두께'}</a>` : ''}</div>
       <span class="sub"><span class="dot" style="background:${dot};border:1px solid rgba(0,0,0,.12)"></span>${sbUser ? `${esc(PROV[profile.via] || '')} 계정 · 친구 코드 ${esc(myCode)}` : '이 기기에만 저장 중'}</span></div><button class="ed" id="myEdit" type="button">편집</button>`
    : `<span class="av">?</span><div style="flex:1;min-width:0"><b style="font-size:17px">둘러보는 중이에요</b><span class="sub">로그인하면 친구·대출·마켓을 쓸 수 있어요</span></div><button class="ed" id="myLogin" type="button">시작하기</button>`;
  $('myStats').innerHTML = `<a href="#library"><b>${lib.filter(owns).length}</b><span>서재</span></a><a href="#reviews"><b>${reviews.length}</b><span>독후감</span></a><a href="#friends"><b>${sbUser ? cf.friends.length : friends.length}</b><span>친구</span></a>`;
  const reqN = sbUser ? cf.incoming.length : friendReqs.length;
  let loanB = '';
  if (sbUser){
    const rq = loanReqN();
    const soon = loans.filter(l => l.borrower === sbUser.id && l.status === 'active' && !l.return_claimed_at).sort((a, b) => a.due < b.due ? -1 : 1)[0];
    if (rq) loanB = bdg(`요청 ${rq}`, 'blue');
    else if (soon){ const d = dLeft(soon.due); if (d < 0) loanB = bdg(`${-d}일 지남`, 'red'); else if (d <= 3) loanB = bdg(d ? `반납 D-${d}` : '오늘 반납', 'amber'); }
  }
  const ps = pendingSettle();
  const G = [
    ['책 친구', [
      ['#friends', '친구', 'M16 21v-1a5 5 0 0 0-10 0v1M11 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M20 8v6M17 11h6', reqN ? bdg(`요청 ${reqN}`, 'red') : ''],
      ['#loans', '상호 대출', 'M7 7h11l-3-3M17 17H6l3 3', loanB]]],
    ['내 활동', [
      ['#goal', '독서 목표', 'M12 22c4 0 7-2.8 7-7 0-3.5-2.3-6.2-4-8-.3 2-1.3 3.4-2.6 4C12.9 8 11.6 4.6 9 2c.2 3.6-1.6 5.6-3 7.5C4.8 11 5 12.7 5 15c0 4.2 3 7 7 7z', streakOf() ? bdg(`${streakOf()}일 연속`, 'amber') : ''],
      ['#pay', '결제 · 정산', 'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18M16 15h2', ps ? bdg(`정산 예정 ${wonN(ps)}`, 'blue') : ''],
      ...(sbUser ? [['points', '포인트', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 15.5V8.5h3a2.2 2.2 0 0 1 0 4.4h-3', myPts ? bdg(ptN(myPts), 'blue') : '']] : []),
      ['wrap', '독서 카드 만들기 (이번 달 · 올해)', 'M3 3h18v18H3zM7 15l3-3 3 3 4-5', ''],
      ['#reviews', '내 독후감', 'M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h5', ''],
      ['trades', '판매 · 구매 내역', 'M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8zM7.5 7.5h.01', salesN ? bdg(`판매 중 ${salesN}`, 'blue') : ''],
      ['liked', '관심 목록', 'M12 20.5s-7.5-4.6-9.3-9.4C1.4 7.6 3.6 4 7.2 4c2 0 3.6 1.1 4.8 2.8C13.2 5.1 14.8 4 16.8 4c3.6 0 5.8 3.6 4.5 7.1-1.8 4.8-9.3 9.4-9.3 9.4z', ''],
      ...(sbUser && isOff(sbUser.id) ? [['creatoradmin', '크리에이터 운영 관리', 'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M19 8v6M16 11h6', '']] : [])]],
    ['설정', [['#set', '알림 · 계정 설정', 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0', '']]]];
  $('myGroups').innerHTML = G.map(([t, rows]) => `<section class="my-group"><h2>${t}</h2><div class="rows">${rows.map(([h, lb, ic, b]) =>
    h[0] === '#' ? `<a href="${h}">${icon(ic)}<span class="lb">${lb}</span>${b}${CHEV}</a>` : `<button type="button" data-my="${h}">${icon(ic)}<span class="lb">${lb}</span>${b}${CHEV}</button>`).join('')}</div></section>`).join('');
  $('myOut').classList.toggle('hide', !profile);
}
$('v-my').addEventListener('click', e => {
  if (e.target.closest('#myEdit')) return nickSheet();
  if (e.target.closest('#myLogin')){ store.set('browse', false); location.hash = 'login'; return; }
  if (e.target.closest('#myOut')) return logoutSheet();
  const b = e.target.closest('[data-my]'); if (!b) return;
  if (b.dataset.my === 'trades') openTrades();
  if (b.dataset.my === 'wrap') wrapSheet();
  if (b.dataset.my === 'points') pointsSheet();
  if (b.dataset.my === 'liked'){ mk = { official: false, near: false, ship: false, wish: false, liked: true }; location.hash = 'market'; }
  if (b.dataset.my === 'creatoradmin') location.hash = 'creatoradmin';
});

/* 04-2 책 두께 */
async function renderTrust(){
  const box = $('trustBody');
  if (!sbUser) return needLogin(box, '책 두께');
  if (!box.children.length || box.querySelector('.need')) box.innerHTML = '<div class="mk-empty">불러오는 중…</div>';
  const uid = sbUser.id;
  const [ev, pr] = await Promise.all([sb.from('trust_events').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(50), sb.from('praises').select('tag').eq('to_user', uid), loadProfiles([uid], true)]);
  if (ev.error){ loadFail(box, ev.error); return; }
  await loadProfiles(ev.data.map(x => x.other));
  if (view !== 'trust') return;
  const p = PC[uid]?.pages ?? 100, pct = x => Math.max(0, Math.min(100, (x - 100) / 700 * 100));
  const next = [...TIERS].reverse().find(([m]) => m > p);
  const cnt = {}; for (const r of pr.data || []) cnt[r.tag] = (cnt[r.tag] || 0) + 1;
  const plus = 'var(--acc)', minus = '#B42339';
  const rows = {
    how: [['약속한 날까지 반납했어요', '', '+6쪽', plus], ['중고 거래를 마치고 좋은 후기를 받았어요', '', '+4쪽', plus], ['빌려준 책을 무사히 돌려받았어요', '', '+2쪽', plus], ['반납이 늦어졌어요', '하루 늦을 때마다', '−3쪽', minus], ['거래 약속을 지키지 않았어요', '연락 없이 나오지 않음 등', '−15쪽', minus]],
    praise: Object.entries(PRAISE).map(([k, lb]) => [lb, '', String(cnt[k] || 0), '#334155']).sort((a, b) => b[2] - a[2]),
    log: ev.data.map(x => [x.label, `${mdShort(x.created_at)}${x.other ? ' · ' + nickOf(x.other) : ''}`, `${x.delta > 0 ? '+' : '−'}${Math.abs(x.delta)}쪽`, x.delta > 0 ? plus : minus])
  }[trTab];
  box.innerHTML = `<div class="tr-card">
      <div class="tr-top"><div class="tr-stack" aria-hidden="true"><span style="height:10px;background:#C9D3DF"></span><span style="height:14px;background:#A9C4CF;width:96%"></span><span style="height:${Math.round(14 + pct(p) * .4)}px;background:var(--acc);border-radius:3px 8px 8px 3px;box-shadow:inset 0 -4px 0 rgba(0,0,0,.12)"></span></div>
        <div style="display:flex;flex-direction:column;gap:0"><span style="font-size:13px;color:var(--mute)">${esc(profile?.nick || '나')}님의 책 두께</span><span class="tr-num">${p}<small>쪽</small></span></div>
        <span class="bdg" style="margin-left:auto;background:#DDE7FA;color:#1D3F8F;font-size:13px;padding:0 8px">${tierOf(p)}</span></div>
      <div><div class="tr-bar"><i style="width:${pct(p)}%"></i>${[150, 400, 700].map(x => `<b style="left:${pct(x)}%"></b>`).join('')}</div>
        <div class="tr-lbl"><span style="left:${pct(150)}%">단행본 150</span><span style="left:${pct(400)}%">양장본 400</span><span style="right:0">전집 700</span></div></div>
      <p class="tr-msg">${next ? `${next[1]}까지 <b style="color:var(--acc)">${next[0] - p}쪽</b> 남았어요. 약속한 날 반납하고 좋은 거래를 이어가 보세요.` : '가장 두꺼운 전집이에요! 지금처럼 약속을 지켜 주세요.'}</p></div>
    <div class="seg" role="tablist" aria-label="책 두께 정보" id="trTabs">${[['how', '쌓는 방법'], ['praise', '받은 칭찬'], ['log', '최근 기록']].map(([k, l]) => `<button role="tab" aria-selected="${trTab === k}" aria-checked="${trTab === k}" data-tr="${k}">${l}</button>`).join('')}</div>
    <div class="list2">${rows.length ? rows.map(([lb, sub, v, ink]) => `<div><span class="tx"><span>${esc(lb)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</span><span class="v" style="color:${ink}">${esc(v)}</span></div>`).join('')
      : '<div><span class="tx"><small>아직 기록이 없어요. 친구에게 책을 빌리고 약속한 날 돌려주면 첫 기록이 생겨요.</small></span></div>'}</div>
    <p class="foot-note">모든 회원은 100쪽에서 시작해요. 책 두께는 대출·거래에서 약속을 지킨 기록으로만 쌓이고, 가진 책이나 읽은 책 수와는 관계없어요.</p>`;
}
$('trustBody').addEventListener('click', e => { const b = e.target.closest('[data-tr]'); if (b){ trTab = b.dataset.tr; renderTrust(); } });

/* 14 결제 · 정산 */
async function renderPay(){
  const box = $('payBody');
  if (!sbUser) return needLogin(box, '결제 · 정산');
  if (!box.querySelector('.pay-hero')) box.innerHTML = '<div class="mk-empty">불러오는 중…</div>';
  try { await loadOrders(); } catch (e){ loadFail(box, e); return; }
  if (view === 'pay') drawPay();
}
function drawPay(){
  const uid = sbUser.id, list = [];
  for (const o of orders){
    const t = `『${o.book?.title || '책'}』`;
    if (o.buyer === uid) list.push({ kind: 'pay', at: o.created_at, id: o.id, amt: -paidOf(o), label: t + ' 구매', sub: `${mdShort(o.created_at)} · ${o.pay_method || METHOD[o.method] || '결제'}${o.points_used ? ` · 포인트 ${ptN(o.points_used)}` : ''}${o.test ? ' (테스트)' : ''}`,
      state: { paid: ['결제 완료', '#1D3F8F'], sent: ['배송 중', '#1D3F8F'], confirmed: ['구매 확정', '#556270'], canceled: ['취소 · 환불', '#556270'] }[o.status] });
    else if (o.buyback) list.push({ kind: 'settle', at: o.created_at, id: o.id, amt: ptsOf(o), pt: !bbCash(o), label: t + ' 꽂다 매입', sub: `판매가 ${wonN(o.price)} · ${bbSub(o)}`,
      state: o.status === 'canceled' ? ['거래 취소', '#556270'] : o.payout_status === 'paid' ? [bbCash(o) ? '현금 지급' : '포인트 지급', '#556270'] : o.status === 'paid' ? ['보내 주세요', '#B42339'] : ['지급 예정', '#7A4A0C'], dim: o.status === 'canceled' });
    else list.push({ kind: 'settle', at: o.created_at, id: o.id, amt: netOf(o), label: t + ' 판매 대금', sub: `${wonN(o.price)}${o.ship_fee ? ` + 배송비 ${wonN(o.ship_fee)}` : ''}${feeOf(o) ? ` · 수수료 ${wonN(feeOf(o))}` : ''}${o.test ? ' · 테스트' : ''}`,
      state: { paid: ['정산 예정', '#7A4A0C'], sent: ['정산 예정', '#7A4A0C'], confirmed: ['정산 완료', '#556270'], canceled: ['거래 취소', '#556270'] }[o.status], dim: o.status === 'canceled' });
  }
  for (const f of fees){
    const t = `연체료 · 『${f.book?.title || '책'}』 ${f.days}일`;
    if (f.payer === uid) list.push({ kind: 'pay', at: f.created_at, amt: -f.amount, label: t, sub: `${mdShort(f.created_at)} · ${nickOf(f.payee)}님 책`, state: ['청구됨 (테스트)', '#556270'] });
    else list.push({ kind: 'settle', at: f.created_at, amt: f.amount, label: t, sub: `${mdShort(f.created_at)} · ${nickOf(f.payer)}`, state: ['정산 완료', '#556270'] });
  }
  list.sort((a, b) => a.at < b.at ? 1 : -1);
  const shown = list.filter(r => payFilter === 'all' || r.kind === payFilter);
  const off = isOff(uid), sells = orders.some(o => o.seller === uid && !o.buyback);
  $('payBody').innerHTML = `${TOSS_CK.startsWith('test_') ? TOSS_TEST : ''}
    ${off ? `<div class="pay-hero"><div style="display:flex;flex-direction:column;gap:8px"><small>꽂다 공식 판매 · 정산 예정</small><span class="amt">${wonN(pendingSettle())}</span><small style="font-size:12px">토스페이먼츠가 정산 주기에 맞춰 사업자 정산 계좌로 입금해요</small></div>
      <a class="pay-acct" href="https://app.tosspayments.com" target="_blank" rel="noopener" style="color:#fff"><span>토스페이먼츠 상점 관리자에서 정산 확인</span><span aria-hidden="true">›</span></a></div>`
    : sells ? `<div class="pay-hero"><div style="display:flex;flex-direction:column;gap:8px"><small>정산 예정 금액 (테스트)</small><span class="amt">${wonN(pendingSettle())}</span><small style="font-size:12px">회원 간 안전결제는 준비 중이라 실제 입금은 없어요</small></div>
      <div class="pay-acct"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10 12 4l9 6M5 10v8M19 10v8M9 10v8M15 10v8M3 20h18"/></svg>
        <span>${payAcct ? `정산 계좌 ${esc(payAcct.bank)} ••••${esc(payAcct.last4)}` : '정산 계좌를 등록해 주세요'}</span><button type="button" id="acctBtn">${payAcct ? '변경' : '등록'}</button></div></div>` : ''}
    <div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0;font-size:16px">내역</h2><div class="fl" id="payFl">${[['all', '전체'], ['pay', '결제'], ['settle', '정산']].map(([k, l]) => `<button aria-pressed="${payFilter === k}" data-pf="${k}">${l}</button>`).join('')}</div></div>
    <div class="list2">${shown.length ? shown.map(r => `<div ${r.id ? `data-oid="${r.id}" style="cursor:pointer"` : ''}><span class="tx"><span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.label)}</span><small>${esc(r.sub)}</small></span>
        <span class="v"><span style="font-size:15px;color:${r.amt > 0 ? 'var(--acc)' : 'var(--ink)'};${r.dim ? 'text-decoration:line-through;opacity:.5' : ''}">${r.amt > 0 ? '+' : '−'}${(r.pt ? ptN : wonN)(Math.abs(r.amt))}</span><small style="font-size:11px;font-weight:700;color:${r.state[1]}">${r.state[0]}</small></span></div>`).join('')
      : '<div><span class="tx"><small>아직 내역이 없어요. 중고 거래에서 안전결제로 사고팔면 여기에 쌓여요.</small></span></div>'}</div>
    <p class="foot-note">꽂다 공식 판매는 토스페이먼츠로 결제돼요. 카드 영수증은 주문을 누르면 볼 수 있고, 취소하면 결제한 수단으로 환불돼요. 회원끼리의 안전결제와 연체료 청구는 준비 중이라, 지금 보이는 연체료는 기록으로만 남아요.</p>`;
}
$('payBody').addEventListener('click', e => {
  const f = e.target.closest('[data-pf]'); if (f){ payFilter = f.dataset.pf; return drawPay(); }
  if (e.target.closest('#addPm')) return toast('결제대행사(PG)를 연결하면 카드·간편결제를 등록할 수 있어요');
  const o = e.target.closest('[data-oid]'); if (o) return orderSheet(orders.find(x => x.id === o.dataset.oid));
  if (e.target.closest('#acctBtn')) sheet(`<h3>정산 계좌</h3><p style="margin:0 0 8px;color:var(--mute);font-size:14px">은행 이름과 계좌번호 끝 4자리만 저장해요. 테스트 모드라 실제 입금은 없어요.</p>
    <form id="acctForm" style="display:flex;flex-direction:column;gap:8px"><input class="inp" id="acBank" maxlength="20" placeholder="은행 (예: 카카오뱅크)" value="${esc(payAcct?.bank || '')}" aria-label="은행">
      <input class="inp" id="acLast" inputmode="numeric" maxlength="4" placeholder="계좌번호 끝 4자리" value="${esc(payAcct?.last4 || '')}" aria-label="계좌번호 끝 4자리"><button class="sbtn">저장</button></form>`, s =>
    s.querySelector('#acctForm').addEventListener('submit', async ev => {
      ev.preventDefault(); const bank = s.querySelector('#acBank').value.trim(), last4 = s.querySelector('#acLast').value.trim();
      if (!bank || !/^\d{4}$/.test(last4)) return toast('은행 이름과 숫자 4자리를 적어주세요');
      const { error } = await sb.from('pay_accounts').upsert({ user_id: sbUser.id, bank, last4, updated_at: new Date().toISOString() });
      if (error) return toast('저장하지 못했어요: ' + error.message);
      payAcct = { bank, last4 }; closeSheet(); drawPay(); toast('정산 계좌를 저장했어요');
    }));
});

/* 주문 상세 (구매자: 구매 확정·취소 / 판매자: 보냈어요·취소) */
function orderSheet(o, l){
  if (!o) return;
  const buyer = o.buyer === sbUser.id, other = buyer ? o.seller : o.buyer, t = o.book?.title || '책', tags = new Set();
  const bb = !!o.buyback, canConfirm = buyer && (bb ? o.status === 'sent' : ['paid', 'sent'].includes(o.status));
  const st = bb && !buyer ? { paid: '주문이 들어왔어요 · 택배로 보내 주세요', sent: bbCash(o) ? '보냈어요 · 구매자가 받으면 현금으로 정산해 드려요' : '보냈어요 · 구매자가 받으면 포인트가 들어와요', confirmed: bbCash(o) ? (o.payout_status === 'paid' ? '받았다고 확인됐어요 · 현금 지급 완료' : '받았다고 확인됐어요 · 현금 정산을 준비하고 있어요') : '받았다고 확인됐어요 · 포인트 지급 완료', canceled: '취소됨' }[o.status]
    : bb && buyer && o.status === 'paid' ? '결제 완료 · 책이 곧 출발해요' : ORDER_ST[o.status][buyer ? 0 : 1];
  const amt = buyer ? `${wonN(paidOf(o))}${o.points_used ? ` <small style="color:var(--mute);font-weight:400">포인트 ${ptN(o.points_used)} 사용</small>` : ''}`
    : bb ? `${bbAmt(o)} <small style="color:var(--mute);font-weight:400">${bbSub(o)}</small>`
    : `${wonN(netOf(o))}${feeOf(o) ? ` <small style="color:var(--mute);font-weight:400">수수료 ${wonN(feeOf(o))}</small>` : ''}`;
  sheet(`<h3 style="margin-bottom:8px">「${esc(t)}」 ${bb && !buyer ? '꽂다 매입 주문' : o.method === 'toss' ? '주문' : '안전결제'}</h3><small style="color:var(--mute)">${st}</small>
    <div class="kv"><span>${buyer ? '판매자' : '구매자'}</span><span style="color:var(--ink)">${bb ? (buyer ? '꽂다' : '꽂다 고객') : `${esc(nickOf(other))}${PC[other]?.pages != null ? ` · 책 두께 ${pagesB(other)}` : ''}`}</span>
      <span>받는 방법</span><span style="color:var(--ink)">${o.way === 'ship' ? '택배' : '직거래'}</span>
      ${o.address && !buyer ? `<span>배송지</span><span style="color:var(--ink);white-space:pre-wrap">${esc(o.address)}</span>` : ''}
      ${o.ship_no ? `<span>송장 번호</span><span style="color:var(--ink)">${esc(o.ship_no)}</span>` : ''}
      <span>${buyer ? '결제 금액' : bb ? (o.payout_status === 'paid' ? '받은 포인트' : '받을 포인트') : o.status === 'confirmed' ? '정산 금액' : '정산 예정'}</span><b>${amt}</b>
      <span>결제일</span><span style="color:var(--ink)">${mdShort(o.paid_at || o.created_at)} · ${esc(o.pay_method || METHOD[o.method] || '결제')}${o.test ? ' (테스트)' : ''}</span>
      ${o.receipt_url ? `<span>영수증</span><a href="${esc(o.receipt_url)}" target="_blank" rel="noopener" style="color:var(--acc);text-decoration:underline">영수증 보기</a>` : ''}</div>
    ${canConfirm ? `<b style="display:block;margin-top:8px;font-size:14px">책을 받았다면 칭찬을 남겨 주세요 <small style="font-weight:400;color:var(--mute)">선택</small></b>
      <div class="praise">${['time', 'asdesc', 'pack'].map(k => `<button aria-pressed="false" data-tag="${k}">${PRAISE[k]}</button>`).join('')}</div>
      <small style="color:var(--mute)">칭찬을 남기면 ${bb ? '책을 보낸 회원' : '판매자'} 책 두께에 +4쪽이 쌓여요</small>` : ''}
    ${bb && !buyer && o.status === 'paid' ? `<b style="display:block;margin-top:8px;font-size:14px">택배로 보내고 송장 번호를 적어 주세요</b>
      <input class="inp" id="odShip" maxlength="40" placeholder="택배사 · 송장 번호 (예: CJ대한통운 1234-5678-9012)" aria-label="송장 번호" style="margin-top:8px">
      <small style="color:var(--mute);display:block;margin-top:8px">3일 안에 보내 주세요. 보내는 사람 이름은 '꽂다'로 적어도 돼요. 구매자가 받았다고 확인하거나 보낸 뒤 7일이 지나면 포인트가 들어와요.</small>` : ''}
    <div class="acts" style="flex-wrap:wrap">${o.status === 'paid' ? '<button class="sbtn ghostb" id="odCancel" style="color:#C0392B">주문 취소</button>' : ''}
      ${!buyer && o.status === 'paid' ? `<button class="sbtn" id="odSend">${o.way === 'ship' ? '택배로 보냈어요' : '직접 전달했어요'}</button>` : ''}
      ${canConfirm ? '<button class="sbtn" id="odOk">구매 확정</button>' : ''}${!canConfirm && !(o.status === 'paid') ? '<button class="sbtn ghostb" data-x>닫기</button>' : ''}</div>
    <p style="margin:8px 0 0;font-size:12px;color:var(--mute)">연락은 판매글의 구매 문의로 주고받아요. ${o.method === 'toss' ? '취소하면 결제한 수단으로 환불돼요.' : '연습용(테스트) 주문이라 실제 돈은 오가지 않았어요.'}</p>`, s => {
    s.querySelector('.praise')?.addEventListener('click', e => { const b = e.target.closest('[data-tag]'); if (!b) return; const on = !tags.has(b.dataset.tag); on ? tags.add(b.dataset.tag) : tags.delete(b.dataset.tag); b.setAttribute('aria-pressed', on); });
    const act = (id, fn, args, msg) => s.querySelector(id)?.addEventListener('click', async ev => {
      const btn = ev.currentTarget; btn.disabled = true;
      const { error } = await sb.rpc(fn, args);
      if (error){ btn.disabled = false; return toast('실패했어요: ' + error.message); }
      closeSheet(); toast(msg); try { await loadOrders(); } catch {}
      if (view === 'pay') drawPay(); if (view === 'market') renderMarket(); if (view === 'my') drawMy(); updateReqDot();
    });
    act('#odCancel', 'cancel_order', { oid: o.id }, '주문을 취소했어요');
    if (bb) s.querySelector('#odSend')?.addEventListener('click', async ev => {
      const no = s.querySelector('#odShip').value.trim(); if (!no) return s.querySelector('#odShip').focus(), toast('송장 번호를 적어 주세요');
      const btn = ev.currentTarget; btn.disabled = true;
      const { error } = await sb.rpc('send_order', { oid: o.id, p_ship: no });
      if (error){ btn.disabled = false; return toast('실패했어요: ' + error.message); }
      closeSheet(); toast('보냈다고 알렸어요. 구매자가 받으면 포인트가 들어와요'); try { await loadOrders(); } catch {}
      if (view === 'pay') drawPay(); if (view === 'market') renderMarket(); if (view === 'my') renderMy(); updateReqDot();
    });
    else act('#odSend', 'send_order', { oid: o.id }, '보냈다고 알렸어요. 구매자가 확정하면 정산돼요');
    s.querySelector('#odOk')?.addEventListener('click', async ev => {
      const btn = ev.currentTarget; btn.disabled = true;
      const { error } = await sb.rpc('confirm_order', { oid: o.id, tags: [...tags] });
      if (error){ btn.disabled = false; return toast('실패했어요: ' + error.message); }
      closeSheet(); toast(bb ? '받았다고 확인했어요. 고마워요!' : '구매 확정했어요! 판매자에게 정산돼요'); try { await loadOrders(); } catch {}
      if (view === 'pay') drawPay(); if (view === 'market') renderMarket(); if (view === 'my') drawMy(); updateReqDot();
    });
  });
}

/* 15 중고 안전결제 */
async function renderCheckout(){
  if (!sbUser){ $('coFoot').innerHTML = ''; $('tossBox').hidden = true; return needLogin($('coMain'), '안전결제'); }
  if (!coState || coState.l.id !== coId){
    $('coMain').innerHTML = '<div class="mk-empty">불러오는 중…</div>'; $('coFoot').innerHTML = ''; $('tossBox').hidden = true;
    const { data: l, error } = await sb.from('listings').select('*').eq('id', coId).maybeSingle();
    if (error || !l){ $('coMain').innerHTML = '<div class="mk-empty">판매글을 찾지 못했어요</div>'; return; }
    await loadProfiles([l.seller]);
    coState = { l, way: l.meet && !l.buyback ? 'meet' : 'ship', method: 'card', addr: '', paid: false, pts: 0, usePts: false, usageLimit: PT_MAX };
    if (isShop(l)){ const [{ data: p }, { data: limit }] = await Promise.all([sb.rpc('my_points'), sb.rpc('my_points_usage_limit')]); coState.pts = Math.max(0, +p || 0); coState.usageLimit = Math.max(0.5, Math.min(0.9, Number(limit ?? PT_MAX))); }
  }
  drawCheckout();
}
function drawCheckout(){
  const { l, way, method, paid } = coState, ship = way === 'ship' ? SHIP_FEE : 0, d = distTo(l);
  const ptUse = paid ? (coState.used || 0) : coState.usePts && isShop(l) ? Math.min(coState.pts || 0, Math.floor((l.price + ship) * (coState.usageLimit ?? PT_MAX))) : 0;
  const total = l.price + ship - ptUse;
  if (paid){
    $('tossBox').hidden = true;
    $('coMain').innerHTML = `<div class="co-done"><span class="ck"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#1D3F8F" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span>
      <b style="font-size:20px">결제가 완료됐어요</b><span style="font-size:14px;line-height:1.6;color:var(--mute)">${wonN(total)}을 결제대행사(PG)가 안전하게 보관하고 있어요.<br>책을 받고 '구매 확정'을 누르면 판매자에게 전달돼요.</span>
      ${coState.receipt ? `<a href="${esc(coState.receipt)}" target="_blank" rel="noopener" style="margin-top:8px;font-size:14px;color:var(--acc);text-decoration:underline">영수증 보기</a>` : ''}
      ${coState.test !== false ? '<small style="color:#7A4A0C;margin-top:8px">테스트 결제라 실제 돈은 나가지 않았어요</small>' : ''}</div>`;
    $('coFoot').className = 'co-foot two';
    $('coFoot').innerHTML = '<a class="gh" href="#pay">결제 내역</a><a class="dk" href="#market">마켓으로</a>';
    return;
  }
  $('coFoot').className = 'co-foot';
  $('coMain').innerHTML = `${TOSS_CK.startsWith('test_') ? TOSS_TEST : ''}
    <div class="co-item"><span class="sp" style="background:${palOf({ ...l.book, isbn: l.isbn })[0]};border-radius:2px 6px 6px 2px;box-shadow:inset 4px 0 0 rgba(0,0,0,.12)"></span>
      <div style="display:flex;flex-direction:column;gap:0;min-width:0"><span class="tg ${l.cond}" style="align-self:flex-start">상태 ${COND[l.cond][0]}</span><b style="font-size:16px">${esc(l.book.title)}</b>
        <small style="color:var(--mute)">${isShop(l) ? shopWho(l) : `${esc(nickOf(l.seller))} ${pagesB(l.seller)}${d != null ? ' · ' + fmtKm(d) : ''}`}</small></div></div>
    <div style="display:flex;flex-direction:column;gap:8px"><b style="font-size:14px">받는 방법</b>
      ${l.buyback ? '' : `<div class="seg" role="radiogroup" aria-label="받는 방법" style="grid-template-columns:repeat(2,minmax(0,1fr))">${[['meet', '직거래', l.meet], ['ship', '택배', l.ship]].map(([k, lb, ok]) => `<button role="radio" aria-checked="${way === k}" data-way="${k}" ${ok ? '' : 'aria-disabled="true" style="opacity:.4"'}>${lb}</button>`).join('')}</div>`}
      ${way === 'ship' ? `<textarea class="inp" id="coAddr" maxlength="200" placeholder="받는 분 · 연락처 · 주소" aria-label="배송지" style="font-family:inherit;font-size:14px;min-height:64px">${esc(coState.addr)}</textarea><small style="color:var(--mute)">${l.buyback ? '책을 가진 회원이 바로 보내요. 배송지는 이 주문의 책을 보내는 회원에게만 보여요' : '배송지는 판매자에게만 보여요'}</small>` : ''}</div>
    ${isShop(l) && coState.pts > 0 ? `<button type="button" class="sw" role="switch" aria-checked="${!!coState.usePts}" id="coPts" style="width:100%;justify-content:space-between">포인트 쓰기 <small style="color:var(--mute);font-weight:400">보유 ${ptN(coState.pts)} · 결제 금액의 ${Math.round((coState.usageLimit ?? PT_MAX)*100)}%까지</small><i aria-hidden="true"></i></button>` : ''}
    <div class="co-sum"><div><span>상품 금액</span><span>${wonN(l.price)}</span></div><div><span>배송비</span><span>${wonN(ship)}</span></div>${ptUse ? `<div><span>포인트</span><span style="color:var(--acc)">−${wonN(ptUse)}</span></div>` : ''}<div><span>결제 수수료</span><span>0원</span></div><hr>
      <div><b>총 결제 금액</b><b style="font-size:20px;color:var(--acc)">${wonN(total)}</b></div></div>
    <div style="display:flex;flex-direction:column;gap:8px;padding:0 8px"><b style="font-size:13px;color:#334155">안전결제는 이렇게 진행돼요</b>
      <div class="co-steps"><span><b>1 결제</b><br>결제대행사가 보관해요</span><span><b>2 책 받기</b><br>상태를 확인해요</span><span><b>3 구매 확정</b><br>판매자에게 전달돼요</span></div></div>
    ${isShop(l) ? `<p class="refund">${REFUND}</p><p class="shopinfo" style="margin:0">${shopLine()}</p>` : ''}`;
  $('coFoot').innerHTML = `<button type="button" id="coPay" disabled>결제 수단을 불러오는 중…</button>`;
  tossMount(total).then(ok => { const b = $('coPay'); if (!b || coState?.paid) return; b.disabled = !ok; b.textContent = ok ? `${wonN(total)} 결제하기` : '결제창을 불러오지 못했어요'; });
}
/* 토스페이먼츠 결제위젯 v2: 결제 수단 · 약관을 그려 주고, 금액이 바뀌면 setAmount만 해요 */
let tossW = null, tossFor = '';
const TOSS_TEST = '<div class="testban"><span aria-hidden="true">🧪</span><span><b>테스트 결제</b> · 결제창은 진짜와 같지만 실제로 돈이 빠져나가지 않아요.</span></div>';
function tossSdk(){ return window.TossPayments ? Promise.resolve() : new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = 'https://js.tosspayments.com/v2/standard'; sc.onload = ok; sc.onerror = no; document.head.appendChild(sc); }); }
async function tossMount(total){
  $('tossBox').hidden = false;
  try {
    await tossSdk();
    if (!tossW || tossFor !== sbUser.id){
      $('tossPM').innerHTML = ''; $('tossAG').innerHTML = '';
      tossW = window.TossPayments(TOSS_CK).widgets({ customerKey: sbUser.id }); tossFor = sbUser.id;
      await tossW.setAmount({ currency: 'KRW', value: total });
      await Promise.all([tossW.renderPaymentMethods({ selector: '#tossPM', variantKey: 'DEFAULT' }), tossW.renderAgreement({ selector: '#tossAG', variantKey: 'AGREEMENT' })]);
    } else await tossW.setAmount({ currency: 'KRW', value: total });
    return true;
  } catch (e){ $('tossPM').innerHTML = `<p class="mk-empty" style="margin:0">결제창을 불러오지 못했어요<br><small>${esc(e?.message || '')}</small></p>`; return false; }
}
$('coBody').addEventListener('click', e => {
  if (!coState || coState.paid) return;
  const w = e.target.closest('[data-way]');
  if (w){ if (w.getAttribute('aria-disabled')) return toast(`판매자가 ${w.textContent}를 받지 않아요`); coState.way = w.dataset.way; return drawCheckout(); }
  const m = e.target.closest('[data-pm]'); if (m){ coState.method = m.dataset.pm; drawCheckout(); }
  if (e.target.closest('#coPts')){ coState.usePts = !coState.usePts; drawCheckout(); }
});
$('coBody').addEventListener('input', e => { if (e.target.id === 'coAddr') coState.addr = e.target.value; });
$('coFoot').addEventListener('click', async e => {
  const b = e.target.closest('#coPay'); if (!b || !coState) return;
  if (coState.way === 'ship' && !coState.addr.trim()) return $('coAddr')?.focus(), toast('배송지를 적어주세요');
  if (!tossW) return toast('결제창을 아직 불러오는 중이에요');
  b.disabled = true; b.textContent = '결제창을 여는 중…';
  const want = coState.usePts ? Math.min(coState.pts || 0, Math.floor((coState.l.price + (coState.way === 'ship' ? SHIP_FEE : 0)) * (coState.usageLimit ?? PT_MAX))) : 0;
  const { data: od, error } = await sb.rpc('start_order', { lid: coState.l.id, way: coState.way, addr: coState.way === 'ship' ? coState.addr.trim() : null, ...(want ? { p_points: want } : {}) });
  if (error){ b.disabled = false; b.textContent = '다시 결제하기'; console.warn(error); return toast('주문을 만들지 못했어요 · 잠시 뒤 다시 해 주세요'); }
  const back = location.origin + location.pathname;
  try {
    await tossW.setAmount({ currency: 'KRW', value: od.amount });   // 금액은 서버가 정한 값으로
    await tossW.requestPayment({ orderId: od.order_id, orderName: od.order_name, successUrl: back + '?toss=ok', failUrl: back + '?toss=fail', customerName: profile?.nick || undefined });
  } catch (e){   // 결제창을 닫았거나 실패하면 주문을 풀어요
    await Promise.resolve(sb.rpc('abandon_order', { p_order: od.order_id })).catch(() => {});
    b.disabled = false; b.textContent = '다시 결제하기';
    toast(e?.code === 'USER_CANCEL' ? '결제를 취소했어요' : '결제하지 못했어요: ' + (e?.message || ''));
  }
});

/* ---------- 홈: 분야별 인기 도서 (도서관 정보나루 인기 대출, 05_popular.sql) ----------
   '꽂다 공식' 계정이 정보나루 인증키를 넣은 기기에서 하루 한 번 갱신해 Supabase에 저장하고, 다른 사람은 읽기만 해요. */
const POP_CATS = [['', '전체'], ['8', '문학'], ['3', '사회과학'], ['1', '철학'], ['9', '역사'], ['4', '자연과학'], ['5', '기술과학'], ['6', '예술']];
let pop = store.get('popCache2', { at: 0, lists: {} }), popCat = '', popLoading = null;
const cleanAuthors = a => String(a || '').split(/[;,]/).map(x => x.replace(/^\s*(지은이|저자|글|그림|옮긴이|역자|엮은이|편저|지음|저|역)\s*[:：]?\s*/, '').replace(/\s*(지음|옮김|엮음|그림|글|저|역)\s*$/, '').trim()).filter(Boolean).slice(0, 3);
function popDoc(d){ d = d.doc || d; return { isbn: String(d.isbn13 || '').trim(), title: (String(d.bookname || '').split(/\s+:\s*|\s*:\s+/)[0].trim() + (/^\d{1,3}$/.test(String(d.vol || '').trim()) && !new RegExp('\\b' + String(d.vol).trim() + '$').test(String(d.bookname || '').trim()) ? ' ' + String(d.vol).trim() : '')), authors: cleanAuthors(d.authors), publisher: d.publisher || '', date: d.publication_year ? String(d.publication_year) : '', cover: d.bookImageURL || '', loans: +d.loan_count || 0 }; }
async function fetchPopularNl(){
  const end = addDays(today0(), -1), start = addDays(end, -29), lists = {};
  for (const [k] of POP_CATS){
    const r = await nlGet('loanItemSrch', { startDt: isoDate(start), endDt: isoDate(end), pageNo: 1, pageSize: 20, ...(k ? { kdc: k } : {}) });
    lists[k] = (r.docs || []).map(popDoc).filter(b => /^97[89]\d{10}$/.test(b.isbn) && b.title);
  }
  return lists;
}
async function loadPopular(){
  if (!sb || popLoading || Date.now() - (pop.checked || 0) < 10 * 60e3) return;
  popLoading = (async () => {
    pop.checked = Date.now();
    {
      const { data, error } = await sb.from('popular_books').select('kdc,rank,data,updated_at').order('rank').limit(400);
      if (!error && data?.length){
        const lists = {}; let at = 0;
        for (const r of data){ (lists[r.kdc] ||= []).push(r.data?.bookname != null ? popDoc(r.data) : r.data); at = Math.max(at, +new Date(r.updated_at)); }   // 서버가 받은 원본(정보나루 doc)도 읽어요
        pop = { ...pop, at, lists };
      }
      // 공식 계정 + 이 기기에 정보나루 키가 있으면 하루 한 번 서버 목록을 새로 채워요
      if (sbUser && getNl() && Date.now() - pop.at > 20 * 3600e3){
        await loadProfiles([sbUser.id]);
        if (isOff(sbUser.id)){
          const lists = await fetchPopularNl(), now = new Date().toISOString();
          for (const [k, arr] of Object.entries(lists)){
            if (!arr.length) continue;
            const del = await sb.from('popular_books').delete().eq('kdc', k); if (del.error) throw del.error;
            const ins = await sb.from('popular_books').insert(arr.map((b, i) => ({ kdc: k, rank: i + 1, isbn: b.isbn, data: b, updated_at: now }))); if (ins.error) throw ins.error;
          }
          pop = { ...pop, at: Date.now(), lists };
        }
      }
    }
    // 서버 목록이 없고 이 기기에 키가 있으면 직접 불러와서 이 기기에서만 보여줘요
    if (!Object.keys(pop.lists).length && getNl()) pop = { ...pop, at: Date.now(), lists: await fetchPopularNl() };
    store.set('popCache2', pop);
  })().catch(e => console.warn('인기 도서', e.message)).finally(() => { popLoading = null; if (view === 'home') drawPopular(); });
}
/* 홈 추천 · 인기 책: 서버가 매일 미리 준비한 예스24 작은 표지(54_warm_book_art)를 받아 와서, 새로 생기면 한 번 다시 그려요 */
const homeArtAsked = new Set();
function homeArt(books, redraw){
  const need = books.map(b => b.isbn).filter(i => /^97[89]\d{10}$/.test(i || '') && !ART[i] && !homeArtAsked.has(i)); if (!need.length) return;
  need.forEach(i => homeArtAsked.add(i));
  loadArt(need).then(() => { if (need.some(i => ART[i]?.f) && view === 'home') redraw(); }).catch(() => {});
}
function drawPopular(){
  const lists = pop.lists || {}, cats = POP_CATS.filter(([k]) => lists[k]?.length);
  homeArt(Object.values(lists).flat(), drawPopular);
  $('popSec').classList.toggle('hide', !cats.length); if (!cats.length) return;
  if (!lists[popCat]?.length) popCat = cats[0][0];
  $('popAt').textContent = pop.at ? `${mdShort(pop.at)} 기준` : '';
  $('popChips').innerHTML = cats.map(([k, l]) => `<button role="tab" aria-pressed="${popCat === k}" aria-selected="${popCat === k}" data-pc="${k}">${l}</button>`).join('');
  $('popRow').innerHTML = lists[popCat].slice(0, 20).map((b, i) => `<button class="pop-bk" data-pop="${i}">${cover(b, findBook(b.isbn) ? '내 서재' : '')}<span class="t"><b class="rk">${i + 1}</b>${esc(b.title)}</span><span class="a">${esc(b.authors.join(', '))}</span></button>`).join('');
}
$('popChips').addEventListener('click', e => { const b = e.target.closest('[data-pc]'); if (!b) return; popCat = b.dataset.pc; drawPopular(); $('popRow').scrollLeft = 0; });
$('popRow').addEventListener('click', async e => {
  const t = e.target.closest('[data-pop]'); if (!t) return;
  const b = pop.lists[popCat]?.[+t.dataset.pop]; if (!b) return;
  const own = findBook(b.isbn), cv = t.querySelector('.cover') || t; holdRow(t.closest('.pop-row'), 15000);
  if (own) return pullBook(cv, own);
  const book = { isbn: b.isbn, title: b.title, authors: b.authors, publisher: b.publisher, date: b.date, cover: b.cover, srcs: ['도서관 정보나루'], status: 'want', progress: 0, own: false, shelf: store.get('lastShelf', '') };
  pullBook(cv, book, previewSheet);
  try { const { book: full } = await lookup(b.isbn); if (full) for (const [k, v] of Object.entries(full)) if (v != null && v !== '' && !(Array.isArray(v) && !v.length) && !['status', 'progress', 'shelf', 'own'].includes(k)) book[k] ??= v; } catch {}
});

/* ---------- 사서 추천 (국립중앙도서관 · 07_saseo.sql이 서버에서 매일 받아와요) ---------- */
const SASEO_CATS = [[11, '문학'], [6, '인문'], [5, '사회'], [4, '자연과학']];
let saseo = store.get('saseoCache2', { lists: {}, at: 0, checked: 0 }), saseoLoading = null;
const saseoAuthor = a => String(a || '').split(/[;\/]/)[0].replace(/^\s*(지은이|글|저자|지음)\s*[:：]\s*/, '').replace(/\s*(지음|지은이|저|글|소설|장편소설|시집|엮음|편저|외)\s*$/g, '').replace(/\s*(지음|저|글|소설)\s*$/, '').trim();
async function loadSaseo(){
  const has = Object.values(saseo.lists || {}).some(l => l.length);
  if (!sb || saseoLoading || Date.now() - (saseo.checked || 0) < (has ? 30 * 60e3 : 30e3)) return;
  saseoLoading = (async () => {
    saseo.checked = Date.now();
    const { data, error } = await sb.from('saseo_books').select('*').order('rank').limit(200);
    if (error || !data) return;
    const lists = {}; let at = 0;
    for (const r of data){ (lists[r.dr_code] ||= []).push({ isbn: r.isbn || '', title: r.title.split(' : ')[0].trim(), authors: r.author ? [saseoAuthor(r.author)].filter(Boolean) : [], publisher: r.publisher || '', date: r.publish_year ? String(r.publish_year) : '', cover: r.cover || '', desc: r.contents || '', pages: +r.pages || 0, ym: r.recom_year ? `${r.recom_year}년 ${r.recom_month || ''}월`.replace(' 월', '') : '' });
      at = Math.max(at, Date.parse(r.updated_at) || 0); }
    saseo = { lists, at, checked: saseo.checked }; store.set('saseoCache2', saseo);
    if (view === 'home') drawSaseo();
  })().finally(() => { saseoLoading = null; });
}
function drawSaseo(){
  const lists = saseo.lists || {}, cats = SASEO_CATS.filter(([k]) => lists[k]?.length);
  homeArt(Object.values(lists).flat(), drawSaseo);
  $('saseoSec').classList.toggle('hide', !cats.length); if (!cats.length) return;
  const ym = cats.map(([k]) => lists[k][0]?.ym).find(Boolean); $('saseoAt').textContent = ym ? `${ym} 추천` : '';
  $('saseoRows').innerHTML = cats.map(([k, l]) => `<div class="sas-cat"><h3>${l}<small>${lists[k].length}권</small></h3>
    <div class="pop-row">${lists[k].map((b, i) => `<button class="pop-bk" data-sas="${k}:${i}">${cover(b, b.isbn && findBook(b.isbn) ? '내 서재' : '')}<span class="t">${esc(b.title)}</span><span class="a">${esc([b.authors.join(', '), b.pages ? b.pages + '쪽' : ''].filter(Boolean).join(' · '))}</span></button>`).join('')}</div></div>`).join('');
}
/* 홈의 추천·인기 책 줄: 몇 초마다 한 권씩 저절로 넘어가요. 손으로 만지거나 마우스를 올리면 잠깐 멈춰요 */
const autoRow = { tick: 0, hold: new WeakMap() };
const holdRow = (row, ms = 8000) => autoRow.hold.set(row, Date.now() + ms);
for (const ev of ['pointerdown', 'touchstart', 'wheel', 'focusin']) $('v-home').addEventListener(ev, e => { const r = e.target.closest?.('.pop-row'); if (r) holdRow(r); }, { passive: true });
$('v-home').addEventListener('pointerover', e => { const r = e.target.closest?.('.pop-row'); if (r && e.pointerType === 'mouse') holdRow(r, 4000); });
setInterval(() => {
  if (view !== 'home' || document.hidden || $('veil').classList.contains('on') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  autoRow.tick++;
  [...document.querySelectorAll('#v-home .pop-row')].filter(r => r.offsetParent && r.scrollWidth > r.clientWidth + 8).forEach((r, i) => {
    if ((autoRow.tick + i) % 3 || (autoRow.hold.get(r) || 0) > Date.now()) return;   // 줄마다 1.2초씩 엇갈려서 3.6초마다
    const cards = [...r.querySelectorAll('.pop-bk')]; if (cards.length < 2) return;
    // 다음 책의 실제 위치로 넘겨요 (첫 책 기준이라 왼쪽 여백이 그대로 남고, 스냅이 제자리로 되돌리지 않아요)
    const x0 = cards[0].offsetLeft, next = cards.find(c => c.offsetLeft - x0 > r.scrollLeft + 4);
    const end = !next || r.scrollLeft + r.clientWidth >= r.scrollWidth - 8;
    r.scrollTo({ left: end ? 0 : next.offsetLeft - x0, behavior: 'smooth' });
  });
}, 1200);
$('saseoRows').addEventListener('click', async e => {
  const t = e.target.closest('[data-sas]'); if (!t) return;
  const [ck, ci] = t.dataset.sas.split(':'), b = saseo.lists[ck]?.[+ci]; if (!b) return;
  const own = b.isbn && findBook(b.isbn), cv = t.querySelector('.cover') || t; holdRow(t.closest('.pop-row'), 15000);
  if (own) return pullBook(cv, own);
  if (!b.isbn) return sheet(`<h3>${esc(b.title)}</h3><p style="margin:0 0 8px;color:var(--mute);font-size:14px">${esc([b.authors.join(', '), b.publisher].filter(Boolean).join(' · '))}</p><p style="margin:0;font-size:14px;line-height:1.7">${esc(unent(b.desc) || '사서 추천 도서예요.')}</p><div class="acts"><button class="sbtn ghostb" data-x>닫기</button></div>`);
  const book = { isbn: b.isbn, title: b.title, authors: b.authors, publisher: b.publisher, date: b.date, cover: b.cover, desc: b.desc, pages: b.pages || undefined, srcs: [SASEO_SRC], status: 'want', progress: 0, own: false, shelf: store.get('lastShelf', '') };
  pullBook(cv, book, previewSheet);
  try { const { book: full } = await lookup(b.isbn); if (full) for (const [k, v] of Object.entries(full)) if (v != null && v !== '' && !(Array.isArray(v) && !v.length) && !['status', 'progress', 'shelf', 'own', 'desc', 'title', 'authors'].includes(k)) book[k] ??= v; if (!book.desc && full?.desc) book.desc = full.desc; } catch {}
});

/* ---------- 모임 · 수업 (13_groups.sql) ----------
   수업: 교사가 숙제(읽을 쪽수·기한·질문 수·독서록)를 내고, 독서록을 첨삭해 돌려줘요.
   모임: 같은 구조로 모임장이 함께 읽을 분량을 정해요. 질문 보드에서 질문하고 답해요. */
const KINDS = { class: { name: '수업', lead: '교사', mem: '학생', desc: '숙제를 내고 독서록을 첨삭해요' }, club: { name: '독서 모임', lead: '모임장', mem: '멤버', desc: '같은 분량을 읽고 이야기 나눠요' } };
let grp = { list: [], at: 0, loading: null, off: false, sel: store.get('grpSel', ''), d: {} };
const gCur = () => grp.list.find(g => g.id === grp.sel) || null;
const gData = () => grp.d[grp.sel] || null;
const isLead = g => g?.role === 'teacher';
const gNeedLogin = box => { box.innerHTML = `<div class="need"><b>모임 · 수업은 가입하면 쓸 수 있어요</b><small>숙제, 질문, 독서록 첨삭을 친구 · 선생님과 함께해요</small><button class="sbtn" onclick="location.hash='login'">가입하고 시작하기</button></div>`; };
async function loadGroups(force){
  if (!sbUser) return;
  if (grp.loading) return grp.loading;
  if (!force && Date.now() - grp.at < 30e3) return;
  grp.loading = (async () => {
    const { data, error } = await sb.rpc('my_groups');
    if (error){ grp.off = /my_groups|PGRST20|42883/.test(error.message + error.code); return; }
    grp.off = false; grp.list = data || []; grp.at = Date.now();
    if (!grp.list.some(g => g.id === grp.sel)) grp.sel = grp.list[0]?.id || '';
    store.set('grpSel', grp.sel);
  })().finally(() => { grp.loading = null; });
  return grp.loading;
}
async function loadGroup(gid, force){
  const g = grp.list.find(x => x.id === gid); if (!g) return;
  const cur = grp.d[gid];
  if (cur?.loading || (!force && cur && Date.now() - cur.at < 20e3)) return;
  (grp.d[gid] ||= {}).loading = true;
  try { await loadGroupNow(g, gid); } catch (e){ console.warn('모임 불러오기', e); grp.d[gid] = { ...(cur || {}), loading: false, at: cur?.at || 0, err: true }; if (grp.sel === gid && view === 'groups') loadFail($('grpBody'), e); }
}
async function loadGroupNow(g, gid){
  const lead = isLead(g);
  const [as, mem, nud] = await Promise.all([
    sb.from('assignments').select('*').eq('group_id', gid).order('created_at', { ascending: false }).limit(20),
    sb.from('group_members').select('user_id,role,joined_at').eq('group_id', gid),
    sb.from('group_nudges').select('*').eq('group_id', gid).gte('created_at', new Date(Date.now() - 3 * 864e5).toISOString()).order('created_at', { ascending: false })]);
  const assigns = as.data || [], members = mem.data || [];
  await loadProfiles([...members.map(m => m.user_id), g.owner]).catch(() => {});
  let prog = [], qs = [], logs = [], votes = [], reps = [];
  if (assigns.length){
    const ids = assigns.map(x => x.id);
    const r = await Promise.all([
      sb.from('assign_progress').select('assignment_id,user_id,page').in('assignment_id', ids),
      sb.from('group_questions').select('*').in('assignment_id', ids).order('created_at'),
      sb.from('reading_logs').select('*').eq('group_id', gid).order('submitted_at', { ascending: false })]);
    prog = r[0].data || []; qs = r[1].data || []; logs = r[2].data || [];
    if (qs.length){
      const ids = qs.map(q => q.id);
      const [v, rp] = await Promise.all([sb.from('question_votes').select('question_id,user_id').in('question_id', ids), sb.from('question_replies').select('*').in('question_id', ids).order('created_at')]);
      votes = v.data || []; reps = rp.data || [];
      await loadProfiles([...qs.map(q => q.user_id), ...reps.map(x => x.user_id)]).catch(() => {});
    }
  } else {
    const r = await sb.from('reading_logs').select('*').eq('group_id', gid).order('submitted_at', { ascending: false });
    logs = r.data || [];
  }
  const gr = g.kind === 'class' ? await Promise.resolve(sb.rpc('grad_status', { p_group: gid })).catch(() => ({})) : {};
  grp.d[gid] = { at: Date.now(), assigns, members, allProg: prog, allQs: qs, votes, reps, logs, nudges: nud.data || [], lead, grad: gr?.error ? null : gr?.data || null };
  gPick(grp.d[gid], (grp.asel ||= store.get('grpAsel', {}))[gid]);
  if (grp.sel === gid && ['groups', 'gq', 'gcorr', 'glog', 'gassign'].includes(view)) route();
}
const gPageOf = (d, uid) => d?.prog.find(p => p.user_id === uid)?.page ?? 0;
/* 한 모임에서 여러 책·여러 숙제를 함께 진행할 수 있어요: 고른 숙제(d.a)의 진도·질문만 보여요 */
function gActive(d){   // 진행 중: 마감 전이거나 마감 7일 안 (최근 낸 순)
  const lim = Date.now() - 7 * 864e5; return d.assigns.filter(x => new Date(x.due).getTime() >= lim);
}
function gPick(d, aid){
  const act = gActive(d);
  d.a = d.assigns.find(x => x.id === aid) || act[0] || d.assigns[0] || null;
  d.prog = d.a ? d.allProg.filter(p => p.assignment_id === d.a.id) : [];
  d.qs = d.a ? d.allQs.filter(q => q.assignment_id === d.a.id) : [];
}
function gAssignTabs(g, d){
  const act = gActive(d), list = act.some(x => x.id === d.a?.id) ? act : [d.a, ...act].filter(Boolean);
  const past = d.assigns.length - act.length;
  if (list.length < 2 && !past) return '';
  return `<div class="gatabs" role="tablist">${list.map(x => { const du = gDue(x); return `<button type="button" role="tab" data-gas="${esc(x.id)}" aria-selected="${x.id === d.a?.id}"><b>『${esc(gBookTitle(x))}』</b><small>${x.week}주차 · ${du.dl}</small></button>`; }).join('')}
    ${past ? `<button type="button" class="past" data-gpast>지난 ${g.kind === 'class' ? '숙제' : '분량'} ${past}</button>` : ''}</div>`;
}
function gBooksSheet(g, d){
  const m = new Map();
  for (const x of [...d.assigns].reverse()){ const k = x.book?.isbn || x.book?.title; if (!k) continue; const e = m.get(k) || { book: x.book, list: [] }; e.list.push(x); m.set(k, e); }
  sheet(`<h3>${esc(g.name)}에서 읽는 책</h3><div class="cands">${[...m.values()].map(e => `<div class="cand" style="cursor:default">${cover(e.book)}<span><b>${esc(gBookTitle({ book: e.book }))}</b><small>${e.list.map(x => `${x.week}주차 ${x.from_page}~${x.to_page}쪽`).join(' · ')}</small></span></div>`).join('') || '<p class="gsub">아직 정한 책이 없어요.</p>'}</div><div class="acts"><button class="sbtn ghostb" data-x>닫기</button></div>`);
}
function gPastSheet(g, d){
  const act = new Set(gActive(d).map(x => x.id)), list = d.assigns.filter(x => !act.has(x.id));
  sheet(`<h3>지난 ${g.kind === 'class' ? '숙제' : '분량'}</h3><div class="fbooks">${list.map(x => `<div data-gas="${esc(x.id)}" style="cursor:pointer"><span>『${esc(gBookTitle(x))}』 ${x.from_page}~${x.to_page}쪽<br><small>${x.week}주차 · ${gDue(x).text.replace('까지', ' 마감')}</small></span><small>보기 →</small></div>`).join('')}</div><div class="acts"><button class="sbtn ghostb" data-x>닫기</button></div>`,
    s => s.querySelector('.fbooks').addEventListener('click', e => { const t = e.target.closest('[data-gas]'); if (!t) return; closeSheet(); gSelAssign(t.dataset.gas); }));
}
function gSelAssign(aid){ const d = gData(); if (!d) return; (grp.asel ||= store.get('grpAsel', {}))[grp.sel] = aid; store.set('grpAsel', grp.asel); gPick(d, aid); drawGroups(); }
const gBooksN = d => new Set(d.assigns.map(x => x.book?.isbn || x.book?.title).filter(Boolean)).size;
const gDue = a => { const d = new Date(a.due), n = dLeft(isoDate(d)); return { text: `${d.getMonth() + 1}월 ${d.getDate()}일 (${'일월화수목금토'[d.getDay()]}) ${d.getHours() >= 23 ? '밤 11시 59분' : d.getHours() >= 12 ? `${d.getHours() === 12 ? '낮 12' : (d.getHours() >= 18 ? '밤 ' : '오후 ') + (d.getHours() - 12)}시` : `오전 ${d.getHours()}시`}까지`, dl: n < 0 ? '마감' : n === 0 ? '오늘 마감' : `D-${n}`, over: n < 0 }; };
const gBookTitle = a => a?.book?.title ? String(a.book.title).split(/\s*[:(]/)[0].trim() : '책';
function gMyLog(d){ return d?.a ? d.logs.find(l => l.assignment_id === d.a.id && l.user_id === sbUser.id) : null; }

function renderGroups(){
  const box = $('grpBody');
  if (!sbUser) return gNeedLogin(box);
  if (!grp.at){ box.innerHTML = '<div class="mk-empty">불러오는 중…</div>'; loadGroups().then(() => view === 'groups' && renderGroups()); return; }
  if (grp.off) { box.innerHTML = '<div class="mk-empty">모임 · 수업은 곧 열려요<br><small>열리면 홈에서 알려 드릴게요</small></div>'; return; }
  loadGroups().then(() => view === 'groups' && grp.at && drawGroups());
  drawGroups();
}
function drawGroups(){
  const box = $('grpBody'), g = gCur();
  const chips = `<div class="gchips">${grp.list.map(x => `<button type="button" data-gsel="${esc(x.id)}" aria-pressed="${x.id === grp.sel}">${esc(x.name)}${isLead(x) ? `<span class="rb">${KINDS[x.kind].lead}</span>` : ''}</button>`).join('')}
    <a class="gadd" href="#gcreate">+ 개설하기</a><button type="button" class="gadd" data-gjoin>코드로 참여</button></div>`;
  if (!g){
    // 처음이면 위쪽 칩은 숨기고, 가장 많이 하는 '초대 코드로 들어가기'를 큰 버튼으로
    box.innerHTML = (grp.list.length ? chips : '') + `<div class="gempty"><b>함께 읽을 사람들과 모여 보세요</b><p>수업은 선생님이 숙제를 내고 독서록을 첨삭해 줘요.<br>독서 모임은 같은 분량을 읽고 질문으로 이야기 나눠요.</p>
      <div class="gempty-acts"><button class="sbtn" data-gjoin>초대 코드로 들어가기</button><a class="sbtn ghostb" href="#gcreate">새 모임 · 수업 만들기</a></div></div>`;
    return;
  }
  const d = gData();
  if (!d || Date.now() - d.at > 20e3) loadGroup(g.id);
  if (!d?.at){ box.innerHTML = chips + '<div class="mk-empty">불러오는 중…</div>'; return; }
  const main = isLead(g) ? teacherHTML(g, d) : studentHTML(g, d), gh = gradHTML(g, d);
  const at = gh ? main.search(/<div class="g(card2|ban)/) : -1;   // 리딩레이스 · 졸업 독서 카드는 켜기 전에도 수업 제목 바로 아래에 (맨 아래에 있으면 못 찾아요)
  box.innerHTML = chips + (at >= 0 ? main.slice(0, at) + gh + main.slice(at) : main + gh);
}
/* ---------- 졸업 독서 (학교): 인정 20권 · 지정도서 10권 이상 · 자유도서 50% 이하 · 서평 1,000자 · 리딩레이스 Km(1Km = 1권) ---------- */
const gradNorm = t => String(t || '').split(':')[0].split('(')[0].replace(/[^0-9a-zA-Z가-힣]/g, '').toLowerCase();
const gradBookOf = (G, title) => { const n = gradNorm(title); return (G?.books || []).find(b => { const k = gradNorm(b.title); return n === k || (k.length >= 2 && n.startsWith(k)); }) || null; };
const GG_ST = { wait: ['확인 대기', 'wait'], ok: ['인정', 'ok'], reject: ['반려', 'no'] };
function gradItemRow(i, teacher){
  const st = GG_ST[i.status];
  const kind = i.kind === 'km' ? `리딩레이스 ${i.km}Km · 지정도서 ${i.km}권` : i.designated ? `지정도서 · 리딩레이스 ${i.level}단계` : '자유도서';
  return `<div class="gg-it"><span class="tx"><b>${i.kind === 'km' ? `리딩레이스 ${i.km}Km` : `『${esc(i.title || '책')}』`}</b><small>${kind}${i.kind === 'review' ? ` · ${Number(i.chars || 0).toLocaleString('ko-KR')}자` : ''}</small>${i.status === 'reject' && i.note ? `<small class="gg-note">반려 사유: ${esc(i.note)}</small>` : ''}</span><span class="gg-st ${st[1]}">${st[0]}</span>${!teacher && i.status === 'wait' ? `<button type="button" class="gg-x" data-ggw="${esc(i.id)}">거두기</button>` : ''}</div>`;
}
function gradHTML(g, d){
  const G = d?.grad; if (g.kind !== 'class' || !G) return '';
  if (!G.on) return G.teacher ? `<div class="gcard2 ggrad"><div class="ghw"><b>리딩레이스 · 졸업 독서</b></div>
    <p class="gsub" style="margin:0 0 12px">학생이 서평(1,000자 이상)이나 리딩레이스 Km를 내고, 선생님이 인정하면 졸업 독서 권수가 쌓여요. 기본 기준: 인정 20권 · 지정도서 10권 이상 · 자유도서 50% 이하</p>
    <button class="sbtn gfull" data-gg="on">리딩레이스 · 졸업 독서 켜기</button></div>` : '';
  if (G.teacher){
    const S = [...(G.students || [])].sort((a, b) => (b.wait - a.wait) || (a.recognized - b.recognized));
    const waitAll = (G.items || []).filter(i => i.status === 'wait').length, passed = S.filter(x => x.passed).length;
    return `<div class="gcard2 ggrad"><div class="ghw"><b>리딩레이스 · 졸업 독서 현황</b><span class="gsub" style="margin:0">통과 ${passed}/${S.length}명 · 확인 대기 ${waitAll}개</span></div>
      <div class="gg-tacts"><button type="button" class="chip2 gray" data-gg="books">지정도서</button><button type="button" class="chip2 gray" data-gg="setup">기준 · 켜고 끄기</button><button type="button" class="chip2 gray" data-gg="csv">현황 내려받기(CSV)</button></div>
      ${S.map(x => { const pct = Math.min(100, Math.round(x.recognized / G.need * 100));
        return `<button type="button" class="trow gg-row" data-ggu="${esc(x.user_id)}">${avatarHTML(x.user_id, 36)}<div class="m"><b>${esc(x.nick || nickOf(x.user_id))}</b><small>지정 ${x.designated}/${G.designated_min} · 자유 ${x.free_counted}${x.free > x.free_counted ? `(${x.free})` : ''} · Km ${x.km}${x.wait ? ` · <em>확인 대기 ${x.wait}</em>` : ''}</small><span class="bar"><i style="width:${pct}%;background:${x.passed ? '#1F7A4D' : 'var(--acc)'}"></i></span></div><span class="gg-n${x.passed ? ' ok' : ''}">${x.recognized}/${G.need}</span></button>`; }).join('') || '<p class="gsub">아직 학생이 없어요.</p>'}</div>`;
  }
  const m = G.mine, pct = Math.min(100, Math.round(m.recognized / G.need * 100)), items = G.items || [];
  return `<div class="gcard2 ggrad"><div class="ghw"><b>리딩레이스 · 졸업 독서</b><span class="gg-st ${m.passed ? 'ok' : 'wait'}">${m.passed ? '졸업 기준을 채웠어요' : '진행 중'}</span></div>
    <div class="gg-big"><b>${m.recognized}</b><span>/ ${G.need}권 인정</span></div><span class="bar gg-bar"><i style="width:${pct}%"></i></span>
    <div class="gg-rules"><div class="${m.designated >= G.designated_min ? 'ok' : ''}"><b>지정도서</b><span>${m.designated} / ${G.designated_min}권 이상</span></div>
      <div class="${m.free > m.free_counted ? 'warn' : ''}"><b>자유도서</b><span>${m.free_counted}권 인정${m.free > m.free_counted ? ` (낸 ${m.free}권 중)` : ''} · 50% 이하</span></div>
      <div><b>리딩레이스</b><span>${m.km}Km = ${m.km}권</span></div></div>
    ${m.free > m.free_counted ? `<p class="gsub gg-tip">자유도서는 지정도서 수만큼만 인정돼요. 지정도서를 더 읽으면 남은 ${m.free - m.free_counted}권도 인정돼요.</p>` : ''}
    <div class="gg-acts"><button type="button" class="sbtn" data-gg="submit">서평 제출하기</button><button type="button" class="sbtn ghostb" data-gg="km">Km 입력</button></div>
    <button type="button" class="fl-link" data-gg="books" style="width:100%">지정도서 보기 · 리딩레이스 단계</button>
    ${items.length ? `<div class="gg-list">${items.map(i => gradItemRow(i, false)).join('')}</div>` : `<p class="gsub" style="margin:8px 0 0">아직 낸 서평이 없어요. 서평은 ${G.chars.toLocaleString('ko-KR')}자 이상이어야 해요.</p>`}</div>`;
}
async function gradReload(){ const g = gCur(), d = gData(); if (!g || !d) return; const r = await sb.rpc('grad_status', { p_group: g.id }); if (!r.error){ d.grad = r.data; drawGroups(); } }
function gradBooksSheet(g, G){   // 지정도서: 단계 · 제목 · 지은이로 찾아요 (리딩레이스 목록은 수천 권이라 서버에서 찾아요)
  const lv = G.books_levels || {}, levels = Object.keys(lv).map(Number).sort((a, b) => a - b), total = G.books_n ?? (G.books || []).length;
  let level = null, q = '', seq = 0;
  sheet(`<h3>지정도서 ${total.toLocaleString('ko-KR')}권</h3><p class="gsub" style="margin:0 0 8px">리딩레이스 단계별 지정도서예요. 이 책들로 쓴 서평과 리딩레이스 Km는 지정도서로 세요.</p>
    <form class="inrow" id="ggbF"><input class="inp" id="ggbQ" placeholder="제목 · 지은이 · 영역(문학, 역사…)" aria-label="지정도서 찾기" autocomplete="off"><button class="sbtn">찾기</button></form>
    <div class="chips gg-lv" id="ggbLv"><button type="button" data-lv="" aria-pressed="true">전체</button>${levels.map(l => `<button type="button" data-lv="${l}" aria-pressed="false">${l}단계 <span>${lv[l]}</span></button>`).join('')}</div>
    <div class="fbooks" id="ggbL"><p class="gsub">불러오는 중…</p></div>
    <div class="acts"><button class="sbtn ghostb" data-x>닫기</button></div>`, s => {
    const L = s.querySelector('#ggbL');
    const load = async () => {
      const my = ++seq; L.innerHTML = '<p class="gsub">불러오는 중…</p>';
      const { data, error } = await sb.rpc('grad_books_find', { p_group: g.id, p_q: q, p_level: level, p_limit: 80 });
      if (my !== seq) return;
      if (error){ L.innerHTML = `<p class="gsub">목록을 불러오지 못했어요 · ${esc(error.message)}</p>`; return; }
      L.innerHTML = (data || []).map(b => `<div><span>${esc(b.title)}<br><small>${esc([b.author, b.area, b.pages ? b.pages + '쪽' : ''].filter(Boolean).join(' · '))}</small></span><small class="gg-d">${b.level}단계</small></div>`).join('')
        || `<p class="gsub" style="margin:8px 0">${q ? `'${esc(q)}'에 맞는 지정도서가 없어요` : '지정도서가 없어요'}</p>`;
      if ((data || []).length >= 80) L.insertAdjacentHTML('beforeend', '<p class="gsub" style="margin:8px 0">많이 읽힌 순서로 80권까지 보여요. 제목으로 찾아 보세요.</p>');
    };
    s.querySelector('#ggbF').addEventListener('submit', e => { e.preventDefault(); q = s.querySelector('#ggbQ').value.trim(); load(); });
    s.querySelector('#ggbLv').addEventListener('click', e => { const b = e.target.closest('[data-lv]'); if (!b) return; level = b.dataset.lv ? +b.dataset.lv : null; s.querySelectorAll('#ggbLv [data-lv]').forEach(x => x.setAttribute('aria-pressed', x === b)); load(); });
    load();
  });
}
function gradSubmitSheet(g, G){
  const done = new Set((G.items || []).filter(i => i.kind === 'review' && i.status !== 'reject').map(i => gradNorm(i.title)));
  const mine = reviews.filter(r => r.status === 'pub' && r.book?.title).map(r => ({ r, ...revChars(r.body), b: gradBookOf(G, r.book.title), sent: done.has(gradNorm(r.book.title)) }));
  if (mine.length && !(G.books || []).length) sb.rpc('grad_books_match', { p_group: g.id, p_titles: mine.map(x => x.r.book.title), p_authors: mine.map(x => authorsOf(x.r.book)) }).then(({ data }) => {
    if (!Array.isArray(data)) return; mine.forEach((x, i) => { x.b = data[i] || null; });
    document.querySelectorAll('#ggPick [data-ggp]').forEach(el => { const x = mine[+el.dataset.ggp]; if (x?.b && !el.querySelector('.gg-d')) el.querySelector('span').insertAdjacentHTML('afterbegin', `<em class="gg-d">지정 ${x.b.level}단계</em> `); });
  }, () => {});
  sheet(`<h3>어떤 서평을 낼까요?</h3><p class="gsub" style="margin:0 0 8px">발행한 독후감 가운데 ${G.chars.toLocaleString('ko-KR')}자(공백 포함) 이상인 글만 낼 수 있어요. 같은 책은 한 번만 내요.</p>
    <div class="fbooks" id="ggPick">${mine.map((x, i) => { const can = x.n >= G.chars && !x.sent;
      return `<div data-ggp="${i}" style="cursor:${can ? 'pointer' : 'default'};opacity:${can ? 1 : .55}"><span>『${esc(x.r.book.title)}』${x.b ? ` <em class="gg-d">지정 ${x.b.level}단계</em>` : ''}<br><small>${esc(x.r.title || '')} · ${x.n.toLocaleString('ko-KR')}자</small></span><small>${x.sent ? '냈어요' : x.n >= G.chars ? '내기 →' : `${(G.chars - x.n).toLocaleString('ko-KR')}자 더`}</small></div>`; }).join('') || '<p class="gsub" style="margin:8px 0">아직 발행한 독후감이 없어요.</p>'}</div>
    <div class="acts"><button class="sbtn ghostb" data-x>닫기</button><a class="sbtn" href="#rwrite" id="ggNew">새 서평 쓰기</a></div>`, s => {
    s.querySelector('#ggNew').addEventListener('click', () => { draft = null; closeSheet(); });
    s.querySelector('#ggPick').addEventListener('click', async e => {
      const t = e.target.closest('[data-ggp]'); if (!t) return; const x = mine[+t.dataset.ggp];
      if (x.sent) return toast('이미 낸 책이에요'); if (x.n < G.chars) return toast(`${(G.chars - x.n).toLocaleString('ko-KR')}자 더 써야 낼 수 있어요`);
      const { data, error } = await sb.rpc('grad_submit', { p_group: g.id, p_isbn: x.r.isbn || '', p_title: x.r.book.title, p_author: authorsOf(x.r.book), p_body: plain(x.r.body) });
      if (error) return toast(error.message.replace(/^.*?: /, ''));
      closeSheet(); toast(data?.designated ? `지정도서(리딩레이스 ${data.level}단계)로 냈어요 · 선생님이 확인하면 인정돼요` : '자유도서로 냈어요 · 선생님이 확인하면 인정돼요'); gradReload();
    });
  });
}
function gradKmSheet(g){
  sheet(`<h3>리딩레이스 Km 입력</h3><p class="gsub" style="margin:0 0 8px">리딩레이스에서 달린 Km를 적어 주세요. 1Km = 1권으로, 지정도서로 세요. 선생님이 확인하면 인정돼요.</p>
    <form id="ggKmF"><div class="inrow"><input class="inp" id="ggKm" inputmode="numeric" placeholder="예: 3" aria-label="Km"><span style="align-self:center">Km</span></div>
    <input class="inp" id="ggKmN" maxlength="80" placeholder="메모 (예: 9단계 · 12월)" aria-label="메모" style="margin-top:8px">
    <div class="acts"><button type="button" class="sbtn ghostb" data-x>닫기</button><button class="sbtn">내기</button></div></form>`, s => {
    s.querySelector('#ggKm').focus();
    s.querySelector('#ggKmF').addEventListener('submit', async e => { e.preventDefault(); const km = parseInt(s.querySelector('#ggKm').value, 10);
      if (!(km >= 1 && km <= 100)) return toast('Km는 1~100 사이로 적어 주세요');
      const { error } = await sb.rpc('grad_km', { p_group: g.id, p_km: km, p_note: s.querySelector('#ggKmN').value.trim() || null });
      if (error) return toast(error.message.replace(/^.*?: /, '')); closeSheet(); toast(`${km}Km를 냈어요 · 선생님이 확인하면 ${km}권으로 인정돼요`); gradReload(); });
  });
}
function gradSetupSheet(g, G){
  sheet(`<h3>졸업 독서 기준</h3><form id="ggSetF"><label class="fld"><span>인정 권수</span><input class="inp" id="ggNeed" inputmode="numeric" value="${G.need}"></label>
    <label class="fld"><span>지정도서 최소 권수</span><input class="inp" id="ggDes" inputmode="numeric" value="${G.designated_min}"></label>
    <label class="fld"><span>서평 최소 글자 수 (공백 포함)</span><input class="inp" id="ggChars" inputmode="numeric" value="${G.chars}"></label>
    <p class="gsub" style="margin:4px 0 0">자유도서는 인정 권수의 50% 이하(지정도서 수만큼)만 세요.</p>
    <div class="acts"><button type="button" class="sbtn ghostb" id="ggOff">졸업 독서 끄기</button><button class="sbtn">저장</button></div></form>`, s => {
    const save = async on => { const { error } = await sb.rpc('grad_setup', { p_group: g.id, p_on: on, p_need: +s.querySelector('#ggNeed').value || 20, p_designated: +s.querySelector('#ggDes').value || 0, p_chars: +s.querySelector('#ggChars').value || 0 });
      if (error) return toast(error.message.replace(/^.*?: /, '')); closeSheet(); toast(on ? '기준을 저장했어요' : '졸업 독서를 껐어요'); gradReload(); };
    s.querySelector('#ggSetF').addEventListener('submit', e => { e.preventDefault(); save(true); });
    s.querySelector('#ggOff').addEventListener('click', () => { if (confirm('졸업 독서를 끌까요? 낸 서평과 인정 기록은 그대로 남아요')) save(false); });
  });
}
function gradStudentSheet(g, G, uid){
  const its = (G.items || []).filter(i => i.user_id === uid), x = (G.students || []).find(y => y.user_id === uid) || {};
  sheet(`<h3>${esc(x.nick || nickOf(uid))} · 졸업 독서</h3><p class="gsub" style="margin:0 0 8px">인정 ${x.recognized ?? 0}/${G.need}권 · 지정 ${x.designated ?? 0}/${G.designated_min} · 자유 ${x.free_counted ?? 0}${x.free > x.free_counted ? `(${x.free})` : ''} · Km ${x.km ?? 0}</p>
    <div id="ggSt">${its.map(i => `<div class="gg-tit" data-ggi="${esc(i.id)}">${gradItemRow(i, true)}
      ${i.kind === 'review' && i.body ? `<details class="gg-body"><summary>서평 읽기 (${Number(i.chars || 0).toLocaleString('ko-KR')}자)</summary><p>${esc(i.body)}</p></details>` : ''}
      ${i.status === 'wait' ? '' : '<button type="button" class="gg-x" data-ggchg>결정 바꾸기</button>'}
      <div class="gg-dec${i.status === 'wait' ? '' : ' hide'}"><input class="inp" data-ggnote placeholder="반려 사유 (반려할 때 꼭 적어요)" maxlength="300" value="${esc(i.status === 'reject' ? i.note || '' : '')}">
        <button type="button" class="sbtn sm ghostb" data-ggd="no">반려</button><button type="button" class="sbtn sm" data-ggd="ok"${i.status === 'ok' ? ' disabled' : ''}>${i.status === 'ok' ? '인정함' : '인정'}</button></div></div>`).join('') || '<p class="gsub">아직 낸 서평이 없어요.</p>'}</div>
    <div class="acts"><button class="sbtn ghostb" data-x>닫기</button></div>`, s => s.querySelector('#ggSt').addEventListener('click', async e => {
    const chg = e.target.closest('[data-ggchg]'); if (chg){ chg.nextElementSibling.classList.remove('hide'); chg.remove(); return; }
    const b = e.target.closest('[data-ggd]'); if (!b) return; const box = b.closest('[data-ggi]'), ok = b.dataset.ggd === 'ok', note = box.querySelector('[data-ggnote]').value.trim();
    if (!ok && !note) return box.querySelector('[data-ggnote]').focus(), toast('반려 사유를 적어 주세요');
    b.disabled = true; const { error } = await sb.rpc('grad_decide', { p_item: box.dataset.ggi, p_ok: ok, p_note: ok ? null : note });
    if (error){ b.disabled = false; return toast(error.message.replace(/^.*?: /, '')); }
    toast(ok ? '인정했어요' : '반려했어요'); const r = await sb.rpc('grad_status', { p_group: g.id }); if (!r.error){ gData().grad = r.data; drawGroups(); gradStudentSheet(g, r.data, uid); }
  }));
}
function gradCsv(g, G){
  const rows = [['이름', '인정 권수', '기준', '지정도서', '자유도서(인정)', '자유도서(낸 것)', '리딩레이스 Km', '확인 대기', '통과']].concat((G.students || []).map(x => [x.nick || nickOf(x.user_id), x.recognized, G.need, x.designated, x.free_counted, x.free, x.km, x.wait, x.passed ? '통과' : '']));
  const csv = '\ufeff' + rows.map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `${g.name}_졸업독서_${todayS()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function studentHTML(g, d){
  const K = KINDS[g.kind], a = d.a, my = gMyLog(d);
  const head = `<div class="ghead2"><div><h1>${esc(g.name)}</h1><span>${esc(g.owner_nick || '')} ${K.lead} · ${K.mem} ${Math.max(0, g.members - 1)}명${gBooksN(d) ? ` · <button type="button" class="codebtn" data-gbooks>책 ${gBooksN(d)}권</button>` : ''}</span></div><span class="rolebdg">${K.mem}</span></div>` + gAssignTabs(g, d);
  const banners = [];
  const back = d.logs.find(l => l.user_id === sbUser.id && (l.status === 'done' || l.status === 'revise') && l.returned_at && (l.status === 'revise' || !seenA['glv:' + l.id + ':' + l.returned_at]));
  if (back){ const wk = d.assigns.find(x => x.id === back.assignment_id)?.week; banners.push(`<button type="button" class="gban" data-glog-view="${esc(back.id)}">${ICON_PEN}<span><b>${wk ? wk + '주차 ' : ''}독서록</b>에 ${back.status === 'revise' ? '고쳐 오기 요청이' : '첨삭이'} 도착했어요</span>${CHEV}</button>`); }
  const nd = d.nudges.find(n => n.to_user === sbUser.id && !seenA['gnb:' + (n.id || n.created_at)]);
  if (nd) banners.push(`<div class="gban warm">${FLAME}<span>${esc(g.owner_nick || K.lead)}님이 ${nd.kind === 'log' ? '독서록 제출' : '읽기'}를 응원했어요</span><button type="button" class="banx" data-gnx="${esc(nd.id || nd.created_at)}" aria-label="닫기">✕</button></div>`);
  if (!a) return head + banners.join('') + `<div class="gcard2"><p class="gsub" style="margin:0">아직 ${g.kind === 'class' ? '숙제가' : '함께 읽을 분량이'} 없어요. ${K.lead}이 정하면 여기에 떠요.</p></div>`;
  const due = gDue(a), page = Math.max(gPageOf(d, sbUser.id), a.from_page - 1), total = a.to_page - a.from_page + 1, read = Math.max(0, Math.min(a.to_page, page) - a.from_page + 1), done = page >= a.to_page;
  const myQ = d.qs.filter(q => q.user_id === sbUser.id).length;
  const task = (label, status, ok, act) => `<button type="button" class="gtask" data-gtask="${act}"><span class="dot${ok ? ' on' : ''}">${ok ? '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' : ''}</span><span class="l">${label}</span><span class="s${ok ? ' on' : ''}">${status}</span>${CHEV}</button>`;
  const logSt = !my ? '작성 전' : my.status === 'wait' ? '제출 · 첨삭 대기' : my.status === 'revise' ? '고쳐 오기' : '첨삭 완료';
  return head + banners.join('') + `<div class="gcard2">
    <div class="ghw"><b>${a.week}주차 ${g.kind === 'class' ? '숙제' : '함께 읽기'}</b><span class="dl${due.over ? ' over' : ''}">${due.dl}</span></div>
    <div class="gbook2">${gMini(a.book)}<div><b>『${esc(gBookTitle(a))}』 ${a.from_page}~${a.to_page}쪽</b><span>${due.text}</span></div></div>
    <div class="gstep"><div class="r"><span>지금 몇 쪽까지 읽었나요?</span><div class="pm"><button type="button" data-gpg="-1" aria-label="한 쪽 빼기">−</button><button type="button" class="v" data-gpg="set">${page}쪽</button><button type="button" class="plus" data-gpg="1" aria-label="한 쪽 더하기">+</button></div></div>
      <div class="bar"><i style="width:${Math.round(read / total * 100)}%"></i></div><small>${done ? `이번 ${g.kind === 'class' ? '숙제' : ''} 분량을 다 읽었어요!` : `분량 ${total}쪽 중 ${read}쪽 읽었어요 · ${a.to_page - Math.max(page, a.from_page - 1)}쪽 남음`}</small></div>
    <div class="gtasks">${task(`${a.from_page}~${a.to_page}쪽 읽기`, done ? '완료' : `${read}/${total}쪽`, done, 'read')}
      ${a.q_count || d.qs.length ? task(a.q_count ? `읽고 질문 ${a.q_count}개 달기` : '질문 보드', a.q_count ? `${Math.min(myQ, a.q_count)}/${a.q_count}` : `${d.qs.length}개`, a.q_count && myQ >= a.q_count, 'q') : ''}
      ${a.log_len ? task(`독서록 쓰기 (${logRule(a)})`, logSt, my && my.status !== 'revise', 'log') : ''}</div></div>`;
}
function teacherHTML(g, d){
  const K = KINDS[g.kind], a = d.a, mem = d.members.filter(m => m.role !== 'teacher');
  const head = `<div class="ghead2"><div><h1>${esc(g.name)} <span class="rolebdg t">${K.lead}</span></h1><span>${K.mem} ${mem.length}명 · 초대 코드 <button type="button" class="codebtn" data-gcode>${esc(g.code)}</button>${gBooksN(d) ? ` · <button type="button" class="codebtn" data-gbooks>책 ${gBooksN(d)}권</button>` : ''}</span></div></div>` + gAssignTabs(g, d);
  if (!a) return head + `<div class="gcard2"><p class="gsub" style="margin:0 0 16px">아직 ${g.kind === 'class' ? '숙제가' : '함께 읽을 분량이'} 없어요. 첫 ${g.kind === 'class' ? '숙제를' : '분량을'} 내 보세요.</p><a class="sbtn gfull" href="#gassign">+ 새 ${g.kind === 'class' ? '숙제' : '분량'}</a></div>
    <div class="gcard2"><b style="font-size:15px">${K.mem}을 초대하세요</b><p class="gsub" style="margin:8px 0 8px">초대 코드 <b>${esc(g.code)}</b>를 알려주면 커뮤니티 → 모임·수업 → 코드로 참여에서 들어올 수 있어요.</p><button class="sbtn ghostb gfull" data-gcode>초대 코드 공유하기</button></div>`;
  const due = gDue(a), span = a.to_page;
  const doneN = mem.filter(m => gPageOf(d, m.user_id) >= a.to_page).length;
  const logsA = d.logs.filter(l => l.assignment_id === a.id), waitN = logsA.filter(l => l.status === 'wait').length;
  const tab = store.get('gtTab', 'read');
  const rows = mem.map(m => {
    const uid = m.user_id, pg = gPageOf(d, uid), nm = nickOf(uid), lg = logsA.find(l => l.user_id === uid), qn = d.qs.filter(q => q.user_id === uid).length;
    const nudged = d.nudges.some(n => n.to_user === uid && n.kind === (tab === 'read' ? 'read' : 'log') && n.assignment_id === a.id);
    if (tab === 'read'){
      const ok = pg >= span, pct = Math.round(Math.max(0, Math.min(span, pg) - a.from_page + 1) / (span - a.from_page + 1) * 100);
      return `<div class="trow">${avatarHTML(uid, 36)}<div class="m"><b>${esc(nm)}</b><small>${pg}/${span}쪽 · 질문 ${qn}</small><span class="bar"><i style="width:${ok ? 100 : Math.max(0, pct)}%;background:${ok ? 'var(--acc)' : pct < 50 ? '#D98A1C' : '#6FB4F6'}"></i></span></div>${ok ? '<span class="chip2">완료</span>' : `<button type="button" class="nud" data-gnudge="${esc(uid)}" data-k="read" ${nudged ? 'disabled' : ''}>${nudged ? '보냄' : '독려 알림'}</button>`}</div>`;
    }
    const st = !lg ? '미제출' : lg.status === 'wait' ? `제출${lg.revision > 1 ? `(${lg.revision}차)` : ''} · 첨삭 대기` : lg.status === 'revise' ? '고쳐 오기 요청함' : '첨삭 완료';
    return `<div class="trow">${avatarHTML(uid, 36)}<div class="m"><b>${esc(nm)}</b><small>${st}</small></div>${lg?.status === 'wait' ? `<button type="button" class="sbtn sm" data-glog-view="${esc(lg.id)}">첨삭하기</button>` : lg ? `<button type="button" class="chip2 gray" data-glog-view="${esc(lg.id)}">${lg.status === 'done' ? '돌려줌' : '요청함'}</button>` : a.log_len ? `<button type="button" class="nud" data-gnudge="${esc(uid)}" data-k="log" ${nudged ? 'disabled' : ''}>${nudged ? '보냄' : '제출 알림'}</button>` : ''}</div>`;
  }).join('') || `<p class="gsub" style="padding:16px 0;margin:0">아직 ${K.mem}이 없어요. 초대 코드 <b>${esc(g.code)}</b>를 알려주세요.</p>`;
  return head + `<div class="gcard2">
    <div class="ghw"><b>${a.week}주차 ${g.kind === 'class' ? '숙제' : '함께 읽기'} · <span class="dl${due.over ? ' over' : ''}">${due.dl}</span></b><a class="sbtn sm" href="#gassign">+ 새 ${g.kind === 'class' ? '숙제' : '분량'}</a></div>
    <div class="gbook2">${gMini(a.book)}<div><b>『${esc(gBookTitle(a))}』 ${a.from_page}~${a.to_page}쪽</b><span>${due.text}</span></div></div>
    <div class="gstats"><div><span>다 읽음</span><b>${doneN}<small> /${mem.length}</small></b></div><button type="button" data-gtask="q"><span>질문</span><b>${d.qs.length}<small> 개</small></b></button><button type="button" data-gtab="log"><span>첨삭 대기</span><b>${waitN}<small> 편</small></b></button></div></div>
    <div class="seg2" role="tablist"><button role="tab" data-gtab="read" aria-selected="${tab === 'read'}">읽기 진도</button><button role="tab" data-gtab="log" aria-selected="${tab === 'log'}">독서록</button></div>
    <div class="gcard2 rows">${rows}</div>`;
}
const ICON_PEN = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>';
async function gSetPage(n){
  const d = gData(), a = d?.a; if (!a) return;
  n = Math.max(0, Math.min(20000, n));
  const i = d.prog.findIndex(p => p.user_id === sbUser.id); if (i >= 0) d.prog[i].page = n; else { const row = { assignment_id: a.id, user_id: sbUser.id, page: n }; d.prog.push(row); d.allProg.push(row); }
  drawGroups();
  clearTimeout(gSetPage.t);
  gSetPage.t = setTimeout(async () => { const { error } = await sb.from('assign_progress').upsert({ assignment_id: a.id, user_id: sbUser.id, page: n, updated_at: new Date().toISOString() }); if (error) toast('진도를 저장하지 못했어요'); else if (n >= a.to_page) toast('이번 분량을 다 읽었어요! 👏'); }, 500);
}
function gJoinSheet(){
  sheet(`<h3>모임·수업 참여하기</h3><form class="inrow" id="gjForm"><input class="inp" id="gjIn" placeholder="초대 코드 (예: KK-1234)" aria-label="초대 코드" autocomplete="off" style="text-transform:uppercase"><button class="sbtn">참여</button></form>
    <p class="gsub" style="margin:16px 0 8px"><b>누구나 찾아서 들어올 수 있는 모임</b></p><form class="inrow" id="goForm"><input class="inp" id="goIn" placeholder="모임 이름으로 찾기" aria-label="공개 모임 찾기"><button class="sbtn ghostb">찾기</button></form><div id="goOut"></div>`, s => {
    s.querySelector('#gjIn').focus();
    const joined = async gid => { closeSheet(); grp.sel = gid; store.set('grpSel', gid); await loadGroups(true); toast('참여했어요!'); if (view === 'groups') renderGroups(); else location.hash = 'groups'; };
    s.querySelector('#gjForm').addEventListener('submit', async e => { e.preventDefault(); const c = s.querySelector('#gjIn').value.trim(); if (!c) return;
      const { data, error } = await sb.rpc('join_group', { p_code: c, p_id: null }); if (error) return toast(error.message.replace(/^.*?: /, '')); joined(data); });
    s.querySelector('#goForm').addEventListener('submit', async e => { e.preventDefault(); const q = s.querySelector('#goIn').value.trim();
      let rq = sb.from('groups').select('id,name,kind').eq('join_mode', 'open').limit(20); if (q) rq = rq.ilike('name', `%${q}%`);
      const { data } = await rq; const out = s.querySelector('#goOut');
      out.innerHTML = (data || []).length ? `<div class="fbooks">${data.map(x => `<div data-gopen="${esc(x.id)}" style="cursor:pointer"><span>${esc(x.name)}<br><small>${KINDS[x.kind].name}</small></span><small>참여 →</small></div>`).join('')}</div>` : '<p class="gsub" style="margin:8px 0 0">찾는 공개 모임이 없어요.</p>';
    });
    s.querySelector('#goOut').addEventListener('click', async e => { const t = e.target.closest('[data-gopen]'); if (!t) return;
      const { data, error } = await sb.rpc('join_group', { p_code: '', p_id: t.dataset.gopen }); if (error) return toast(error.message.replace(/^.*?: /, '')); joined(data); });
  });
}
function gCodeSheet(g){
  const url = location.origin + location.pathname + '#groups';
  sheet(`<h3>초대 코드</h3><div class="gcodebig">${esc(g.code)}</div><p class="gsub" style="margin:8px 0 0;text-align:center">꽂다 → 커뮤니티 → 모임·수업 → <b>코드로 참여</b>에 입력하면 들어와요.</p>
    <div class="acts"><button class="sbtn ghostb" id="gcCopy">코드 복사</button><button class="sbtn" id="gcShare">공유하기</button></div>`, s => {
    s.querySelector('#gcCopy').addEventListener('click', () => navigator.clipboard?.writeText(g.code).then(() => toast('복사했어요'), () => toast(g.code)));
    s.querySelector('#gcShare').addEventListener('click', async () => { const text = `꽂다 「${g.name}」에 초대해요! 초대 코드: ${g.code}`;
      if (navigator.share){ try { await shareIt({ title: g.name, text, url }); return; } catch {} } navigator.clipboard?.writeText(text + ' ' + url).then(() => toast('초대 문구를 복사했어요')); });
  });
}
$('grpBody').addEventListener('click', async e => {
  const t = e.target;
  const gg = t.closest('[data-gg]'), G = gData()?.grad, gc = gCur();
  if (gg && G && gc){ const k = gg.dataset.gg;
    if (k === 'on'){ const { error } = await sb.rpc('grad_setup', { p_group: gc.id, p_on: true }); if (error) return toast(error.message.replace(/^.*?: /, '')); toast('졸업 독서를 켰어요 · 학생 화면에 진도판이 생겨요'); return gradReload(); }
    if (k === 'submit') return gradSubmitSheet(gc, G); if (k === 'km') return gradKmSheet(gc); if (k === 'books') return gradBooksSheet(gc, G);
    if (k === 'setup') return gradSetupSheet(gc, G); if (k === 'csv') return gradCsv(gc, G); }
  const ggw = t.closest('[data-ggw]'); if (ggw){ if (!confirm('이 제출을 거둘까요?')) return; await sb.rpc('grad_withdraw', { p_item: ggw.dataset.ggw }); toast('거뒀어요'); return gradReload(); }
  const ggu = t.closest('[data-ggu]'); if (ggu && G) return gradStudentSheet(gc, G, ggu.dataset.ggu);
  const sel = t.closest('[data-gsel]'); if (sel){ grp.sel = sel.dataset.gsel; store.set('grpSel', grp.sel); drawGroups(); return; }
  if (t.closest('[data-gjoin]')) return gJoinSheet();
  if (t.closest('[data-gcode]')) return gCodeSheet(gCur());
  const gx = t.closest('[data-gnx]'); if (gx){ seenA['gnb:' + gx.dataset.gnx] = Date.now(); saveSeen(); drawGroups(); return; }
  const as = t.closest('[data-gas]'); if (as) return gSelAssign(as.dataset.gas);
  if (t.closest('[data-gpast]')) return gPastSheet(gCur(), gData());
  if (t.closest('[data-gbooks]')) return gBooksSheet(gCur(), gData());
  const tb = t.closest('[data-gtab]'); if (tb){ store.set('gtTab', tb.dataset.gtab); drawGroups(); return; }
  const pg = t.closest('[data-gpg]');
  if (pg){ const d = gData(), a = d.a, cur = Math.max(gPageOf(d, sbUser.id), a.from_page - 1);
    if (pg.dataset.gpg === 'set') return sheet(`<h3>몇 쪽까지 읽었나요?</h3><form class="inrow" id="gpf"><input class="inp" id="gpi" inputmode="numeric" value="${cur}" aria-label="쪽수"><button class="sbtn">확인</button></form><p class="gsub" style="margin:8px 0 0">이번 분량: ${a.from_page}~${a.to_page}쪽</p>`,
      s => { const i = s.querySelector('#gpi'); i.select(); s.querySelector('#gpf').addEventListener('submit', ev => { ev.preventDefault(); const n = parseInt(i.value, 10); if (isNaN(n)) return; closeSheet(); gSetPage(n); }); });
    return gSetPage(cur + +pg.dataset.gpg); }
  const tk = t.closest('[data-gtask]');
  if (tk){ const k = tk.dataset.gtask; if (k === 'q') location.hash = 'gq'; else if (k === 'log'){ const my = gMyLog(gData()); if (my && my.status !== 'revise'){ gcLog = my.id; location.hash = 'gcorr'; } else location.hash = 'glog'; } else $('grpBody').querySelector('[data-gpg="set"]')?.click(); return; }
  const lv = t.closest('[data-glog-view]'); if (lv){ gcLog = lv.dataset.glogView; location.hash = 'gcorr'; return; }
  const nu = t.closest('[data-gnudge]');
  if (nu){ const g = gCur(), d = gData(); nu.disabled = true;
    const { error } = await sb.from('group_nudges').insert({ group_id: g.id, assignment_id: d.a?.id, to_user: nu.dataset.gnudge, kind: nu.dataset.k });
    if (error){ nu.disabled = false; return toast('알림을 보내지 못했어요'); }
    d.nudges.unshift({ to_user: nu.dataset.gnudge, kind: nu.dataset.k, assignment_id: d.a?.id, created_at: new Date().toISOString() }); toast(`${nickOf(nu.dataset.gnudge)}님에게 알림을 보냈어요`); drawGroups(); }
});

/* 개설 */
let gcDraft = null;
function renderGCreate(){
  const box = $('gcBody'); if (!sbUser) return gNeedLogin(box);
  gcDraft ||= { kind: 'class', name: '', join: 'code', book: null };   // 책은 미리 고르지 않아요 (선택)
  const k = gcDraft, kk = k.kind === 'race' ? 'class' : k.kind;   // 리딩레이스 = 졸업 독서를 켠 수업
  const opts = [...Object.entries(KINDS), ['race', { name: '리딩레이스', desc: '리딩레이스 Km · 서평으로 졸업 독서 권수를 채워요' }]];
  box.innerHTML = `<div class="gform2">
    <label>어떤 모임인가요?</label><div class="gkinds">${opts.map(([id, K]) => `<button type="button" data-gk="${id}" aria-pressed="${k.kind === id}"${id === 'race' ? ' class="gk-race"' : ''}><b>${K.name}</b><small>${K.desc}</small></button>`).join('')}</div>
    <label for="gcName">이름</label><input class="inp" id="gcName" maxlength="40" placeholder="${k.kind === 'race' ? '예: 3학년 2반 리딩레이스' : k.kind === 'class' ? '예: 겨울방학 독서 교실' : '예: 목요 북클럽'}" value="${esc(k.name)}">
    ${k.kind === 'race' ? '<p class="gsub" style="margin:0">리딩레이스는 학생이 책을 골라 읽어요. 함께 읽을 책은 정하지 않아도 돼요.</p>' : `<label>함께 읽을 첫 책 <small style="font-weight:400;color:var(--mute)">(선택)</small></label><button type="button" class="gbookpick" id="gcBook">${k.book ? `${gMini(k.book)}<span><b>${esc(k.book.title)}</b><small>${esc(authorsOf(k.book))}</small></span><em>변경</em>` : '<span><b>책 정하지 않고 시작</b><small>나중에 숙제를 낼 때 정해도 돼요 · 누르면 골라요</small></span><em>고르기</em>'}</button>${k.book ? '<button type="button" class="fl-link" id="gcNoBook" style="width:100%">책 빼고 시작할게요</button>' : ''}`}
    <div class="grole"><b>${KINDS[kk].lead}</b><span>${kk === 'class' ? '개설하면 내가 교사가 돼요' : '개설하면 내가 모임장(교사 권한)이 돼요'}</span>
      <ul>${k.kind === 'race' ? '<li>학생이 낸 리딩레이스 Km · 서평 인정하고 반려하기</li><li>졸업 기준(인정 권수 · 지정도서 · 서평 글자 수) 정하기</li><li>학생별 현황 보기 · CSV로 내려받기</li>' : `<li>숙제 분량(쪽수)과 기한 정하기</li><li>${kk === 'class' ? '독서록 첨삭하고 돌려주기' : '모임원 독서록 읽고 의견 남기기'}</li><li>질문 고정하고 답변 달기</li>`}<li>참여자 초대 · 내보내기</li></ul></div>
    <label>참여 방법</label><div class="seg2">${[['code', '초대 코드로만'], ['open', '누구나 찾아서']].map(([id, l]) => `<button type="button" data-gj="${id}" aria-selected="${k.join === id}">${l}</button>`).join('')}</div>
    <button class="sbtn gfull" id="gcGo" style="margin-top:16px">개설하고 초대 코드 받기</button></div>`;
}
$('gcBody').addEventListener('input', e => { if (e.target.id === 'gcName') gcDraft.name = e.target.value; });
$('gcBody').addEventListener('click', async e => {
  const k = e.target.closest('[data-gk]'); if (k){ gcDraft.kind = k.dataset.gk; return renderGCreate(); }
  const j = e.target.closest('[data-gj]'); if (j){ gcDraft.join = j.dataset.gj; return renderGCreate(); }
  if (e.target.closest('#gcBook')) return gBookSheet(b => { gcDraft.book = b; renderGCreate(); });
  if (e.target.closest('#gcNoBook')){ gcDraft.book = null; return renderGCreate(); }
  if (e.target.closest('#gcGo')){
    const name = gcDraft.name.trim(); if (!name) return $('gcName').focus(), toast('이름을 적어주세요');
    const b = gcDraft.kind === 'race' ? null : gcDraft.book, book = b ? { isbn: b.isbn, title: b.title, authors: b.authors || [], cover: b.cover || '', pages: b.pages || null } : null;
    e.target.disabled = true;
    const race = gcDraft.kind === 'race';
    const { data, error } = await sb.rpc('create_group', { p_kind: race ? 'class' : gcDraft.kind, p_name: name, p_join: gcDraft.join, p_book: book });
    e.target.disabled = false;
    if (error){ console.warn(error); return toast(/create_group|PGRST20/.test(error.message + error.code) ? '모임 · 수업은 곧 열려요' : '만들지 못했어요 · 잠시 뒤 다시 해 주세요'); }
    if (race){ const r = await sb.rpc('grad_setup', { p_group: data, p_on: true }); if (r.error) toast('리딩레이스는 수업 화면에서 켜 주세요'); }
    gcDraft = null; grp.sel = data; store.set('grpSel', data); await loadGroups(true);
    location.hash = 'groups'; setTimeout(() => { const g = gCur(); if (g) gCodeSheet(g); }, 300);
  }
});
function gBookSheet(pick){   // 서재 책 + 검색으로 책 고르기
  const mine = lib.filter(b => b.status !== 'done').slice(0, 30);
  sheet(`<h3>책 고르기</h3><form id="gbsF" class="inrow"><input class="inp" id="gbsI" placeholder="제목, 저자 또는 ISBN" aria-label="검색어" autocomplete="off"><button class="sbtn">검색</button></form><div id="gbsO">${mine.length ? `<p class="gsub" style="margin:8px 0 8px">내 서재</p><div class="cands">${mine.map((b, i) => `<button class="cand" data-gb="m${i}">${cover(b)}<span><b>${esc(b.title)}</b><small>${esc(authorsOf(b))}</small></span></button>`).join('')}</div>` : ''}</div>`, s => {
    let list = [];
    s.querySelector('#gbsF').addEventListener('submit', async e => { e.preventDefault(); const q = s.querySelector('#gbsI').value.trim(); if (!q) return;
      s.querySelector('#gbsO').innerHTML = '<p class="gsub" style="margin:8px 0 0">찾는 중…</p>';
      const isbn = normalize(q); list = isbn ? [(await lookup(isbn).catch(() => ({}))).book].filter(Boolean).map(b => ({ ...b, isbn })) : await searchText(q);
      s.querySelector('#gbsO').innerHTML = list.length ? `<div class="cands">${list.map((b, i) => `<button class="cand" data-gb="s${i}">${cover(b)}<span><b>${esc(b.title)}</b><small>${esc([authorsOf(b), b.publisher].filter(Boolean).join(' · '))}</small></span></button>`).join('')}</div>` : '<p class="gsub" style="margin:8px 0 0">검색 결과가 없어요.</p>'; });
    s.querySelector('#gbsO').addEventListener('click', e => { const t = e.target.closest('[data-gb]'); if (!t) return; const id = t.dataset.gb; const b = id[0] === 'm' ? mine[+id.slice(1)] : list[+id.slice(1)]; closeSheet(); pick(b);
      if (b && !b.pages) fromSeoji(b.isbn).then(r => { if (r?.pages){ b.pages = r.pages; } }).catch(() => {}); });
  });
}

/* 숙제 내기 */
let gaDraft = null;
const logCount = (a, t) => a?.log_space ? String(t || '').trim().length : String(t || '').replace(/\s/g, '').length;
const logRule = a => `${a.log_len}자 이상${a.log_space ? ' · 공백 포함' : ''}`;
function gNextFrom(d, book){   // 같은 책의 지난 숙제 다음 쪽부터 (다른 책이면 1쪽부터)
  const k = book?.isbn || book?.title; if (!k || !d) return 1;
  const prev = d.assigns.filter(x => (x.book?.isbn || x.book?.title) === k).sort((x, y) => y.to_page - x.to_page)[0];
  return prev ? prev.to_page + 1 : 1;
}
function renderGAssign(){
  const box = $('gaBody'), g = gCur(), d = gData();
  if (!sbUser) return gNeedLogin(box);
  if (!g || !isLead(g)){ location.replace('#groups'); return; }
  const last = d?.a;
  gaDraft ||= (() => { const book = last?.book || g.book || null, from = gNextFrom(d, book); return { book, from, to: from + 59, due: 1, time: 1, q: g.kind === 'class' ? 2 : 1, len: g.kind === 'class' ? 200 : 0, space: true, noPaste: g.kind === 'class' }; })();
  const k = gaDraft, span = k.to - k.from + 1, dues = [3, 7, 14], dueDate = addDays(today0(), dues[k.due]);
  const dd = x => `${x.getMonth() + 1}월 ${x.getDate()}일 (${'일월화수목금토'[x.getDay()]})`;
  const K = KINDS[g.kind];
  box.innerHTML = `<div class="gform2">
    <div class="garow"><div><small>${esc(g.name)} · ${(d?.assigns.length || 0) + 1}주차</small><button type="button" class="gbookpick slim" id="gaBook">${k.book ? `${gMini(k.book)}<span><b>${esc(gBookTitle({ book: k.book }))}</b><small>${esc(authorsOf(k.book))}${k.book.pages ? ` · ${k.book.pages}쪽` : ''}</small></span><em>변경</em>` : '<span><b>책 고르기</b></span><em>선택</em>'}</button></div>${k.from > 1 ? `<span class="chip2 gray">이 책 지난 분량 ~${k.from - 1}쪽</span>` : last ? '<span class="chip2 gray">새 책</span>' : ''}</div>
    <label>읽을 쪽수</label><div class="gpgs">${[['from', '시작 쪽'], ['to', '끝 쪽']].map(([id, l]) => `<div><small>${l}</small><div class="pm"><button type="button" data-ga="${id}:-5">−</button><button type="button" class="v" data-gaset="${id}">${k[id]}</button><button type="button" data-ga="${id}:5">+</button></div></div>`).join('<span class="tilde">~</span>')}</div>
    <p class="gsub" style="margin:8px 0 0">총 ${span}쪽 · 기한까지 하루 약 ${Math.ceil(span / dues[k.due])}쪽</p>
    <label>기한</label><div class="gdues">${dues.map((n, i) => `<button type="button" data-gad="${i}" aria-pressed="${k.due === i}"><b>${n === 7 ? '1주' : n === 14 ? '2주' : n + '일'} 뒤</b><small>${dd(addDays(today0(), n))}</small></button>`).join('')}</div>
    <div class="chips" style="margin-top:8px">${['밤 9시', '밤 11시 59분'].map((l, i) => `<button type="button" data-gat="${i}" aria-pressed="${k.time === i}">${l}</button>`).join('')}</div>
    <label>함께 낼 과제</label>
    <div class="gopt"><span>읽고 질문 달기</span><div class="pm"><button type="button" data-gaq="-1">−</button><span class="v">${k.q ? k.q + '개' : '없음'}</span><button type="button" data-gaq="1">+</button></div></div>
    <div class="gopt col"><span>독서록${g.kind === 'class' ? ' · 첨삭 받기' : ''}</span><div class="chips">${[[0, '안 냄'], [100, '100자'], [200, '200자'], [300, '300자'], [500, '500자']].map(([n, l]) => `<button type="button" data-gal="${n}" aria-pressed="${k.len === n}">${l}</button>`).join('')}<button type="button" data-galc aria-pressed="${![0, 100, 200, 300, 500].includes(k.len)}">${![0, 100, 200, 300, 500].includes(k.len) ? k.len + '자' : '직접'}</button></div>
      ${k.len ? `<div class="gtoggles"><label><input type="checkbox" id="gaSpace" ${k.space ? 'checked' : ''}> 띄어쓰기(공백)도 글자 수에 세기</label><label><input type="checkbox" id="gaPaste" ${k.noPaste ? 'checked' : ''}> 붙여넣기 막기 <small>직접 써야 해요</small></label></div>` : ''}</div>
    <div class="gsum">${dd(dueDate)} ${['밤 9시', '밤 11시 59분'][k.time]}까지 · ${k.from}~${k.to}쪽${k.q ? ' · 질문 ' + k.q + '개' : ''}${k.len ? ` · 독서록 ${k.len}자${k.space ? '(공백 포함)' : '(공백 빼고)'}${k.noPaste ? ' · 붙여넣기 막음' : ''}` : ''}</div>
    <button class="sbtn gfull" id="gaGo">${K.mem} ${Math.max(0, (d?.members.length || 1) - 1)}명에게 ${g.kind === 'class' ? '숙제 내기' : '분량 정하기'}</button></div>`;
}
$('gaBody').addEventListener('click', async e => {
  const k = gaDraft; if (!k) return;
  const pm = e.target.closest('[data-ga]'); if (pm){ const [f, dlt] = pm.dataset.ga.split(':'); k[f] = Math.max(f === 'from' ? 1 : k.from, k[f] + +dlt); if (f === 'from' && k.to < k.from) k.to = k.from; if (k.book?.pages) k.to = Math.min(k.to, k.book.pages); return renderGAssign(); }
  const st = e.target.closest('[data-gaset]');
  if (st){ const f = st.dataset.gaset; return sheet(`<h3>${f === 'from' ? '시작' : '끝'} 쪽</h3><form class="inrow" id="gaf"><input class="inp" id="gai" inputmode="numeric" value="${k[f]}"><button class="sbtn">확인</button></form>`,
    s => { const i = s.querySelector('#gai'); i.select(); s.querySelector('#gaf').addEventListener('submit', ev => { ev.preventDefault(); const n = parseInt(i.value, 10); if (!(n > 0)) return; k[f] = n; if (k.to < k.from) k.to = k.from; closeSheet(); renderGAssign(); }); }); }
  const du = e.target.closest('[data-gad]'); if (du){ k.due = +du.dataset.gad; return renderGAssign(); }
  const tm = e.target.closest('[data-gat]'); if (tm){ k.time = +tm.dataset.gat; return renderGAssign(); }
  const q = e.target.closest('[data-gaq]'); if (q){ k.q = Math.max(0, Math.min(5, k.q + +q.dataset.gaq)); return renderGAssign(); }
  const l = e.target.closest('[data-gal]'); if (l){ k.len = +l.dataset.gal; return renderGAssign(); }
  if (e.target.closest('[data-galc]')) return sheet(`<h3>독서록 글자 수</h3><form class="inrow" id="galf"><input class="inp" id="gali" inputmode="numeric" value="${k.len || ''}" placeholder="예: 150"><button class="sbtn">확인</button></form><p class="gsub" style="margin:8px 0 0">10자 ~ 5000자</p>`,
    s => { const i = s.querySelector('#gali'); i.focus(); s.querySelector('#galf').addEventListener('submit', ev => { ev.preventDefault(); const n = parseInt(i.value, 10); if (!(n >= 10 && n <= 5000)) return toast('10자에서 5000자 사이로 넣어주세요'); k.len = n; closeSheet(); renderGAssign(); }); });
  if (e.target.id === 'gaSpace'){ k.space = e.target.checked; return renderGAssign(); }
  if (e.target.id === 'gaPaste'){ k.noPaste = e.target.checked; return renderGAssign(); }
  if (e.target.closest('#gaBook')) return gBookSheet(b => { k.book = b; k.from = gNextFrom(gData(), b); k.to = b.pages ? Math.min(b.pages, k.from + 59) : k.from + 59; renderGAssign(); });
  if (e.target.closest('#gaGo')){
    const g = gCur(), d = gData(); if (!k.book) return toast('읽을 책을 골라주세요');
    const due = addDays(today0(), [3, 7, 14][k.due]); due.setHours(k.time ? 23 : 21, k.time ? 59 : 0, 0, 0);
    const book = { isbn: k.book.isbn, title: k.book.title, authors: k.book.authors || [], cover: k.book.cover || '', pages: k.book.pages || null };
    e.target.disabled = true;
    const { error } = await sb.from('assignments').insert({ group_id: g.id, week: (d?.assigns.length || 0) + 1, book, from_page: k.from, to_page: k.to, due: due.toISOString(), q_count: k.q, log_len: k.len, log_space: !!k.space, no_paste: !!(k.len && k.noPaste) });
    e.target.disabled = false;
    if (error) return toast('숙제를 내지 못했어요: ' + error.message);
    if (!g.book || g.book.isbn !== book.isbn){ sb.from('groups').update({ book }).eq('id', g.id).then(() => {}); g.book = book; }
    gaDraft = null; toast(g.kind === 'class' ? '숙제를 냈어요' : '함께 읽을 분량을 정했어요'); (grp.asel ||= store.get('grpAsel', {}))[g.id] = ''; await loadGroup(g.id, true); location.hash = 'groups';
  }
});

/* 질문 보드 */
let gqFilter = 'all';
function renderGQ(){
  const g = gCur(), d = gData(), box = $('gqBody');
  if (!sbUser) return gNeedLogin(box);
  if (!g || !d?.a){ location.replace('#groups'); return; }
  const a = d.a, lead = isLead(g);
  $('gqSub').textContent = `『${gBookTitle(a)}』 ${a.week}주차 · ${a.from_page}~${a.to_page}쪽`;
  const leadIds = new Set(d.members.filter(m => m.role === 'teacher').map(m => m.user_id));
  const qs = d.qs.filter(q => gqFilter === 'all' || (gqFilter === 'mine' ? q.user_id === sbUser.id : leadIds.has(q.user_id) || q.answer)).sort((x, y) => (y.pinned - x.pinned) || (new Date(x.created_at) - new Date(y.created_at)));
  box.innerHTML = `<div class="chips" style="margin:0 0 16px">${[['all', '전체'], ['mine', '내 질문'], ['teacher', KINDS[g.kind].lead]].map(([id, l]) => `<button type="button" data-gqf="${id}" aria-pressed="${gqFilter === id}">${l}</button>`).join('')}</div>` +
    (qs.length ? qs.map(q => {
      const vs = d.votes.filter(v => v.question_id === q.id), me = vs.some(v => v.user_id === sbUser.id), rn = d.reps.filter(r => r.question_id === q.id).length, isT = leadIds.has(q.user_id);
      return `<article class="gqi${q.pinned ? ' pin' : ''}"><div class="h">${q.page ? `<span class="pg">p.${q.page}</span>` : ''}${q.pinned ? `<span class="pinb">${KINDS[g.kind].lead} 질문 · 고정</span>` : ''}<small>${esc(q.user_id === sbUser.id ? '나' : nickOf(q.user_id))}${isT && !q.pinned ? ` · ${KINDS[g.kind].lead}` : ''} · ${shortDate(q.created_at)}</small></div>
        <p>${esc(q.body)}</p>
        ${q.answer ? `<div class="ans"><span class="av3" style="background:#DDE7FA;color:#1D3F8F">${esc((g.owner_nick || '선').slice(0, 1))}</span><div><b>${esc(g.owner_nick || KINDS[g.kind].lead)}</b> ${esc(q.answer)}</div></div>` : ''}
        <div class="f"><button type="button" data-gqv="${q.id}" aria-pressed="${me}">나도 궁금해요 ${vs.length}</button><button type="button" data-gqr="${q.id}">답글 ${rn}</button>
          ${lead ? `<button type="button" class="lnk" data-gqa="${q.id}">${q.answer ? '답변 고치기' : '답변 달기'}</button><button type="button" class="lnk" data-gqp="${q.id}">${q.pinned ? '고정 해제' : '고정'}</button>` : ''}
          ${q.user_id === sbUser.id || lead ? `<button type="button" class="lnk del" data-gqd="${q.id}">삭제</button>` : ''}</div></article>`;
    }).join('') : `<div class="mk-empty">${gqFilter === 'all' ? '아직 질문이 없어요.<br>읽다가 궁금한 점을 쪽수와 함께 남겨 보세요.' : '해당하는 질문이 없어요.'}</div>`);
  const myQ = d.qs.filter(q => q.user_id === sbUser.id).length;
  $('gqIn').placeholder = lead ? '모두에게 던질 질문 (고정돼요)' : a.q_count && myQ < a.q_count ? `질문 ${a.q_count - myQ}개 더 남겨 주세요` : '읽다가 생긴 질문을 남겨요';
}
$('gqBody').addEventListener('click', async e => {
  const g = gCur(), d = gData(); if (!d) return;
  const f = e.target.closest('[data-gqf]'); if (f){ gqFilter = f.dataset.gqf; return renderGQ(); }
  const v = e.target.closest('[data-gqv]');
  if (v){ const id = +v.dataset.gqv, me = d.votes.some(x => x.question_id === id && x.user_id === sbUser.id);
    if (me){ d.votes = d.votes.filter(x => !(x.question_id === id && x.user_id === sbUser.id)); renderGQ(); await sb.from('question_votes').delete().eq('question_id', id).eq('user_id', sbUser.id); }
    else { d.votes.push({ question_id: id, user_id: sbUser.id }); renderGQ(); await sb.from('question_votes').insert({ question_id: id }); }
    return; }
  const r = e.target.closest('[data-gqr]'); if (r) return gqReplies(+r.dataset.gqr);
  const an = e.target.closest('[data-gqa]');
  if (an){ const q = d.qs.find(x => x.id === +an.dataset.gqa);
    return sheet(`<h3>답변</h3><p class="gsub" style="margin:0 0 8px">${esc(q.body)}</p><textarea class="inp" id="gqAns" maxlength="500" style="width:100%;min-height:110px;padding:16px">${esc(q.answer || '')}</textarea><div class="acts"><button class="sbtn ghostb" data-x>취소</button><button class="sbtn" id="gqAnsGo">저장</button></div>`,
      s => s.querySelector('#gqAnsGo').addEventListener('click', async () => { const t = s.querySelector('#gqAns').value.trim() || null;
        const { error } = await sb.from('group_questions').update({ answer: t }).eq('id', q.id); if (error) return toast('저장하지 못했어요'); q.answer = t; closeSheet(); renderGQ(); })); }
  const p = e.target.closest('[data-gqp]');
  if (p){ const q = d.qs.find(x => x.id === +p.dataset.gqp); const { error } = await sb.from('group_questions').update({ pinned: !q.pinned }).eq('id', q.id); if (!error){ q.pinned = !q.pinned; renderGQ(); } return; }
  const dl = e.target.closest('[data-gqd]');
  if (dl){ const id = +dl.dataset.gqd; const { error } = await sb.from('group_questions').delete().eq('id', id); if (error) return toast('지우지 못했어요'); d.qs = d.qs.filter(x => x.id !== id); d.allQs = d.allQs.filter(x => x.id !== id); renderGQ(); }
});
function gqReplies(id){
  const d = gData(), q = d.qs.find(x => x.id === id); if (!q) return;
  const draw = s => { const list = d.reps.filter(r => r.question_id === id);
    s.querySelector('#gqrL').innerHTML = list.length ? list.map(r => `<div class="gqr"><b>${esc(r.user_id === sbUser.id ? '나' : nickOf(r.user_id))}</b> <span>${esc(r.body)}</span><small>${shortDate(r.created_at)}</small></div>`).join('') : '<p class="gsub" style="margin:0">첫 답글을 남겨 보세요.</p>'; };
  sheet(`<h3>답글</h3><p class="gsub" style="margin:0 0 8px">${q.page ? `p.${q.page} · ` : ''}${esc(q.body)}</p><div id="gqrL" style="max-height:40vh;overflow:auto"></div><form class="inrow" id="gqrF" style="margin-top:8px"><input class="inp" id="gqrI" maxlength="300" placeholder="생각을 남겨요" aria-label="답글"><button class="sbtn">등록</button></form>`, s => {
    draw(s);
    s.querySelector('#gqrF').addEventListener('submit', async e => { e.preventDefault(); const t = s.querySelector('#gqrI').value.trim(); if (!t) return;
      const { data, error } = await sb.from('question_replies').insert({ question_id: id, body: t }).select('*').single(); if (error) return toast('남기지 못했어요');
      d.reps.push(data); s.querySelector('#gqrI').value = ''; draw(s); if (view === 'gq') renderGQ(); });
  });
}
$('gqForm').addEventListener('submit', async e => {
  e.preventDefault(); const g = gCur(), d = gData(); if (!d?.a) return;
  const t = $('gqIn').value.trim(); if (!t) return;
  const page = parseInt($('gqPage').value, 10) || null, lead = isLead(g);
  $('gqSend').disabled = true;
  const { data, error } = await sb.from('group_questions').insert({ group_id: g.id, assignment_id: d.a.id, page, body: t, pinned: lead }).select('*').single();
  $('gqSend').disabled = false;
  if (error) return toast('질문을 남기지 못했어요');
  d.qs.push(data); d.allQs.push(data); $('gqIn').value = ''; $('gqPage').value = ''; renderGQ();
  const my = d.qs.filter(q => q.user_id === sbUser.id).length;
  if (!lead && d.a.q_count && my === d.a.q_count) toast('질문 과제를 다 했어요! 👏');
  window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
});

/* 독서록 쓰기 · 제출 */
function glNoPaste(){   // 붙여넣기·끌어다 놓기·키보드 클립보드로 한꺼번에 넣기를 막아요
  const warn = () => toast('이 독서록은 붙여넣기를 할 수 없어요. 직접 써 주세요 ✍️');
  for (const id of ['glText', 'glTitle']){
    const el = $(id); let last = el.value;
    ['paste', 'drop'].forEach(ev => el.addEventListener(ev, e => { e.preventDefault(); warn(); }));
    el.addEventListener('beforeinput', e => { if (/^insertFrom(Paste|Drop|YankPaste)/.test(e.inputType || '')){ e.preventDefault(); warn(); } });
    el.addEventListener('input', e => {
      if (el.dataset.allow){ delete el.dataset.allow; last = el.value; return; }   // 앱이 넣은 글(내 질문 넣기)은 허용
      // 모바일 키보드의 '클립보드' 버튼처럼 이벤트 없이 한 번에 긴 글이 들어오면 되돌려요 (한글 조합은 한 번에 몇 글자뿐이에요)
      if (el.value.length - last.length > 40 && !e.isComposing){ const pos = Math.max(0, (el.selectionStart || 0) - (el.value.length - last.length)); el.value = last; el.setSelectionRange(pos, pos); el.dispatchEvent(new Event('input')); warn(); return; }
      last = el.value;
    });
  }
}
let glDraftBody = null;
function renderGLog(){
  const g = gCur(), d = gData(), box = $('glBody');
  if (!sbUser) return gNeedLogin(box);
  if (!g || !d?.a){ location.replace('#groups'); return; }
  const a = d.a, my = gMyLog(d), need = a.log_len || 0;
  $('glHead').textContent = my?.status === 'revise' ? '독서록 고쳐 쓰기' : my ? '독서록 고치기' : '독서록 쓰기';
  $('glSub').textContent = `『${gBookTitle(a)}』 ${a.week}주차 · ${a.from_page}~${a.to_page}쪽`;
  const key = 'glDraft:' + a.id, saved = store.get(key, null);
  const body = glDraftBody ?? saved?.body ?? my?.body ?? '', title = saved?.title ?? my?.title ?? '';
  glDraftBody = null;
  box.innerHTML = `<div class="gform2">
    ${my?.status === 'revise' && my.summary ? `<div class="gban warm" style="margin-bottom:8px"><span><b>${esc(g.owner_nick || KINDS[g.kind].lead)}</b> ${esc(my.summary)}</span></div>` : ''}
    <input class="inp" id="glTitle" maxlength="80" placeholder="제목" value="${esc(title)}" style="width:100%">
    <textarea class="inp gltext" id="glText" maxlength="6000" placeholder="읽고 느낀 점, 질문 보드에서 나눈 이야기, 내 생각이 바뀐 점을 적어 보세요">${esc(body)}</textarea>
    <div class="glcnt"><span id="glCnt"></span>${d.qs.some(q => q.user_id === sbUser.id) ? '<button type="button" class="lk2 strong" id="glQ">내 질문 넣기</button>' : ''}</div>
    ${(a.no_paste ?? g.kind === 'class') ? `<p class="gsub" style="margin:0 0 8px">✍️ 이 ${g.kind === 'class' ? '숙제' : '모임'}는 붙여넣기를 할 수 없어요. 직접 써 주세요.</p>` : ''}
    <button class="sbtn gfull" id="glGo">${my ? '다시 제출하기' : '제출하기'}</button>
    <p class="gsub" style="margin:8px 0 0;text-align:center">${g.kind === 'class' ? `${esc(g.owner_nick || '선생님')} 선생님만 볼 수 있어요.` : `${esc(g.owner_nick || '모임장')}님만 볼 수 있어요.`}</p></div>`;
  const cnt = () => { const n = logCount(a, $('glText').value); $('glCnt').innerHTML = need ? `<b style="color:${n >= need ? 'var(--acc)' : '#B45309'}">${n}</b> / ${need}자 (${a.log_space ? '공백 포함' : '공백 빼고'})` : `${n}자`; };
  cnt();
  if (a.no_paste ?? g.kind === 'class') glNoPaste();
  const save = () => store.set(key, { title: $('glTitle').value, body: $('glText').value });
  $('glText').addEventListener('input', () => { cnt(); save(); }); $('glTitle').addEventListener('input', save);
}
$('glBody').addEventListener('click', async e => {
  const d = gData(), a = d?.a; if (!a) return;
  if (e.target.closest('#glQ')){ const t = $('glText'); const qs = d.qs.filter(q => q.user_id === sbUser.id).map(q => `${q.page ? `(p.${q.page}) ` : ''}${q.body}`).join('\n');
    t.setRangeText(`\n[내가 남긴 질문]\n${qs}\n`, t.selectionStart, t.selectionEnd, 'end'); t.dataset.allow = 1; t.dispatchEvent(new Event('input')); t.focus(); return; }
  if (e.target.closest('#glGo')){
    const title = $('glTitle').value.trim(), body = $('glText').value.trim(), n = logCount(a, body);
    if (!body) return toast('본문을 써 주세요');
    if (a.log_len && n < a.log_len) return toast(`${a.log_len}자 이상 써 주세요 (${a.log_space ? '공백 포함' : '공백 빼고'} 지금 ${n}자)`);
    const my = gMyLog(d), btn = e.target.closest('#glGo'); btn.disabled = true;
    const r = my ? await sb.from('reading_logs').update({ title: title || null, body, status: 'wait' }).eq('id', my.id).select('*').single()
      : await sb.from('reading_logs').insert({ assignment_id: a.id, group_id: a.group_id, title: title || null, body }).select('*').single();
    btn.disabled = false;
    if (r.error) return toast('제출하지 못했어요: ' + r.error.message);
    d.logs = [r.data, ...d.logs.filter(l => l.id !== r.data.id)]; store.set('glDraft:' + a.id, null);
    toast('제출했어요! 첨삭이 오면 알려드려요'); location.hash = 'groups';
  }
});

/* 첨삭 (교사) · 돌아온 독서록 (학생) */
let gcLog = '', gcActive = -1, gcApplied = false, gcEdit = null;
const NOTE_K = { good: ['칭찬', '#FDE9A8', '#B07A06', '#FFF8E1'], think: ['생각 더하기', '#DDE7FA', '#2A56C6', '#F1F5FD'], edit: ['고침 → 제안', '#FADBD8', '#C0392B', '#FDF1F0'] };
function gcFind(){ for (const d of Object.values(grp.d)) { const l = d?.logs?.find(x => x.id === gcLog); if (l) return { d, l }; } return {}; }
/* AI 첨삭 초안 (15_ai_correct.sql): 서버가 Claude에 보내고, 교사는 받은 초안을 확인·수정해서 돌려줘요 */
let aiOn = null; const aiState = {};
async function aiCheck(){ if (aiOn !== null || !sbUser) return; aiOn = false; const { data, error } = await sb.rpc('ai_status'); aiOn = !error && !!data; if (view === 'gcorr') renderGCorr(); }
function aiApply(l, draft){
  const E = gcEdit, add = [];
  for (const n of draft?.notes || []){
    const q = String(n.quote || ''); if (!q || !['good', 'think', 'edit'].includes(n.kind)) continue;
    let i = -1, from = 0;
    while ((i = l.body.indexOf(q, from)) >= 0){ const e = i + q.length; if (![...E.notes, ...add].some(x => i < x.e && e > x.s)) break; from = i + 1; }
    if (i < 0) continue;   // 본문에 없는 구절은 버려요
    add.push({ s: i, e: i + q.length, k: n.kind, t: String(n.comment || ''), ...(n.kind === 'edit' ? { ins: String(n.suggestion || '') } : {}), ai: true });
  }
  E.notes.push(...add); if (!E.summary && draft?.summary) E.summary = draft.summary; if (!E.grade && draft?.grade) E.grade = draft.grade;
  E.aiN = add.length; E.aiApplied = true;
}
async function aiPoll(l, tries = 0){
  const { data, error } = await sb.rpc('ai_correct_get', { p_log: l.id });
  if (gcLog !== l.id) return;
  if (error){ aiState[l.id] = { status: 'error', error: error.message }; return drawAiBar(l); }
  if (data.status === 'pending' && tries < 70){ aiState[l.id] = { status: 'pending' }; drawAiBar(l); return setTimeout(() => aiPoll(l, tries + 1), 3000); }
  if (data.status === 'done'){ aiState[l.id] = { status: 'done' }; if (gcEdit && !gcEdit.aiApplied){ aiApply(l, data.draft); return renderGCorr(); } }
  else aiState[l.id] = data.status === 'error' ? { status: 'error', error: data.error } : data.status === 'pending' ? { status: 'error', error: '응답이 오래 걸려요. 잠시 뒤 다시 열어 주세요' } : { status: 'none' };
  drawAiBar(l);
}
async function aiRun(l, force){
  if (!store.get('aiConsent', false)) return sheet(`<h3>AI 첨삭 초안</h3><p class="gsub" style="margin:0 0 8px;line-height:1.7">학생의 독서록 본문이 꽂다 서버를 거쳐 <b>Anthropic의 Claude</b>로 보내져 첨삭 초안을 만들어요. Anthropic API는 보낸 내용을 모델 학습에 쓰지 않아요.</p><p class="gsub" style="margin:0 0 16px;line-height:1.7">AI 초안은 <b>선생님만</b> 보고, 확인·수정해서 돌려줄 때만 학생에게 보여요. 잘못된 지적이 있을 수 있으니 꼭 확인해 주세요.</p><div class="acts"><button class="sbtn ghostb" data-x>취소</button><button class="sbtn" id="aiOk">동의하고 받기</button></div>`,
    s => s.querySelector('#aiOk').addEventListener('click', () => { store.set('aiConsent', true); closeSheet(); aiRun(l, force); }));
  if (force && gcEdit){ gcEdit.notes = gcEdit.notes.filter(n => !n.ai); gcEdit.aiApplied = false; gcActive = -1; renderGCorr(); }
  aiState[l.id] = { status: 'pending' }; drawAiBar(l);
  const { error } = await sb.rpc('ai_correct_start', { p_log: l.id, p_force: !!force });
  if (error){ aiState[l.id] = { status: 'error', error: error.message.replace(/^.*?:\s*/, '') }; return drawAiBar(l); }
  aiPoll(l);
}
function drawAiBar(l){
  const el = $('gcAi'); if (!el) return;
  const st = aiState[l.id]?.status || 'none';
  if (!aiOn){ el.innerHTML = ''; return; }
  el.innerHTML = st === 'pending' ? `<div class="gc-ai"><span class="spin" aria-hidden="true"></span><span>AI가 독서록을 읽고 있어요… <small>보통 20~40초</small></span></div>`
    : st === 'checking' ? ''
    : st === 'error' ? `<div class="gc-ai err"><span>AI 초안을 받지 못했어요 · ${esc(aiState[l.id].error || '')}</span><button type="button" data-ai="retry">다시 시도</button></div>`
    : gcEdit?.aiApplied ? `<div class="gc-ai ok"><span>✨ AI 초안 ${gcEdit.aiN}개를 넣었어요. <b>확인하고 고치거나 지운 뒤</b> 돌려주세요.</span><button type="button" data-ai="redo">다시 받기</button></div>`
    : `<div class="gc-ai"><span>✨ <b>AI 첨삭 초안</b> · 칭찬·생각 더하기·고침을 먼저 제안해요</span><button type="button" data-ai="go">초안 받기</button></div>`;
}
function renderGCorr(){
  const box = $('gcBody2'); if (!sbUser) return gNeedLogin(box);
  const { d, l } = gcFind(); if (!l){ location.replace('#groups'); return; }
  const g = grp.list.find(x => x.id === l.group_id), a = d.assigns.find(x => x.id === l.assignment_id), teach = isLead(g) && l.user_id !== sbUser.id;
  if (!teach && l.returned_at){ const k = 'glv:' + l.id + ':' + l.returned_at; if (!seenA[k]){ seenA[k] = Date.now(); for (const x of gAlerts) if (x.k === 'gl:' + l.id + ':' + l.returned_at) seenA[x.k] = Date.now(); saveSeen(); updateReqDot(); } }
  if (!gcEdit || gcEdit.id !== l.id) gcEdit = { id: l.id, notes: structuredClone(l.notes || []), grade: l.grade || '', summary: l.summary || '', revise: l.status === 'revise' };
  const E = gcEdit, K = KINDS[g.kind];
  $('gcHead').textContent = teach ? '독서록 첨삭' : '돌아온 독서록';
  const waitN = d.logs.filter(x => x.assignment_id === l.assignment_id && x.status === 'wait').length;
  $('gcSub').textContent = teach ? `${g.name} · ${a?.week || ''}주차 · 첨삭 대기 ${waitN}편` : l.returned_at ? `${g.owner_nick || K.lead}님이 ${shortDate(l.returned_at)} 첨삭했어요` : '첨삭을 기다리고 있어요';
  $('gcRole').textContent = teach ? K.lead : K.mem; $('gcRole').className = 'rolebdg' + (teach ? ' t' : '');
  const showNotes = teach || l.status !== 'wait';
  const notes = (showNotes ? E.notes : []).map((n, i) => ({ ...n, i })).sort((x, y) => x.s - y.s);
  const body = l.body; let html = '', pos = 0;
  for (const n of notes){
    if (n.s < pos || n.e > body.length || n.e <= n.s) continue;
    html += esc(body.slice(pos, n.s));
    const seg = esc(body.slice(n.s, n.e)), k = NOTE_K[n.k] || NOTE_K.good;
    if (n.k === 'edit') html += gcApplied && !teach ? `<span class="gc-ok">${esc(n.ins || '')}</span>` : `<span role="button" tabindex="0" class="gc-edit" data-gn="${n.i}"><s>${seg}</s><ins data-ins>${esc(n.ins || '')}</ins></span>`;
    else html += `<span role="button" tabindex="0" class="gc-mark" data-gn="${n.i}" style="background:${k[1]};border-bottom:2px solid ${gcActive === n.i ? k[2] : k[2] + '66'}">${seg}<sup data-ins>${notes.indexOf(n) + 1}</sup></span>`;
    pos = n.e;
  }
  html += esc(body.slice(pos));
  const act = E.notes[gcActive], ak = act && NOTE_K[act.k];
  box.innerHTML = (teach && l.status === 'wait' ? '<div id="gcAi"></div>' : '') + `<article class="gc-doc"><h2>${esc(l.title || '제목 없음')}</h2><small>『${esc(gBookTitle(a))}』 ${a ? `${a.from_page}~${a.to_page}쪽 · ` : ''}${esc(l.user_id === sbUser.id ? '나' : nickOf(l.user_id))} · ${shortDate(l.submitted_at)} 제출 · ${body.replace(/\s/g, '').length}자${l.revision > 1 ? ` · ${l.revision}차` : ''}</small>
    ${showNotes ? `<div class="gc-legend"><span><i style="background:${NOTE_K.good[1]}"></i>칭찬</span><span><i style="background:${NOTE_K.think[1]}"></i>생각 더하기</span><span><i class="ed"></i>고침 → 제안</span></div>` : ''}
    <div class="gc-body" id="gcText">${html}</div></article>
    ${act ? `<div class="gc-note" style="border-left-color:${ak[2]};background:${ak[3]}"><b>${ak[0]}${teach && act.ai ? ' <span class="aitag">AI 제안</span>' : ''}</b>${act.k === 'edit' ? `<p><s>${esc(body.slice(act.s, act.e))}</s> → <ins>${esc(act.ins || '')}</ins></p>` : ''}${act.t ? `<p>${esc(act.t)}</p>` : ''}${teach ? `<div class="gc-nact"><button type="button" class="lnk" data-gcedit="${gcActive}">고치기</button><button type="button" class="lnk del" data-gcdel="${gcActive}">이 표시 지우기</button></div>` : ''}</div>` : ''}
    ${showNotes || teach ? `<div class="gc-sum"><div class="h"><b>총평</b>${E.grade ? `<span class="stamp">${esc(E.grade)}</span>` : ''}</div>
      ${teach ? `<textarea class="inp" id="gcSum" maxlength="1000" placeholder="잘한 점과 다음에 더 해볼 점을 적어 주세요">${esc(E.summary)}</textarea>
        <div class="gc-grades"><span>도장</span>${['참 잘했어요', '잘했어요', '다시 써요'].map(x => `<button type="button" data-gcg="${x}" aria-pressed="${E.grade === x}">${x}</button>`).join('')}</div>` : `<p>${esc(E.summary || '총평이 아직 없어요.')}</p>`}</div>` : ''}
    ${!teach && l.status === 'wait' ? `<p class="gsub" style="text-align:center">제출했어요. ${esc(g.owner_nick || K.lead)}님이 첨삭하면 알려드려요.</p>` : ''}`;
  if (teach && l.status === 'wait'){ aiCheck(); if (aiOn && !aiState[l.id]){ aiState[l.id] = { status: 'checking' }; aiPoll(l); } drawAiBar(l); }
  const dock = $('gcDock');
  if (teach) dock.innerHTML = `<p class="gc-tip">본문을 길게 눌러 고른 뒤, 아래에서 표시를 골라요</p><div class="gc-tools"><button type="button" data-gck="good">칭찬</button><button type="button" data-gck="think">생각 더하기</button><button type="button" data-gck="edit">고침</button></div>
    <div class="gc-acts"><button type="button" class="sbtn ghostb" id="gcRev" aria-pressed="${E.revise}">${E.revise ? '고쳐 오기 ✓' : '고쳐 오기 요청'}</button><button type="button" class="sbtn" id="gcSend">${E.revise ? '돌려주기 (재제출)' : '첨삭 완료 · 돌려주기'}</button></div>`;
  else if (l.status !== 'wait') dock.innerHTML = `${notes.some(n => n.k === 'edit') ? `<p class="gc-tip">빨간 줄은 ${esc(g.owner_nick || K.lead)}님이 제안한 고침이에요. <b>제안 반영</b>을 누르면 초록 글자로 바뀌어요.</p>` : ''}<div class="gc-acts">${notes.some(n => n.k === 'edit') ? `<button type="button" class="sbtn ghostb" id="gcApply">${gcApplied ? '원래대로' : '제안 반영'}</button>` : ''}${l.status === 'revise' ? '<button type="button" class="sbtn" id="gcRedo">고쳐서 다시 내기</button>' : '<a class="sbtn ghostb" href="#groups" style="display:flex;align-items:center;justify-content:center;flex:1">모임·수업으로</a>'}</div>`;
  else dock.innerHTML = `<div class="gc-acts"><button type="button" class="sbtn ghostb" id="gcRedo">고치기</button></div>`;
}
function gcSelection(){   // 본문에서 고른 글자 범위 (제안 글자 등 표시는 빼고 셈)
  const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return null;
  const r = s.getRangeAt(0), root = $('gcText'); if (!root || !root.contains(r.startContainer) || !root.contains(r.endContainer)) return null;
  const off = (node, o) => { let n = 0; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let t; while ((t = w.nextNode())){ if (t.parentElement.closest('[data-ins]')) { if (t === node) return n; continue; } if (t === node) return n + o; n += t.nodeValue.length; } return n; };
  let a = off(r.startContainer, r.startOffset), b = off(r.endContainer, r.endOffset); if (a > b) [a, b] = [b, a];
  return b > a ? { s: a, e: b } : null;
}
let gcSel = null;
document.addEventListener('selectionchange', () => { if (view === 'gcorr'){ const x = gcSelection(); if (x) gcSel = x; } });
$('gcBody2').addEventListener('click', e => {
  const m = e.target.closest('[data-gn]'); if (m){ gcActive = gcActive === +m.dataset.gn ? -1 : +m.dataset.gn; renderGCorr(); return; }
  const g = e.target.closest('[data-gcg]'); if (g){ gcEdit.grade = gcEdit.grade === g.dataset.gcg ? '' : g.dataset.gcg; renderGCorr(); return; }
  const dl = e.target.closest('[data-gcdel]'); if (dl){ gcEdit.notes.splice(+dl.dataset.gcdel, 1); gcActive = -1; renderGCorr(); }
  const ai = e.target.closest('[data-ai]'); if (ai){ const { l } = gcFind(); if (l) aiRun(l, ai.dataset.ai !== 'go'); return; }
  const ed = e.target.closest('[data-gcedit]');
  if (ed){ const n = gcEdit.notes[+ed.dataset.gcedit]; if (!n) return;
    sheet(`<h3>${NOTE_K[n.k][0]} 고치기</h3>${n.k === 'edit' ? `<input class="inp" id="gneIns" value="${esc(n.ins || '')}" placeholder="고쳐 쓴 표현" style="width:100%;margin-bottom:8px">` : ''}<textarea class="inp" id="gneT" maxlength="400" style="width:100%;min-height:90px;padding:16px">${esc(n.t || '')}</textarea><div class="acts"><button class="sbtn ghostb" data-x>취소</button><button class="sbtn" id="gneGo">저장</button></div>`,
      s => s.querySelector('#gneGo').addEventListener('click', () => { n.t = s.querySelector('#gneT').value.trim(); if (n.k === 'edit') n.ins = s.querySelector('#gneIns').value; delete n.ai; closeSheet(); renderGCorr(); })); }
});
$('gcBody2').addEventListener('input', e => { if (e.target.id === 'gcSum') gcEdit.summary = e.target.value; });
$('gcDock').addEventListener('pointerdown', e => { if (e.target.closest('[data-gck]')) e.preventDefault(); });
$('gcDock').addEventListener('click', async e => {
  const { d, l } = gcFind(); if (!l) return;
  const kb = e.target.closest('[data-gck]');
  if (kb){ const sel = gcSelection() || gcSel; if (!sel) return toast('먼저 본문에서 표시할 부분을 길게 눌러 골라주세요');
    if (gcEdit.notes.some(n => sel.s < n.e && sel.e > n.s)) return toast('이미 표시한 부분과 겹쳐요. 다른 부분을 골라주세요');
    const k = kb.dataset.gck, picked = l.body.slice(sel.s, sel.e);
    return sheet(`<h3>${NOTE_K[k][0]}</h3><p class="gsub" style="margin:0 0 8px">“${esc(picked.slice(0, 80))}${picked.length > 80 ? '…' : ''}”</p>
      ${k === 'edit' ? `<input class="inp" id="gnIns" placeholder="이렇게 고쳐 보면 어때요?" value="${esc(picked)}" style="width:100%;margin-bottom:8px">` : ''}
      <textarea class="inp" id="gnT" maxlength="400" placeholder="${k === 'good' ? '어떤 점이 좋았는지' : k === 'think' ? '더 생각해 볼 점' : '왜 고치면 좋은지 (선택)'}" style="width:100%;min-height:90px;padding:16px"></textarea>
      <div class="acts"><button class="sbtn ghostb" data-x>취소</button><button class="sbtn" id="gnGo">달기</button></div>`, s => {
      (s.querySelector('#gnIns') || s.querySelector('#gnT')).focus();
      s.querySelector('#gnGo').addEventListener('click', () => { const t = s.querySelector('#gnT').value.trim(), ins = s.querySelector('#gnIns')?.value ?? undefined;
        if (k !== 'edit' && !t) return toast('내용을 적어주세요');
        gcEdit.notes.push({ s: sel.s, e: sel.e, k, t, ...(k === 'edit' ? { ins } : {}) }); gcActive = gcEdit.notes.length - 1; gcSel = null; getSelection().removeAllRanges(); closeSheet(); renderGCorr(); });
    }); }
  if (e.target.closest('#gcRev')){ gcEdit.revise = !gcEdit.revise; renderGCorr(); return; }
  if (e.target.closest('#gcSend')){
    const E = gcEdit, btn = e.target.closest('#gcSend'); btn.disabled = true;
    const { data, error } = await sb.from('reading_logs').update({ notes: E.notes.map(({ ai, ...n }) => n), grade: E.grade || null, summary: E.summary.trim() || null, status: E.revise ? 'revise' : 'done', returned_at: new Date().toISOString() }).eq('id', l.id).select('*').single();
    btn.disabled = false;
    if (error) return toast('돌려주지 못했어요: ' + error.message);
    Object.assign(l, data); gcEdit = null; gcActive = -1;
    const next = d.logs.find(x => x.assignment_id === l.assignment_id && x.status === 'wait' && x.id !== l.id);
    toast(next ? '돌려줬어요 · 다음 글을 열었어요' : '돌려줬어요'); if (next){ gcLog = next.id; renderGCorr(); window.scrollTo(0, 0); } else location.hash = 'groups';
    return; }
  if (e.target.closest('#gcApply')){ gcApplied = !gcApplied; renderGCorr(); return; }
  if (e.target.closest('#gcRedo')){
    let body = l.body; if (l.status === 'revise' || gcApplied){ const ed = (l.notes || []).filter(n => n.k === 'edit').sort((x, y) => y.s - x.s); for (const n of ed) body = body.slice(0, n.s) + (n.ins ?? '') + body.slice(n.e); }
    glDraftBody = body; store.set('glDraft:' + l.assignment_id, null); grp.sel = l.group_id; location.hash = 'glog';
  }
});

/* ---------- 이 책 사기: 새 책(서점 · 제휴 링크) + 꽂다 공식 중고 ---------- */
const STORES = [['aladin', '알라딘', 'https://www.aladin.co.kr/search/wsearchresult.aspx?SearchTarget=Book&SearchWord={isbn}'], ['yes24', '예스24', 'https://www.yes24.com/Product/Search?domain=BOOK&query={isbn}'], ['kyobo', '교보문고', 'https://search.kyobobook.co.kr/search?keyword={isbn}']];
const storeUrl = (k, base, isbn) => (AFFIL[k] || base).replace('{isbn}', encodeURIComponent(isbn));
const REFUND = '받은 날부터 7일 안에 반품할 수 있어요. 책 상태가 설명과 다르면 왕복 배송비는 꽂다가, 단순 변심이면 구매자가 부담해요. 만 19세 미만은 보호자(법정대리인)의 동의를 받고 결제해 주세요. 동의 없이 결제했다면 본인이나 보호자가 취소할 수 있어요.';
const shopLine = () => SHOP.name ? `${esc(SHOP.name)} · 대표 ${esc(SHOP.ceo)} · 사업자등록번호 ${esc(SHOP.bizNo)}${SHOP.mailOrderNo ? ' · 통신판매업 ' + esc(SHOP.mailOrderNo) : ''}` : '꽂다 공식 판매 · 사업자 정보 준비 중';
function drawBizFoot(){
  const parts = [`상호 ${esc(SHOP.name)}`, `대표 ${esc(SHOP.ceo)}`, `사업자등록번호 ${esc(SHOP.bizNo)}`, SHOP.mailOrderNo && `통신판매업 ${esc(SHOP.mailOrderNo)}`, SHOP.addr && `주소 ${esc(SHOP.addr)}`, SHOP.tel && `전화 ${esc(SHOP.tel)}`, SHOP.email && `이메일 ${esc(SHOP.email)}`].filter(Boolean);
  const html = `<nav aria-label="약관과 정책"><a href="terms.html" target="_blank" rel="noopener">이용약관</a><a href="privacy.html" target="_blank" rel="noopener"><b>개인정보처리방침</b></a><a href="refund.html" target="_blank" rel="noopener">교환·환불 정책</a></nav><p>${parts.join(' · ')}</p><p>꽂다는 회원 간 중고 거래에서 통신판매중개자이며 거래 당사자가 아니에요. 회원이 올린 상품 정보와 거래 책임은 판매 회원에게 있어요.</p>`;
  document.querySelectorAll('[data-bizfoot]').forEach(el => el.innerHTML = html);
}
drawBizFoot();
function shopSheet(){
  const rows = [['상호', SHOP.name], ['대표자', SHOP.ceo], ['사업자등록번호', SHOP.bizNo], ['통신판매업 신고번호', SHOP.mailOrderNo], ['주소', SHOP.addr], ['전화', SHOP.tel], ['이메일', SHOP.email]];
  sheet(`<h3>사업자 정보</h3>${SHOP.name ? `<div class="kv">${rows.filter(r => r[1]).map(([k, v]) => `<span>${k}</span><span style="color:var(--ink)">${esc(v)}</span>`).join('')}</div>` : '<p style="margin:0;color:var(--mute)">사업자 정보를 준비하고 있어요.</p>'}
    <p class="refund">${REFUND} <a href="refund.html" target="_blank" rel="noopener" style="color:var(--acc);text-decoration:underline">교환·환불 정책 전문</a></p><div class="acts"><button class="sbtn ghostb" data-x>닫기</button></div>`);
}
async function officialFor(isbn){
  if (!sbUser || !isbn) return [];
  const { data, error } = await sb.from('listings').select('*').eq('isbn', isbn).eq('status', 'on').order('price').limit(20);
  if (error || !data?.length) return [];
  await loadProfiles(data.map(l => l.seller));
  return data.filter(l => isOff(l.seller));
}
async function buySheet(b){
  const offs = await officialFor(b.isbn), aff = STORES.some(([k]) => AFFIL[k]);
  const stores = aff ? STORES.filter(([k]) => AFFIL[k]) : STORES;
  sheet(`<h3 style="margin-bottom:8px">「${esc(b.title || '이 책')}」 사기</h3><small style="color:var(--mute)">${b.price ? '정가 ' + esc(b.price) : ''}</small>
    ${offs.length ? `<b style="display:block;margin:16px 0 8px;font-size:14px">꽂다 공식 중고 <small style="font-weight:400;color:var(--mute)">검수 완료 · 안전결제 · 7일 반품</small></b>
      <div class="fbooks" style="border-top:0">${offs.map(l => `<div data-off="${l.id}" style="cursor:pointer"><span>${COND[l.cond][0]} · ${esc(COND[l.cond][1])}<br><small>${[l.ship && '택배', l.meet && '직거래'].filter(Boolean).join(' · ')}</small></span><b style="color:var(--acc)">${wonN(l.price)}</b></div>`).join('')}</div>`
      : sbUser ? '<p style="margin:16px 0 0;font-size:13px;color:var(--mute)">지금은 꽂다 공식 중고 재고가 없어요.</p>' : ''}
    <b style="display:block;margin:16px 0 8px;font-size:14px">새 책 <small style="font-weight:400;color:var(--mute)">서점에서 사기</small></b>
    <div class="fbooks" style="border-top:0">${stores.map(([k, lb, base]) => `<a href="${esc(storeUrl(k, base, b.isbn))}" target="_blank" rel="noopener sponsored" style="display:flex;justify-content:space-between;align-items:center;min-height:48px;color:var(--ink)"><span>${lb}</span><small>›</small></a>`).join('')}</div>
    ${aff ? '<p style="margin:8px 0 0;font-size:12px;color:var(--mute)">이 링크는 제휴마케팅이 포함된 광고로, 구매하면 꽂다가 일정 커미션을 받을 수 있어요. 구매 가격은 같아요.</p>' : ''}
    <div class="acts"><button class="sbtn ghostb" data-x>닫기</button></div>`, s => s.addEventListener('click', e => {
      const o = e.target.closest('[data-off]'); if (!o) return;
      coId = o.dataset.off; coState = null; closeSheet(); location.hash = 'checkout';
    }));
}
$('res').addEventListener('click', e => { if (e.target.closest('#toBuy') && current) buySheet(current); });
$('res').addEventListener('click', e => {   // 책 소개 더보기 · 접기
  const m = e.target.closest('#descMore'); if (!m) return;
  const open = m.getAttribute('aria-expanded') !== 'true';
  $('resDesc').classList.toggle('clamp', !open); m.setAttribute('aria-expanded', String(open)); m.textContent = open ? '접기' : '더보기';
});
$('res').addEventListener('click', e => { if (e.target.closest('#doneWhen') && current){ const b = current; doneFixSheet([b], () => { if (current === b) renderResult(); }); } });

/* ---------- 시트 ---------- */
function sheet(html, init){ const o = $('sheet'), n = o.cloneNode(false); for (const k of Object.keys(n.dataset)) delete n.dataset[k]; o.replaceWith(n); n.innerHTML = html;   // 이전 시트의 data-* 표시도 남기지 않아요   // 새 시트마다 새 요소: 이전 시트의 클릭 처리가 남지 않게
  $('veil').classList.add('on'); if (!history.state?.sheet) history.pushState({ sheet: 1 }, ''); init?.($('sheet')); }   // 뒤로 가기는 시트만 닫아요
function closeSheet(byUser){
  if (!$('veil').classList.contains('on')) return;
  $('veil').classList.remove('on');
  if (byUser && history.state?.sheet) history.back();   // 사용자가 닫으면 시트용 기록 한 칸도 되돌려요 (코드가 닫고 다른 화면으로 갈 때는 그대로)
}
addEventListener('popstate', () => {
  $('jkBox')?.remove();
  if (!history.state?.sheet){ if ($('veil').classList.contains('on')) $('veil').classList.remove('on'); }
  else if (!$('veil').classList.contains('on')) history.back();   // 이미 닫힌 시트의 기록이면 한 칸 더 넘어가요
});
$('veil').addEventListener('click', e => { if (e.target === $('veil') || e.target.closest('[data-x]')) closeSheet(true); });
addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(true); });

/* ---------- 독서 목표 · 연속 출석 ----------
   앱을 연 날을 출석으로 세고, 7일 연속마다 '쉬는 날 책갈피'(하루 빠져도 연속 유지)를 1개 줘요(최대 2개).
   목표: 기간(3일·1주·2주·한 달)과 책을 고르면 남은 쪽수를 (기간-1)일에 나누고, 마지막 날은 독후감 쓰기예요.
   계정에 로그인하면 user_state 테이블(06_goals.sql)에 저장해 다른 기기와 맞춰요. 테이블이 없으면 이 기기에만 저장해요. */
const GOAL_DAYS = [[3, '3일'], [7, '1주일'], [14, '2주일'], [30, '한 달']];
const MILES = [[3, '새싹'], [7, '일주일'], [14, '2주'], [30, '한 달'], [50, '50일'], [100, '100일'], [200, '200일'], [365, '1년']];
const FLAME = '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 22c4 0 7-2.8 7-7 0-3.5-2.3-6.2-4-8-.3 2-1.3 3.4-2.6 4C12.9 8 11.6 4.6 9 2c.2 3.6-1.6 5.6-3 7.5C4.8 11 5 12.7 5 15c0 4.2 3 7 7 7z"/></svg>';
const MARK = (c = 'currentColor') => `<svg width="22" height="22" viewBox="0 0 24 24" fill="${c}" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg>`;
let gs = store.get('goal', null) || {}, gsT = 0, gsCloud = true, gsel = null;
function gsFix(){
  gs.att ||= {}; const a = gs.att;
  a.days ||= []; a.frozen ||= []; a.got ||= []; a.freezes = Math.max(0, Math.min(2, +a.freezes || 0)); a.best = +a.best || 0;
  gs.hist ||= []; gs.pref ||= { days: 7 };
  return gs;
}
gsFix();
const todayS = () => isoDate(today0());
const dOf = s => new Date(s + 'T00:00:00');
const dayDiff = (a, b) => Math.round((dOf(b) - dOf(a)) / 864e5);
function streakOf(a = gs.att){
  const real = new Set(a.days), fz = new Set(a.frozen);
  let d = today0(); if (!real.has(isoDate(d))) d = addDays(d, -1);
  let n = 0;
  for (;;){ const k = isoDate(d); if (real.has(k)) n++; else if (!fz.has(k)) break; d = addDays(d, -1); }
  return n;
}
function saveGoal(){
  gs.up = Date.now(); store.set('goal', gs);
  if (!sbUser || !gsCloud) return;
  clearTimeout(gsT);
  gsT = setTimeout(async () => {
    const { error } = await sb.from('user_state').upsert({ user_id: sbUser.id, data: gs, updated_at: new Date().toISOString() });
    if (error && /user_state|42P01|PGRST20/.test(error.message + error.code)) gsCloud = false;
  }, 1200);
}
async function loadGoalCloud(){
  if (!sbUser) return;
  const { data, error } = await sb.from('user_state').select('data').eq('user_id', sbUser.id).maybeSingle();
  if (error){ if (/user_state|42P01|PGRST20/.test(error.message + error.code)) gsCloud = false; return; }
  gsCloud = true;
  const r = data?.data;
  if (r){
    const a = gs.att, b = { days: [], frozen: [], got: [], ...(r.att || {}) }, newer = (r.up || 0) > (gs.up || 0);
    const uni = (x, y) => [...new Set([...x, ...y])].sort();
    gs.att = { days: uni(a.days, b.days).slice(-400), frozen: uni(a.frozen, b.frozen).slice(-400), got: [...new Set([...a.got, ...b.got])].sort((x, y) => x - y),
      best: Math.max(a.best, +b.best || 0), freezes: newer ? +b.freezes || 0 : a.freezes };
    const seen = new Set(), hist = [];
    for (const h of [...(r.hist || []), ...gs.hist]) if (!seen.has(h.id)){ seen.add(h.id); hist.push(h); }
    gs.hist = hist.sort((x, y) => (y.end > x.end) - (y.end < x.end)).slice(0, 100);
    if (newer){ gs.plan = r.plan || null; gs.pref = r.pref || gs.pref; }
    if (gs.plan && gs.hist.some(h => h.id === gs.plan.id)) gs.plan = null;
    gsFix();
  }
  checkin(true); saveGoal();
  if (view === 'home') renderHome(); else if (view === 'goal') renderGoal();
}
function checkin(quiet){
  if (!profile) return;
  const a = gsFix().att, t = todayS();
  if (a.days.includes(t)) return;
  let msg = '';
  const last = a.days[a.days.length - 1];
  if (last){
    const miss = dayDiff(last, t) - 1;
    if (miss > 0 && miss <= a.freezes){
      for (let i = 1; i <= miss; i++) a.frozen.push(isoDate(addDays(dOf(last), i)));
      a.freezes -= miss; msg = `쉬는 날 책갈피 ${miss}개로 연속 기록을 지켰어요`;
    }
  }
  a.days.push(t); a.days = a.days.sort().slice(-400); a.frozen = a.frozen.filter(d => dayDiff(d, t) < 400);
  const s = streakOf(a); a.best = Math.max(a.best, s);
  if (s % 7 === 0 && a.freezes < 2){ a.freezes++; msg = `${s}일 연속! 쉬는 날 책갈피를 1개 받았어요`; }
  const m = MILES.find(([n]) => n === s && !a.got.includes(n));
  if (m){ a.got.push(m[0]); msg = `${s}일 연속 출석! '${m[1]} 책갈피'를 받았어요`; }
  saveGoal();
  if (!quiet) toast(msg || (s > 1 ? `${s}일째 연속으로 들렀어요` : '오늘도 와줘서 반가워요'));
}

const curPlan = () => gs.plan || null;
const makeEnds = (from, to, n) => Array.from({ length: n }, (_, i) => Math.round(from + (to - from) * (i + 1) / n));
// 목표 책: 서재에 있으면 서재 책, 없으면(빌린 책·검색한 책) 목표 안에 저장한 책
const planBook = p => p ? findBook(p.isbn) || p.book || null : null;
function planState(p){
  const b = planBook(p), i = dayDiff(p.start, todayS()), n = p.days - 1;
  const cur = b?.pages ? curPage(b) : 0, total = b?.pages || p.total;
  const base = { b, i, n, cur, total, finished: cur >= total };
  if (i < n){
    const from = i ? p.ends[i - 1] : p.from, to = p.ends[i];
    return { ...base, kind: 'read', from, to, behind: i > 0 && cur < from ? from - cur : 0, doneToday: cur >= to };
  }
  return { ...base, kind: i === n ? 'review' : 'late' };
}
function startPlan(b, days, from, tag){
  const inLib = findBook(b.isbn) === b;
  if (inLib){ b.status = 'reading'; b.page = from; b.progress = Math.round(from / b.pages * 100); b.touched = Date.now(); saveLib(); }
  gs.plan = { id: Date.now().toString(36), isbn: b.isbn, title: b.title, days, start: todayS(), from, total: b.pages, ends: makeEnds(from, b.pages, days - 1), log: {},
    ...(inLib ? {} : { book: { isbn: b.isbn, title: b.title, authors: b.authors || [], publisher: b.publisher || '', cover: b.cover || '', pages: b.pages, page: from, status: 'reading', tag: tag || '' } }) };
  gs.pref = { days }; saveGoal();
}
function rebase(p, days){   // 오늘부터 남은 쪽수를 남은 읽기 날에 다시 나눠요. 지난 날은 실제로 읽은 데까지로 맞춰요
  const st = planState(p), i = Math.max(0, st.i), cur = st.cur, total = st.b?.pages || p.total;
  const past = Array.from({ length: i }, (_, k) => Math.min(p.ends[k] ?? cur, cur));
  p.days = days; p.total = total;
  const left = days - 1 - i;
  p.ends = [...past, ...makeEnds(cur, total, left)]; saveGoal();
  return { left, per: Math.ceil((total - cur) / left) };
}
function replan(){
  const p = curPlan(); if (!p) return;
  const st = planState(p); if (!st.b?.pages) return;
  if (st.n - Math.max(0, st.i) <= 0) return extendPlan(3);
  const { left, per } = rebase(p, p.days);
  toast(`남은 ${left}일에 다시 나눴어요 · 하루 약 ${per}쪽`);
}
function extendPlan(k = 3){
  const p = curPlan(); if (!p) return;
  const st = planState(p);
  rebase(p, Math.max(st.i + k + 1, p.days + k));
  toast(`${k}일 늘렸어요 · ${fmtD(addDays(dOf(p.start), p.days - 1))}까지`);
}
function setPlanPage(n){
  const p = curPlan(), b = planBook(p); if (!b?.pages) return;
  b.page = Math.max(0, Math.min(b.pages, n)); b.progress = Math.round(b.page / b.pages * 100); b.touched = Date.now();
  if (b.page >= b.pages && b.status !== 'done'){ b.status = 'done'; toast('끝까지 읽었어요! 이제 독후감만 남았어요'); }
  if (findBook(p.isbn) === b) saveLib(); (p.log ||= {})[todayS()] = b.page; saveGoal();
}
function planPageSheet(){
  const p = curPlan(), b = planBook(p); if (!b?.pages) return;
  sheet(`<h3>몇 쪽까지 읽었나요?</h3><form class="inrow" id="gpForm"><input class="inp" id="gpIn" inputmode="numeric" value="${curPage(b)}" aria-label="읽은 쪽수"><button class="sbtn">확인</button></form><p style="margin:8px 0 0;color:var(--mute);font-size:13px">전체 ${b.pages}쪽</p>`, s => {
    const i = s.querySelector('#gpIn'); i.select();
    s.querySelector('#gpForm').addEventListener('submit', e => { e.preventDefault(); const n = parseInt(i.value, 10); if (isNaN(n)) return; setPlanPage(n); closeSheet(); goalRefresh(); });
  });
}
function writeForPlan(){
  const p = curPlan(), b = planBook(p); if (!p) return;
  const d = reviews.find(r => r.isbn === p.isbn && r.status === 'draft');
  if (d) draft = structuredClone(d);
  else { draft = newDraft(); const bk = b || { title: p.title, isbn: p.isbn }; draft.isbn = p.isbn; draft.book = pickBook(bk); }
  draftDirty = false; location.hash = 'rwrite';
}
function goalReviewDone(r){
  const p = curPlan(); if (!p || r.isbn !== p.isbn || r.status !== 'pub') return '';
  const i = dayDiff(p.start, todayS()), onTime = i <= p.days - 1;
  gs.hist.unshift({ id: p.id, isbn: p.isbn, title: p.title, days: p.days, start: p.start, end: todayS(), onTime });
  gs.plan = null; saveGoal();
  const b = findBook(p.isbn); if (b && b.status !== 'done'){ b.status = 'done'; if (b.pages){ b.page = b.pages; b.progress = 100; } saveLib(); }
  return onTime ? `목표 달성! ${gs.hist.length}번째 완독 스탬프를 받았어요` : '조금 늦었지만 목표를 끝냈어요! 완독 스탬프를 받았어요';
}
function stopPlan(){
  sheet(`<h3>이 목표를 그만둘까요?</h3><p style="margin:0;color:var(--mute);font-size:14px">읽은 쪽수는 서재에 그대로 남아요.</p><div class="acts"><button class="sbtn ghostb" data-x>계속하기</button><button class="sbtn" id="gStop" style="background:#C0392B">그만두기</button></div>`,
    s => s.querySelector('#gStop').addEventListener('click', () => { gs.plan = null; saveGoal(); closeSheet(); toast('목표를 내려놨어요. 언제든 다시 세워요'); goalRefresh(); }));
}
const goalRefresh = () => { if (view === 'home') renderHome(); else if (view === 'goal') renderGoal(); if ($('goalPop')) $('goalPop').innerHTML = goalCardHTML(); };
function goalPopup(){
  sheet(`<button class="sheet-x" data-x aria-label="닫기"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button><div class="gcard gpop" id="goalPop">${goalCardHTML()}</div>`);
}
const gMini = b => `<span class="gmini" style="background:${palOf(b || {})[0]}">${b?.cover ? `<img src="${esc(b.cover)}" alt="" referrerpolicy="no-referrer">` : ''}</span>`;
const gBar = (cur, to, total) => `<span class="gbar" aria-hidden="true"><i style="width:${Math.min(100, cur / total * 100)}%"></i><em style="left:${Math.min(100, cur / total * 100)}%;width:${Math.max(0, Math.min(100, (to - cur) / total * 100))}%"></em></span>`;

function goalCardHTML(){
  const s = streakOf(), head = `<div class="ghead"><b>오늘의 독서</b><a class="streak" href="#goal">${FLAME}${s ? `${s}일 연속` : '출석'}</a></div>`;
  const p = curPlan();
  if (!p) return `${head}<p class="gsub" style="margin:0 0 16px">목표를 세우면 매일 읽을 쪽수를 나눠 드려요. 마지막 날엔 독후감으로 마무리해요.</p><a class="sbtn gfull" href="#goal">목표 세우기 · 1주일에 한 권</a>`;
  const st = planState(p), b = st.b || { title: p.title, isbn: p.isbn }, dl = `D${Math.min(st.i + 1, p.days)}/${p.days}`;
  let body = '';
  if (st.kind === 'read' && !st.finished){
    body = `<div class="gbook">${gMini(b)}<div style="flex:1"><span class="gsub">${dl} · ${esc(p.title)}</span>
      <div class="gtask">${st.doneToday ? '<span class="gok">오늘 분량 끝!</span>' : `오늘 ${st.from + 1}~${st.to}쪽 읽기`}</div>
      ${gBar(st.cur, st.to, st.total)}<span class="gsub">${st.cur} / ${st.total}쪽${st.doneToday && p.ends[st.i + 1] ? ` · 내일은 ${p.ends[st.i + 1]}쪽까지` : ''}</span></div></div>
      ${st.behind ? `<div class="gnote"><span>어제까지 ${st.behind}쪽 밀렸어요</span><button data-g="replan">남은 날에 다시 나누기</button></div>` : ''}
      <div class="gacts"><button class="sbtn ghostb" data-g="page">쪽수 기록</button>${st.doneToday ? '' : '<button class="sbtn" data-g="today">오늘 분량 완료</button>'}</div>`;
  } else if (st.kind === 'late'){
    body = `<div class="gbook">${gMini(b)}<div style="flex:1"><span class="gsub">${esc(p.title)}</span><div class="gtask">목표 기간이 ${st.i - st.n}일 지났어요</div></div></div>
      <div class="gacts"><button class="sbtn ghostb" data-g="extend">3일 늘리기</button><button class="sbtn" data-g="write">독후감 쓰고 마치기</button></div>`;
  } else {
    body = `<div class="gbook">${gMini(b)}<div style="flex:1"><span class="gsub">${st.kind === 'review' ? `${dl} · 마지막 날` : `${dl} · 다 읽었어요`}</span><div class="gtask">독후감 쓰기</div><span class="gsub">${esc(p.title)}${josa(p.title, '을', '를')} 읽고 느낀 점을 남기면 목표 달성이에요</span></div></div>
      <div class="gacts"><button class="sbtn" data-g="write">독후감 쓰러 가기</button></div>`;
  }
  return head + body;
}
function goalAct(k){
  const p = curPlan(), st = p && planState(p);
  if (k === 'page') return planPageSheet();
  if (k === 'today' && st){ setPlanPage(Math.max(st.cur, st.to)); toast(st.i + 1 < st.n ? `잘했어요! 내일은 ${p.ends[st.i + 1]}쪽까지예요` : '잘했어요! 내일은 독후감을 써요'); }
  if (k === 'replan') replan();
  if (k === 'extend') extendPlan(3);
  if (k === 'write') return writeForPlan();
  if (k === 'stop') return stopPlan();
  goalRefresh();
}
document.addEventListener('click', e => { if (e.target.closest('[data-gsearch]') && view === 'goal') return goalSearch(); });
document.addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (b && (view === 'home' || view === 'goal' || b.closest('#goalPop'))) goalAct(b.dataset.g); });
$('goalPill').addEventListener('click', goalPopup);

function renderGoal(){
  const box = $('goalBody'), a = gsFix().att, s = streakOf(), t = today0();
  const wk = Array.from({ length: 7 }, (_, k) => addDays(t, k - 6)).map(d => { const k = isoDate(d), on = a.days.includes(k), fz = !on && a.frozen.includes(k);
    return `<div><i class="${on ? 'on' : fz ? 'fz' : ''}">${on ? FLAME : fz ? MARK('#2563EB').replace('22', '14').replace('22', '14') : ''}</i><span class="${k === todayS() ? 'td' : ''}">${k === todayS() ? '오늘' : '일월화수목금토'[d.getDay()]}</span></div>`; }).join('');
  const nextM = MILES.find(([n]) => n > s);
  const streakCard = `<section class="card" style="margin:0"><div class="gstreak"><span class="fl">${FLAME}</span><div><b>${s}일 연속 출석</b><span class="gsub">최고 ${a.best}일 · 쉬는 날 책갈피 ${a.freezes}/2개${nextM ? ` · ${nextM[0] - s}일 뒤 '${nextM[1]} 책갈피'` : ''}</span></div></div>
    <div class="wk">${wk}</div>
    <div class="rwg">${MILES.map(([n, nm]) => `<div class="rwd${a.got.includes(n) ? ' on' : ''}">${MARK(a.got.includes(n) ? '#EA580C' : '#C3CDD8')}<span>${nm}</span>${/일$/.test(nm) ? "" : `<small>${n}일</small>`}</div>`).join('')}</div>
    <p class="gsub" style="margin:16px 0 0">앱을 연 날마다 출석이에요. 7일 연속마다 쉬는 날 책갈피를 받아요 — 하루 빠져도 연속 기록을 지켜줘요.</p></section>`;
  const p = curPlan();
  let planCard;
  if (p){
    const st = planState(p);
    const rows = Array.from({ length: p.days }, (_, k) => {
      const d = addDays(dOf(p.start), k), last = k === p.days - 1, from = k ? p.ends[k - 1] : p.from, to = p.ends[k];
      const rest = !last && to <= from, done = !last && !rest && st.cur >= to, today = k === st.i;
      return `<div class="${today ? 'today' : ''}"><span class="d">${k + 1}일차<br>${d.getMonth() + 1}/${d.getDate()}(${'일월화수목금토'[d.getDay()]})</span><span class="r">${last ? '독후감 쓰기' : rest ? '<small>쉬어간 날 · 남은 날에 나눴어요</small>' : `${from + 1}~${to}쪽 <small>(${to - from}쪽)</small>`}</span><span class="s" style="color:${done ? '#15803D' : today ? 'var(--acc)' : k < st.i ? '#B45309' : 'var(--mute)'}">${done ? '완료' : today ? '오늘' : k < st.i ? '밀림' : ''}</span></div>`;
    }).join('');
    planCard = `<section class="card" style="margin:0">${goalCardHTML().replace('<b>오늘의 독서</b>', `<b>${p.days}일 목표 · ${fmtD(dOf(p.start)).replace(/ \(.\)/, '')}~${fmtD(addDays(dOf(p.start), p.days - 1)).replace(/ \(.\)/, '')}</b>`).replace(/<a class="streak"[^]*?<\/a>/, '')}
      <div class="sched">${rows}</div>
      <div class="gacts"><button class="sbtn ghostb" data-g="replan">다시 나누기</button><button class="sbtn ghostb" data-g="stop">그만두기</button></div></section>`;
  } else planCard = goalForm();
  const hist = gs.hist.length ? `<section class="card" style="margin:0"><h2 style="margin:0 0 8px;font-size:16px">완독 스탬프 ${gs.hist.length}개</h2>${gs.hist.slice(0, 20).map(h => `<div class="ghist"><span>${MARK(h.onTime ? '#2A56C6' : '#93A3B8').replace(/22/g, '18')}</span><span style="flex:1;min-width:0"><b>${esc(h.title)}</b><small>${h.days}일 목표 · ${h.end.slice(5).replace('-', '/')} ${h.onTime ? '기간 안에 달성' : '늦게 달성'}</small></span></div>`).join('')}</section>` : '';
  box.innerHTML = planCard + streakCard + hist;
  if (!p) bindGoalForm();
}
let goalLoansAt = 0;
function goalCands(){   // 내 책(다 안 읽은 것) · 빌린 책 · 갖고 싶은 책 · 검색해서 고른 책
  const by = (x, y) => (y.status === 'reading') - (x.status === 'reading') || (y.touched || y.addedAt || 0) - (x.touched || x.addedAt || 0);
  const out = [], seen = new Set(), put = (b, tag) => { if (b?.isbn && !seen.has(b.isbn)){ seen.add(b.isbn); out.push({ b, tag }); } };
  if (gsel?.extra) put(gsel.extra, '검색한 책');
  lib.filter(b => owns(b) && b.status !== 'done').sort(by).forEach(b => put(b, badgeOf(b.status)));
  if (sbUser) loans.filter(l => l.borrower === sbUser.id && l.status === 'active').forEach(l => put(findBook(l.isbn) || { isbn: l.isbn, ...(l.book || {}) }, `빌린 책${l.due ? ` · 반납 ${l.due.slice(5).replace('-', '/')}` : ''}`));
  lib.filter(b => !owns(b) && b.status !== 'done').sort(by).forEach(b => put(b, '갖고 싶은 책'));
  return out;
}
const goalBook = isbn => goalCands().find(c => c.b.isbn === isbn);
function goalSearch(){
  sheet(`<h3>목표로 읽을 책 찾기</h3><form id="gsForm" class="inrow"><input class="inp" id="gsIn" placeholder="제목, 저자 또는 ISBN" aria-label="검색어" autocomplete="off"><button class="sbtn">검색</button></form><div id="gsOut"><p class="gsub" style="margin:8px 0 0">도서관에서 빌릴 책, 아직 없는 책도 목표로 세울 수 있어요.</p></div>`, s => {
    const inp = s.querySelector('#gsIn'); inp.focus(); let list = [];
    s.querySelector('#gsForm').addEventListener('submit', async e => {
      e.preventDefault(); const q = inp.value.trim(); if (!q) return;
      const out = s.querySelector('#gsOut'); out.innerHTML = '<p class="gsub" style="margin:8px 0 0">찾는 중…</p>';
      const isbn = normalize(q);
      list = isbn ? [(await lookup(isbn).catch(() => ({}))).book].filter(Boolean).map(b => ({ ...b, isbn })) : await searchText(q);
      out.innerHTML = list.length ? `<div class="cands">${list.map((b, i) => `<button class="cand" data-gs="${i}">${cover(b)}<span><b>${esc(b.title)}</b><small>${esc([authorsOf(b), b.publisher].filter(Boolean).join(' · '))}</small></span></button>`).join('')}</div>`
        : '<p class="gsub" style="margin:8px 0 0">검색 결과가 없어요. 검색어를 바꿔보세요.</p>';
    });
    s.querySelector('#gsOut').addEventListener('click', e => {
      const t = e.target.closest('[data-gs]'); if (!t) return;
      const b = list[+t.dataset.gs]; closeSheet();
      const own = findBook(b.isbn);
      gsel = { ...(gsel || { days: gs.pref.days || 7 }), isbn: b.isbn, extra: own ? null : { ...b } };
      renderGoal();
      if (!own && !b.pages) Promise.allSettled([fromSeoji(b.isbn)]).then(([r]) => { const n = r.value?.pages; if (n && gsel?.extra?.isbn === b.isbn){ gsel.extra.pages = n; if (view === 'goal' && !curPlan()) renderGoal(); } });
    });
  });
}
function goalForm(){
  if (sbUser && Date.now() - goalLoansAt > 60e3){ goalLoansAt = Date.now(); loadLoans().then(() => { if (view === 'goal' && !curPlan()) renderGoal(); }).catch(() => {}); }
  const c = goalCands();
  if (!gsel || !c.some(x => x.b.isbn === gsel.isbn)) gsel = { days: gsel?.days || gs.pref.days || 7, isbn: c[0]?.b.isbn || '', extra: gsel?.extra || null };
  if (!c.length) return `<section class="card" style="margin:0"><h2 style="margin:0 0 8px;font-size:17px">목표 세우기</h2><p class="gsub" style="margin:0 0 16px">읽을 책을 골라주세요. 내 책이 아니어도 돼요 — 빌린 책, 도서관 책, 사고 싶은 책 모두 괜찮아요.</p><button type="button" class="sbtn gfull" data-gsearch>읽을 책 찾기</button></section>`;
  return `<section class="card gform" style="margin:0"><h2 style="margin:0;font-size:17px">목표 세우기</h2>
    <label>기간</label><div class="chips" id="gDays">${GOAL_DAYS.map(([d, l]) => `<button type="button" data-d="${d}" aria-pressed="${gsel.days === d}">${l}에 한 권</button>`).join('')}</div>
    <label>목표 책 <button type="button" class="gfind" data-gsearch>다른 책 찾기</button></label><div class="gpick" id="gPick">${c.map(({ b, tag }) => `<button type="button" data-i="${esc(b.isbn)}" aria-pressed="${gsel.isbn === b.isbn}">${gMini(b)}<span style="flex:1;min-width:0"><b>${esc(b.title)}</b><small>${esc(tag)}${b.pages ? ` · ${b.page != null || b.progress ? curPage(b) : 0}/${b.pages}쪽` : ' · 쪽수 모름'}</small></span></button>`).join('')}</div>
    <div id="gPages"></div><div class="gprev" id="gPrev"></div>
    <button class="sbtn gfull" id="gGo" style="margin-top:16px">이 계획으로 시작</button></section>`;
}
function bindGoalForm(){
  const box = $('goalBody'); if (!box.querySelector('#gGo')) return;
  const drawPages = () => {
    const b = goalBook(gsel.isbn)?.b; if (!b) return;
    $('gPages').innerHTML = `<label>쪽수</label><div class="inrow"><input class="inp" id="gTot" inputmode="numeric" placeholder="전체 쪽수" aria-label="전체 쪽수" value="${b.pages || ''}"><input class="inp" id="gFrom" inputmode="numeric" placeholder="시작 쪽" aria-label="이미 읽은 쪽수" value="${b.pages ? curPage(b) : 0}"></div><p class="gsub" style="margin:8px 0 0">왼쪽은 전체 쪽수, 오른쪽은 이미 읽은 쪽수예요</p>`;
    $('gTot').addEventListener('input', drawPrev); $('gFrom').addEventListener('input', drawPrev);
    drawPrev();
  };
  const vals = () => ({ tot: parseInt($('gTot')?.value, 10) || 0, from: Math.max(0, parseInt($('gFrom')?.value, 10) || 0) });
  function drawPrev(){
    const { tot, from } = vals(), n = gsel.days - 1, left = tot - from;
    $('gPrev').innerHTML = !tot ? '전체 쪽수를 넣으면 하루 분량을 계산해요 (책 뒤표지나 판권면에 있어요)'
      : left <= 0 ? '이미 다 읽은 책이에요. 다른 책을 골라주세요'
      : `<b>하루 약 ${Math.ceil(left / n)}쪽</b> · ${n}일 동안 ${left}쪽을 읽고, ${gsel.days}일째(${fmtD(addDays(today0(), n))})에 독후감을 써요`;
  }
  box.querySelector('#gDays').addEventListener('click', e => { const d = e.target.closest('[data-d]'); if (!d) return; gsel.days = +d.dataset.d; box.querySelectorAll('#gDays [data-d]').forEach(x => x.setAttribute('aria-pressed', x === d)); drawPrev(); });
  box.querySelector('#gPick').addEventListener('click', e => { const d = e.target.closest('[data-i]'); if (!d) return; gsel.isbn = d.dataset.i; box.querySelectorAll('#gPick [data-i]').forEach(x => x.setAttribute('aria-pressed', x === d)); drawPages(); });
  box.querySelector('#gGo').addEventListener('click', () => {
    const g = goalBook(gsel.isbn), b = g?.b, { tot, from } = vals();
    if (!b) return toast('목표 책을 골라주세요');
    if (!tot || tot < 10 || tot > 5000) return $('gTot').focus(), toast('전체 쪽수를 넣어주세요');
    if (from >= tot) return toast('이미 다 읽은 책이에요. 다른 책을 골라주세요');
    b.pages = tot; startPlan(b, gsel.days, from, g.tag); gsel = null;
    toast(`시작! 오늘은 ${gs.plan.ends[0]}쪽까지 읽어요`); renderGoal(); window.scrollTo(0, 0);
  });
  drawPages();
}

/* ================= F 흐름: 비추면 꽂히고, 나머지는 필요할 때 나타나요 =================
   시작(가입 없이) → 하고 싶은 일 → 카메라 안내 → 비추면 꽂힘 → 꽂은 책 정리 → 저장할 때 가입
   책 정보의 큰 버튼 하나가 지금 할 일(읽기 시작 · 쪽 기록 · 한 줄 독후감)로 바뀌고, 빌려주기 · 팔기는 책에서 바로 해요. */
const GOALS = [
  ['shelf', '집에 있는 책 정리', '바코드로 꽂고, 어디 뒀는지 찾기', '<path d="M3 20.5h18"/><rect x="4.5" y="6" width="3.6" height="14.5" rx=".8" fill="#DDE7FA"/><rect x="9.6" y="3.5" width="3.6" height="17" rx=".8" fill="#DDE7FA"/><path d="m14.6 7.4 3.4-.9 3.4 13.1-3.4.9z" fill="#DDE7FA"/>'],
  ['lend', '친구와 책 빌려주기', '누가 가져갔는지, 언제 돌려받는지', '<rect x="3" y="6.5" width="7.5" height="12.5" rx="1" fill="#DDE7FA"/><path d="M5.3 6.5V19M13.5 9.5c2.3-2.6 5.4-2.6 7.5 0M21 6.6v2.9h-2.9M21 15c-2.3 2.6-5.4 2.6-7.5 0M13.5 17.9V15h2.9"/>'],
  ['log', '읽은 책 기록하기', '쪽수, 별점, 한 줄 독후감', '<path d="M4 20.5h16"/><path d="M14.6 4.6a2 2 0 0 1 2.8 0l1.9 1.9a2 2 0 0 1 0 2.8L9 19.6H4.4V15z" fill="#DDE7FA"/><path d="m12.6 6.6 4.7 4.7"/>'],
  ['club', '독서 모임 · 수업', '숙제, 첨삭, 함께 읽기', '<circle cx="9" cy="8.3" r="3.3" fill="#DDE7FA"/><path d="M3 19.5a6 6 0 0 1 12 0z" fill="#DDE7FA"/><circle cx="17" cy="9.3" r="2.5"/><path d="M16.2 13.8a5 5 0 0 1 5.3 5.2"/>']];
const goalIc = p => `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#2A56C6" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
let goalPick = new Set(store.get('purpose', null) || ['shelf']);
const purposes = () => new Set(store.get('purpose', null) || GOALS.map(g => g[0]));
function renderPurpose(){
  $('goals').innerHTML = GOALS.map(([id, t, s, ic]) => `<button class="fl-goal" role="checkbox" aria-checked="${goalPick.has(id)}" data-goal="${id}"><span class="ic" style="background:#F4F7FE">${goalIc(ic)}</span><span class="tx"><b>${t}</b><small>${s}</small></span><span class="dot" aria-hidden="true">${goalPick.has(id) ? '✓' : ''}</span></button>`).join('');
  const n = goalPick.size;
  $('goalNext').disabled = !n; $('goalNext').textContent = n ? `${n}개 골랐어요 · 다음` : '하나 이상 골라 주세요';
}
$('goals').addEventListener('click', e => { const g = e.target.closest('[data-goal]'); if (!g) return; const id = g.dataset.goal; goalPick.has(id) ? goalPick.delete(id) : goalPick.add(id); renderPurpose(); });
$('goalNext').addEventListener('click', () => { if (!goalPick.size) return; store.set('purpose', [...goalPick]); location.hash = 'camintro'; });
const startGuest = () => { if (!profile) store.set('browse', true); scanSess = 0; scanBatch = []; };
$('camGo').addEventListener('click', () => { startGuest(); location.hash = 'scan'; });
$('camNo').addEventListener('click', () => { startGuest(); location.hash = 'scan'; setTimeout(() => $('isbnBtn').click(), 350); });
$('camSkip').addEventListener('click', () => { startGuest(); location.hash = 'home'; });

/* 꽂은 책 정리: 꽂은 곳은 한 번에, 읽기 상태는 눌러서 바꿔요 */
let shPlace = null;
const ST_NEXT = { want: 'reading', reading: 'done', done: 'want' };
function renderShelved(){
  const bs = scanBatch.map(findBook).filter(Boolean);
  if (!bs.length){ location.replace('#library'); return; }
  if (shPlace == null) shPlace = store.get('lastShelf', '');
  $('shH').textContent = `${bs.length}권을 서재에 꽂았어요`;
  const used = [...new Set(lib.map(b => b.shelf).filter(Boolean))];
  const places = [...new Set([shPlace, ...(used.length ? used : ['거실 책장', '침실 책장', '책상 위'])].filter(Boolean))].slice(0, 8);
  $('shPlaces').innerHTML = places.map(p => `<button type="button" aria-pressed="${p === shPlace}" data-pl="${esc(p)}">${esc(p)}</button>`).join('') + '<button type="button" data-plnew>+ 새 곳</button>';
  $('shBooks').innerHTML = bs.map(b => `<div class="fl-row">${spineHTML(b, b.isbn)}<span class="tx"><b>${esc(b.title)}</b><small>${esc(authorsOf(b))}</small></span><button type="button" data-shst="${esc(b.isbn)}" data-s="${b.status}">${badgeOf(b.status)} ▾</button><button type="button" class="fl-rm" data-shrm="${esc(b.isbn)}" aria-label="『${esc(b.title)}』 서재에서 빼기">✕</button></div>`).join('')
    + '<p class="sc-tip">내 책이 아닌 게 들어왔다면 ✕로 빼 주세요</p>';
  $('shGo').textContent = sb && !sbUser ? `${bs.length}권 정리하고 저장하기` : `${bs.length}권 정리 끝내기`;
}
$('v-shelved').addEventListener('click', e => {
  const p = e.target.closest('[data-pl]'); if (p){ shPlace = shPlace === p.dataset.pl ? '' : p.dataset.pl; return renderShelved(); }
  if (e.target.closest('[data-plnew]')){ const o = { shelf: '' }; return pickShelf(o, () => { shPlace = o.shelf; renderShelved(); }); }
  const rm = e.target.closest('[data-shrm]');
  if (rm){ const b = findBook(rm.dataset.shrm); lib = lib.filter(x => x.isbn !== rm.dataset.shrm); saveLib(); scanBatch = scanBatch.filter(x => x !== rm.dataset.shrm); scanSess = Math.max(0, scanSess - 1);
    toast(`『${b?.title || '책'}』${josa(b?.title || '책', '을', '를')} 서재에서 뺐어요`); return renderShelved(); }
  const s = e.target.closest('[data-shst]');
  if (s){ const b = findBook(s.dataset.shst); if (!b) return; b.status = ST_NEXT[b.status] || 'want'; if (b.status === 'done') b.progress = 100; b.touched = Date.now(); saveLib(); return renderShelved(); }
  if (e.target.closest('#shGo')){
    const bs = scanBatch.map(findBook).filter(Boolean);
    if (shPlace){ for (const b of bs){ b.shelf = shPlace; b.touched = Date.now(); } store.set('lastShelf', shPlace); }
    saveLib(); scanBatch = []; scanSess = 0; shPlace = null;
    if (sb && !sbUser){ location.hash = 'save'; return; }
    toast(`${bs.length}권을 정리했어요`); libFilter = 'all'; location.hash = 'library';
  }
});

/* 저장할 때 가입 */
function renderSave(){
  if (sbUser){ location.replace('#home'); return; }
  const n = lib.filter(owns).length;
  $('saveTop').innerHTML = `<h1 class="fl-h">${n ? `꽂은 책 ${n}권을<br>잃어버리지 않게 저장할까요?` : '서재를 계정에<br>저장할까요?'}</h1>
    <p class="fl-sub">폰을 바꾸거나 앱을 지워도 서재가 그대로 남아요. 친구에게 빌려주려면 계정이 있어야 해요.</p>`;
}
$('v-save').addEventListener('click', e => { if (e.target.closest('[data-prov]')) sessionStorage.setItem('afterSave', '1'); });
function needSave(why){
  sheet(`<h3>계정이 필요해요</h3><p style="margin:0;color:var(--mute);font-size:14px;line-height:1.6">${esc(why)} 지금까지 꽂은 책은 그대로 옮겨져요.</p>
    <div class="acts"><button class="sbtn ghostb" data-x>나중에</button><button class="sbtn" id="nsGo">계정에 저장하기</button></div>`,
    s => s.querySelector('#nsGo').addEventListener('click', () => { closeSheet(); location.hash = sb ? 'save' : 'login'; }));
}


/* 서재 책 → 갖고 싶은 책 (실수로 꽂았거나 아직 없는 책) */
function toOwn(b){   // 갖고 싶은 책 → 샀어요: 내 서재로 (읽기 상태는 그대로, 꽂은 곳은 마지막에 고른 곳)
  b.own = true; delete b.gone; delete b.borrowed; b.shelf ||= store.get('lastShelf', ''); b.touched = Date.now(); saveLib();
  toast(`『${b.title}』${josa(b.title, '을', '를')} 내 서재로 옮겼어요`);
  if (view === 'result') renderResult(); else if (view === 'library') renderLib(); else if (view === 'home') renderHome();
}
function toWish(b){
  const lent = loanOfIsbn(b.isbn);
  if (lent && sbUser && lent.lender === sbUser.id) return toast(`${nickOf(lent.borrower)}님이 빌려 가 있어요 · 돌려받은 뒤에 옮길 수 있어요`);
  b.own = false; delete b.gone; b.touched = Date.now(); saveLib();
  toast(`『${b.title}』${josa(b.title, '을', '를')} 갖고 싶은 책으로 옮겼어요`);
  if (view === 'result') renderResult(); else if (view === 'library') renderLib(); else if (view === 'home') renderHome();
}
function wishAsk(b, s){   // 빼기에서 '잘못 꽂았어요'를 고르면
  s.innerHTML = `<h3>『${esc(b.title)}』${josa(b.title, '을', '를')} 갖고 싶은 책으로 옮길까요?</h3>
    <p style="margin:0 0 12px;color:var(--mute);font-size:14px;line-height:1.6">내 책이 아니라면 서재에서 빼고, 나중에 사거나 빌리고 싶으면 갖고 싶은 책에 담아 둘 수 있어요.</p>
    <div class="acts" style="flex-direction:column"><button class="sbtn" id="wkWish">갖고 싶은 책으로 옮기기</button><button class="sbtn ghostb" id="wkDel">그냥 서재에서 빼기</button></div>`;
  s.querySelector('#wkWish').addEventListener('click', () => { closeSheet(); toWish(b); });
  s.querySelector('#wkDel').addEventListener('click', () => {
    lib = lib.filter(x => x.isbn !== b.isbn); saveLib(); closeSheet(); toast(`『${b.title}』${josa(b.title, '을', '를')} 서재에서 뺐어요`);
    if (view === 'result'){ current = null; location.hash = 'library'; } else if (view === 'library') renderLib(); else if (view === 'home') renderHome();
  });
}
/* 서재에서 빼기: 왜 빼는지 고르면, 다 읽은 책은 읽은 기록(결산 · 독후감)을 남기고 서재에서만 빠져요 */
const GONE_WHY = { sold: '팔았어요', gave: '다른 사람에게 줬어요', tossed: '버렸어요 · 기증했어요', lost: '잃어버렸어요' };
function removeSheet(b){
  if (!b) return;
  const lent = loanOfIsbn(b.isbn);
  if (lent && sbUser && lent.lender === sbUser.id) return toast(`${nickOf(lent.borrower)}님이 빌려 가 있어요 · 돌려받은 뒤에 뺄 수 있어요`);
  const keep = b.status === 'done' || reviews.some(r => isMyRevFor(r, b));
  sheet(`<h3>『${esc(b.title)}』${josa(b.title, '을', '를')} 서재에서 뺄까요?</h3>
    <p style="margin:0 0 16px;color:var(--mute);font-size:14px;line-height:1.6">${keep ? '다 읽은 책이라 읽은 기록과 독후감은 결산에 그대로 남아요. 서재 목록에서만 빠져요.' : '왜 빼는지 알려 주세요.'}</p>
    <div class="fr-pick" style="max-height:none">${Object.entries(GONE_WHY).map(([k, lb]) => `<button type="button" data-gw="${k}">${lb}</button>`).join('')}<button type="button" data-gw="mistake">잘못 꽂았어요 · 내 책이 아니에요</button></div>
    ${sbUser ? '<button class="fl-link" id="rmSell" style="width:100%;margin-top:8px">아직 안 팔았다면 · 꽂다 중고로 올리기 ›</button>' : ''}
    <button class="fl-link" data-x style="width:100%">취소</button>`, s => {
    s.querySelector('#rmSell')?.addEventListener('click', () => sellSheet(b));
    s.querySelector('.fr-pick').addEventListener('click', e => {
      const w = e.target.closest('[data-gw]'); if (!w) return;
      const why = w.dataset.gw, t = `『${b.title}』`;
      if (why === 'mistake' && owns(b)) return wishAsk(b, s);
      if (why === 'mistake' || !keep){ lib = lib.filter(x => x.isbn !== b.isbn); toast(why === 'mistake' ? `${t}${josa(b.title, '을', '를')} 서재에서 뺐어요` : `${t} · ${GONE_WHY[why]} · 서재에서 뺐어요`); }
      else { b.gone = { why, at: Date.now() }; b.touched = Date.now(); toast(`${t}${josa(b.title, '은', '는')} 떠나보낸 책으로 옮겼어요 · 읽은 기록은 남아요`); }
      saveLib(); closeSheet();
      if (view === 'result'){ if (why === 'mistake' || !keep){ current = null; location.hash = 'library'; } else renderResult(); }
      else if (view === 'library') renderLib(); else if (view === 'home') renderHome();
    });
  });
}

/* 홈 화면에 추가(PWA): 안드로이드 · PC 크롬은 진짜 설치 창을, 아이폰은 사파리 공유 버튼 안내를 보여 줘요 */
let installEvt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (view === 'home') drawTodo(); });
addEventListener('appinstalled', () => { store.set('installed', true); installEvt = null; toast('홈 화면에 꽂다를 추가했어요'); if (view === 'home') drawTodo(); });
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const inAppBrowser = () => /KAKAOTALK|Instagram|FBAN|FBAV|NAVER|Line\//i.test(navigator.userAgent);
const canInstall = () => !isStandalone() && !store.get('installed', false) && (!!installEvt || isIOS() || /Android/i.test(navigator.userAgent));
function installIntro(){
  sheet(`<div class="fl-done"><div class="ok">📲</div><h3>꽂다를 홈 화면에 추가할까요?</h3><p style="margin:0;color:var(--mute);font-size:14px;line-height:1.6">앱처럼 아이콘을 눌러 바로 열리고,<br>책장 앞에서 바로 바코드를 비출 수 있어요.</p></div>
    <button class="sbtn w" id="inGo">홈 화면에 추가하기</button><button class="fl-link" data-x style="width:100%">나중에 할게요</button>`,
    s => s.querySelector('#inGo').addEventListener('click', () => { closeSheet(); installNow(); }));
}
/* 시작 화면: 2.8초쯤 보여 주고 사라져요 (누르면 바로, 자동 테스트에서는 바로) */
{ const bt = $('boot');
  if (bt){ const off = () => { if (!bt.isConnected || bt.classList.contains('off')) return; bt.classList.add('off'); setTimeout(() => bt.remove(), 450); };
    bt.addEventListener('click', off); setTimeout(off, navigator.webdriver ? 0 : Math.max(0, 2800 - performance.now())); } }   // 명언을 읽을 만큼 (누르면 바로)
/* ---------- 처음 한 번만 보는 사용법 안내 (홈) ---------- */
// [가리킬 곳(여러 개면 앞에서부터 처음 보이는 것), 제목, 설명]. 제목은 '무엇을 하면 되는지' 한 문장, 설명은 두 줄 안쪽
const TOUR = [
  [null, '꽂다에 오신 걸 환영해요', '바코드로 책을 꽂고, 읽은 만큼 기록하는 앱이에요. 꼭 알아야 할 곳만 짚어 드릴게요.'],
  [['nav.tabs .fab'], '여기를 눌러 책을 꽂아요', '책 뒷면 바코드를 비추면 표지 · 지은이 · 쪽수가 채워져요. 여러 권을 연달아 비춰도 돼요.'],
  [['#todo .td', '#todo'], '오늘 할 일은 여기 떠요', '읽는 책의 쪽 기록, 빌려준 책 반납일, 숙제를 이 카드에서 바로 해요.'],
  [['nav.tabs [data-tab="library"]'], '꽂은 책은 서재에 모여요', '격자 · 목록 · 책장으로 볼 수 있어요.'],
  [['nav.tabs [data-tab="reviews"]'], '독후감 · 모임 · 중고 거래', '독후감을 쓰고, 모임에 들어가고, 다 읽은 책을 팔아요.'],
  [['nav.tabs [data-tab="my"]'], '친구와 설정은 마이에서', '친구 추가, 포인트, 화면 테마(종이 · 숲 · 밤 서재 등)를 여기서 바꿔요.']
];
const TOUR_IC = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M8 8v8M12 8v8M16 8v8"/></svg>';
// 마지막 단계: 폰 홈 화면에 꽂다 추가하기 (이미 앱으로 연 사람에게는 빼요)
const TOUR_INSTALL = [null, '폰 홈 화면에 꽂다를 두세요', '앱처럼 바로 열리고, 반납일 · 숙제 알림을 챙기기 쉬워져요.', 'install'];
const TOUR_PHONE = '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18.5h2M12 7v6M9.5 10.5 12 13l2.5-2.5"/></svg>';
function startTour(at = 0){
  $('tourBox')?.remove();
  const S = isStandalone() || store.get('installed', false) ? TOUR : [...TOUR, TOUR_INSTALL];
  const done = () => { store.set('tourDone', true); $('tourBox')?.remove(); removeEventListener('resize', place); removeEventListener('keydown', key); };
  const box = document.createElement('div'); box.id = 'tourBox'; box.className = 'tour';
  box.innerHTML = '<div class="tour-hole"></div><div class="tour-card" role="dialog" aria-modal="true" aria-labelledby="tourT" aria-describedby="tourD"></div>';
  document.body.appendChild(box);
  let i = at;
  const find = sels => (sels || []).map(s => document.querySelector(s)).find(el => { const r = el?.getBoundingClientRect(); return r && r.width > 0 && r.height > 0; });
  function place(){
    const [sels, t, d, kind] = S[i], el = find(sels), hole = box.querySelector('.tour-hole'), card = box.querySelector('.tour-card');
    const W = innerWidth, H = innerHeight, r = el?.getBoundingClientRect(), last = i === S.length - 1, inst = kind === 'install', oneTap = inst && !!installEvt, iab = inst && inAppBrowser();
    if (r){   // 밝게 뚫는 칸: 화면 밖으로 나가지 않게 4px 안쪽에서 잘라요
      const pad = 8, L = Math.max(4, r.left - pad), T = Math.max(4, r.top - pad), R = Math.min(W - 4, r.right + pad), B = Math.min(H - 4, r.bottom + pad);
      Object.assign(hole.style, { display: 'block', left: L + 'px', top: T + 'px', width: R - L + 'px', height: B - T + 'px' });
    } else hole.style.display = 'none';
    card.classList.toggle('intro', !r);
    // 설치 단계: 브라우저가 바로 설치를 띄울 수 있으면 버튼 하나로, 아니면 이 기기에 맞는 순서를 보여 줘요
    const how = inst && !oneTap ? `<ol class="tour-steps">${installSteps().map(x => `<li>${x}</li>`).join('')}</ol>` : '';
    card.innerHTML = `${r ? '' : `<span class="tour-ic">${inst ? TOUR_PHONE : TOUR_IC}</span>`}
      <div class="tour-dots" aria-label="${S.length}단계 중 ${i + 1}단계">${S.map((_, k) => `<i class="${k === i ? 'on' : k < i ? 'past' : ''}"></i>`).join('')}</div>
      <h2 id="tourT">${t}</h2><p id="tourD">${d}</p>${how}
      <div class="tour-acts">${inst ? '<button type="button" class="tour-skip" data-tour="skip">나중에 할게요</button>' : last ? '<span></span>' : '<button type="button" class="tour-skip" data-tour="skip">건너뛰기</button>'}
        <span class="tour-r">${i > 0 && !inst ? '<button type="button" class="tour-prev" data-tour="prev">이전</button>' : ''}<button type="button" class="tour-next" data-tour="${oneTap ? 'install' : iab ? 'browser' : 'next'}">${i === 0 ? '둘러보기' : oneTap ? '홈 화면에 추가' : iab ? '브라우저로 열기' : inst ? '추가했어요' : last ? '시작하기' : '다음'}</button></span></div>`;
    const cw = Math.min(360, W - 32); card.style.width = cw + 'px';
    if (!r){ card.removeAttribute('data-side'); card.style.left = (W - cw) / 2 + 'px'; card.style.top = Math.max(16, (H - card.offsetHeight) / 2) + 'px'; }
    else {
      const ch = card.offsetHeight, gap = 16, below = r.bottom + gap + ch < H - 8;
      const left = Math.max(16, Math.min(W - cw - 16, r.left + r.width / 2 - cw / 2));
      card.style.left = left + 'px';
      card.style.top = (below ? Math.min(H - ch - 8, r.bottom + gap) : Math.max(8, r.top - gap - ch)) + 'px';
      card.dataset.side = below ? 'below' : 'above';   // 카드 꼬리가 가리키는 곳을 향해요
      card.style.setProperty('--ax', Math.max(24, Math.min(cw - 24, r.left + r.width / 2 - left)) + 'px');
    }
    card.tabIndex = -1; card.focus({ preventScroll: true });   // 화면 읽기 프로그램이 새 단계를 읽도록 (버튼에 테두리는 생기지 않게)
  }
  const go = n => { i = n; place(); };
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-tour]'); if (!b) return;
    const k = b.dataset.tour;
    if (k === 'install'){ done(); return installNow(); }
    if (k === 'browser'){ done(); return openInBrowser(); }   // 카카오톡 · 인스타 안: 먼저 브라우저로 열어야 추가할 수 있어요
    if (k === 'next' && S[i][3] === 'install'){ store.set('installed', true); done(); return toast('이제 홈 화면의 꽂다 아이콘으로 열어 보세요'); }
    if (k === 'skip' || (k === 'next' && i === S.length - 1)) return done();
    go(k === 'prev' ? Math.max(0, i - 1) : i + 1);
  });
  const key = e => { if (e.key === 'Escape') done(); else if (e.key === 'ArrowRight' && i < S.length - 1) go(i + 1); else if (e.key === 'ArrowLeft' && i > 0) go(i - 1); };
  addEventListener('resize', place); addEventListener('keydown', key);
  place(); requestAnimationFrame(place);
}
function maybeTour(){
  if (view !== 'home' || !profile || store.get('tourDone', false) || $('tourBox')) return;
  setTimeout(() => { if (view === 'home' && !store.get('tourDone', false) && !$('tourBox') && !$('veil').classList.contains('on')) startTour(); }, 900);
}
addEventListener('hashchange', maybeTour); setTimeout(maybeTour, 300);

/* 앱 안 브라우저(카카오톡 · 인스타 등)로 들어오면: 위에 「브라우저로 열기」 띠 — 설치와 구글 로그인은 브라우저에서만 돼요 */
function openInBrowser(){
  const ua = navigator.userAgent, here = location.href;
  if (/KAKAOTALK/i.test(ua)){ location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(here); return; }
  if (/Android/i.test(ua)){ location.href = 'intent://' + here.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;end'; return; }
  sheet(`<h3>Safari에서 열어 주세요</h3><ol class="steps"><li>오른쪽 위(또는 아래) <b>⋯ 메뉴</b>를 눌러요</li><li><b>Safari로 열기</b> 또는 <b>기본 브라우저로 열기</b>를 눌러요</li><li>메뉴가 없으면 아래 <b>주소 복사</b> 뒤 Safari에 붙여넣어요</li></ol><button class="sbtn" id="cpHere" style="width:100%">주소 복사</button>`,
    s2 => s2.querySelector('#cpHere').addEventListener('click', async () => { try { await navigator.clipboard.writeText(here); toast('주소를 복사했어요 · Safari에 붙여넣어 주세요'); } catch { prompt('이 주소를 복사해 주세요', here); } }));
}
function inAppBar(){
  if (!inAppBrowser() || sessionStorage.getItem('iabX') || $('iabBar')) return;
  const name = /KAKAOTALK/i.test(navigator.userAgent) ? '카카오톡' : /Instagram/i.test(navigator.userAgent) ? '인스타그램' : /NAVER/i.test(navigator.userAgent) ? '네이버 앱' : '앱';
  const bar = document.createElement('div'); bar.id = 'iabBar'; bar.className = 'iab';
  bar.innerHTML = `<span><b>${name} 안에서 열렸어요</b><small>브라우저에서 열면 홈 화면 추가 · 로그인이 잘 돼요</small></span><button type="button" class="iab-go">브라우저로 열기</button><button type="button" class="iab-x" aria-label="닫기">×</button>`;
  bar.querySelector('.iab-go').addEventListener('click', openInBrowser);
  bar.querySelector('.iab-x').addEventListener('click', () => { sessionStorage.setItem('iabX', '1'); bar.remove(); });
  document.body.appendChild(bar);
}
setTimeout(inAppBar, 800);
{ const wc = $('wcInstall');   // 시작 화면: 처음 온 사람에게도 설치 길을 보여 줘요
  if (wc){ const upd = () => { wc.hidden = !(canInstall() || inAppBrowser()); }; upd(); addEventListener('beforeinstallprompt', () => setTimeout(upd, 0));
    wc.addEventListener('click', () => inAppBrowser() ? openInBrowser() : installNow()); } }
// 설치 안내 바로가기 (인스타 소개 링크 등): kkotda.cloud/#install
if (location.hash === '#install'){ history.replaceState(null, '', location.pathname + location.search + (store.get('profile', null) ? '#home' : '#welcome')); setTimeout(() => installNow(), 900); }
// 기기별 '홈 화면에 추가' 순서 (설치 안내 시트 · 사용법 안내 마지막 단계에서 같이 써요)
function installSteps(){
  const ios = isIOS(), inApp = inAppBrowser();
  return inApp ? [`오른쪽 위(또는 아래) <b>⋯ 메뉴</b>에서 <b>${ios ? 'Safari로 열기' : '다른 브라우저로 열기'}</b>를 눌러요`, ios ? '사파리에서 아래 가운데 <b>공유 버튼</b>(네모에 위 화살표)을 눌러요' : '크롬에서 오른쪽 위 <b>⋮ 메뉴</b>를 눌러요', ios ? '<b>홈 화면에 추가</b> → 오른쪽 위 <b>추가</b>' : '<b>앱 설치</b> 또는 <b>홈 화면에 추가</b>']
    : ios ? ['아래 가운데(아이패드는 위) <b>공유 버튼</b>(네모에 위 화살표)을 눌러요', '목록을 올려서 <b>홈 화면에 추가</b>를 눌러요', '오른쪽 위 <b>추가</b>를 누르면 끝이에요']
    : ['브라우저 오른쪽 위 <b>⋮ 메뉴</b>를 눌러요', '<b>앱 설치</b> 또는 <b>홈 화면에 추가</b>를 눌러요', '<b>설치</b>를 누르면 끝이에요'];
}
async function installNow(){
  if (installEvt){
    const e = installEvt; installEvt = null; e.prompt();
    try { const c = await e.userChoice; if (c.outcome === 'accepted') store.set('installed', true); } catch {}
    if (view === 'home') drawTodo(); return;
  }
  const inApp = inAppBrowser(), steps = installSteps();
  sheet(`<h3>홈 화면에 꽂다 추가하기</h3>${inApp ? '<p style="margin:0 0 8px;color:#A1263A;font-size:14px">카카오톡 · 인스타 안에서는 추가할 수 없어요. 먼저 브라우저로 열어 주세요.</p>' : ''}
    <ol class="steps">${steps.map(x => `<li>${x}</li>`).join('')}</ol>
    <div class="acts"><button class="sbtn ghostb" id="inLater">다음에 할게요</button><button class="sbtn" id="inDone">추가했어요</button></div>`, s => {
    s.querySelector('#inDone').addEventListener('click', () => { store.set('installed', true); closeSheet(); toast('이제 홈 화면의 꽂다 아이콘으로 열어 보세요'); if (view === 'home') drawTodo(); });
    s.querySelector('#inLater').addEventListener('click', closeSheet);
  });
}
/* 쪽 기록 시트: − / + 와 빠른 버튼, 끝까지 읽으면 한 줄 독후감으로 이어져요 */
function recordSheet(b){
  current = b; isOwned = true;
  const tot = +b.pages || 0, start = tot ? curPage(b) : (+b.page || 0);
  let v = start;
  sheet(`<h3 style="text-align:center;margin-bottom:0">어디까지 읽었나요?</h3><p class="stp-tot">『${esc(b.title)}』</p>
    <div class="stp"><button type="button" data-rd="-1" aria-label="한 쪽 빼기">−</button><input id="rcV" inputmode="numeric" aria-label="읽은 쪽수"><button type="button" data-rd="1" aria-label="한 쪽 더하기">+</button></div>
    <p class="stp-tot">${tot ? `/ ${tot}쪽` : '쪽까지 · <button type="button" class="lk2" id="rcTot">전체 쪽수 넣기</button>'}</p>
    <div class="qk">${[10, 20, 50].map(n => `<button type="button" data-rq="${n}">+${n}쪽</button>`).join('')}${tot ? '<button type="button" data-rq="end">끝까지</button>' : ''}</div>
    <p class="shint" id="rcH"></p><button class="sbtn w" id="rcGo"></button>`, s => {
    const inp = s.querySelector('#rcV');
    const draw = (typed) => {
      v = Math.max(0, tot ? Math.min(tot, v) : v);
      if (!typed) inp.value = v;
      const read = v - start, left = tot - v;
      s.querySelector('#rcH').textContent = (read > 0 ? `오늘 ${read}쪽 읽었어요` : '') + (tot ? `${read > 0 ? ' · ' : ''}${left > 0 ? `${left}쪽 남았어요` : '끝까지 읽었어요'}` : '');
      s.querySelector('#rcGo').textContent = tot && v >= tot ? '다 읽었어요' : `${v}쪽까지 기록하기`;
    };
    draw();
    s.addEventListener('click', e => {
      const d = e.target.closest('[data-rd]'); if (d){ v += +d.dataset.rd; return draw(); }
      const q = e.target.closest('[data-rq]'); if (q){ v = q.dataset.rq === 'end' ? tot : v + +q.dataset.rq; return draw(); }
      if (e.target.closest('#rcTot')){ closeSheet(); return askPages(); }
    });
    inp.addEventListener('input', () => { v = parseInt(inp.value.replace(/\D/g, ''), 10) || 0; draw(true); });
    s.querySelector('#rcGo').addEventListener('click', () => {
      if (b.status !== 'reading' && !(tot && v >= tot)) b.status = 'reading';
      let fin = false;
      if (tot){ setPage(v); if (v >= tot){ b.status = 'done'; b.progress = 100; fin = true; } } else { b.page = v; b.progress = 0; }
      touch(); closeSheet(); if (view === 'result') renderResult(); if (view === 'home') renderHome();
      if (fin) finishedSheet(b); else toast(v > start ? `오늘 ${v - start}쪽 읽었어요` : '기록했어요');
    });
  });
}
function finishedSheet(b){
  sheet(`<div class="fl-done"><div class="ok">✓</div><h3>『${esc(b.title)}』${josa(b.title, '을', '를')} 다 읽었어요</h3><p style="margin:0;color:var(--mute);font-size:14px">기억이 생생할 때 한 줄만 남겨 볼까요?</p></div>
    <button class="sbtn w" id="fsGo">한 줄 독후감 남기기</button><button class="fl-link" data-x style="width:100%">나중에 할게요</button>`,
    s => s.querySelector('#fsGo').addEventListener('click', () => quickReview(b)));
}

/* 한 줄 독후감: 별점 + 한 줄 + 공개 범위. 길게 쓰고 싶으면 원래 글쓰기로 이어져요 */
const STAR_W = ['', '아쉬웠어요', '그저 그랬어요', '괜찮았어요', '좋았어요', '인생 책이에요'];
function quickReview(b){
  let st = 0, vis = 'all';
  sheet(`<h3 style="text-align:center;margin-bottom:0">『${esc(b.title)}』 어땠나요?</h3>
    <div class="stars1" role="radiogroup" aria-label="별점">${[1, 2, 3, 4, 5].map(i => `<button type="button" data-sr="${i}" aria-label="${i}점" aria-pressed="false">★</button>`).join('')}</div><p class="stars1w" id="qrW"></p>
    <input class="inp" id="qrIn" maxlength="100" placeholder="한 줄 남기기" aria-label="한 줄 독후감" style="width:100%">
    <h4 class="sh-h">누구에게 보여 줄까요?</h4><div class="chips" id="qrVis" style="margin-top:0">${[['all', '모두'], ['friends', '친구만'], ['me', '나만']].map(([k, l]) => `<button type="button" data-vis="${k}" aria-pressed="${k === vis}">${l}</button>`).join('')}</div>
    <button class="fl-link" id="qrLong" style="width:100%;margin-top:8px">길게 쓰고 싶어요 ›</button>
    <button class="sbtn w" id="qrGo" style="margin-top:8px">독후감 남기기</button>`, s => {
    s.querySelector('.stars1').addEventListener('click', e => { const x = e.target.closest('[data-sr]'); if (!x) return; st = +x.dataset.sr; s.querySelectorAll('[data-sr]').forEach(y => y.setAttribute('aria-pressed', +y.dataset.sr <= st)); s.querySelector('#qrW').textContent = STAR_W[st]; });
    s.querySelector('#qrVis').addEventListener('click', e => { const x = e.target.closest('[data-vis]'); if (!x) return; vis = x.dataset.vis; s.querySelectorAll('[data-vis]').forEach(y => y.setAttribute('aria-pressed', y === x)); });
    const line = () => s.querySelector('#qrIn').value.trim();
    s.querySelector('#qrLong').addEventListener('click', () => {
      draft = newDraft(); draft.isbn = b.isbn; draft.book = pickBook(b); draft.rating = st; draft.vis = vis; draft.body = line();
      draftDirty = !!line(); closeSheet(); location.hash = 'rwrite';
    });
    s.querySelector('#qrGo').addEventListener('click', () => {
      const t = line();
      if (!st && t.length < 2) return toast('별점이나 한 줄을 남겨 주세요');
      const now = Date.now(), r = { id: now.toString(36), isbn: b.isbn, book: pickBook(b), title: (t || `${STAR_W[st]}`).slice(0, 60), body: t || STAR_W[st], rating: st, photos: [], vis, status: 'pub', at: now, up: now, short: true };
      reviews.unshift(r); saveRevs(); goalReviewDone(r);
      const M = new Date().getMonth(), Y = new Date().getFullYear(), nth = lib.filter(x => x.status === 'done' && x.doneAt && new Date(x.doneAt).getMonth() === M && new Date(x.doneAt).getFullYear() === Y).length;
      sheet(`<div class="fl-done"><div class="ok">✓</div><h3>독후감을 남겼어요</h3><p style="margin:0;color:var(--mute);font-size:14px;line-height:1.6">${nth ? `이번 달 ${nth}번째 책이에요.<br>` : ''}${M + 1}월 결산 카드에 함께 담았어요.</p></div>
        <button class="sbtn w" id="qdWrap">결산 카드로 자랑하기</button><button class="fl-link" data-x style="width:100%">닫기</button>`,
        s2 => s2.querySelector('#qdWrap').addEventListener('click', () => { closeSheet(); wrapSheet('month'); }));
      if (view === 'result') renderResult();
    });
  });
}

/* 책 정보에서 바로 빌려주기: 친구가 '받았어요'를 누르면 대출이 시작돼요 (19_lend_offer.sql) */
async function lendSheet(b){
  if (!sbUser) return needSave('친구에게 빌려주려면 계정이 있어야 해요.');
  if (!cf.at) { toast('친구 목록을 불러오는 중…'); try { await loadCloudFriends(); } catch {} }
  const fr = cf.friends;
  if (!fr.length) return sheet(`<h3>아직 친구가 없어요</h3><p style="margin:0;color:var(--mute);font-size:14px">친구 코드로 친구를 맺으면 서로 책을 빌려줄 수 있어요.</p><div class="acts"><button class="sbtn ghostb" data-x>닫기</button><button class="sbtn" id="lfGo">친구 추가하기</button></div>`,
    s => s.querySelector('#lfGo').addEventListener('click', () => { closeSheet(); location.hash = 'friends'; }));
  let who = '', weeks = 2;
  sheet(`<div style="display:flex;gap:16px;align-items:center"><span style="width:40px;height:58px;flex:none">${cover(b)}</span><div style="min-width:0"><b style="font-size:17px">${esc(b.title)}</b><br><small style="color:var(--mute)">${esc([authorsOf(b), b.shelf].filter(Boolean).join(' · '))}</small></div></div>
    <h4 class="sh-h">누구에게 빌려줄까요?</h4><div class="fr-pick" id="lfWho">${fr.map(id => `<button type="button" data-fr="${esc(id)}" aria-pressed="false"><span class="av">${esc(nickOf(id).slice(0, 1))}</span>${esc(nickOf(id))}</button>`).join('')}</div>
    <h4 class="sh-h">언제까지?</h4><div class="seg" role="radiogroup" aria-label="빌려주는 기간" id="lfW"></div><p class="shint" id="lfDue" style="text-align:left"></p>
    <button class="sbtn w" id="lfSend" disabled>누구에게 빌려줄지 골라 주세요</button>`, s => {
    const draw = () => {
      s.querySelector('#lfW').innerHTML = [1, 2, 3, 4].map(w => `<button type="button" role="radio" aria-checked="${w === weeks}" data-wk="${w}">${w}주</button>`).join('');
      s.querySelector('#lfDue').textContent = `${fmtD(addDays(today0(), weeks * 7))}까지 · 3일 전에 두 사람 모두에게 알려 드려요`;
      const go = s.querySelector('#lfSend'); go.disabled = !who; go.textContent = who ? `${nickOf(who)}님에게 빌려주기` : '누구에게 빌려줄지 골라 주세요';
    };
    draw();
    s.querySelector('#lfWho').addEventListener('click', e => { const x = e.target.closest('[data-fr]'); if (!x) return; who = x.dataset.fr; s.querySelectorAll('[data-fr]').forEach(y => y.setAttribute('aria-pressed', y === x)); draw(); });
    s.querySelector('#lfW').addEventListener('click', e => { const x = e.target.closest('[data-wk]'); if (x){ weeks = +x.dataset.wk; draw(); } });
    s.querySelector('#lfSend').addEventListener('click', async ev => {
      ev.target.disabled = true;
      const { error } = await sb.rpc('lend_offer', { p_borrower: who, p_isbn: b.isbn, p_book: { title: b.title, authors: b.authors || [], cover: b.cover || '' }, p_weeks: weeks });
      if (error){ ev.target.disabled = false; console.warn(error); return toast('빌려주지 못했어요 · 잠시 뒤 다시 해 주세요'); }
      const nk = nickOf(who); loansAt = 0; loadLoans().catch(() => {});
      sheet(`<div class="fl-done"><div class="ok">✓</div><h3>${esc(nk)}님에게 빌려주기로 했어요</h3><p style="margin:0;color:var(--mute);font-size:14px;line-height:1.6">책을 건네고 ${esc(nk)}님이 '받았어요'를 누르면<br>대출이 시작돼요. 반납일은 꽂다가 챙길게요.</p></div>
        <button class="sbtn w" id="lfToLoans">대출 목록 보기</button><button class="fl-link" data-x style="width:100%">닫기</button>`,
        s2 => s2.querySelector('#lfToLoans').addEventListener('click', () => { closeSheet(); lnTab = 'lent'; location.hash = 'loans'; }));
    });
  });
}

/* 책 정보에서 바로 팔기: 상태만 고르면 값을 추천해요 */
function sellSheet(b){
  if (!sbUser) return needSave('중고로 팔려면 계정이 있어야 해요.');
  const list = parseInt(String(b.price || '').replace(/\D/g, ''), 10) || 0;
  let cond = 'good';
  const rec = () => list ? Math.max(500, Math.round(list * COND_RATE[cond] / 500) * 500) : 3000;
  let price = rec(), typed = false, bb = !isOff(sbUser.id), method = 'points';
  sheet(`<h3 style="margin-bottom:0">중고로 팔기</h3><p style="margin:0;color:var(--mute);font-size:14px">『${esc(b.title)}』${list ? ` · 정가 ${wonN(list)}` : ''}</p>
    ${isOff(sbUser.id) ? '' : `<h4 class="sh-h">어떻게 팔까요?</h4>${bbPick(bb)}`}
    <h4 class="sh-h">책 상태가 어떤가요?</h4><div class="fr-pick" id="slC" style="max-height:none">${Object.entries(COND).map(([k, [lb, ds]]) => `<button type="button" data-cd="${k}" aria-pressed="${k === cond}"><b style="min-width:30px">${lb}</b><small style="color:var(--mute)">${ds}</small></button>`).join('')}</div>
    <div class="stp"><button type="button" data-pd="-500" aria-label="500원 내리기">−</button><input id="slP" inputmode="numeric" aria-label="판매 가격" style="width:150px"><button type="button" data-pd="500" aria-label="500원 올리기">+</button></div>
    <p class="shint" id="slH"></p><p class="shint" id="slBB"></p><div id="slM"></div><p class="shint">사진은 「자세히 올리기」에서 더할 수 있어요</p>
    <button class="sbtn w" id="slGo"></button><button class="fl-link" id="slMore" style="width:100%">사진 · 설명까지 자세히 올리기 ›</button>`, s => {
    const inp = s.querySelector('#slP');
    const draw = keep => {
      if (!keep) inp.value = price.toLocaleString('ko-KR');
      s.querySelector('#slH').textContent = list ? `상태 「${COND[cond][0]}」이면 보통 ${wonN(rec())} 안팎이에요` : '정가를 몰라서 대략 추천했어요';
      s.querySelector('#slGo').textContent = `${wonN(price)}에 ${bb ? '꽂다에 팔기' : '올리기'}`;
      s.querySelector('#slBB').innerHTML = bb ? bbLine(price) + '<br>주문이 들어오면 택배로 보내고 송장 번호만 적으면 돼요' : '';
      s.querySelector('#slM').innerHTML = bb ? bbMethodPick(method) : '';   // 정산 방식: 현금 90% · 포인트 105%
    };
    draw();
    s.querySelector('#bbPick')?.addEventListener('click', e => { const x = e.target.closest('[data-bb]'); if (!x) return; bb = x.dataset.bb === 'true'; s.querySelectorAll('[data-bb]').forEach(y => { y.setAttribute('aria-checked', y === x); y.setAttribute('aria-pressed', y === x); }); draw(true); });
    s.querySelector('#slC').addEventListener('click', e => { const x = e.target.closest('[data-cd]'); if (!x) return; cond = x.dataset.cd; s.querySelectorAll('[data-cd]').forEach(y => y.setAttribute('aria-pressed', y === x)); if (!typed) price = rec(); draw(); });
    s.addEventListener('click', e => { const d = e.target.closest('[data-pd]'); if (d){ price = Math.max(0, price + +d.dataset.pd); typed = true; draw(); }
      const m = e.target.closest('[data-bbmethod]'); if (m){ method = m.dataset.bbmethod; draw(true); } });
    inp.addEventListener('input', () => { price = parseInt(inp.value.replace(/\D/g, '').slice(0, 8), 10) || 0; typed = true; draw(true); });
    const mk = () => ({ ...newSell(), book: b, cond, price: String(price), buyback: bb, buybackMethod: method });
    s.querySelector('#slGo').addEventListener('click', () => { sell = mk(); closeSheet(); $('sellGo').click(); });
    s.querySelector('#slMore').addEventListener('click', () => { sell = mk(); closeSheet(); location.hash = 'sell'; });
  });
}

/* 선 아이콘(1.8px) — 화면에는 이모지 대신 이걸 써요 */
const LINE_IC = {
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  books: '<path d="M4 4h4v16H4zM10 4h4v16h-4z"/><path d="m16 5 3.5-1 2.5 15.5-3.5 1z"/>',
  gift: '<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v7h14v-7M12 8v12"/><path d="M12 8C10 4 6.5 5 8 7.5 9 9 12 8 12 8zM12 8c2-4 5.5-3 4-.5C15 9 12 8 12 8z"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2"/><path d="M11 18.5h2"/>',
  barcode: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M8 8v8M12 8v8M16 8v8"/>',
  cloud: '<path d="M7 18a4.5 4.5 0 1 1 .9-8.9A6 6 0 0 1 19 11a3.5 3.5 0 0 1-.5 7z"/>',
  party: '<path d="m4 20 5-14 9 9z"/><path d="M14 4c0 2 2 2 2 4M19 9c-2 0-2 2-4 2M17 3v1M21 7h-1"/>'
};
const lineIc = (k, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LINE_IC[k] || ''}</svg>`;

/* 홈: 오늘 챙길 일 — 급한 것(지남 · 오늘 · 받은 요청)이 먼저 와요 */
function todoCards(){
  const out = [], P = purposes(), uid = sbUser?.id, hid = store.get('todoHide', {}), day = todayS();
  const th = b => `<span class="td-th" style="background:${palOf(b || {})[0]}">${b?.cover ? `<img src="${esc(b.cover)}" alt="" referrerpolicy="no-referrer">` : ''}</span>`;
  const ic = g => `<span class="td-th ic" aria-hidden="true">${lineIc(g)}</span>`;
  const add = c => { if (hid[c.k] !== day) out.push(c); };
  if (uid) for (const l of loans){
    const t = `『${l.book?.title || '책'}』`, nk = nickOf(l.lender === uid ? l.borrower : l.lender), J = josa(l.book?.title || '책', '을', '를');
    if (l.status === 'offered' && l.borrower === uid) add({ k: 'of:' + l.id, u: 2, tag: ['빌려준대요', ''], th: th(l.book), t: `${nk}님이 ${t}${J} 빌려준대요`, s: `${l.weeks}주 동안 · 책을 받으면 눌러 주세요`, acts: [['괜찮아요', 'offNo'], ['받았어요', 'offOk', 'pri']], l });
    if (l.status === 'requested' && l.lender === uid) add({ k: 'rq:' + l.id, u: 2, tag: ['대출 요청', ''], th: th(l.book), t: `${nk}님이 ${t}${J} 빌리고 싶어해요`, s: `${l.weeks}주 · 수락하면 ${fmtD(addDays(today0(), l.weeks * 7))}까지`, acts: [['거절', 'dec'], ['빌려주기', 'acc', 'pri']], l });
    if (l.status !== 'active' || !l.due) continue;
    const d = dLeft(l.due);
    if (l.lender === uid && l.return_claimed_at) add({ k: 'rc:' + l.id, u: 2, tag: ['반납 확인', 'amber'], th: th(l.book), t: `${nk}님이 ${t}${J} 돌려줬대요`, s: '책을 받았다면 확인해 주세요', acts: [['책을 돌려받았어요', 'conf', 'pri']], l });
    else if (l.lender === uid && d < 0){ const sent = l.nudged_at && Date.now() - new Date(l.nudged_at) < 864e5;
      add({ k: 'od:' + l.id, u: 3, red: true, tag: [`${-d}일 지남`, 'red'], th: th(l.book), t: `${nk}님이 ${t}${J} 아직 안 돌려줬어요`, s: `${fmtD(l.due + 'T00:00:00')}까지였어요 · 연체료 ${(lateDays(l) * 100).toLocaleString('ko-KR')}원`, acts: [['돌려받았어요', 'conf'], [sent ? '알림 보냈어요' : '반납 알림 보내기', 'nudge', 'pri red', sent]], l }); }
    else if (l.borrower === uid && !l.return_claimed_at && d <= 1) add({ k: 'du:' + l.id, u: 3, red: d < 0, tag: [d < 0 ? `${-d}일 지남` : d === 0 ? '오늘' : 'D-1', d < 0 ? 'red' : 'amber'], th: th(l.book),
      t: d < 0 ? `${t} 반납일이 ${-d}일 지났어요` : `${d === 0 ? '오늘' : '내일'}까지 ${nk}님께 ${t}${J} 돌려줘야 해요`, s: `${fmtD(l.due + 'T00:00:00')}까지 · ${nk}님 책`, acts: [[l.extend_weeks ? '연장 요청함' : '연장 요청', 'ext', '', !!l.extend_weeks], ['돌려줬어요', 'ret', 'pri ink']], l });
  }
  if (uid && P.has('club')) for (const a of gAlerts.filter(a => a.act || !seenA[a.k]).slice(0, 2))
    add({ k: 'g:' + a.k, u: a.act ? 2 : 1, tag: ['모임 · 수업', ''], th: ic('pen'), t: a.t.replace(/^.*? · /, ''), s: a.t.split(' · ')[0], acts: [['첨삭 보기', 'go:groups', 'pri']] });
  const r = lib.filter(b => reads(b) && b.status === 'reading').sort((a, b) => (b.touched || 0) - (a.touched || 0))[0];
  if (r && (P.has('log') || P.has('shelf'))){ const tot = +r.pages || 0, pg = tot ? curPage(r) : +r.page || 0, pct = tot ? Math.round(pg / tot * 100) : 0;
    add({ k: 'rd:' + r.isbn, u: 0, tag: ['읽는 중', ''], th: th(r), t: pg ? `『${r.title}』 ${pg}쪽까지 읽었어요` : `『${r.title}』${josa(r.title, '을', '를')} 읽고 있어요`, s: tot ? `${tot}쪽 중 ${pct}%` : '어디까지 읽었는지 기록해 보세요', bar: tot ? pct : null, acts: [['기록하기', 'rec:' + r.isbn], ['+10쪽 기록', 'p10:' + r.isbn, 'pri']] }); }
  { const M = new Date().getMonth(), Y = new Date().getFullYear(), n = lib.filter(b => b.status === 'done' && b.doneAt && new Date(b.doneAt).getMonth() === M && new Date(b.doneAt).getFullYear() === Y).length;
    if (n) add({ k: 'wr:' + Y + M, u: 0, tag: [`${M + 1}월 결산`, 'gray'], th: ic('books'), t: `이번 달 ${n}권을 읽었어요`, s: '결산 카드로 친구들에게 자랑해 보세요', acts: [['결산 카드 보기', 'wrap', 'pri']] }); }
  if (gmOpen) add({ k: 'game:' + day, u: 0.5, tag: ['이벤트', 'amber'], th: ic('gift'), t: '책 제목 맞히기 · 받고 싶은 간식을 골라요', s: '표지에서 가려진 말을 5개 중 4개 맞히면 그 상품을 드려요', acts: [['도전하기', 'go:game', 'pri']] });
  if (uid && rvEvent() && RV_RW.points > 0 && store.get('rvPtDay') !== day) add({ k: 'rvpt', u: 0, tag: ['이벤트', 'amber'], th: ic('pen'), t: `공개 독후감 쓰면 ${ptN(RV_RW.points)}`, s: `전체 공개 · ${RV_RW.min_chars}자 이상 · 책당 1회`, acts: [['독후감 쓰기', 'go:rwrite', 'pri']] });
  if (profile && canInstall()) add({ k: 'install', u: 0, tag: ['앱처럼 쓰기', 'gray'], th: ic('phone'), t: '꽂다를 홈 화면에 추가해 보세요', s: '앱처럼 바로 열리고, 반납일 · 숙제를 챙기기 쉬워져요', acts: [['설치하기', 'install', 'pri']] });
  const noBooks = !lib.filter(owns).length;
  if (!noBooks && P.has('lend') && !loans.length) add({ k: 'p-lend', u: 0.8, tag: ['빌려주기', ''], th: ic('books'), t: '친구에게 빌려준 책을 기록해 보세요', s: '누가 가져갔는지, 언제 돌려받는지 꽂다가 챙겨요', acts: [['친구 추가하기', 'go:friends', 'pri']] });
  if (!noBooks && P.has('club') && !(grp.list || []).length) add({ k: 'p-club', u: 0.8, tag: ['모임 · 수업', ''], th: ic('pen'), t: '모임이나 수업에 들어가 보세요', s: '초대 코드가 있으면 바로 들어가고, 없으면 새로 만들어요', acts: [['모임 · 수업 보기', 'go:groups', 'pri']] });
  if (noBooks) for (let i = out.length - 1; i >= 0; i--) if (/^(game:|rvpt|install)/.test(out[i].k)) out.splice(i, 1);   // 책이 없을 땐 첫 책 꽂기에 집중
  if (noBooks) add({ k: 'first', u: 1.5, tag: ['시작', 'green'], th: ic('barcode'), t: '첫 책을 꽂아 볼까요?', s: '책 뒷면 바코드를 비추면 바로 서재에 들어가요', acts: [['바코드로 꽂기', 'go:scan', 'pri']] });
  else if (sb && !sbUser) add({ k: 'save', u: 0, tag: ['저장', 'gray'], th: ic('cloud'), t: `꽂은 책 ${lib.filter(owns).length}권을 계정에 저장해 보세요`, s: '폰을 바꿔도 서재가 그대로 남아요', acts: [['저장하기', 'go:save', 'pri']] });
  return out.sort((a, b) => b.u - a.u);
}
let todoList = [];
function drawTodo(){
  todoList = todoCards();
  const urgent = todoList.filter(c => c.u >= 2).length;
  $('homeH').innerHTML = urgent ? `오늘 챙길 일이<br>${urgent}개 있어요` : '오늘은 어떤 책을<br>꽂아볼까요?';
  // 꽉 찬 색 버튼은 화면에 하나만: 맨 위 카드의 주요 버튼만 채우고, 나머지 카드는 연한 파랑으로 둬요. 빨강·검정 버튼은 쓰지 않아요
  let filled = false;
  const btnCls = cls => { if (!/\bpri\b/.test(cls || '')) return cls || ''; if (filled) return 'tint'; filled = true; return 'pri'; };
  // 카드는 한 번에 하나만: 가장 급한 것 하나를 보여 주고, ✕로 닫으면(오늘은 숨기기) 다음 카드가 나와요
  $('todo').innerHTML = todoList.slice(0, 1).map((c, i) => `<div class="td${c.red ? ' red' : ''}"><div class="td-top">${c.th}<div class="td-tx"><span class="td-tag ${c.tag[1]}">${esc(c.tag[0])}</span><b>${esc(c.t)}</b><small>${esc(c.s)}</small></div><button class="td-x" data-tdx="${i}" aria-label="오늘은 숨기기">✕</button></div>
    ${c.bar != null ? `<div class="td-bar"><i style="width:${c.bar}%"></i></div>` : ''}<div class="td-acts">${c.acts.map(([lb, k, cls, dis]) => `<button class="${btnCls(cls)}" data-tda="${esc(k)}" data-ti="${i}"${dis ? ' disabled style="opacity:.55"' : ''}>${esc(lb)}</button>`).join('')}</div></div>`).join('')
    + (todoList.length > 1 ? `<p class="td-more">챙길 일 ${todoList.length - 1}개 더 · ✕로 넘겨 보세요</p>` : '');
}
$('todo').addEventListener('click', async e => {
  const x = e.target.closest('[data-tdx]');
  if (x){ const c = todoList[+x.dataset.tdx]; const hid = store.get('todoHide', {}); for (const k in hid) if (hid[k] !== todayS()) delete hid[k]; hid[c.k] = todayS(); store.set('todoHide', hid); toast('오늘은 숨길게요 · 내일 다시 알려 드려요'); return drawTodo(); }
  const a = e.target.closest('[data-tda]'); if (!a || a.disabled) return;
  const c = todoList[+a.dataset.ti], k = a.dataset.tda;
  if (k.startsWith('go:')) return location.hash = k.slice(3);
  if (k === 'wrap') return wrapSheet('month');
  if (k === 'install') return installNow();
  if (k.startsWith('rec:')) return recordSheet(findBook(k.slice(4)));
  if (k.startsWith('p10:')){ const b = findBook(k.slice(4)); if (!b) return; current = b; isOwned = true;
    if (+b.pages){ setPage(curPage(b) + 10); if (b.page >= b.pages){ b.status = 'done'; b.progress = 100; } } else { b.page = (+b.page || 0) + 10; }
    touch(); drawTodo(); renderHome(); if (b.status === 'done') finishedSheet(b); else toast(`${b.page}쪽까지 기록했어요`); return; }
  if (k === 'conf') return returnSheet(c.l);
  a.disabled = true;
  if (await loanAct(c.l, k)) drawTodo(); else a.disabled = false;
});
$('books').addEventListener('click', e => { if (e.target.closest('#libFindT')) showCands(''); if (e.target.closest('#libFindQ')) showCands($('q').value.trim()); });
$('libAdd').addEventListener('click', () => showCands($('q').value.trim()));   // 서재에서 바로 검색해서 꽂기 (검색어가 있으면 그걸로)

/* 넓은 화면 메뉴: 접기 · 휴대폰에서 열기 */
const navFold = on => { document.documentElement.classList.toggle('navMin', on); $('navFold').setAttribute('aria-expanded', String(!on)); $('navFold').querySelector('.wl').textContent = on ? '메뉴 펼치기' : '메뉴 접기'; $('navFold').setAttribute('aria-label', on ? '메뉴 펼치기' : '메뉴 접기'); };
navFold(store.get('navMin', false));
$('navFold').addEventListener('click', () => { const on = !document.documentElement.classList.contains('navMin'); store.set('navMin', on); navFold(on); });
$('navPhone').addEventListener('click', () => {
  const url = location.origin + '/';
  sheet(`<h3>휴대폰에서도 꽂다를 써요</h3>
    <p style="margin:0 0 12px;color:var(--mute);font-size:14px;line-height:1.6">휴대폰 카메라로 아래 그림을 비추거나, 인터넷 창에 주소를 넣으세요. 같은 계정으로 로그인하면 서재가 그대로 보여요. 열고 나서 「홈 화면에 추가」를 누르면 앱처럼 써요.</p>
    <div style="display:flex;justify-content:center;margin-bottom:10px"><img src="https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=8&data=${encodeURIComponent(url)}" width="180" height="180" alt="꽂다 주소 QR 코드" style="border-radius:12px;border:1px solid var(--line);background:#fff" onerror="this.remove()"></div>
    <p style="margin:0 0 12px;text-align:center;font-size:17px;font-weight:700">${esc(url.replace(/^https:\/\//, '').replace(/\/$/, ''))}</p>
    <div class="acts"><button class="sbtn ghostb" data-x>닫기</button><button class="sbtn" id="phCopy">주소 복사</button></div>`,
    s2 => s2.querySelector('#phCopy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(url); toast('주소를 복사했어요 · 내 카톡으로 보내서 휴대폰에서 열어 보세요'); } catch { toast(url); } }));
});

addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && profile && !gs.att.days.includes(todayS())){ checkin(); goalRefresh(); } });

/* ---------- 책 제목 맞히기 게임 (26 · 30 · 31_game_*.sql, 디자인: GPick · GQuiz · GReveal · GResult · GReceive) ----------
   난이도 → 간식을 고르고, 표지에서 가려진 한 단어를 한 문제씩 맞혀요. 제한시간은 서버 시각으로 재고,
   답할 때마다 정답을 보여줘요. 5문제 중 4문제 이상 맞히면 고른 간식을 드려요(추첨 없음). 가입 전에도 할 수 있어요 */
const GM_SNACK = {"chupa": "<rect x=\"38\" y=\"40\" width=\"4\" height=\"30\" rx=\"2\" fill=\"#F3F6F9\" stroke=\"#8793A0\" stroke-width=\"1.5\"/><circle cx=\"40\" cy=\"28\" r=\"17\" fill=\"#F7A23B\" stroke=\"#B26A12\" stroke-width=\"2\"/><path d=\"M40 28c0-6 8-6 8 0s-12 9-15 0 7-13 15-9\" fill=\"none\" stroke=\"#FFF4E2\" stroke-width=\"3\" stroke-linecap=\"round\"/><path d=\"M34 44l6-3 6 3\" fill=\"#F3F6F9\" stroke=\"#8793A0\" stroke-width=\"1.5\" stroke-linejoin=\"round\"/>", "sour": "<g transform=\"rotate(-14 40 40)\"><rect x=\"18\" y=\"20\" width=\"44\" height=\"40\" rx=\"6\" fill=\"#FFFFFF\" stroke=\"#C42D45\" stroke-width=\"2\"/><rect x=\"18\" y=\"20\" width=\"44\" height=\"12\" rx=\"6\" fill=\"#F07A8A\"/><rect x=\"18\" y=\"48\" width=\"44\" height=\"12\" rx=\"6\" fill=\"#F7C744\"/><rect x=\"26\" y=\"34\" width=\"12\" height=\"12\" rx=\"3\" fill=\"#F07A8A\"/><rect x=\"42\" y=\"34\" width=\"12\" height=\"12\" rx=\"3\" fill=\"#F7C744\"/></g>", "mentos": "<rect x=\"12\" y=\"28\" width=\"56\" height=\"24\" rx=\"12\" fill=\"#BFE6DA\" stroke=\"#1F7A4D\" stroke-width=\"2\"/><path d=\"M24 28v24M36 28v24M48 28v24\" stroke=\"#1F7A4D\" stroke-width=\"1.5\" opacity=\"0.5\"/><ellipse cx=\"62\" cy=\"40\" rx=\"6\" ry=\"12\" fill=\"#FFFFFF\" stroke=\"#1F7A4D\" stroke-width=\"2\"/><circle cx=\"62\" cy=\"40\" r=\"3\" fill=\"#BFE6DA\"/>", "jinramen": "<path d=\"M16 14c8-4 40-4 48 0l-2 5 2 5-2 5 2 5-2 5 2 5-2 5 2 5-2 5 2 3c-8 4-40 4-48 0l2-3-2-5 2-5-2-5 2-5-2-5 2-5-2-5 2-5-2-5z\" fill=\"#F6A13A\" stroke=\"#B26A12\" stroke-width=\"2\" stroke-linejoin=\"round\"/><circle cx=\"40\" cy=\"42\" r=\"13\" fill=\"#FFF1D6\"/><path d=\"M30 42h20\" stroke=\"#B26A12\" stroke-width=\"2\" stroke-linecap=\"round\"/><path d=\"M33 38c2-2 4 2 6 0s4 2 6 0 4 2 6 0\" fill=\"none\" stroke=\"#F6A13A\" stroke-width=\"2\" stroke-linecap=\"round\"/><rect x=\"26\" y=\"20\" width=\"28\" height=\"6\" rx=\"3\" fill=\"#FFFFFF\" opacity=\"0.8\"/>", "vita500": "<rect x=\"31\" y=\"10\" width=\"18\" height=\"9\" rx=\"2\" fill=\"#F7C744\" stroke=\"#B26A12\" stroke-width=\"2\"/><path d=\"M32 19h16v6c6 3 8 8 8 14v26a5 5 0 0 1-5 5H29a5 5 0 0 1-5-5V39c0-6 2-11 8-14z\" fill=\"#C97A2B\" stroke=\"#7A4A0C\" stroke-width=\"2\" stroke-linejoin=\"round\"/><rect x=\"24\" y=\"42\" width=\"32\" height=\"16\" fill=\"#FFE27A\"/><path d=\"M30 50h20\" stroke=\"#B26A12\" stroke-width=\"2\" stroke-linecap=\"round\"/><path d=\"M30 30c2-1 4-2 6-2\" stroke=\"#FFFFFF\" stroke-width=\"2\" stroke-linecap=\"round\" opacity=\"0.6\"/>", "jjapa": "<path d=\"M16 14c8-4 40-4 48 0l-2 5 2 5-2 5 2 5-2 5 2 5-2 5 2 5-2 5 2 3c-8 4-40 4-48 0l2-3-2-5 2-5-2-5 2-5-2-5 2-5-2-5 2-5-2-5z\" fill=\"#2A2F38\" stroke=\"#0E1621\" stroke-width=\"2\" stroke-linejoin=\"round\"/><circle cx=\"40\" cy=\"42\" r=\"13\" fill=\"#5A3A22\"/><path d=\"M33 39c2-2 4 2 6 0s4 2 6 0 4 2 6 0\" fill=\"none\" stroke=\"#C98A4B\" stroke-width=\"2\" stroke-linecap=\"round\"/><rect x=\"26\" y=\"20\" width=\"28\" height=\"6\" rx=\"3\" fill=\"#F7C744\"/>", "shinramen": "<path d=\"M16 14c8-4 40-4 48 0l-2 5 2 5-2 5 2 5-2 5 2 5-2 5 2 5-2 5 2 3c-8 4-40 4-48 0l2-3-2-5 2-5-2-5 2-5-2-5 2-5-2-5 2-5-2-5z\" fill=\"#D8343F\" stroke=\"#8E1D27\" stroke-width=\"2\" stroke-linejoin=\"round\"/><circle cx=\"40\" cy=\"42\" r=\"13\" fill=\"#FFE3DE\"/><path d=\"M33 39c2-2 4 2 6 0s4 2 6 0 4 2 6 0\" fill=\"none\" stroke=\"#D8343F\" stroke-width=\"2\" stroke-linecap=\"round\"/><rect x=\"26\" y=\"20\" width=\"28\" height=\"6\" rx=\"3\" fill=\"#FFFFFF\" opacity=\"0.85\"/>", "crunky": "<g transform=\"rotate(-10 40 40)\"><path d=\"M10 30h6l-2 10 2 10h-6z\" fill=\"#E7EBF0\" stroke=\"#8793A0\" stroke-width=\"1.5\"/><rect x=\"16\" y=\"28\" width=\"48\" height=\"24\" rx=\"3\" fill=\"#D8343F\" stroke=\"#8E1D27\" stroke-width=\"2\"/><path d=\"M70 30h-6l2 10-2 10h6z\" fill=\"#E7EBF0\" stroke=\"#8793A0\" stroke-width=\"1.5\"/><rect x=\"22\" y=\"34\" width=\"36\" height=\"12\" rx=\"2\" fill=\"#6B3F22\"/><circle cx=\"28\" cy=\"38\" r=\"1.6\" fill=\"#F7E1B5\"/><circle cx=\"35\" cy=\"42\" r=\"1.6\" fill=\"#F7E1B5\"/><circle cx=\"42\" cy=\"37\" r=\"1.6\" fill=\"#F7E1B5\"/><circle cx=\"49\" cy=\"42\" r=\"1.6\" fill=\"#F7E1B5\"/><circle cx=\"54\" cy=\"37\" r=\"1.6\" fill=\"#F7E1B5\"/></g>", "banana": "<rect x=\"30\" y=\"10\" width=\"20\" height=\"8\" rx=\"3\" fill=\"#2A56C6\" stroke=\"#1D3F8F\" stroke-width=\"2\"/><path d=\"M31 18h18v4c10 4 14 12 14 22 0 14-8 24-23 24S17 58 17 44c0-10 4-18 14-22z\" fill=\"#FFE27A\" stroke=\"#B26A12\" stroke-width=\"2\" stroke-linejoin=\"round\"/><path d=\"M24 46h32\" stroke=\"#FFFFFF\" stroke-width=\"10\" opacity=\"0.55\"/><path d=\"M28 30c3-2 6-3 9-3\" stroke=\"#FFFFFF\" stroke-width=\"2.5\" stroke-linecap=\"round\"/>", "almond": "<rect x=\"27\" y=\"8\" width=\"4\" height=\"26\" rx=\"2\" fill=\"#7A4A22\"/><rect x=\"34\" y=\"6\" width=\"4\" height=\"28\" rx=\"2\" fill=\"#7A4A22\"/><rect x=\"41\" y=\"9\" width=\"4\" height=\"25\" rx=\"2\" fill=\"#7A4A22\"/><rect x=\"48\" y=\"7\" width=\"4\" height=\"27\" rx=\"2\" fill=\"#7A4A22\"/><circle cx=\"29\" cy=\"14\" r=\"1.3\" fill=\"#F7E1B5\"/><circle cx=\"43\" cy=\"16\" r=\"1.3\" fill=\"#F7E1B5\"/><circle cx=\"36\" cy=\"12\" r=\"1.3\" fill=\"#F7E1B5\"/><rect x=\"20\" y=\"28\" width=\"40\" height=\"40\" rx=\"4\" fill=\"#2E8B57\" stroke=\"#1F6B47\" stroke-width=\"2\"/><rect x=\"26\" y=\"40\" width=\"28\" height=\"12\" rx=\"6\" fill=\"#F7E1B5\"/><path d=\"M20 34h40\" stroke=\"#1F6B47\" stroke-width=\"2\"/>", "gs5000": "<rect x=\"10\" y=\"22\" width=\"60\" height=\"38\" rx=\"6\" fill=\"#2A56C6\" stroke=\"#1D3F8F\" stroke-width=\"2\"/><rect x=\"56\" y=\"22\" width=\"7\" height=\"38\" fill=\"#F7C744\"/><path d=\"M59.5 22c-6-8-14-6-10 0M59.5 22c6-8 14-6 10 0\" fill=\"none\" stroke=\"#F7C744\" stroke-width=\"3\" stroke-linecap=\"round\"/><text x=\"15\" y=\"46\" font-family=\"Noto Sans KR, sans-serif\" font-size=\"11\" font-weight=\"700\" fill=\"#FFFFFF\">5,000원</text><rect x=\"18\" y=\"50\" width=\"20\" height=\"3\" rx=\"1.5\" fill=\"#FFFFFF\" opacity=\"0.6\"/>"};   // 간식 그림 (디자인 GSnacks)
const gmSnack = (k, s = 40) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 80 80">${GM_SNACK[k] || ''}</svg>`;
let gm = { st: null, feed: [], step: 'tier', tier: null, item: null, run: null, q: null, rev: null, fin: null, marks: [], busy: false, hide: false }, gmOpen = null, gmTick = 0;
const GM_TIER = {
  easy: { c: ['#E1F2EA', '#1F6B47', '#1F7A4D'], bars: 1, rule: '초성 힌트 3번 · 시간 제한 없음' },
  normal: { c: ['#DDE7FA', '#1D3F8F', '#2A56C6'], bars: 2, rule: '초성 힌트 2번 · 문제당 15초' },
  hard: { c: ['#FBE3E6', '#A1263A', '#C42D45'], bars: 3, rule: '초성 힌트 1번 · 문제당 10초' },
  review: { c: ['#FBEBD3', '#7A4A0C', '#B26A12'], pen: true, rule: '초성 힌트 없음 · 문제당 10초' } };
const GM_X = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12"/><path d="M18 6 6 18"/></svg>';
const GM_BACK = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>';
const GM_CLOCK = c => `<svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5" fill="#FFFFFF"/><path d="M12 7.5V12l3 2"/></svg>`;
function gmBadge(tier, sm){
  const T = GM_TIER[tier] || GM_TIER.easy, lb = (gm.st?.tiers || []).find(t => t.tier === tier)?.label || tier;
  return `<span class="gm-badge${sm ? ' sm' : ''}" style="background:${T.c[0]};color:${T.c[1]}">${esc(lb)}</span>`;
}
const gmLeftN = it => it.left == null || it.left > 1e8 ? null : Math.max(0, it.left);
const gmAgo = t => { const m = Math.max(0, Math.round((Date.now() - new Date(t)) / 6e4)); return m < 1 ? '방금' : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.round(m / 60)}시간 전` : `${Math.round(m / 1440)}일 전`; };
const gmLeftTime = t => { const h = Math.max(0, (new Date(t) - Date.now()) / 36e5); return h >= 24 ? `${Math.floor(h / 24)}일 ${Math.floor(h % 24)}시간` : `${Math.max(1, Math.floor(h))}시간`; };
const gmGuestLeft = () => store.get('gameGuest', null) || gm.guestOk === false || store.get('gameGuestUsed', 0) ? 0 : 1;   // 가입 없이는 처음 한 판만
const gmChances = (rv = false) => gm.st?.admin ? 99 : sbUser ? (gm.st?.chances || []).filter(c => (c.stage === 3) === rv).length : rv ? 0 : gmGuestLeft();   // 1 · 2단계 도전(쉬움 · 보통 · 어려움) / 3단계 도전(독후감)
const GM_DRAW = '3개 10% · 4개 15% · 5개 50%';
const gmNextStage = (tier) => tier === 'review' ? 3 : !sbUser || gm.st?.admin ? 1 : Math.min(9, ...(gm.st?.chances || []).filter(c => c.stage < 3).map(c => c.stage));
const gmRuleLine = stg => stg === 2 ? `3개 이상 맞히면 추첨해요 (${GM_DRAW})` : '5문제 중 4개를 맞히면 고른 간식을 드려요';
const gmStage = st => !sbUser ? 1 : st.has_review ? 3 : (st.chances || []).some(c => c.source === 'first') ? 1 : 2;
const gmCta = (label, attrs = '', off = false) => `<div class="gm-cta"><button type="button" class="gm-go" ${attrs} ${off ? 'disabled' : ''}>${label}</button></div>`;
async function renderGame(){
  const box = $('gameBody');
  if (!sb){ box.innerHTML = '<div class="mk-empty">게임은 서버가 연결돼야 할 수 있어요</div>'; return; }
  if (!gm.run && !gm.fin) box.innerHTML = '<div class="mk-empty">불러오는 중…</div>';
  const ga = store.get('gameGuest', null);   // 가입 전에 통과한 판 → 가입 뒤 상품으로
  if (sbUser && ga){
    store.set('gameGuest', null);
    if (Date.now() - (ga.at || 0) < 864e5){ const { data } = await sb.rpc('game_claim_guest', { p_attempt: ga.id });
      if (data && !data.error){ gm.fin = { ...data, correct: ga.correct ?? data.correct, total: 5, item: ga.item, tier: ga.tier, done: true }; gm.marks = ga.marks || []; }
      else if (data?.error === 'used') toast('첫 판 도전은 이미 썼어요. 다른 도전으로 해 보세요'); }
  }
  await gmLoad();
  if (view === 'game') drawGame();
}
async function gmLoad(){
  const [s, f, g] = await Promise.all([sb.rpc('game_status'), sb.rpc('game_feed'), sbUser ? null : sb.rpc('game_guest_ok', { p_device: gmDeviceId() })]);
  if (!s.error) gm.st = s.data; gm.feed = f.data || []; gm.guestOk = g && !g.error ? !!g.data : null;
  gmOpen = !!(gm.st && (gm.st.open || gm.st.admin));
}
function drawGame(){
  clearInterval(gmTick); document.documentElement.classList.remove('gm-lock');
  if (gm.run && gm.rev) return drawGameRev();
  if (gm.run && gm.q) return drawGameQ();
  if (gm.fin) return drawGameFin();
  if (gm.step === 'snack' && gm.tier) return drawGameSnack();
  return drawGameTier();
}
/* ① 난이도 고르기 */
function drawGameTier(){
  const st = gm.st || {}, box = $('gameBody');
  if (!st.open && !st.admin){ box.innerHTML = `<div class="gm-head"><a class="gm-ib" href="#home" aria-label="닫기">${GM_X}</a></div><div class="gm-h"><h1>책 제목 맞히기,<br>곧 열려요</h1><p>책 표지에서 가려진 한 단어를 맞히는 게임이에요. 열리면 홈에서 알려 드릴게요.</p></div>`; return; }
  const adm = !!st.admin, n = gmChances(), nR = gmChances(true), used = new Set(st.used || []), ch = st.chances || [], stg = gmStage(st);
  const wins = (st.wins || []).filter(w => !w.claimed_at), won = (st.wins || []).filter(w => w.claimed_at);
  const nFriend = ch.filter(c => c.source === 'friend').length + (used.has('friend') ? 1 : 0);
  const empty = sbUser ? !n && !nR : !n;   // 손님은 처음 한 판만
  const tiers = (st.tiers || []).filter(t => !t.need_review);   // 독후감(3단계)은 목록에 없어요: 독후감을 쓰면 '응모하기' 팝업으로 들어와요
  box.innerHTML = `<div class="gm-head"><span></span><span class="gm-step"><b>1</b> / 2 · 난이도</span><a class="gm-ib" href="#home" aria-label="닫기">${GM_X}</a></div>
    ${!st.open ? '<p class="refund" style="margin:0"><b>운영자 미리보기</b> · 아직 닫혀 있어요. 맨 아래 운영 칸에서 열 수 있어요.</p>' : ''}
    ${wins.map(w => `<div class="gm-unclaimed fadeup">${gmSnack(w.item, 52)}<span class="grow"><b>${esc(w.label)}${josa(w.label, '을', '를')} 아직 안 받았어요</b><small>${gmLeftTime(w.expires_at)} 안에 받아 주세요</small></span><button type="button" data-gmclaim="${w.id}">받기</button></div>`).join('')}
    <div class="gm-h"><h1>${empty ? '오늘 도전을 다 썼어요' : '난이도를 골라 주세요'}</h1>
      <p>${empty ? (sbUser ? '도전을 더 받으면 바로 할 수 있어요' : '가입 없이는 처음 한 판만 할 수 있어요. 가입하면 바로 더 할 수 있어요') : gmRuleLine(gmNextStage())}</p>
      <span class="gm-chip">${adm ? '운영자 · 무제한 테스트 (수량 · 당첨 소식에 안 들어가요)' : sbUser ? `남은 도전 ${n}번${nR ? ` · 독후감 ${nR}번` : ''}` : n ? '가입 없이 1번 도전할 수 있어요' : '가입 없이 하는 판은 다 했어요'}</span>
      <ol class="gm-stages" aria-label="단계">${[['첫 도전', '가입 없이'], ['회원', '가입 · 매일 · 친구'], ['독후감', '독후감 쓰면']].map(([a, b], i) => `<li class="${i + 1 === stg ? 'on' : i + 1 < stg ? 'done' : ''}"${i + 1 === stg ? ' aria-current="step"' : ''}><b>${i + 1}단계 ${a}</b><small>${b}</small></li>`).join('')}</ol></div>
    <div class="gm-tiers" role="radiogroup" aria-label="난이도">${tiers.map(t => {
      const its = (st.items || []).filter(i => i.tier === t.tier), lock = !adm && (t.need_review ? !nR : !n), left = its.reduce((a, i) => a + (gmLeftN(i) ?? 0), 0), on = gm.tier === t.tier;
      return `<button type="button" class="gm-tier${on ? ' on' : ''}${lock ? ' lock' : ''}" role="radio" aria-checked="${on}" data-gmtier="${t.tier}" ${lock ? 'aria-disabled="true"' : ''}>
        <span class="tx"><b>${esc(t.label)}</b><small>${lock ? (t.need_review ? '독후감 도전을 썼어요' : '남은 도전이 없어요') : GM_TIER[t.tier]?.rule || ''}</small></span>
        <span class="sn${lock || empty ? ' dim' : ''}" aria-hidden="true">${its.map(i => `<span style="opacity:${gmLeftN(i) === 0 ? .35 : 1}">${gmSnack(i.key, 28)}</span>`).join('')}</span>
        <span class="gm-radio" aria-hidden="true">${on ? '✓' : ''}</span></button>`; }).join('')}</div>
    ${nR && !adm ? `<div class="gm-tip"><span class="grow">독후감 간식에 응모할 수 있어요</span><button type="button" class="gm-mini" id="gmRvOpen">응모하기</button></div>` : ''}
    ${adm ? '<button type="button" class="gm-link gm-next3" id="gmRvOpen">독후감 응모 팝업 미리보기 (운영자) ›</button>' : ''}
    ${!st.has_review && sbUser && !adm ? '<button type="button" class="gm-link gm-next3" data-gmgo="rwrite">독후감(전체 공개 50자 이상)을 쓰면 3단계 응모가 열려요 ›</button>' : ''}
    <section id="gmMore" class="gm-card2" aria-label="도전 더 받기"><h2>도전 더 받기</h2>
      <div class="gm-row2"><span class="grow">회원가입하면 +1번</span>${sbUser ? '<span class="gm-mini done">✓ 받았어요</span>' : '<button type="button" class="gm-mini" data-gmgo="login">가입하기</button>'}</div>
      <div class="gm-row2"><span class="grow">친구가 내 링크로 가입하고 도전하면 +1번<small>지금 ${nFriend} / 10명</small></span>${sbUser ? '<button type="button" class="gm-mini" id="gmShare">링크 복사</button>' : '<span class="gm-mini done">가입 후</span>'}</div>
      <div class="gm-row2"><span class="grow">내일부터 하루에 1번씩 더 생겨요</span><small>${ch.some(c => c.source === 'day') ? '오늘 받았어요' : '내일 0시'}</small></div></section>
    ${gm.feed.length ? `<section class="gm-card2" aria-label="당첨 소식"><h2>방금 받은 사람들</h2>${gm.feed.slice(0, 6).map(f => `<div class="gm-feed">${gmSnack(f.item, 32)}<span class="grow"><b>${esc(f.who)}님</b> · ${esc(f.label)}</span><small>${gmAgo(f.at)}</small></div>`).join('')}</section>` : ''}
    ${won.length ? `<section class="gm-card2"><h2>내 간식</h2>${won.map(w => `<div class="gm-feed">${gmSnack(w.item, 32)}<span class="grow">${esc(w.label)}${w.brand ? ` · ${esc(w.brand)}` : ''}</span><small>${w.test ? '테스트' : w.sent_at ? '보냈어요' : w.review ? '독후감 확인 중' : '보내는 중'}</small></div>`).join('')}</section>` : ''}
    ${gmRules(st)}${st.admin ? '<div id="gmAdmin" class="gm-card2"><h2>운영</h2><small>불러오는 중…</small></div>' : ''}
    ${empty && !sbUser ? gmCta('가입하고 더 도전하기', 'data-gmgo="login"') : empty ? gmCta('도전 더 받기', 'data-gmjump="gmMore"') : gm.tier ? gmCta(`${esc((st.tiers || []).find(t => t.tier === gm.tier)?.label || '')} 간식 보기`, 'id="gmToSnack"') : gmCta('난이도를 골라 주세요', '', true)}`;
  if (st.admin) gmAdmin();
}
/* 독후감을 쓰면: 응모하기 팝업 → 독후감 간식 고르기 */
function gmReviewSheet(preview){
  const st = gm.st || {}, its = (st.items || []).filter(i => i.tier === 'review');
  sheet(`<div class="gm gm-rvpop"><h3>독후감 간식에 응모할 수 있어요</h3>
    <p>독후감을 써 줘서 고마워요. 5문제 중 4개를 맞히면 고른 간식을 드려요. 응모는 1번이고, 독후감을 확인한 뒤 보내요.</p>
    <div class="sn">${its.map(i => `<span>${gmSnack(i.key, 40)}<small>${esc(i.label)}</small></span>`).join('')}</div>
    ${preview ? '<p class="refund" style="margin:0">운영자 미리보기예요</p>' : ''}
    <div class="acts"><button class="sbtn ghostb" data-x>나중에</button><button class="sbtn" id="gmRvGo">응모하기</button></div></div>`);
}
async function gmReviewPopup(){   // 서버에 독후감이 올라간 뒤 불러요: 3단계 도전이 생겼으면 팝업
  if (!sb || !sbUser) return;
  const { data } = await sb.rpc('game_status'); if (!data || !(data.open || data.admin)) return;
  gm.st = data;
  if (!(data.chances || []).some(c => c.stage === 3)) return;
  if (sessionStorage.getItem('gmRvPop') === sbUser.id) return;   // 한 번 열면 다시 띄우지 않아요(게임 화면에서는 다시 보여요)
  sessionStorage.setItem('gmRvPop', sbUser.id); gmReviewSheet(false);
}
document.addEventListener('click', e => {
  if (!e.target.closest('#gmRvGo')) return;
  closeSheet(); gm.tier = 'review'; gm.step = 'snack'; gm.item = null; gm.fin = null;
  if (location.hash === '#game') drawGame(); else location.hash = 'game';
});
/* ② 간식 고르기 */
function drawGameSnack(){
  const st = gm.st || {}, its = (st.items || []).filter(i => i.tier === gm.tier);
  const ok = i => st.admin || gmLeftN(i) !== 0;
  if (gm.item && !its.some(i => i.key === gm.item && ok(i))) gm.item = null;
  if (!gm.item) gm.item = its.find(ok)?.key || null;
  const sel = its.find(i => i.key === gm.item);
  $('gameBody').innerHTML = `<div class="gm-head"><button type="button" class="gm-ib" id="gmToTier" aria-label="난이도 다시 고르기">${GM_BACK}</button><span class="gm-step"><b>2</b> / 2 · 간식</span><a class="gm-ib" href="#home" aria-label="닫기">${GM_X}</a></div>
    <div class="gm-h"><h1>어떤 간식을 받을까요?</h1><button type="button" class="gm-tierline" id="gmToTier2">${gmBadge(gm.tier)}<span>${GM_TIER[gm.tier]?.rule || ''}</span></button></div>
    <div class="gm-snacks" role="radiogroup" aria-label="간식">${its.map(i => { const l = gmLeftN(i), out = l === 0 && !st.admin, on = gm.item === i.key, low = l != null && l <= 2 && !out, pct = l != null && i.daily ? Math.round(l / i.daily * 100) : 100;
      return `<button type="button" class="gm-snack${on ? ' on' : ''}${out ? ' out' : ''}" role="radio" aria-checked="${on}" data-gmitem="${i.key}" ${out ? 'aria-disabled="true"' : ''}>${gmSnack(i.key, 72)}
        <span class="grow"><b>${esc(i.label)}</b><small class="${low ? 'low' : ''}">${out ? '오늘 다 나갔어요' : l == null ? '' : `오늘 ${l}개 남음`} <i>· ${out ? '내일 다시 채워져요' : `하루 ${i.daily ?? '-'}개`}</i></small>
        <span class="bar" aria-hidden="true"><i style="width:${out ? 0 : pct}%;background:${low ? '#B26A12' : '#2A56C6'}"></i></span></span><span class="gm-radio" aria-hidden="true">${on ? '✓' : ''}</span></button>`; }).join('')}</div>
    <p class="gm-note">${gmNextStage(gm.tier) === 2 ? `이번 판은 2단계예요 · ${gmRuleLine(2)}` : gmRuleLine(1)}. 도전하는 동안 수량이 다 나가면 도전을 돌려드려요.</p>
    ${sel ? gmCta(`${esc(sel.label)} 걸고 도전하기`, 'id="gmStart"') : gmCta('간식을 골라 주세요', '', true)}`;
}
function gmRules(st){
  const end = st.ends_at ? new Date(st.ends_at) : null;
  return `<details class="gm-card2 gm-rules"><summary>유의사항 <span class="grow"></span><span aria-hidden="true">⌄</span></summary>
    <ul><li>${end ? `${end.getMonth() + 1}월 ${end.getDate()}일 0시 전까지 열려요. ` : ''}첫 판(1단계)과 독후감(3단계)은 5문제 중 4개 이상 맞히면 고른 간식을 드려요. 가입 · 매일 · 친구 · 인스타로 받은 추가 판(2단계)은 3개 이상 맞히면 추첨해요(${GM_DRAW}).</li>
      <li>상품은 하루 수량이 정해져 있고, 수량은 화면에 그대로 보여 드려요. ${(st.items || []).map(i => `${esc(i.label)} 하루 ${i.daily ?? '-'}개`).join(' · ')}</li>
      <li>시작하면 간식 1개를 10분 동안 맡아 둬요. 제한시간은 서버 시각으로 재고, 시간이 지나면 오답이에요. 띄어쓰기 · 문장부호는 무시해요.</li>
      <li>힌트는 한 판에 쉬움 3번 · 보통 2번 · 어려움 1번 쓸 수 있어요(독후감은 없어요). 누르면 그 문제의 초성과 글자 수가 보이고, 시간은 그대로 가요.</li>
      <li>문제를 푸는 동안 다른 앱이나 탭으로 가면 문제가 흐려지고, 시간은 계속 가요.</li>
      <li>당첨되면 2일 안에 받기를 눌러야 해요. 만 14세 이상만 받을 수 있어요. 독후감 상품은 독후감을 확인한 뒤 보내요.</li>
      <li>휴대폰 번호는 상품을 보내는 데만 쓰고 30일 뒤에 지워요. 여러 계정 · 자동 참여 · 베낀 독후감은 당첨을 취소할 수 있어요.</li></ul></details>`;
}
function gmTop(){   // 문제 · 정답 화면 위: 그만하기 · 난이도 · 상품 · 맞힘, 진행 점
  const r = gm.run, idx = gm.q?.idx || gm.rev?.idx || 1, total = r.total || 5;
  const dots = [...Array(total)].map((_, i) => { const m = gm.marks[i];
    return m ? `<span class="gm-dot ${m.ok ? 'ok' : 'no'}" aria-label="${m.ok ? '맞힘' : '틀림'}">${m.ok ? '✓' : '✕'}</span>` : i === idx - 1 && gm.q ? '<span class="gm-dot now" aria-label="지금 문제"></span>' : '<span class="gm-dot"></span>'; }).join('');
  return `<div class="gm-head"><button type="button" class="gm-ib" id="gmQuit" aria-label="그만하기">${GM_X}</button><span class="gm-what">${gmBadge(r.tier, true)}<b>${esc(r.item?.label || '')}</b> 도전</span><span class="gm-score">맞힘 <b>${r.correct || 0}</b></span></div>
    <div class="gm-prog"><b>${idx} / ${total}</b><span class="gm-dots">${dots}</span></div>`;
}
/* ③ 문제 (한 문제씩) */
function gmDeviceId(){
  let id = store.get('gmDeviceId', '');
  if (!/^[a-zA-Z0-9-]{16,64}$/.test(id)){
    id = window.crypto?.randomUUID?.() || ('guest-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2));
    store.set('gmDeviceId', id);
  }
  return id;
}
async function gmBegin(){
  if (gm.busy || !gm.item) return; gm.busy = true;
  const { data, error } = await sb.rpc('game_begin', { p_item: gm.item, p_device: gmDeviceId() }); gm.busy = false;
  if (data?.error === 'guest_used'){ store.set('gameGuestUsed', Date.now()); gm.guestOk = false; gm.step = 'tier'; toast('가입 없이는 처음 한 판만 할 수 있어요 · 가입하면 바로 더 할 수 있어요'); return drawGame(); }
  if (!sbUser && !error && !data?.error) store.set('gameGuestUsed', Date.now());
  if (error || data?.error){ toast({ closed: '아직 열리지 않았어요', no_chance: '남은 도전이 없어요', soldout: '오늘 다 나간 간식이에요', need_review: '독후감을 쓰면 열려요', no_item: '없는 간식이에요' }[data?.error] || '시작하지 못했어요: ' + (error?.message || data?.error)); await gmLoad(); return drawGame(); }
  if (data.item?.key !== gm.item) toast(`하던 「${data.item?.label}」 도전을 이어서 해요`);
  gm.run = data; gm.fin = null; gm.rev = null; gm.marks = [...Array(data.idx || 0)].map(() => null).filter(Boolean);
  return gmNextQ();
}
async function gmNextQ(){
  const { data, error } = await sb.rpc('game_q', { p_attempt: gm.run.attempt });
  if (error || data?.error){ gm.run = null; toast('이 도전은 끝났어요'); await gmLoad(); return drawGame(); }
  const q = gm.q = { ...data, end: data.started && data.left != null ? Date.now() + data.left * 1000 : 0, ans: '', phase: data.started ? 'play' : 'intro' };
  gm.rev = null; gm.hide = false; drawGame();
  if (q.phase === 'intro'){   // 표지를 크게 4초 · 화면에 카운트다운
    const ms = window.__GM_INTRO_MS ?? 4000, t0 = Date.now();
    const step = () => { if (gm.q !== q) return; const left = ms - (Date.now() - t0);
      if (left > 0){ const c = $('gmCount'); if (c) c.textContent = Math.ceil(left / 1000); return setTimeout(step, Math.min(250, left)); }
      q.phase = 'play'; $('gmQ')?.classList.remove('intro'); $('gmQ')?.querySelector('.gm-count-wrap')?.remove(); gmFocusGo(); };
    step();
  }
  else gmFocusGo();
}
const GM_IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function gmKbProxy(){   // iOS는 누른 순간에만 키보드를 열 수 있어서, 누를 때 보이지 않는 칸에 먼저 커서를 둬요(그 뒤 문제 칸으로 옮기면 키보드가 이어져요)
  if (!GM_IOS) return;
  let k = $('gmKb');
  if (!k){ k = document.createElement('input'); k.id = 'gmKb'; k.tabIndex = -1; k.setAttribute('aria-hidden', 'true'); k.autocomplete = 'off';
    k.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;border:0;padding:0;pointer-events:none'; document.body.appendChild(k); }
  k.focus({ preventScroll: true });
}
const gmKbUp = () => { const vv = window.visualViewport; return !!vv && vv.height < innerHeight * .85; };
function gmFocusGo(){   // 입력칸에 커서 → 키보드가 열리면(늦어도 0.9초) 서버 시계로 시작
  const q = gm.q; if (!q) return;
  $('gmAns')?.focus({ preventScroll: true });
  if (q.started) return gmStartTick();
  let done = false;
  const go = async () => {
    if (done) return; done = true; window.visualViewport?.removeEventListener('resize', onR);
    if (gm.q !== q) return;
    const { data } = await sb.rpc('game_go', { p_attempt: gm.run.attempt });
    if (gm.q !== q) return;
    q.started = true; if (q.secs) q.end = Date.now() + (data?.left ?? q.secs) * 1000;
    gmStartTick();
  };
  const onR = () => { if (gmKbUp()) setTimeout(go, 150); };
  if (gmKbUp()) setTimeout(go, 150); else { window.visualViewport?.addEventListener('resize', onR); setTimeout(go, 900); }
}
function gmStartTick(){   // 남은 시간: 시작 전 · 떠나 있는 동안은 멈춰 있어요
  clearInterval(gmTick); const q = gm.q; if (!q) return;
  const paint = () => {
    if (gm.q !== q) return clearInterval(gmTick);
    const bar = $('gmBar'), sec = $('gmSec'); if (!sec) return;
    const left = !q.secs ? 0 : q.started ? Math.max(0, ((q.awayLeft ?? (q.end - Date.now())) / 1000)) : q.secs, low = q.started && left <= 3;
    if (q.secs){ sec.textContent = `${Math.ceil(left)}초`; sec.classList.toggle('low', low); if (bar){ bar.style.width = (left / q.secs * 100) + '%'; bar.classList.toggle('low', low); } }
    if (q.secs && q.started && q.awayLeft == null && left <= 0){ clearInterval(gmTick); gmReply(true); }
  };
  paint(); if (q.secs && q.started && q.awayLeft == null) gmTick = setInterval(paint, 200);
}
function gmCover(img, w, alt){ return img ? `<img class="gm-cover" src="${esc(img)}" alt="${esc(alt || '책 표지')}"${w ? ` style="width:${w}px"` : ''} draggable="false" referrerpolicy="no-referrer">` : ''; }
function drawGameQ(){
  const q = gm.q, len = q.len;
  const postText = q.post || '';
  const particleMatch = postText.match(/^(\s*)(은|는|이|가|을|를)(?=\s|$)/);
  const particle = gm.run?.tier === 'easy' ? (particleMatch?.[2] || '') : '';
  const sentencePost = particleMatch && particle ? postText.replace(/^(\s*)(은|는|이|가|을|를)(?=\s|$)/, '$1') : postText;   // 조사 힌트를 따로 보여줄 때만 문장에서 빼요
  const sentence = !q.img ? `<div class="gm-sentence">${esc(q.pre || '')}<span class="gm-mask" aria-label="가려진 단어">${'　'.repeat(Math.max(2, len || 3))}</span>${esc(sentencePost)}</div>` : '';
  const hint = `${q.hint ? `<span class="gm-hint">초성 <b>${q.hint.split(' ').map(esc).join('<i class="gm-sp" aria-label="띄어쓰기"></i>')}</b></span>` : q.hints ? `<button type="button" class="gm-hintbtn" id="gmHint" ${q.hints_left ? '' : 'disabled'}>${q.hints_left ? `초성 힌트 보기 <small>${q.hints_left}번 남음</small>` : '힌트를 다 썼어요'}</button>` : '<small class="gm-nohint">힌트 없음</small>'}${q.len ? `<span class="gm-len">${q.len}글자</span>` : ''}${q.free_hint ? '<small class="gm-free">첫 문제 무료</small>' : ''}`;
  const groups = (() => { const g = (q.hint || '').split(' ').map(w => [...w].length).filter(Boolean); return len && g.reduce((a, b) => a + b, 0) === len ? g : [len]; })();
  let bi = 0; const boxes = groups.map(n => [...Array(n)].map(() => { const ch = [...q.ans][bi++] || ''; return `<span class="${ch ? 'on' : ''}">${esc(ch)}</span>`; }).join('')).join('<i class="gap" aria-hidden="true"></i>');
  const tip = q.free_hint ? '<b>힌트 사용을 권장해요</b><small>첫 문제는 초성을 무료로 보여 드려요. 다음 문제부터 막히면 힌트를 눌러 보세요</small>' : q.hints_left && !q.hint ? `<small>막히면 힌트를 써 보세요 · ${q.hints_left}번 남음</small>` : '';
  $('gameBody').innerHTML = `<div class="gm-qv gm-play${q.phase === 'intro' ? ' intro' : ''}" id="gmQ">${gmTop()}
    ${q.phase === 'intro' ? `<div class="gm-count-wrap" aria-live="polite"><span class="gm-count" id="gmCount">${Math.ceil((window.__GM_INTRO_MS ?? 4000) / 1000)}</span>${tip ? `<p class="gm-introtip">${tip}</p>` : ''}</div>` : ''}
    ${q.secs ? '<div class="gm-tbar" aria-hidden="true"><i id="gmBar"></i></div>' : ''}
    <div class="gm-stage${gm.hide ? ' away' : ''}">${q.img ? gmCover(photoUrl(q.img), 0, '책 표지 (단어 하나를 가렸어요)') : sentence}
      ${gm.hide ? `<button type="button" class="gm-blur" id="gmUnblur"><b>다른 곳에 다녀왔네요</b><small>떠나 있는 동안 시간은 멈춰 있었어요<br>누르면 이어서 풀어요</small></button>` : ''}</div>
    <div class="gm-qinfo"><span class="gm-hints">${hint}${particle ? `<span class="gm-particle" aria-label="조사 힌트">조사 · ${particle}</span>` : ''}</span><span class="grow"></span>${q.secs ? `<span class="gm-sec" id="gmSec" role="timer">${q.secs}초</span>` : '<span class="gm-sec free">시간 제한 없음</span>'}</div>
    <div class="gm-qbar">${len ? `<label class="gm-boxes">${boxes}<input id="gmAns" value="${esc(q.ans)}" aria-label="가려진 단어 (${len}글자)" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done"></label>`
      : `<label class="gm-input${q.ans.trim() ? ' on' : ''}"><input id="gmAns" value="${esc(q.ans)}" placeholder="가려진 단어" aria-label="가려진 단어" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done"></label>`}
      <button type="button" class="gm-ok" id="gmOk" ${q.ans.trim() ? '' : 'disabled'}>확인</button></div></div>`;
  const img = $('gmQ').querySelector('.gm-cover'); if (img && !img.complete) img.addEventListener('load', gmPos, { once: true });
  gmPos(); gmStartTick();
}
// 문제 화면은 보이는 화면(키보드를 뺀 높이)에 딱 맞춰요: 표지는 화면 폭의 1/1.8, 남은 높이를 넘지 않게
function gmPos(){
  const el = $('gmQ'); document.documentElement.classList.toggle('gm-lock', !!el);
  if (!el) return;
  const vv = window.visualViewport; el.style.top = (vv ? vv.offsetTop : 0) + 'px'; el.style.height = (vv ? vv.height : innerHeight) + 'px';
  const st = el.querySelector('.gm-stage'), c = st?.querySelector('.gm-cover, .gm-sentence'); if (!c) return;
  const ar = c.naturalWidth ? c.naturalHeight / c.naturalWidth : 1.45, w = Math.min(el.clientWidth, 480) / 1.8, h = st.clientHeight - 8;
  c.style.width = Math.max(90, Math.min(w, h / ar)) + 'px';
  if (c.classList.contains('gm-sentence')) c.style.minHeight = Math.max(90, Math.min(w, h / ar)) * ar + 'px';
}
function gmAnsUpdate(){   // 입력할 때 화면 전체를 다시 그리지 않고 글자 칸 · 버튼만
  const q = gm.q, has = !!q.ans.trim(), b = $('gmOk');
  if (b) b.disabled = !has;
  $('gameBody').querySelector('.gm-input')?.classList.toggle('on', has);
  $('gameBody').querySelectorAll('.gm-boxes span').forEach((s, i) => { const ch = [...q.ans][i] || ''; s.textContent = ch; s.classList.toggle('on', !!ch); });
}
async function gmReply(timeUp){
  if (gm.busy || !gm.q) return;
  if (!timeUp && !gm.q.ans.trim()) return;
  gm.busy = true; clearInterval(gmTick);
  const b = $('gmOk'); if (b){ b.disabled = true; b.textContent = timeUp ? '시간 끝' : '확인 중'; }
  const given = gm.q.ans, qimg = gm.q.img;
  const { data, error } = await sb.rpc('game_reply', { p_attempt: gm.run.attempt, p_answer: given || '' }); gm.busy = false;
  if (error || data?.error){ toast('답을 보내지 못했어요: ' + (error?.message || data?.error)); gm.run = null; gm.q = null; await gmLoad(); return drawGame(); }
  document.activeElement?.blur();   // 정답 화면에서는 키보드를 내려요
  gm.marks[data.idx - 1] = { ok: data.ok, img: qimg, orig: data.orig, title: data.title, answer: data.answer, author: data.author, pre: gm.q.pre, post: gm.q.post };
  gm.run.correct = data.correct; gm.rev = { ...data, given, secs: gm.q.secs }; gm.q = null;
  if (data.done){ if (data.result === 'need_signup') store.set('gameGuest', { id: gm.run.attempt, at: Date.now(), item: gm.run.item, tier: gm.run.tier, correct: data.correct, marks: gm.marks }); gmLoad().catch(() => {}); }
  drawGame(); window.scrollTo(0, 0);
}
/* ④ 정답 공개 */
function drawGameRev(){
  const v = gm.rev, mode = v.ok ? 'ok' : v.late ? 'late' : 'no';
  const head = { ok: '맞혔어요', no: '틀렸어요', late: '시간이 지났어요' }[mode];
  const cover = v.orig || (v.img ? photoUrl(v.img) : '');
  $('gameBody').innerHTML = `<div class="gm-play">${gmTop()}
    <div class="gm-verdict ${mode} fadeup" role="status"><b>${head}</b></div>
    ${cover ? `<div class="gm-stage">${gmCover(cover, 180, `『${v.title}』 표지`)}</div>` : `<div class="gm-sentence sm">${esc(v.title)}</div>`}
    <div class="gm-ans"><span>정답 <b>${esc(v.answer)}</b></span>
      ${mode === 'no' && v.given ? `<span>내 답 <s>${esc(v.given)}</s></span>` : mode === 'late' ? `<span>${v.secs || ''}초 안에 답하지 못했어요</span>` : ''}
      <small>『${esc(v.title)}』${v.author ? ' · ' + esc(v.author) : ''}</small><button type="button" class="gm-link" data-gmbook="${esc(v.title)}">이 책 보기 ›</button></div></div>
    ${gmCta(v.done ? '결과 보기' : '다음 문제', 'id="gmNext"')}`;
}
/* ⑤ 결과 */
function gmShareCard(f){   // 결과: 다섯 문제를 표지 · 정답 · 맞힘으로
  return `<section class="gm-card2 gm-res" aria-label="문제별 결과">${[...Array(f.total || 5)].map((_, i) => { const m = gm.marks[i]; if (!m) return '';
    const cv = m.orig || (m.img ? photoUrl(m.img) : '');
    return `<div class="gm-feed">${cv ? `<img class="gm-rcv" src="${esc(cv)}" alt="" referrerpolicy="no-referrer">` : '<span class="gm-rcv"></span>'}<span class="grow"><b>${esc(m.answer || '')}</b><small>『${esc(m.title || '')}』</small></span><span class="gm-st ${m.ok ? 'ok' : 'no'}">${m.ok ? '맞힘' : '틀림'}</span></div>`; }).join('')}</section>`;
}
function drawGameFin(){
  const f = gm.fin, w = f.win, it = f.item || w || {}, n = gmChances();
  const share = '<button type="button" class="gm-soft" id="gmBrag">친구에게 공유하기</button>';
  let body = '', cta = '';
  if (f.result === 'win'){ body = `<div class="gm-h fadeup"><h1>${esc(w.label)} 당첨</h1>${w.test ? '<span class="gm-chip">운영자 테스트 · 수량에서 빠지지 않아요</span>' : ''}<p>${f.correct}개 맞혔어요${f.odds ? ` · ${Math.round(f.odds * 100)}% 추첨에 뽑혔어요` : ''}. 2일 안에 받아 주세요${w.review ? ' · 독후감을 확인한 뒤 보내요' : ''}</p></div>${gmShareCard(f)}`;
    body += gmInstaCard(); cta = `<div class="gm-cta"><button type="button" class="gm-go" data-gmclaim="${w.id}">받기</button>${share}</div>`; }
  else if (f.result === 'need_signup'){ body = `<div class="gm-h fadeup"><h1>${f.correct}개 맞혔어요, 통과예요</h1><p>가입하면 바로 받고, 1번 더 도전할 수 있어요</p></div>${gmShareCard(f)}`;
    cta = `<div class="gm-cta"><button type="button" class="gm-go" data-gmgo="login">가입하고 받기</button>${share}</div>`; }
  else if (f.result === 'soldout'){ const left = (gm.st?.items || []).filter(i => i.tier === (f.tier || gm.run?.tier) && i.key !== it.key && gmLeftN(i) !== 0);
    body = `<div class="gm-h fadeup"><h1>통과했는데 그 사이 다 나갔어요</h1><p>도전은 돌려드렸어요. 다른 간식으로 다시 해 보세요</p></div>
      <section class="gm-card2"><div class="gm-feed">${gmSnack(it.key, 40)}<span class="grow"><b>${esc(it.label || '')}</b><small>오늘 다 나갔어요 · 내일 0시에 다시 채워져요</small></span></div><div class="gm-feed"><span class="grow">도전 1번을 돌려드렸어요 · 남은 도전 ${n}번</span></div>
      ${left.length ? `<small>같은 난이도에 남은 상품</small>${left.map(i => `<button type="button" class="gm-feed" data-gmpick="${i.key}">${gmSnack(i.key, 40)}<span class="grow"><b>${esc(i.label)}</b><small>${gmLeftN(i) ?? ''}개 남음</small></span></button>`).join('')}` : ''}</section>`;
    cta = gmCta('다른 상품 고르기', 'id="gmBack"'); }
  else { const need = f.need || 4;
    body = `<div class="gm-h fadeup">${f.result === 'lose' ? `<h1>${f.correct}개 맞혔는데 추첨에서 아쉽게 안 됐어요</h1><p>${Math.round((f.odds || 0) * 100)}% 추첨이었어요. 다음 판에 다시 해 봐요</p>`
      : `<h1>${f.correct}개 맞혔어요</h1><p>${need - f.correct === 1 ? `하나만 더 맞혔으면 ${need === 3 ? '추첨이었어요' : '받았어요'}` : need === 3 ? `3개 이상 맞히면 추첨해요 (${GM_DRAW})` : '4개를 맞히면 받아요'}</p>`}</div>${gmShareCard(f)}${gmInstaCard()}
      ${sbUser ? `<div class="gm-tip"><span>친구가 내 링크로 가입하고 도전하면 <b>1번 더</b> 할 수 있어요</span></div>` : ''}`;
    cta = `<div class="gm-cta">${sbUser ? '<button type="button" class="gm-go" id="gmShare">친구 공유하고 1번 더</button>' : '<button type="button" class="gm-go" data-gmgo="login">가입하고 1번 더</button>'}${sbUser && n ? `<button type="button" class="gm-soft" id="gmBack">다시 도전${gm.st?.admin ? '' : ` · 남은 도전 ${n}번`}</button>` : ''}</div>`; }
  $('gameBody').innerHTML = `<div class="gm-head"><span class="gm-brand">꽂다 · 책 제목 맞히기</span><button type="button" class="gm-ib" id="gmBack2" aria-label="닫기">${GM_X}</button></div>${body}${cta}`;
}
function gmInstaCard(){   // 인스타 팔로우하고 한 번 더 (계정당 1번, 2단계 도전)
  if (!sbUser || gm.st?.insta_used) return '';
  return `<section class="gm-card2 gm-insta" aria-label="인스타 팔로우하고 한 번 더">
    <div class="gm-row2"><span class="grow"><b>인스타 팔로우하고 한 번 더</b><small>@kkotda.book을 팔로우하면 추가 판 1번 (계정당 1번)</small></span>${gm.instaOpen ? '' : '<button type="button" class="gm-mini" id="gmInsta">팔로우하러 가기</button>'}</div>
    ${gm.instaOpen ? `<div class="gm-row2"><input class="inp" id="gmInstaId" placeholder="내 인스타 아이디" autocomplete="off" autocapitalize="off" spellcheck="false" style="flex:1;min-width:0"><button type="button" class="gm-mini" id="gmInstaOk">팔로우했어요</button></div>
    <small class="gm-note" style="margin:0 0 16px">당첨되면 보내기 전에 이 아이디로 팔로우를 확인해요</small>` : ''}</section>`;
}
/* ⑥ 받기 */
function gmClaimSheet(id){
  const w = (gm.st?.wins || []).find(x => x.id === id) || (gm.fin?.win?.id === id ? { ...gm.fin.win, item: gm.fin.win.item || gm.fin.item?.key } : null); if (!w) return;
  let brand = null, age = false, nick = false;
  sheet(`<div class="gm-recv"><div class="hd">${gmSnack(w.item, 48)}<span><h3>어디로 보내 드릴까요?</h3><small>${esc(w.label)}${w.review ? ' · 독후감을 확인한 뒤 보내요' : ''}</small></span></div>
    <label class="fld"><span>휴대폰 번호</span><input class="inp" id="gmPhone" inputmode="numeric" maxlength="13" placeholder="010-0000-0000" autocomplete="tel"></label>
    ${w.pick ? `<div class="fld"><span>받을 곳 <small>· 상품권만 골라요</small></span><div class="seg" role="radiogroup" aria-label="받을 곳" style="grid-template-columns:repeat(3,minmax(0,1fr))">${['올리브영', '다이소', 'CU'].map(b => `<button type="button" role="radio" aria-checked="false" data-gmb="${b}">${b}</button>`).join('')}</div></div>` : ''}
    <button type="button" class="gm-check" role="checkbox" aria-checked="false" id="gmAge"><span aria-hidden="true"></span>만 14세 이상이에요 <small>(필수)</small></button>
    <button type="button" class="gm-check" role="checkbox" aria-checked="false" id="gmNick"><span aria-hidden="true"></span>당첨 소식에 닉네임 첫 글자로 보여도 돼요 <small>(선택)</small></button>
    <p class="note">번호는 상품을 보내는 데만 쓰고, 30일 뒤에 지워요.</p>
    <button type="button" class="gm-go" id="gmClaimGo" disabled>번호와 나이를 확인해 주세요</button></div>`, s => {
    const ok = () => /^01[016789]\d{7,8}$/.test(s.querySelector('#gmPhone').value.replace(/\D/g, '')) && age && (!w.pick || brand);
    const upd = () => { const b = s.querySelector('#gmClaimGo'), o = ok(); b.disabled = !o; b.textContent = o ? '받기 신청' : '번호와 나이를 확인해 주세요'; };
    s.querySelector('#gmPhone').addEventListener('input', upd);
    s.querySelectorAll('[data-gmb]').forEach(b => b.addEventListener('click', () => { brand = b.dataset.gmb; s.querySelectorAll('[data-gmb]').forEach(x => x.setAttribute('aria-checked', x === b)); upd(); }));
    s.querySelector('#gmAge').addEventListener('click', e => { age = !age; e.currentTarget.setAttribute('aria-checked', age); upd(); });
    s.querySelector('#gmNick').addEventListener('click', e => { nick = !nick; e.currentTarget.setAttribute('aria-checked', nick); });
    s.querySelector('#gmClaimGo').addEventListener('click', async ev => {
      const btn = ev.currentTarget; if (!ok()) return; btn.disabled = true;
      const ph = s.querySelector('#gmPhone').value;
      const { data, error } = await sb.rpc('game_win_claim', { p_win: id, p_phone: ph, p_brand: brand, p_feed: nick });
      if (error){ btn.disabled = false; return toast(error.message.replace(/^.*?: /, '')); }
      const d = ph.replace(/\D/g, ''), shown = d.slice(0, 3) + '-****-' + d.slice(-4);
      s.innerHTML = `<div class="gm-recv done"><span class="pop gm-bigic" style="background:#E1F2EA"><svg aria-hidden="true" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#1F6B47" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 12.5 4 4L18 8"/></svg></span><h3>받기 신청을 마쳤어요</h3>
        <p>${w.review ? '독후감을 확인하고 3일 안에' : data === 'already' ? '이미 신청했어요.' : '영업일 기준 2일 안에'}<br>${esc(shown)}(으)로 보내 드릴게요</p><button type="button" class="gm-go" data-x>확인</button></div>`;
      gm.fin = null; gmLoad().then(() => view === 'game' && drawGame());
    });
  });
}
async function gmAdmin(){
  const box = $('gmAdmin'); if (!box) return;
  const { data: a, error } = await sb.rpc('game_admin'); if (error || !box.isConnected) return;
  const t = a.today || {}, all = a.all || {}, rate = x => x.answered ? Math.round(x.passed / x.answered * 100) + '%' : '-';
  const TL = Object.fromEntries((gm.st?.tiers || []).map(x => [x.tier, x.label]));
  box.innerHTML = `<h2>운영 <small style="font-weight:400;color:var(--mute)">운영자만 보여요</small></h2>
    <div class="gm-row2"><span class="grow"><b>게임 ${a.open === 'true' ? '열림' : '닫힘'}</b><small>닫혀 있으면 운영자만 할 수 있어요</small></span><button type="button" class="gm-mini" id="gmToggle">${a.open === 'true' ? '닫기' : '열기'}</button></div>
    <a class="sbtn ghostb" href="#gmake" style="text-align:center">표지 문제 만들기 · 문제 관리</a>
    <div class="gm-row2"><span class="grow">오늘 시작 ${t.started} · 끝까지 ${t.answered} · 통과 ${t.passed} (${rate(t)}) · 손님 ${t.guests}<small>전체 시작 ${all.started} · 통과율 ${rate(all)} · 참여 회원 ${all.players}${(a.tiers || []).length ? ' · ' + a.tiers.map(x => `${esc(TL[x.tier] || x.tier)} ${x.passed}/${x.started}`).join(' · ') : ''}</small></span></div>
    <a class="sbtn" href="#gadmin" style="text-align:center">당첨 관리 · 발송 대기 ${(a.todo || []).length}건</a><a class="sbtn ghostb" href="#creatoradmin" style="text-align:center">크리에이터 보상 관리 · 뱃지·포인트 지급</a>
    <b style="font-size:14px">상품 수량 (오늘)</b>${(a.items || []).map(x => `<div class="gm-row2"><span class="grow">${esc(x.label)}</span><small>남음 ${gmLeftN(x) ?? '-'} · 하루 ${x.daily ?? '-'}개 · 보냄·받기 ${x.given}</small></div>`).join('')}`;
}
/* 치팅 방지: 문제 화면에서는 복사 · 붙여넣기 · 끌기를 막고, 다른 탭 · 앱으로 가면 문제를 흐리게 (누르면 다시 보여요, 타이머는 계속 가요) */
const gmPlaying = () => view === 'game' && gm.run && gm.q;
['copy', 'cut', 'paste', 'contextmenu', 'dragstart'].forEach(t => document.addEventListener(t, e => { if (gmPlaying() && $('gameBody').contains(e.target)){ e.preventDefault(); if (t === 'paste') toast('붙여넣기는 할 수 없어요'); } }));
const gmAway = () => {
  const q = gm.q; if (!gmPlaying() || q.awayAt) return;
  q.awayAt = Date.now(); if (q.started && q.secs) q.awayLeft = Math.max(0, q.end - Date.now()); clearInterval(gmTick);
  const k = 'gmBlur:' + gm.run.attempt;
  if (!store.get(k, false)){ store.set(k, true); gm.hide = true; drawGameQ(); }   // 흐림은 한 판에 한 번만
};
const gmBack = async () => {
  const q = gm.q; if (!gmPlaying() || !q.awayAt || gm.hide || document.visibilityState !== 'visible') return;
  const ms = Date.now() - q.awayAt, left = q.awayLeft; q.awayAt = 0;
  const { data } = q.started ? await sb.rpc('game_resume', { p_attempt: gm.run.attempt, p_away_ms: Math.round(ms) }) : {};
  if (gm.q !== q) return;
  q.awayLeft = null; if (q.started && q.secs) q.end = Date.now() + (data?.left != null ? data.left * 1000 : left ?? 0);
  gmStartTick();
};
addEventListener('blur', gmAway); addEventListener('focus', gmBack);
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') gmAway(); else gmBack(); });
$('gameBody').addEventListener('input', e => {
  if (e.target.id !== 'gmAns' || !gm.q) return;
  if (gm.q.len){ const v = [...e.target.value.replace(/\s/g, '')].slice(0, gm.q.len).join(''); if (v !== e.target.value) e.target.value = v; }   // 쉬움: 글자 칸 수만큼, 띄어쓰기 없이
  gm.q.ans = e.target.value; gmAnsUpdate();
});
$('gameBody').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'gmAns'){ e.preventDefault(); gmReply(false); } });
addEventListener('hashchange', () => setTimeout(() => { if (view !== 'game') document.documentElement.classList.remove('gm-lock'); }, 0));
window.visualViewport?.addEventListener('resize', () => gmPos());
window.visualViewport?.addEventListener('scroll', () => gmPos());
addEventListener('resize', () => gmPos());
$('gameBody').addEventListener('click', async e => {
  const tr = e.target.closest('[data-gmtier]'); if (tr){ if (tr.getAttribute('aria-disabled')) return toast(tr.dataset.gmtier === 'review' ? '독후감 도전을 이미 썼어요' : sbUser ? '도전을 더 받아 주세요' : '가입하면 더 할 수 있어요'); gm.tier = tr.dataset.gmtier; return drawGame(); }
  if (e.target.closest('#gmToSnack')){ gm.step = 'snack'; gm.item = null; drawGame(); return window.scrollTo(0, 0); }
  if (e.target.closest('#gmToTier') || e.target.closest('#gmToTier2')){ gm.step = 'tier'; if (gm.tier === 'review') gm.tier = null; return drawGame(); }
  const it = e.target.closest('[data-gmitem]'); if (it){ if (it.getAttribute('aria-disabled')) return toast('오늘 다 나간 간식이에요'); gm.item = it.dataset.gmitem; return drawGame(); }
  const jp = e.target.closest('[data-gmjump]'); if (jp) return $(jp.dataset.gmjump)?.scrollIntoView({ behavior: 'smooth' });
  if (e.target.closest('#gmRvOpen')) return gmReviewSheet(!!gm.st?.admin);
  if (e.target.closest('#gmInsta')){
    window.open('https://www.instagram.com/kkotda.book/', '_blank', 'noopener');   // 누른 순간 열어요(팝업 막힘 방지)
    sb.rpc('game_insta_open').then(() => {}, () => {}); gm.instaOpen = true; return drawGame();
  }
  if (e.target.closest('#gmInstaOk')){
    const id = $('gmInstaId')?.value || ''; if (!id.trim()) return toast('인스타 아이디를 적어 주세요');
    const { data, error } = await sb.rpc('game_insta', { p_handle: id });
    if (error || data?.error) return toast({ too_fast: '인스타에서 팔로우하고 돌아와 주세요', not_opened: '먼저 팔로우하러 가기를 눌러 주세요', used: '이미 받았어요 (계정당 1번)', handle_used: '다른 계정에서 쓴 인스타 아이디예요', bad_handle: '인스타 아이디를 확인해 주세요 (영문 · 숫자 · . _)' }[data?.error] || '받지 못했어요');
    gm.instaOpen = false; toast('추가 판 1번을 받았어요'); await gmLoad(); return drawGame();
  }
  if (e.target.closest('#gmStart')){ gmKbProxy(); return gmBegin(); }
  if (e.target.closest('#gmHint')){   // 힌트 쓰기: 이 문제의 초성 + 글자 수 (한 판에 정해진 횟수만)
    if (gm.busy || !gm.q) return; gm.busy = true;
    const { data, error } = await sb.rpc('game_hint', { p_attempt: gm.run.attempt }); gm.busy = false;
    if (!gm.q) return;
    if (error || data?.error) return toast(data?.error === 'no_hint' ? '힌트를 다 썼어요' : '힌트를 불러오지 못했어요');
    Object.assign(gm.q, { hint: data.hint, len: data.len, hints_left: data.hints_left });
    if (gm.q.len) gm.q.ans = [...gm.q.ans.replace(/\s/g, '')].slice(0, gm.q.len).join('');
    drawGame(); return $('gmAns')?.focus({ preventScroll: true });
  }
  if (e.target.closest('#gmUnblur')){ gm.hide = false; drawGameQ(); $('gmAns')?.focus(); return gmBack(); }
  if (e.target.closest('#gmOk')) return gmReply(false);
  if (e.target.closest('#gmQuit')){ if (!confirm('그만할까요? 이 도전은 다시 할 수 없어요')) return; gm.run = null; gm.q = null; gm.rev = null; gm.step = 'tier'; await gmLoad(); return drawGame(); }
  if (e.target.closest('#gmNext')){ const v = gm.rev; if (!v.done) gmKbProxy(); if (v.done){ gm.fin = { ...v, total: v.total, tier: gm.run.tier, item: v.item || gm.run.item }; gm.run = null; gm.rev = null; await gmLoad(); drawGame(); return window.scrollTo(0, 0); } return gmNextQ(); }
  const pk = e.target.closest('[data-gmpick]'); if (pk){ gm.fin = null; gm.step = 'snack'; gm.item = pk.dataset.gmpick; return drawGame(); }
  if (e.target.closest('#gmBack') || e.target.closest('#gmBack2')){ gm.fin = null; gm.step = 'tier'; await gmLoad(); return drawGame(); }
  const c = e.target.closest('[data-gmclaim]'); if (c) return gmClaimSheet(c.dataset.gmclaim);
  const g = e.target.closest('[data-gmgo]'); if (g){ if (g.dataset.gmgo === 'login') store.set('browse', false); location.hash = g.dataset.gmgo; return; }
  if (e.target.closest('#gmShare') || e.target.closest('#gmBrag')){
    if (sbUser && !inviteTok){ const r = await Promise.resolve(sb.rpc('my_invite_token')).catch(() => ({})); if (r?.data) inviteTok = r.data; }
    const u = sbUser && inviteQS() ? shareLink(inviteQS(), 'game') : `${location.origin}/#game`;
    // 친구 초대와 같은 방식: 제목 + 문장 + 링크만
    const brag = e.target.closest('#gmBrag'), nick = profile?.nick || '독서가';
    const text = brag ? `${nick}님이 책 제목 맞히기에서 5문제 중 ${gm.fin?.correct ?? 0}개를 맞혔어요. 책 표지에서 가려진 한 단어, 맞혀 볼래요?` : `${nick}님이 꽂다 책 제목 맞히기에 초대했어요. 책 표지에서 가려진 한 단어를 맞히면 간식을 받아요.`;
    if (navigator.share){ try { await shareIt({ title: '꽂다 책 제목 맞히기', text, url: u }); return; } catch (er){ if (er.name === 'AbortError') return; } }
    try { await navigator.clipboard.writeText(`${text}\n${u}`); toast('링크를 복사했어요. 카카오톡 대화방에 붙여넣어 보내 주세요'); } catch { sheetLink(u); }
    return;
  }
  const bk = e.target.closest('[data-gmbook]');
  if (bk){ toast('책을 찾는 중…'); const l = await searchText(bk.dataset.gmbook).catch(() => []); if (!l.length) return toast('책을 찾지 못했어요'); resFrom = 'game'; return openResult(l[0], false); }
  if (e.target.closest('#gmToggle')){ const on = gm.st?.open; const { error } = await sb.rpc('game_admin_open', { p_open: !on }); if (error) return toast('실패했어요'); toast(on ? '게임을 닫았어요' : '게임을 열었어요'); await gmLoad(); return drawGame(); }
  const sent = e.target.closest('[data-gmsent]'); if (sent){ const { error } = await sb.rpc('game_admin_sent', { p_win: sent.dataset.gmsent }); if (error) return toast('실패했어요'); toast('보냄으로 표시했어요'); return gmAdmin(); }
});

/* 문제 만들기 (운영자): 책 검색 → 표지 불러오기(또는 사진) → 검은 상자로 가리기 → 정답 적고 저장.
   가린 채로 합친 그림만 올려서 원래 글자는 남지 않아요 (27_game_cover.sql) */
let gk = { list: [], book: null, bm: null, rects: [], draw: null, qs: null, edit: null, form: {}, hintEdited: false };
const CHO_K = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const choOf = s => [...String(s)].map(ch => { const c = ch.charCodeAt(0) - 0xAC00; return c >= 0 && c < 11172 ? CHO_K[Math.floor(c / 588)] : ch; }).join('');
const GK_F = [['pre', '빈칸 앞 문장 (선택) · 예: 죽고 싶지만', 120], ['answer', '정답 (가린 말 · 빈칸에 들어갈 말)', 40], ['post', '빈칸 뒤 문장 (선택) · 예: 는 먹고 싶어', 120],
  ['hint', '초성 힌트 · 예: ㄸㅂㅇ', 40], ['alts', '다른 정답 (쉼표로 나눠요, 선택)', 120], ['title', '책 제목 (채점 뒤에 보여줘요)', 200], ['author', '지은이 (문제에 보여요, 선택)', 60]];
/* 당첨 관리(운영자): 발송 대기 · 발송 완료 · 만료, 전체 전화번호는 여기서만 */
let gad = { tab: 'wait', list: [] };
async function renderGadmin(){
  const box = $('gadminBody');
  if (!sb || !sbUser || !isOff(sbUser.id)){ box.innerHTML = '<div class="mk-empty">운영자로 로그인해야 볼 수 있어요</div>'; return; }
  box.innerHTML = '<div class="mk-empty">불러오는 중…</div>';
  const { data, error } = await sb.rpc('game_admin_wins');
  if (error){ box.innerHTML = `<div class="mk-empty">${esc(/운영자/.test(error.message) ? '운영자로 로그인해야 볼 수 있어요' : '불러오지 못했어요: ' + error.message)}</div>`; return; }
  gad.list = data || []; drawGadmin();
}
function drawGadmin(){
  const L = gad.list, by = k => L.filter(x => k === 'wait' ? x.status === 'wait' || x.status === 'unclaimed' : x.status === k);
  const tabs = [['wait', '발송 대기'], ['sent', '발송 완료'], ['expired', '만료']];
  const dt = t => t ? new Date(t).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  const tel = ph => ph ? `${ph.slice(0, 3)}-${ph.slice(3, -4)}-${ph.slice(-4)}` : '';
  const rows = by(gad.tab);
  $('gadminBody').innerHTML = `<div class="seg" role="radiogroup" aria-label="상태" style="grid-template-columns:repeat(3,minmax(0,1fr))">${tabs.map(([k, l]) => `<button type="button" role="radio" aria-checked="${gad.tab === k}" data-gadtab="${k}">${l} ${by(k).filter(x => k !== 'wait' || x.status === 'wait').length}</button>`).join('')}</div>
    ${rows.length ? `<section class="gm-card2 gad">${rows.map(x => {
      const st = x.status, chips = [x.test ? '<span class="gm-st">테스트</span>' : '', x.review ? '<span class="gm-st no">독후감 확인</span>' : '', x.insta ? `<a class="gm-st no" href="https://www.instagram.com/${esc(x.insta)}/" target="_blank" rel="noopener">인스타 @${esc(x.insta)} 팔로우 확인</a>` : ''].join('');
      const sub = st === 'unclaimed' ? `받기 신청 전 · ${dt(x.expires_at)}까지` : st === 'wait' ? `신청 ${dt(x.claimed_at)}` : st === 'sent' ? `보냄 ${dt(x.sent_at)}` : x.canceled ? '취소됨' : `받기 기한 지남 · ${dt(x.expires_at)}`;
      const box = st === 'wait' || st === 'sent' ? `<button type="button" class="gad-chk" role="checkbox" aria-checked="${st === 'sent'}" data-gadmark="${x.id}" aria-label="발송 완료"><span aria-hidden="true">${st === 'sent' ? '✓' : ''}</span>발송 완료</button>` : '';
      return `<div class="gm-row2">${gmSnack(x.item, 40)}<span class="grow"><b>${esc(x.label)}${x.brand ? ` · ${esc(x.brand)}` : ''}</b>
        <small>${esc(x.nick || '닉네임 없음')} · ${sub}</small>
        ${x.phone && st !== 'expired' ? `<a class="gad-tel" href="tel:${esc(x.phone)}">${esc(tel(x.phone))}</a>` : ''}${chips ? `<span class="gad-chips">${chips}</span>` : ''}</span>${box}</div>`; }).join('')}</section>`
      : `<div class="mk-empty">${{ wait: '보낼 상품이 없어요', sent: '아직 보낸 상품이 없어요', expired: '만료된 당첨이 없어요' }[gad.tab]}</div>`}
    <p class="gm-note">전화번호는 이 화면에서만, 운영자로 로그인했을 때만 보여요. 보낸 지 30일이 지나면 지워져요.</p>`;
}
$('gadminBody').addEventListener('click', async e => {
  const t = e.target.closest('[data-gadtab]'); if (t){ gad.tab = t.dataset.gadtab; return drawGadmin(); }
  const m = e.target.closest('[data-gadmark]'); if (!m) return;
  const on = m.getAttribute('aria-checked') !== 'true';
  if (!on && !confirm('발송 완료 체크를 풀까요? 발송 대기로 돌아가요')) return;
  m.disabled = true;
  const { error } = await sb.rpc('game_admin_mark', { p_win: m.dataset.gadmark, p_sent: on });
  if (error) { m.disabled = false; return toast('바꾸지 못했어요: ' + error.message); }
  const x = gad.list.find(y => y.id === m.dataset.gadmark); if (x){ x.status = on ? 'sent' : 'wait'; x.sent_at = on ? new Date().toISOString() : null; }
  toast(on ? '발송 완료로 옮겼어요' : '발송 대기로 돌렸어요'); drawGadmin();
});

/* 신고 처리: 운영자 전용 (크리에이터 관리 화면 맨 위) */
let repAdm = { list: null, st: 'open' };
const REP_KIND = { review: '독후감', comment: '댓글', author: '작가 글', listing: '중고 글', user: '회원' };
async function loadReports(){ const { data, error } = await sb.rpc('reports_admin_list', { p_status: repAdm.st }); repAdm.list = error ? [] : (data || []); if (view === 'creatoradmin') drawCreatorAdmin(); }
function repAdmHTML(){
  const L = repAdm.list, why = Object.fromEntries(REPORT_WHY);
  return `<h3>신고 처리 ${L ? `<small style="font-weight:400;color:var(--mute)">${repAdm.st === 'open' ? '처리 기다리는' : '처리한'} ${L.length}건</small>` : ''}</h3>
    <div class="chips"><button type="button" data-repst="open" aria-pressed="${repAdm.st === 'open'}">기다리는 신고</button><button type="button" data-repst="hidden" aria-pressed="${repAdm.st === 'hidden'}">숨긴 것</button><button type="button" data-repst="dismissed" aria-pressed="${repAdm.st === 'dismissed'}">문제없음</button></div>
    ${!L ? '<small>불러오는 중…</small>' : L.map(r => `<div class="gm-rep"><b>${REP_KIND[r.kind] || r.kind} · ${esc(why[r.reason] || r.reason)}${r.same > 1 ? ` · 신고 ${r.same}건` : ''}</b>
      <small>대상 ${esc(r.target_nick || '회원')} · 신고 ${esc(r.reporter_nick || '회원')} · ${new Date(r.created_at).toLocaleString('ko-KR')}</small>
      ${r.snapshot ? `<q>${esc(r.snapshot)}</q>` : ''}${r.detail ? `<small>신고 내용: ${esc(r.detail)}</small>` : ''}
      <div class="acts" style="flex-wrap:wrap">${r.status === 'open' ? `<button type="button" class="sbtn" data-repd="hide" data-rid="${r.id}">${r.kind === 'comment' ? '댓글 지우기' : '숨기기'}</button><button type="button" class="sbtn ghostb" data-repd="dismiss" data-rid="${r.id}">문제없음</button>` : r.status === 'hidden' && r.kind !== 'comment' ? `<button type="button" class="sbtn ghostb" data-repd="unhide" data-rid="${r.id}">숨김 풀기</button>` : ''}</div></div>`).join('') || '<small>신고가 없어요.</small>'}`;
}

/* 크리에이터 보상 관리: 운영자 전용 */
let creatorAdmin = { q: '', users: [], selected: null, history: [], busy: false };
async function renderCreatorAdmin(){
  const box = $('creatorAdminBody');
  if (!sb || !sbUser || !isOff(sbUser.id)){ box.innerHTML = '<div class="mk-empty">운영자로 로그인해야 볼 수 있어요</div>'; return; }
  box.innerHTML = '<div class="mk-empty">불러오는 중…</div>';
  const [{ data, error }, hist] = await Promise.all([
    sb.rpc('creator_admin_search', { p_query: creatorAdmin.q }),
    sb.rpc('creator_admin_history')
  ]);
  if (error){ box.innerHTML = '<div class="mk-empty">회원 정보를 불러오지 못했어요: '+esc(error.message)+'</div>'; return; }
  creatorAdmin.users = data || [];
  creatorAdmin.history = hist.error ? [] : (hist.data || []);
  drawCreatorAdmin();
  loadReports().catch(() => {}); loadAuAdmin().catch(() => {});
  const [{data:settings}, {data:creators}] = await Promise.all([sb.rpc('creator_program_admin_get'), sb.rpc('creator_admin_list',{p_query:''})]);
  creatorAdmin.settings = settings || {invite_books_required:3,sponsor_points:300}; creatorAdmin.creators = creators || [];
  drawCreatorAdmin();
}
function drawCreatorAdmin(){
  const box=$('creatorAdminBody'); if(!box) return;
  const u=creatorAdmin.selected;
  box.innerHTML = `
    <div class="gm-card" id="repAdmin">${repAdmHTML()}</div>
    <div class="gm-card" id="auAdmin">${auAdmHTML()}</div>
    <div class="gm-card">
      <h3>크리에이터 프로그램 기준</h3>
      <label class="fld"><span>초대 인정 기준 (가입자가 등록할 책 수)</span><input class="inp" id="creatorInviteBooks" type="number" min="1" max="100" value="${creatorAdmin.settings?.invite_books_required ?? 3}"></label>
      <label class="fld"><span>협찬 포인트 지급 기준</span><input class="inp" id="creatorSponsorPoints" type="number" min="0" max="1000000" value="${creatorAdmin.settings?.sponsor_points ?? 300}"></label>
      <button class="sbtn" type="button" id="creatorSaveSettings">기준 저장</button>
    </div>
    <div class="gm-card">
      <h3>공개 독후감 보상</h3>
      <p class="gm-note">전체 공개로 올린 독후감에 책 한 권당 한 번 주는 포인트예요. 저장하면 그 뒤에 올라오는 독후감부터 적용되고, 이미 준 포인트는 그대로예요. 0P로 두면 보상을 멈춰요.</p>
      <label class="fld"><span>책 한 권당 포인트</span><input class="inp" id="reviewRwPoints" type="number" min="0" max="100000" step="100" value="${creatorAdmin.settings?.review_points ?? RV_RW.points}"></label>
      <label class="fld"><span>최소 글자 수 (띄어쓰기 빼고)</span><input class="inp" id="reviewRwChars" type="number" min="50" max="5000" step="10" value="${creatorAdmin.settings?.review_min_chars ?? RV_RW.min_chars}"></label>
      <button class="sbtn" type="button" id="reviewRwSave">독후감 보상 저장</button>
    </div>
    <div class="gm-card">
      <h3>크리에이터 보상 기준</h3>
      <p class="gm-note">소형 계정: 초기 20,000P · 초대 회원이 책 3권(기준 권수)을 꽂으면 1명당 1,000P · 초대 회원 독후감 1명당 3편까지 편당 1,000P(200자 이상) · 최대 500명 · 결제 사용 한도 90%</p>
      <p class="gm-note">특별 계정: 초기 50,000P · 초대 회원이 책 3권(기준 권수)을 꽂으면 1명당 3,000P · 초대 회원 독후감 1명당 3편까지 편당 2,000P(200자 이상) · 최대 100명 · 결제 사용 한도 90%</p>
      <p class="gm-note">일반 크리에이터: 초대 10명 60% · 50명 75% · 100명 90%. 일반 회원은 가입 후 책 3권 꽂으면 1,000P, 공개 독후감 ${ptN(creatorAdmin.settings?.review_points ?? RV_RW.points)}, 결제 사용 한도 50%예요.</p>
    </div>
    <div class="gm-card">
      <h3>크리에이터별 초대 링크</h3>
      <p class="gm-note">회원을 검색한 뒤 유형을 적용하면 초기 보상(해당하는 경우)이 한 번 지급되고 전용 링크가 발급돼요. 이미 초대한 회원은 중복 집계되지 않아요.</p>
      <form id="creatorLinkSearch" class="inrow"><input class="inp" id="creatorLinkQ" placeholder="회원 닉네임 검색"><button class="sbtn">회원 찾기</button></form>
      <div class="list2">${(creatorAdmin.creators||[]).map(x=>`<div class="gm-row2 gm-crow"><span class="grow"><b>${esc(x.nick||'회원')}</b><small>${({small:'소형 크리에이터',special:'특별 크리에이터',general:'일반 크리에이터'})[x.program_type]||'크리에이터 유형 미지정'} · 초대 가입 ${Number(x.referrals||0)}명 · ${x.creator_badge||'뱃지 없음'}${x.initial_granted?' · 초기 보상 지급 완료':''}</small>${x.token&&x.active?`<small style="word-break:break-all">${esc(shareLink('creator='+x.token))}</small>`:''}</span><select class="inp" data-creator-type="${x.id}" style="max-width:145px"><option value="small" ${x.program_type==='small'?'selected':''}>소형 (2만P)</option><option value="special" ${x.program_type==='special'?'selected':''}>특별 (5만P)</option><option value="general" ${x.program_type==='general'?'selected':''}>일반 (초기 보상 없음)</option></select><button type="button" class="sbtn" data-creator-configure="${x.id}">유형 적용</button>${x.program_type?`<button type="button" class="sbtn ghostb" data-creator-link="${x.id}" data-active="${x.active?'1':'0'}">${x.active?'중지':'링크 발급'}</button>`:''}${x.token&&x.active?`<button type="button" class="sbtn ghostb" data-copy-creator="${x.token}">복사</button>`:''}</div>`).join('')||'<small>검색해 크리에이터를 지정해 주세요.</small>'}</div>
    </div>
    <div class="gm-card">
      <h3>크리에이터 찾기</h3>
      <form id="creatorSearchForm" class="inrow"><input class="inp" id="creatorSearchQ" value="${esc(creatorAdmin.q)}" placeholder="닉네임 검색" aria-label="닉네임 검색"><button class="sbtn">검색</button></form>
      <div class="list2">${creatorAdmin.users.map(x=>`<button type="button" class="gm-row2" data-creator-user="${x.id}" style="width:100%;text-align:left;border:0;background:transparent"><span class="grow"><b>${esc(x.nick)}</b><small>${x.badge==='author'?'작가 배지':x.badge==='staff'?'운영자 배지':'일반 회원'}${x.creator_badge?' · '+esc(x.creator_badge):''} · 현재 ${Number(x.points||0).toLocaleString('ko-KR')}P</small></span><span>${u?.id===x.id?'선택됨':'선택'}</span></button>`).join('') || '<small>검색 결과가 없어요.</small>'}</div>
    </div>
    ${u?`<div class="gm-card">
      <h3>${esc(u.nick)} · 보상 관리</h3>
      <p class="gm-note">현재 포인트 <b>${Number(u.points||0).toLocaleString('ko-KR')}P</b> · ${u.badge==='author'?'작가 배지 보유':u.badge==='staff'?'운영자 계정':'작가 배지 없음'} · ${u.creator_badge?'크리에이터 뱃지: '+esc(u.creator_badge):'크리에이터 뱃지 없음'}</p>
      <label class="fld"><span>포인트 수량</span><input class="inp" id="creatorAmount" type="number" min="1" max="1000000" step="1" placeholder="예: 500"></label>
      <label class="fld"><span>지급·회수 사유 (필수)</span><input class="inp" id="creatorReason" maxlength="120" placeholder="예: 독서 콘텐츠 기여"></label>
      <div class="acts" style="flex-wrap:wrap">
        <button type="button" class="sbtn" data-creator-action="grant_points">포인트 지급</button>
        <button type="button" class="sbtn ghostb" data-creator-action="revoke_points">포인트 회수</button>
      </div>
      <label class="fld"><span>작가 배지 표시 문구</span><input class="inp" id="creatorBadgeNote" maxlength="60" value="작가" placeholder="작가"></label>
      <div class="acts" style="flex-wrap:wrap">
        <button type="button" class="sbtn" data-creator-action="grant_badge">작가 배지 지급</button>
        <button type="button" class="sbtn ghostb" data-creator-action="revoke_badge">작가 배지 회수</button>
      </div>
      <label class="fld"><span>크리에이터 뱃지 표시 문구</span><input class="inp" id="creatorBadgeLabel" maxlength="60" value="크리에이터" placeholder="예: 크리에이터"></label>
      <div class="acts" style="flex-wrap:wrap">
        <button type="button" class="sbtn" data-creator-action="grant_creator_badge">크리에이터 뱃지 지급</button>
        <button type="button" class="sbtn ghostb" data-creator-action="revoke_creator_badge">크리에이터 뱃지 회수</button>
      </div>
    </div>`:''}
    <div class="gm-card"><h3>최근 운영자 보상 내역</h3>
      ${creatorAdmin.history.slice(0,30).map(x=>`<div class="gm-row2"><span class="grow"><b>${esc(x.nick||'회원')} · ${({grant_points:'포인트 지급',revoke_points:'포인트 회수',grant_badge:'작가 배지 지급',revoke_badge:'작가 배지 회수',grant_creator_badge:'크리에이터 뱃지 지급',revoke_creator_badge:'크리에이터 뱃지 회수',program_initial:'크리에이터 초기 보상'})[x.action]||x.action}</b><small>${esc(x.reason)} · ${new Date(x.created_at).toLocaleString('ko-KR')}</small></span><span>${x.delta>0?'+'+x.delta+'P':x.delta<0?x.delta+'P':x.badge||''}</span></div>`).join('') || '<small>아직 지급 내역이 없어요.</small>'}
    </div>`;
}
$('creatorAdminBody').addEventListener('submit',async e=>{
  if(e.target.id==='creatorLinkSearch'){ e.preventDefault(); const {data,error}=await sb.rpc('creator_admin_list',{p_query:$('creatorLinkQ').value.trim()}); if(error)return toast(error.message); creatorAdmin.creators=data||[]; drawCreatorAdmin(); return; }
  if(e.target.id!=='creatorSearchForm') return;
  e.preventDefault(); creatorAdmin.q=$('creatorSearchQ').value.trim(); creatorAdmin.selected=null;
  const {data,error}=await sb.rpc('creator_admin_search',{p_query:creatorAdmin.q});
  if(error) return toast('검색하지 못했어요: '+error.message);
  creatorAdmin.users=data||[]; drawCreatorAdmin();
});
$('creatorAdminBody').addEventListener('click',async e=>{
  const ad=e.target.closest('[data-aud]'); if(ad){ const on=ad.dataset.aud==='1'; if(!confirm(on?'작가 본인이 맞는지 확인했나요? 승인하면 바로 글을 쓸 수 있어요':'거절하거나 확인을 풀까요? 쓴 글은 보이지 않게 돼요'))return; ad.disabled=true; const {error}=await sb.rpc('author_decide',{p_user:ad.dataset.uid,p_ok:on}); if(error){ ad.disabled=false; return toast(error.message.replace(/^.*?: /,'')); } toast(on?'작가로 확인했어요':'처리했어요'); return loadAuAdmin(); }
  const rs=e.target.closest('[data-repst]'); if(rs){ repAdm.st=rs.dataset.repst; repAdm.list=null; drawCreatorAdmin(); return loadReports(); }
  const rd=e.target.closest('[data-repd]'); if(rd){ rd.disabled=true; const {error}=await sb.rpc('report_decide',{p_id:rd.dataset.rid,p_action:rd.dataset.repd}); if(error){ rd.disabled=false; return toast('처리하지 못했어요: '+error.message); } toast(rd.dataset.repd==='hide'?'숨겼어요':rd.dataset.repd==='unhide'?'숨김을 풀었어요':'문제없음으로 닫았어요'); return loadReports(); }
  if(e.target.closest('#reviewRwSave')){ const pts=Math.round(Number($('reviewRwPoints').value)),ch=Math.round(Number($('reviewRwChars').value)); if(!(pts>=0&&pts<=100000))return toast('포인트는 0~100,000P로 입력해 주세요'); if(!(ch>=50&&ch<=5000))return toast('최소 글자 수는 50~5,000자로 입력해 주세요'); if(!confirm(`공개 독후감 보상을 책 한 권당 ${ptN(pts)} · ${ch}자 이상으로 바꿀까요?`))return; const {data,error}=await sb.rpc('review_reward_admin_set',{p_points:pts,p_min_chars:ch}); if(error)return toast('저장하지 못했어요: '+error.message); creatorAdmin.settings=data; RV_RW={points:pts,min_chars:ch}; drawCreatorAdmin(); toast(`독후감 보상을 책 한 권당 ${ptN(pts)}로 바꿨어요`); return; }
  if(e.target.closest('#creatorSaveSettings')){ const books=Number($('creatorInviteBooks').value),pts=Number($('creatorSponsorPoints').value); const {data,error}=await sb.rpc('creator_program_admin_set',{p_invite_books:books,p_sponsor_points:pts}); if(error)return toast('기준을 저장하지 못했어요: '+error.message); creatorAdmin.settings=data; toast('크리에이터 운영 기준을 저장했어요'); return; }
  const cfg=e.target.closest('[data-creator-configure]'); if(cfg){ const sel=$('creatorAdminBody').querySelector('[data-creator-type="'+cfg.dataset.creatorConfigure+'"]'); const typ=sel?.value; if(!typ)return toast('크리에이터 유형을 선택해 주세요'); if(!confirm(({small:'소형 크리에이터로 지정하고 초기 20,000P를 지급',special:'특별 크리에이터로 지정하고 초기 50,000P를 지급',general:'일반 크리에이터로 지정'})[typ]+' 하시겠어요?'))return; cfg.disabled=true; const {data,error}=await sb.rpc('creator_admin_configure',{p_user:cfg.dataset.creatorConfigure,p_type:typ}); if(error){cfg.disabled=false;return toast('유형을 적용하지 못했어요: '+error.message);} toast(data?.initial_bonus?('지정 완료 · 초기 '+Number(data.initial_bonus).toLocaleString('ko-KR')+'P 지급'):'크리에이터 유형을 적용했어요'); const {data:creators}=await sb.rpc('creator_admin_list',{p_query:$('creatorLinkQ')?.value.trim()||''}); creatorAdmin.creators=creators||[]; return drawCreatorAdmin(); }
  const cp=e.target.closest('[data-copy-creator]'); if(cp){ const url=shareLink('creator='+cp.dataset.copyCreator); try{await navigator.clipboard.writeText(url);toast('크리에이터 초대 링크를 복사했어요');}catch{sheet(`<h3>초대 링크</h3><textarea class="inp" readonly>${esc(url)}</textarea><div class="acts"><button class="sbtn ghostb" data-x>닫기</button></div>`);} return; }
  const cl=e.target.closest('[data-creator-link]'); if(cl){ const {error}=await sb.rpc('creator_admin_set',{p_user:cl.dataset.creatorLink,p_active:cl.dataset.active!=='1'}); if(error)return toast('변경하지 못했어요: '+error.message); const {data}=await sb.rpc('creator_admin_list',{p_query:$('creatorLinkQ')?.value.trim()||''}); creatorAdmin.creators=data||[]; drawCreatorAdmin(); toast(cl.dataset.active==='1'?'크리에이터 링크를 중지했어요':'크리에이터 전용 링크를 발급했어요'); return; }
  const pick=e.target.closest('[data-creator-user]');
  if(pick){ creatorAdmin.selected=creatorAdmin.users.find(x=>x.id===pick.dataset.creatorUser)||null; return drawCreatorAdmin(); }
  const act=e.target.closest('[data-creator-action]'); if(!act||!creatorAdmin.selected||creatorAdmin.busy)return;
  const action=act.dataset.creatorAction, amount=Number($('creatorAmount')?.value||0), reason=$('creatorReason')?.value.trim()||'';
  if(!reason) return toast('지급 사유를 입력해 주세요');
  if(action.includes('points')&&(!Number.isInteger(amount)||amount<1||amount>1000000)) return toast('포인트는 1~1,000,000P로 입력해 주세요');
  if(!confirm(`${creatorAdmin.selected.nick}님에게 ${({grant_points:'포인트 지급',revoke_points:'포인트 회수',grant_badge:'작가 배지 지급',revoke_badge:'작가 배지 회수',grant_creator_badge:'크리에이터 뱃지 지급',revoke_creator_badge:'크리에이터 뱃지 회수'})[action]} 하시겠어요?`)) return;
  creatorAdmin.busy=true; act.disabled=true;
  const {data,error}=await sb.rpc('creator_admin_apply',{p_user:creatorAdmin.selected.id,p_action:action,p_amount:amount,p_reason:reason,p_badge_note:action.includes('creator_badge')?($('creatorBadgeLabel')?.value||'크리에이터'):($('creatorBadgeNote')?.value||'작가')});
  creatorAdmin.busy=false;
  if(error){act.disabled=false;return toast('처리하지 못했어요: '+error.message);}
  if(action==='grant_creator_badge') (PC[creatorAdmin.selected.id] ||= {}).creator_badge=data?.badge||$('creatorBadgeLabel')?.value||'크리에이터';
  if(action==='revoke_creator_badge' && PC[creatorAdmin.selected.id]) PC[creatorAdmin.selected.id].creator_badge=null;
  toast('보상 처리가 완료됐어요.');
  await renderCreatorAdmin();
});

async function renderGmake(){
  const box = $('gmakeBody');
  if (!sbUser || !isOff(sbUser.id)){ box.innerHTML = '<div class="mk-empty">운영자만 쓸 수 있어요</div>'; return; }
  drawGmake(); gmakeList();
}
function gkPrev(){
  const f = gk.form, el = $('gkPrev'); if (!el) return;
  if (gk.bm || gk.edit?.img){ el.innerHTML = `<span class="n">미리보기 · 문제 화면</span><span class="t" style="text-align:center">가린 표지 아래 빈칸 <u>${'○'.repeat(Math.max(1, [...(f.answer || '')].length))}</u></span>
    <span class="meta"><span>${esc(f.author || '')}</span><span>힌트 ${esc(f.hint || '없음')}</span></span>`; return; }
  el.innerHTML = `<span class="n">미리보기 · 문제 화면</span><span class="t">${esc(f.pre || '')}<u style="display:inline-block;min-width:3em;text-align:center">${'○'.repeat(Math.max(1, [...(f.answer || '')].length))}</u>${esc(f.post || '')}</span>
    <span class="meta"><span>${esc(f.author || '')}</span><span>힌트 ${esc(f.hint || '없음')}</span></span>`;
}
function drawGmake(){
  const box = $('gmakeBody'), e = gk.edit, f = gk.form, hasImg = gk.bm || e?.img, n = hasImg ? 3 : 2;
  box.innerHTML = `${e ? `<div class="refund" style="margin:0;display:flex;justify-content:space-between;align-items:center;gap:8px"><span><b>${e.id}번 문제를 고치는 중</b> · 새 표지를 안 고르면 지금 표지를 그대로 써요</span><button type="button" class="mini-btn" id="gkCancel">그만 고치기</button></div>` : ''}
    <div class="gm-card"><h3>1. 표지 ${e ? '바꾸기' : '고르기'} <small style="font-weight:400;color:var(--mute)">선택 · 문장만으로도 만들 수 있어요</small></h3>
      <form class="inrow" id="gkForm"><input class="inp" id="gkQ" placeholder="책 제목이나 ISBN" aria-label="책 검색"><button class="sbtn">찾기</button></form>
      <div class="gm-res" id="gkRes">${gk.list.map((x, i) => `<button type="button" data-gkp="${i}">${x.cover ? `<img src="${esc(x.cover)}" alt="" referrerpolicy="no-referrer">` : '<span class="ph"></span>'}<span>${esc(x.title)}</span></button>`).join('')}</div>
      <label class="fl-link" style="text-align:center;cursor:pointer">또는 직접 찍은 표지 사진 불러오기<input type="file" accept="image/*" id="gkFile" hidden></label></div>
    ${gk.bm ? `<div class="gm-card"><h3>2. 가릴 곳을 손가락으로 드래그해요</h3>
      <canvas class="gm-cv" id="gkCv"></canvas>
      <div class="acts" style="margin:0"><button class="sbtn ghostb" id="gkUndo">하나 되돌리기</button><button class="sbtn ghostb" id="gkClear">모두 지우기</button>${e?.img ? '<button class="sbtn ghostb" id="gkKeep">원래 표지</button>' : ''}</div></div>`
      : e?.img ? `<div class="gm-card"><h3>2. 지금 표지</h3><img class="gm-img" src="${esc(photoUrl(e.img))}" alt=""></div>` : ''}
    <div class="gm-card"><h3>${n}. 문제 · 정답 · 힌트</h3>
      ${GK_F.filter(([k]) => !(hasImg && (k === 'pre' || k === 'post'))).map(([k, ph, max]) => `<input class="inp" data-gkf="${k}" maxlength="${max}" value="${esc(f[k] || '')}" placeholder="${ph}" aria-label="${ph.split(' (')[0].split(' ·')[0]}">`).join('')}
      <small style="color:var(--mute);line-height:1.6">초성 힌트는 정답을 적으면 자동으로 채워요. 고쳐 써도 되고, 비우면 힌트 없이 나가요. ${hasImg ? '제목의 나머지는 표지에 보이니까 정답만 적으면 돼요.' : '표지 없이 만들 때는 빈칸 앞뒤 문장에 띄어쓰기를 그대로 넣어 주세요.'} 채점할 때 띄어쓰기 · 문장부호는 무시해요.</small>
      <div><b style="font-size:14px">나올 순서</b> <small style="color:var(--mute)">쉬운 문제는 앞, 어려운 문제는 뒤 · 자동이면 빈자리에 무작위</small>
        <div class="chips" id="gkSlot" style="margin-top:8px">${[['', '자동'], ...[1, 2, 3, 4, 5].map(n => [String(n), n + '번'])].map(([v, l]) => `<button type="button" data-gks="${v}" aria-pressed="${String(f.slot ?? '') === v}">${l}</button>`).join('')}</div></div>
      <div class="gm-q" id="gkPrev"></div>
      <button class="sbtn" id="gkSave">${e ? '고친 내용 저장' : '문제 저장'}</button></div>
    <div class="gm-card" id="gkList"><h3>만든 문제</h3><small>불러오는 중…</small></div>`;
  gkPrev();
  if (gk.bm) gkSetup();
}
function gkSetup(){
  const cv = $('gkCv'), bm = gk.bm, sc = Math.min(1, 900 / bm.width);
  cv.width = Math.round(bm.width * sc); cv.height = Math.round(bm.height * sc);
  const x = cv.getContext('2d');
  const paint = () => { x.drawImage(bm, 0, 0, cv.width, cv.height); x.fillStyle = '#000'; for (const r of [...gk.rects, gk.draw].filter(Boolean)) x.fillRect(Math.min(r.x0, r.x1), Math.min(r.y0, r.y1), Math.abs(r.x1 - r.x0), Math.abs(r.y1 - r.y0)); };
  const pt = e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) * cv.width / b.width, (e.clientY - b.top) * cv.height / b.height]; };
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); const [px, py] = pt(e); gk.draw = { x0: px, y0: py, x1: px, y1: py }; paint(); });
  cv.addEventListener('pointermove', e => { if (!gk.draw) return; const [px, py] = pt(e); gk.draw.x1 = px; gk.draw.y1 = py; paint(); });
  const end = () => { if (!gk.draw) return; if (Math.abs(gk.draw.x1 - gk.draw.x0) > 4 && Math.abs(gk.draw.y1 - gk.draw.y0) > 4) gk.rects.push(gk.draw); gk.draw = null; paint(); };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  gk.paint = paint; paint();
}
function gkNewBook(b){   // 새로 만들 때 책을 고르면 제목 · 지은이를 채워 줘요 (고치는 중이면 그대로 둬요)
  if (gk.edit || !b) return;
  if (!gk.form.title) gk.form.title = b.title || '';
  if (!gk.form.author) gk.form.author = authorsOf(b) || '';
}
async function gkLoad(b){
  toast('표지를 불러오는 중…');
  let token = null; try { token = (await sb.auth.getSession())?.data?.session?.access_token || null; } catch {}
  const bm = await loadCoverBmp(b, token);
  if (!bm) return toast('표지를 불러오지 못했어요. 표지 사진을 직접 불러와 주세요');
  gk = { ...gk, book: b, bm, rects: [], draw: null }; gkNewBook(b); drawGmake(); gmakeList();
}
async function gmakeList(){
  const box = $('gkList'); if (!box) return;
  const { data, error } = await sb.rpc('game_q_list'); if (error || !box.isConnected) return;
  gk.qs = data || [];
  const mine = gk.qs.filter(q => q.custom), on = gk.qs.filter(q => q.active).length, base = gk.qs.filter(q => !q.custom), baseOn = base.some(q => q.active);
  box.innerHTML = `<h3>만든 문제 <small style="font-weight:400;color:var(--mute)">켜진 문제 ${on}개 · 한 판에 무작위 5개</small></h3>
    ${on < 5 ? '<p class="refund" style="margin:0">켜진 문제가 5개보다 적으면 한 판에 5문제가 다 안 나와요.</p>' : ''}
    <small style="color:var(--mute)">켜진 문제 순서: ${[1, 2, 3, 4, 5].map(n => `${n}번 ${gk.qs.filter(q => q.active && q.slot === n).length}개`).join(' · ')} · 자동 ${gk.qs.filter(q => q.active && q.slot == null).length}개<br>한 자리에 여러 문제가 있으면 그중 하나를 무작위로 내요.</small>
    ${mine.map(q => `<div class="gm-qrow${q.active ? '' : ' off'}">${q.img ? `<img src="${esc(photoUrl(q.img))}" alt="">` : '<span style="width:44px;height:64px;border-radius:4px;background:var(--soft);display:flex;align-items:center;justify-content:center;font-size:11px;color:var(--mute);flex:none">문장</span>'}
      <span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:0"><b>${esc(q.answer)} <small style="font-weight:400;color:var(--mute)">힌트 ${esc(q.hint || '없음')}</small></b><small style="color:var(--mute)">『${esc(q.title)}』 · ${q.shown ? `정답률 ${Math.round(q.right / q.shown * 100)}% (${q.shown}번)` : '아직 안 나왔어요'}</small></span>
      <span style="display:flex;flex-direction:column;gap:8px"><select class="inp" data-gkslot="${q.id}" aria-label="${esc(q.answer)} 나올 순서" style="width:auto;padding:0 8px;font-size:13px">${[['', '자동'], ...[1, 2, 3, 4, 5].map(n => [String(n), n + '번'])].map(([v, l]) => `<option value="${v}"${String(q.slot ?? '') === v ? ' selected' : ''}>${l}</option>`).join('')}</select><button class="mini-btn" data-gked="${q.id}">고치기</button><button class="mini-btn${q.active ? '' : ' pri'}" data-gkon="${q.id}" data-on="${!q.active}">${q.active ? '끄기' : '켜기'}</button></span></div>`).join('') || '<small>아직 직접 만든 문제가 없어요</small>'}
    <button class="sbtn ghostb" id="gkTxt">${baseOn ? `처음 넣어 둔 기본 문제 ${base.length}개 모두 끄기` : `처음 넣어 둔 기본 문제 ${base.length}개 모두 켜기`}</button>`;
}
$('gmakeBody').addEventListener('submit', async e => {
  if (e.target.id !== 'gkForm') return; e.preventDefault();
  const q = $('gkQ').value.trim(); if (!q) return;
  toast('찾는 중…'); const isbn = normalize(q);
  gk.list = isbn ? [(await lookup(isbn).catch(() => ({}))).book].filter(Boolean).map(b => ({ ...b, isbn })) : await searchText(q).catch(() => []);
  if (!gk.list.length) toast('책을 찾지 못했어요'); drawGmake(); gmakeList(); $('gkQ').value = q;
});
$('gmakeBody').addEventListener('input', e => {
  const k = e.target.dataset.gkf; if (!k) return;
  gk.form[k] = e.target.value;
  if (k === 'hint') gk.hintEdited = true;
  if (k === 'answer' && !gk.hintEdited){ gk.form.hint = choOf(e.target.value.replace(/\s/g, '')); const h = $('gmakeBody').querySelector('[data-gkf="hint"]'); if (h) h.value = gk.form.hint; }
  gkPrev();
});
$('gmakeBody').addEventListener('change', async e => {
  const ss = e.target.dataset?.gkslot;
  if (ss){ const q = gk.qs.find(x => x.id === +ss); if (!q) return;
    const { error } = await sb.rpc('game_q_save', { p: { id: q.id, pre: q.pre, answer: q.answer, post: q.post, hint: q.hint, alts: q.alts || [], title: q.title, author: q.author, slot: e.target.value ? +e.target.value : null } });
    if (error) return toast('바꾸지 못했어요: ' + error.message);
    toast(e.target.value ? `${q.answer} → ${e.target.value}번 자리` : `${q.answer} → 자동`); return gmakeList(); }
  if (e.target.id !== 'gkFile' || !e.target.files[0]) return;
  try { const bm = await createImageBitmap(await shrink(e.target.files[0])); gk = { ...gk, bm, rects: [], draw: null }; drawGmake(); gmakeList(); }
  catch { toast('사진을 읽지 못했어요'); }
});
$('gmakeBody').addEventListener('click', async e => {
  const p = e.target.closest('[data-gkp]'); if (p) return gkLoad(gk.list[+p.dataset.gkp]);
  const sl = e.target.closest('[data-gks]');
  if (sl){ gk.form.slot = sl.dataset.gks ? +sl.dataset.gks : null; $('gkSlot').querySelectorAll('[data-gks]').forEach(b => b.setAttribute('aria-pressed', b === sl)); return; }
  if (e.target.closest('#gkUndo')){ gk.rects.pop(); return gk.paint?.(); }
  if (e.target.closest('#gkClear')){ gk.rects = []; return gk.paint?.(); }
  if (e.target.closest('#gkKeep')){ gk.bm = null; gk.rects = []; drawGmake(); return gmakeList(); }
  if (e.target.closest('#gkCancel')){ gk = { ...gk, edit: null, form: {}, bm: null, rects: [], hintEdited: false }; drawGmake(); return gmakeList(); }
  const ed = e.target.closest('[data-gked]');
  if (ed){ const q = gk.qs.find(x => x.id === +ed.dataset.gked); if (!q) return;
    gk = { ...gk, edit: q, bm: null, rects: [], draw: null, hintEdited: true, form: { pre: q.pre, answer: q.answer, post: q.post, hint: q.hint, alts: (q.alts || []).join(', '), title: q.title, author: q.author, slot: q.slot ?? null } };
    drawGmake(); gmakeList(); window.scrollTo(0, 0); return; }
  if (e.target.closest('#gkTxt')){ const on = !gk.qs.some(q => !q.custom && q.active); const { error } = await sb.rpc('game_q_active', { p_id: null, p_on: on }); if (error) return toast('실패했어요'); toast(on ? '기본 문제를 켰어요' : '기본 문제를 껐어요'); return gmakeList(); }
  const t = e.target.closest('[data-gkon]'); if (t){ const { error } = await sb.rpc('game_q_active', { p_id: +t.dataset.gkon, p_on: t.dataset.on === 'true' }); if (error) return toast('실패했어요'); return gmakeList(); }
  if (e.target.closest('#gkSave')){
    const f = gk.form, ans = (f.answer || '').trim(), ed2 = gk.edit;
    if (!ans) return $('gmakeBody').querySelector('[data-gkf="answer"]').focus(), toast('정답을 적어 주세요');
    if (gk.bm && !gk.rects.length) return toast('가릴 곳을 하나 이상 그려 주세요');
    if (!gk.bm && !ed2?.img && !((f.pre || '') + (f.post || '')).trim()) return toast('표지를 가리거나 빈칸 앞뒤 문장을 적어 주세요');
    const btn = $('gkSave'); btn.disabled = true; btn.textContent = '저장하는 중…';
    try {
      let img = null;
      if (gk.bm){
        gk.draw = null; gk.paint();
        const blob = await new Promise(r => $('gkCv').toBlob(r, 'image/jpeg', .86));
        img = `${sbUser.id}/game/${crypto.randomUUID()}.jpg`;
        const up = await sb.storage.from('photos').upload(img, blob, { contentType: 'image/jpeg' }); if (up.error) throw up.error;
      }
      const cover = !!(gk.bm || ed2?.img);   // 표지 문제는 제목이 표지에 보이니까 앞뒤 문장을 비워요
      const { error } = await sb.rpc('game_q_save', { p: { id: ed2?.id || null, img, pre: cover ? '' : f.pre || '', answer: ans, post: cover ? '' : f.post || '', hint: (f.hint || '').trim(),
        alts: (f.alts || '').split(',').map(s => s.trim()).filter(Boolean), title: (f.title || '').trim(), author: (f.author || '').trim(), isbn: gk.book?.isbn || null, slot: f.slot ?? null, orig: gk.bm && gk.book?.cover ? coverHi(gk.book.cover) : null } });
      if (error) throw error;
      toast(ed2 ? `${ed2.id}번 문제를 고쳤어요` : '문제를 저장했어요');
      gk = { ...gk, book: null, bm: null, rects: [], draw: null, edit: null, form: {}, hintEdited: false }; drawGmake(); gmakeList();
    } catch (er){ btn.disabled = false; btn.textContent = ed2 ? '고친 내용 저장' : '문제 저장'; toast('저장하지 못했어요: ' + (er.message || er)); }
  }
});

checkin();
route();
sbInit();
}
