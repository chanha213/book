---
version: 1
name: kkotda-design
description: 책장 앞에서 한 손으로 쓰는 독서 앱. 토스처럼 한 화면에 한 가지 일과 아래 큰 버튼 하나, 애플처럼 사진(책 표지)이 주인공이고 장식 없는 차분한 바탕, 리니어처럼 얇은 선과 촘촘하지만 정돈된 목록.
references:
  - toss: 토스 디자인 시스템(TDS) · UX 라이팅 원칙 — 한 화면 한 과업, 하단 고정 CTA, 해요체, 회색 단계
  - apple: VoltAgent/awesome-design-md design-md/apple — 사진이 주인공, 장식 그라데이션 없음, 그림자는 사진에만, 제목 자간 좁게
  - linear: VoltAgent/awesome-design-md design-md/linear.app — 1px 헤어라인, 8 · 16 · 24 간격, 강조색은 아껴서, 상태는 작은 알약

colors:
  primary: "#2A56C6"        # 꽂다 파랑. 주요 버튼, 링크, 선택 표시, 진행 막대
  primary-soft: "#DDE7FA"   # 파랑 배경 칩 · 선택된 탭 · 아이콘 바탕
  primary-ink: "#1D3F8F"    # primary-soft 위의 글자
  primary-wash: "#F4F7FE"   # 선택된 카드 바탕
  ink: "#0E1621"            # 제목 · 본문
  mute: "#556270"           # 보조 글자 (한 줄 설명, 메타 정보)
  faint: "#8793A0"          # 비활성 · 아이콘 · 닫기
  canvas: "#F3F6F9"         # 화면 바탕 (애플의 parchment처럼 흰색과 살짝 다른 바탕)
  card: "#FFFFFF"           # 카드 · 시트 · 입력창
  soft: "#EEF2F7"           # 보조 버튼 바탕 · 세그먼트 바탕
  hairline: "#DCE3EA"       # 1px 테두리 · 구분선
  # 상태 칩은 이 세 가지(+완료 초록)만 써요
  state-progress: ["#DDE7FA", "#1D3F8F"]   # 진행 · 읽는 중 · 대출 가능
  state-soon:     ["#FBEBD3", "#7A4A0C"]   # 곧 · D-1 · 반납 확인
  state-late:     ["#FBE3E6", "#A1263A"]   # 지남 · 연체 · 대출 중
  state-done:     ["#E1F2EA", "#1F6B47"]   # 완료 · 다 읽음 · 꽂았어요
  danger: "#C42D45"         # 위험한 동작의 버튼 (반납 알림, 빼기 확정)
  kakao: "#FEE500"
  naver: "#03C75A"

typography:
  family: '"Noto Sans KR", system-ui, sans-serif'
  title-xl:  { size: 28px, weight: 800, lineHeight: 1.3, letterSpacing: -0.02em }   # 화면 한 문장 제목 (홈, 서재)
  title-lg:  { size: 26px, weight: 800, lineHeight: 1.35, letterSpacing: -0.02em }  # 흐름 화면 제목 (시작, 정리, 저장)
  title-md:  { size: 20px, weight: 700, lineHeight: 1.4, letterSpacing: -0.01em }   # 시트 제목, 섹션 제목
  body-lg:   { size: 16px, weight: 700, lineHeight: 1.5 }   # 카드 안 굵은 한 줄, 큰 버튼
  body:      { size: 15px, weight: 400, lineHeight: 1.6 }   # 본문, 설명
  label:     { size: 14px, weight: 700, lineHeight: 1.4 }   # 버튼, 섹션 소제목
  caption:   { size: 13px, weight: 400, lineHeight: 1.5 }   # 보조 정보 한 줄
  micro:     { size: 12px, weight: 700, lineHeight: 1.3 }   # 상태 칩
  number:    { size: 38px, weight: 800, letterSpacing: -0.02em }   # 쪽수 · 가격 스테퍼

