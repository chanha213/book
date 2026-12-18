// 주요 화면이 휴대폰·태블릿·PC 크기에서 오류 없이 열리는지
'use strict';
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup } = require('./harness');

const SIZES = { phone: { width: 390, height: 844 }, tablet: { width: 820, height: 1180 }, pc: { width: 1440, height: 900 } };
const SCREENS = ['home', 'library', 'scan', 'reviews', 'groups', 'market', 'loans', 'friends', 'my', 'set', 'trust', 'goal', 'pay'];
const LIB = [{ isbn: '9791190090018', title: '아몬드', authors: ['손원평'], status: 'done', pages: 264, addedAt: 2, own: true }, { isbn: '9788937460449', title: '데미안', authors: ['헤르만 헤세'], status: 'reading', pages: 232, addedAt: 1, own: true }];

let H; before(async () => { H = await setup(); }); after(async () => { await H.close(); });

describe('화면 열기', () => {
  it('[핵심] 처음 온 사람은 가입 없이 시작 화면으로 가요', async () => {
    const E = H.env(); const p = await E.open({ hash: '#library' });
    assert.equal(await p.evaluate(() => location.hash), '#welcome');
    assert.ok(await p.locator('#v-welcome').isVisible());
    await p.click('#v-welcome .fl-link'); await p.waitForTimeout(300);
    assert.ok(await p.locator('#v-login').isVisible(), '로그인 링크가 안 돼요');
    assert.deepEqual(E.errors, []);
  });
  for (const [size, viewport] of Object.entries(SIZES)) it(`${size}: 모든 주요 화면`, async () => {
    const E = H.env();
    const p = await E.open({ user: 'u-me', nick: '책벌레', viewport, local: { library: LIB } });
    for (const s of SCREENS){
      await p.evaluate(h => { location.hash = h; }, s); await p.waitForTimeout(350);
      assert.equal(await p.evaluate(() => location.hash), '#' + s, s + ' 화면으로 못 갔어요');
      assert.ok(await p.locator('#v-' + s).isVisible(), s + ' 화면이 안 보여요');
    }
    assert.deepEqual(E.errors, []);
  });
  it('없는 주소는 홈으로 돌아가요', async () => {
    const E = H.env(); const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#nope' });
    assert.equal(await p.evaluate(() => location.hash), '#home');
  });
});
