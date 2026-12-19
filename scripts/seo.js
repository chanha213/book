// 검색(SEO · GEO)용 정적 페이지를 만들어요 — GitHub Actions가 매일 돌려요 (.github/workflows/seo.yml)
//   /r/{글}.html   독후감 한 편 (앞부분 300자 · 전문은 앱에서)
//   /b/{ISBN}.html 책 한 권의 독후감 모음
//   /reviews/      독후감 모음 첫 화면
//   sitemap.xml · llms.txt 도 새로 써요
// 사용: node scripts/seo.js   (SB_URL · SB_KEY 환경 변수가 없으면 공개 키를 써요)
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SITE = 'https://kkotda.raphaintelligence.com';
const SB_URL = process.env.SB_URL || 'https://kxvryczwhcyxbcxifhln.supabase.co';
const SB_KEY = process.env.SB_KEY || 'sb_publishable_-7WdffAiOTX44UWRw7QZ-Q_yJEwLCW9';   // 공개(anon) 키 — 앱에도 들어 있어요

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const day = t => String(t || '').slice(0, 10);
const kday = t => { const d = new Date(t); return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일`; };
const authors = b => (b.authors || []).filter(Boolean).join(', ');
const slug = r => `${String(r.id).replace(/[^A-Za-z0-9_-]/g, '')}-${String(r.owner).slice(0, 8)}`;
const json = o => JSON.stringify(o).replace(/</g, '\\u003c');

const CSS = `body{margin:0;background:#F3F6F9;color:#0E1621;font:16px/1.7 "Noto Sans KR",system-ui,-apple-system,sans-serif}
a{color:#2A56C6;text-decoration:none}a:hover{text-decoration:underline}
header{max-width:720px;margin:0 auto;padding:16px 20px;display:flex;align-items:center;gap:8px}header a.logo{display:flex;align-items:center;gap:8px;color:#0E1621;font-weight:800;font-size:18px}
header a.logo img{width:32px;height:32px;border-radius:8px}header nav{margin-left:auto;display:flex;gap:16px;font-size:14px;font-weight:700}
main{max-width:720px;margin:0 auto;padding:8px 20px 64px}
.crumb{font-size:13px;color:#556270;margin:0 0 8px}.crumb a{color:#556270}
h1{font-size:26px;line-height:1.35;margin:0 0 8px;letter-spacing:-.02em}h2{font-size:19px;margin:32px 0 8px}
.meta{font-size:14px;color:#556270;margin:0 0 16px}
.card{background:#fff;border:1px solid #DCE3EA;border-radius:16px;padding:20px 22px;margin:16px 0}
.ex{white-space:pre-wrap;color:#334155;margin:0;position:relative}.ex::after{content:"";display:block;height:48px;margin-top:-48px;background:linear-gradient(rgba(255,255,255,0),#fff);position:relative}
.cta{display:flex;align-items:center;justify-content:center;min-height:52px;border-radius:12px;background:#2A56C6;color:#fff!important;font-weight:700;margin-top:16px;text-decoration:none!important}
.book{display:flex;flex-direction:column;gap:2px}.book b{font-size:17px}.book small{color:#556270}
ul.list{list-style:none;padding:0;margin:0}ul.list li{padding:12px 0;border-top:1px solid #E6EBF1}ul.list li:first-child{border-top:0}
ul.list a b{display:block;color:#0E1621}ul.list small{color:#556270}
footer{max-width:720px;margin:0 auto;padding:24px 20px 48px;font-size:13px;color:#556270}footer a{color:#556270;margin-right:12px}
@media (prefers-color-scheme:dark){body{background:#0F1318;color:#E8EDF3}.card{background:#1A2029;border-color:#323C4B}.ex{color:#C5CEDA}.ex::after{background:linear-gradient(rgba(26,32,41,0),#1A2029)}
header a.logo,ul.list a b{color:#E8EDF3}.meta,.crumb,.crumb a,ul.list small,.book small,footer,footer a{color:#A3AEBB}ul.list li{border-color:#2A3240}a{color:#8FB0F5}.cta{background:#3E6AD8}}`;

function page({ title, desc, canon, body, ld, ogType = 'article' }){
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${canon}">
<meta name="robots" content="index,follow,max-snippet:-1">
<meta property="og:type" content="${ogType}"><meta property="og:site_name" content="꽂다"><meta property="og:locale" content="ko_KR">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${canon}">
<meta property="og:image" content="${SITE}/img/og.png"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/svg+xml" href="/img/icon.svg">
${(Array.isArray(ld) ? ld : [ld]).filter(Boolean).map(x => `<script type="application/ld+json">${json(x)}</script>`).join('\n')}
<style>${CSS}</style>
</head>
<body>
<header><a class="logo" href="/"><img src="/img/icon-192.png" alt="">꽂다</a><nav><a href="/reviews/">독후감 모음</a><a href="/about.html">꽂다 소개</a></nav></header>
<main>
${body}
</main>
<footer><a href="/">꽂다 시작하기</a><a href="/about.html">꽂다 소개</a><a href="/privacy.html">개인정보처리방침</a><a href="/terms.html">이용약관</a><br>독후감의 저작권은 글쓴이에게 있어요. 여기에는 앞부분만 보여요.</footer>
</body>
</html>
`;
}
const crumb = items => ({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: url })) });
const bookLd = b => ({ '@type': 'Book', name: b.title, ...(authors(b) ? { author: (b.authors || []).map(a => ({ '@type': 'Person', name: a })) } : {}), ...(b.isbn ? { isbn: b.isbn } : {}), ...(b.publisher ? { publisher: { '@type': 'Organization', name: b.publisher } } : {}), inLanguage: 'ko' });
const ORG = { '@type': 'Organization', name: '꽂다', url: SITE, logo: `${SITE}/img/icon-512.png` };
const rvItem = r => `<li><a href="/r/${slug(r)}.html"><b>『${esc(r.book.title)}』 독후감 · ${esc(r.title || '제목 없음')}</b></a><small>${esc(r.nick || '꽂다 회원')} · ${esc(kday(r.at))} · ${Number(r.chars || 0).toLocaleString('ko-KR')}자</small></li>`;

(async () => {
  const res = await fetch(`${SB_URL}/rest/v1/rpc/seo_reviews`, { method: 'POST', headers: { apikey: SB_KEY, 'Content-Type': 'application/json' }, body: '{}' });
  if (!res.ok) throw new Error('seo_reviews ' + res.status + ' ' + await res.text());
  const all = (await res.json()).filter(r => r.book?.title && (r.excerpt || '').length >= 40);
  for (const d of ['r', 'b', 'reviews']) fs.rmSync(path.join(ROOT, d), { recursive: true, force: true });
  fs.mkdirSync(path.join(ROOT, 'r')); fs.mkdirSync(path.join(ROOT, 'b')); fs.mkdirSync(path.join(ROOT, 'reviews'));
  const byBook = new Map();
  for (const r of all) if (r.book.isbn){ if (!byBook.has(r.book.isbn)) byBook.set(r.book.isbn, []); byBook.get(r.book.isbn).push(r); }
  const urls = [];

  // 독후감 한 편
  for (const r of all){
    const b = r.book, url = `${SITE}/r/${slug(r)}.html`, same = (byBook.get(b.isbn) || []).filter(x => x !== r), more = all.filter(x => x !== r && !same.includes(x)).slice(0, 6);
    const title = `『${b.title}』 독후감 – ${r.title || '독후감'} | 꽂다`;
    const desc = `${b.title}${authors(b) ? ` (${authors(b)})` : ''} 독후감. ${r.excerpt.slice(0, 110)}…`;
    const ld = [{ '@context': 'https://schema.org', '@type': 'Review', name: r.title || `${b.title} 독후감`, reviewBody: r.excerpt + '…', inLanguage: 'ko', url,
      author: { '@type': 'Person', name: r.nick || '꽂다 회원' }, datePublished: r.at, dateModified: r.up || r.at, itemReviewed: bookLd(b), publisher: ORG,
      ...(r.rating ? { reviewRating: { '@type': 'Rating', ratingValue: r.rating, bestRating: 5, worstRating: 1 } } : {}) },
      crumb([['꽂다', SITE + '/'], ['독후감 모음', SITE + '/reviews/'], ...(b.isbn ? [[b.title, `${SITE}/b/${b.isbn}.html`]] : []), [r.title || '독후감', url]])];
    const body = `<p class="crumb"><a href="/">꽂다</a> › <a href="/reviews/">독후감 모음</a>${b.isbn ? ` › <a href="/b/${b.isbn}.html">${esc(b.title)}</a>` : ''}</p>
<article>
<h1>『${esc(b.title)}』 독후감: ${esc(r.title || '')}</h1>
<p class="meta">${esc(r.nick || '꽂다 회원')} · ${esc(kday(r.at))} · ${Number(r.chars || 0).toLocaleString('ko-KR')}자${r.rating ? ` · 별점 ${'★'.repeat(Math.round(r.rating))}` : ''}${r.likes ? ` · 좋아요 ${r.likes}` : ''}</p>
<div class="card"><p class="ex">${esc(r.excerpt)}…</p>
<a class="cta" href="/?src=seo&amp;rv=${encodeURIComponent(r.owner + ':' + r.id)}#home">꽂다에서 전체 읽기 (${Number(r.chars || 0).toLocaleString('ko-KR')}자)</a></div>
</article>
<div class="card book"><small>이 독후감의 책</small><b>${b.isbn ? `<a href="/b/${b.isbn}.html">${esc(b.title)}</a>` : esc(b.title)}</b><small>${esc([authors(b), b.publisher].filter(Boolean).join(' · '))}${b.isbn ? ` · ISBN ${b.isbn}` : ''}</small></div>
${same.length ? `<h2>『${esc(b.title)}』의 다른 독후감</h2><ul class="list">${same.slice(0, 10).map(rvItem).join('')}</ul>` : ''}
<h2>다른 독후감</h2><ul class="list">${more.map(rvItem).join('')}</ul>
<p class="meta" style="margin-top:24px">꽂다는 책 바코드를 비추면 서재에 꽂히는 독서 기록 앱이에요. 읽은 책으로 독후감을 쓰고 친구와 나눠요. <a href="/about.html">더 알아보기</a></p>`;
    fs.writeFileSync(path.join(ROOT, 'r', slug(r) + '.html'), page({ title, desc, canon: url, body, ld }));
    urls.push([url, day(r.up || r.at), '0.6']);
  }

  // 책 한 권
  for (const [isbn, list] of byBook){
    const b = list[0].book, url = `${SITE}/b/${isbn}.html`, rated = list.filter(r => r.rating);
    const ld = [{ '@context': 'https://schema.org', ...bookLd(b), url,
      review: list.slice(0, 10).map(r => ({ '@type': 'Review', name: r.title, author: { '@type': 'Person', name: r.nick || '꽂다 회원' }, datePublished: r.at, reviewBody: r.excerpt.slice(0, 200) + '…', url: `${SITE}/r/${slug(r)}.html` })),
      ...(rated.length ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: +(rated.reduce((a, r) => a + +r.rating, 0) / rated.length).toFixed(1), ratingCount: rated.length, bestRating: 5, worstRating: 1 } } : {}) },
      crumb([['꽂다', SITE + '/'], ['독후감 모음', SITE + '/reviews/'], [b.title, url]])];
    const body = `<p class="crumb"><a href="/">꽂다</a> › <a href="/reviews/">독후감 모음</a> › ${esc(b.title)}</p>
<h1>『${esc(b.title)}』 독후감 ${list.length}편</h1>
<p class="meta">${esc([authors(b), b.publisher].filter(Boolean).join(' · '))} · ISBN ${isbn}</p>
<div class="card"><ul class="list">${list.map(rvItem).join('')}</ul></div>
<div class="card"><b>이 책, 집에 있나요?</b><p class="meta" style="margin:4px 0 0">꽂다에서 바코드를 비추면 서재에 꽂히고, 읽은 쪽과 독후감을 남길 수 있어요.</p><a class="cta" href="/?src=seo-book#home">꽂다에서 이 책 기록하기</a></div>`;
    fs.writeFileSync(path.join(ROOT, 'b', isbn + '.html'), page({ title: `『${b.title}』 독후감 · 서평 ${list.length}편 | 꽂다`, desc: `${b.title}${authors(b) ? ` (${authors(b)})` : ''}을(를) 읽은 사람들의 독후감 ${list.length}편. ${list[0].excerpt.slice(0, 80)}…`, canon: url, body, ld, ogType: 'book' }));
    urls.push([url, day(list[0].up || list[0].at), '0.7']);
  }

  // 독후감 모음 첫 화면
  const books = [...byBook].map(([isbn, l]) => [isbn, l[0].book, l.length]).sort((a, b) => b[2] - a[2] || String(a[1].title).localeCompare(String(b[1].title), 'ko'));
  fs.writeFileSync(path.join(ROOT, 'reviews', 'index.html'), page({
    title: '독후감 모음 – 책별 독후감 · 서평 | 꽂다', desc: `꽂다 회원들이 직접 쓴 독후감 ${all.length}편과 책 ${books.length}권. 책 제목으로 독후감과 서평을 찾아보세요.`, canon: `${SITE}/reviews/`, ogType: 'website',
    ld: [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: '꽂다 독후감 모음', url: `${SITE}/reviews/`, inLanguage: 'ko', publisher: ORG,
      mainEntity: { '@type': 'ItemList', numberOfItems: all.length, itemListElement: all.slice(0, 50).map((r, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/r/${slug(r)}.html`, name: `『${r.book.title}』 독후감` })) } },
      crumb([['꽂다', SITE + '/'], ['독후감 모음', SITE + '/reviews/']])],
    body: `<p class="crumb"><a href="/">꽂다</a> › 독후감 모음</p>
<h1>독후감 모음</h1>
<p class="meta">꽂다 회원들이 직접 쓴 독후감 ${all.length}편 · 책 ${books.length}권. 여기에는 앞부분만 보이고, 전체 글은 꽂다에서 읽을 수 있어요.</p>
<h2>최근 독후감</h2><div class="card"><ul class="list">${all.slice(0, 60).map(rvItem).join('')}</ul></div>
<h2>책별 독후감</h2><div class="card"><ul class="list">${books.map(([isbn, b, n]) => `<li><a href="/b/${isbn}.html"><b>${esc(b.title)}</b></a><small>${esc(authors(b))} · 독후감 ${n}편</small></li>`).join('')}</ul></div>`
  }));
  urls.unshift([`${SITE}/reviews/`, day(all[0]?.up || all[0]?.at || new Date().toISOString()), '0.8']);

  // sitemap.xml (고정 페이지 + 만든 페이지)
  const fixed = [[`${SITE}/`, '', '1.0'], [`${SITE}/about.html`, '', '0.8'], [`${SITE}/privacy.html`, '', '0.3'], [`${SITE}/terms.html`, '', '0.3'], [`${SITE}/refund.html`, '', '0.2'], [`${SITE}/delete-account.html`, '', '0.2']];
  fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...fixed, ...urls].map(([u, d, p]) => `  <url><loc>${u}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}<priority>${p}</priority></url>`).join('\n')}
</urlset>
`);

  // llms.txt (AI 검색 · 답변 엔진이 사이트를 이해하도록)
  fs.writeFileSync(path.join(ROOT, 'llms.txt'), `# 꽂다 (Kkotda)

> 꽂다는 책 바코드를 비추면 표지 · 지은이 · 쪽수가 채워져 내 서재에 꽂히는 한국어 독서 기록 웹앱이에요. 읽은 쪽 기록, 독후감, 친구와 책 빌려주기, 책등 사진으로 보는 책장, 모임 · 수업(선생님 첨삭, 학교 졸업 독서), 근처 도서관 찾기, 중고책 거래를 한곳에서 해요. 대안학교 학생이 만들고 있어요. 무료로 쓸 수 있어요.

## 핵심 페이지
- [꽂다 시작하기](${SITE}/): 웹앱 (안드로이드 · iOS 브라우저 · PC, 홈 화면에 설치 가능)
- [꽂다 소개 · 자주 묻는 질문](${SITE}/about.html)
- [독후감 모음](${SITE}/reviews/): 회원이 쓴 독후감의 앞부분과 책별 목록 (${all.length}편 · 책 ${books.length}권)
- [개인정보처리방침](${SITE}/privacy.html) · [이용약관](${SITE}/terms.html)

## 독후감 (최근)
${all.slice(0, 100).map(r => `- [『${r.book.title}』 독후감 – ${r.title || ''}](${SITE}/r/${slug(r)}.html): ${(r.excerpt || '').slice(0, 80).replace(/\s+/g, ' ')}…`).join('\n')}

## 인용 안내
독후감의 저작권은 각 글쓴이에게 있어요. 인용할 때는 글쓴이 닉네임과 페이지 주소를 함께 밝혀 주세요.
`);
  console.log(`독후감 ${all.length}편 · 책 ${books.length}권 · 주소 ${urls.length + fixed.length}개`);
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `urls=${[`${SITE}/reviews/`, ...urls.slice(1, 200).map(u => u[0])].join(' ')}\n`);
})().catch(e => { console.error(e); process.exit(1); });