rounded:
  cover: 2px 5px 5px 2px   # 책 표지 (책등 쪽이 각진 모양)
  sm: 8px                  # 상태 칩
  md: 12px                 # 버튼, 입력창, 목록 칸
  lg: 16px                 # 카드
  xl: 18px                 # 큰 카드, 시트 위쪽
  pill: 999px              # 필터 칩, 알약 버튼

spacing:   # 여백은 이 세 값만 써요 (폰 기준)
  xs: 8px       # 같은 묶음 안 (제목과 설명, 버튼과 버튼)
  md: 16px      # 카드 안쪽, 아이콘과 글자 사이
  xl: 24px      # 묶음과 묶음 사이, 화면 좌우 여백(= 왼쪽 시작선)

size:
  tap-min: 48px           # 누르는 것은 모두 48px 이상 (아이콘 버튼도 48 × 48)
  button: 48px            # 일반 버튼
  cta: 56px               # 화면 아래 주요 버튼
  content-width: 480px    # 휴대폰 기준 폭 (태블릿 · PC는 왼쪽 메뉴 + 나눠진 칸)

elevation:
  cover: "inset 3px 0 0 rgba(0,0,0,.14), 0 2px 8px rgba(14,22,33,.12)"   # 그림자는 책 표지에만
  raised: "0 1px 3px rgba(14,22,33,.12)"                                  # 세그먼트의 선택된 칸만
  sheet: "아래에서 올라오는 시트, 바탕은 어둡게 가림"

components:
  cta-primary:   { background: primary, text: "#FFFFFF", height: cta, rounded: md, width: 100%, position: "화면 아래 고정" }
  button-tint:   { background: primary-soft, text: primary-ink, height: button, rounded: md, use: "색 버튼이 이미 있는 화면의 두 번째 동작" }
  button:        { background: primary, text: "#FFFFFF", height: button, rounded: md }
  button-ghost:  { background: card, border: hairline, text: ink, height: button, rounded: md }
  button-soft:   { background: soft, text: ink, height: button, rounded: md }
  button-danger: { background: danger, text: "#FFFFFF", height: button, rounded: md }
  text-link:     { text: mute, emphasis: primary, size: 14px }
  chip-filter:   { background: card, border: hairline, height: 48px, rounded: pill, selected: "ink 바탕 · 흰 글자" }
  tab-light:     { background: transparent, text: mute, height: 48px, rounded: 10px, selected: "primary-soft 바탕 · primary-ink 글자" }
  state-chip:    { typography: micro, rounded: sm, padding: "0 8px", lineHeight: 24px }
  card:          { background: card, border: "1px hairline", rounded: lg, padding: 16px }
  list-row:      { order: "표지 · 제목 · 한 줄 정보 · 오른쪽 상태 칩", divider: "1px hairline", whole-row-tappable: true }
  todo-card:     { "card + 위에 상태 칩 + 굵은 한 문장 + 보조 한 줄 + 버튼 두 개(테두리 · 색)" }
  sheet:         { background: card, rounded: "xl xl 0 0", padding: 24px, title: title-md }
  stepper:       { buttons: "52px 동그라미 − / +", value: number, quick: "+10 · +20 · +50 알약" }
---

# 꽂다 디자인 규칙

꽂다는 **책장 앞에서 한 손으로** 쓰는 앱이에요. 그래서 세 서비스에서 각각 한 가지씩 빌려 왔어요.

| 참고 | 가져온 것 |
| --- | --- |
| 토스 | 한 화면에 한 가지 일, 엄지 닿는 아래에 큰 버튼 하나, 친한 사람이 말하듯 쓰는 해요체 |
| 애플 | 사진(책 표지)이 주인공, 장식 없는 차분한 바탕, 그림자는 사진에만, 제목은 굵게 · 자간은 좁게 |
| 리니어 | 1px 얇은 선으로 나누기, 8 · 16 · 24 간격, 강조색은 아껴 쓰기, 상태는 작은 알약 |

