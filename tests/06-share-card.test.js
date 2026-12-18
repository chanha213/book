// 독서 카드: 이번 달 / 올해 결산 카드를 그리고, 옵션을 바꾸면 다시 그려요 (바깥 표지·폰트를 못 받아도 멈추지 않아야 해요)
'use strict';
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup } = require('./harness');

let H; before(async () => { H = await setup(); }); after(async () => { await H.close(); });
const now = new Date();
const LIB = Array.from({ length: 12 }, (_, i) => ({ isbn: '97900000000' + String(i).padStart(2, '0'), title: '테스트 책 ' + (i + 1), authors: ['작가' + i], status: 'done', pages: 200 + i * 10, own: true, addedAt: 1,
  genre: i % 2 ? '한국문학' : '인문', doneAt: (i < 5 ? new Date(now.getFullYear(), now.getMonth(), 1 + i) : new Date(now.getFullYear(), i % Math.max(1, now.getMonth()), 10)).getTime() }));

async function card(p){
  await p.waitForSelector('.wrap-prev img', { timeout: 30000 });
  await p.waitForFunction(() => { const i = document.querySelector('.wrap-prev img'); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 30000 });
  return p.evaluate(() => { const i = document.querySelector('.wrap-prev img'); return { w: i.naturalWidth, h: i.naturalHeight, src: i.src.slice(0, 30) }; });
}

