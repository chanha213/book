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
});
