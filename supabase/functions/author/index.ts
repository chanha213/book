// 작가 소개: 위키백과(소개 · 사진) + 위키데이터(출생 · 학력 · 수상 · 사이트)를 서버에서 찾아 public.author_wiki에 저장해요.
// 폰에서 위키백과를 직접 부르면 요청 제한에 걸리거나 느려서, 작가마다 한 번만 서버가 찾아 둬요 (있으면 30일, 없으면 7일).
// 동명이인을 피하려고, 글 안에 이 작가의 책 제목(titles)이 나오는 문서만 써요. 위키백과 글은 CC BY-SA 4.0이라 출처를 앱이 표시해요.
// GET ?name=한강&titles=소년이 온다|채식주의자
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type', 'Access-Control-Allow-Methods': 'GET, OPTIONS' };
const json = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' } });
const UA = { 'User-Agent': 'kkotda/1.0 (https://kkotda.cloud; book app author pages)', 'Api-User-Agent': 'kkotda/1.0 (https://kkotda.cloud)' };
const get = (u: string) => fetch(u, { headers: UA, signal: AbortSignal.timeout(10000) }).then(r => r.ok ? r.json() : Promise.reject(new Error('http ' + r.status)));
const key = (s: string) => String(s || '').replace(/\s/g, '').toLowerCase();