describe('독서 카드', () => {
  it('결산 카드와 이번 달 카드를 9:16으로 그려요', async () => {
    const E = H.env();
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#home', local: { library: LIB } });
    assert.ok(await p.locator('#wrapBan').isVisible(), '결산 배너가 안 보여요');
    await p.click('#wrapBan');
    const a = await card(p);
    assert.equal(a.w * 16, a.h * 9, '카드 비율이 9:16이 아니에요: ' + a.w + 'x' + a.h);
    await p.click('[data-sd=day]'); await p.waitForTimeout(300); const b = await card(p);
    await p.click('[data-sk=month]'); await p.waitForTimeout(300); const c = await card(p);
    assert.equal(c.w * 16, c.h * 9);
    assert.deepEqual(E.errors, []);
  });

  it('인스타 스토리용: 링크 스티커 안내가 있고, 내 친구 코드가 든 꽂다 링크를 복사해요', async () => {
    const E = H.env();
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#home', local: { library: LIB } });
    await p.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: E.base });
    await p.click('#wrapBan'); await card(p);
    assert.match((await p.locator('.ig-tip').innerText()).replace(/\s+/g, ' '), /스티커 → 링크 → 붙여넣기/);
    assert.match(await p.locator('.ig-tip').innerText(), /초대 링크.*\n?.*300P/s);
    assert.equal(await p.locator('.acts #wrapCopy').innerText(), '링크 복사');
    await p.click('#wrapCopy'); await p.waitForTimeout(300);
    const u = await p.evaluate(() => navigator.clipboard.readText());
    const url = new URL(u), hp = new URLSearchParams(url.hash.slice(2));   // 초대 정보는 '#~' 뒤에 (인스타 미리보기 카드가 늘 뜨게)
    assert.equal(url.search, '', '공유 링크 주소(? 뒤)에 초대 정보가 있으면 미리보기 카드가 안 뜰 수 있어요');
    assert.ok(url.hash.startsWith('#~'));
    assert.equal(hp.get('add'), E.DB.profiles.find(x => x.id === 'u-me').friend_code);
    assert.equal(hp.get('utm_source'), 'instagram');
    assert.deepEqual(E.errors, []);
  });

  it('초대 링크로 들어와 가입하면 초대를 등록하고, 책을 3권 꽂으면 초대한 사람이 300P를 받아요', async () => {
    const E = H.env();
    E.DB.profiles.push({ id: 'u-host', nick: '도윤', friend_code: 'BOOK-424242' });
    const p = await E.open({ user: 'u-new', nick: '새친구', hash: '#home', query: '?add=BOOK-424242', wait: 2500, local: { library: LIB.slice(0, 3) } });
    const call = E.rpcLog.find(r => r.fn === 'claim_invite');
    assert.ok(call, 'claim_invite를 부르지 않았어요'); assert.equal(call.a.p_code, 'BOOK-424242'); assert.equal(call.uid, 'u-new');
    assert.equal(E.DB.points.filter(x => x.user_id === 'u-host' && x.kind === 'invite').reduce((a, x) => a + x.delta, 0), 300);
    assert.deepEqual(E.errors, []);
  });

  it('결산 카드 아래 숫자를 3개까지 고르고, 예전에 읽은 책은 읽은 때를 정리해 숫자에서 빼요', async () => {
    const E = H.env();
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#home', local: { library: LIB } });
    await p.click('#wrapBan'); await card(p);
    assert.equal(await p.locator('#shStats [data-sx]').count(), 7);
    assert.equal(await p.locator('#shStats [aria-pressed=true]').count(), 3);
    await p.click('[data-sx=avg]'); await p.waitForTimeout(200);
    assert.equal(await p.locator('#shStats [aria-pressed=true]').count(), 3, '4개째가 들어갔어요');
    await p.click('[data-sx=best]'); await p.waitForTimeout(200); await p.click('[data-sx=avg]'); await card(p);
    assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.cardStats)), ['fav', 'one', 'avg']);
    // 이번 달 5권 → 정리 안내
    assert.equal(await p.locator('#wrapFix').count(), 1);
    await p.click('#wrapFix'); await p.waitForSelector('#dfSave');
    assert.equal(await p.locator('[data-df]').count(), 5);
    await p.click('#dfAllOld'); await p.click('#dfSave'); await p.waitForTimeout(600);
    const lib = await p.evaluate(() => JSON.parse(localStorage.library));
    assert.equal(lib.filter(b => b.doneOld).length, 5);
    await card(p);
    assert.equal(await p.locator('#wrapFix').count(), 0, '정리했는데 안내가 남아 있어요');
    assert.deepEqual(E.errors, []);
  });

  it('올해의 한 권을 직접 고르면 기억하고, 카드 칸에 꼭 들어가요', async () => {
    const E = H.env();
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#home', local: { library: LIB, cardStats: ['best', 'fav', 'avg'] } });
    await p.click('#wrapBan'); await card(p);
    assert.match(await p.locator('#shFav').innerText(), /자동으로 골라요/);
    await p.click('#shFav'); await p.waitForSelector('[data-fav]');
    await p.click(`[data-fav="${LIB[2].isbn}"]`); await card(p);
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.cardFav)[new Date().getFullYear()]), LIB[2].isbn);
    assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.cardStats)), ['best', 'fav', 'one']);
    assert.match(await p.locator('#shFav').innerText(), /테스트 책 3/);
    assert.deepEqual(E.errors, []);
  });

  it('[핵심] 비밀 토큰이 든 초대 링크로 들어오면 요청 없이 바로 친구가 되고, 독서 카드 링크에도 토큰이 들어가요', async () => {
    const E = H.env();
    E.DB.profiles.push({ id: 'u-host', nick: '도윤', friend_code: 'BOOK-424242' });
    E.DB.tokens = { 'u-host': 'aaaaaaaa-bbbb-4ccc-8ddd-000000000777' };
    const p = await E.open({ user: 'u-new', nick: '새친구', hash: '#~add=BOOK-424242&t=aaaaaaaa-bbbb-4ccc-8ddd-000000000777&utm_source=instagram', wait: 2500 });   // 새 공유 링크 모양 (예전 ?add= 링크도 아래에서 확인)
    const f = E.DB.friendships.find(x => x.requester === 'u-host' && x.addressee === 'u-new');
    assert.equal(f?.status, 'accepted', '바로 친구가 되지 않았어요');
    assert.equal(await p.evaluate(() => location.hash), '#friends');
    const qs = await p.evaluate(() => location.search);
    assert.ok(!qs.includes('t=aaaa') && !qs.includes('add='), '주소창에 초대 토큰이 남아 있어요');
    // 틀린 토큰이면 친구 요청 창으로
    const E2 = H.env();
    E2.DB.profiles.push({ id: 'u-host', nick: '도윤', friend_code: 'BOOK-424242' });
    E2.DB.tokens = { 'u-host': 'aaaaaaaa-bbbb-4ccc-8ddd-000000000777' };
    const q = await E2.open({ user: 'u-new', nick: '새친구', hash: '#home', query: '?add=BOOK-424242&t=aaaaaaaa-bbbb-4ccc-8ddd-000000000000', wait: 2500 });
    assert.equal(E2.DB.friendships.filter(x => x.status === 'accepted').length, 0);
    assert.equal(await q.locator('#caReq').count(), 1, '친구 요청 창이 안 떴어요');
    // 내 독서 카드 링크에 토큰
    const r = await E2.open({ user: 'u-me', nick: '책벌레', hash: '#home', local: { library: LIB } });
    await r.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: E2.base });
    await r.click('#wrapBan'); await card(r); await r.click('#wrapCopy'); await r.waitForTimeout(300);
    const u = new URL(await r.evaluate(() => navigator.clipboard.readText()));
    assert.match(new URLSearchParams(u.hash.slice(2)).get('t') || '', /^[0-9a-f-]{36}$/);
    assert.deepEqual(E.errors, []);
  });
  it('독후감 같이 쓰기 초대: 링크를 열면 처음 온 사람도 바로 독후감 쓰기 화면, 초대(친구 추가)는 기억해 둬요', async () => {
    const E = H.env();
    const p = await E.open({ hash: '#~add=BOOK-424242&t=aaaaaaaa-bbbb-4ccc-8ddd-000000000777&go=rwrite', wait: 1500 });
    assert.equal(await p.evaluate(() => location.hash), '#rwrite', '독후감 쓰기 화면으로 가지 않았어요');
    assert.equal((await p.evaluate(() => JSON.parse(localStorage.pendingAdd || 'null')))?.code, 'BOOK-424242', '초대를 기억하지 않았어요');
    assert.equal(await p.evaluate(() => location.search), '', '주소창에 초대 정보가 남아 있어요');
    const q = await E.open({ user: 'u-me', nick: '책벌레', hash: '#friends', wait: 2000 });
    await q.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin: E.base });
    await q.evaluate(() => { delete navigator.share; });
    await q.click('#inviteWrite'); await q.waitForTimeout(800);
    const u = new URL(await q.evaluate(() => navigator.clipboard.readText()));
    assert.equal(new URLSearchParams(u.hash.slice(2)).get('go'), 'rwrite');
    await q.evaluate(() => { location.hash = 'reviews'; }); await q.waitForTimeout(500);
    await q.evaluate(() => navigator.clipboard.writeText('')); await q.click('#rvInvite'); await q.waitForTimeout(800);
    assert.equal(new URLSearchParams(new URL(await q.evaluate(() => navigator.clipboard.readText())).hash.slice(2)).get('go'), 'rwrite', '독후감 화면의 초대 버튼이 독후감 쓰기 링크를 만들지 않았어요');
    assert.deepEqual(E.errors, []);
  });
  it('[핵심] 서재에 책이 없어도 독후감을 써요: 책은 검색해서 고르고, 서재에는 꽂지 않아요', async () => {
    const E = H.env();
    const p = await E.open({ hash: '#~go=rwrite', wait: 1500 });
    assert.equal(await p.evaluate(() => location.hash), '#rwrite');
    await p.click('#rwBook'); await p.waitForSelector('#rpkQ');
    await p.fill('#rpkQ', '9788934972464'); await p.click('#rpkForm .sbtn'); await p.waitForSelector('#rpkList [data-pick^="f"]', { timeout: 8000 });
    await p.click('#rpkList [data-pick^="f"]'); await p.waitForTimeout(300);
    assert.doesNotMatch(await p.locator('#rwBook').innerText(), /책을 골라 주세요/, '고른 책이 안 들어갔어요');
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.library || '[]').length), 0, '독후감 책을 고르는데 서재에 꽂았어요');
    assert.deepEqual(E.errors, []);
  });
});
