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
    assert.match(await p.locator('#mkList').innerText(), /로그인하면 관심 등록/);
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
  it('책 정보: 도서관 · 사기 버튼은 위 칸과 같은 선에서 시작하고, 긴 소개는 더보기로 펼쳐요', async () => {
    const D = '긴 책 소개예요. '.repeat(30);
    const E = H.env(); const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#library', local: { library: [{ isbn: '9788998441074', title: '나는 소망한다 내게 금지된 것을', authors: ['양귀자'], status: 'want', pages: 367, addedAt: 1, own: true, desc: D }] } });
    await p.locator('#books [data-isbn]').first().click(); await p.waitForTimeout(500);
    await p.getByText('책 정보 · 이 책의 독후감').first().click(); await p.waitForTimeout(700);
    const L = await p.$$eval('#res .facts, #res .libbanner', els => els.map(e => Math.round(e.getBoundingClientRect().left)));
    assert.ok(L.length >= 3 && L.every(x => x === L[0]), '왼쪽 시작선이 달라요: ' + L.join(','));
    const h1 = await p.$eval('#resDesc', e => e.getBoundingClientRect().height);
    await p.click('#descMore'); await p.waitForTimeout(200);
    assert.ok(await p.$eval('#resDesc', e => e.getBoundingClientRect().height) > h1, '더보기를 눌러도 펼쳐지지 않아요');
    assert.equal(await p.textContent('#descMore'), '접기');
    assert.deepEqual(E.errors, []);
  });
  it('책 카드의 소개: 첫 문장은 크게, 끝이 잘린 문장은 빼고 이어서 읽을 곳을 알려 줘요', async () => {
    const D = '실수할까 두려워 메일 한 통도 망설이고, 혹시 실패할까 봐 눈앞의 기회를 놓친다. 완벽을 기다리다 시작을 미루고, 작은 실수에도 스스로를 몰아세운다. 이것이 요즘 많은 이들이 빠져 있는 ‘완벽주의’의 모습이다. 그러나 같은 일을 겪고 같은 실수를 하더라도, 왜 어떤 사람은 무너지고 어떤 사람은 도약할까. 《미스테이크 밀리어네어》의 저자 킴 퍼럴은 그 차이가 실수 자체가 아니라, 실수를 대하는 태도에 있다고 말한다. 우리는 흔히 실수를 오점으로 여기지만';
    const E = H.env(); const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#library', local: { library: [{ isbn: '9788998441074', title: '미스테이크 밀리어네어', authors: ['킴 퍼럴'], status: 'want', pages: 300, addedAt: 1, own: true, desc: D, link: 'https://search.daum.net/book' }] } });
    await p.locator('#books [data-isbn]').first().click(); await p.waitForTimeout(500);
    await p.click('.qs-grab'); await p.waitForTimeout(700);
    assert.equal(await p.textContent('.qs-desc .desc-lead'), '실수할까 두려워 메일 한 통도 망설이고, 혹시 실패할까 봐 눈앞의 기회를 놓친다.');
    const rest = await p.textContent('.qs-desc .desc-rest');
    assert.ok(rest.endsWith('태도에 있다고 말한다.'), '잘린 문장이 남아 있어요: ' + rest.slice(-20));
    assert.equal(await p.getAttribute('.qs-desc .desc-src', 'href'), 'https://search.daum.net/book');
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
    assert.deepEqual(E.errors, []);
  });
  it('사서 추천 글: 추천 문장을 크게 보여 주고, 추천 글이 없는 책에는 안 보여요', async () => {
    const REC = '시간을 재고 길을 찾는 일상. 수학은 어떻게 오늘의 세계를 만들었을까? 저자는 수학과 문명이 함께 걸어온 길을 살펴본다. 수학과 사회의 관계를 새롭게 바라보고 싶은 독자에게 추천한다.';
    const book = (isbn, title, x) => ({ isbn, title, authors: ['송용진'], status: 'want', pages: 300, addedAt: 1, own: true, desc: '카카오에서 받은 소개예요. 짧아요.', srcs: ['카카오'], ...x });
    const E = H.env(); const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#library', local: {
      saseoCache2: { lists: { 4: [{ isbn: '9788998441074', title: '문명의 뼈대', authors: [], desc: REC }] }, at: 1, checked: Date.now() },
      library: [book('9788998441074', '문명의 뼈대'), book('9788937460449', '데미안'), book('9788936434120', '저장한 책', { desc: REC, srcs: ['국립중앙도서관 사서 추천'] })] } });
    const open = async isbn => { await p.locator(`#books [data-isbn="${isbn}"]`).first().click(); await p.waitForTimeout(500); await p.click('.qs-grab'); await p.waitForTimeout(700); };
    const next = async () => { await p.keyboard.press('Escape'); await p.reload(); await p.waitForTimeout(1500); };
    await open('9788998441074');
    assert.equal(await p.textContent('.rec-box .desc-lead'), '수학과 사회의 관계를 새롭게 바라보고 싶은 독자에게 추천한다.');
    assert.equal(await p.locator('.qs-desc').count(), 1, '추천 글이 있어도 책 소개는 그대로 보여요');
    if (process.env.SHOT2) await p.screenshot({ path: process.env.SHOT2 });
    await p.click('.rec-box summary');
    assert.ok(await p.locator('.rec-box .desc-rest').isVisible());
    await next(); await open('9788937460449');
    assert.equal(await p.locator('.rec-box').count(), 0);
    await next(); await open('9788936434120');
    assert.equal(await p.locator('.rec-box').count(), 1);
    assert.equal(await p.locator('.qs-desc').count(), 0, '추천 글이 책 소개로 한 번 더 보이면 안 돼요');
    assert.deepEqual(E.errors, []);
  });
  it('사용법 안내: 단계 점 · 이전 버튼, 밝게 뚫는 칸은 화면 안에, Esc로 닫혀요', async () => {
    const E = H.env(); const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#home', local: { tourDone: 'false', library: [{ isbn: '9788937460449', title: '데미안', authors: ['헤르만 헤세'], status: 'reading', pages: 232, page: 60, addedAt: 1, own: true }] }, wait: 2000 });
    await p.waitForSelector('#tourBox .tour-card', { timeout: 5000 });
    assert.equal(await p.locator('.tour-dots i').count(), 7, '홈 화면 추가 단계까지 7단계예요');
    assert.equal(await p.locator('[data-tour="prev"]').count(), 0, '첫 단계에는 이전 버튼이 없어요');
    for (let i = 0; i < 5; i++){ await p.click('[data-tour="next"]'); await p.waitForTimeout(150);
      const box = await p.$eval('.tour-hole', el => { const r = el.getBoundingClientRect(); return [r.left, r.right, innerWidth]; });
      assert.ok(box[0] >= 0 && box[1] <= box[2], `${i + 2}단계 밝은 칸이 화면 밖으로 나가요: ${box}`); }
    await p.click('[data-tour="prev"]'); await p.waitForTimeout(150);
    assert.match(await p.locator('.tour-card h2').innerText(), /독후감/);
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    assert.equal(await p.locator('#tourBox').count(), 0, 'Esc로 닫히지 않았어요');
    assert.deepEqual(E.errors, []);
  });
  it('화면 테마: 설정에서 고르면 바로 바뀌고, 다음에 열어도 그대로예요', async () => {
    const E = H.env(); const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#set' });
    const want = { light: ['', 'rgb(42, 86, 198)'], paper: ['t-paper', 'rgb(154, 90, 43)'], forest: ['t-forest', 'rgb(43, 122, 82)'], blossom: ['t-blossom', 'rgb(192, 58, 100)'], dark: ['dark', null], night: ['dark t-night', 'rgb(156, 90, 36)'] };
    for (const [t, [cls, acc]] of Object.entries(want)){
      await p.click(`#themeSeg [data-theme="${t}"]`); await p.waitForTimeout(100);
      assert.equal(await p.evaluate(() => document.documentElement.className.trim()), cls, t + ' 테마 class');
      assert.equal(await p.getAttribute(`#themeSeg [data-theme="${t}"]`, 'aria-checked'), 'true');
      if (acc) assert.equal(await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--acc').trim().toLowerCase()), '#' + acc.match(/\d+/g).map(n => (+n).toString(16).padStart(2, '0')).join(''), t + ' 강조색');
    }
    await p.reload(); await p.waitForTimeout(800);
    assert.equal(await p.evaluate(() => document.documentElement.className.trim()), 'dark t-night', '다시 열어도 밤 서재');
    assert.deepEqual(E.errors, []);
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