// 두세 글자 제목(『흰』 『모순』)은 따옴표 안이나 줄 맨 앞에 있을 때만 믿어요
function mention(text: string, t: string){
  const n = (s: string) => s.replace(/[^0-9a-z가-힣]/gi, '').toLowerCase(), k = n(t); if (!k) return false;
  if (k.length >= 4) return n(text).includes(k);
  const e = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[《『〈「<"“‘'])[\\s*·-]*${e}\\s*([》』〉」>"”’'(,:–-]|$)`, 'm').test(text);
}

async function wikiInfo(id: string){
  const api = (q: string) => get('https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&' + q);
  const c = (await api('props=claims&ids=' + encodeURIComponent(id))).entities?.[id]?.claims || {};
  const all = (p: string) => { const l = (c[p] || []).filter((x: any) => x.rank !== 'deprecated' && x.mainsnak?.datavalue), top = l.filter((x: any) => x.rank === 'preferred'); return top.length ? top : l; };
  const val = (x: any) => x.mainsnak.datavalue.value, year = (x: any) => +(x.qualifiers?.P585?.[0]?.datavalue?.value?.time || '').slice(1, 5) || 0;
  const date = (p: string) => { const v = all(p)[0] && val(all(p)[0]), m = v?.time?.match(/^\+(\d{4})-(\d\d)-(\d\d)/); return !m || v.precision < 9 ? '' : v.precision >= 11 ? `${m[1]}.${m[2]}.${m[3]}.` : `${m[1]}년`; };
  const award = all('P166').sort((a: any, b: any) => year(b) - year(a)).slice(0, 4);
  const ent: Record<string, any[]> = { job: all('P106').slice(0, 3), born: all('P19').slice(0, 1), org: all('P463').slice(0, 3), edu: all('P69').slice(0, 3), award };
  const ids = [...new Set(Object.values(ent).flat().map((x: any) => val(x).id).filter(Boolean))];
  const L = ids.length ? (await api('props=labels&languages=ko&ids=' + ids.join('|'))).entities || {} : {};
  const ko = (x: any) => L[val(x).id]?.labels?.ko?.value || '';   // 한국어 이름이 없는 항목은 빼요
  const list = (k: string) => ent[k].map(ko).filter(Boolean).join(', ');
  const one = (p: string, re: RegExp) => all(p).map(val).find((v: any) => typeof v === 'string' && re.test(v)) || '';
  const ig = one('P2003', /^[\w.]+$/), yt = one('P2397', /^[\w-]+$/), tt = one('P7085', /^[\w.]+$/);
  const o = { job: list('job'), birth: [date('P569'), list('born')].filter(Boolean).join(' '), dead: date('P570'), org: list('org'), edu: list('edu'),
    award: award.map((x: any) => ko(x) && `${year(x) ? year(x) + '년 ' : ''}${ko(x)}`).filter(Boolean).join(', '),
    site: one('P856', /^https?:\/\//), insta: ig && 'https://www.instagram.com/' + ig, youtube: yt && 'https://www.youtube.com/channel/' + yt, tiktok: tt && 'https://www.tiktok.com/@' + tt };
  return Object.values(o).some(Boolean) ? o : null;
}

async function wikiAuthor(name: string, titles: string[]){
  const api = (q: string) => get('https://ko.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&' + q);
  const cand = [`${name} (작가)`, `${name} (소설가)`, `${name} (시인)`, `${name} (저술가)`, name].join('|');
  // 이름 그대로인 문서가 없을 수 있어요(표기가 다른 외국 작가 등): 위키백과 검색 결과 앞쪽 3개도 후보로
  const found = await api('list=search&srlimit=3&srnamespace=0&srsearch=' + encodeURIComponent(`${name} ${titles.slice(0, 2).join(' ')}`)).then((r: any) => (r.query?.search || []).map((x: any) => x.title), () => []);
  const j = await api('redirects=1&prop=extracts|pageimages|pageprops|info&exintro=1&explaintext=1&exlimit=max&piprop=thumbnail&pithumbsize=240&inprop=url&ppprop=disambiguation|wikibase_item&titles=' + encodeURIComponent([cand, ...found].join('|')));
  const pages = (j.query?.pages || []).filter((p: any) => !p.missing && p.extract && !(p.pageprops && 'disambiguation' in p.pageprops))
    .sort((a: any, b: any) => Number(/\)$/.test(b.title)) - Number(/\)$/.test(a.title)));
  for (const p of pages){
    const full = (await api('prop=extracts&explaintext=1&pageids=' + p.pageid)).query?.pages?.[0]?.extract || '';
    if (!titles.some(t => mention(full, t))) continue;   // 이 작가의 책이 글에 나와야 같은 사람이에요
    return pack(p);
  }
  // 책 제목이 글에 없을 때(번역서 제목만 다른 외국 작가 등): 이름 그대로인 문서(또는 「이름 (작가)」)이고, 첫 줄이 글 쓰는 사람이라고 하면 같은 사람으로 봐요
  const WRITER = /(작가|소설가|시인|저술가|저자|작사가|만화가|칼럼니스트|마케터|기업가|교수|언론인|번역가|수필가|평론가|철학자|역사가|학자|강연자)/;
  for (const p of pages){
    if (!(p.title === name || /\((작가|소설가|시인|저술가)\)$/.test(p.title))) continue;
    if (!WRITER.test(String(p.extract).slice(0, 200))) continue;
    return pack(p);
  }
  // 한국어 위키백과 글이 없는 작가(외국 작가 · 새로 나온 작가): 위키데이터에서 한국어 이름이 정확히 같고, 설명이 글 쓰는 사람인 항목
  const wd = await get('https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&language=ko&uselang=ko&type=item&limit=5&search=' + encodeURIComponent(name)).catch(() => null);
  for (const e of wd?.search || []){
    if (key(e.label || '') !== key(name) && !(e.aliases || []).some((x: string) => key(x) === key(name))) continue;
    if (!WRITER.test(String(e.description || '')) && !/(writer|author|novelist|poet|essayist|marketer|journalist)/i.test(String(e.description || ''))) continue;
    const info = await wikiInfo(e.id).catch(() => null); if (!info) continue;
    return { bio: '', img: '', url: 'https://www.wikidata.org/wiki/' + e.id, info, src: 'wikidata' };
  }
  return null;
}
async function pack(p: any){
  let bio = ''; for (const s of p.extract.replace(/\s+/g, ' ').match(/.+?(?:다\.|$)\s*/g) || []){ if (bio && (bio + s).length > 220) break; bio += s; }
  return { bio: bio.trim(), img: p.thumbnail?.source || '', url: p.fullurl || '', info: p.pageprops?.wikibase_item ? await wikiInfo(p.pageprops.wikibase_item).catch(() => null) : null };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  const q = new URL(req.url).searchParams;
  const name = String(q.get('name') || '').trim().slice(0, 40), titles = String(q.get('titles') || '').split('|').map(s => s.trim()).filter(Boolean).slice(0, 40);
  if (!name || !titles.length) return json({ error: 'name · titles' }, 400);
  const k = key(name);
  const { data: hit } = await db.from('author_wiki').select('data,checked_at').eq('key', k).maybeSingle();
  if (hit && Date.now() - Date.parse(hit.checked_at) < (hit.data ? 30 : 7) * 864e5 && q.get('fresh') !== '1') return json({ data: hit.data, cached: true });
  let data = null;
  try { data = await wikiAuthor(name, titles); }
  catch (e) { return json({ data: hit?.data ?? null, error: String((e as Error).message || e) }, 200); }   // 위키백과가 잠깐 안 되면 저장하지 않고 다음에 다시
  await db.from('author_wiki').upsert({ key: k, name, data, checked_at: new Date().toISOString() });
  return json({ data, cached: false });
});
