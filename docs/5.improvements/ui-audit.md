# 현재 UI 진단 (FP-95)

작성일: 2026-12-10 · 상위 작업: FP-92 UI/UX 재점검 및 시각 개선

사용자 의견은 "UI가 AI가 만든 느낌이 강하다"였다. 이 문서는 현재 화면을 캡처해 그 느낌이 어디서 나오는지 코드 근거와 함께 정리한다. 기능·데이터 모델·라우트는 바꾸지 않는다는 전제에서 시각·배치·상호작용 문제만 다룬다. 개선 방향과 결정은 후속 설계 문서(T3)에서 정한다.

## 1. 캡처 방법

- 스크립트: [scripts/ui-audit/capture.spec.ts](../../scripts/ui-audit/capture.spec.ts), 설정: [scripts/ui-audit/playwright.config.ts](../../scripts/ui-audit/playwright.config.ts)
- 실행: `pnpm ui-audit`. 기본 E2E 설정(`playwright.config.ts`)을 이어받되 `testDir`를 `scripts/ui-audit`로 바꿔, `pnpm e2e`(testDir `./e2e`)와 `pnpm test`(Vitest, `src/**`만 포함)에는 들어가지 않는다.
- 데이터 준비: `e2e/support/app.ts`의 화면 조작 함수(`prepareRoutine`, `enterSet`, `completeSet`, `addMeasurement` 등)와 `e2e/support/time.ts`의 가짜 시계를 그대로 쓴다. 2026-01-08(목)에 루틴 `상체 A`(바벨 벤치프레스·바벨 로우 각 2세트)로 세션 1회를 끝내고 체성분을 2회 기록한다. 그다음 시계를 2026-01-15(목)로 옮겨 캡처한다.
- 크기: 모바일 360×800(Pixel 5, 기기 배율 2.75), PC 1024×768(Desktop Chrome).
- 테마: 앱 테마 설정 기본값 `system`에 맞춰 `emulateMedia({ colorScheme })`로 바꾼다. 용량을 줄이려 모바일은 라이트·다크, PC는 라이트만 저장했다(33장, 약 4.3MB).
- 파일: `docs/5.improvements/ui-audit/{화면}_{폭}_{테마}.png`
- 한계: 전체 페이지(`fullPage`) 캡처라서 고정 요소(하단 탭 바, 고정 저장 버튼)가 긴 화면에서는 페이지 중간에 찍힌다(S-03, S-06, S-13, S-16). 실제 화면에서는 아래에 붙어 있다. 가짜 시계 때문에 세션 시간이 `00:00`, `1분 미만`으로 나온다.

## 2. 화면별 관찰

### S-01 홈

[모바일 라이트](ui-audit/S-01_360_light.png) · [모바일 다크](ui-audit/S-01_360_dark.png) · [PC 라이트](ui-audit/S-01_1024_light.png)

- 같은 모양의 테두리 카드 3개(오늘의 루틴, 이번 주, 최근 체중)가 같은 간격으로 쌓여 있다. 카드마다 무게가 같아 무엇이 주 행동인지 시선이 모이지 않는다.
- 첫 화면에서 가장 중요한 `운동 시작`이 카드 안의 일반 버튼이다. 루틴 이름·운동 수·세트 수가 작은 회색 글자로 나열되어 오늘 할 운동이 눈에 띄지 않는다.
- 이번 주 진행도가 요일 글자와 `—` 기호뿐이다. 빈 상태가 대부분이라 화면이 비어 보인다.
- 다크에서 primary가 밝은 청록(`oklch(0.785 0.133 181.9)`)이라 `운동 시작` 버튼이 화면에서 가장 강한 색면이 되고 나머지는 회색·검정이다. 전형적인 shadcn 다크 테마 인상이다.
- PC(1024)에서 본문이 720px 폭 가운데 정렬이라 오른쪽에 큰 여백이 생기고, 사이드 내비 위 `헬스 플래너` 글자 외에는 앱을 구분할 표식이 없다.

### S-02 운동 라이브러리

