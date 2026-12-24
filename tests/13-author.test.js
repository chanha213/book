// 작가 프로필(작가 이름 누르기) · 작가 본인 확인 · 작가의 글
'use strict';
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, text } = require('./harness');

let H; before(async () => { H = await setup(); }); after(() => H.close());
const doc = (isbn, title, authors, y) => ({ isbn, title, authors, translators: [], publisher: '창비', datetime: y + '-03-01T00:00:00', contents: '소개', thumbnail: '', price: 12000, url: '' });
const BOOKS = [doc('9788936434120', '소년이 온다', ['한강'], 2014), doc('9788936434595', '채식주의자(개정판)', ['한강'], 2022), doc('9788936433598', '채식주의자', ['한강'], 2007), doc('9788937460449', '한강의 다리들', ['김다리'], 2020)];
const LIB = [{ isbn: '9788936434120', title: '소년이 온다', authors: ['한강'], publisher: '창비', date: '2014-05-19', status: 'done', progress: 100, own: true, addedAt: 1 }];
const wiki = (page, full, title = '한강 (작가)') => page.route(/ko\.wikipedia\.org/, r => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
  body: JSON.stringify({ query: { pages: [/pageids=/.test(r.request().url()) ? { pageid: 1, extract: full } : { pageid: 1, title, extract: '한강은 대한민국의 소설가이다. 광주에서 태어났다.', fullurl: 'https://ko.wikipedia.org/wiki/x', pageprops: { wikibase_item: 'Q77' } }] } }) }));
const ent = id => ({ rank: 'normal', mainsnak: { datavalue: { value: { id } } } }), str = v => ({ rank: 'normal', mainsnak: { datavalue: { value: v } } });
const LABEL = { Q1: '소설가', Q2: '광주광역시', Q3: '연세대학교', Q4: '노벨 문학상' };
const wikidata = page => page.route(/www\.wikidata\.org/, r => { const u = r.request().url();
  const claims = { P569: [{ rank: 'normal', mainsnak: { datavalue: { value: { time: '+1970-11-27T00:00:00Z', precision: 11 } } } }], P19: [ent('Q2')], P106: [ent('Q1')], P69: [ent('Q3')], P856: [str('javascript:alert(1)')], P2003: [str('writer.han')],
    P166: [{ ...ent('Q4'), qualifiers: { P585: [{ datavalue: { value: { time: '+2024-10-10T00:00:00Z' } } }] } }, ent('Q9')] };
  r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ entities: /props=claims/.test(u) ? { Q77: { claims } } : Object.fromEntries(Object.entries(LABEL).map(([k, v]) => [k, { labels: { ko: { value: v } } }])) }) }); });
