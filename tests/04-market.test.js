// 중고 거래: 공식 판매만 토스 결제, 회원끼리는 안전결제 숨김. 결제창을 닫으면 주문이 풀리고, 돌아오면 서버가 승인해요
'use strict';
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, text } = require('./harness');

let H; before(async () => { H = await setup(); }); after(async () => { await H.close(); });
const OFF = 'aaaaaaaa-0000-4000-8000-000000000001', C2C = 'aaaaaaaa-0000-4000-8000-000000000002';
function shop(E){
  E.DB.profiles.push({ id: 'u-off', nick: '꽂다 공식', friend_code: 'BOOK-000001', is_official: true }, { id: 'u-b', nick: '도윤', friend_code: 'BOOK-300000' });
  const at = new Date().toISOString();
  E.DB.listings.push(
    { id: OFF, seller: 'u-off', isbn: '9791190090018', book: { title: '아몬드', authors: ['손원평'] }, cond: 'good', price: 7000, offer: false, meet: true, ship: true, photos: [], status: 'on', created_at: at },
    { id: C2C, seller: 'u-b', isbn: '9788937460449', book: { title: '데미안', authors: ['헤르만 헤세'] }, cond: 'good', price: 4000, offer: true, meet: true, ship: false, photos: [], status: 'on', created_at: at });
}
const openListing = async (p, id) => { await p.locator(`[data-li="${id}"]`).first().click(); await p.waitForTimeout(800); };

describe('중고 거래', () => {
  it('회원끼리 거래에는 결제 버튼 대신 준비 중 안내가 보여요', async () => {
    const E = H.env(); shop(E);
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#market' });
    await openListing(p, C2C);
    assert.equal(await p.locator('#lsBuy').count(), 0);
    assert.match(await text(p, '#sheet'), /안전결제는 준비 중/);
    assert.deepEqual(E.errors, []);
  });

  it('[핵심] 공식 판매: 서버가 금액을 정하고, 결제창을 닫으면 주문이 풀려요', async () => {
    const E = H.env(); shop(E);
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#market' });
    await openListing(p, OFF);
    await p.click('#lsBuy'); await p.waitForSelector('#tossPM [data-fake-toss]', { timeout: 8000 });
    assert.equal(await p.evaluate(() => window.__toss.customerKey), 'u-me');
    await p.click('[data-way=ship]'); await p.waitForTimeout(300);
    await p.click('#coPay'); await p.waitForTimeout(500);
    assert.equal(E.DB.orders.length, 0, '배송지 없이 주문이 만들어졌어요');
    await p.fill('#coAddr', '제주시 어딘가 1'); await p.click('#coPay'); await p.waitForTimeout(1500);
    const req = await p.evaluate(() => JSON.parse(localStorage.getItem('__tossReq')));
    const o = E.DB.orders[0];
    assert.equal(req.orderId, o.id); assert.equal(req.orderName, '아몬드');
    assert.ok(await p.evaluate(() => window.__toss.calls.some(c => c[0] === 'setAmount' && c[1] === 10500)), '서버 금액(7,000+3,500)으로 맞추지 않았어요');
    assert.equal(o.status, 'canceled', '결제창을 닫았는데 주문이 남아 있어요');
    assert.equal(E.DB.listings.find(l => l.id === OFF).status, 'on');
    assert.deepEqual(E.errors, []);
  });

  it('토스에서 돌아오면 서버가 결제를 승인하고 결제 완료 화면을 보여줘요', async () => {
    const E = H.env(); shop(E);
    const oid = '7d3f0a52-1111-4222-8333-000000000099';
    E.DB.orders.push({ id: oid, listing_id: OFF, buyer: 'u-me', seller: 'u-off', isbn: '9791190090018', book: { title: '아몬드', authors: ['손원평'] }, price: 7000, ship_fee: 0, way: 'meet', status: 'pending', created_at: new Date().toISOString() });
    E.DB.listings.find(l => l.id === OFF).status = 'reserved';
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#market', query: `?toss=ok&paymentKey=tpk_test1&orderId=${oid}&amount=7000`, wait: 2500 });
    const call = E.rpcLog.find(r => r.fn === 'confirm_payment');
    assert.ok(call, 'confirm_payment를 부르지 않았어요');
    assert.equal(call.a.p_key, 'tpk_test1'); assert.equal(Number(call.a.p_amount), 7000);
    assert.equal(E.DB.orders[0].status, 'paid');
    assert.ok(!(await p.evaluate(() => location.search)).includes('paymentKey'), '주소창에 결제 키가 남아 있어요');
    assert.equal(await p.evaluate(() => location.hash), '#checkout');
    assert.deepEqual(E.errors, []);
  });

  it('결제에 실패하고 돌아오면 주문을 풀어요', async () => {
    const E = H.env(); shop(E);
    const oid = '7d3f0a52-1111-4222-8333-000000000098';
    E.DB.orders.push({ id: oid, listing_id: OFF, buyer: 'u-me', seller: 'u-off', book: { title: '아몬드' }, price: 7000, ship_fee: 0, way: 'meet', status: 'pending', created_at: new Date().toISOString() });
    E.DB.listings.find(l => l.id === OFF).status = 'reserved';
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#market', query: `?toss=fail&code=PAY_PROCESS_CANCELED&message=x&orderId=${oid}`, wait: 2500 });
    assert.equal(E.DB.orders[0].status, 'canceled');
    assert.equal(E.DB.listings.find(l => l.id === OFF).status, 'on');
    assert.equal(await p.evaluate(() => location.hash), '#market');
  });
});

