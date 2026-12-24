// 테스트용 가짜 Supabase: 메모리 DB + 쿼리 흉내(run) + 서버 함수 흉내(rpc) + 브라우저에 심는 클라이언트(MOCK)
// 실제 서버(Supabase)에는 절대 연결하지 않아요.
'use strict';

function createMock(){
const AI = { started: 0, polls: 0 };
const DB = { guardian_consents: [], profiles: [], books: [], friendships: [], loans: [], listings: [], listing_likes: [], listing_offers: [], reviews: [], trust_events: [], praises: [], fees: [], orders: [], pay_accounts: [], popular_books: [], review_likes: [], review_comments: [], groups: [], group_members: [], assignments: [], assign_progress: [], group_questions: [], question_votes: [], question_replies: [], reading_logs: [], group_nudges: [], user_state: [], saseo_books: [], points: [] };
let seq = 1;
function run(spec, uid){
  const t = (DB[spec.table] ||= []); let rows = t.filter(r => spec.filters.every(f => test(r, f)));
  if (spec.op === 'select' && spec.table === 'orders') rows = rows.filter(r => r.buyer === uid || r.seller === uid);
  if (spec.op === 'select' && spec.table === 'trust_events') rows = rows.filter(r => r.user_id === uid);
  if (spec.op === 'select' && spec.table === 'points') rows = rows.filter(r => r.user_id === uid);
  if (spec.op === 'insert'){ const out = []; for (const r0 of spec.rows){ const r = { ...r0 };
      if (spec.table === 'friendships'){ if (t.some(x => x.requester === r.requester && x.addressee === r.addressee)) return { error: { message: 'duplicate key' } }; r.status ||= 'pending'; }
      if (spec.table === 'loans'){ r.id ||= 'L' + seq++; r.status ||= 'requested'; r.created_at = new Date().toISOString(); }
      if (spec.table === 'listings'){ r.seller ||= uid; r.status ||= 'on'; r.created_at = new Date().toISOString();
        if (DB.profiles.find(p => p.id === r.seller)?.is_official) r.buyback = false;
        if (r.buyback){ if (r.price < 1000) return { error: { message: '꽂다에 팔기는 1,000원부터 할 수 있어요' } }; const base = r.price; r.buyback_method = r.buyback_method === 'cash' ? 'cash' : 'points'; r.buyback_base = base;   // 서버 listings_guard와 같아요: 판매가 120%, 현금 90% · 포인트 105%
          r.payout = r.buyback_method === 'cash' ? Math.round(base * 0.9) : Math.round(base * 1.05); r.price = Math.round(base * 1.2); r.ship = true; r.meet = false; r.offer = false; } }
      if (spec.table === 'listing_likes' || spec.table === 'review_likes') r.user_id ||= uid;
      if (['assignments', 'reading_logs'].includes(spec.table)){ r.id ||= spec.table[0] + seq++; r.created_at ||= new Date().toISOString(); r.created_by ||= uid; if (spec.table === 'reading_logs'){ r.user_id ||= uid; r.status ||= 'wait'; r.notes ||= []; r.revision ||= 1; r.submitted_at = new Date().toISOString(); } }
      if (['group_questions', 'question_replies', 'group_nudges'].includes(spec.table)){ r.id = seq++; r.user_id ||= uid; r.from_user ||= uid; r.created_at = new Date().toISOString(); r.pinned ??= false; }
      if (spec.table === 'question_votes') r.user_id ||= uid;
      if (spec.table === 'review_comments'){ r.id = seq++; r.user_id ||= uid; r.created_at = new Date().toISOString(); }
      if (spec.table === 'listing_offers'){ r.id = seq++; r.buyer ||= uid; r.created_at = new Date().toISOString(); }
      t.push(r); out.push(r); } return { data: out, error: null }; }
  if (spec.op === 'upsert'){ for (const r of spec.rows){ const k = spec.table === 'books' ? 'isbn' : spec.table === 'assign_progress' ? 'assignment_id' : 'id'; const i = t.findIndex(x => x.user_id === r.user_id && x[k] === r[k]); i >= 0 ? t[i] = r : t.push(r); } if (spec.table === 'books') inviteCheck(uid); if (spec.table === 'reviews') spec.rows.forEach(reviewReward); return { error: null }; }
  if (spec.op === 'update'){ rows.forEach(r => Object.assign(r, spec.patch)); return { data: rows, error: null }; }
  if (spec.op === 'delete'){ DB[spec.table] = t.filter(r => !rows.includes(r)); return { data: null, error: null }; }
  if (spec.order) rows = [...rows].sort((a, b) => (a[spec.order.k] > b[spec.order.k] ? 1 : -1) * (spec.order.asc ? 1 : -1));
  if (spec.limit) rows = rows.slice(0, spec.limit);
  const cols = spec.cols;
  let data = rows.map(r => { if (!cols || cols === '*') return { ...r }; const o = {}; for (const c of cols.split(',')){ const m = c.match(/^(\w+):data->>(\w+)$/); if (m) o[m[1]] = r.data?.[m[2]] != null ? String(r.data[m[2]]) : null; else o[c] = r[c]; } return o; });
  if (spec.count) return { count: data.length, data: null, error: null };
  return { data, error: null };
}
function test(r, f){
  if (f.t === 'eq') return r[f.k] === f.v; if (f.t === 'gte') return String(r[f.k]) >= String(f.v); if (f.t === 'neq') return r[f.k] !== f.v; if (f.t === 'in') return f.v.includes(r[f.k]);
  if (f.t === 'ilike') return String(r[f.k] || '').toLowerCase().includes(f.v.replace(/%/g, '').toLowerCase());
  if (f.t === 'or') return orTest(r, f.v);
}
function orTest(r, expr){
  const parts = []; let depth = 0, cur = '';
  for (const ch of expr){ if (ch === '(') depth++; if (ch === ')') depth--; if (ch === ',' && !depth){ parts.push(cur); cur = ''; } else cur += ch; } parts.push(cur);
  return parts.some(p => { const m = p.match(/^and\((.*)\)$/); if (m) return m[1].split(',').every(c => cond(r, c)); return cond(r, p); });
}
function cond(r, c){ const [k, op, ...v] = c.split('.'); return op === 'eq' ? r[k] === v.join('.') : false; }

const iso = d => d.toISOString().slice(0, 10);
/* 책 제목 맞히기 흉내 (30_game_tiers.sql): 문제는 늘 같은 5개 · 한 문제씩 · 통과하면 고른 상품 */
const GQ = [['죽고 싶지만 ', '떡볶이', '는 먹고 싶어', 'ㄸㅂㅇ'], ['하마터면 ', '열심히', ' 살 뻔했다', 'ㅇㅅㅎ'], ['불편한 ', '편의점', '', 'ㅍㅇㅈ'], ['아주 작은 ', '습관', '의 힘', 'ㅅㄱ'], ['', '소년', '이 온다', 'ㅅㄴ']];
const GT = { easy: { tier: 'easy', label: '쉬움', hints: 3, secs: 0, show_len: true, need_review: false }, normal: { tier: 'normal', label: '보통', hints: 2, secs: 15, show_len: false, need_review: false },
  hard: { tier: 'hard', label: '어려움', hints: 1, secs: 10, show_len: false, need_review: false }, review: { tier: 'review', label: '독서록', hints: 0, secs: 10, show_len: false, need_review: true } };
const GI = [['chupa', '츄파춥스', 'easy'], ['sour', '새콤달콤', 'easy'], ['mentos', '멘토스', 'normal'], ['jjapa', '짜파게티', 'hard'], ['banana', '바나나우유', 'review']];
const gnorm = s => String(s || '').replace(/[\s.,!?·'"]/g, '').toLowerCase();
function gameRpc(fn, a, uid){
  const G = (DB.game ||= { open: false, attempts: {}, chances: [], wins: [] });
  G.left ||= Object.fromEntries(GI.map(([k]) => [k, 5]));
  const grant = () => { for (const [st, src] of [[1, 'first'], [2, 'signup'], ...(G.hasReview ? [[3, 'review']] : [])]) if (!G.chances.some(c => c.uid === uid && c.source === src)) G.chances.push({ uid, stage: st, source: src, used: false }); };
  const award = t => { if (G.left[t.item] <= 0) return { result: 'soldout' }; G.left[t.item]--; const [, label, tier] = GI.find(x => x[0] === t.item);
    const w = { id: 'w' + seq++, uid, item: t.item, label, value: 100, pick: false, stage: 1, review: tier === 'review', expires_at: new Date(Date.now() + 2 * 864e5).toISOString() }; G.wins.push(w); return { result: 'win', win: w }; };
  if (fn === 'game_status'){ if (uid) grant(); const admin = !!DB.profiles.find(p => p.id === uid)?.is_official;
    return { data: { open: G.open, admin, ends_at: '2027-01-01T00:00:00+09:00', has_review: !!G.hasReview, insta_used: !!G.insta?.[uid]?.granted, chances: G.chances.filter(c => c.uid === uid && !c.used).map(c => ({ stage: c.stage, source: c.source })), used: G.chances.filter(c => c.uid === uid && c.used).map(c => c.source),
      wins: G.wins.filter(w => w.uid === uid), tiers: Object.values(GT), items: GI.map(([key, label, tier]) => ({ key, label, tier, value: 100, left: G.left[key], daily: 5 })) }, error: null }; }
  if (fn === 'game_feed') return { data: [], error: null };
  if (fn === 'game_begin'){ const adm = !!DB.profiles.find(p => p.id === uid)?.is_official; if (!G.open && !adm) return { data: { error: 'closed' }, error: null };
    const it = GI.find(x => x[0] === a.p_item); if (!it) return { data: { error: 'no_item' }, error: null };
    const rv = !!GT[it[2]].need_review;   // 3단계 도전은 독서록에만, 1 · 2단계 도전은 나머지에만
    if (rv && !adm && !G.chances.some(c => c.uid === uid && c.stage === 3 && !c.used)) return { data: { error: 'need_review' }, error: null };
    if (!uid && (G.guestDevs ||= {})[a.p_device]) return { data: { error: 'guest_used' }, error: null };   // 손님은 기기당 처음 한 판
    if (G.left[it[0]] <= 0 && !adm) return { data: { error: 'soldout' }, error: null };
    if (!uid && a.p_device) G.guestDevs[a.p_device] = Date.now();
    let ch = null; if (uid && !adm){ grant(); ch = G.chances.find(c => c.uid === uid && !c.used && (c.stage === 3) === rv); if (!ch) return { data: { error: 'no_chance' }, error: null }; ch.used = true; }
    const id = 'aaaaaaaa-0000-4000-8000-' + String(seq++).padStart(12, '0'); G.attempts[id] = { id, uid: uid || null, guestDev: uid ? null : (a.p_device || null), item: it[0], tier: it[2], idx: 0, oks: [], issued: [], stage: ch?.stage || (rv ? 3 : 1) };
    const t = GT[it[2]]; return { data: { attempt: id, item: { key: it[0], label: it[1] }, tier: t.tier, tier_label: t.label, hints: t.hints, secs: t.secs, show_len: t.show_len, total: 5, idx: 0, correct: 0 }, error: null }; }
  if (fn === 'game_q'){ const t = G.attempts[a.p_attempt]; if (!t || t.done) return { data: { error: 'done' }, error: null }; if ((t.uid || null) !== (uid || null)) return { data: { error: 'not_mine' }, error: null };
    const k = t.idx, [pre, ans, post, hint] = GQ[k], tt = GT[t.tier]; const started = !!t.issued[k];   // 시간은 game_go(키보드가 열린 뒤)부터
    t.hinted ||= []; const used = k === 0 || t.hinted.includes(k);   // 첫 문제는 초성 무료
    return { data: { idx: k + 1, total: 5, img: null, pre, post, author: '지은이', hints: tt.hints, hints_left: Math.max(0, tt.hints - t.hinted.length), ...(used ? { hint, len: ans.replace(/\s/g, '').length, ...(k === 0 ? { free_hint: true } : {}) } : {}), secs: tt.secs, started, left: tt.secs ? (started ? Math.max(0, tt.secs - (Date.now() - t.issued[k]) / 1000) : tt.secs) : null }, error: null }; }
  if (fn === 'game_go' || fn === 'game_resume'){ const t = G.attempts[a.p_attempt]; if (!t || t.done) return { data: { error: 'done' }, error: null }; const k = t.idx, tt = GT[t.tier];
    (G.calls ||= []).push(fn); if (fn === 'game_go') t.issued[k] ||= Date.now(); else if (t.issued[k]) t.issued[k] += Math.min(a.p_away_ms || 0, 60000);
    return { data: { left: tt.secs && t.issued[k] ? Math.max(0, tt.secs - (Date.now() - t.issued[k]) / 1000) : null }, error: null }; }
  if (fn === 'game_hint'){ const t = G.attempts[a.p_attempt]; if (!t || t.done) return { data: { error: 'done' }, error: null }; const k = t.idx, tt = GT[t.tier]; t.hinted ||= [];
    if (k > 0 && !t.hinted.includes(k)){ if (t.hinted.length >= tt.hints) return { data: { error: 'no_hint' }, error: null }; t.hinted.push(k); }
    const [, ans, , hint] = GQ[k]; return { data: { hint, len: ans.replace(/\s/g, '').length, hints_left: Math.max(0, tt.hints - t.hinted.length) }, error: null }; }
  if (fn === 'game_reply'){ const t = G.attempts[a.p_attempt]; if (!t || t.done) return { data: { error: 'done' }, error: null }; if ((t.uid || null) !== (uid || null)) return { data: { error: 'not_mine' }, error: null };
    const k = t.idx, [pre, ans, post] = GQ[k], tt = GT[t.tier]; t.issued[k] ||= Date.now(); const late = !!tt.secs && Date.now() - t.issued[k] > (tt.secs + 2) * 1000 || !!G.forceLate;
    const ok = !late && gnorm(a.p_answer) !== '' && gnorm(a.p_answer) === gnorm(ans); t.oks[k] = ok; t.idx++; const n = t.oks.filter(Boolean).length;
    const out = { idx: k + 1, total: 5, ok, late, answer: ans, title: pre + ans + post, img: null, orig: null, author: '지은이', correct: n };
    if (t.idx < 5) return { data: { ...out, done: false }, error: null };
    const need = t.stage === 2 ? 3 : 4, odds = t.stage === 2 ? ({ 3: .1, 4: .15, 5: .5 }[n] || 0) : null;   // 2단계는 3개 이상이면 추첨 (G.drawWin으로 결과를 정해요)
    t.done = true; t.passed = n >= need; const fin = { ...out, done: true, passed: n >= need, need, odds, item: { key: t.item, label: GI.find(x => x[0] === t.item)[1] } };
    if (n < need) return { data: { ...fin, result: 'fail' }, error: null };
    if (!uid) return { data: { ...fin, result: 'need_signup' }, error: null };
    if (odds != null && !G.drawWin) return { data: { ...fin, result: 'lose' }, error: null };
    return { data: { ...fin, ...award(t) }, error: null }; }
  if (fn === 'game_guest_ok') return { data: !(G.guestDevs || {})[a.p_device], error: null };
  if (fn === 'game_insta_open'){ (G.insta ||= {})[uid] = { opened: Date.now() - (G.instaSkew || 0) }; return { data: null, error: null }; }
  if (fn === 'game_insta'){ const g = (G.insta ||= {})[uid]; if (g?.granted) return { data: { error: 'used' }, error: null }; if (!g) return { data: { error: 'not_opened' }, error: null };
    if (Date.now() - g.opened < 5000) return { data: { error: 'too_fast' }, error: null }; g.granted = true; g.handle = a.p_handle; G.chances.push({ uid, stage: 2, source: 'insta', used: false }); return { data: { ok: true }, error: null }; }
  if (fn === 'game_claim_guest'){ const t = G.attempts[a.p_attempt]; if (!t || t.uid || !t.passed) return { data: { error: 'invalid' }, error: null }; grant();
    const ch = G.chances.find(c => c.uid === uid && c.source === 'first' && !c.used); if (!ch) return { data: { error: 'used' }, error: null }; ch.used = true; t.uid = uid;
    return { data: { correct: 4, passed: true, ...award(t) }, error: null }; }
  if (fn === 'game_win_claim'){ const w = G.wins.find(x => x.id === a.p_win && x.uid === uid); if (!w) return { error: { message: '당첨 내역을 찾을 수 없어요' } };
    if (!/^01[016789]\d{7,8}$/.test(String(a.p_phone || '').replace(/\D/g, ''))) return { error: { message: 'P0001: 휴대폰 번호를 확인해 주세요' } };
    w.claimed_at = new Date().toISOString(); w.phone = a.p_phone; return { data: 'ok', error: null }; }
  if (fn === 'game_admin_wins'){ if (!DB.profiles.find(p => p.id === uid)?.is_official) return { data: null, error: { message: '운영자만 볼 수 있어요' } };
    return { data: G.wins.map(w => ({ ...w, nick: DB.profiles.find(p => p.id === w.uid)?.nick, phone: String(w.phone || '').replace(/\D/g, '') || null,
      status: w.canceled ? 'expired' : w.sent_at ? 'sent' : w.claimed_at ? 'wait' : new Date(w.expires_at) < new Date() ? 'expired' : 'unclaimed' })), error: null }; }
  if (fn === 'game_admin_mark'){ const w = G.wins.find(x => x.id === a.p_win); if (w && w.claimed_at) w.sent_at = a.p_sent ? new Date().toISOString() : null; return { data: null, error: null }; }
  if (fn === 'game_admin') return { data: { open: String(G.open), today: { started: 0, answered: 0, passed: 0, guests: 0 }, all: { started: 0, answered: 0, passed: 0, players: 0 }, tiers: [], todo: [], items: [], questions: [] }, error: null };
  if (fn === 'game_admin_open'){ G.open = !!a.p_open; return { error: null }; }
  if (fn === 'game_q_list') return { data: (G.qs || []).map(q => ({ ...q, custom: true, active: true, shown: 0, right: 0 })), error: null };
  if (fn === 'game_q_save'){ const p = a.p; G.qs ||= [];
    if (p.id){ const q = G.qs.find(x => x.id === p.id); Object.assign(q, { ...p, img: p.img || q.img }); return { data: q.id, error: null }; }
    const q = { ...p, id: 100 + G.qs.length }; G.qs.push(q); return { data: q.id, error: null }; }
  return { error: null };
}
function reviewReward(r){   // 서버의 독후감 포인트 트리거 흉내 (24_review_points.sql)
  const isbn = r.data?.isbn, len = String(r.data?.body || '').replace(/<[^>]*>/g, '').replace(/\s|&nbsp;/g, '').length, day = new Date().toDateString();
  if (r.status !== 'pub' || r.vis !== 'all' || !isbn || len < 200) return;
  const mine = DB.points.filter(x => x.user_id === r.user_id && x.kind === 'review');
  if (mine.some(x => x.ref === 'isbn:' + isbn) || mine.some(x => new Date(x.created_at).toDateString() === day) || mine.length >= 20) return;
  DB.points.push({ id: 'P' + seq++, user_id: r.user_id, delta: 500, kind: 'review', label: '독후감 · 『' + (r.data.book?.title || '책') + '』', ref: 'isbn:' + isbn, created_at: new Date().toISOString() });
}
function inviteCheck(uid){ const i = (DB.invites || []).find(x => x.invitee === uid && !x.rewarded_at); if (!i || DB.books.filter(b => b.user_id === uid).length < 3) return;   // 서버의 책 꽂기 트리거 흉내
  DB.points.push({ id: 'P' + seq++, user_id: i.inviter, delta: 300, kind: 'invite', label: '친구 초대', ref: uid, created_at: new Date().toISOString() }); i.rewarded_at = new Date().toISOString(); }
const payoutOf = p => Math.max(0, p - Math.max(500, Math.round(p * 0.1)));
const ptBal = id => DB.points.filter(x => x.user_id === id).reduce((a, x) => a + x.delta, 0);
const addPt = (user_id, delta, kind, label, ref) => { if (ref && DB.points.some(x => x.user_id === user_id && x.kind === kind && x.ref === ref)) return; DB.points.push({ id: 'P' + seq++, user_id, delta, kind, label, ref, created_at: new Date().toISOString() }); };
const refundPts = o => { if (o.points_used > 0) addPt(o.buyer, o.points_used, 'refund', '『' + o.book.title + '』 주문 취소 · 포인트 되돌림', o.id); if (o.buyback) o.payout_status = 'void'; };
const settle = o => { if (!o.buyback || o.payout_status === 'paid') return; if (o.buyback_method === 'cash'){ o.payout_status = 'pending'; return; }   // 현금은 운영자가 따로 보내요
  addPt(o.seller, o.payout + o.ship_fee, 'buyback', '『' + o.book.title + '』 꽂다 매입 · 포인트 정산 · 택배비 포함', o.id); o.payout_status = 'paid'; };
/* 졸업 독서 (44_school_grad.sql 흉내): 지정 = 지정도서 인정 + Km, 자유는 지정 수만큼만 세요 */
const GRAD_BOOKS = [[8, '어린 왕자'], [8, '아몬드'], [9, '데미안'], [10, '소년이 온다'], [11, '사피엔스'], [12, '코스모스']].map(([level, title]) => ({ level, title, author: '', sample: true }));
const gnormT = t => String(t || '').split(':')[0].split('(')[0].replace(/[^0-9a-zA-Z가-힣]/g, '').toLowerCase();
function gradRpc(fn, a, uid){
  const items = (DB.grad_items ||= []), isT = g => DB.group_members.some(m => m.group_id === g && m.user_id === uid && m.role === 'teacher');
  const sum = (g, u) => { const my = DB.grad_items.filter(i => i.group_id === g && i.user_id === u), ok = my.filter(i => i.status === 'ok'), gr = DB.groups.find(x => x.id === g);
    const km = ok.filter(i => i.kind === 'km').reduce((t, i) => t + i.km, 0), d = ok.filter(i => i.kind === 'review' && i.designated).length + km, f = ok.filter(i => i.kind === 'review' && !i.designated).length;
    return { designated: d, free: f, free_counted: Math.min(f, d), km, wait: my.filter(i => i.status === 'wait').length, reject: my.filter(i => i.status === 'reject').length,
      recognized: d + Math.min(f, d), passed: d + Math.min(f, d) >= (gr.grad_need ?? 20) && d >= (gr.grad_designated ?? 10) }; };
  if (fn === 'grad_status'){ const g = DB.groups.find(x => x.id === a.p_group), t = isT(a.p_group);
    return { data: { on: !!g.grad_on, need: g.grad_need ?? 20, designated_min: g.grad_designated ?? 10, chars: g.grad_chars ?? 1000, teacher: t, books: [], books_n: GRAD_BOOKS.length, books_levels: GRAD_BOOKS.reduce((o, x) => (o[x.level] = (o[x.level] || 0) + 1, o), {}),
      items: DB.grad_items.filter(i => i.group_id === a.p_group && (t || i.user_id === uid)), mine: sum(a.p_group, uid),
      students: t ? DB.group_members.filter(m => m.group_id === a.p_group && m.role !== 'teacher').map(m => ({ user_id: m.user_id, nick: DB.profiles.find(p => p.id === m.user_id)?.nick, ...sum(a.p_group, m.user_id) })) : null }, error: null }; }
  if (fn === 'grad_setup'){ if (!isT(a.p_group)) return { data: null, error: { message: '선생님만 바꿀 수 있어요' } }; Object.assign(DB.groups.find(x => x.id === a.p_group), { grad_on: a.p_on, grad_need: a.p_need ?? 20, grad_designated: a.p_designated ?? 10, grad_chars: a.p_chars ?? 1000 }); return { data: null, error: null }; }
  if (fn === 'grad_submit'){ const g = DB.groups.find(x => x.id === a.p_group), n = String(a.p_body || '').replace(/[\r\n]/g, '').length;
    if (n < (g.grad_chars ?? 1000)) return { data: null, error: { message: `P0001: 서평은 ${g.grad_chars ?? 1000} 자 이상이어야 해요 (지금 ${n} 자)` } };
    if (items.some(i => i.group_id === a.p_group && i.user_id === uid && i.kind === 'review' && gnormT(i.title) === gnormT(a.p_title) && i.status !== 'reject')) return { data: null, error: { message: 'P0001: 이미 낸 책이에요' } };
    const b = GRAD_BOOKS.find(x => gnormT(a.p_title).startsWith(gnormT(x.title)));
    const it = { id: 'gi' + seq++, group_id: a.p_group, user_id: uid, kind: 'review', isbn: a.p_isbn, title: a.p_title, author: a.p_author, body: a.p_body, chars: n, designated: !!b, level: b?.level ?? null, status: 'wait', created_at: new Date().toISOString() };
    items.push(it); return { data: { id: it.id, designated: !!b, level: b?.level ?? null, chars: n }, error: null }; }
  if (fn === 'grad_books_find'){ const q = gnormT(a.p_q || ''); return { data: GRAD_BOOKS.filter(x => (!a.p_level || x.level === a.p_level) && (!q || gnormT(x.title).includes(q))).slice(0, a.p_limit || 60), error: null }; }
  if (fn === 'grad_books_match') return { data: (a.p_titles || []).map(t => { const b = GRAD_BOOKS.find(x => gnormT(t).startsWith(gnormT(x.title))); return b ? { level: b.level, title: b.title } : null; }), error: null };
  if (fn === 'grad_km'){ const it = { id: 'gi' + seq++, group_id: a.p_group, user_id: uid, kind: 'km', km: a.p_km, title: a.p_note || '리딩레이스', designated: true, status: 'wait', chars: 0, created_at: new Date().toISOString() }; items.push(it); return { data: it.id, error: null }; }
  if (fn === 'grad_decide'){ const it = items.find(i => i.id === a.p_item); if (!it || !isT(it.group_id)) return { data: null, error: { message: '선생님만 할 수 있어요' } }; if (!a.p_ok && !String(a.p_note || '').trim()) return { data: null, error: { message: 'P0001: 반려 사유를 적어 주세요' } }; it.status = a.p_ok ? 'ok' : 'reject'; it.note = a.p_note || null; return { data: null, error: null }; }
  if (fn === 'grad_withdraw'){ DB.grad_items = items.filter(i => !(i.id === a.p_item && i.user_id === uid && i.status === 'wait')); return { data: null, error: null }; }
  return { data: null, error: { message: 'unknown ' + fn } };
}
function rpc(fn, a, uid){
  const ev = (user_id, delta, kind, label, other, ref) => DB.trust_events.push({ id: seq++, user_id, delta, kind, label, other, ref, created_at: new Date().toISOString() });
  if (fn === 'lent_isbns') return { data: DB.loans.filter(l => l.lender === a.owner && l.status === 'active').map(l => l.isbn), error: null };
  if (fn === 'trust_pages') return { data: a.ids.map(id => ({ id, pages: Math.max(0, 100 + DB.trust_events.filter(e => e.user_id === id).reduce((s, e) => s + e.delta, 0)) })), error: null };
  if (fn === 'confirm_return'){ const l = DB.loans.find(x => x.id === a.lid); if (!l || l.lender !== uid) return { error: { message: '빌려준 사람만' } }; if (l.status !== 'active') return { error: { message: '대출 중 아님' } };
    const back = l.return_claimed_at ? new Date(l.return_claimed_at) : new Date(); const late = Math.max(0, Math.round((new Date(iso(back)) - new Date(l.due)) / 864e5)); const t = '『' + l.book.title + '』';
    l.status = 'returned'; l.returned_at = back.toISOString();
    if (!late) ev(l.borrower, 6, 'return_ok', t + ' 약속한 날 반납', l.lender, l.id); else { ev(l.borrower, -3 * late, 'return_late', t + ' 반납 ' + late + '일 늦음', l.lender, l.id); DB.fees.push({ id: seq++, loan_id: l.id, payer: l.borrower, payee: l.lender, book: l.book, days: late, amount: 100 * late, created_at: new Date().toISOString() }); }
    ev(l.lender, 2, 'lent_back', t + ' 돌려받음', l.borrower, l.id);
    for (const x of a.tags || []) if (['time', 'clean'].includes(x)) DB.praises.push({ to_user: l.borrower, from_user: uid, tag: x, ref: l.id });
    return { data: late, error: null }; }
  if (fn === 'place_order'){ const l = DB.listings.find(x => x.id === a.lid); if (l.seller === uid) return { error: { message: '내 책' } }; if (l.status !== 'on') return { error: { message: '이미 예약됨' } };
    if (a.way === 'ship' && !a.addr) return { error: { message: '배송지를 적어주세요' } };
    const o = { id: 'O' + seq++, listing_id: l.id, buyer: uid, seller: l.seller, isbn: l.isbn, book: l.book, price: l.price, ship_fee: a.way === 'ship' ? 3500 : 0, way: a.way, method: a.method, address: a.addr, status: 'paid', created_at: new Date().toISOString() };
    DB.orders.push(o); l.status = 'reserved'; return { data: o.id, error: null }; }
  if (fn === 'send_order'){ const o = DB.orders.find(x => x.id === a.oid && x.seller === uid && x.status === 'paid'); if (!o) return { error: { message: '바꿀 수 없는 주문' } };
    if (o.buyback && !String(a.p_ship || '').trim()) return { error: { message: '송장 번호를 적어 주세요' } }; if (a.p_ship) o.ship_no = a.p_ship.trim(); o.status = 'sent'; return { error: null }; }
  if (fn === 'my_points') return { data: ptBal(uid), error: null };
  if (fn.startsWith('game_')) return gameRpc(fn, a, uid);
  if (fn.startsWith('grad_')) return gradRpc(fn, a, uid);
  if (/^author_/.test(fn)){   // 작가 프로필 · 작가의 글 (55_authors.sql)
    const A = (DB.authors ||= []), P = (DB.author_posts ||= []), ok = m => ({ data: m ?? null, error: null }), no = m => ({ data: null, error: { message: m } });
    const nickOf = id => DB.profiles.find(x => x.id === id)?.nick, okA = id => A.find(x => x.user_id === id && x.status === 'ok');
    const js = p => ({ ...p, author: okA(p.user_id)?.name || null, nick: nickOf(p.user_id), avatar: null, likes: p.by.length, liked: p.by.includes(uid), replies: P.filter(x => x.parent === p.id).length });
    const feed = f => P.filter(p => !p.parent && okA(p.user_id) && f(p)).map(js).reverse();
    if (fn === 'author_books') return ok(DB.author_books || []);
    if (fn === 'author_page'){ const w = A.find(x => x.name === a.p_name && x.status === 'ok'), m = A.find(x => x.user_id === uid);
      return ok({ author: w ? { user_id: w.user_id, name: w.name, avatar: null } : null, mine: m ? { name: m.name, status: m.status } : null, posts: feed(p => p.user_id === w?.user_id) }); }
    if (fn === 'author_info') return ok(DB.author_infos?.[a.p_name]);
    if (fn === 'author_info_save'){ const own = okA(uid)?.name === a.p_name; if (!own && !DB.profiles.find(x => x.id === uid)?.is_official) return no('작가 본인만 고칠 수 있어요');
      return ok((DB.author_infos ||= {})[a.p_name] = { info: Object.fromEntries(Object.entries(a.p_info).filter(x => x[1])), self: own, at: new Date().toISOString() }); }
    if (fn === 'author_feed') return ok(feed(() => true));
    if (fn === 'author_replies') return ok(P.filter(p => p.parent === a.p_post).map(js));
    if (!uid) return no('로그인하면 쓸 수 있어요');
    if (fn === 'author_apply'){ A.push({ user_id: uid, name: a.p_name, proof: a.p_proof, status: 'wait', at: new Date().toISOString() }); return ok(); }
    if (fn === 'author_write'){ if (!a.p_parent && !okA(uid)) return no('확인된 작가만 글을 쓸 수 있어요');
      const p = { id: 'ap' + seq++, user_id: uid, parent: a.p_parent || null, body: a.p_body, at: new Date().toISOString(), hidden: false, by: [] }; P.push(p); return ok(js(p)); }
    if (fn === 'author_like'){ const p = P.find(x => x.id === a.p_id); p.by = p.by.filter(x => x !== uid); if (a.p_on) p.by.push(uid); return ok(); }
    if (fn === 'author_delete'){ DB.author_posts = P.filter(x => x.id !== a.p_id && x.parent !== a.p_id); return ok(); }
    if (fn === 'author_admin_list') return ok(A.map(x => ({ ...x, nick: nickOf(x.user_id) })));
    if (fn === 'author_decide'){ A.find(x => x.user_id === a.p_user).status = a.p_ok ? 'ok' : 'reject'; return ok(); }
  }
  if (fn === 'report_content'){ (DB.reports ||= []).push({ reporter: uid, kind: a.p_kind, ref: a.p_ref, target_user: a.p_user, reason: a.p_reason, detail: a.p_detail, snapshot: a.p_snapshot, status: 'open' }); return { data: { ok: true }, error: null }; }
  if (fn === 'block_user'){ DB.blocks = (DB.blocks || []).filter(x => !(x.blocker === uid && x.blocked === a.p_user)); if (a.p_on !== false) DB.blocks.push({ blocker: uid, blocked: a.p_user }); return { data: null, error: null }; }
  if (fn === 'my_blocks') return { data: (DB.blocks || []).filter(x => x.blocker === uid).map(x => ({ user_id: x.blocked, nick: DB.profiles.find(p => p.id === x.blocked)?.nick })), error: null };
  if (fn === 'my_invite_token'){ (DB.tokens ||= {}); DB.tokens[uid] ||= 'aaaaaaaa-bbbb-4ccc-8ddd-' + String(seq++).padStart(12, '0'); return { data: DB.tokens[uid], error: null }; }
  if (fn === 'accept_invite_friend'){ const who = DB.profiles.find(x => x.friend_code === a.p_code); if (!who || (DB.tokens || {})[who.id] !== a.p_token) return { data: 'bad', error: null }; if (who.id === uid) return { data: 'self', error: null };
    const f = DB.friendships.find(x => (x.requester === who.id && x.addressee === uid) || (x.requester === uid && x.addressee === who.id));
    if (f) f.status = 'accepted'; else DB.friendships.push({ requester: who.id, addressee: uid, status: 'accepted', created_at: new Date().toISOString() }); return { data: 'ok', error: null }; }
  if (fn === 'claim_invite'){ const who = DB.profiles.find(x => x.friend_code === a.p_code); if (!who || who.id === uid) return { data: 'none', error: null };
    (DB.invites ||= []); if (!DB.invites.some(i => i.invitee === uid)) DB.invites.push({ invitee: uid, inviter: who.id, rewarded_at: null });
    inviteCheck(uid);
    return { data: 'ok', error: null }; }
  if (fn === 'cancel_order'){ const o = DB.orders.find(x => x.id === a.oid); if (o.status !== 'paid') return { error: { message: '취소 불가' } }; o.status = 'canceled'; refundPts(o); const l = DB.listings.find(x => x.id === o.listing_id); if (l) l.status = 'on'; return { error: null }; }
  if (fn === 'confirm_order'){ const o = DB.orders.find(x => x.id === a.oid && x.buyer === uid); if (!o || !(o.buyback ? ['sent'] : ['paid', 'sent']).includes(o.status)) return { error: { message: '확정 불가' } };
    o.status = 'confirmed'; const l = DB.listings.find(x => x.id === o.listing_id); if (l) l.status = 'sold'; const tg = (a.tags || []).filter(x => ['time', 'asdesc', 'pack'].includes(x));
    for (const x of tg) DB.praises.push({ to_user: o.seller, from_user: uid, tag: x, ref: o.id }); if (tg.length) ev(o.seller, 4, 'trade_review', '『' + o.book.title + '』 중고 거래 후기', uid, o.id); settle(o); return { error: null }; }
  if (fn === 'ai_status') return { data: true, error: null };
  if (fn === 'ai_correct_start'){ AI.started++; AI.polls = 0; return { data: 'started', error: null }; }
  if (fn === 'ai_correct_get'){ if (!AI.started) return { data: { status: 'none' }, error: null }; AI.polls++; if (AI.polls < 3) return { data: { status: 'pending' }, error: null };
    return { data: { status: 'done', draft: { notes: [{ quote: '엄청 엄청 놀랐던', kind: 'edit', comment: '같은 말을 반복하지 않으면 더 좋아요', suggestion: '정말 놀랐던' }, { quote: '공감이 무엇인지', kind: 'think', comment: '책 속 어느 장면에서 공감을 느꼈나요?', suggestion: '' }, { quote: '본문에 없는 말', kind: 'good', comment: 'x', suggestion: '' }, { quote: '윤재는 감정을 느끼지 못하는 소년이다', kind: 'good', comment: '첫 문장이 인물을 잘 보여줘요', suggestion: '' }], summary: '공감에 대해 진지하게 생각했어요.', grade: '잘했어요' } }, error: null }; }
  if (fn === 'create_group'){ const id = 'g' + seq++, code = 'KK-' + String(1000 + seq).slice(-4); DB.groups.push({ id, kind: a.p_kind, name: a.p_name, owner: uid, code, join_mode: a.p_join, book: a.p_book, created_at: new Date().toISOString() }); DB.group_members.push({ group_id: id, user_id: uid, role: 'teacher', joined_at: new Date().toISOString() }); return { data: id, error: null }; }
  if (fn === 'join_group'){ const g = DB.groups.find(x => a.p_id ? x.id === a.p_id : x.code === String(a.p_code).toUpperCase()); if (!g) return { data: null, error: { message: 'P0001: 초대 코드를 다시 확인해 주세요' } }; if (!DB.group_members.some(m => m.group_id === g.id && m.user_id === uid)) DB.group_members.push({ group_id: g.id, user_id: uid, role: 'member', joined_at: new Date().toISOString() }); return { data: g.id, error: null }; }
  if (fn === 'my_groups') return { data: DB.group_members.filter(m => m.user_id === uid).map(m => { const g = DB.groups.find(x => x.id === m.group_id); return { ...g, role: m.role, members: DB.group_members.filter(x => x.group_id === g.id).length, owner_nick: DB.profiles.find(p => p.id === g.owner)?.nick }; }), error: null };
  if (fn === 'seo_reviews') return { data: DB.reviews.filter(r => r.status === 'pub' && r.vis === 'all').map(r => ({ owner: r.user_id, id: r.id, nick: DB.profiles.find(p => p.id === r.user_id)?.nick, title: r.data.title, excerpt: String(r.data.body || '').slice(0, 300), chars: String(r.data.body || '').length, book: { ...(r.data.book || {}), isbn: r.data.isbn }, likes: 0, at: r.created_at })), error: null };
  if (fn === 'market_preview') return { data: DB.listings.filter(l => ['on', 'reserved'].includes(l.status)).map(l => ({ id: l.id, seller: l.seller, nick: DB.profiles.find(p => p.id === l.seller)?.nick, official: !!DB.profiles.find(p => p.id === l.seller)?.is_official, isbn: l.isbn, book: l.book, cond: l.cond, price: l.price, offer: l.offer, meet: l.meet, ship: l.ship, photos: l.photos || [], status: l.status, buyback: !!l.buyback, created_at: l.created_at })), error: null };
  if (fn === 'user_reviews'){
    const fr = id => DB.friendships.some(f => f.status === 'accepted' && ((f.requester === id && f.addressee === uid) || (f.addressee === id && f.requester === uid)));
    const rows = DB.reviews.filter(r => r.user_id === a.p_user && r.status === 'pub' && (r.user_id === uid || r.vis === 'all' || (r.vis === 'friends' && fr(r.user_id))));
    return { data: rows.map(r => ({ author: r.user_id, id: r.id, data: r.data, nick: DB.profiles.find(p => p.id === r.user_id)?.nick, likes: 0, comments: 0, liked: false, at: r.created_at })), error: null };
  }
  if (fn === 'review_feed'){
    const fr = id => DB.friendships.some(f => f.status === 'accepted' && ((f.requester === id && f.addressee === uid) || (f.addressee === id && f.requester === uid)));
    const rows = DB.reviews.filter(r => r.status === 'pub' && (a.p_kind === 'mine' ? r.user_id === uid : a.p_kind === 'friends' ? r.user_id !== uid && fr(r.user_id) : r.user_id !== uid && r.vis === 'all'));
    return { data: rows.map(r => ({ author: r.user_id, id: r.id, data: a.p_kind === 'mine' ? null : r.data, nick: DB.profiles.find(p => p.id === r.user_id)?.nick,
      likes: DB.review_likes.filter(l => l.author === r.user_id && l.review_id === r.id).length, comments: DB.review_comments.filter(c => c.author === r.user_id && c.review_id === r.id).length,
      liked: DB.review_likes.some(l => l.author === r.user_id && l.review_id === r.id && l.user_id === uid), at: r.created_at || new Date().toISOString() })), error: null };
  }
  if (fn === 'lookup_status') return { data: { nl: true, kakao: true, lib: false }, error: null };
  if (fn === 'book_info'){ const k = BOOKS[a.p_isbn]; return { data: k ? { kakao: k.kakao, nl: k.add ? { TITLE: k.kakao.title, EA_ADD_CODE: k.add } : null } : null, error: null }; }
  if (fn === 'request_guardian'){ const t = 'aaaaaaaa-bbbb-4ccc-8ddd-' + String(seq++).padStart(12, '0'); DB.guardian_consents = DB.guardian_consents.filter(g => g.user_id !== uid); DB.guardian_consents.push({ user_id: uid, token: t, guardian_name: a.p_name, guardian_contact: a.p_contact, status: 'pending', requested_at: new Date().toISOString() }); const p = DB.profiles.find(x => x.id === uid); if (p){ p.under14 = true; p.guardian_ok = false; } return { data: t, error: null }; }
  if (fn === 'start_order'){ const l = DB.listings.find(x => x.id === a.lid); if (!l || l.status !== 'on') return { error: { message: '이미 예약됨' } }; if (l.seller === uid) return { error: { message: '내 책' } };
    if (!DB.profiles.find(p => p.id === l.seller)?.is_official && !l.buyback) return { error: { message: '회원끼리의 안전결제는 아직 준비 중이에요. 구매 문의로 판매자와 이야기해 주세요' } };
    if (l.buyback && a.way !== 'ship') return { error: { message: '꽂다 매입 상품은 택배로만 받을 수 있어요' } };
    const o = { id: '7d3f0a52-1111-4222-8333-' + String(seq++).padStart(12, '0'), listing_id: l.id, buyer: uid, seller: l.seller, isbn: l.isbn, book: l.book, price: l.price, ship_fee: a.way === 'ship' ? 3500 : 0, way: a.way, address: a.addr, status: 'pending', created_at: new Date().toISOString(),
      buyback: !!l.buyback, payout: l.buyback ? l.payout : null, payout_status: l.buyback ? 'pending' : null, points_used: 0, buyback_method: l.buyback_method || 'points' };
    const total = o.price + o.ship_fee; o.points_used = Math.max(0, Math.min(a.p_points || 0, ptBal(uid), Math.floor(total * 0.5)));
    if (o.points_used) addPt(uid, -o.points_used, 'use', '『' + l.book.title + '』 결제에 사용', o.id);
    DB.orders.push(o); l.status = 'reserved'; return { data: { order_id: o.id, amount: total - o.points_used, points_used: o.points_used, order_name: l.book.title }, error: null }; }
  if (fn === 'confirm_payment'){ const o = DB.orders.find(x => x.id === a.p_order && x.buyer === uid); if (!o) return { error: { message: '주문을 찾을 수 없어요' } }; if (Number(a.p_amount) !== o.price + o.ship_fee - (o.points_used || 0)) return { error: { message: '결제 금액이 주문과 달라요' } };
    if (o.status === 'pending'){ o.status = 'paid'; o.pay_key = a.p_key; o.pay_method = '간편결제'; o.paid_at = new Date().toISOString(); o.receipt_url = 'https://example.test/receipt'; } return { data: { listing_id: o.listing_id, status: o.status }, error: null }; }
  if (fn === 'lend_offer'){ if (!DB.friendships.some(f => f.status === 'accepted' && ((f.requester === uid && f.addressee === a.p_borrower) || (f.addressee === uid && f.requester === a.p_borrower)))) return { error: { message: '친구에게만 빌려줄 수 있어요' } };
    if (DB.loans.some(l => l.lender === uid && l.isbn === a.p_isbn && ['active', 'offered'].includes(l.status))) return { error: { message: '이미 빌려주고 있거나 빌려주기로 한 책이에요' } };
    const id = 'L' + seq++; DB.loans.push({ id, lender: uid, borrower: a.p_borrower, isbn: a.p_isbn, book: a.p_book, weeks: a.p_weeks, status: 'offered', created_at: new Date().toISOString() }); return { data: id, error: null }; }
  if (fn === 'lend_answer'){ const l = DB.loans.find(x => x.id === a.p_loan && x.borrower === uid && x.status === 'offered'); if (!l) return { error: { message: '받은 제안이 아니에요' } };
    if (a.p_ok){ l.status = 'active'; l.accepted_at = new Date().toISOString(); l.due = iso(new Date(Date.now() + l.weeks * 7 * 864e5)); } else l.status = 'declined'; return { data: l.status, error: null }; }
  if (fn === 'lend_withdraw'){ const l = DB.loans.find(x => x.id === a.p_loan && x.lender === uid && x.status === 'offered'); if (!l) return { error: { message: '보낸 제안이 아니에요' } }; l.status = 'canceled'; return { error: null }; }
  if (fn === 'abandon_order'){ const o = DB.orders.find(x => x.id === a.p_order && x.buyer === uid && x.status === 'pending'); if (o){ o.status = 'canceled'; refundPts(o); const l = DB.listings.find(x => x.id === o.listing_id); if (l) l.status = 'on'; } return { error: null }; }
  return { error: null };
}
  const rpcLog = [];
  const rpcLogged = (fn, a, uid) => { rpcLog.push({ fn, a, uid }); return rpc(fn, a, uid); };
  return { DB, AI, run, rpc: rpcLogged, rpcLog };
}

// 테스트에서 쓰는 책 정보 (카카오 검색 결과 + 국립중앙도서관 부가기호)
const BOOKS = {
  '9788936434120': { kakao: { title: '소년이 온다', authors: ['한강'], isbn: '8936434128 9788936434120', publisher: '창비', datetime: '2014-05-19T00:00:00.000+09:00', thumbnail: '', price: 15000, contents: '광주' }, add: '03810' },
  '9788937460449': { kakao: { title: '데미안', authors: ['헤르만 헤세'], isbn: '8937460440 9788937460449', publisher: '민음사', datetime: '2000-12-20T00:00:00.000+09:00', thumbnail: 'img/logo-140.png', price: 8000, contents: '' }, add: '03850' },
  '9788934972464': { kakao: { title: '사피엔스', authors: ['유발 하라리'], isbn: '8934972467 9788934972464', publisher: '김영사', datetime: '2015-11-23T00:00:00.000+09:00', thumbnail: '', price: 22000, contents: '' }, add: '03900' },
  '9791190090018': { kakao: { title: '아몬드', authors: ['손원평'], isbn: '1190090019 9791190090018', publisher: '다즐링', datetime: '2017-03-31T00:00:00.000+09:00', thumbnail: '', price: 12000, contents: '' }, add: '03810' }
};

// 브라우저 안에서 실행: window.supabase.createClient를 가짜로 바꿔요. 실제 처리는 __q / __rpc(노드 쪽)가 해요.
const MOCK = () => {
  window.__GM_INTRO_MS = 600;   // 게임 시작 카운트다운(실제 4초)을 테스트에서는 짧게
  const uid = () => JSON.parse(localStorage.getItem('__sess') || 'null')?.user?.id;
  function q(table){ const spec = { table, filters: [], op: 'select' };
    const exec = () => window.__q(spec, uid());
    const o = { select(c, opt){ if (spec.op === 'select'){ spec.cols = c; if (opt?.head) spec.count = true; } return o; }, eq(k, v){ spec.filters.push({ t: 'eq', k, v }); return o; }, gte(k, v){ spec.filters.push({ t: 'gte', k, v }); return o; }, neq(k, v){ spec.filters.push({ t: 'neq', k, v }); return o; },
      in(k, v){ spec.filters.push({ t: 'in', k, v }); return o; }, or(v){ spec.filters.push({ t: 'or', v }); return o; }, ilike(k, v){ spec.filters.push({ t: 'ilike', k, v }); return o; },
      order(k, opt){ spec.order = { k, asc: opt?.ascending !== false }; return o; }, limit(n){ spec.limit = n; return o; },
      insert(rows){ spec.op = 'insert'; spec.rows = Array.isArray(rows) ? rows : [rows]; return o; }, upsert(rows){ spec.op = 'upsert'; spec.rows = Array.isArray(rows) ? rows : [rows]; return o; },
      update(p){ spec.op = 'update'; spec.patch = p; return o; }, delete(){ spec.op = 'delete'; return o; },
      single(){ return exec().then(r => ({ data: (r.data || [])[0] || null, error: r.error })); }, maybeSingle(){ return exec().then(r => ({ data: (r.data || [])[0] || null, error: r.error })); }, then(a, b){ return exec().then(a, b); } };
    return o; }
  let cb;
  window.supabase = { createClient: () => ({
    auth: { onAuthStateChange(f){ cb = f; setTimeout(() => f('INITIAL_SESSION', JSON.parse(localStorage.getItem('__sess') || 'null')), 10); },
      async signInWithPassword({ email }){ const id = 'u-' + email.split('@')[0]; const sess = { user: { id, email, app_metadata: { provider: 'email' }, user_metadata: {} } }; localStorage.setItem('__sess', JSON.stringify(sess)); cb('SIGNED_IN', sess); return { data: { session: sess }, error: null }; },
      async signOut(){ localStorage.removeItem('__sess'); cb('SIGNED_OUT', null); return {}; } },
    from: q,
    rpc: (fn, args) => { const p = window.__rpc(fn, args || {}, uid()); return { then: (a, b) => p.then(a, b) }; },   // 진짜 supabase-js처럼 .then만 있어요 (.catch를 바로 쓰면 오류)
    storage: { from: () => ({ upload: async (path) => { (window.__ups ||= []).push(path); localStorage.setItem('__ups', JSON.stringify(window.__ups)); return { error: null }; }, remove: async () => ({}) }) } }) };
};

module.exports = { createMock, MOCK, BOOKS };
