// css/app.css, js/app.js 내용이 바뀌면 index.html의 ?v= 값을 새로 매겨요 (브라우저가 옛 파일을 쓰지 않게)
// 사용: npm run stamp      확인만: node scripts/stamp.js --check
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..'), html = path.join(ROOT, 'index.html');
if (!process.argv.includes('--check')){ require('./dark.js'); require('./themes.js'); }   // 다크모드(css/dark.css) · 색 테마(css/themes.css)를 먼저 새로 만들어요
let s = fs.readFileSync(html, 'utf8'), stale = [];
for (const f of ['css/app.css', 'css/dark.css', 'css/themes.css', 'js/app.js']){
  const v = crypto.createHash('sha1').update(fs.readFileSync(path.join(ROOT, f))).digest('hex').slice(0, 10);
  const re = new RegExp(f.replace(/[./]/g, '\\$&') + '\\?v=([\\w]+)');
  const m = s.match(re); if (!m) throw new Error('index.html에서 ' + f + ' 를 찾지 못했어요');
  if (m[1] !== v){ stale.push(f); s = s.replace(re, f + '?v=' + v); }
}
if (process.argv.includes('--check')){
  if (stale.length){ console.error('버전 표시가 옛날 값이에요: ' + stale.join(', ') + ' → npm run stamp'); process.exit(1); }
  console.log('버전 표시 확인 완료');
} else { fs.writeFileSync(html, s); console.log(stale.length ? '새로 매김: ' + stale.join(', ') : '바뀐 것 없음'); }