[모바일 라이트](ui-audit/S-02_360_light.png) · [모바일 다크](ui-audit/S-02_360_dark.png) · [PC 라이트](ui-audit/S-02_1024_light.png)

- 시드 운동 약 200개가 이름 + 회색 메타 한 줄의 텍스트 목록으로만 이어진다(전체 캡처 높이 약 24,600px). 운동을 모양으로 알아볼 단서(그림, 부위 색)가 없다. 요청 사항 2(그림·애니메이션)와 직결된다.
- 부위 색 토큰(`--muscle-*`)이 정의되어 있지만 목록에서 쓰이지 않는다.
- 필터 칩 두 줄(부위, 장비)이 상단을 차지해 360px에서 첫 화면에 보이는 운동이 10개 남짓이다.

### S-03 운동 상세

[모바일 라이트](ui-audit/S-03_360_light.png) · [모바일 다크](ui-audit/S-03_360_dark.png) · [PC 라이트](ui-audit/S-03_1024_light.png)

- 맨 위가 `주 부위 / 보조 부위 / 장비 / 기록 유형` 정의 목록이다. 운동 동작을 보여 주는 그림이 없어 데이터베이스 레코드 화면처럼 보인다.
- 기록이 1회뿐인데 차트 영역(약 400px)을 그대로 그리고 점 하나와 `기록이 2회 이상 쌓이면 추이를 볼 수 있어요` 문구를 함께 보인다. 빈 차트가 공간을 차지한다.
- 세그먼트 토글(`추정 1RM / 볼륨`)과 기간 칩이 연달아 나와 위쪽 컨트롤이 세 줄이다.

### S-06 루틴 편집

[모바일 라이트](ui-audit/S-06_360_light.png) · [모바일 다크](ui-audit/S-06_360_dark.png) · [PC 라이트](ui-audit/S-06_1024_light.png)

- 운동 하나에 `− [값] +` 스테퍼가 세 줄(세트·횟수·중량)이라 카드 하나가 약 480px다. 운동 2개만 넣어도 한 화면을 넘는다.
- 모든 스테퍼 버튼이 같은 테두리 사각형이라 버튼 9개가 격자처럼 반복된다. 테두리 상자가 화면 대부분을 덮는다.
- 하단 고정 `저장` 버튼 바로 아래(스크롤 끝)에 `운동 추가`가 있어 두 행동의 위계가 헷갈린다.

### S-08 세션 진행

[모바일 라이트](ui-audit/S-08_360_light.png) · [모바일 다크](ui-audit/S-08_360_dark.png) · [PC 라이트](ui-audit/S-08_1024_light.png)

- 세트 행이 `번호 · 지난 기록 · kg 입력 · 회 입력 · 완료 체크` 다섯 칸이다. 360px에서 지난 기록이 `60 kg ×…`로 잘려 가장 필요한 비교 정보가 보이지 않는다.
- 입력칸과 완료 체크가 모두 같은 회색 테두리 사각형이라 `완료`가 주 행동으로 보이지 않는다.
- 하단 스테퍼 바(`− 횟수 + 다음`)의 `다음` 버튼만 회색 면(secondary)이라 다른 버튼과 모양이 어긋난다.
- 헤더에 제목·경과 시간·`종료` 버튼·더보기가 한 줄에 몰려 있다. 운동 중 가장 자주 보는 경과 시간이 작은 회색 글자다.

### S-09 휴식 타이머

[모바일 라이트](ui-audit/S-09_360_light.png) · [모바일 다크](ui-audit/S-09_360_dark.png) · [PC 라이트](ui-audit/S-09_1024_light.png)

- 원형 진행 링과 큰 숫자는 적절하다. 다만 `-15초 / 건너뛰기 / +15초`가 같은 테두리 버튼이라 가장 많이 누르는 `건너뛰기`가 구분되지 않는다.
- 완료한 세트 행이 녹색 면(success-soft)과 진한 녹색 체크로 바뀌는데, primary(청록)와 success(녹색)가 비슷한 색상대라 두 의미가 섞여 보인다.

