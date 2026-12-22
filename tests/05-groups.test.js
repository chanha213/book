// 모임·수업: 선생님이 반을 만들고 숙제를 내면, 학생이 코드로 들어와 진도·질문·독서록을 내고, 선생님이 AI 초안으로 첨삭해 돌려줘요
'use strict';
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { setup, text } = require('./harness');

let H; before(async () => { H = await setup(); }); after(async () => { await H.close(); });
const LIB = [{ isbn: '9791190090018', title: '아몬드', authors: ['손원평'], status: 'reading', pages: 264, addedAt: 1 }];
const LOG = '윤재는 감정을 느끼지 못하는 소년이다. 할머니와 엄마의 사랑 속에서 자란 윤재는 세상을 배우기 위해 노력한다. 엄청 엄청 놀랐던 장면은 곤이와 만나는 부분이었다. 나는 이 책을 읽고 공감이 무엇인지 다시 생각하게 되었다. '.repeat(5);

describe('모임·수업', () => {
  it('[핵심] 반 만들기 → 숙제 → 학생 참여·질문·독서록 → AI 첨삭 초안 → 선생님이 고쳐서 돌려주기', async () => {
    const E = H.env();
    const T = await E.open({ user: 'u-t', nick: '김선생', hash: '#groups', local: { library: LIB }, wait: 2000 });
    await T.click('.gempty a.sbtn'); await T.waitForTimeout(400);
    await T.click('#gcBook'); await T.click('[data-gb="m0"]'); await T.waitForTimeout(300); await T.fill('#gcName', '겨울방학 독서 교실'); await T.click('#gcGo'); await T.waitForTimeout(1200);
    assert.equal(E.DB.groups.length, 1); assert.equal(E.DB.groups[0].name, '겨울방학 독서 교실');
    const code = (await T.textContent('.gcodebig')).trim();
    assert.equal(code, E.DB.groups[0].code);
    await T.click('#veil', { position: { x: 10, y: 10 } }); await T.waitForTimeout(300);
    await T.click('a[href="#gassign"]'); await T.waitForTimeout(500);
    await T.click('#gaGo'); await T.waitForTimeout(1200);
    assert.equal(E.DB.assignments.length, 1); assert.equal(E.DB.assignments[0].book.title, '아몬드');

    // 학생: 코드(소문자로 넣어도 됨)로 참여
    const S = await E.open({ user: 'u-s', nick: '서연', hash: '#groups', local: { library: LIB }, wait: 2000 });
    await S.click('.gempty [data-gjoin]'); await S.waitForTimeout(300);
    await S.fill('#gjIn', code.toLowerCase()); await S.click('#gjForm .sbtn'); await S.waitForTimeout(2000);
    assert.ok(E.DB.group_members.some(m => m.user_id === 'u-s' && m.role === 'member'), '학생이 반에 안 들어갔어요');
    for (let i = 0; i < 3; i++){ await S.click('[data-gpg="1"]'); await S.waitForTimeout(100); }
    await S.waitForTimeout(900);
    assert.ok(E.DB.assign_progress.some(r => r.user_id === 'u-s'), '진도가 저장되지 않았어요');
    // 질문 2개 + 공감
    await S.click('[data-gtask="q"]'); await S.waitForTimeout(500);
    await S.fill('#gqPage', '12'); await S.fill('#gqIn', '주인공은 왜 감정을 못 느낄까요?'); await S.click('#gqSend'); await S.waitForTimeout(500);
    await S.fill('#gqIn', '할머니는 어떤 사람일까?'); await S.click('#gqSend'); await S.waitForTimeout(500);
    assert.equal(E.DB.group_questions.length, 2);
    // 독서록
    await S.goto(E.base + '/index.html#groups'); await S.waitForTimeout(900);
    await S.click('[data-gtask="log"]'); await S.waitForTimeout(500);
    await S.fill('#glTitle', '감정을 배우는 소년');
    await S.evaluate(() => { document.getElementById('glText').dataset.allow = 1; });   // 붙여넣기 막기를 테스트에서만 풀어요
    await S.fill('#glText', LOG); await S.click('#glGo'); await S.waitForTimeout(800);
    assert.equal(E.DB.reading_logs.length, 1); assert.equal(E.DB.reading_logs[0].status, 'wait');

    // 선생님: AI 첨삭 초안 받기
    await T.goto(E.base + '/index.html#groups'); await T.reload(); await T.waitForTimeout(2200);
    await T.click('[data-gtab="log"]'); await T.waitForTimeout(300); await T.click('[data-glog-view]'); await T.waitForTimeout(1200);
    await T.click('[data-ai="go"]'); await T.waitForTimeout(300);
    assert.ok(await T.locator('#aiOk').isVisible(), 'AI 사용 안내(동의) 창이 없어요');
    await T.click('#aiOk');
    await T.waitForFunction(() => document.querySelectorAll('#gcText [data-gn]').length > 0, null, { timeout: 20000 });
    const marks = await T.$$eval('#gcText [data-gn]', a => a.map(x => x.textContent));
    assert.ok(marks.some(m => m.startsWith('엄청 엄청 놀랐던')), '고칠 곳 표시가 없어요');
    assert.ok(!marks.some(m => m.startsWith('본문에 없는 말')), '본문에 없는 구절에 표시가 붙었어요');
    await T.click('#gcText [data-gn]'); await T.waitForTimeout(200);
    await T.click('[data-gcedit]'); await T.waitForTimeout(200); await T.fill('#gneT', '선생님이 고친 칭찬'); await T.click('#gneGo'); await T.waitForTimeout(200);
    await T.click('#gcSend'); await T.waitForTimeout(800);
    const L = E.DB.reading_logs[0];
    assert.notEqual(L.status, 'wait', '첨삭을 돌려주지 않았어요');
    assert.ok(L.notes.length >= 2);
    assert.ok(L.notes.some(n => n.t === '선생님이 고친 칭찬'), '선생님이 고친 내용이 반영되지 않았어요');
    assert.deepEqual(E.errors, []);
  });
  it('[핵심] 졸업 독서: 선생님이 켜고 → 학생이 1,000자 서평 · 리딩레이스 Km를 내고 → 선생님이 인정 · 반려하면 진도판이 바뀌어요', async () => {
    const E = H.env();
    E.DB.profiles.push({ id: 'u-t', nick: '김선생', friend_code: 'BOOK-500001' }, { id: 'u-s', nick: '학생1', friend_code: 'BOOK-500002' });
    E.DB.groups.push({ id: 'gc1', kind: 'class', name: '고1 국어', owner: 'u-t', code: 'KK-5555', join_mode: 'code', created_at: new Date().toISOString() });
    E.DB.group_members.push({ group_id: 'gc1', user_id: 'u-t', role: 'teacher', joined_at: new Date().toISOString() }, { group_id: 'gc1', user_id: 'u-s', role: 'member', joined_at: new Date().toISOString() });
    const t = await E.open({ user: 'u-t', nick: '김선생', hash: '#groups', wait: 2500 });
    await t.click('[data-gg="on"]'); await t.waitForTimeout(800);
    assert.equal(E.DB.groups[0].grad_on, true, '졸업 독서가 켜지지 않았어요');
    const long = '가'.repeat(1000), rv = (id, title) => ({ id, isbn: id === 'r1' ? '9791190090018' : '9788900000009', book: { title, authors: ['지은이'] }, title: title + ' 서평', body: long, status: 'pub', vis: 'me', at: Date.now(), up: Date.now(), photos: [] });
    const s = await E.open({ user: 'u-s', nick: '학생1', hash: '#groups', wait: 2500, local: { reviews: [rv('r1', '아몬드'), rv('r2', '모르는 책'), { ...rv('r3', '짧은 책'), body: '짧아요' }] } });
    assert.match(await text(s, '.ggrad'), /0\s*\/ 20권 인정/);
    await s.click('[data-gg="submit"]'); await s.waitForSelector('#ggPick');
    await s.waitForFunction(() => /지정 8단계/.test(document.querySelector('#ggPick')?.textContent || ''), null, { timeout: 5000 }).catch(() => {});
    assert.match(await text(s, '#ggPick'), /지정 8단계/, '지정도서 표시가 없어요');
    await s.click('[data-ggp="2"]'); await s.waitForTimeout(300); assert.equal((E.DB.grad_items || []).length, 0, '1,000자가 안 되는 서평을 냈어요');
    await s.click('[data-ggp="0"]'); await s.waitForTimeout(800);
    await s.click('[data-gg="submit"]'); await s.waitForSelector('#ggPick'); await s.click('[data-ggp="1"]'); await s.waitForTimeout(800);
    await s.click('[data-gg="km"]'); await s.waitForSelector('#ggKm'); await s.fill('#ggKm', '3'); await s.click('#ggKmF .sbtn:not(.ghostb)'); await s.waitForTimeout(800);
    assert.equal(E.DB.grad_items.length, 3);
    // 선생님: 현황 → 학생 → 하나씩 인정, 하나 반려
    await t.reload(); await t.waitForSelector('[data-ggu="u-s"]', { timeout: 8000 });
    assert.match(await text(t, '.ggrad'), /확인 대기 3/);
    await t.click('[data-ggu="u-s"]'); await t.waitForSelector('#ggSt');
    const items = E.DB.grad_items;
    await t.click(`[data-ggi="${items[0].id}"] [data-ggd="ok"]`); await t.waitForTimeout(500);
    await t.click(`[data-ggi="${items[2].id}"] [data-ggd="ok"]`); await t.waitForTimeout(500);
    await t.click(`[data-ggi="${items[1].id}"] [data-ggd="no"]`); await t.waitForTimeout(300);
    assert.equal(items[1].status, 'wait', '사유 없이 반려됐어요');
    await t.fill(`[data-ggi="${items[1].id}"] [data-ggnote]`, '줄거리만 있어요'); await t.click(`[data-ggi="${items[1].id}"] [data-ggd="no"]`); await t.waitForTimeout(500);
    assert.deepEqual(items.map(i => i.status), ['ok', 'reject', 'ok']);
    await s.reload(); await s.waitForSelector('.ggrad');
    assert.match(await text(s, '.ggrad'), /4\s*\/ 20권 인정/, '지정 1권 + Km 3 = 4권이 아니에요');
    assert.match(await text(s, '.ggrad'), /반려 사유: 줄거리만 있어요/);
    assert.deepEqual(E.errors.filter(x => !/favicon/.test(x)), []);
  });
  it('개설: 「리딩레이스」를 고르면 졸업 독서가 켜진 수업으로 만들어져요', async () => {
    const E = H.env();
    const p = await E.open({ user: 'u-t', nick: '선생님', hash: '#gcreate', wait: 1500 });
    await p.click('[data-gk="race"]'); await p.fill('#gcName', '3학년 리딩레이스');
    await p.screenshot({ path: '/tmp/claude-0/s/729053468884/scratchpad/race.png' });
    await p.click('#gcGo'); await p.waitForTimeout(1500);
    const g = E.DB.groups.find(x => x.name === '3학년 리딩레이스');
    assert.ok(g, '수업이 만들어지지 않았어요'); assert.equal(g.kind, 'class'); assert.equal(g.grad_on, true, '졸업 독서가 켜지지 않았어요');
    assert.deepEqual(E.errors, []);
  });
});
