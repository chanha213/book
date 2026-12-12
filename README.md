# 꽂다

책 바코드를 찍어 내 서재를 만들고, 친구와 빌려주고, 독후감·독서 모임·중고 거래까지 하는 웹앱입니다.
배포 주소: https://kkotda.raphaintelligence.com (GitHub Pages)

- 앱: `index.html`(화면 뼈대) + `css/app.css`(모양) + `js/app.js`(동작)
- CSS·JS를 고친 뒤에는 `npm run stamp`로 `index.html`의 `?v=` 값을 새로 매겨야 방문자 브라우저가 새 파일을 받습니다 (테스트가 빠뜨림을 잡아 줍니다)
- 정책: `terms.html` 이용약관, `privacy.html` 개인정보처리방침, `refund.html` 환불 정책, `guardian.html` 보호자 동의
- 디자인 규칙: `DESIGN.md` (토스 · 애플 · 리니어를 참고한 꽂다 디자인 규칙, 새 화면은 이 규칙을 따라요)
- 서버: Supabase (`supabase/` 폴더의 SQL을 번호 순서대로 적용, `supabase/functions/`는 Edge Function)

## 자동 테스트

실제 서버 대신 가짜 Supabase(메모리 DB)와 가짜 토스 결제위젯을 심은 브라우저로 주요 흐름을 확인합니다.
바깥 인터넷으로는 요청을 보내지 않습니다.

```bash
npm install
npx playwright install chromium
npm test
```

| 파일 | 확인하는 것 |
| --- | --- |
| `tests/01-screens.test.js` | 휴대폰·태블릿·PC 크기에서 모든 주요 화면이 오류 없이 열림, 로그인 안 하면 로그인 화면 |
| `tests/02-library.test.js` | 대출 띠·재촉, 빠른 메뉴로 상태 바꾸기, 장르 자동 분류·필터·직접 바꾸기, 연속 스캔 |
| `tests/03-signup.test.js` | 만 14세 미만 보호자 동의 대기, 만 14세 이상 가입, 정책 링크 |
| `tests/04-market.test.js` | 공식 판매만 결제, 서버가 정한 금액, 결제창 닫으면 주문 해제, 토스에서 돌아와 승인 |
| `tests/05-groups.test.js` | 반 만들기 → 숙제 → 학생 참여·질문·독서록 → AI 첨삭 초안 → 선생님이 돌려주기 |
| `tests/06-share-card.test.js` | 결산·이번 달 독서 카드 그리기 |
| `tests/07-flow.test.js` | 가입 없이 시작 → 비추면 꽂힘 → 한 번에 정리 → 저장할 때 가입, 책 화면 큰 버튼(읽기 시작·쪽 기록·한 줄 독후감), 책에서 빌려주기·팔기, 홈의 오늘 챙길 일 |

`tests/mock.js`가 가짜 서버, `tests/harness.js`가 테스트용 웹 서버와 브라우저를 띄웁니다.
GitHub에 올릴 때마다 `.github/workflows/test.yml`이 같은 테스트를 자동으로 돌립니다.
