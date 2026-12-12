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
});
