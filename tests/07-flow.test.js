// 개선한 사용자 흐름: 가입 없이 시작 → 비추면 꽂힘 → 한 번에 정리 → 저장할 때 가입,
// 책 정보의 큰 버튼(읽기 시작 → 쪽 기록 → 한 줄 독후감), 책에서 바로 빌려주기 · 팔기, 홈의 오늘 챙길 일
'use strict';
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, text, seoulDay, todoFind, todoTexts } = require('./harness');

let H; before(async () => { H = await setup(); }); after(async () => { await H.close(); });
const hash = p => p.evaluate(() => location.hash);
const day = n => seoulDay(n);
const book = (o = {}) => ({ isbn: '9788934972464', title: '사피엔스', authors: ['유발 하라리'], status: 'want', pages: 600, price: '22,000원', addedAt: 1, own: true, ...o });
const libOf = p => p.evaluate(() => JSON.parse(localStorage.library));

describe('개선한 사용자 흐름', () => {
  it('[핵심] 가입 없이 시작해서 책을 꽂고, 정리한 뒤 저장할 때 가입을 권해요', async () => {
    const E = H.env();
    const p = await E.open({ hash: '' });
    assert.equal(await hash(p), '#welcome');
    await p.click('#v-welcome .fl-go'); await p.waitForTimeout(300);
    assert.equal(await hash(p), '#purpose');
    assert.equal(await text(p, '#goalNext'), '1개 골랐어요 · 다음');
    await p.click('[data-goal=shelf]'); await p.waitForTimeout(100);
    assert.ok(await p.isDisabled('#goalNext'), '하나도 안 고르면 다음으로 못 가요');
    await p.click('[data-goal=lend]'); await p.click('[data-goal=log]');
    await p.click('#goalNext'); await p.waitForTimeout(300);
    assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.purpose)), ['lend', 'log']);
    assert.equal(await hash(p), '#camintro');
    await p.click('#camNo'); await p.waitForTimeout(900);
    assert.equal(await hash(p), '#scan');
    await p.fill('#qIn', '9788936434120'); await p.press('#qIn', 'Enter');
    await p.waitForSelector('#scanCard [data-sc=add]', { timeout: 8000 }); await p.click('#scanCard [data-sc=add]');   // 찍은 책은 「서재에 꽂기」로 골라요
    await p.waitForSelector('#scanCard [data-sc=undo]', { timeout: 8000 });
    await p.click('[data-sc=isbn]'); await p.waitForTimeout(300); await p.fill('#qIn', '9788937460449'); await p.press('#qIn', 'Enter');
    await p.waitForSelector('#scanCard [data-sc=add]', { timeout: 8000 }); await p.click('#scanCard [data-sc=add]');
    await p.waitForFunction(() => document.querySelector('.sc-go')?.textContent.includes('2권'), null, { timeout: 8000 });
    await p.click('.sc-go'); await p.waitForTimeout(400);
    assert.match(await text(p, '#shH'), /2권을 서재에 꽂았어요/);
    // 표지 사진은 줄 안의 작은 칸을 넘지 않아요 (글자와 겹치지 않게)
    const box = await p.locator('#shBooks .fl-row').nth(1).boundingBox(), img = await p.locator('#shBooks .fl-row .sp img').first().boundingBox();
    assert.ok(img && img.width <= 31 && img.height <= 45 && img.y >= box.y - 1, '표지가 칸 밖으로 커졌어요: ' + JSON.stringify(img));
    // 내 책이 아닌 게 들어왔으면 ✕로 빼요
    await p.click('[data-shrm="9788936434120"]'); await p.waitForTimeout(200);
    assert.match(await text(p, '#shH'), /1권을/);
    assert.ok(!(await libOf(p)).some(b => b.isbn === '9788936434120'));
    await p.click('#shPlaces [data-pl="침실 책장"]');
    assert.match(await text(p, '#shGo'), /저장하기/);
    await p.click('#shGo'); await p.waitForTimeout(500);
    assert.equal(await hash(p), '#save', '로그인 안 한 사람은 저장 화면으로 가요');
    assert.match(await text(p, '#saveTop'), /꽂은 책 1권을/);
    assert.ok((await libOf(p)).every(b => b.shelf === '침실 책장'));
    await p.click('#saveLater'); await p.waitForTimeout(400);
    assert.equal(await hash(p), '#library');
    assert.deepEqual(E.errors, []);
  });

  it('바코드 스캔 없이 게스트로 바로 홈에 들어갈 수 있어요', async () => {
    const E = H.env();
    const p = await E.open({ hash: '' });
    await p.click('#v-welcome .fl-go'); await p.waitForTimeout(200);
    await p.click('#goalNext'); await p.waitForTimeout(250);   // '책장 정리'는 처음부터 골라져 있어요
    assert.equal(await hash(p), '#camintro');
    await p.click('#camSkip'); await p.waitForTimeout(250);
    assert.equal(await hash(p), '#home');
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.browse)), true);
    assert.deepEqual(E.errors, []);
  });

  it('책 정보: 큰 버튼이 읽기 시작 → 쪽 기록 → 한 줄 독후감으로 바뀌어요', async () => {
    const E = H.env();
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#library', local: { library: [book()] } });
    await p.click('#books [data-isbn="9788934972464"]'); await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelector('[data-qa=info]')?.click()); await p.waitForTimeout(500);
    assert.equal(await hash(p), '#result');
    assert.equal(await text(p, '#primary'), '읽기 시작하기');
    assert.ok(await p.locator('[data-bk=lend]').isVisible() && await p.locator('[data-bk=sell]').isVisible());
    await p.click('#primary'); await p.waitForSelector('#rcV');
    await p.click('[data-rq="50"]'); await p.click('[data-rq="20"]'); await p.click('[data-rd="1"]');
    assert.match(await text(p, '#rcH'), /오늘 71쪽 읽었어요 · 529쪽 남았어요/);
    await p.click('#rcGo'); await p.waitForTimeout(400);
    let b = (await libOf(p))[0];
    assert.equal(b.status, 'reading'); assert.equal(b.page, 71);
    assert.equal(await text(p, '#primary'), '오늘 읽은 쪽 기록하기');
    await p.click('#primary'); await p.waitForSelector('#rcV'); await p.click('[data-rq=end]'); await p.click('#rcGo');
    await p.waitForSelector('#fsGo');
    assert.equal((await libOf(p))[0].status, 'done');
    await p.click('#fsGo'); await p.waitForSelector('#qrGo');
    await p.click('[data-sr="5"]'); await p.fill('#qrIn', '인류 역사를 한 번에 훑는 책'); await p.click('[data-vis=friends]');
    await p.click('#qrGo'); await p.waitForSelector('#qdWrap');
    const rv = await p.evaluate(() => JSON.parse(localStorage.reviews)[0]);
    assert.equal(rv.rating, 5); assert.equal(rv.vis, 'friends'); assert.equal(rv.status, 'pub'); assert.equal(rv.isbn, '9788934972464');
    await p.evaluate(() => document.querySelector('#veil').click()); await p.waitForTimeout(300);
    assert.equal(await text(p, '#primary'), '내 독후감 보기');
    assert.deepEqual(E.errors, []);
  });

  it('책에서 바로 빌려주고, 친구가 받았어요를 누르면 대출이 시작돼요', async () => {
    const E = H.env();
    E.DB.profiles.push({ id: 'u-a', nick: '하은', friend_code: 'BOOK-200000' });
    E.DB.friendships.push({ requester: 'u-me', addressee: 'u-a', status: 'accepted' });
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#library', local: { library: [book({ status: 'done' })] } });
    await p.click('#books [data-isbn="9788934972464"]'); await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelector('[data-qa=info]')?.click()); await p.waitForTimeout(500);
    await p.click('[data-bk=lend]'); await p.waitForSelector('#lfSend');
    assert.ok(await p.isDisabled('#lfSend'));
    await p.click('[data-fr="u-a"]'); await p.click('[data-wk="3"]');
    assert.equal(await text(p, '#lfSend'), '하은님에게 빌려주기');
    await p.click('#lfSend'); await p.waitForSelector('#lfToLoans');
    const l = E.DB.loans[0];
    assert.equal(l.status, 'offered'); assert.equal(l.weeks, 3); assert.equal(l.borrower, 'u-a');
    // 친구 쪽: 홈의 오늘 챙길 일에 '빌려준대요'가 떠요
    const A = await E.open({ user: 'u-a', nick: '하은', hash: '#home', wait: 2500 });
    assert.match(await text(A, '#todo'), /책벌레님이 『사피엔스』를 빌려준대요/);
    assert.match(await text(A, '#homeH'), /오늘 챙길 일이 1개 있어요/);
    await A.click('#todo [data-tda=offOk]'); await A.waitForTimeout(600);
    assert.equal(l.status, 'active'); assert.ok(l.due);
    assert.deepEqual(E.errors, []);
  });

  it('책에서 바로 팔기: 상태를 고르면 값을 추천하고 바로 올려요', async () => {
    const E = H.env();
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#library', local: { library: [book({ status: 'done' })] } });
    await p.click('#books [data-isbn="9788934972464"]'); await p.waitForTimeout(300);
    await p.evaluate(() => document.querySelector('[data-qa=info]')?.click()); await p.waitForTimeout(500);
    await p.click('[data-bk=sell]'); await p.waitForSelector('#slGo');
    assert.equal(await text(p, '#slGo'), '11,000원에 꽂다에 팔기');   // 정가 22,000원 × 상(50%) · 기본은 꽂다에 팔기
    assert.match(await text(p, '#slBB'), /마켓 판매가 13,200원 · 현금 정산 9,900원 · 포인트 정산 11,550P/);   // 매입 기준가 11,000 → 판매 120% · 현금 90% · 포인트 105%
    assert.equal(await p.locator('#slM [data-bbmethod]').count(), 2, '간단 판매 창에 정산 방식 선택이 없어요');
    await p.click('[data-bb=false]'); assert.equal(await text(p, '#slGo'), '11,000원에 올리기');
    await p.click('[data-cd=best]'); assert.equal(await text(p, '#slGo'), '13,000원에 올리기');
    await p.click('[data-pd="-500"]'); assert.equal(await text(p, '#slGo'), '12,500원에 올리기');
    await p.context().grantPermissions([]);
    await p.evaluate(() => { navigator.geolocation.getCurrentPosition = (ok, no) => no({ code: 1 }); });
    await p.click('#slGo'); await p.waitForTimeout(1500);
    assert.equal(E.DB.listings.length, 1);
    assert.equal(E.DB.listings[0].price, 12500); assert.equal(E.DB.listings[0].cond, 'best'); assert.equal(E.DB.listings[0].buyback, false);
    assert.equal(await hash(p), '#market');
    assert.deepEqual(E.errors, []);
  });

  it('홈: 늦은 반납이 맨 위에 오고, 반납 알림을 바로 보내요', async () => {
    const E = H.env();
    E.DB.profiles.push({ id: 'u-a', nick: '하은', friend_code: 'BOOK-200000' });
    E.DB.loans.push({ id: 'L1', lender: 'u-me', borrower: 'u-a', isbn: '9791190090018', book: { title: '아몬드', authors: ['손원평'] }, status: 'active', due: day(-3), weeks: 2, created_at: new Date().toISOString(), accepted_at: new Date(Date.now() - 17 * 864e5).toISOString() });
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#home', wait: 2500, local: { library: [book({ status: 'reading', page: 100 })] } });
    const first = await text(p, '#todo .td');
    assert.match(first, /하은님이 『아몬드』를 아직 안 돌려줬어요/); assert.match(first, /3일 지남/); assert.match(first, /연체료 300원/);
    await p.click('#todo [data-tda=nudge]'); await p.waitForTimeout(500);
    assert.ok(E.DB.loans[0].nudged_at, '반납 알림이 안 갔어요');
    // 읽는 중 카드: +10쪽
    await todoFind(p, '#todo [data-tda^="p10:"]'); await p.click('#todo [data-tda^="p10:"]'); await p.waitForTimeout(300);
    assert.equal((await libOf(p))[0].page, 110);
    // 오늘은 숨기기
    assert.equal(await p.locator('#todo .td').count(), 1, '카드는 한 번에 하나만 보여요');
    const was = await text(p, '#todo .td');
    await p.click('#todo [data-tdx="0"]'); await p.waitForTimeout(200);
    assert.notEqual(await p.locator('#todo .td').count() ? await text(p, '#todo .td') : '', was, '닫으면 다음 카드가 나와요');
    assert.deepEqual(E.errors, []);
  });

  it('[핵심] 서재에서 빼기: 팔았어요는 읽은 기록을 남기고, 잘못 꽂았어요는 지우고, 다시 비추면 다시 꽂혀요', async () => {
    const E = H.env();
    const LIB2 = [book({ status: 'done', doneAt: Date.now() }), { isbn: '9791190090018', title: '아몬드', authors: ['손원평'], status: 'want', addedAt: 2, own: true }];
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#library', local: { library: LIB2 } });
    await p.click('#books [data-isbn="9788934972464"]'); await p.waitForTimeout(300);
    await p.click('[data-qa=remove]'); await p.waitForSelector('[data-gw=sold]');
    assert.match(await text(p, '#sheet'), /읽은 기록과 독후감은 결산에 그대로 남아요/);
    await p.click('[data-gw=sold]'); await p.waitForTimeout(300);
    let L = await libOf(p);
    assert.equal(L.find(b => b.isbn === '9788934972464').gone.why, 'sold', '다 읽은 책은 기록이 남아야 해요');
    assert.equal(await p.locator('#books [data-isbn="9788934972464"]').count(), 0, '서재 목록에서는 빠져야 해요');
    assert.match(await text(p, '#filters'), /떠나보낸 책 1/);
    assert.match(await text(p, '#filters'), /전체 1/);
    // 잘못 꽂은 책: 갖고 싶은 책으로 옮길지 물어요 → 옮기기
    await p.click('#books [data-isbn="9791190090018"]'); await p.waitForTimeout(300);
    await p.click('[data-qa=remove]'); await p.waitForSelector('[data-gw=mistake]'); await p.click('[data-gw=mistake]'); await p.waitForSelector('#wkWish');
    await p.click('#wkWish'); await p.waitForTimeout(300);
    L = await libOf(p);
    assert.equal(L.find(b => b.isbn === '9791190090018')?.own, false, '갖고 싶은 책으로 옮기지 않았어요');
    assert.match(await text(p, '#filters'), /갖고 싶은 책 1/);
    // 떠나보낸 책을 다시 비추면 읽은 기록 그대로 다시 꽂혀요
    await p.evaluate(() => { location.hash = 'scan'; }); await p.waitForTimeout(600);
    await p.click('#isbnBtn'); await p.waitForTimeout(300); await p.fill('#qIn', '9788934972464'); await p.press('#qIn', 'Enter'); await p.waitForTimeout(800);
    L = await libOf(p); const b = L.find(x => x.isbn === '9788934972464');
    assert.ok(!b.gone); assert.equal(b.status, 'done');
    assert.deepEqual(E.errors, []);
  });

  it('서재: 빠른 메뉴에서 바로 갖고 싶은 책으로, 검색칸 옆 「새 책 찾기」로 바로 검색, 넓은 화면은 메뉴를 접을 수 있어요', async () => {
    const E = H.env();
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#library', local: { library: [book()] }, viewport: { width: 1366, height: 768 } });
    await p.click('#books [data-isbn="9788934972464"]'); await p.waitForTimeout(400);
    if (await p.locator('[data-qa=wish]').count()){ await p.click('[data-qa=wish]'); await p.waitForTimeout(300); assert.equal((await libOf(p))[0].own, false, '갖고 싶은 책으로 옮기지 않았어요'); }
    await p.evaluate(() => { location.hash = 'library'; }); await p.waitForTimeout(300);
    await p.fill('#q', '없는책제목'); await p.waitForTimeout(300);
    await p.click('#libAdd'); await p.waitForSelector('#qIn');
    assert.equal(await p.inputValue('#qIn'), '없는책제목', '서재 검색어로 바로 새 책을 찾지 않았어요');
    await p.click('#sheet [data-x], #veil', { position: { x: 5, y: 5 } }).catch(() => {}); await p.keyboard.press('Escape');
    const w0 = await p.evaluate(() => document.querySelector('nav.tabs').getBoundingClientRect().width);
    await p.click('#navFold'); await p.waitForTimeout(200);
    const w1 = await p.evaluate(() => document.querySelector('nav.tabs').getBoundingClientRect().width);
    assert.ok(w1 < w0, '메뉴가 접히지 않았어요');
    assert.equal(await p.evaluate(() => JSON.parse(localStorage.navMin)), true, '접은 상태를 기억하지 않았어요');
    await p.click('#navPhone'); await p.waitForSelector('#phCopy');
    assert.match(await text(p, '#sheet'), /휴대폰에서도 꽂다를 써요/);
    assert.deepEqual(E.errors, []);
  });

  it('서재 「갖고 싶은 책」 칸에서 새 책 찾기로 고른 책은 갖고 싶은 책으로 담아요', async () => {
    const E = H.env();
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#library', local: { library: [book()] } });
    await p.click('[data-f="wish"]'); await p.waitForTimeout(200);
    await p.click('#libAdd'); await p.waitForSelector('#qIn');
    await p.fill('#qIn', '9788936434120'); await p.press('#qIn', 'Enter');
    await p.waitForSelector('#res #toLib', { timeout: 8000 }); await p.waitForTimeout(300);
    assert.equal(await text(p, '#primary'), '♡ 갖고 싶은 책에 담기');
    await p.click('#primary'); await p.waitForTimeout(400);
    const b = (await libOf(p)).find(x => x.isbn === '9788936434120');
    assert.equal(b?.own, false, '갖고 싶은 책으로 담지 않았어요');
    assert.match(await text(p, '#filters'), /갖고 싶은 책 1/);
    assert.deepEqual(E.errors, []);
  });
  it('옛 주소에서 넘어온 이 기기 기록(#import=)을 서재에 합쳐요', async () => {
    const E = H.env();
    const data = { v: 1, lib: [{ isbn: '9788936434120', title: '소년이 온다', authors: ['한강'], own: true, status: 'done', addedAt: 5 }, book()], reviews: [], profile: { nick: '옛손님', via: 'local' } };
    const enc = require('zlib').gzipSync(Buffer.from(JSON.stringify(data))).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const p = await E.open({ hash: '#import=' + enc, local: { library: [book()] } });
    await p.waitForTimeout(800);
    const L = await libOf(p);
    assert.ok(L.some(b => b.isbn === '9788936434120'), '옮겨 온 책이 없어요');
    assert.equal(L.filter(b => b.isbn === book().isbn).length, 1, '같은 책이 두 번 들어갔어요');
    assert.doesNotMatch(await p.evaluate(() => location.hash), /import/, '주소창에 기록이 남았어요');
    assert.deepEqual(E.errors, []);
  });
  it('처음 보는 책: 도서관 · 구매가 위에 있고, 갖고 싶은 책에 담았다가 샀어요로 서재에 꽂아요', async () => {
    const E = H.env();
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#home', local: { library: [] } });
    await p.fill('#hsIn', '9788936434120'); await p.press('#hsIn', 'Enter');
    await p.waitForSelector('#res #toLib', { timeout: 8000 }); await p.waitForTimeout(300);
    assert.equal(await p.locator('#res [data-own]').count(), 0, '소장 여부 고르기는 없어야 해요');
    assert.equal(await p.locator('#res [data-st]').count(), 3, '처음 보는 책도 읽기 상태를 먼저 골라요');
    assert.ok((await p.locator('#res [data-st]').first().boundingBox()).y < (await p.locator('#toLib').boundingBox()).y, '읽기 상태가 도서관 · 구매보다 위에 있어야 해요');
    const y = async sel => (await p.locator(sel).boundingBox()).y;
    assert.ok(await y('#toLib') < await y('#bookRevs'), '도서관 찾기가 독후감보다 위에 있어야 해요');
    assert.equal(await text(p, '#resAlt'), '내 책이 아니에요');
    assert.equal(await text(p, '#primary'), '내 서재에 꽂기');
    await p.click('#resAlt'); await p.waitForSelector('[data-nb=wish]'); await p.click('[data-nb=wish]'); await p.waitForTimeout(300);
    let b = (await libOf(p))[0]; assert.equal(b.own, false);
    assert.ok(!(await p.locator('#resAlt').isVisible()));
    assert.equal(await text(p, '#primary'), '샀어요 · 서재에 꽂기');
    await p.click('#primary'); await p.waitForTimeout(300);
    b = (await libOf(p))[0]; assert.equal(b.own, true);
    assert.ok(await p.locator('#res [data-st]').count() === 3, '서재에 꽂으면 읽기 상태가 보여요');
    assert.equal(await text(p, '#primary'), '읽기 시작하기');
    assert.deepEqual(E.errors, []);
  });

  it('가지지 않은 책도 빌려 읽는 책으로 기록하고, 샀으면 내 책으로 옮겨요', async () => {
    const E = H.env();
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#home', local: { library: [] } });
    await p.fill('#hsIn', '9788934972464'); await p.press('#hsIn', 'Enter');
    await p.waitForSelector('#res #toLib', { timeout: 8000 });
    await p.click('#res [data-st=reading]'); await p.waitForTimeout(200);
    await p.click('#resAlt'); await p.waitForSelector('[data-nb=read]');
    assert.match(await text(p, '#sheet'), /읽는 중인 책으로 기록해요/);
    await p.click('[data-nb=read]'); await p.waitForTimeout(300);
    let b = (await libOf(p))[0];
    assert.equal(b.own, false); assert.equal(b.borrowed, true); assert.equal(b.status, 'reading');
    assert.equal(await p.locator('#res [data-st]').count(), 3, '빌려 읽는 책도 읽기 상태를 골라요');
    assert.equal(await p.locator('[data-bk=lend]').count(), 0, '빌린 책은 빌려주기 · 팔기가 없어요');
    assert.equal(await text(p, '#primary'), '오늘 읽은 쪽 기록하기');
    assert.match(await text(p, '#boughtTag'), /빌려 읽는 책/);
    // 서재 전체에 '빌림'으로 보이고, 갖고 싶은 책에는 안 보여요
    await p.evaluate(() => { location.hash = 'library'; }); await p.waitForTimeout(400);
    assert.match(await text(p, '#books'), /읽는 중 · 빌림/);
    assert.match(await text(p, '#filters'), /읽는 중 1/);
    // 샀어요 → 내 책
    await p.click('#books [data-isbn="9788934972464"]'); await p.waitForTimeout(500);
    await p.click('#boughtTag'); await p.waitForTimeout(300);
    b = (await libOf(p))[0]; assert.equal(b.own, true); assert.ok(!b.borrowed);
    assert.ok(await p.locator('[data-bk=lend]').count() === 1);
    assert.deepEqual(E.errors, []);
  });

  it('홈 화면에 추가: 아이폰은 설치 카드와 사파리 안내, 카카오톡 안에서는 브라우저로 열라고 알려요', async () => {
    const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
    const E = H.env();
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#home', ua: IOS, local: { library: [book()] } });
    await p.waitForSelector('#todo .td'); assert.ok(await todoFind(p, '#todo [data-tda=install]'), '설치 카드가 없어요');
    await p.click('#todo [data-tda=install]'); await p.waitForSelector('#inDone');
    assert.match(await text(p, '#sheet'), /공유 버튼.*홈 화면에 추가/);
    await p.click('#inDone'); await p.waitForTimeout(300);
    assert.equal(await p.locator('#todo [data-tda=install]').count(), 0, '추가했다고 하면 카드가 사라져요');
    const K = await E.open({ user: 'u-me', nick: '책벌레', hash: '#home', ua: IOS + ' KAKAOTALK 10.0.0', local: { library: [book()] } });
    await K.waitForSelector('#todo .td'); await todoFind(K, '#todo [data-tda=install]'); await K.click('#todo [data-tda=install]'); await K.waitForSelector('#inDone');
    assert.match(await text(K, '#sheet'), /카카오톡 · 인스타 안에서는 추가할 수 없어요/);
    assert.deepEqual(E.errors, []);
  });
  it('[핵심] 카카오 · 구글에서 돌아오면(?code=) 시작 화면에 머물지 않고 한 번에 홈으로 가요', async () => {
    const E = H.env();
    const p = await E.open({ user: 'u-me', nick: '책벌레', provider: 'kakao', hash: '#welcome', query: '?code=abc', local: { profile: 'null' }, wait: 3000 });
    assert.equal(await hash(p), '#home', '로그인하고 돌아왔는데 홈으로 가지 않았어요 (두 번 눌러야 했던 문제)');
    assert.deepEqual(E.errors, []);
  });
});