### S-10 세션 요약

[모바일 라이트](ui-audit/S-10_360_light.png) · [모바일 다크](ui-audit/S-10_360_dark.png) · [PC 라이트](ui-audit/S-10_1024_light.png)

- 운동을 끝낸 보상 화면인데 `라벨 — 값` 표 두 개와 `완료` 버튼뿐이다. 성취감을 주는 요소(큰 숫자, 지난번 대비 변화, 개인 기록)가 없다.
- 날짜 줄과 첫 표 사이 간격이 0에 가깝고(`09:00 ~ 09:00` 바로 아래 카드), `운동별` 소제목과 표 사이 간격도 좁다. 간격 규칙이 화면마다 다르다.
- 화면 아래 절반이 비어 있다.

### S-11 히스토리

[모바일 라이트](ui-audit/S-11_360_light.png) · [모바일 다크](ui-audit/S-11_360_dark.png) · [PC 라이트](ui-audit/S-11_1024_light.png)

- 세션 항목이 날짜·이름·볼륨 텍스트 3줄이다. 어떤 부위를 했는지 보여 주는 표식(부위 색 점 등)이 없다.
- `목록 / 캘린더` 전환이 회색 면 탭이고, 헤더 오른쪽 `통계 >`가 텍스트 링크라 같은 화면에 내비 형식이 세 가지(하단 탭, 상단 탭, 링크)다.
- 주 구분 줄(`지난주 1월 5일 ~ 1월 11일`)이 회색 띠로 표시되어 정보는 있으나 시각 강조가 약하다.

### S-13 통계

[모바일 라이트](ui-audit/S-13_360_light.png) · [모바일 다크](ui-audit/S-13_360_dark.png) · [PC 라이트](ui-audit/S-13_1024_light.png)

- 카드 4개(주간 볼륨, 부위별 세트 수, 운동별 볼륨, 추정 1RM 추이)가 모두 같은 테두리 카드다. 카드마다 `표로 보기` 테두리 버튼이 반복된다.
- 부위별 세트 수 막대 차트에서 Y축 부위 이름이 잘려 `등` 하나만 보인다. 막대 두 개(빨강·파랑) 중 하나는 무엇인지 알 수 없다.
- 주간 볼륨 차트 Y축 눈금이 `2.3천`, `1.5천`으로 표시되어 kg 단위와 섞인다.
- 기록이 1회일 때 1RM 차트가 빈 축과 점 하나를 그린다(S-03과 같은 문제).

### S-14 체성분

[모바일 라이트](ui-audit/S-14_360_light.png) · [모바일 다크](ui-audit/S-14_360_dark.png) · [PC 라이트](ui-audit/S-14_1024_light.png)

- 큰 숫자(`74.4 kg`)와 변화량이 있어 다른 화면보다 위계가 분명하다.
- 캡처에서 꺾은선이 마지막 점까지 이어지지 않는다(1/8 점 앞에서 선이 끊긴다). Recharts 그리기 애니메이션 도중에 찍혔을 수도 있어 실제 화면에서 다시 확인해야 한다(확인 필요).
- 기간 칩과 지표 세그먼트가 두 줄로 쌓여 S-03과 같은 상단 컨트롤 과밀이 반복된다.
- 측정 기록 목록이 `라벨 값` 2열 텍스트 격자라 표처럼 읽힌다.

### S-16 설정

[모바일 라이트](ui-audit/S-16_360_light.png) · [모바일 다크](ui-audit/S-16_360_dark.png) · [PC 라이트](ui-audit/S-16_1024_light.png)

- 섹션 제목(`운동 기록`, `화면`, `데이터`)이 항목 글자와 크기가 비슷한 회색 굵은 글자라 섹션 구분이 약하다.
- 설정 화면에서 `JSON으로 내보내기`가 화면 전체에서 유일한 primary 채운 버튼이다. 설정의 주 행동으로 보기 어렵다.
- 휴식 타이머 기본값이 스테퍼 + 칩 두 가지로 같은 값을 고르게 되어 있다.
- 경고 박스(백업하지 않았어요)의 노란 면은 이 앱에서 거의 유일한 색면이라 브랜드 색보다 눈에 띈다.

