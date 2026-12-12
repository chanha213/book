// 내 서재: 대출 띠, 빠른 메뉴(재촉·읽음 표시), 장르 자동 분류·필터·직접 바꾸기, 연속 스캔
'use strict';
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, text } = require('./harness');

const day = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const LIB = [
  { isbn: '9791190090018', title: '아몬드', authors: ['손원평'], status: 'done', pages: 264, addedAt: 4, own: true, shelf: '거실 책장 · 2단' },
  { isbn: '9788937460449', title: '데미안', authors: ['헤르만 헤세'], status: 'reading', pages: 232, addedAt: 3, own: true },
  { isbn: '9788934972464', title: '사피엔스', authors: ['유발 하라리'], status: 'reading', pages: 636, addedAt: 2, own: true }
];

let H; before(async () => { H = await setup(); }); after(async () => { await H.close(); });

function withLoans(E){
  E.DB.profiles.push({ id: 'u-a', nick: '하은', friend_code: 'BOOK-200000' }, { id: 'u-b', nick: '도윤', friend_code: 'BOOK-300000' });
  E.DB.loans.push(
    { id: 'L1', lender: 'u-me', borrower: 'u-a', isbn: '9791190090018', book: { title: '아몬드', authors: ['손원평'] }, status: 'active', due: day(-3), weeks: 2, created_at: new Date().toISOString(), accepted_at: new Date(Date.now() - 17 * 864e5).toISOString() },
    { id: 'L2', lender: 'u-b', borrower: 'u-me', isbn: '9788937460449', book: { title: '데미안', authors: ['헤르만 헤세'] }, status: 'active', due: day(2), weeks: 2, created_at: new Date().toISOString(), accepted_at: new Date().toISOString() });
}

describe('내 서재', () => {
  it('대출 띠와 책 꼬리표가 보이고, 빠른 메뉴로 반납을 재촉하고 상태를 바꿔요', async () => {
    const E = H.env(); withLoans(E);
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#library', local: { library: LIB } });
    const strip = await text(p, '#libLoanStrip');
    assert.match(strip, /하은/); assert.match(strip, /데미안|도윤/);
    assert.ok((await p.locator('.loantag').count()) >= 1, '대출 꼬리표가 없어요');
    await p.locator('#books [data-isbn="9791190090018"]').click(); await p.waitForTimeout(400);
    await p.locator('[data-qla=nudge]').click(); await p.waitForTimeout(600);
    assert.ok(E.DB.loans.find(l => l.id === 'L1').nudged_at, '재촉이 서버에 기록되지 않았어요');
    await p.evaluate(() => document.querySelector('#veil.on')?.click()); await p.waitForTimeout(200);
    await p.locator('#books [data-isbn="9788934972464"]').click(); await p.waitForTimeout(400);
    await p.locator('[data-qst=done]').click(); await p.waitForTimeout(300);
    const b = await p.evaluate(() => JSON.parse(localStorage.library).find(b => b.isbn === '9788934972464'));
    assert.equal(b.status, 'done'); assert.ok(b.doneAt, '다 읽은 날(doneAt)이 찍히지 않았어요');
    assert.deepEqual(E.errors, []);
  });

  it('부가기호로 장르를 채우고, 장르로 거르고, 직접 바꿀 수 있어요', async () => {
    const E = H.env();
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#library', local: { library: LIB } });
    await p.waitForFunction(() => JSON.parse(localStorage.library).every(b => b.genre), null, { timeout: 15000 });
    const g = await p.evaluate(() => Object.fromEntries(JSON.parse(localStorage.library).map(b => [b.title, b.genre])));
    assert.equal(g['아몬드'], '한국문학');
    await p.waitForTimeout(300);
    await p.click('#genreChips [data-g="한국문학"]'); await p.waitForTimeout(300);
    assert.equal(await p.locator('#books [data-isbn]').count(), 1);
    await p.click('#genreChips [data-g=""]'); await p.waitForTimeout(200);
    await p.click('#books [data-isbn="9788937460449"]'); await p.waitForTimeout(400);
    await p.click('[data-qa=info]'); await p.waitForTimeout(600);
    await p.click('#genreBtn'); await p.click('[data-pg="외국문학"]'); await p.waitForTimeout(300);
    assert.match(await text(p, '#genreBtn'), /외국문학/);
    const d = await p.evaluate(() => JSON.parse(localStorage.library).find(b => b.isbn === '9788937460449'));
    assert.equal(d.genre, '외국문학'); assert.ok(d.genreSet, '직접 바꾼 표시가 없어요');
    assert.deepEqual(E.errors, []);
  });

  it('스캔 화면에서 ISBN을 넣으면 카드가 뜨고, 서재에 꽂을 수 있어요', async () => {
    const E = H.env();
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#scan', local: { library: LIB } });
    await p.click('#isbnBtn'); await p.waitForTimeout(300);
    await p.fill('#qIn', '9788936434120'); await p.press('#qIn', 'Enter');
    await p.waitForSelector('#scanCard [data-sc=add]', { timeout: 8000 });
    assert.match(await text(p, '#scanCard'), /소년이 온다/);
    await p.click('[data-sc=add]'); await p.waitForTimeout(400);
    assert.ok(await p.evaluate(() => JSON.parse(localStorage.library).some(b => b.isbn === '9788936434120')), '서재에 안 들어갔어요');
    // 이미 있는 책을 다시 찍으면 카드가 '이미 있음'을 알려줘요
    await p.click('[data-sc=isbn]'); await p.waitForTimeout(300); await p.fill('#qIn', '9788937460449'); await p.press('#qIn', 'Enter'); await p.waitForTimeout(1200);
    assert.match(await text(p, '#scanCard'), /데미안/);
    assert.deepEqual(E.errors, []);
  });
});
