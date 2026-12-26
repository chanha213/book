// 작가 소개: 위키백과(소개 · 사진) + 위키데이터(출생 · 학력 · 수상 · 사이트)를 서버에서 찾아 public.author_wiki에 저장해요.
// 폰에서 위키백과를 직접 부르면 요청 제한에 걸리거나 느려서, 작가마다 한 번만 서버가 찾아 둬요 (있으면 30일, 없으면 7일).
// 동명이인을 피하려고, 글 안에 이 작가의 책 제목(titles)이 나오는 문서만 써요. 위키백과 글은 CC BY-SA 4.0이라 출처를 앱이 표시해요.
// GET ?name=한강&titles=소년이 온다|채식주의자
import { createClient } from 'npm:@supabase/supabase-js@2';
import Anthropic from 'npm:@anthropic-ai/sdk';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type', 'Access-Control-Allow-Methods': 'GET, OPTIONS' };
// 폰이 답을 따로 저장해 두지 않게 해요 (소개는 서버의 author_wiki에 저장돼 있어서 빨라요). 예전처럼 1시간 저장하면 「정보 없음」이 채운 뒤에도 남았어요
const json = (d: unknown, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' } });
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

// 사람 문서인지(위키데이터 P31 = 사람). 「소크라테스의 변론」 「국가」처럼 책 문서를 작가로 잡지 않게
async function human(p: any){
  const id = p.pageprops?.wikibase_item; if (!id) return true;
  const c = await get('https://www.wikidata.org/w/api.php?action=wbgetclaims&format=json&property=P31&entity=' + id).catch(() => null);
  const l = c?.claims?.P31; if (!l) return true;
  return l.some((x: any) => x.mainsnak?.datavalue?.value?.id === 'Q5');
}
async function wikiAuthor(name: string, titles: string[], loose = true){
  const api = (q: string) => get('https://ko.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&' + q);
  const cand = [`${name} (작가)`, `${name} (소설가)`, `${name} (시인)`, `${name} (저술가)`, name].join('|');
  // 이름 그대로인 문서가 없을 수 있어요(표기가 다른 외국 작가 등): 위키백과 검색 결과 앞쪽 3개도 후보로
  const found = await api('list=search&srlimit=3&srnamespace=0&srsearch=' + encodeURIComponent(`${name} ${titles.slice(0, 2).join(' ')}`)).then((r: any) => (r.query?.search || []).map((x: any) => x.title).filter((t: string) => key(t).includes(key(name))), () => []);   // 제목에 이름이 들어간 문서만 (「소크라테스의 변명」이 나오는 플라톤 문서를 소크라테스로 잡지 않게)
  const j = await api('redirects=1&prop=extracts|pageimages|pageprops|info&exintro=1&explaintext=1&exlimit=max&piprop=thumbnail&pithumbsize=240&inprop=url&ppprop=disambiguation|wikibase_item&titles=' + encodeURIComponent([cand, ...found].join('|')));
  const pages = (j.query?.pages || []).filter((p: any) => !p.missing && p.extract && !(p.pageprops && 'disambiguation' in p.pageprops))
    .sort((a: any, b: any) => Number(/\)$/.test(b.title)) - Number(/\)$/.test(a.title)));
  for (const p of pages){
    const full = (await api('prop=extracts&explaintext=1&pageids=' + p.pageid)).query?.pages?.[0]?.extract || '';
    const mine = titles.filter(t => mention(full, t));
    if (!mine.length) continue;   // 이 작가의 책이 글에 나와야 같은 사람이에요
    if (!(await human(p))) continue;
    return { ...(await pack(p)), mine };   // 글에 나온 책 = 이 사람의 책으로 확인된 책
  }
  // 책 제목이 글에 없을 때(번역서 제목만 다른 외국 작가 등): 이름 그대로인 문서(또는 「이름 (작가)」)이고, 첫 줄이 글 쓰는 사람이라고 하면 같은 사람으로 봐요
  if (!loose) return null;   // 이름이 같은 사람이 여럿이면 책 제목으로 확인된 문서만 써요
  const WRITER = /(작가|소설가|시인|저술가|저자|작사가|만화가|칼럼니스트|마케터|기업가|교수|언론인|번역가|수필가|평론가|철학자|역사가|학자|강연자)/;
  for (const p of pages){
    if (!(p.title === name || /\((작가|소설가|시인|저술가)\)$/.test(p.title))) continue;
    if (!WRITER.test(String(p.extract).slice(0, 200)) || !(await human(p))) continue;
    return pack(p);
  }
  // 한국어 위키백과에 없는 외국 작가: 영어 위키백과에서 찾아 소개를 한국어로 옮겨 저장해요
  const en = await enAuthor(name, titles).catch(() => null); if (en) return en;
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
// ---------- 영어 위키백과 + 번역 (Claude) ----------
// 1) 한국어 이름 · 번역서 제목 → 원래 이름 · 원서 제목  2) 영어 문서가 그 사람인지 확인(사람 · 원서 제목이 글에 나오거나 첫 줄이 글 쓰는 사람)  3) 소개 첫머리를 한국어로
let ai: Anthropic | null = null;
async function claude(system: string, user: string, max = 600){
  if (!ai){ const { data: k } = await db.rpc('anthropic_key'); if (!k) throw new Error('no ai key'); ai = new Anthropic({ apiKey: k }); }
  const r = await ai.messages.create({ model: 'claude-sonnet-5-6', max_tokens: max, system, messages: [{ role: 'user', content: user }] });
  return r.content.map((b: any) => b.type === 'text' ? b.text : '').join('').trim();
}
const jsonOf = (t: string) => { try { return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); } catch { return null; } };
async function enAuthor(name: string, titles: string[]){
  const who = jsonOf(await claude('You identify authors of books published in Korean translation. Answer only with JSON: {"name": "<original name in Latin script as used on English Wikipedia, or empty if unsure>", "titles": ["<original-language titles of the listed books you are confident about>"]}. If the author is Korean (originally writes in Korean), return an empty name. Never guess.',
    `Author as written in Korean: ${name}\nKorean titles of their books: ${titles.slice(0, 12).join(' / ')}`, 300));
  const en = String(who?.name || '').trim(); if (!en || /[가-힣]/.test(en)) return null;
  const orig: string[] = (Array.isArray(who?.titles) ? who.titles : []).map(String).filter((t: string) => t.length >= 3).slice(0, 12);
  const api = (q: string) => get('https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&' + q);
  const j = await api('redirects=1&prop=extracts|pageimages|pageprops|info&exintro=1&explaintext=1&piprop=thumbnail&pithumbsize=240&inprop=url&ppprop=disambiguation|wikibase_item&titles=' + encodeURIComponent([en, `${en} (author)`, `${en} (writer)`].join('|')));
  const pages = (j.query?.pages || []).filter((p: any) => !p.missing && p.extract && !(p.pageprops && 'disambiguation' in p.pageprops));
  const WRITER_EN = /\b(author|writer|novelist|poet|essayist|philosopher|journalist|playwright|historian|scientist|entrepreneur|marketer|economist|psychologist|illustrator|columnist|scholar|professor|speaker|biographer|theologian)\b/i;
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  for (const p of pages){
    if (!(await human(p))) continue;
    const full = orig.length ? (await api('prop=extracts&explaintext=1&pageids=' + p.pageid)).query?.pages?.[0]?.extract || '' : '';
    const hit = orig.some(t => norm(t).length >= 4 && norm(full).includes(norm(t)));
    if (!hit && !WRITER_EN.test(String(p.extract).slice(0, 300))) continue;
    const intro = String(p.extract).replace(/\s+/g, ' ').split(/(?<=\.)\s+/).slice(0, 4).join(' ').slice(0, 900);
    const bio = (await claude('Translate this English Wikipedia introduction about an author into natural Korean (해라체 encyclopedic style like Korean Wikipedia, e.g. "~이다."). Write person and book names the way Korean publishers do, using the given Korean name. Keep it to 2–3 sentences, under 220 Korean characters. Output only the translation.',
      `Korean name: ${name}\nKorean book titles: ${titles.slice(0, 8).join(' / ')}\n\n${intro}`, 500)).replace(/\s+/g, ' ').trim();
    if (!bio) continue;
    return { bio, img: p.thumbnail?.source || '', url: p.fullurl || '', info: p.pageprops?.wikibase_item ? await wikiInfo(p.pageprops.wikibase_item).catch(() => null) : null, src: 'enwiki', en: p.title };
  }
  return null;
}
// ---------- Claude 웹 검색 ----------
// 위키백과 · 국중도에서 소개를 못 찾은 작가: Claude가 「이름 + 책 제목」으로 웹(출판사 · 인터뷰 · 기사 · 작가 SNS)을 찾아 사실만 새 문장으로 정리해요.
// 나무위키는 글이 비영리 라이선스(CC BY-NC-SA)라 검색에서 빼요. 남의 글을 옮기지 않고, 출처 두 곳 이상에서 맞는 사실만, 출처 주소를 같이 저장해요.
async function webAuthor(name: string, titles: string[], known: any){
  if (!ai){ const { data: k } = await db.rpc('anthropic_key'); if (!k) return null; ai = new Anthropic({ apiKey: k }); }
  const sys = `너는 한국 독서 앱의 작가 소개를 정리해. 웹 검색으로 이 작가(아래 책을 쓴 바로 그 사람)에 대한 사실을 찾아.
- 이름이 같은 다른 사람과 섞지 마. 아래 책 제목 중 하나 이상과 함께 언급된 자료만 믿어.
- 두 곳 이상에서 확인되거나, 출판사 · 작가 본인 계정 · 언론 기사처럼 믿을 만한 곳의 사실만 적어. 모르면 빈칸으로 둬. 지어내지 마.
- 문장을 베끼지 말고 새로 써. 소개(bio)는 백과사전처럼 「~이다.」체로 2~3문장, 200자 안.
- 미성년자일 수 있으니 학교 이름 · 사는 곳 같은 사생활은 작가가 스스로 공개한 것만, 집 주소 · 연락처는 절대 적지 마.
마지막에 JSON 하나만 출력해:
{"found": true|false, "bio": "", "job": "", "birth": "", "field": "", "edu": "", "debut": "", "award": "연도 상 이름, 연도 상 이름", "act": "", "site": "https://…", "blog": "https://…", "insta": "https://…", "youtube": "https://…", "sources": ["확인에 쓴 페이지 주소"], "mine": ["아래 책 중 이 사람이 쓴 것으로 확인된 제목"], "notmine": ["아래 책 중 이름만 같은 다른 사람이 쓴 것으로 확인된 제목"]}
mine · notmine에는 아래 「이 작가의 책」 목록의 제목을 그대로 적어. 확실하지 않은 책은 어느 쪽에도 넣지 마.`;
  const usr = `작가: ${name}\n이 작가의 책: ${titles.slice(0, 12).join(' / ')}${known ? `\n이미 아는 정보: ${JSON.stringify(known).slice(0, 600)}` : ''}`;
  const messages: any[] = [{ role: 'user', content: usr }];
  const tools: any[] = [{ type: 'web_search_20260318', name: 'web_search', max_uses: 5, blocked_domains: ['namu.wiki'] }];
  let r: any, container: string | undefined, seenUrls = new Set<string>();
  for (let i = 0; i < 4; i++){
    r = await ai.messages.create({ model: 'claude-sonnet-5-6', max_tokens: 4000, system: sys, tools, messages, ...(container ? { container } : {}) } as any);
    if (r.container?.id) container = r.container.id;
    for (const b of r.content || []) if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) for (const x of b.content) if (x?.url) seenUrls.add(x.url);
    if (r.stop_reason !== 'pause_turn') break;
    messages.push({ role: 'assistant', content: r.content });   // 검색이 길어져 멈추면 그대로 이어 가요
  }
  if (r?.stop_reason === 'pause_turn') return null;
  const text = (r?.content || []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('');
  const j = jsonOf(text); if (!j?.found) return null;
  const sources = (Array.isArray(j.sources) ? j.sources : []).map(String).filter((u: string) => /^https:\/\//.test(u) && !/namu\.wiki/.test(u) && (seenUrls.has(u) || [...seenUrls].some(v => v.split('#')[0] === u.split('#')[0]))).slice(0, 4);
  if (!sources.length) return null;   // 실제로 검색에서 본 페이지가 출처일 때만
  const t = (v: any, n = 200) => String(v || '').replace(/\s+/g, ' ').trim().slice(0, n);
  const url = (v: any) => /^https:\/\/[^\s"'<>]+$/.test(String(v || '')) ? String(v) : '';
  const info: any = { job: t(j.job), birth: t(j.birth), field: t(j.field), edu: t(j.edu), debut: t(j.debut), award: t(j.award, 300), act: t(j.act), site: url(j.site), blog: url(j.blog), insta: url(j.insta), youtube: url(j.youtube) };
  const bio = t(j.bio, 260);
  if (!bio && !Object.values(info).some(Boolean)) return null;
  const pick = (l: any) => (Array.isArray(l) ? l : []).map(String).filter((x: string) => titles.includes(x));
  return { bio, info, sources, mine: pick(j.mine), notmine: pick(j.notmine) };
}
const filled = (o: any) => Object.fromEntries(Object.entries(o || {}).filter(([, v]) => v));
// 국립중앙도서관 저자 전거(LOD, 키 없이 공개 · CC0). 이름이 같은 사람마다 따로 기록돼 있고, 쓴 책이 이어져 있어서 동명이인을 나누는 데 써요
type Person = { id: string, job: string, birth: string, dead: string, field: string, site: string, works: string[], writer: boolean };
async function nlkPeople(name: string): Promise<Person[]>{
  const q = `PREFIX foaf: <http://xmlns.com/foaf/0.1/> PREFIX schema: <http://schema.org/> PREFIX nlon: <http://lod.nl.go.kr/ontology/> PREFIX dct: <http://purl.org/dc/terms/>
SELECT ?s ?p ?o WHERE { ?s foaf:name ${JSON.stringify(name)} . { ?s ?p ?o FILTER(?p IN (schema:jobTitle, nlon:birthYear, nlon:deathYear, nlon:fieldOfActivity, schema:url)) } UNION { ?s nlon:create ?w . ?w dct:title ?o . BIND(nlon:create AS ?p) } } LIMIT 1500`;
  const r = await fetch('https://lod.nl.go.kr/sparql?query=' + encodeURIComponent(q), { headers: { ...UA, Accept: 'application/sparql-results+json' }, signal: AbortSignal.timeout(12000) }).then(r => r.ok ? r.json() : null).catch(() => null);
  const by: Record<string, Record<string, string[]>> = {};
  for (const b of r?.results?.bindings || []){ const p = b.p.value.split(/[/#]/).pop(); ((by[b.s.value] ||= {})[p] ||= []).push(b.o.value); }
  const clean = (l: string[] = []) => [...new Set(l.map(x => x.replace(/\[.*?\]|\(.*?\)/g, '').trim()).filter(Boolean))].slice(0, 3).join(', ');
  return Object.entries(by).map(([id, v]) => { const url = (v.url || [])[0] || '', job = clean(v.jobTitle);
    return { id, job, birth: v.birthYear?.[0] ? v.birthYear[0] + '년' : '', dead: v.deathYear?.[0] ? v.deathYear[0] + '년' : '', field: clean(v.fieldOfActivity),
      site: url ? (/^https?:/.test(url) ? url : 'https://' + url) : '', works: [...new Set(v.create || [])], writer: /(작가|소설가|시인|수필가|동화|아동|극작가|저술가)/.test(job + clean(v.fieldOfActivity)) }; });
}
const tnorm = (x: string) => x.replace(/^\(.*?\)\s*/, '').replace(/[^0-9a-z가-힣]/gi, '').toLowerCase();
const sameT = (a: string, b: string) => { const x = tnorm(a), y = tnorm(b); return x.length >= 2 && y.length >= 2 && (x === y || (Math.min(x.length, y.length) >= 4 && (x.startsWith(y) || y.startsWith(x)))); };
const nlkInfo = (p: Person) => { const info = { job: p.job, birth: p.birth, dead: p.dead, field: p.field, site: p.site }; return Object.values(info).some(Boolean) ? { bio: '', img: '', url: p.id.replace('/resource/', '/page/'), info, src: 'nlk' } : null; };
const label = (p: Person) => [p.job.split(', ')[0], p.birth && p.birth.replace('년', '년생')].filter(Boolean).join(' · ') || '다른 작가';
async function pack(p: any){
  let bio = ''; for (const s of p.extract.replace(/\s+/g, ' ').match(/.+?(?:다\.|$)\s*/g) || []){ if (bio && (bio + s).length > 220) break; bio += s; }
  return { bio: bio.trim(), img: p.thumbnail?.source || '', url: p.fullurl || '', info: p.pageprops?.wikibase_item ? await wikiInfo(p.pageprops.wikibase_item).catch(() => null) : null };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  const q = new URL(req.url).searchParams, list = (k: string) => String(q.get(k) || '').split('|').map(s => s.trim()).filter(Boolean).slice(0, 40);
  const name = String(q.get('name') || '').trim().slice(0, 40), titles = list('titles'), seen = list('seen').slice(0, 10);
  if (!name || !titles.length) return json({ error: 'name · titles' }, 400);
  // 같은 이름이라도 어떤 책(seen: 누른 책 · 내 서재 책)에서 들어왔는지에 따라 다른 사람일 수 있어서 따로 저장해요
  const k = key(name) + (seen.length ? '|' + key(seen[0]) : '');
  const { data: hit } = await db.from('author_wiki').select('data,others,checked_at').eq('key', k).maybeSingle();
  const WEB_SINCE = Date.parse('2026-12-25T06:00:00Z');   // 웹 검색을 넣기 전에 소개 없이 저장된 건 한 번 더 찾아요
  if (hit && Date.now() - Date.parse(hit.checked_at) < (hit.data ? 30 : 7) * 864e5 && (hit.data?.bio || Date.parse(hit.checked_at) >= WEB_SINCE) && q.get('fresh') !== '1'){
    // 미리 채운 소개는 그때 알던 책으로만 나눠 둔 거라, 지금 화면의 책 중 이 사람 책으로 확인 안 된 건 「확인 안 됨」으로 (웹 검색으로 찾은 작가만: 위키백과 작가는 글에 안 나온 책도 많아서)
    let others = hit.others || []; const d = hit.data;
    if (d?.src === 'web' && d.mine?.length){
      const extra = titles.filter(t => !d.mine.includes(t) && !seen.includes(t) && !others.some((o: any) => o.titles.includes(t)));
      if (extra.length) others = [...others, { label: '확인 안 됨', titles: extra }];
    }
    return json({ data: d, others, cached: true });
  }
  // 「L.N. 톨스토이」 「J.K. 롤링」처럼 영문 머리글자가 붙은 이름은 한글 부분으로 찾아요 (위키백과 제목은 「레프 톨스토이」 · 「J. K. 롤링」)
  const ko = name.replace(/^([A-Za-z]\.\s*)+/, '').replace(/\s*\(.*?\)\s*/g, '').trim() || name;
  // 동명이인 나누기: 국중도에서 그 책을 쓴 사람(owner)을 찾아, 누른 책의 주인과 다른 사람의 책은 「이름이 같은 다른 작가」로
  const people = await nlkPeople(ko);
  const owner = (t: string) => people.find(p => p.works.some(w => sameT(w, t)));
  const me = seen.map(owner).find(Boolean);
  const writers = people.filter(p => p.writer);
  const other = (p?: Person) => !!p && p !== me && (me ? true : !p.writer);   // 누른 책의 주인을 모르면, 글 쓰는 사람이 아닌 기록(연구원 · 가수 등)만 떼어 내요
  const groups = new Map<Person, string[]>(); const main: string[] = [...seen];
  for (const t of titles){ const o = owner(t); if (other(o)) (groups.get(o!) || groups.set(o!, []).get(o!))!.push(t); else main.push(t); }
  const others = [...groups].map(([p, ts]) => ({ label: label(p), titles: ts }));
  let data = null;
  try {
    const loose = people.length <= 1 || (!!me && me.writer && writers.length === 1);
    data = await wikiAuthor(ko, [...new Set(main)], loose); if (!data && ko !== name) data = await wikiAuthor(name, [...new Set(main)], loose);
    if (!data){ const p = me || (people.length === 1 ? people[0] : writers.length === 1 && people.length <= 2 ? writers[0] : undefined); if (p) data = nlkInfo(p); }   // 누구인지 확실할 때만
    if (!data?.bio){   // 소개가 아직 없으면 Claude 웹 검색 (이미 찾은 정보가 먼저, 빈칸만 채워요)
      const web = await webAuthor(ko, [...new Set(main)], data?.info || null).catch(() => null);
      if (web) data = { ...(data || {}), bio: web.bio, img: data?.img || '', info: { ...web.info, ...filled(data?.info) }, src: 'web', from: data?.src || '', url: web.sources[0], sources: web.sources, mine: [...new Set([...(data?.mine || []), ...web.mine])], notmine: web.notmine };
    }
  } catch (e) { return json({ data: hit?.data ?? null, others, error: String((e as Error).message || e) }, 200); }   // 위키백과가 잠깐 안 되면 저장하지 않고 다음에 다시
  // 같은 사람의 다른 책에서 들어와도 바로 나오게, 그 사람 책 제목마다 같은 결과를 저장해요 (책 하나로 들어오면 key가 「이름|그 책」이라서)
  // 이 사람의 책으로 확인된 것(위키백과 글에 나온 책 · 국중도 · 웹 검색)만 저장해요. 이름만 같은 사람의 책으로 들어왔을 때 이 사람 소개가 나오지 않게
  const conf = new Set<string>([...(data?.mine || []), ...(me ? titles.filter(t => me.works.some(w => sameT(w, t))) : [])]);
  const not = (data?.notmine || []).filter((t: string) => !seen.includes(t) && !conf.has(t));
  if (not.length){ const g = others.find(o => o.label === '이름이 같은 다른 작가'); if (g) g.titles.push(...not); else others.push({ label: '이름이 같은 다른 작가', titles: not }); }
  // 이 사람의 책이 확인됐으면(위키백과 · 웹 검색), 확인되지 않은 같은 이름의 책은 「확인 안 됨」으로 따로 보여 줘요 (회계 · 부동산 책이 소설가의 쓴 책에 섞이지 않게)
  const unsure = conf.size ? [...new Set(titles)].filter(t => !conf.has(t) && !not.includes(t) && !seen.includes(t) && !others.some(o => o.titles.includes(t))) : [];
  if (unsure.length) others.push({ label: '확인 안 됨', titles: unsure });
  const at = new Date().toISOString(), keys = [...new Set([k, ...(data ? [...conf].filter(t => !not.includes(t)).map(t => key(name) + '|' + key(t)) : [])])].slice(0, 30);
  await db.from('author_wiki').upsert(keys.map(x => ({ key: x, name, data, others, checked_at: at })));
  return json({ data, others, cached: false });
});