## 3. 템플릿 느낌 요인 분류

### 3.1 색

- 중립색이 shadcn `neutral`/zinc 기본값을 그대로 쓴다. 라이트 `--foreground: oklch(0.21 0.006 285.9)`, `--border: oklch(0.92 0.004 286.3)`, 다크 `--background: oklch(0.141 0.004 285.8)`, `--card: oklch(0.21 0.006 285.9)`는 shadcn zinc 팔레트 값과 같다. 근거: `src/styles/globals.css:16-33`, `src/styles/globals.css:90-107`, `components.json`의 `"baseColor": "neutral"`.
- 브랜드 색은 primary 청록 하나다(`src/styles/globals.css:22`, 다크 `:96`). 그 외 색면은 거의 없고, 이미 정의한 부위 색 13개(`src/styles/globals.css:71-83`)가 목록·히스토리 화면에서 쓰이지 않는다.
- 채운 primary 버튼과 선택된 칩(`src/ui/components/common/FilterChipGroup.tsx:46-47`)만 색이 있어서 "흰 바탕 + 회색 테두리 + 청록 버튼" 조합이 모든 화면에서 반복된다.
- primary(청록 186°)와 success(녹색 150°, `src/styles/globals.css:50`)가 색상각이 가까워 세트 완료와 주 행동이 섞여 보인다.

### 3.2 타이포 (Pretendard 미적용 포함)

- Pretendard가 아직 번들되지 않았다. `src/styles/globals.css:8-9` 주석대로 글꼴 파일이 없어 `src/styles/globals.css:255-257`의 대체 순서에 따라 Windows에서는 맑은 고딕, 다른 환경에서는 시스템 글꼴로 보인다. 캡처의 한글은 맑은 고딕이다. 환경마다 인상이 달라지고, 맑은 고딕의 넓은 자간이 화면을 엉성하게 만든다. 관련 이슈: `docs/4.issue/pretendard-font-self-host.md`.
- 숫자 전용 크기(`--text-num-lg`, `--text-num-xl`, `--text-num-display`, `src/styles/globals.css:270-281`)를 정의했지만 S-10 요약·S-01 홈 같은 핵심 숫자에 쓰지 않는다. 대부분 텍스트가 `text-sm`·`text-base` 두 단계에 머물러 위계가 평평하다.
- 페이지 헤더 제목이 모든 화면에서 가운데 정렬 `text-lg font-semibold`(`src/app/layout/PageHeader.tsx:32`)다. 탭 루트 화면(홈, 히스토리, 체성분, 설정)도 큰 제목 없이 같은 작은 헤더라 화면 정체성이 약하다.
- 섹션 제목이 `text-sm font-semibold text-muted-foreground`(`src/app/pages/home/HomePage.tsx:187`)처럼 회색 작은 글자라 본문보다 약하다.

### 3.3 간격·밀도

- 화면 좌우 여백 16px, 카드 안 여백 16px, 카드 간격 16px가 모든 화면에서 같다(`src/app/pages/home/HomePage.tsx:40-42`의 `gap-4 px-4 py-4`, `rounded-lg border p-4`). 리듬 변화가 없어 단조롭다.
- 버튼 기본 높이 44px, 입력 44px, 스테퍼 48px(`src/ui/components/ui/button.tsx:25-29`, `src/ui/components/ui/input.tsx:11`)가 모두 같은 테두리 상자로 그려져 S-06·S-08처럼 입력이 많은 화면에서 상자가 촘촘한 격자를 만든다.
- PC에서는 본문 최대 폭 720px(`src/app/layout/AppLayout.tsx:61`)에 사이드 내비 240px(`src/app/layout/AppLayout.tsx:57`)만 있어 1024px에서 오른쪽이 비고, 모바일 레이아웃을 그대로 늘린 느낌이다.
- 간격이 빠진 곳도 있다. S-10에서 날짜 줄과 요약 표, `운동별` 제목과 목록 사이 간격이 다른 화면보다 좁다.

