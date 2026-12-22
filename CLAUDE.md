# 꽂다 작업 안내

- 화면을 만들거나 고치기 전에 `DESIGN.md`(꽂다 디자인 규칙)를 읽고 따라요.
- 사용자와는 한국어로, 화면 문구는 해요체로 써요.
- 앱은 `index.html`(뼈대) + `css/app.css` + `js/app.js`. `js/app.js`는 전체가 하나의 블록이라 새 코드도 그 안에 넣어요.
- CSS · JS를 고친 뒤 `npm run stamp`로 `index.html`의 `?v=` 값을 새로 매겨요. 이때 다크모드 CSS(`css/dark.css`)도 `scripts/dark.js`가 `app.css`에서 자동으로 다시 만들어요 — `dark.css`는 직접 고치지 말고, 어두운 화면 색은 `scripts/dark.js`의 FIX 표에서 바꿔요. 색 테마(종이 · 숲 · 벚꽃 · 밤 서재)는 `scripts/themes.js`가 `css/themes.css`로 만들어요 — 테마 색은 그 파일의 THEMES 표에서 고치고, 새 테마를 더하면 `index.html` 머리의 테마 목록 · `app.js`의 THEMES · 설정의 `#themeSeg`에도 넣어요.
- 테스트(가짜 Supabase · 토스로 주요 흐름 확인)는 토큰 · 시간을 아끼려고 단계별로 돌려요.
  - 평소 고친 뒤: `npm run test:quick` — 이름에 `[핵심]`이 붙은 15개만 (약 40초)
  - 핵심 테스트가 실패하거나 오류가 의심되면: `npm test` — 전체 (55개 이상)
  - 출시 직전 · 대규모 변경: `npm run test:many` — 전체를 여러 번
  - 새 흐름에는 테스트를 더하고, 꼭 지켜야 할 흐름이면 이름 앞에 `[핵심]`을 붙여요 (핵심은 15개 안팎으로 유지)
- 서버 변경은 `supabase/`에 번호 순서대로 SQL 파일을 남겨요.
- 검색용 페이지 `r/` · `b/` · `reviews/` · `sitemap.xml` · `llms.txt`는 `scripts/seo.js`가 매일 자동으로 만들어요(GitHub Actions `seo.yml`). 직접 고치지 말고 스크립트를 고쳐요. 고정 페이지를 더하면 스크립트의 `fixed` 목록에도 넣어요.
- 앱 출시(Google Play · TWA) 안내와 스토어 그림은 `docs/play-store.md` · `docs/store/`에 있어요. `sw.js`(서비스 워커)는 화면은 네트워크 먼저, css · js · 이미지는 캐시 후 갱신이에요 — 캐시 방식을 바꾸면 `CACHE` 이름을 올려요.
- 비밀 키(토스 시크릿 키, 소셜 로그인 시크릿 등)는 코드나 대화에 넣지 않아요.