const open = (E, o) => { E.DB.author_books = BOOKS; return E.open({ hash: '#library', local: { library: LIB }, ...o }); };
const card = async p => { await p.evaluate(() => { location.hash = 'library'; }); await p.locator('#books [data-isbn="9788936434120"]').first().click(); await p.waitForSelector('.qs-au [data-author]'); };
const shot = async (p, n) => { if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/${n}.png` }); };

describe('작가', () => {
  it('작가 이름을 누르면 소개와 쓴 책이 나오고, 온 길대로 돌아가요', async () => {
    const E = H.env(), p = await open(E, { user: 'u-me', nick: '책벌레' }); await wiki(p, '작품\n《소년이 온다》\n《채식주의자》'); await wikidata(p);
    await card(p); await shot(p, 'card'); await p.click('.sheet [data-qa="info"]'); await p.waitForTimeout(400); await shot(p, 'info');
    await p.click('#res [data-author]'); await p.waitForSelector('.au-info dl'); await shot(p, 'author');
    assert.match(await text(p, '.au-info dl'), /출생 1970\.11\.27\. 광주광역시.*학력 연세대학교.*수상 2024년 노벨 문학상 사이트 인스타그램$/, '한국어 이름이 없는 상과 이상한 주소는 빼요');
    assert.equal(await text(p, '.au-head p'), '소설가');
    assert.deepEqual(await p.locator('#auBody .bk .t').allInnerTexts(), ['채식주의자', '소년이 온다'], '여러 판은 한 권으로, 다른 저자의 책은 빼요');
    assert.match(await text(p, '.au-card'), /대한민국의 소설가.*위키백과/);
    await p.locator('#auBody .bk').first().click(); await p.waitForTimeout(400);
    assert.match(await text(p, '#res h1'), /채식주의자/);
    await p.click('#backBtn'); await p.waitForTimeout(400); assert.equal(await p.evaluate(() => location.hash), '#author');
    await p.click('#auBack'); await p.waitForTimeout(400); assert.match(await text(p, '#res h1'), /소년이 온다/, '처음 보던 책으로 돌아가요');
    await p.click('#backBtn'); await p.waitForTimeout(400); assert.equal(await p.evaluate(() => location.hash), '#library');
    assert.deepEqual(E.errors, []);
  });
  it('동명이인이면 위키백과 소개를 보여 주지 않아요', async () => {
    const E = H.env(), p = await open(E, { user: 'u-me', nick: '책벌레' }); await wiki(p, '서울을 흐르는 강이다.', '한강');
    await card(p); await p.click('.qs-au [data-author]'); await p.waitForSelector('#auBody .bk'); await p.waitForTimeout(500);
    assert.equal(await p.locator('.au-intro, .au-info dl').count(), 0); assert.equal(await p.locator('[data-auinfo]').count(), 0, '일반 회원은 작가 정보를 못 고쳐요'); assert.equal(await p.locator('#auBody .bk').count(), 2);
    assert.deepEqual(E.errors, []);
  });
  it('안내 문서뿐인 이름은 책 제목으로 찾고, 동명이인의 책은 따로 모아요', async () => {
    const E = H.env(), p = await open(E, { user: 'u-me', nick: '책벌레' }); E.DB.author_books = [...BOOKS, doc('9791100000007', '한강 라면 맛집', ['한강'], 2023)]; await wikidata(p);
    const pg = (pageid, title, o = {}) => ({ pageid, title, extract: title + '은 사람이다.', fullurl: 'https://ko.wikipedia.org/wiki/x', index: pageid, ...o });
    await p.route(/ko\.wikipedia\.org/, r => { const u = decodeURIComponent(r.request().url());
      const pages = /pageids=1/.test(u) ? [{ pageid: 1, extract: '《소년이 온다》\n《채식주의자》' }] : /pageids=/.test(u) ? [{ pageid: 2, extract: '축구 선수이다.' }]
        : /generator=search/.test(u) ? (/"소년이 온다"/.test(u) ? [pg(3, '설경구'), pg(2, '한강 (축구 선수)'), pg(1, '한강 (문인)')] : []) : [pg(9, '한강', { pageprops: { disambiguation: '' } })];
      r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ query: { pages } }) }); });
    await card(p); await p.click('.qs-au [data-author]'); await p.waitForSelector('.au-intro'); await shot(p, 'same');
    assert.match(await text(p, '.au-intro'), /한강 \(문인\)/); assert.equal(await p.locator('.au-h').count(), 2);
    assert.deepEqual(await p.locator('#auBody .lib-grid').last().locator('.t').allInnerTexts(), ['한강 라면 맛집']);
    assert.doesNotMatch(await text(p, '.au-card'), /다른 작가일 수/); assert.deepEqual(E.errors, []);
  });
  it('보고 온 책이 문서에 없으면 다른 작가일 수 있다고 알려요', async () => {
    const E = H.env(), L = [{ ...LIB[0], title: '한강 라면 맛집' }]; const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#library', local: { library: L } }); E.DB.author_books = BOOKS.slice(1).concat(doc('9788936434137', '소년이 온다', ['한강'], 2014));
    await wiki(p, '《소년이 온다》\n《채식주의자》'); await wikidata(p); await card(p); await p.click('.qs-au [data-author]'); await p.waitForSelector('.au-info dl');
    assert.match(await text(p, '.au-card'), /『한강 라면 맛집』을 쓴 분과 이름이 같은 다른 작가일 수 있어요/); assert.deepEqual(E.errors, []);
  });
  it('작가 신청 → 운영자 승인 → 글쓰기 → 독자의 좋아요 · 답글 · 신고', async () => {
    const E = H.env(), go = async p => { await card(p); await p.click('.qs-au [data-author]'); };
    const w = await open(E, { user: 'u-han', nick: '작가님' });
    await go(w); await w.click('[data-auclaim]'); assert.equal(await w.locator('#auForm').count(), 0, '승인 전에는 글을 쓸 수 없어요');
    await shot(w, 'apply'); await w.fill('#auApply textarea', '출판사 편집부로 확인해 주세요'); await w.click('#auApply .sbtn:not(.ghostb)');
    await w.waitForFunction(() => /기다리고/.test(document.querySelector('#auBody').innerText));

    E.DB.profiles.push({ id: 'u-op', nick: '운영', is_official: true, friend_code: 'BOOK-1' });
    const o = await E.open({ user: 'u-op', nick: '운영', hash: '#my' }); o.on('dialog', d => d.accept());
    await o.evaluate(() => { location.hash = 'creatoradmin'; }); await o.click('#auAdmin [data-aud="1"]'); await o.waitForFunction(() => /확인됨/.test(document.querySelector('#auAdmin').innerText));

    await w.reload(); await w.waitForTimeout(1200); await go(w); await w.waitForSelector('#auForm');
    await w.fill('#auText', '안녕하세요 <b>한강</b>이에요'); await w.click('#auForm .sbtn'); await w.waitForSelector('.au-post'); await shot(w, 'write');
    assert.equal(await w.locator('.au-post .au-tx > p').innerText(), '안녕하세요 <b>한강</b>이에요', '태그는 글자 그대로 보여요');

    await w.click('[data-auinfo]'); await w.fill('#auInfo [name="job"]', '소설가'); await w.fill('#auInfo [name="birth"]', '1970.11.27. 광주'); await w.fill('#auInfo [name="debut"]', '1994년 소설 『붉은 닻』'); await w.fill('#auInfo [name="insta"]', 'https://www.instagram.com/x'); await shot(w, 'edit');
    await w.click('#auInfo .sbtn:not(.ghostb)'); await w.waitForSelector('.au-info dl'); await shot(w, 'mine');
    assert.match(await text(w, '.au-card'), /출생 1970.*데뷔 1994년.*인스타그램.*직접 관리하는/);

    const r = await open(E, { user: 'u-r', nick: '독자' }); r.on('dialog', d => d.dismiss());
    await r.evaluate(() => { location.hash = 'reviews'; }); await r.click('[data-rt="author"]'); await r.waitForSelector('#rvFeed .au-post');
    await r.click('[data-aulike]'); await r.click('[data-aurep]'); await r.fill('[data-aurf] input', '잘 읽었어요'); await r.click('[data-aurf] button'); await r.waitForSelector('.au-reps .au-post'); await shot(r, 'feed');
    assert.equal(E.DB.author_posts[0].by.length, 1); assert.equal(E.DB.author_posts[1].body, '잘 읽었어요');
    assert.equal(await r.locator('.au-post [data-audel]').count(), 1, '내 답글만 지울 수 있어요');
    assert.deepEqual(await r.$$eval('#rvFeed button', els => els.filter(e => e.getBoundingClientRect().height < 47.5).map(e => e.textContent)), [], '버튼은 48px 이상');
    await r.locator('[data-aumod]').first().click(); await r.click('[data-mod="report"]'); await r.click('[data-why="spam"]'); await r.waitForTimeout(300);
    assert.equal(E.DB.reports[0].kind, 'author');
    assert.deepEqual(E.errors, []);
  });
  it('손님도 작가의 글을 읽고, 좋아요를 누르면 로그인을 안내해요', async () => {
    const E = H.env(); E.DB.authors = [{ user_id: 'u-han', name: '한강', status: 'ok' }]; E.DB.author_posts = [{ id: 'a1', user_id: 'u-han', parent: null, body: '새 책 소식', at: new Date().toISOString(), by: [] }];
    const p = await E.open({ browse: true, hash: '#reviews' }); await p.click('[data-rt="author"]'); await p.waitForSelector('.au-post'); await p.click('[data-aulike]');
    await p.waitForSelector('#alGo'); assert.deepEqual(E.errors, []);
  });
});