### 3.4 카드·테두리·그림자

- 거의 모든 묶음이 `rounded-lg border p-4` 카드다. 홈·통계·세션 상세·세션 요약·루틴 목록에서 같은 클래스가 반복된다(`src/app/pages/home/HomePage.tsx:42`, `src/app/pages/history/StatsPage.tsx:150`, `src/app/pages/workout/SessionSummaryPage.tsx:108`, `src/app/pages/routines/RoutineListPage.tsx:101`, `src/app/session/InProgressBanner.tsx:80`).
- 라운드가 shadcn 기본 `--radius: 0.625rem`(`src/styles/globals.css:14`)과 파생값(`src/styles/globals.css:249-252`) 그대로다.
- 모든 요소에 기본 테두리 색이 걸린다(`src/styles/globals.css:339`의 `* { @apply border-border }`). 면 대신 선으로 구역을 나눠 화면이 와이어프레임처럼 보인다.
- 버튼마다 `shadow-xs`(`src/ui/components/ui/button.tsx:15-20`), 입력에도 `shadow-xs`(`src/ui/components/ui/input.tsx:11`)가 있지만 카드에는 그림자가 없다. 깊이 규칙이 없고 그림자는 Tailwind 기본값을 쓴다(`src/styles/globals.css:248` 주석).
- 드로어·다이얼로그는 shadcn new-york 원본 클래스(`src/ui/components/ui/drawer.tsx:28`, `:47`, `src/ui/components/ui/dialog.tsx:53`)를 그대로 쓴다.

### 3.5 아이콘

- lucide-react 기본 아이콘을 기본 굵기로 쓴다. 48개 tsx 파일에서 lucide를 가져오며 하단 탭(`src/app/layout/navItems.ts:1`, `:12-17`)의 `House`, `ListChecks`, `CalendarDays`, `Scale`, `Settings`는 shadcn 예제에서 흔히 보는 조합이다.
- 활성 탭이 색만 바뀌고 모양(채움, 배경)은 그대로다(`src/app/layout/NavLinks.tsx:58`). 체성분 탭의 저울 아이콘은 체성분보다 법률·비교를 떠올리게 한다.
- 앱 고유의 그림(운동 동작, 부위 실루엣)이 하나도 없다. 아이콘이 유일한 그래픽 요소라 앱 정체성이 아이콘 세트에 기댄다.

### 3.6 빈 상태·문구

- 빈 상태가 회색 lucide 아이콘(`InboxIcon`, `SearchXIcon`) + 제목 + 설명 + 버튼의 고정 틀이다(`src/ui/components/common/EmptyState.tsx:27-31`, `:53`, `:57-60`). 화면마다 같은 상자 아이콘이 나온다.
- 차트 빈 상태 문구 `기록이 2회 이상 쌓이면 추이를 볼 수 있어요`가 빈 축 아래 붙는다(S-03, S-13). 문구는 친절하지만 빈 차트를 그린 뒤 설명하는 순서다.
- 문구 어조는 해요체로 일관된다. 다만 S-10 요약처럼 감정이 필요한 순간에도 `완료` 한 단어로 끝나 기계적으로 느껴진다.

### 3.7 모션

- 모션이 tw-animate-css의 기본 fade·zoom(`src/styles/globals.css:4`, `src/ui/components/ui/dialog.tsx:53`, `src/ui/components/ui/drawer.tsx:28`)과 vaul 시트 이동뿐이다. 앱 코드(`src/app`)에서 animate·transition 클래스를 쓰는 곳은 6곳이다.
- 세트 완료, 세션 종료, 개인 기록 갱신처럼 보상이 필요한 순간에 움직임이 없다. 세트 완료 체크는 색만 바뀐다.
- 모션 토큰(`src/styles/globals.css:284-286`, `:291-294`)은 정의했지만 컴포넌트에서 직접 쓰는 곳이 거의 없다.
- 로딩은 shadcn Skeleton의 `animate-pulse`(`src/ui/components/ui/skeleton.tsx:10`) 그대로다.

