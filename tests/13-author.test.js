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
    assert.match(await text(p, '.au-info dl'), /출생 1970\.11\.27\. 광주광역시.*학력 연세대학교 사이트 인스타그램$/, '이상한 주소는 빼요');
    assert.deepEqual(await p.locator('.au-aw li').allInnerTexts(), ['2024\n노벨 문학상'], '수상은 연도별 한 줄씩, 한국어 이름이 없는 상은 빼요');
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
  it('이름이 같은 다른 작가의 책은 따로 나누고, 저자 칸의 「지은이: … ;옮긴이: …」는 이름만 남겨요', async () => {
    const E = H.env(), LIB2 = [{ ...LIB[0], authors: ['지은이: 한강 ;옮긴이: 이진경'] }];
    E.DB.author_books = BOOKS; const p = await E.open({ hash: '#library', local: { library: LIB2 }, user: 'u-me', nick: '책벌레' });
    let asked = '';
    await p.route(/functions\/v1\/author/, r => { asked = r.request().url(); r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ data: null, others: [{ label: '연구원 · 1973년생', titles: ['채식주의자'] }] }) }); });
    await card(p); assert.deepEqual(await p.locator('.qs-au [data-author]').allInnerTexts(), ['한강\n›']);
    await p.click('.qs-au [data-author]'); await p.waitForSelector('.au-olab');
    assert.match(decodeURIComponent(asked), /seen=소년이 온다/, '누른 책을 기준으로 같은 사람을 찾아요');
    assert.deepEqual(await p.locator('#auBody .bk[data-aub] .t').allInnerTexts(), ['소년이 온다']);
    assert.equal(await text(p, '.au-olab'), '한강 · 연구원 · 1973년생');
    await p.locator('[data-auob]').first().click(); await p.waitForTimeout(400); assert.match(await text(p, '#res h1'), /채식주의자/);
    assert.deepEqual(E.errors, []);
  });
  it('이 작가의 책인지 확인되지 않은 같은 이름의 책은 따로 보여 줘요', async () => {
    const E = H.env(); E.DB.author_books = BOOKS; const p = await E.open({ hash: '#library', local: { library: LIB }, user: 'u-me', nick: '책벌레' });
    await p.route(/functions\/v1\/author/, r => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ data: null, others: [{ label: '확인 안 됨', titles: ['채식주의자'] }] }) }));
    await card(p); await p.click('.qs-au [data-author]'); await p.waitForSelector('.au-oh');
    assert.deepEqual(await p.locator('#auBody .bk[data-aub] .t').allInnerTexts(), ['소년이 온다']);
    assert.match(await text(p, '#auBody'), /같은 이름으로 나온 책 이 작가가 쓴 책인지 확인되지 않았어요/);
    assert.doesNotMatch(await text(p, '#auBody'), /이름이 같은 다른 작가/);
    assert.deepEqual(E.errors, []);
  });
  it('위키에 없는 작가는 AI 웹 검색 결과를 출처와 함께 보여 줘요', async () => {
    const E = H.env(); E.DB.author_books = BOOKS; const p = await E.open({ hash: '#library', local: { library: LIB }, user: 'u-me', nick: '책벌레' });
    await p.route(/functions\/v1\/author/, r => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({ data: { bio: '웹에서 찾은 소개이다.', info: { job: '시인', award: '2025년 어떤 상' }, src: 'web', sources: ['https://example.com/a', 'javascript:alert(1)', 'https://example.com/b'] }, others: [] }) }));
    await card(p); await p.click('.qs-au [data-author]'); await p.waitForSelector('.au-aw');
    assert.match(await text(p, '.au-card'), /웹에서 찾은 소개이다.*AI\(Claude\)가 웹 검색으로 찾아 정리했어요.*출처 1 2/);
    assert.deepEqual(await p.$$eval('.au-card .rec-by a', a => a.map(x => x.getAttribute('href'))), ['https://example.com/a', 'https://example.com/b'], '이상한 주소는 빼요');
    assert.deepEqual(E.errors, []);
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
    const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEElEQVR4nGM40OAARwzEcQB4UhgBHsQGwAAAAABJRU5ErkJggg==', 'base64');
    await w.route(/storage\/v1\/object\/public\/photos\//, r => r.fulfill({ contentType: 'image/png', body: PNG }));
    await w.setInputFiles('#auPhFile', { name: 'a.png', mimeType: 'image/png', buffer: PNG }); await w.waitForSelector('.au-phv img');
    await w.click('#auInfo .sbtn:not(.ghostb)'); await w.waitForSelector('.au-info dl'); await shot(w, 'mine');
    assert.match(await text(w, '.au-card'), /출생 1970.*데뷔 1994년.*인스타그램.*직접 관리하는/);
    const ph = E.DB.author_infos['한강'].info.photo; assert.match(ph, /^u-han\/au\/[0-9a-z]+\.jpg$/, '사진은 내 폴더에 올려요');
    assert.match(await w.locator('.au-card .au-pic img').getAttribute('src'), new RegExp(ph.replace(/[.]/g, '\\.') + '$'), '올린 사진이 작가 화면에 나와요');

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
