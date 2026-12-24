// 예스24 책등 · 뒷표지 찾기: ISBN → 예스24 상품 번호 → image.yes24.com/goods/{번호}/SIDE/XL · BACK/XL
// 결과는 public.book_art에 저장해서 같은 책은 한 번만 찾아요 (있으면 90일, 없으면 14일 뒤 다시 확인).
// 키는 Supabase Secrets의 YES24_API_KEY 또는 Vault의 yes24_api_key (코드 · 대화에 넣지 않아요). 한 번에 ISBN 20개까지.
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
let KEY = Deno.env.get('YES24_API_KEY') || '';   // Secrets에 없으면 Vault(yes24_api_key)에서 읽어요
async function getKey(){ if (!KEY){ const { data } = await db.rpc('yes24_key'); KEY = data || ''; } return KEY; }
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type', 'Access-Control-Allow-Methods': 'GET, OPTIONS' };
const json = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const IMG = 'https://image.yes24.com/goods/';

// JPEG 크기만 읽어요 (SOF 표지)
function jpegSize(b: Uint8Array): [number, number] | null {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < b.length){
    if (b[i] !== 0xff){ i++; continue; }
    const m = b[i + 1], len = (b[i + 2] << 8) | b[i + 3];
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [(b[i + 7] << 8) | b[i + 8], (b[i + 5] << 8) | b[i + 6]];
    i += 2 + len;
  }
  return null;
}
// "이미지 준비중" 안내 그림은 420×600이에요. 책등은 세로로 길쭉하고(가로/세로 0.35 미만), 뒷표지는 세로 1000px 이상이에요
async function realImg(url: string): Promise<[number, number] | null> {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'kkotda-spine/1.0' }, signal: AbortSignal.timeout(8000) });
    if (!r.ok || !(r.headers.get('content-type') || '').startsWith('image/')) return null;
    const b = new Uint8Array(await r.arrayBuffer()), sz = jpegSize(b);
    if (!sz || sz[1] < 700 || (sz[0] === 420 && sz[1] === 600)) return null;
    return sz;
  } catch { return null; }
}
const items = (d: any): any[] => d?.data?.items || d?.data?.list || d?.items || d?.data || [];
const isbnOf = (it: any) => String(it?.isbn13 || it?.isbn || it?.ISBN13 || '').replace(/\D/g, '');
const idOf = (it: any) => String(it?.itemId || it?.goodsNo || it?.goodsId || it?.itemNo || '');

async function lookup(isbn: string, debug = false){
  const r = await fetch(`https://apis.yes24.com/v1/goods/itemList?query=${isbn}`, { headers: { 'X-Api-Key': KEY }, signal: AbortSignal.timeout(8000) });
  const d = await r.json().catch(() => null);
  if (debug) return { status: r.status, top: d && Object.keys(d), first: items(d)[0] && Object.keys(items(d)[0]), n: items(d).length };
  if (!r.ok) throw new Error('yes24 ' + r.status);
  const it = items(d).find(x => isbnOf(x) === isbn);
  const id = it ? idOf(it) : '';
  if (!id) return { isbn, item_id: null, side_ar: null, has_back: false };
  let [side, back, front] = await Promise.all([realImg(`${IMG}${id}/SIDE/XL`), realImg(`${IMG}${id}/BACK/XL`), realImg(`${IMG}${id}/XL`)]);
  if (side && side[0] / side[1] > .35) side = null;
  let sid = id;
  if (!side && it.title){   // 이 판에 책등이 없으면: 같은 제목 · 같은 지은이의 다른 판에서 (최대 3개)
    const norm = (t: string) => String(t || '').replace(/\(.*?\)|\[.*?\]|\s|[:·,.\-]/g, '').toLowerCase();
    const au = String(it.author || '').split(/[,/ ]/)[0];
    try {
      const r2 = await fetch(`https://apis.yes24.com/v1/goods/itemList?query=${encodeURIComponent(String(it.title).split(/[(:]/)[0].trim())}`, { headers: { 'X-Api-Key': KEY }, signal: AbortSignal.timeout(8000) });
      const alt = items(await r2.json().catch(() => null)).filter(x => idOf(x) && idOf(x) !== id && norm(x.title).startsWith(norm(String(it.title).split(/[(:]/)[0])) && (!au || String(x.author || '').includes(au))).slice(0, 3);
      for (const x of alt){ const sd = await realImg(`${IMG}${idOf(x)}/SIDE/XL`); if (sd && sd[0] / sd[1] <= .35){ side = sd; sid = idOf(x); back = await realImg(`${IMG}${sid}/BACK/XL`); break; } }   // 뒷표지도 그 판으로
    } catch { /* 다른 판 찾기는 실패해도 괜찮아요 */ }
  }
  return { isbn, item_id: id, side_id: sid !== id ? sid : null, side_ar: side ? Math.round(side[0] / side[1] * 1000) / 1000 : null, has_back: !!back, front_ok: !!front };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (!(await getKey())) return json({ error: 'no key' }, 503);
  const q = new URL(req.url).searchParams;
  const list = [...new Set((q.get('isbn') || '').split(',').map(s => s.replace(/\D/g, '')).filter(s => /^97[89]\d{10}$/.test(s)))].slice(0, 20);
  if (!list.length) return json({ error: 'isbn' }, 400);
  if (q.get('debug') === '1') return json(await lookup(list[0], true));
  if (q.get('debug') === '2'){   // 상세 응답에 어떤 칸이 있는지만 (작가 정보가 있는지 확인용)
    const r = await fetch(`https://apis.yes24.com/v1/goods/itemDetail?searchType=ISBN13&query=${list[0]}&detail=Y`, { headers: { 'X-Api-Key': KEY }, signal: AbortSignal.timeout(8000) });
    const d = await r.json().catch(() => null), it = d?.data?.items?.[0] || d?.data?.item || d?.data || d;
    const peek = (o: any, depth = 0): any => o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).slice(0, 60).map(([k, v]) => [k, depth < 2 && v && typeof v === 'object' ? peek(v, depth + 1) : typeof v === 'string' ? v.slice(0, 160) : v])) : o;
    return json({ status: r.status, top: d && Object.keys(d), item: peek(it) });
  }
  const { data: have } = await db.from('book_art').select('*').in('isbn', list);
  const now = Date.now(), out: Record<string, unknown> = {}, todo: string[] = [];
  for (const isbn of list){
    const h = have?.find(x => x.isbn === isbn);
    const age = h ? now - Date.parse(h.checked_at) : Infinity;
    if (h && age < (h.item_id ? 90 : 14) * 864e5) out[isbn] = h; else todo.push(isbn);
  }
  const got = await Promise.all(todo.map(i => lookup(i).catch(() => null)));
  const rows = got.filter(Boolean).map(r => ({ ...(r as object), checked_at: new Date().toISOString() }));
  if (rows.length) await db.from('book_art').upsert(rows);
  for (const r of rows) out[(r as any).isbn] = r;
  return json(out, 200);
});
