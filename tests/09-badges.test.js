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
});
