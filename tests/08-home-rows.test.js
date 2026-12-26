// 홈의 추천 책 줄: 모든 줄이 저절로 한 권씩 넘어가고, 넘어가도 왼쪽 여백이 남아요. 손으로 밀면 잠깐 멈춰요
'use strict';
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, todoFind, todoTexts } = require('./harness');

let H; before(async () => { H = await setup(); }); after(async () => { await H.close(); });

describe('홈 추천 책 줄', () => {
  it('4줄 모두 넘어가고, 첫 책 기준 왼쪽 여백 24px이 유지돼요', async () => {
    const E = H.env();
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#home' });
    await p.evaluate(() => {
      const sec = document.getElementById('saseoSec'); sec.classList.remove('hide');
      document.getElementById('saseoRows').innerHTML = [1, 2, 3, 4].map(k => `<div class="pop-row" data-row="${k}">${Array.from({ length: 10 }, (_, i) => `<button class="pop-bk"><span class="cv" style="display:block;height:150px;background:#ccd"></span><span class="t">책 ${k}-${i}</span></button>`).join('')}</div>`).join('');
    });
    const pos = () => p.$$eval('#saseoRows .pop-row', rs => rs.map(r => { const c = [...r.querySelectorAll('.pop-bk')]; const x0 = c[0].offsetLeft;
      const first = c.find(x => x.offsetLeft - x0 >= r.scrollLeft - 2); return { s: Math.round(r.scrollLeft), gap: Math.round(first.getBoundingClientRect().left - r.getBoundingClientRect().left) }; }));
    const before = await pos();
    await p.waitForTimeout(4200);   // 1.2초마다 줄을 엇갈려 넘기니, 3.6초면 모든 줄이 한 번씩 넘어가요
    const after1 = await pos();
    after1.forEach((x, i) => {
      assert.ok(x.s > before[i].s, `${i + 1}번 줄이 넘어가지 않았어요: ${JSON.stringify(after1)}`);
      assert.ok(Math.abs(x.gap - 24) <= 2, `${i + 1}번 줄 왼쪽 여백이 ${x.gap}px이에요`);
    });
    await p.waitForTimeout(3700);
    const after2 = await pos();
    after2.forEach((x, i) => assert.ok(x.s > after1[i].s, `${i + 1}번 줄이 두 번째에는 멈췄어요: ${JSON.stringify(after2)}`));
    // 손으로 만지면 그 줄은 잠깐 멈춰요
    await p.dispatchEvent('#saseoRows .pop-row[data-row="1"]', 'pointerdown');
    const held = (await pos())[0].s;
    await p.waitForTimeout(4000);
    assert.equal((await pos())[0].s, held, '만졌는데도 저절로 넘어갔어요');
    assert.deepEqual(E.errors, []);
  });
  it('[핵심] 처음 홈에 오면 사용법 안내가 한 번만 나오고, 다시는 안 나와요', async () => {
    const E = H.env();
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#home', local: { tourDone: 'false' }, wait: 2000 });
    await p.waitForSelector('#tourBox .tour-card', { timeout: 5000 });
    for (let i = 0; i < 5; i++){ await p.click('[data-tour="next"]'); await p.waitForTimeout(150); }
    assert.match(await p.locator('.tour-card').innerText(), /마이/);
    await p.click('[data-tour="next"]'); await p.waitForTimeout(150);   // 마지막: 폰 홈 화면에 추가하기 (이 기기에 맞는 순서)
    assert.match(await p.locator('.tour-card').innerText(), /홈 화면/);
    assert.ok(await p.locator('.tour-steps li').count() >= 3, '홈 화면에 추가하는 순서가 안 보여요');
    await p.click('[data-tour="skip"]'); await p.waitForTimeout(200);
    assert.equal(await p.locator('#tourBox').count(), 0, '안내가 닫히지 않았어요');
    await p.reload(); await p.waitForTimeout(2000);
    assert.equal(await p.locator('#tourBox').count(), 0, '안내가 다시 나왔어요');
    assert.deepEqual(E.errors, []);
  });
  it('홈 추천 책 「내 책이에요 · 꽂기」는 한 번에 서재에 꽂혀요, 고른 목적(빌려주기 · 모임)이 홈 카드에 보여요', async () => {
    const E = H.env();
    E.DB.saseo_books.push({ dr_code: 11, rank: 1, isbn: '9788937460838', title: '팡세', author: '파스칼', publisher: '민음사', recom_year: 2026, recom_month: 12, updated_at: new Date().toISOString() });
    const L = [{ isbn: '9788936434120', title: '소년이 온다', authors: ['한강'], status: 'done', own: true, addedAt: 1 }];
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#home', local: { library: L, purpose: JSON.stringify(['lend', 'club']) }, wait: 2500 });
    const td = await todoTexts(p);
    assert.match(td, /빌려준 책/, '빌려주기를 골랐는데 홈에 안 보여요'); assert.match(td, /모임이나 수업/, '모임을 골랐는데 홈에 안 보여요');
    await p.evaluate(() => document.querySelector('#saseoSec').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300);
    await p.click('[data-sas="11:0"]'); await p.waitForSelector('[data-pv="own"]', { timeout: 5000 });
    await p.click('[data-pv="own"]'); await p.waitForTimeout(400);
    const b = await p.evaluate(() => JSON.parse(localStorage.library).find(x => x.isbn === '9788937460838'));
    assert.ok(b && b.own === true, '「꽂기」를 눌렀는데 서재에 안 들어갔어요');
    assert.equal(await p.evaluate(() => location.hash), '#home', '꽂기 뒤에 다른 화면으로 넘어가지 않아요');
    assert.deepEqual(E.errors, []);
  });
});