꽂다만의 것: **꽂다 파랑 `#2A56C6`**, 책등이 각진 표지 모양, "꽂다 · 꽂았어요" 말투.

## 1. 한 화면, 한 문장, 한 버튼 (토스)

- 제목은 사용자가 **지금 할 일**이나 **지금 상태**를 한 문장으로 말해요.
  - ○ "하은님이 『아몬드』를 아직 안 돌려줬어요" / ✕ "대출 관리"
- 제목 아래 설명은 **한 줄까지만** 써요. 화면 이름("대출", "꽂은 책 정리")은 상단 바에 작게 둬요.
- 꽉 찬 색 버튼은 **화면당 하나**, 화면 아래에 고정해요(`cta-primary`, 높이 56px).
  홈처럼 카드가 여러 장이면 맨 위 카드의 버튼만 채우고, 나머지는 연한 파랑(`button-tint`)으로 둬요. 빨강 · 검정 버튼은 쓰지 않아요.
- 보조 동작은 테두리 버튼이나 글자 링크로, 주요 버튼 옆이나 아래에 둬요.
- 버튼 글자는 **동사로 끝내요**: "꽂기", "보내기", "돌려줬어요", "N원에 올리기". "확인", "저장"만 쓰지 않아요.
- 큰 버튼 글자는 상황에 따라 바뀌어요: 읽기 시작하기 → 오늘 읽은 쪽 기록하기 → 한 줄 독후감 남기기.
- 가입 · 저장처럼 부담스러운 일은 **필요한 순간에** 물어요 (저장할 때 가입).

## 2. 책 표지가 주인공 (애플)

- 바탕은 `canvas #F3F6F9`, 카드는 흰색. 흰색과 바탕색이 바뀌는 것만으로 구역을 나눠요.
- **장식 그라데이션은 쓰지 않아요.** 색과 분위기는 책 표지가 만들어요.
- **그림자는 책 표지에만** 써요(`elevation.cover`). 카드 · 버튼 · 글자에는 그림자를 쓰지 않아요.
  예외: 세그먼트에서 선택된 칸만 아주 옅은 그림자(`raised`).
- 표지가 없으면 정해진 색으로 책 모양을 그려요(제목 · 지은이를 표지 안에).
- 표지 이미지는 항상 **틀 안에 잘라 넣어요**(`object-fit: cover`). 틀 밖으로 커지면 글자와 겹쳐요.
- 제목은 800 굵기, 자간 −0.02em. 본문은 400, 줄 간격 1.6.

## 3. 얇은 선, 정돈된 목록 (리니어)

- 구분은 **1px `hairline #DCE3EA`** 하나로 해요. 두꺼운 선이나 이중 테두리는 쓰지 않아요.
- 여백은 **8 · 16 · 24만** 써요. 같은 묶음은 8로 붙이고, 묶음 사이는 24로 띄워요. 카드 안쪽은 16.
- **왼쪽 시작선은 하나**: 글자 · 입력칸 · 버튼은 모두 화면 왼쪽 24에서 시작해요.
- 상태 알약 · 배지는 세로 여백 대신 높이(줄 높이 24px, 아주 작은 배지 20px)로 크기를 정해요.
- 강조색(파랑)은 **아껴요**: 주요 버튼, 링크, 선택 표시, 진행 막대에만.
- 목록 한 줄은 항상 같은 순서: **표지 · 제목 · 한 줄 정보 · 오른쪽 상태 칩**. 줄 전체가 눌려요.
- 가로로 밀리는 줄(칩 · 추천 책)은 화면 끝까지 밀리고, **첫 칸과 마지막 칸 모두 24px 여백**이 남아요.

## 4. 상태 색은 네 가지만

