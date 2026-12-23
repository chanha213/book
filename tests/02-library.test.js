// 내 서재: 대출 띠, 빠른 메뉴(재촉·읽음 표시), 장르 자동 분류·필터·직접 바꾸기, 연속 스캔
'use strict';
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, text, seoulDay } = require('./harness');

const day = n => seoulDay(n);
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

  it('책장 보기: 책등으로 꽂히고, 앨범 사진에서 책등을 자동으로 잘라 바꿔요', async () => {
    const E = H.env();
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#library', local: { library: LIB } });
    await p.click('#shelfBtn');
    assert.equal(await p.locator('.shelf-row .ssp').count(), 3, '책등이 세 권 보여야 해요');
    await p.click('[data-scls]'); await p.waitForTimeout(200); assert.match(await text(p, '.shelfv'), /분류|00 /, '도서관 분류로 나뉘지 않았어요'); await p.click('[data-scls]'); await p.waitForTimeout(200);
    await p.click('[data-ssp="9788937460449"]'); await p.click('[data-qa="spine"]');
    await p.setInputFiles('#spCam input[type=file]', require('path').join(__dirname, 'spine.jpg'));
    await p.waitForSelector('.sp-out');   // 자동으로 잘라서 바로 미리 보기
    const ar0 = await p.evaluate(() => { const c = document.querySelector('.sp-out'); return c.width / c.height; });
    assert.ok(ar0 > .1 && ar0 < .25, '자동으로 자른 책등 비율이 이상해요: ' + ar0);
    await p.click('[data-spback]'); await p.waitForSelector('.sp-h');   // 직접 맞추기도 돼요
    await p.click('[data-spok]'); await p.waitForSelector('.sp-out');
    await p.click('[data-spuse]'); await p.waitForSelector('#spCam', { state: 'detached' });
    const sp = await p.evaluate(() => JSON.parse(localStorage.getItem('library')).find(b => b.isbn === '9788937460449').spine);
    assert.ok(sp?.id && sp.ar > 0 && sp.ar < 1, '책등 사진 정보가 저장돼야 해요');
    await p.waitForSelector('.ssp.photo img[src^="blob:"]');
    await p.context().close();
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

  it('[핵심] 스캔: 찍으면 카드가 뜨고, 왼쪽(서재에 꽂기)으로 밀어 꽂고, 되돌리고, 꽂은 책을 한 번에 정리해요', async () => {
    const E = H.env();
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#scan', local: { library: LIB } });
    const inLib = isbn => p.evaluate(i => JSON.parse(localStorage.library).some(b => b.isbn === i), isbn);
    await p.click('#isbnBtn'); await p.waitForTimeout(300);
    await p.fill('#qIn', '9788936434120'); await p.press('#qIn', 'Enter');
    await p.waitForSelector('#scanCard [data-sc=add]', { timeout: 8000 });
    assert.match(await text(p, '#scanCard'), /어디에 둘까요.*소년이 온다/);
    assert.ok(!(await inLib('9788936434120')), '고르기 전에는 서재에 넣지 않아요');
    // 카드를 왼쪽으로 밀면 서재에 꽂혀요
    const bx = await p.locator('#scanCard .sc-swipe').boundingBox();
    await p.mouse.move(bx.x + bx.width - 40, bx.y + bx.height / 2); await p.mouse.down(); await p.mouse.move(bx.x + bx.width - 200, bx.y + bx.height / 2, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(500);
    assert.ok(await inLib('9788936434120'), '왼쪽으로 밀었는데 서재에 안 들어갔어요');
    await p.click('[data-sc=undo]'); await p.waitForTimeout(300);
    assert.ok(!(await inLib('9788936434120')), '되돌리기가 안 돼요');
    await p.click('[data-sc=add]'); await p.waitForTimeout(300);
    assert.ok(await inLib('9788936434120'));
    // 이미 있는 책은 다시 꽂지 않아요
    await p.click('[data-sc=isbn]'); await p.waitForTimeout(300); await p.fill('#qIn', '9788937460449'); await p.press('#qIn', 'Enter'); await p.waitForTimeout(1200);
    assert.match(await text(p, '#scanCard'), /이미 서재에 있는 책/);
    // 정리: 꽂은 곳 한 번에 + 읽기 상태 바꾸기
    await p.click('.sc-go'); await p.waitForTimeout(500);
    assert.equal(await p.evaluate(() => location.hash), '#shelved');
    assert.match(await text(p, '#shH'), /1권/);
    await p.click('#shPlaces [data-pl="거실 책장 · 2단"]');
    await p.click('[data-shst="9788936434120"]'); await p.click('[data-shst="9788936434120"]'); await p.waitForTimeout(200);
    await p.click('#shGo'); await p.waitForTimeout(500);
    assert.equal(await p.evaluate(() => location.hash), '#library', '로그인한 사람은 서재로 가요');
    const b = await p.evaluate(() => JSON.parse(localStorage.library).find(b => b.isbn === '9788936434120'));
    assert.equal(b.shelf, '거실 책장 · 2단'); assert.equal(b.status, 'done');
    assert.deepEqual(E.errors, []);
  });
  it('스캔: 오른쪽(갖고 싶은 책)으로 고르면 갖고 싶은 책으로 담기고, 업데이트 안내는 한 번만 나와요', async () => {
    const E = H.env();
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#scan', local: { library: LIB, tipSwipe: 'false' } });
    await p.waitForSelector('#swTip', { timeout: 4000 });
    await p.click('#swTipGo'); await p.waitForTimeout(200);
    assert.equal(await p.locator('#swTip').count(), 0);
    await p.click('#isbnBtn'); await p.waitForTimeout(300);
    await p.fill('#qIn', '9788936434120'); await p.press('#qIn', 'Enter');
    await p.waitForSelector('#scanCard [data-sc=wish]', { timeout: 8000 });
    await p.click('[data-sc=wish]'); await p.waitForTimeout(300);
    const b = await p.evaluate(() => JSON.parse(localStorage.library).find(b => b.isbn === '9788936434120'));
    assert.ok(b && b.own === false && b.status === 'want', '갖고 싶은 책으로 담기지 않았어요');
    await p.reload(); await p.waitForTimeout(1500);
    assert.equal(await p.locator('#swTip').count(), 0, '안내가 다시 나왔어요');
    assert.deepEqual(E.errors, []);
  });
  it('갖고 싶은 책을 샀으면: 책 카드 「샀어요 · 서재로 옮기기」, 스캔하면 왼쪽(서재에 꽂기)으로 옮겨요', async () => {
    const E = H.env();
    const W = [{ isbn: '9788936434120', title: '소년이 온다', authors: ['한강'], status: 'want', own: false, addedAt: 1 }, { isbn: '9788937460449', title: '데미안', authors: ['헤르만 헤세'], status: 'want', own: false, addedAt: 2 }];
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#library', local: { library: W, libMode: JSON.stringify('shelf') } });
    const own = isbn => p.evaluate(i => JSON.parse(localStorage.library).find(b => b.isbn === i)?.own, isbn);
    await p.click('[data-f="wish"]'); await p.waitForTimeout(300);
    await p.click('[data-ssp="9788936434120"]'); await p.waitForSelector('[data-qa="own"]');
    await p.click('[data-qa="own"]'); await p.waitForTimeout(300);
    assert.equal(await own('9788936434120'), true, '카드에서 서재로 옮겨지지 않았어요');
    await p.evaluate(() => { location.hash = 'scan'; }); await p.waitForTimeout(800);
    await p.click('#isbnBtn'); await p.waitForTimeout(300); await p.fill('#qIn', '9788937460449'); await p.press('#qIn', 'Enter');
    await p.waitForSelector('#scanCard [data-sc=add]', { timeout: 8000 });
    assert.match(await text(p, '#scanCard'), /갖고 싶은 책에 있어요/);
    await p.click('#scanCard [data-sc=add]'); await p.waitForTimeout(300);
    assert.equal(await own('9788937460449'), true, '스캔으로 서재에 옮겨지지 않았어요');
    await p.click('[data-sc=undo]'); await p.waitForTimeout(300);
    assert.equal(await own('9788937460449'), false, '되돌리면 다시 갖고 싶은 책이어야 해요');
    assert.deepEqual(E.errors, []);
  });
});
