// 가입: 만 14세 이상은 바로, 만 14세 미만은 보호자 동의를 받을 때까지 기다리는 화면
'use strict';
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, text } = require('./harness');

let H; before(async () => { H = await setup(); }); after(async () => { await H.close(); });
const hash = p => p.evaluate(() => location.hash);

describe('가입', () => {
  it('만 14세 미만: 보호자 정보를 받아 동의 요청을 보내고, 동의 전에는 다른 화면을 못 써요', async () => {
    const E = H.env(); E.DB.profiles.push({ id: 'u-kid', nick: null, friend_code: 'BOOK-900000', under14: false, guardian_ok: false });
    const p = await E.open({ user: 'u-kid', provider: 'kakao', meta: { nickname: '꼬마독서가' }, hash: '#login', wait: 2000 });
    assert.equal(await hash(p), '#signup');
    await p.click('[data-age=kid]'); await p.click('[data-t=all]');
    assert.ok(await p.isDisabled('#startBtn'), '보호자 정보 없이 가입 버튼이 눌려요');
    await p.fill('#gName', '김보호'); await p.fill('#gContact', '010-1234-5678');
    assert.ok(!(await p.isDisabled('#startBtn')));
    await p.click('#startBtn'); await p.waitForTimeout(1500);
    assert.equal(await hash(p), '#gwait');
    assert.equal(E.DB.guardian_consents.length, 1);
    assert.equal(E.DB.guardian_consents[0].guardian_name, '김보호');
    assert.ok(!(await p.locator('nav.tabs').isVisible()), '대기 중인데 아래 메뉴가 보여요');
    await p.evaluate(() => { location.hash = 'library'; }); await p.waitForTimeout(600);
    assert.equal(await hash(p), '#gwait', '동의 전인데 서재로 들어가졌어요');
    // 보호자가 동의하면 '확인' 버튼으로 바로 들어가요
    E.DB.profiles.find(x => x.id === 'u-kid').guardian_ok = true; E.DB.guardian_consents[0].status = 'ok';
    await p.click('#gwCheck'); await p.waitForTimeout(1500);
    assert.notEqual(await hash(p), '#gwait');
    assert.deepEqual(E.errors, []);
  });

  it('[핵심] 만 14세 이상: 필수 약관에 동의하면 바로 시작해요', async () => {
    const E = H.env(); E.DB.profiles.push({ id: 'u-new', nick: null, friend_code: 'BOOK-900001' });
    const p = await E.open({ user: 'u-new', provider: 'kakao', meta: { nickname: '새독자' }, hash: '#login', wait: 2000 });
    assert.equal(await hash(p), '#signup');
    await p.click('[data-age=adult]'); await p.click('[data-t=all]');
    await p.click('#startBtn'); await p.waitForTimeout(1500);
    assert.ok(!['#signup', '#gwait', '#login'].includes(await hash(p)), '가입 뒤 시작 화면으로 못 갔어요: ' + await hash(p));
    assert.equal(E.DB.guardian_consents.length, 0);
    assert.deepEqual(E.errors, []);
  });

  it('로그인 화면에 약관·개인정보·환불 정책 링크가 있어요', async () => {
    const E = H.env(); const p = await E.open({ hash: '#login' });
    const links = await p.locator('#v-login a[href$=".html"]').evaluateAll(a => a.map(x => x.getAttribute('href')));
    for (const f of ['terms.html', 'privacy.html', 'refund.html']) assert.ok(links.some(h => h.endsWith(f)), f + ' 링크가 없어요');
  });
});
