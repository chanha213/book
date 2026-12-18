// 정리판: 간격 규칙 · 버튼 하나 · 가입 안내 문구 · 개발자 설정 숨김
'use strict';
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup } = require('./harness');

let H; before(async () => { H = await setup(); }); after(async () => { await H.close(); });
const LIB = [{ isbn: '9788937460449', title: '데미안', authors: ['헤르만 헤세'], status: 'reading', pages: 232, page: 60, addedAt: 1, own: true }];

describe('정리판', () => {
  it('책이 없으면 첫 책 카드가 맨 위에 오고, 0 · 0 · 0 숫자와 빈 최근 꽂은 책은 숨겨요', async () => {
    const E = H.env(); const p = await E.open({ browse: true, hash: '#home' });
    assert.equal(await p.locator('#homeStats').isVisible(), false);
    assert.equal(await p.locator('#recentSec').isVisible(), false);
    assert.match(await p.locator('#todo .td').first().innerText(), /첫 책을 꽂아 볼까요/);
    assert.equal(await p.locator('#todo .td-th.ic svg').count() > 0, true, '이모지 대신 선 아이콘이어야 해요');
    assert.deepEqual(E.errors, []);
  });
  it('홈 카드의 꽉 찬 파란 버튼은 하나뿐이고, 빨강 · 검정 버튼은 없어요', async () => {
    const E = H.env(); const p = await E.open({ user: 'u-me', nick: '책벌레', local: { library: LIB, rvPtDay: '' } });
    assert.ok(await p.locator('#todo .td-acts button.pri').count() <= 1);
    assert.equal(await p.locator('#todo .td-acts button.red, #todo .td-acts button.ink').count(), 0);
    assert.equal(await p.locator('#homeStats').isVisible(), true);
  });
  it('가입이 필요한 화면은 조사를 받침에 맞추고 개발 용어를 쓰지 않아요', async () => {
    const E = H.env(); const p = await E.open({ browse: true, hash: '#loans' });
    const t = await p.locator('#lnList').innerText();
    assert.match(t, /상호 대출은 가입하면 쓸 수 있어요/);
    assert.doesNotMatch(t, /\(는\)|서버|\.sql/);
    assert.equal(await p.locator('#lnTabs').isVisible(), false, '가입 전에는 빈 탭 막대가 없어야 해요');
    await p.evaluate(() => { location.hash = 'market'; }); await p.waitForTimeout(300);
    assert.match(await p.locator('#mkList').innerText(), /중고 마켓은 가입하면/);
    assert.equal(await p.locator('#v-market .mk-sellbtn').isVisible(), false, '가입 전에는 판매하기를 보이지 않아요');
  });
  it('API 키 설정은 운영자에게만 보여요', async () => {
    const E = H.env(); const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#set' });
    assert.equal(await p.locator('#devKeys').isVisible(), false);
    assert.equal(await p.locator('#keyNotice').isVisible(), false);
  });
  it('독후감 쓰기: 책 · 제목 · 내용이 채워져야 발행 버튼이 진해져요', async () => {
    const E = H.env(); const p = await E.open({ user: 'u-me', nick: '책벌레', local: { library: LIB }, hash: '#rwrite' });
    assert.equal(await p.getAttribute('#rwPub', 'aria-disabled'), 'true');
    await p.fill('#rwTitle', '읽는 내내 무서웠다');
    assert.equal(await p.getAttribute('#rwPub', 'aria-disabled'), 'true');
  });
  it('[핵심] 폰 화면의 버튼은 모두 48px 이상이에요', async () => {
    const E = H.env(); const p = await E.open({ user: 'u-me', nick: '책벌레', local: { library: LIB } });
    for (const h of ['home', 'library', 'my', 'loans']){
      await p.evaluate(x => { location.hash = x; }, h); await p.waitForTimeout(400);
      const small = await p.$$eval(`#v-${h} button, #v-${h} a.sbtn, #v-${h} .pillbtn`, els => els.filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && r.height < 47.5 && getComputedStyle(e).display !== 'none'; })
        .map(e => (e.className || e.tagName) + ':' + Math.round(e.getBoundingClientRect().height) + ':' + (e.textContent || '').trim().slice(0, 12)));
      assert.deepEqual(small, [], `${h} 화면에 48px보다 낮은 버튼: ${small.join(', ')}`);
    }
  });
});
