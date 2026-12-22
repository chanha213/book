// 이름 옆 배지: 운영자가 쓴 공개 독후감에 '꽂다 운영자', 작가 회원에게 '작가'가 보여요
'use strict';
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup } = require('./harness');

let H; before(async () => { H = await setup(); }); after(async () => { await H.close(); });

describe('배지', () => {
  it('독후감 목록과 글 화면에서 운영자 · 작가 배지가 보여요', async () => {
    const E = H.env();
    E.DB.profiles.push({ id: 'u-op', nick: '찬하', friend_code: 'BOOK-1', badge: 'staff', badge_note: '꽂다 운영자' }, { id: 'u-au', nick: '오작가', friend_code: 'BOOK-2', badge: 'author', badge_note: '『행동력 수업』 작가' }, { id: 'u-x', nick: '보통', friend_code: 'BOOK-3' });
    const rv = (uid, id, title) => ({ user_id: uid, id, status: 'pub', vis: 'all', created_at: new Date().toISOString(), data: { id, title, body: '본문입니다. 열 글자가 넘어요.', rating: 5, photos: [], vis: 'all', status: 'pub', at: Date.now(), book: { title: '평균의 종말', authors: ['토드 로즈'] }, isbn: '9788934972464' } });
    E.DB.reviews.push(rv('u-op', 'r1', '운영자 글'), rv('u-au', 'r2', '작가 글'), rv('u-x', 'r3', '보통 글'));
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#reviews', wait: 2500 });
    await p.waitForSelector('#rvFeed .nbadge', { timeout: 8000 });
    const items = await p.$$eval('#rvFeed .rv-item', a => a.map(x => [x.querySelector('h2').textContent, x.querySelector('.nbadge')?.textContent || '']));
    const by = Object.fromEntries(items);
    assert.equal(by['운영자 글'], '꽂다 운영자'); assert.equal(by['작가 글'], '작가'); assert.equal(by['보통 글'], '');
    await p.click('#rvFeed [data-open]'); await p.waitForTimeout(800);
    assert.ok(await p.locator('#rpArt .rp-who .nbadge').count() === 1, '글 화면에 배지가 없어요');
    assert.deepEqual(E.errors, []);
  });
  it('[핵심] 남의 독후감 · 댓글을 신고하고 글쓴이를 차단하면, 설정에서 차단을 풀 수 있어요', async () => {
    const E = H.env();
    E.DB.profiles.push({ id: 'u-x', nick: '보통', friend_code: 'BOOK-3' });
    E.DB.reviews.push({ user_id: 'u-x', id: 'r9', status: 'pub', vis: 'all', created_at: new Date().toISOString(), data: { id: 'r9', title: '신고할 글', body: '본문입니다. 열 글자가 넘어요.', photos: [], vis: 'all', status: 'pub', at: Date.now(), book: { title: '평균의 종말', authors: ['토드 로즈'] }, isbn: '9788934972464' } });
    E.DB.review_comments.push({ id: 77, author: 'u-x', review_id: 'r9', user_id: 'u-x', body: '광고 댓글', created_at: new Date().toISOString() });
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#reviews', wait: 2500 });
    p.on('dialog', d => d.accept());
    await p.click('#rvFeed [data-open]'); await p.waitForSelector('[data-rpmore]');
    await p.waitForSelector('[data-repc]', { timeout: 5000 });
    await p.click('[data-repc]'); await p.click('[data-mod=report]'); await p.click('[data-why=spam]'); await p.waitForTimeout(500);
    assert.equal(E.DB.reports?.[0]?.kind, 'comment', '댓글 신고가 안 됐어요');
    assert.equal(E.DB.blocks?.[0]?.blocked, 'u-x', '신고 뒤 차단이 안 됐어요');
    await p.evaluate(() => { location.hash = 'set'; }); await p.waitForSelector('#blkCard:not(.hide) [data-unblk]', { timeout: 5000 });
    await p.click('[data-unblk]'); await p.waitForTimeout(400);
    assert.equal((E.DB.blocks || []).length, 0, '차단이 안 풀렸어요');
    assert.deepEqual(E.errors, []);
  });
  it('독후감 글쓴이를 누르면 프로필에서 쓴 독후감과(친구면) 꽂은 책을 봐요 · 내 프로필 사진을 올려요', async () => {
    const E = H.env();
    E.DB.profiles.push({ id: 'u-f', nick: '지민', friend_code: 'BOOK-200100' });
    E.DB.friendships.push({ requester: 'u-me', addressee: 'u-f', status: 'accepted', created_at: new Date().toISOString() });
    E.DB.books.push({ user_id: 'u-f', isbn: '9791190090018', data: { isbn: '9791190090018', title: '아몬드', authors: ['손원평'], own: true, status: 'done', addedAt: 1 } });
    E.DB.reviews.push({ user_id: 'u-f', id: 'rf', status: 'pub', vis: 'all', created_at: new Date().toISOString(), data: { id: 'rf', title: '지민의 독후감', body: '본문입니다. 열 글자가 넘어요.', photos: [], vis: 'all', status: 'pub', at: Date.now(), book: { title: '아몬드', authors: ['손원평'] }, isbn: '9791190090018' } });
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#reviews', wait: 2500 });
    await p.waitForSelector('#rvFeed [data-prof="u-f"]', { timeout: 8000 });
    await p.click('#rvFeed [data-prof="u-f"]'); await p.waitForSelector('#fsTabs [data-fst]', { timeout: 8000 }); await p.waitForTimeout(500);
    assert.match(await p.locator('#fsSub').innerText(), /꽂은 책 1권 · 독후감 1편/);
    assert.ok(await p.locator('#fsGrid [data-fsb="9791190090018"]').count() === 1, '친구 서재 책이 안 보여요');
    await p.click('[data-fst="rv"]'); await p.waitForSelector('#fsGrid [data-open]');
    await p.click('#fsGrid [data-open]'); await p.waitForTimeout(500);
    assert.match(await p.locator('#rpArt h1').innerText(), /지민의 독후감/);
    await p.evaluate(() => { location.hash = 'set'; }); await p.waitForSelector('#avEdit');
    await p.setInputFiles('#avFile', require('path').join(__dirname, 'spine.jpg')); await p.waitForTimeout(800);
    assert.ok((await p.evaluate(() => JSON.parse(localStorage.__ups || '[]'))).some(x => /^u-me\/av\//.test(x)), '프로필 사진을 올리지 않았어요');
    assert.deepEqual(E.errors, []);
  });
  it('로그인 전에도 공개 독후감(앞부분) · 중고 목록을 보고, 좋아요 · 문의를 누르면 로그인을 물어요', async () => {
    const E = H.env();
    E.DB.profiles.push({ id: 'u-x', nick: '보통', friend_code: 'BOOK-3' });
    E.DB.reviews.push({ user_id: 'u-x', id: 'rg', status: 'pub', vis: 'all', created_at: new Date().toISOString(), data: { id: 'rg', title: '구경하는 글', body: '앞부분입니다. '.repeat(80), photos: [], vis: 'all', status: 'pub', at: Date.now(), book: { title: '데미안', authors: ['헤르만 헤세'] }, isbn: '9788937460449' } });
    E.DB.listings.push({ id: 'L9', seller: 'u-x', isbn: '9788937460449', book: { title: '데미안', authors: ['헤르만 헤세'] }, cond: 'good', price: 5000, meet: true, ship: true, photos: [], status: 'on', created_at: new Date().toISOString(), lat: 37.5, lng: 127, note: '연락처 010' });
    const p = await E.open({ hash: '#reviews', local: { browse: 'true', profile: JSON.stringify({ nick: '손님', via: 'local' }) }, wait: 2500 });
    await p.waitForSelector('#rvFeed [data-open^="g:"]', { timeout: 8000 });
    await p.click('#rvFeed [data-open^="g:"]'); await p.waitForSelector('[data-gate]');
    assert.match(await p.locator('#rpArt').innerText(), /앞부분만 보여요/);
    await p.click('#rpLike'); await p.waitForSelector('#alGo'); await p.keyboard.press('Escape');
    await p.evaluate(() => { location.hash = 'market'; }); await p.waitForSelector('#mkList [data-li="L9"]', { timeout: 8000 });
    assert.doesNotMatch(await p.locator('#mkList').innerText(), /연락처/);
    await p.click('#mkList [data-li="L9"]'); await p.waitForSelector('#alGo');
    assert.deepEqual(E.errors, []);
  });
});
