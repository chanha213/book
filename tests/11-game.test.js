// 책 제목 맞히기: 난이도 → 간식을 고르고, 한 문제씩 풀고 답할 때마다 정답을 보여줘요 · 4개 이상이면 그 간식 · 받기에 휴대폰 번호와 나이 확인
'use strict';
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, text } = require('./harness');

let H; before(async () => { H = await setup(); }); after(async () => { await H.close(); });
const RIGHT = ['떡볶이', '열 심히', '편의점!', '습관', '틀림'];   // 4개 정답 (띄어쓰기 · 부호는 무시)
async function pick(p, tier, item){ await p.click(`[data-gmtier="${tier}"]`); await p.click('#gmToSnack'); await p.click(`[data-gmitem="${item}"]`); await p.click('#gmStart'); }
async function play(p, ans){   // 한 문제씩: 답하고 → 정답 확인 → 다음
  for (let i = 0; i < ans.length; i++){
    await p.waitForSelector('#gmAns'); await p.fill('#gmAns', ans[i]); await p.click('#gmOk');
    await p.waitForSelector('#gmNext'); await p.click('#gmNext');
  }
  await p.waitForTimeout(500);
}

describe('책 제목 맞히기', () => {
  it('닫혀 있으면 곧 열려요만 보이고, 홈에 게임 카드가 없어요', async () => {
    const E = H.env();
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#game' });
    assert.match(await text(p, '#gameBody'), /곧 열려요/);
    await p.evaluate(() => { location.hash = 'home'; }); await p.waitForTimeout(800);
    assert.doesNotMatch(await text(p, '#todo'), /책 제목 맞히기/);
    assert.deepEqual(E.errors, []);
  });

  it('[핵심] 가입 전: 난이도 → 간식 → 한 문제씩, 첫 문제는 초성 무료 · 그다음은 힌트를 눌러야(쉬움 3번) · 타이머 없음 · 답하면 정답 공개 · 4개면 가입하고 받기', async () => {
    const E = H.env(); E.DB.game = { open: true, attempts: {}, chances: [], wins: [] };
    const p = await E.open({ hash: '#game' });
    assert.equal(await p.evaluate(() => location.hash), '#game');
    assert.match(await text(p, '.gm-chip'), /가입 없이 1번/);
    assert.equal(await p.locator('[data-gmtier="review"]').count(), 0, '1단계(가입 전)인데 독서록 난이도가 보여요');
    assert.match(await text(p, '.gm-stages li.on'), /1단계/, '가입 전인데 1단계가 아니에요');
    assert.ok(await p.locator('.gm-go').isDisabled(), '난이도를 안 골랐는데 다음으로 가져요');
    await pick(p, 'easy', 'chupa'); await p.waitForSelector('#gmCount');
    assert.ok(Object.values(E.DB.game.attempts).some(a => a.uid == null && /^[a-zA-Z0-9-]{16,64}$/.test(a.guestDev || '')), '게스트 기기 식별자를 서버에 전달하지 않았어요');
    assert.match(await text(p, '.gm-introtip'), /힌트 사용을 권장해요/, '첫 문제에 힌트 권장 안내가 없어요');
    await p.waitForSelector('#gmAns');
    assert.match(await text(p, '.gm-hint'), /ㄸㅂㅇ/, '첫 문제인데 초성이 안 보여요'); assert.match(await text(p, '.gm-len'), /3글자/);
    assert.equal(await p.locator('#gmHint').count(), 0);
    assert.match(await text(p, '.gm-particle'), /는/, '쉬움인데 조사 힌트가 안 보여요 (뒤에 띄어쓰기가 있는 조사)');
    assert.equal(await p.locator('.gm-boxes span').count(), 3, '첫 문제인데 글자 칸이 안 보여요');
    assert.equal(await p.locator('.gm-timer').count(), 0, '쉬움인데 타이머가 있어요');
    await p.fill('#gmAns', '떡볶이'); await p.click('#gmOk'); await p.waitForSelector('#gmNext');
    assert.match(await text(p, '.gm-verdict'), /맞혔어요/); assert.match(await text(p, '.gm-ans'), /죽고 싶지만 떡볶이는 먹고 싶어/);
    await p.click('#gmNext'); await p.waitForSelector('#gmHint');
    assert.equal(await p.locator('.gm-hint').count(), 0, '두 번째 문제는 힌트를 눌러야 초성이 보여요');
    assert.match(await text(p, '#gmHint'), /3번 남음/, '첫 문제 무료 힌트가 횟수를 썼어요');
    await play(p, RIGHT.slice(1));
    assert.match(await text(p, '#gameBody'), /4개 맞혔어요/);
    assert.equal(await p.locator('.gm-res .gm-st.ok').count(), 4, '결과 목록에 맞힌 표시가 없어요');
    assert.equal((await p.evaluate(() => JSON.parse(localStorage.gameGuest || 'null')))?.item?.key, 'chupa', '가입 뒤 받을 판을 기억하지 않았어요');
    assert.equal(await p.locator('[data-gmgo="login"]').count(), 1);
    assert.deepEqual(E.errors, []);
  });

  it('[핵심] 손님은 처음 한 판만: 떨어져도 다시 못 하고 가입하라고 안내, 기기 기록을 지워도 서버가 막아요', async () => {
    const E = H.env(); E.DB.game = { open: true, attempts: {}, chances: [], wins: [] };
    const p = await E.open({ hash: '#game' });
    await pick(p, 'easy', 'chupa'); await play(p, ['x', 'x', 'x', 'x', 'x']);
    assert.match(await text(p, '#gameBody'), /0개 맞혔어요/);
    await p.click('#gmBack2'); await p.waitForSelector('.gm-chip');
    assert.match(await text(p, '.gm-chip'), /가입 없이 하는 판은 다 했어요/);
    assert.equal(await p.getAttribute('[data-gmtier="easy"]', 'aria-disabled'), 'true', '손님이 또 고를 수 있어요');
    assert.match(await text(p, '.gm-cta'), /가입하고 더 도전하기/);
    await p.evaluate(() => { localStorage.removeItem('gameGuestUsed'); }); await p.reload(); await p.waitForSelector('.gm-chip');
    assert.match(await text(p, '.gm-chip'), /가입 없이 하는 판은 다 했어요/, '기기 기록을 지웠더니 다시 할 수 있어요');
    assert.deepEqual(E.errors, []);
  });

  it('어려움: 힌트 1번 · 타이머 · 시간이 지나면 오답, 붙여넣기 막기, 다른 탭에 다녀오면 흐리게', async () => {
    const E = H.env(); E.DB.game = { open: true, attempts: {}, chances: [], wins: [] };
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#game', wait: 2000 });
    await pick(p, 'hard', 'jjapa'); await p.waitForSelector('#gmAns');
    assert.ok(await p.locator('#gmQ.intro').count(), '시작할 때 표지를 크게 보여주지 않았어요');
    assert.match(await text(p, '#gmCount'), /^\d$/, '카운트다운이 없어요');
    assert.match(await text(p, '.gm-hint'), /ㄸㅂㅇ/, '첫 문제인데 초성이 안 보여요');
    assert.match(await text(p, '#gmSec'), /^10초$/, '키보드가 열리기 전인데 시간이 가요');
    assert.ok(!(E.DB.game.calls || []).includes('game_go'), '표지를 보여주는 중인데 시간을 시작했어요');
    await p.waitForTimeout(1900);   // 0.7초 뒤 줄어들고 → 커서 → (키보드) → 시작
    assert.equal(await p.locator('#gmQ.intro').count(), 0);
    assert.equal(await p.locator('#gmCount').count(), 0, '카운트다운이 끝났는데 남아 있어요');
    assert.equal(await p.evaluate(() => document.activeElement?.id), 'gmAns', '입력칸에 커서가 가지 않았어요');
    assert.ok(E.DB.game.calls.includes('game_go'), '시간을 시작하지 않았어요');
    const [inTop, stBot, qBot, inBot] = await p.evaluate(() => [document.querySelector('.gm-qbar label').getBoundingClientRect().top, document.querySelector('.gm-stage').getBoundingClientRect().bottom, document.getElementById('gmQ').getBoundingClientRect().bottom, document.querySelector('.gm-qbar').getBoundingClientRect().bottom]);
    assert.ok(inTop >= stBot, '입력칸이 표지 아래에 있지 않아요'); assert.ok(qBot - inBot < 20, '입력칸이 화면(키보드) 바로 위에 붙어 있지 않아요');
    const pasted = await p.evaluate(() => { const i = document.getElementById('gmAns'); const ev = new ClipboardEvent('paste', { bubbles: true, cancelable: true }); i.dispatchEvent(ev); return ev.defaultPrevented; });
    assert.ok(pasted, '붙여넣기를 막지 않았어요');
    await p.evaluate(() => dispatchEvent(new Event('blur'))); await p.waitForTimeout(200);
    assert.equal(await p.locator('#gmUnblur').count(), 1, '다른 곳에 다녀왔는데 흐려지지 않았어요');
    const frozen = await text(p, '#gmSec'); await p.waitForTimeout(1300);
    assert.equal(await text(p, '#gmSec'), frozen, '떠나 있는 동안 시간이 갔어요');
    await p.click('#gmUnblur'); assert.equal(await p.locator('#gmUnblur').count(), 0);
    await p.waitForTimeout(300); assert.ok(E.DB.game.calls.includes('game_resume'), '돌아왔는데 시간을 이어 달라고 하지 않았어요');
    await p.evaluate(() => dispatchEvent(new Event('blur'))); await p.waitForTimeout(200);
    assert.equal(await p.locator('#gmUnblur').count(), 0, '흐림은 한 판에 한 번만이어야 해요');
    await p.evaluate(() => dispatchEvent(new Event('focus'))); await p.waitForTimeout(200);
    E.DB.game.forceLate = true;   // 서버가 늦었다고 판정
    await p.fill('#gmAns', '떡볶이'); await p.click('#gmOk'); await p.waitForSelector('#gmNext');
    assert.match(await text(p, '.gm-verdict'), /시간이 지났어요/);
    assert.equal(await p.locator('.gm-dot.no').count(), 1);
    E.DB.game.forceLate = false;
    await p.click('#gmNext'); await p.waitForSelector('#gmHint');   // 두 번째 문제: 힌트를 눌러야
    assert.equal(await p.locator('.gm-boxes').count(), 0, '힌트 전인데 글자 칸이 보여요');
    assert.match(await text(p, '#gmHint'), /1번 남음/);
    await p.click('#gmHint'); await p.waitForSelector('.gm-hint');
    assert.match(await text(p, '.gm-hint'), /ㅇㅅㅎ/); assert.match(await text(p, '.gm-len'), /3글자/);
    await p.fill('#gmAns', 'x'); await p.click('#gmOk'); await p.waitForSelector('#gmNext');
    await p.click('#gmNext'); await p.waitForSelector('#gmHint');
    assert.ok(await p.locator('#gmHint').isDisabled(), '어려움인데 힌트를 두 번 쓸 수 있어요');
    assert.deepEqual(E.errors, []);
  });

  it('가입한 뒤 돌아오면 고른 간식으로 당첨, 받기는 휴대폰 번호와 만 14세 확인', async () => {
    const E = H.env(); E.DB.game = { open: true, attempts: { 'aaaaaaaa-0000-4000-8000-000000000001': { id: 'aaaaaaaa-0000-4000-8000-000000000001', uid: null, item: 'chupa', tier: 'easy', done: true, passed: true, oks: [] } }, chances: [], wins: [] };
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#game', local: { gameGuest: { id: 'aaaaaaaa-0000-4000-8000-000000000001', at: Date.now(), item: { key: 'chupa', label: '츄파춥스' }, tier: 'easy', correct: 4, marks: [] } }, wait: 2500 });
    assert.match(await text(p, '#gameBody'), /츄파춥스 당첨/);
    assert.equal(E.DB.game.attempts['aaaaaaaa-0000-4000-8000-000000000001'].uid, 'u-me');
    await p.click('.gm-cta [data-gmclaim]'); await p.waitForSelector('#gmPhone');
    await p.fill('#gmPhone', '1234'); await p.click('#gmAge');
    assert.ok(await p.locator('#gmClaimGo').isDisabled(), '잘못된 번호인데 받기가 눌려요');
    await p.fill('#gmPhone', '010-1234-5678'); await p.click('#gmAge');
    assert.ok(await p.locator('#gmClaimGo').isDisabled(), '만 14세 확인 없이 받기가 눌려요');
    await p.click('#gmAge'); await p.click('#gmClaimGo'); await p.waitForTimeout(800);
    assert.ok(E.DB.game.wins[0].claimed_at);
    assert.match(await text(p, '#sheet'), /받기 신청을 마쳤어요/); assert.match(await text(p, '#sheet'), /010-\*\*\*\*-5678/);
    await p.click('#sheet [data-x]'); await p.waitForTimeout(500);
    assert.match(await text(p, '#gameBody'), /보내는 중/);
    assert.match(await text(p, '.gm-chip'), /남은 도전 1번/);   // 회원가입 보너스
    await pick(p, 'easy', 'sour'); await play(p, ['x', 'x', 'x', 'x', 'x']);
    assert.match(await text(p, '#gameBody'), /0개 맞혔어요/);
    assert.deepEqual(E.errors, []);
  });

  it('단계: 독서록은 난이도 목록에 없고, 독서록을 쓰면 응모하기 팝업 → 3단계 도전은 독서록 간식에만', async () => {
    const E = H.env(); E.DB.game = { open: true, attempts: {}, chances: [], wins: [] };
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#game', wait: 2000 });
    assert.match(await text(p, '.gm-stages li.on'), /1단계/);
    assert.equal(await p.locator('[data-gmtier="review"]').count(), 0, '독서록을 안 썼는데 독서록 난이도가 보여요');
    assert.match(await text(p, '.gm-chip'), /남은 도전 2번$/);
    // 독서록을 쓰고 1 · 2단계 도전을 다 쓴 사람
    E.DB.game.hasReview = true; E.DB.game.chances.forEach(c => { c.used = true; });
    await p.evaluate(() => { location.hash = 'home'; }); await p.waitForTimeout(300); await p.evaluate(() => { location.hash = 'game'; }); await p.waitForTimeout(1500);
    assert.match(await text(p, '.gm-stages li.on'), /3단계/);
    assert.match(await text(p, '.gm-chip'), /독후감 1번/);
    assert.equal(await p.getAttribute('[data-gmtier="easy"]', 'aria-disabled'), 'true', '1 · 2단계 도전이 없는데 쉬움이 열려 있어요');
    assert.equal(await p.locator('[data-gmtier="review"]').count(), 0, '독서록이 난이도 목록에 보여요');
    await p.click('#gmRvOpen'); await p.waitForSelector('#gmRvGo'); assert.match(await text(p, '#sheet'), /응모할 수 있어요/);
    await p.click('#gmRvGo'); await p.waitForSelector('[data-gmitem="banana"]');
    await p.click('[data-gmitem="banana"]'); await p.click('#gmStart'); await p.waitForSelector('#gmAns');
    assert.ok(E.DB.game.chances.find(c => c.stage === 3).used, '3단계 도전을 쓰지 않았어요');
    assert.deepEqual(E.errors, []);
  });

  it('운영자: 도전 횟수 없이 무제한 · 독서록도 바로 테스트', async () => {
    const E = H.env(); E.DB.game = { open: true, attempts: {}, chances: [], wins: [], left: { banana: 0 } };
    E.DB.profiles.push({ id: 'u-op', nick: '아서', friend_code: 'BOOK-000001', is_official: true });
    const p = await E.open({ user: 'u-op', nick: '아서', hash: '#game', wait: 2000 });
    assert.match(await text(p, '.gm-chip'), /무제한/);
    assert.equal(await p.locator('[data-gmtier="review"]').count(), 0, '운영자에게도 독서록은 목록에 없어요');
    await p.click('[data-gmtier="normal"]'); assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('[data-gmtier="normal"] .gm-radio')).backgroundColor), 'rgb(42, 86, 198)', '고른 난이도의 동그라미가 안 채워져요');
    for (let i = 0; i < 3; i++){
      await pick(p, 'easy', 'chupa'); await play(p, ['x', 'x', 'x', 'x', 'x']);
      assert.match(await text(p, '#gameBody'), /0개 맞혔어요/); await p.click('#gmBack'); await p.waitForTimeout(500);
    }
    await p.click('#gmRvOpen'); await p.click('#gmRvGo'); await p.waitForSelector('[data-gmitem="banana"]');
    await p.click('[data-gmitem="banana"]'); await p.click('#gmStart'); await p.waitForSelector('#gmAns');
    assert.deepEqual(E.errors, []);
  });

  it('2단계(추가 판): 3개 이상이면 추첨(3개 10% · 4개 15% · 5개 50%), 인스타 팔로우하고 한 번 더는 계정당 1번', async () => {
    const E = H.env(); E.DB.game = { open: true, attempts: {}, chances: [{ uid: 'u-me', stage: 1, source: 'first', used: true }], wins: [] };
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#game', wait: 2000 });
    assert.match(await text(p, '.gm-h p'), /3개 이상 맞히면 추첨해요/, '2단계인데 추첨 규칙이 안 보여요');
    await p.click('[data-gmtier="easy"]'); await p.click('#gmToSnack');
    assert.match(await text(p, '.gm-note'), /2단계/);
    await p.click('[data-gmitem="chupa"]'); await p.click('#gmStart');
    await play(p, ['떡볶이', '열심히', '편의점', 'x', 'x']);
    assert.match(await text(p, '#gameBody'), /3개 맞혔는데 추첨에서 아쉽게 안 됐어요/);
    assert.match(await text(p, '#gameBody'), /10% 추첨/);
    // 인스타: 가자마자 '팔로우했어요'는 안 되고, 다녀오면 1번
    const popup = p.context().waitForEvent('page').catch(() => null);
    await p.click('#gmInsta'); const pg = await popup; if (pg) await pg.close();
    await p.waitForSelector('#gmInstaId'); await p.fill('#gmInstaId', '@book_lover');
    await p.click('#gmInstaOk'); await p.waitForTimeout(300);
    assert.ok(!E.DB.game.chances.some(c => c.source === 'insta'), '팔로우하러 가자마자 기회를 줬어요');
    E.DB.game.insta['u-me'].opened -= 6000;
    await p.click('#gmInstaOk'); await p.waitForTimeout(600);
    assert.ok(E.DB.game.chances.some(c => c.source === 'insta' && c.stage === 2), '인스타 기회를 주지 않았어요');
    assert.equal(await p.locator('#gmInsta, #gmInstaOk').count(), 0, '인스타는 계정당 1번인데 버튼이 남아 있어요');
    assert.deepEqual(E.errors, []);
  });

  it('[핵심] 당첨 관리(운영자): 발송 대기 · 완료 · 만료, 전체 번호는 운영자만, 발송 완료 체크', async () => {
    const day = 864e5, iso = d => new Date(Date.now() + d).toISOString();
    const E = H.env(); E.DB.game = { open: true, attempts: {}, chances: [], wins: [
      { id: 'w1', uid: 'u-me', item: 'chupa', label: '츄파춥스', expires_at: iso(day), claimed_at: iso(-60000), phone: '010-1234-5678' },
      { id: 'w2', uid: 'u-me', item: 'jjapa', label: '짜파게티', expires_at: iso(-day) } ] };
    E.DB.profiles.push({ id: 'u-op', nick: '아서', friend_code: 'BOOK-000001', is_official: true });
    const m = await E.open({ user: 'u-me', nick: '책벌레', hash: '#gadmin', wait: 1500 });
    assert.match(await text(m, '#gadminBody'), /운영자로 로그인해야/); assert.doesNotMatch(await text(m, '#gadminBody'), /5678/);
    const p = await E.open({ user: 'u-op', nick: '아서', hash: '#gadmin', wait: 2000 });
    assert.match(await text(p, '[data-gadtab="wait"]'), /발송 대기 1/);
    assert.match(await text(p, '.gad'), /010-1234-5678/, '운영자에게 전체 번호가 안 보여요');
    await p.click('[data-gadmark="w1"]'); await p.waitForTimeout(400);
    assert.ok(E.DB.game.wins[0].sent_at, '발송 완료로 바뀌지 않았어요');
    await p.click('[data-gadtab="sent"]'); assert.match(await text(p, '.gad'), /츄파춥스/);
    await p.click('[data-gadtab="expired"]'); assert.match(await text(p, '.gad'), /짜파게티/); assert.match(await text(p, '.gad'), /기한 지남/);
    assert.deepEqual(E.errors, []);
  });

  it('열려 있으면 마이 메뉴에서 게임으로 가요 (홈에는 이벤트 카드가 없어요)', async () => {
    const E = H.env(); E.DB.game = { open: true, attempts: {}, chances: [], wins: [] };
    const p0 = await E.open({ user: 'u-me', nick: '책벌레', hash: '#home', wait: 2000 });
    assert.doesNotMatch(await text(p0, '#todo'), /책 제목 맞히기/, '책이 없는데 이벤트가 보여요'); assert.match(await text(p0, '#todo'), /첫 책/);
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#home', local: { library: [{ isbn: '9788936434120', title: '소년이 온다', authors: ['한강'], status: 'done', own: true, addedAt: 1 }] }, wait: 2000 });
    assert.equal(await p.locator('#todo .td').count(), 0); await p.evaluate(() => { location.hash = 'my'; }); await p.click('#myGroups a[href="#game"]'); await p.waitForTimeout(300); assert.equal(await p.evaluate(() => location.hash), '#game');
    assert.deepEqual(E.errors, []);
  });

  it('운영자: 표지 사진을 불러와 검은 상자로 가리고, 정답과 함께 저장해요 (회원은 못 들어가요)', async () => {
    const E = H.env(); E.DB.game = { open: true, attempts: {}, chances: [], wins: [] };
    E.DB.profiles.push({ id: 'u-op', nick: '아서', friend_code: 'BOOK-000001', is_official: true });
    const m = await E.open({ user: 'u-me', nick: '책벌레', hash: '#gmake' });
    assert.match(await text(m, '#gmakeBody'), /운영자만/);
    const p = await E.open({ user: 'u-op', nick: '아서', hash: '#gmake', wait: 2000 });
    await p.setInputFiles('#gkFile', { name: 'cover.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAHgAAAC0CAIAAADQLH9KAAABoElEQVR4nO3QQRHAIADAMEDNNKEOqVOx8liioNf57DP43rod8BdGR4yOGB0xOmJ0xOiI0RGjI0ZHjI4YHTE6YnTE6IjREaMjRkeMjhgdMTpidMToiNERoyNGR4yOGB0xOmJ0xOiI0RGjI0ZHjI4YHTE6YnTE6IjREaMjRkeMjhgdMTpidMToiNERoyNGR4yOGB0xOmJ0xOiI0RGjI0ZHjI4YHTE6YnTE6IjREaMjRkeMjhgdMTpidMToiNERoyNGR4yOGB0xOmJ0xOiI0RGjI0ZHjI4YHTE6YnTE6IjREaMjRkeMjhgdMTpidMToiNERoyNGR4yOGB0xOmJ0xOiI0RGjI0ZHjI4YHTE6YnTE6IjREaMjRkeMjhgdMTpidMToiNERoyNGR4yOGB0xOmJ0xOiI0RGjI0ZHjI4YHTE6YnTE6IjREaMjRkeMjhgdMTpidMToiNERoyNGR4yOGB0xOmJ0xOiI0RGjI0ZHjI4YHTE6YnTE6IjREaMjRkeMjhgdMTpidMToiNERoyNGR4yOGB0xOmJ0xOiI0RGjI0ZHjI68Ga0CigYIUVcAAAAASUVORK5CYII=', 'base64') });
    await p.waitForSelector('#gkCv');
    await p.click('#gkSave'); await p.waitForTimeout(300);
    assert.ok(!E.rpcLog.some(r => r.fn === 'game_q_save'), '정답 없이 저장됐어요');
    await p.fill('[data-gkf="answer"]', '떡볶이'); await p.click('#gkSave'); await p.waitForTimeout(300);
    assert.ok(!E.rpcLog.some(r => r.fn === 'game_q_save'), '가리지 않고 저장됐어요');
    await p.locator('#gkCv').scrollIntoViewIfNeeded(); await p.evaluate(() => document.getElementById('gkCv').scrollIntoView({ block: 'start' }));
    const box = await p.locator('#gkCv').boundingBox();
    await p.mouse.move(box.x + 10, box.y + 10); await p.mouse.down(); await p.mouse.move(box.x + box.width / 2, box.y + 40, { steps: 4 }); await p.mouse.up();
    await p.fill('[data-gkf="title"]', '죽고 싶지만 떡볶이는 먹고 싶어'); await p.fill('[data-gkf="alts"]', '떡뽀끼, 떡볶기');
    await p.click('#gkSave'); await p.waitForTimeout(1200);
    const call = E.rpcLog.find(r => r.fn === 'game_q_save');
    assert.ok(call, '저장하지 않았어요');
    assert.equal(call.a.p.answer, '떡볶이'); assert.equal(call.a.p.hint, 'ㄸㅂㅇ'); assert.deepEqual(call.a.p.alts, ['떡뽀끼', '떡볶기']);
    assert.match(call.a.p.img, /^u-op\/game\/.+\.jpg$/);
    assert.ok((await p.evaluate(() => JSON.parse(localStorage.__ups || '[]'))).includes(call.a.p.img), '가린 그림을 올리지 않았어요');
    // 만든 문제 고치기: 힌트 · 빈칸 앞뒤 문장을 바꾸고, 표지는 그대로
    await p.click('[data-gked="100"]'); await p.waitForTimeout(300);
    assert.equal(await p.inputValue('[data-gkf="hint"]'), 'ㄸㅂㅇ');
    assert.equal(await p.locator('[data-gkf="pre"]').count(), 0, '표지 문제인데 빈칸 앞 문장 칸이 보여요');
    await p.fill('[data-gkf="hint"]', 'ㄸ');
    await p.fill('[data-gkf="answer"]', '떡볶이'); assert.equal(await p.inputValue('[data-gkf="hint"]'), 'ㄸ', '고친 힌트를 정답이 덮어썼어요');
    assert.match(await text(p, '#gkPrev'), /빈칸 ○○○/);
    await p.click('#gkSave'); await p.waitForTimeout(800);
    const ed = E.rpcLog.filter(r => r.fn === 'game_q_save').pop().a.p;
    assert.equal(ed.id, 100); assert.equal(ed.hint, 'ㄸ'); assert.equal(ed.pre, ''); assert.equal(ed.img, null, '표지를 안 바꿨는데 새 그림을 보냈어요');
    assert.equal(E.DB.game.qs[0].img, call.a.p.img);
    // 표지 없이 문장만으로 새 문제
    await p.fill('[data-gkf="pre"]', '하마터면 '); await p.fill('[data-gkf="answer"]', '열심히'); await p.fill('[data-gkf="post"]', ' 살 뻔했다');
    assert.equal(await p.inputValue('[data-gkf="hint"]'), 'ㅇㅅㅎ');
    await p.click('#gkSave'); await p.waitForTimeout(800);
    assert.equal(E.DB.game.qs.length, 2); assert.equal(E.DB.game.qs[1].img, null);
    // 나올 순서: 목록에서 바로 1번 자리로, 고치기 화면에서는 칩으로
    await p.selectOption('[data-gkslot="101"]', '1'); await p.waitForTimeout(600);
    assert.equal(E.DB.game.qs[1].slot, 1);
    await p.click('[data-gked="100"]'); await p.waitForTimeout(300); await p.click('[data-gks="5"]'); await p.click('#gkSave'); await p.waitForTimeout(800);
    assert.equal(E.DB.game.qs[0].slot, 5);
    assert.match(await text(p, '#gkList'), /1번 1개 · 2번 0개 · 3번 0개 · 4번 0개 · 5번 1개/);
    assert.deepEqual(E.errors, []);
  });
});
