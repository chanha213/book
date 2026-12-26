// 독후감 이벤트: 1월 31일까지 전체 공개 · 200자 이상 독후감을 발행하면 500P (하루 1편)
'use strict';
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, text, todoFind, todoTexts } = require('./harness');

let H; before(async () => { H = await setup(); }); after(async () => { await H.close(); });
const BOOK = { isbn: '9788937460449', title: '데미안', authors: ['헤르만 헤세'], status: 'done', own: true, addedAt: 1 };
const rev = (o = {}) => ({ id: 'rv' + Math.random().toString(36).slice(2, 7), isbn: BOOK.isbn, book: { title: '데미안', authors: ['헤르만 헤세'] }, title: '알을 깨는 새', body: '<p>' + '싱클레어가 데미안을 만나며 자기 안의 목소리를 듣게 된다. '.repeat(8) + '</p>', rating: 5, photos: [], vis: 'all', status: 'pub', at: Date.now(), up: Date.now(), ...o });
const ended = Date.now() >= Date.parse('2027-02-01T00:00:00+09:00');

describe('독후감 포인트 이벤트', { skip: ended && '이벤트 기간이 끝났어요' }, () => {
  it('[핵심] 홈에 이벤트 카드가 보이고, 전체 공개 독후감이 올라가면 500P를 받고 카드가 사라져요', async () => {
    const E = H.env();
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#home', local: { library: [BOOK] } });
    assert.ok(await todoFind(p, '#todo [data-tda="go:rwrite"]'), '이벤트 카드가 없어요'); assert.match(await text(p, '#todo'), /공개 독후감 쓰면 500P/);
    await p.evaluate(r => { localStorage.reviews = JSON.stringify([r]); }, rev());
    await p.reload(); await p.waitForTimeout(3500);
    const pts = E.DB.points.filter(x => x.user_id === 'u-me' && x.kind === 'review');
    assert.equal(pts.length, 1); assert.equal(pts[0].delta, 500);
    await p.evaluate(() => { location.hash = 'library'; }); await p.waitForTimeout(300);
    await p.evaluate(() => { location.hash = 'home'; }); await p.waitForTimeout(800);
    assert.doesNotMatch(await text(p, '#todo'), /공개 독후감 쓰면 500P/);
    assert.deepEqual(E.errors, []);
  });

  it('짧은 글 · 나만 보기 글은 포인트가 없어요', async () => {
    const E = H.env();
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#home', local: { library: [BOOK], reviews: [rev({ body: '<p>좋았어요</p>' }), rev({ isbn: '9788936434120', vis: 'me' })] }, wait: 3500 });
    assert.equal(E.DB.points.length, 0);
    assert.deepEqual(E.errors, []);
  });
});