/* 꽂다에 팔기: 회원 책을 꽂다가 사서 팔아요. 회원이 바로 택배로 보내고, 매입가 +20%를 포인트로 받아요 */
const BB = 'aaaaaaaa-0000-4000-8000-000000000003';
function buyback(E){
  shop(E);
  E.DB.listings.push({ id: BB, seller: 'u-b', isbn: '9788934972464', book: { title: '사피엔스', authors: ['유발 하라리'] }, cond: 'good', price: 6000, buyback_base: 5000, payout: 5250, buyback_method: 'points', buyback: true, offer: false, meet: false, ship: true, photos: [], status: 'on', created_at: new Date().toISOString() });
}
const bbOrder = (E, st) => { const o = { id: '7d3f0a52-1111-4222-8333-000000000077', listing_id: BB, buyer: 'u-me', seller: 'u-b', isbn: '9788934972464', book: { title: '사피엔스' }, price: 6000, ship_fee: 3500, way: 'ship', address: '홍길동 · 010-0000-0000 · 제주시 어딘가', status: st, buyback: true, payout: 5250, buyback_method: 'points', payout_status: 'pending', points_used: 0, method: 'toss', created_at: new Date().toISOString() };
  E.DB.orders.push(o); E.DB.listings.find(l => l.id === BB).status = 'reserved'; return o; };

