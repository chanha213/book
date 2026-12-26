// 테스트 실행 도구: 저장소 폴더를 띄우는 작은 웹 서버 + 가짜 Supabase를 심은 브라우저
// 바깥 인터넷(실제 Supabase, 토스, 카카오, 폰트 등)으로는 요청이 나가지 않게 모두 막거나 가짜로 답해요.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { createMock, MOCK } = require('./mock');

const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon' };

function serve(){
  return new Promise(ok => {
    const srv = http.createServer((req, res) => {
      const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      let f = path.join(ROOT, u.endsWith('/') ? u + 'index.html' : u);
      if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()){ res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
      fs.createReadStream(f).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => ok(srv));
  });
}

// 토스 결제위젯 가짜: 호출 기록만 남겨요
const FAKE_TOSS = `window.TossPayments = ck => ({ widgets: o => { const log = (window.__toss ||= { ck, calls: [] }); log.customerKey = o.customerKey;
  const w = { setAmount: async a => { log.calls.push(['setAmount', a.value]); },
    renderPaymentMethods: async s => { log.calls.push(['methods']); document.querySelector(s.selector).innerHTML = '<p data-fake-toss>결제 수단(가짜)</p>'; },
    renderAgreement: async s => { log.calls.push(['agreement']); document.querySelector(s.selector).innerHTML = '<p data-fake-toss>약관(가짜)</p>'; },
    requestPayment: async p => { log.calls.push(['requestPayment', p]); localStorage.setItem('__tossReq', JSON.stringify(p)); throw Object.assign(new Error('사용자가 결제를 취소했어요'), { code: 'USER_CANCEL' }); } };
  return w; } });`;

// 브라우저는 한국 시간(Asia/Seoul)으로 돌아가니, 테스트의 날짜도 한국 시간으로 맞춰요 (자정 무렵에도 어긋나지 않게)
const seoulDay = (n = 0) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date(Date.now() + n * 864e5));
const today = () => seoulDay();

async function setup(){
  const srv = await serve();
  const base = `http://127.0.0.1:${srv.address().port}`;
  const browser = await chromium.launch();
  const contexts = [];

  // env: 한 테스트 안에서 여러 사용자(선생님·학생 등)가 같은 가짜 DB를 같이 써요
  function env(){
    const mock = createMock();
    const errors = [];
    async function open({ user, nick, provider = 'email', meta = {}, hash = '#home', query = '', ua = '', viewport = { width: 390, height: 844 }, local = {}, browse = false, wait = 1500, record = '', dsf = 1, allowHosts = null } = {}){   // record · dsf · allowHosts: 홍보 영상 녹화용
      // 가입을 마친 사용자는 서버 profiles에도 있어야 해요 (없으면 가입 화면으로 가요)
      if (user && nick && !mock.DB.profiles.some(x => x.id === user)) mock.DB.profiles.push({ id: user, nick, friend_code: 'BOOK-' + String(100000 + mock.DB.profiles.length) });
      const ctx = await browser.newContext({ viewport, locale: 'ko-KR', timezoneId: 'Asia/Seoul', deviceScaleFactor: dsf, ...(ua ? { userAgent: ua } : {}), ...(record ? { recordVideo: { dir: record, size: { width: viewport.width * 2, height: viewport.height * 2 } } } : {}) });
      contexts.push(ctx);
      await ctx.exposeFunction('__q', (spec, u) => mock.run(spec, u));
      await ctx.exposeFunction('__rpc', (fn, a, u) => mock.rpc(fn, a, u));
      await ctx.addInitScript(MOCK);
      const seed = { __seeded: '1', goalPopDay: JSON.stringify(today()), tourDone: 'true', tipSwipe: 'true', ...Object.fromEntries(Object.entries(local).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)])) };
      if (user) seed.__sess = JSON.stringify({ user: { id: user, email: user + '@test', app_metadata: { provider }, user_metadata: meta } });
      if (user && nick && !local.profile) seed.profile = JSON.stringify({ nick, via: provider });
      if (browse) seed.browse = 'true';
      await ctx.addInitScript(s => { if (!localStorage.getItem('__seeded')) for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, seed);
      await ctx.route('**/*', r => {
        const u = r.request().url();
        if (u.startsWith(base) || (allowHosts && allowHosts.test(new URL(u).hostname))) return r.continue();
        if (/supabase\.co\/auth\/v1\/settings/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ external: { google: true, kakao: true, 'custom:naver': true } }) });
        if (/jsdelivr.*supabase/.test(u)) return r.fulfill({ contentType: 'text/javascript', body: '' });
        if (/js\.tosspayments\.com/.test(u)) return r.fulfill({ contentType: 'text/javascript', body: FAKE_TOSS });
        return r.abort();
      });
      const page = await ctx.newPage();
      page.on('pageerror', e => errors.push((nick || user || 'guest') + ': ' + e.message));
      await page.goto(base + '/index.html' + query + hash);
      if (wait) await page.waitForTimeout(wait);
      return page;
    }
    return { ...mock, errors, open, base };
  }

  async function close(){ for (const c of contexts) await c.close().catch(() => {}); await browser.close(); srv.close(); }
  return { env, close, base };
}

const text = async (page, sel) => (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();

// 홈 「오늘 챙길 일」은 카드를 하나씩 보여 줘요: ✕(오늘은 숨기기)로 넘기면서 찾아요
async function todoFind(p, sel, max = 8){
  for (let i = 0; i < max; i++){
    if (await p.locator(sel).count()) return true;
    const x = p.locator('#todo [data-tdx]'); if (!(await x.count())) return false;
    await x.first().click(); await p.waitForTimeout(150);
  }
  return !!(await p.locator(sel).count());
}
async function todoTexts(p, max = 8){   // 남은 카드를 모두 넘기면서 글자를 모아요
  const out = [];
  for (let i = 0; i < max; i++){
    const c = p.locator('#todo .td'); if (!(await c.count())) break;
    out.push(await c.first().innerText());
    await p.locator('#todo [data-tdx]').first().click(); await p.waitForTimeout(150);
  }
  return out.join('\n');
}
module.exports = { setup, text, today, seoulDay, todoFind, todoTexts };
