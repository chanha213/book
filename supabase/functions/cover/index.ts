// 책 표지 중계: 독서 결산 카드(캔버스)에 표지를 그리려면 CORS 허용 헤더가 필요해요.
// 로그인한 사용자만(verify_jwt) · 허용된 서점/도서관 이미지 주소만 · 이미지 파일만 · 3MB 이하만 중계해요.
// 2026-12-11 Supabase 연동으로 배포함 (함수 이름: cover)
const ALLOW = [/(^|\.)kakaocdn\.net$/, /(^|\.)daumcdn\.net$/, /(^|\.)nl\.go\.kr$/, /(^|\.)openlibrary\.org$/, /(^|\.)archive\.org$/,
  /(^|\.)googleusercontent\.com$/, /^books\.google\.com$/, /(^|\.)pstatic\.net$/, /(^|\.)aladin\.co\.kr$/, /(^|\.)yes24\.com$/,
  /(^|\.)kyobobook\.co\.kr$/, /(^|\.)data4library\.kr$/];
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type', 'Access-Control-Allow-Methods': 'GET, OPTIONS' };
const okHost = (u: URL) => (u.protocol === 'https:' || u.protocol === 'http:') && ALLOW.some(r => r.test(u.hostname));
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  let t: URL;
  try { t = new URL(new URL(req.url).searchParams.get('u') || ''); } catch { return new Response('bad url', { status: 400, headers: cors }); }
  if (!okHost(t)) return new Response('host not allowed', { status: 403, headers: cors });
  let r: Response;
  try { r = await fetch(t, { redirect: 'follow', headers: { 'User-Agent': 'kkotda-cover/1.0' }, signal: AbortSignal.timeout(8000) }); }
  catch { return new Response('fetch failed', { status: 502, headers: cors }); }
  const ct = r.headers.get('content-type') || '';
  if (!r.ok || !ct.startsWith('image/') || !okHost(new URL(r.url))) return new Response('not an allowed image', { status: 502, headers: cors });
  const buf = await r.arrayBuffer();
  if (buf.byteLength > 3_000_000) return new Response('too big', { status: 413, headers: cors });
  return new Response(buf, { headers: { ...cors, 'Content-Type': ct, 'Cache-Control': 'public, max-age=86400' } });
});