describe('꽂다에 팔기', () => {
  it('[핵심] 판매 화면: 기본이 꽂다에 팔기이고, 판매가 120% · 현금 90% · 포인트 105%를 보여주고, 고른 정산 방식으로 택배로만 올려요', async () => {
    const E = H.env();
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#sell', local: { library: [{ isbn: '9788934972464', title: '사피엔스', authors: ['유발 하라리'], status: 'done', addedAt: 1, own: true }] } });
    await p.waitForSelector('#bbPick');
    assert.equal(await p.locator('[data-bb=true]').getAttribute('aria-checked'), 'true');
    await p.fill('#sbPrice', '5000');
    assert.match(await text(p, '#sbBB'), /마켓 판매가 6,000원 · 현금 정산 4,500원 · 포인트 정산 5,250P/);
    await p.click('[data-bbmethod="cash"]'); await p.waitForTimeout(200);
    await p.click('#sellGo'); await p.waitForTimeout(1500);
    const l = E.DB.listings[0];
    assert.equal(l.buyback, true); assert.equal(l.buyback_method, 'cash', '고른 정산 방식(현금)이 저장되지 않았어요'); assert.equal(l.payout, 4500); assert.equal(l.price, 6000); assert.equal(l.meet, false); assert.equal(l.ship, true); assert.equal(l.lat, null);
    assert.deepEqual(E.errors, []);
  });

  it('구매자: 꽂다 판매로 보이고, 포인트를 절반까지 쓰고, 결제창을 닫으면 포인트가 돌아와요', async () => {
    const E = H.env(); buyback(E);
    E.DB.points.push({ id: 'P1', user_id: 'u-me', delta: 6000, kind: 'admin', label: '시험', created_at: new Date().toISOString() });
    const p = await E.open({ user: 'u-me', nick: '책벌레', hash: '#market' });
    assert.match(await text(p, `[data-li="${BB}"]`), /꽂다 판매/);
    assert.doesNotMatch(await text(p, `[data-li="${BB}"]`), /도윤/);
    await openListing(p, BB);
    assert.doesNotMatch(await text(p, '#sheet'), /도윤/);
    assert.equal(await p.locator('#ofForm').count(), 0);
    await p.click('#lsBuy'); await p.waitForSelector('#tossPM [data-fake-toss]', { timeout: 8000 });
    assert.equal(await p.locator('[data-way]').count(), 0, '꽂다 매입 상품은 택배로만');
    await p.click('#coPts'); await p.waitForTimeout(300);
    assert.match(await text(p, '.co-sum'), /−4,750원/);   // (6,000 + 3,500)의 절반
    await p.fill('#coAddr', '홍길동 · 010-0000-0000 · 제주시 어딘가'); await p.click('#coPay'); await p.waitForTimeout(1500);
    assert.equal(E.rpcLog.find(r => r.fn === 'start_order').a.p_points, 4750);
    assert.ok(await p.evaluate(() => window.__toss.calls.some(c => c[0] === 'setAmount' && c[1] === 4750)), '포인트를 뺀 금액으로 결제하지 않았어요');
    assert.equal(E.DB.orders[0].status, 'canceled');
    assert.equal(E.DB.points.reduce((a, x) => a + x.delta, 0), 6000, '결제창을 닫았는데 포인트가 돌아오지 않았어요');
    assert.deepEqual(E.errors, []);
  });

  it('회원: 주문이 오면 송장 번호를 적어 보내고, 구매자가 받으면 포인트(매입 기준가 105%, 택배비 포함)를 받아요', async () => {
    const E = H.env(); buyback(E); const o = bbOrder(E, 'paid');
    const p = await E.open({ user: 'u-b', nick: '도윤', hash: '#pay' });
    await p.click(`[data-oid="${o.id}"]`); await p.waitForTimeout(500);
    assert.match(await text(p, '#sheet'), /꽂다 매입 주문/);
    assert.match(await text(p, '#sheet'), /제주시 어딘가/);
    assert.match(await text(p, '#sheet'), /8,750P/);   // 5,000 × 1.05 + 3,500
    await p.click('#odSend'); await p.waitForTimeout(300);
    assert.equal(o.status, 'paid', '송장 번호 없이 보냈어요');
    await p.fill('#odShip', 'CJ 1234-5678'); await p.click('#odSend'); await p.waitForTimeout(800);
    assert.equal(o.status, 'sent'); assert.equal(o.ship_no, 'CJ 1234-5678');

    const q = await E.open({ user: 'u-me', nick: '책벌레', hash: '#pay' });
    await q.click(`[data-oid="${o.id}"]`); await q.waitForTimeout(500);
    assert.match(await text(q, '#sheet'), /판매자\s*꽂다/);
    assert.match(await text(q, '#sheet'), /CJ 1234-5678/);
    await q.click('#odOk'); await q.waitForTimeout(800);
    assert.equal(o.status, 'confirmed'); assert.equal(o.payout_status, 'paid');
    assert.equal(E.DB.points.filter(x => x.user_id === 'u-b').reduce((a, x) => a + x.delta, 0), 8750);
    await p.goto(p.url().replace(/#.*/, '#my')); await p.waitForTimeout(1500);
    await p.click('[data-my=points]'); await p.waitForTimeout(500);
    assert.match(await text(p, '#sheet'), /8,750P/);
    assert.deepEqual(E.errors, []);
  });
});