## 4. UX 문제

### 4.1 탭 수

- 하단 탭이 5개(홈, 루틴, 히스토리, 체성분, 설정, `src/app/layout/navItems.ts:13-17`)다. 360px에서 탭 하나가 72px라 충분히 누를 수 있지만 `설정`이 사용 빈도에 비해 한 자리를 차지한다.
- 운동 라이브러리(S-02)는 탭이 없고 `루틴` 탭 아래(`prefixes: ['/routines', '/exercises']`, `src/app/layout/navItems.ts:14`)에 있다. 운동을 찾아보려는 사용자는 루틴 탭에서 다시 찾아 들어가야 한다. 운동 그림을 추가하면 라이브러리 비중이 커지므로 위치를 다시 볼 필요가 있다.
- 히스토리 안에 목록/캘린더 상단 탭과 `통계` 링크가 있어 탭 계층이 두 겹이다(S-11).

### 4.2 세션 중 입력 동선

- 세트 하나를 끝내려면 kg 칸 → 회 칸 → 완료 체크를 차례로 눌러야 한다. 값이 지난 기록과 같아도 완료 체크까지 3단계를 거친다(S-08).
- 지난 기록이 360px에서 `60 kg ×…`로 잘려(S-08) 이번 세트 무게를 정할 근거가 안 보인다.
- 하단 스테퍼 바는 현재 칸(`횟수`)만 표시하고, 어느 세트의 어느 칸인지 보여 주지 않는다. 포커스 테두리(청록 링)를 화면에서 찾아야 한다.
- 헤더 `종료` 버튼이 채운 primary라 세션 중 가장 강한 버튼이다. 실수로 누르기 쉬운 자리에 가장 눈에 띄는 색이 있다.
- 휴식 시트(S-09)가 화면 절반 이상을 덮어 다음 세트 입력칸이 가려진다.

### 4.3 피드백

- 세트 완료 피드백은 행 배경색 변경뿐이다(진동·소리 설정이나 움직임 없음).
- 세션 요약(S-10)에 지난번 대비 변화, 개인 기록 달성 같은 진척 피드백이 없다.
- 홈(S-01)의 주간 진행이 `0/1 완료`라는 글자로만 나온다. 진행 막대나 링 같은 시각 표현이 없다.
- 차트 렌더링 결함(S-13 Y축 부위 이름 잘림)은 데이터를 잘못 읽게 만든다. S-14 꺾은선 끝 끊김은 확인 필요.

## 5. 심각도별 목록

판단 기준: 상은 사용자가 지적한 "템플릿 느낌"의 주원인이거나 기록을 잘못 읽게 만드는 문제, 중은 화면 위계·동선을 해치는 문제, 하는 다듬기 수준이다.

### 상

| 번호 | 항목 | 화면 | 근거 |
| --- | --- | --- | --- |
| H-1 | 중립색·라운드·그림자가 shadcn neutral(zinc) 기본값 그대로다 | 전체 | `src/styles/globals.css:14-33`, `:90-107`, `:248-252` |
| H-2 | Pretendard 미적용으로 환경마다 글꼴이 다르고 Windows에서는 맑은 고딕으로 보인다 | 전체 | `src/styles/globals.css:8-9`, `:255-257` |
| H-3 | 모든 묶음이 같은 `rounded-lg border p-4` 카드이고 테두리로만 구역을 나눈다 | S-01, S-06, S-10, S-13 | `src/styles/globals.css:339`, `src/app/pages/home/HomePage.tsx:42`, `src/app/pages/history/StatsPage.tsx:150` |
| H-4 | 운동 라이브러리·상세에 그림이 없어 약 200개 운동이 텍스트 목록으로만 보인다 | S-02, S-03 | `src/app/pages/exercises/ExerciseLibrary.tsx:148`, `:340-346` |
| H-5 | 세션 세트 행에서 지난 기록이 잘리고, 입력칸과 완료 체크가 같은 모양이다 | S-08 | 캡처 `S-08_360_light.png` |
| H-6 | 부위별 세트 수 차트의 Y축 부위 이름이 잘려 막대가 어느 부위인지 알 수 없다(체성분 꺾은선 끝 끊김은 확인 필요) | S-13, S-14 | 캡처 `S-13_360_light.png`, `S-14_360_light.png` |

