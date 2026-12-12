// 홈의 추천 책 줄: 모든 줄이 저절로 한 권씩 넘어가고, 넘어가도 왼쪽 여백이 남아요. 손으로 밀면 잠깐 멈춰요
'use strict';
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup } = require('./harness');

let H; before(async () => { H = await setup(); }); after(async () => { await H.close(); });

describe('홈 추천 책 줄', () => {
  it('4줄 모두 넘어가고, 첫 책 기준 왼쪽 여백 20px이 유지돼요', async () => {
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
      assert.ok(Math.abs(x.gap - 20) <= 2, `${i + 1}번 줄 왼쪽 여백이 ${x.gap}px이에요`);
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
});
