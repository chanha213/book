// 책 제목 맞히기: 가입 전에도 풀고, 5개 중 4개 이상이면 추첨 · 가입한 뒤 그 판으로 경품 · 받기에 휴대폰 번호
'use strict';
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, text } = require('./harness');

let H; before(async () => { H = await setup(); }); after(async () => { await H.close(); });
const RIGHT = ['떡볶이', '열 심히', '편의점!', '습관', '틀림'];   // 4개 정답 (띄어쓰기 · 부호는 무시)
async function fill(p, ans){ for (let i = 0; i < ans.length; i++) await p.fill(`[data-gmi="${i}"]`, ans[i]); }

describe('책 제목 맞히기', () => {
  it('닫혀 있으면 곧 열려요만 보이고, 홈에 게임 카드가 없어요', async () => {
    const E = H.env();
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#game' });
    assert.match(await text(p, '#gameBody'), /곧 열려요/);
    await p.evaluate(() => { location.hash = 'home'; }); await p.waitForTimeout(800);
    assert.doesNotMatch(await text(p, '#todo'), /책 제목 맞히기/);
    assert.deepEqual(E.errors, []);
  });

  it('가입 전: 첫 화면으로 보내지 않고 바로 풀 수 있어요 · 4개 맞히면 가입하고 경품 뽑기', async () => {
    const E = H.env(); E.DB.game = { open: true, attempts: {}, chances: [], wins: [] };
    const p = await E.open({ hash: '#game' });
    assert.equal(await p.evaluate(() => location.hash), '#game');
    await p.click('#gmGo'); await p.waitForSelector('[data-gmi="4"]');
    assert.equal(await p.locator('.gm-q').count(), 5);
    await p.click('[data-gmh="0"]'); assert.match(await text(p, '[data-gmh="0"]'), /초성/);
    await fill(p, RIGHT); await p.click('#gmSubmit'); await p.waitForTimeout(800);
    assert.match(await text(p, '#gameBody'), /4개 맞혔어요/);
    assert.ok(await p.evaluate(() => JSON.parse(localStorage.gameGuest || 'null')?.id), '가입 뒤 추첨할 판을 기억하지 않았어요');
    assert.equal(await p.locator('[data-gmgo="login"]').count(), 1);
    assert.deepEqual(E.errors, []);
  });

  it('가입한 뒤 돌아오면 그 판으로 추첨하고, 받기에 휴대폰 번호를 확인해요', async () => {
    const E = H.env(); E.DB.game = { open: true, attempts: { 'aaaaaaaa-0000-4000-8000-000000000001': { id: 'aaaaaaaa-0000-4000-8000-000000000001', uid: null, stage: 1, done: true, passed: true } }, chances: [], wins: [] };
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#game', local: { gameGuest: { id: 'aaaaaaaa-0000-4000-8000-000000000001', at: Date.now(), items: [] } }, wait: 2500 });
    assert.match(await text(p, '#gameBody'), /츄파춥스 당첨/);
    assert.equal(E.DB.game.attempts['aaaaaaaa-0000-4000-8000-000000000001'].uid, 'u-me');
    await p.click('[data-gmclaim]'); await p.waitForSelector('#gmPhone');
    await p.fill('#gmPhone', '1234'); await p.click('#gmClaimGo'); await p.waitForTimeout(400);
    assert.equal(E.DB.game.wins[0].claimed_at, undefined, '잘못된 번호로 받아졌어요');
    await p.fill('#gmPhone', '010-1234-5678'); await p.click('#gmClaimGo'); await p.waitForTimeout(800);
    assert.ok(E.DB.game.wins[0].claimed_at);
    assert.match(await text(p, '#gameBody'), /보내는 중/);
    // 다음 판은 2단계(회원가입 보너스)
    assert.match(await text(p, '#gmGo'), /2단계/);
    await p.click('#gmGo'); await p.waitForSelector('[data-gmi="4"]');
    await fill(p, ['x', 'x', 'x', 'x', 'x']); await p.click('#gmSubmit'); await p.waitForTimeout(800);
    assert.match(await text(p, '#gameBody'), /5개 중 0개/);
    assert.equal(await p.locator('.gm-q.no').count(), 5);
    assert.deepEqual(E.errors, []);
  });

  it('열려 있으면 홈 오늘 챙길 일에 게임 카드가 보여요', async () => {
    const E = H.env(); E.DB.game = { open: true, attempts: {}, chances: [], wins: [] };
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#home', wait: 2000 });
    assert.match(await text(p, '#todo'), /책 제목 맞히기/);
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