### 중

| 번호 | 항목 | 화면 | 근거 |
| --- | --- | --- | --- |
| M-1 | 타이포 위계가 평평하고 숫자 토큰(`--text-num-*`)을 핵심 숫자에 쓰지 않는다 | S-01, S-10 | `src/styles/globals.css:270-281`, `src/app/layout/PageHeader.tsx:32` |
| M-2 | 부위 색 토큰이 목록·히스토리에서 쓰이지 않아 색이 primary 하나뿐이다 | S-02, S-11 | `src/styles/globals.css:71-83` |
| M-3 | 홈 주 행동(`운동 시작`)이 카드 안 일반 버튼이라 시선이 모이지 않는다 | S-01 | `src/app/pages/home/HomePage.tsx:42` |
| M-4 | 세션 요약에 성취 피드백(변화량, 개인 기록)과 큰 숫자가 없다 | S-10 | `src/app/pages/workout/SessionSummaryPage.tsx:108`, `:130` |
| M-5 | 루틴 편집 스테퍼 9개가 같은 테두리 격자라 카드 하나가 한 화면을 차지한다 | S-06 | `src/app/pages/routines/RoutineItemCard.tsx:53` |
| M-6 | 세션 헤더 `종료`가 가장 강한 색 버튼이고 경과 시간은 작은 회색 글자다 | S-08 | 캡처 `S-08_360_light.png` |
| M-7 | 1회 기록에도 빈 차트를 그린 뒤 안내 문구를 붙인다 | S-03, S-13 | 캡처 `S-03_360_light.png` |
| M-8 | PC 1024px에서 720px 본문 + 큰 오른쪽 여백, 모바일 레이아웃을 늘린 모양이다 | 전체(PC) | `src/app/layout/AppLayout.tsx:57`, `:61` |
| M-9 | primary(청록)와 success(녹색) 색상각이 가까워 완료와 주 행동이 섞인다 | S-08, S-09 | `src/styles/globals.css:22`, `:50` |

### 하

| 번호 | 항목 | 화면 | 근거 |
| --- | --- | --- | --- |
| L-1 | 빈 상태가 회색 lucide 아이콘 고정 틀이다 | 빈 목록 전반 | `src/ui/components/common/EmptyState.tsx:27-31`, `:57-60` |
| L-2 | 모션이 tw-animate-css 기본 fade·zoom뿐이고 세트 완료·세션 종료에 움직임이 없다 | S-08, S-10 | `src/styles/globals.css:4`, `src/ui/components/ui/dialog.tsx:53` |
| L-3 | 활성 탭이 색만 바뀌고, 체성분 탭에 저울 아이콘을 쓴다 | 하단 탭 | `src/app/layout/NavLinks.tsx:58`, `src/app/layout/navItems.ts:16` |
| L-4 | 상단 컨트롤(기간 칩 + 세그먼트)이 두세 줄로 쌓인다 | S-03, S-14 | 캡처 `S-03_360_light.png`, `S-14_360_light.png` |
| L-5 | 히스토리 안 내비 형식이 세 가지(하단 탭, 상단 탭, 텍스트 링크)다 | S-11 | 캡처 `S-11_360_light.png` |
| L-6 | 설정 섹션 제목이 약하고 `JSON으로 내보내기`만 primary 채운 버튼이다 | S-16 | 캡처 `S-16_360_light.png` |
| L-7 | 주간 볼륨 Y축 눈금이 `2.3천`처럼 kg 단위와 섞인다 | S-13 | 캡처 `S-13_360_light.png` |
| L-8 | 운동 라이브러리가 `루틴` 탭 아래에 있어 찾기 어렵다 | S-02 | `src/app/layout/navItems.ts:14` |