| 뜻 | 바탕 / 글자 | 예 |
| --- | --- | --- |
| 진행 | `#DDE7FA` / `#1D3F8F` | 읽는 중, 대출 가능, 빌려준대요 |
| 곧 | `#FBEBD3` / `#7A4A0C` | D-1, 오늘, 반납 확인 |
| 지남 | `#FBE3E6` / `#A1263A` | 3일 지남, 연체, 대출 중 |
| 완료 | `#E1F2EA` / `#1F6B47` | 다 읽음, 꽂았어요 |

훑어보기만 해도 **빨강(급한 것)**이 먼저 눈에 들어와야 해요. 급한 카드는 테두리도 연한 빨강(`#F0B7C0`).

## 5. 말투는 친한 사서처럼 (토스 UX 라이팅)

- 모든 문장은 **해요체**. "~하십시오", "~됨", "!!"는 쓰지 않아요.
- 오류는 **무슨 일인지 + 어떻게 하면 되는지**를 같이 말해요.
  - ○ "책 바코드가 아니에요 · 978이나 979로 시작하는 바코드를 비춰 주세요"
  - ✕ "인식 실패 (ERR_SCAN_04)"
- 사람 이름 뒤에는 "님", 책 제목은 『』. 조사는 받침에 맞춰요(을/를, 이/가, 으로/로).
- 사용자를 탓하지 않아요. 지우기 전에는 무엇이 남고 사라지는지 알려 줘요.
  - ○ "다 읽은 책이라 읽은 기록과 독후감은 결산에 그대로 남아요"

## 6. 크기와 누르기

- 누르는 것은 모두 **48px 이상**(아이콘 버튼도 누르는 영역 48 × 48). 화면 아래 주요 버튼 56px. **버튼 사이는 8px**.
- 화면에는 이모지를 쓰지 않아요. 아이콘은 선 아이콘으로 그려요.
- 사용자에게 개발 용어(API 키, 서버, SQL 파일 이름)를 보여 주지 않아요. 원인은 개발자 콘솔에 남기고, 화면에는 무슨 일인지와 어떻게 하면 되는지만 말해요.
- 아이콘은 **선 아이콘**(1.8px). 배경 칸은 아이콘이 혼자 클 때만(예: 하고 싶은 일 카드).
- 폰 폭 기준 480px. 태블릿 · PC는 왼쪽 메뉴, 목록과 내용을 나란히(목록 왼쪽 · 내용 오른쪽).

## 7. 화면 테마

- 기본(꽂다 파랑) · 종이 · 숲 · 벚꽃 · 어둡게 · 밤 서재, 그리고 기기 설정대로를 골라요. 설정 → 화면 테마.
- 테마는 **파랑 계열(강조색)과 회색 계열(바탕 · 선 · 글자)만** 바꿔요. 상태 색(빨강 · 주황 · 초록)과 책 표지 색은 그대로예요.
- 새 화면은 기본 테마 색(`#2A56C6`, `#F3F6F9` 등)으로만 만들면 다른 테마는 `npm run stamp`가 자동으로 만들어요. 테마마다 따로 색을 쓰지 않아요.
- 색 버튼 위 흰 글자는 모든 테마에서 4.5:1 이상이 되게 강조색을 골라요.

## 새 화면을 만들 때 확인할 세 가지

1. 제목만 읽어도 할 일이 보이나요?
2. 색 버튼이 하나인가요? 여백이 8 · 16 · 24뿐이고, 왼쪽 시작선이 맞나요?
3. 소리 내어 읽으면 사람 말 같나요?

## 하지 않는 것

- 장식 그라데이션, 카드 그림자, 네온 · 형광색
- 색 버튼 여러 개를 나란히
- 화면 이름만 있는 제목("대출 현황 · 반납 예정 · 연체 도서")
- 정보를 다 넣은 목록 줄(출판사 · 연도 · ISBN · 날짜를 한 줄에)
- 다른 서비스의 로고 · 고유 글꼴 · 고유 색을 그대로 가져오기
