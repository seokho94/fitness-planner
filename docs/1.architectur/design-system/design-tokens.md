# 헬스 플래너 디자인 시스템·디자인 토큰 정의

- 작업: FP-33 (상위: FP-23 시각 디자인 시스템 정의 및 화면 시안 준비)
- 작성일: 2026-10-01
- 상태: 초안
- 기준 문서
  - [공통 UI·IA·내비게이션 명세](../mvp-design/ia-navigation.md)(이하 IA) 1.1절(탭 아이콘), 1.3절(반응형), 1.4절(레이아웃), 3장(공통 컴포넌트), 5.1절(숫자 표시), 5.6절(접근성 최소 기준)
  - [시장 조사](../../0.refference/market-research.md) 2~4장(경쟁 앱 비교), 6장(차용할 점)
  - [사전조사 종합 요약](../pre-research-summary.md) ADR-004(shadcn/ui + Tailwind CSS, Recharts)
  - [히스토리·통계 명세](../../2.feature/mvp-spec/history-stats.md)(이하 T7) 5.2절(부위별 빈도, Q-1), 7장(차트 사양)
  - [체성분 명세](../../2.feature/mvp-spec/body-measurement.md) 와이어프레임 변형 A(체성분 3계열 그래프)
  - [운동 라이브러리 명세](../../2.feature/mvp-spec/exercise-library.md) 2.1절(부위 `MuscleGroup` 13개)
- 검증 스크립트: [tools/verify-tokens.test.mjs](tools/verify-tokens.test.mjs) — 4장 명도 대비 표와 8.4절 색각 이상 시뮬레이션 값을 그대로 다시 계산한다.

> **외부 정보 표기**: shadcn/ui 변수 형식, Tailwind CSS 설정 방식, 글꼴 라이선스·파일 크기, 라이브러리 기본값처럼 이 프로젝트 밖의 정보는 작성자(Claude)가 알고 있는 지식으로 적었고 웹에서 다시 확인하지 않았다. 해당 서술에는 **(기준 시점 2026-10, 확인 필요)** 를 붙인다. 구현 착수 시 공식 문서로 확인한다.

이 문서는 화면 시안과 구현이 함께 쓰는 **디자인 원칙, 색·글꼴·간격·모션 토큰, 차트 팔레트**를 정한다. 화면 배치와 컴포넌트 동작은 IA를 따르며 여기서 반복하지 않는다. 토큰 값을 바꾸면 검증 스크립트를 다시 돌려 4장·8.4절 표를 고친다.

---

## 1. 디자인 원칙

| # | 원칙 | 내용 | 근거(시장 조사) |
| --- | --- | --- | --- |
| P-1 | **운동 중 한 손으로** | 세션 화면(S-08)의 자주 쓰는 조작(세트 완료, 중량·횟수 ±, 휴식 건너뛰기)은 화면 아래쪽 절반, 엄지가 닿는 곳에 둔다. 터치 대상은 44px 이상, 세션 화면의 스테퍼·완료 버튼은 48px로 키운다(6.3절). 한 번 탭으로 끝나는 조작을 기본으로 하고 길게 누르기·스와이프에만 있는 기능은 없다 | 번핏은 "한 손으로 빠르게 입력하는 숫자 입력 UI"와 "입력 탭 수 줄이기"가 장점(2.2절). Strong·Hevy의 세트 표(이전 / 중량 / 횟수 / 체크)가 사실상 표준(3.1절, 6.2절) |
| P-2 | **숫자가 주인공** | 중량·횟수·타이머·체중은 화면에서 가장 크고 굵은 글자다. 라벨·단위는 한 단계 작고 옅게 쓴다. 모든 숫자는 `tabular-nums`(5.3절)로 자릿수가 바뀌어도 흔들리지 않는다 | 기록 앱의 핵심 화면은 숫자 표다(Strong·Hevy 세트 표, 인바디 결과지의 수치 막대, 2.5절) |
| P-3 | **차분한 기록 앱 톤** | 중립 회색(zinc) 면 위에 강조색 1개(청록, `primary`)만 쓴다. 장식용 그라데이션·일러스트·배지 남발을 하지 않는다. 화면당 Primary 버튼은 1개(IA 4.2절) | 플랜핏은 "화면 요소가 많다", JEFIT는 "광고와 복잡한 UI"가 단점(2.1절, 3.3절). FitNotes·번핏처럼 단순한 화면이 개인 기록 용도에 맞다(3.4절, 2.2절) |
| P-4 | **색은 상태를 말할 때만, 그리고 색만으로는 말하지 않는다** | 의미 색(성공·경고·정보·오류)과 도메인 상태 색(3.4절)은 상태 표시에만 쓴다. 모든 상태는 아이콘·텍스트·모양 중 하나 이상을 함께 쓴다(IA 5.6절 "색에 의존하지 않기") | 경쟁 앱 비교의 직접 근거는 없음. IA 5.6절 기준을 원칙으로 올린 것 |
| P-5 | **체성분은 인바디 결과지처럼 익숙하게** | 체중·골격근량·체지방량 3계열은 같은 kg 축, 같은 순서·같은 색으로 앱 전체에서 고정한다(8.2절) | 국내 헬스장 이용자는 인바디 결과지 형식(체중·골격근량·체지방량)에 익숙하다(2.5절, 6.3절) |

---

## 2. 토큰 구조

| 층 | 예 | 정의 위치 | 화면 코드에서 |
| --- | --- | --- | --- |
| 원시 값 | `oklch(0.511 0.086 186.4)` | `globals.css`의 `:root`, `.dark` | 쓰지 않는다 |
| 의미 토큰(shadcn/ui 변수) | `--primary`, `--muted-foreground` | `globals.css` (3.2절) | Tailwind 클래스로 쓴다: `bg-primary`, `text-muted-foreground` |
| 확장 의미 토큰(이 프로젝트) | `--success`, `--plan-missed`, `--chart-weight`, `--muscle-chest` | `globals.css` (3.3~3.5절) | `text-success`, `bg-set-done`, `fill-chart-weight` |

- 화면 코드는 의미 토큰만 쓴다. Tailwind 기본 팔레트 클래스(`text-red-600`, `bg-zinc-100`)를 화면에 직접 쓰지 않는다. 다크 모드에서 값이 바뀌지 않기 때문이다.
- 다크 모드는 `<html>`에 `.dark` 클래스를 붙여 바꾼다. 기본값은 시스템 설정(`prefers-color-scheme`)을 따르는 것이고, S-16 설정에서 시스템/라이트/다크를 고를 수 있다(F-SE-01, FP-34). 선택값 저장·적용 시점·깜빡임 방지는 [T9 5.5절](../../2.feature/mvp-spec/data-io-settings.md)을 따른다.

---

## 3. 색

### 3.1 shadcn/ui 변수 형식 (기준 시점 2026-10, 확인 필요)

- shadcn/ui는 Tailwind CSS v4 기준 템플릿에서 색을 **OKLCH 전체 값**(`--primary: oklch(0.205 0 0);`)으로 정의하고, `@theme inline`에서 `--color-primary: var(--primary);`로 Tailwind 색에 연결한다. 기본 반경은 `--radius: 0.625rem`이고 사이드바 변수(`--sidebar-*`)가 함께 있다. 애니메이션은 `tw-animate-css`를 쓴다. **(기준 시점 2026-10, 확인 필요)**
- 예전(Tailwind v3) 형식은 HSL 채널만 적고(`--primary: 222.2 47.4% 11.2%;`) `hsl(var(--primary))`로 감쌌다. 이 문서는 **v4 OKLCH 형식**을 따른다. 따라서 차트 등에서 색을 직접 참조할 때는 `hsl(var(--chart-1))`가 아니라 `var(--chart-1)`로 쓴다(T7 7.2절 표기 정정은 10장).
- shadcn/ui v4 기본 템플릿에는 `--destructive-foreground`가 없다(파괴적 버튼 라벨은 흰색 고정). **(기준 시점 2026-10, 확인 필요)** 이 프로젝트는 다크 모드의 밝은 빨강 위 흰 글자가 대비 기준에 못 미치므로(흰색 / `#F87171` = 2.77:1) `--destructive-foreground`를 다시 두고 파괴적 버튼에 `text-destructive-foreground`를 쓴다.
- 아래 표의 HEX는 사람이 읽기 위한 참고값이고, CSS에는 OKLCH 값을 쓴다. OKLCH는 소수 셋째 자리(색상각은 첫째 자리)로 반올림했으며 반올림 후 HEX가 1단위 바뀌는 경우가 있다(대비 값은 반올림 후 값으로 계산).

### 3.2 shadcn/ui 테마 변수 (라이트 / 다크)

기본 중립색은 zinc 계열, 강조색은 청록(teal)이다.

| 변수 | 라이트 OKLCH | 라이트 HEX | 다크 OKLCH | 다크 HEX | 용도 |
| --- | --- | --- | --- | --- | --- |
| `--background` | `oklch(1 0 0)` | `#FFFFFF` | `oklch(0.141 0.004 285.8)` | `#09090B` | 화면 바탕 |
| `--foreground` | `oklch(0.21 0.006 285.9)` | `#18181B` | `oklch(0.985 0 0)` | `#FAFAFA` | 본문 |
| `--card` | `oklch(1 0 0)` | `#FFFFFF` | `oklch(0.21 0.006 285.9)` | `#18181B` | 카드 면 |
| `--card-foreground` | `oklch(0.21 0.006 285.9)` | `#18181B` | `oklch(0.985 0 0)` | `#FAFAFA` | 카드 본문 |
| `--popover` | `oklch(1 0 0)` | `#FFFFFF` | `oklch(0.21 0.006 285.9)` | `#18181B` | 메뉴·시트·다이얼로그 면 |
| `--popover-foreground` | `oklch(0.21 0.006 285.9)` | `#18181B` | `oklch(0.985 0 0)` | `#FAFAFA` | 위 본문 |
| `--primary` | `oklch(0.511 0.086 186.4)` | `#0F766E` | `oklch(0.785 0.133 181.9)` | `#2DD4BF` | Primary 버튼, 활성 탭, 링크 |
| `--primary-foreground` | `oklch(1 0 0)` | `#FFFFFF` | `oklch(0.277 0.045 192.5)` | `#042F2E` | Primary 버튼 라벨 |
| `--secondary` | `oklch(0.967 0.001 0)` | `#F4F4F5` | `oklch(0.274 0.005 286)` | `#27272A` | 보조 버튼 면 |
| `--secondary-foreground` | `oklch(0.21 0.006 285.9)` | `#18181B` | `oklch(0.985 0 0)` | `#FAFAFA` | 보조 버튼 라벨 |
| `--muted` | `oklch(0.967 0.001 0)` | `#F4F4F5` | `oklch(0.274 0.005 286)` | `#27272A` | 옅은 면(스켈레톤, 표 머리, 차트 커서) |
| `--muted-foreground` | `oklch(0.478 0.016 285.8)` | `#5C5C66` | `oklch(0.712 0.013 286.1)` | `#A1A1AA` | 보조 텍스트, placeholder, 단위, 비활성 탭 |
| `--accent` | `oklch(0.956 0.015 186.7)` | `#E6F4F2` | `oklch(0.322 0.046 186.3)` | `#123B37` | 선택된 칩·메뉴 항목·hover 행 |
| `--accent-foreground` | `oklch(0.386 0.059 188.4)` | `#134E4A` | `oklch(0.953 0.05 180.8)` | `#CCFBF1` | 위 텍스트 |
| `--destructive` | `oklch(0.577 0.215 27.3)` | `#DC2626` | `oklch(0.711 0.166 22.2)` | `#F87171` | 파괴적 버튼, 오류 문구·테두리 |
| `--destructive-foreground` | `oklch(1 0 0)` | `#FFFFFF` | `oklch(0.258 0.089 26)` | `#450A0A` | 파괴적 버튼 라벨(3.1절 확장) |
| `--border` | `oklch(0.92 0.004 286.3)` | `#E4E4E7` | `oklch(0.303 0.009 285.9)` | `#2E2E33` | 카드·구분선(장식용, 4장 참고) |
| `--input` | `oklch(0.64 0.013 286)` | `#8B8B94` | `oklch(0.569 0.014 286)` | `#76767F` | 입력칸·스테퍼·체크박스 테두리 |
| `--ring` | `oklch(0.6 0.104 184.7)` | `#0D9488` | `oklch(0.785 0.133 181.9)` | `#2DD4BF` | 포커스 링 |
| `--chart-1` | `oklch(0.511 0.086 186.4)` | `#0F766E` | `oklch(0.785 0.133 181.9)` | `#2DD4BF` | 단일 계열 차트(볼륨·1RM 등, 8.3절) |
| `--chart-2` | `oklch(0.553 0.174 38.4)` | `#C2410C` | `oklch(0.758 0.159 55.9)` | `#FB923C` | 다계열 2번째 |
| `--chart-3` | `oklch(0.379 0.138 265.5)` | `#1E3A8A` | `oklch(0.87 0.062 274)` | `#C7D2FE` | 다계열 3번째 |
| `--chart-4` | `oklch(0.518 0.226 323.9)` | `#A21CAF` | `oklch(0.748 0.207 322.2)` | `#E879F9` | 다계열 4번째 |
| `--chart-5` | `oklch(0.37 0.012 285.8)` | `#3F3F46` | `oklch(0.712 0.013 286.1)` | `#A1A1AA` | 다계열 5번째(중립) |
| `--sidebar` | `oklch(0.985 0 0)` | `#FAFAFA` | `oklch(0.179 0.004 286)` | `#111113` | `lg` 이상 사이드 내비 면(IA 1.3절) |
| `--sidebar-foreground` | `oklch(0.21 0.006 285.9)` | `#18181B` | `oklch(0.985 0 0)` | `#FAFAFA` | 사이드 내비 항목 |
| `--sidebar-primary` | `oklch(0.511 0.086 186.4)` | `#0F766E` | `oklch(0.785 0.133 181.9)` | `#2DD4BF` | 사이드 내비 강조 |
| `--sidebar-primary-foreground` | `oklch(1 0 0)` | `#FFFFFF` | `oklch(0.277 0.045 192.5)` | `#042F2E` | 위 라벨 |
| `--sidebar-accent` | `oklch(0.956 0.015 186.7)` | `#E6F4F2` | `oklch(0.322 0.046 186.3)` | `#123B37` | 활성 항목 면 |
| `--sidebar-accent-foreground` | `oklch(0.386 0.059 188.4)` | `#134E4A` | `oklch(0.953 0.05 180.8)` | `#CCFBF1` | 활성 항목 글자 |
| `--sidebar-border` | `oklch(0.92 0.004 286.3)` | `#E4E4E7` | `oklch(0.303 0.009 285.9)` | `#2E2E33` | 사이드 내비 구분선 |
| `--sidebar-ring` | `oklch(0.6 0.104 184.7)` | `#0D9488` | `oklch(0.785 0.133 181.9)` | `#2DD4BF` | 사이드 내비 포커스 링 |

- `--input`을 shadcn 기본값(라이트 `--border`와 같은 옅은 회색)보다 진하게 둔 것은 IA 5.6절 "입력 테두리 3:1" 때문이다. 카드 구분선(`--border`)은 정보를 전달하지 않는 장식이라 3:1 대상이 아니다. 테두리만으로 범위가 드러나야 하는 요소(입력칸, 미선택 필터 칩, 체크박스, 스테퍼)는 반드시 `border-input`을 쓴다.
- `--muted-foreground`는 shadcn 기본(zinc-500, `#71717A`)보다 한 단계 진하다. 기본값은 `--muted` 면 위에서 4.5:1에 못 미치기 때문이다(placeholder·단위가 `muted` 위에 올 수 있음).
- 다크 모드는 그림자가 잘 보이지 않으므로 면 밝기로 높이를 나타낸다: `background`(0.141) < `sidebar`(0.179) < `card`·`popover`(0.21) < `muted`(0.274).

### 3.3 의미 색 (success, warning, info)

`-soft`는 배지·행 배경처럼 옅은 면, `-soft-foreground`는 그 위 글자다. 오류는 shadcn `--destructive`를 쓰고 옅은 면만 추가한다.

| 변수 | 라이트 OKLCH | 라이트 HEX | 다크 OKLCH | 다크 HEX | 용도 |
| --- | --- | --- | --- | --- | --- |
| `--success` | `oklch(0.527 0.137 150.1)` | `#15803D` | `oklch(0.8 0.182 151.7)` | `#4ADE80` | 완료·성공 텍스트·아이콘, 성공 토스트 아이콘 |
| `--success-foreground` | `oklch(1 0 0)` | `#FFFFFF` | `oklch(0.266 0.063 152.9)` | `#052E16` | `success` 채움 위 글자 |
| `--success-soft` | `oklch(0.962 0.043 156.7)` | `#DCFCE7` | `oklch(0.272 0.05 155.4)` | `#0F2E1C` | 성공 옅은 면 |
| `--success-soft-foreground` | `oklch(0.393 0.09 152.5)` | `#14532D` | `oklch(0.925 0.081 156)` | `#BBF7D0` | 위 글자 |
| `--warning` | `oklch(0.555 0.146 49)` | `#B45309` | `oklch(0.837 0.164 84.4)` | `#FBBF24` | 주의 텍스트·아이콘 |
| `--warning-foreground` | `oklch(1 0 0)` | `#FFFFFF` | `oklch(0.279 0.074 45.6)` | `#451A03` | `warning` 채움 위 글자 |
| `--warning-soft` | `oklch(0.962 0.058 95.6)` | `#FEF3C7` | `oklch(0.272 0.045 78.4)` | `#33240A` | 주의 옅은 면 |
| `--warning-soft-foreground` | `oklch(0.414 0.105 45.9)` | `#78350F` | `oklch(0.924 0.115 95.7)` | `#FDE68A` | 위 글자 |
| `--info` | `oklch(0.488 0.217 264.4)` | `#1D4ED8` | `oklch(0.714 0.143 254.6)` | `#60A5FA` | 정보 토스트 아이콘, 안내 문구 |
| `--info-foreground` | `oklch(1 0 0)` | `#FFFFFF` | `oklch(0.282 0.087 267.9)` | `#172554` | `info` 채움 위 글자 |
| `--info-soft` | `oklch(0.932 0.032 255.6)` | `#DBEAFE` | `oklch(0.256 0.058 263.4)` | `#14223F` | 정보 옅은 면 |
| `--info-soft-foreground` | `oklch(0.379 0.138 265.5)` | `#1E3A8A` | `oklch(0.882 0.057 254.1)` | `#BFDBFE` | 위 글자 |
| `--destructive-soft` | `oklch(0.936 0.031 17.7)` | `#FEE2E2` | `oklch(0.251 0.061 22.4)` | `#3A1414` | 오류 옅은 면(저장 안 됨 행) |
| `--destructive-soft-foreground` | `oklch(0.444 0.161 26.9)` | `#991B1B` | `oklch(0.885 0.059 18.3)` | `#FECACA` | 위 글자 |

- 토스트(IA 3.5절): success → `CircleCheck` 아이콘 `text-success`, info → `Info` 아이콘 `text-info`, error → `CircleAlert` 아이콘 `text-destructive`. 토스트 면은 `popover`이고 아이콘 + 문구로 종류를 구분한다.
- 증감(IA 5.1절): 색을 입히지 않는다(체중 증가가 좋은지 나쁜지는 사용자 목표마다 다르다). 부호와 `TrendingUp`/`TrendingDown`/`Minus` 아이콘을 `text-muted-foreground`로 쓴다.

### 3.4 도메인 상태 색

도메인 상태 변수는 3.3절 의미 색을 다시 가리키는 별칭이다(`--plan-done: var(--success)`). 상태의 의미가 바뀌면 이 표만 고친다. **모든 상태는 색 외 구분 수단(아이콘·모양·텍스트)을 함께 쓴다.** 색만 빼고 회색조로 봐도 상태를 읽을 수 있어야 한다.

| 상태 | 변수 | 값(별칭) | 색 외 구분 수단 | 적용 위치 |
| --- | --- | --- | --- | --- |
| 주간 계획 **완료** | `--plan-done` | `var(--success)` | 채운 원 안 체크 아이콘 `CircleCheck`(채움), 요일 아래 텍스트 "완료" | S-01 이번 주, S-07 주간 계획 |
| 주간 계획 **놓침** | `--plan-missed` | `var(--warning)` | `CircleX` 아이콘(외곽선), 텍스트 "놓침". 원 테두리를 점선이 아닌 실선으로 | S-01, S-07 |
| 주간 계획 **예정** | `--plan-scheduled` | `var(--muted-foreground)` | 빈 원 `Circle`(외곽선), 텍스트 "예정" | S-01, S-07 |
| 주간 계획 **오늘** | `--plan-today` | `var(--primary)` | 요일 칸 전체에 2px 테두리(`ring-2`) + 굵은 요일 글자 + 텍스트 "오늘". 오늘이 배정일이면 오늘 표시와 완료/예정 아이콘이 함께 나온다 | S-01, S-07 |
| 배정 없음 | (색 없음) | `var(--muted-foreground)` | 아이콘 없이 `–` | S-01, S-07 |
| **세트 완료** | `--set-done` / `--set-done-soft` | `var(--success)` / `var(--success-soft)` | 체크박스가 채워지고 체크 아이콘 표시(`[v]`), 행 배경 `set-done-soft`, 체크박스 `aria-checked="true"` + 접근성 이름 "1세트 완료됨" | S-08 세트 행, S-12 |
| **저장 안 됨** | `--unsaved` / `--unsaved-soft` / `--unsaved-soft-foreground` | `var(--destructive)` / `var(--destructive-soft)` / `var(--destructive-soft-foreground)` | 행 배경 `unsaved-soft` + 왼쪽 3px 세로 막대 `unsaved` + `CircleAlert` 아이콘 + 텍스트 "저장 안 됨" + `다시 시도` 버튼(`RotateCw`). 문구 영역 `role="alert"`(IA 5.5절) | S-08 세트 행 |

- 주간 계획 4종의 색이 색각 이상에서 비슷해지는 쌍이 있다(8.4절: 제3색맹 시 완료–오늘 ΔE 0.016). 그래서 4종은 **아이콘 모양(채운 체크 원 / X 원 / 빈 원 / 칸 테두리)과 텍스트 라벨이 1차 구분 수단**이고 색은 보조다. IA 4.5절 와이어프레임 기호 `v`·`x`·`o`·`*`와 1:1로 대응한다.
- 놓침을 `destructive`(빨강)가 아닌 `warning`으로 둔 것은 P-3(차분한 톤) 때문이다. 놓친 운동은 오류가 아니다.
- 세트 완료 행은 글자를 `foreground` 그대로 두고 배경만 바꾼다(완료한 기록도 다시 읽고 고칠 수 있어야 하므로 흐리게 하지 않는다).
- 비활성 상태(`disabled`)는 `opacity-50`으로 표시한다. WCAG 2.1 대비 기준은 비활성 요소를 제외하므로 4장 표에 넣지 않는다. 대신 비활성 사유를 텍스트로 함께 보인다(IA 3.4절 `disabledReason`).

### 3.5 부위 색 (`MuscleGroup` 13개)

8.3절 차트 팔레트의 일부이며 정의는 여기에 둔다. 부위 칩 앞 작은 점(8px), 부위 배지, 향후 부위별 누적 차트에 쓴다. **13색은 색각 이상에서 모두 구분되지 않는다(8.4절). 부위 색은 항상 부위 이름 텍스트와 함께 쓰고, 색만으로 부위를 나타내지 않는다.**

| 순서 | 코드값 | 표시 이름 | 변수 | 라이트 OKLCH | 라이트 HEX | 다크 OKLCH | 다크 HEX |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `CHEST` | 가슴 | `--muscle-chest` | `oklch(0.505 0.19 27.5)` | `#B91C1C` | `oklch(0.711 0.166 22.2)` | `#F87171` |
| 2 | `BACK` | 등 | `--muscle-back` | `oklch(0.488 0.217 264.4)` | `#1D4ED8` | `oklch(0.714 0.143 254.6)` | `#60A5FA` |
| 3 | `SHOULDERS` | 어깨 | `--muscle-shoulders` | `oklch(0.553 0.174 38.4)` | `#C2410C` | `oklch(0.758 0.159 55.9)` | `#FB923C` |
| 4 | `BICEPS` | 이두 | `--muscle-biceps` | `oklch(0.491 0.241 292.6)` | `#6D28D9` | `oklch(0.709 0.159 293.5)` | `#A78BFA` |
| 5 | `TRICEPS` | 삼두 | `--muscle-triceps` | `oklch(0.518 0.226 323.9)` | `#A21CAF` | `oklch(0.748 0.207 322.2)` | `#E879F9` |
| 6 | `FOREARMS` | 전완 | `--muscle-forearms` | `oklch(0.525 0.199 4)` | `#BE185D` | `oklch(0.725 0.175 349.8)` | `#F472B6` |
| 7 | `ABS` | 복근 | `--muscle-abs` | `oklch(0.554 0.121 66.4)` | `#A16207` | `oklch(0.861 0.173 91.9)` | `#FACC15` |
| 8 | `QUADRICEPS` | 대퇴사두 | `--muscle-quadriceps` | `oklch(0.527 0.137 150.1)` | `#15803D` | `oklch(0.8 0.182 151.7)` | `#4ADE80` |
| 9 | `HAMSTRINGS` | 햄스트링 | `--muscle-hamstrings` | `oklch(0.511 0.086 186.4)` | `#0F766E` | `oklch(0.785 0.133 181.9)` | `#2DD4BF` |
| 10 | `GLUTES` | 둔근 | `--muscle-glutes` | `oklch(0.532 0.141 131.6)` | `#4D7C0F` | `oklch(0.849 0.207 128.8)` | `#A3E635` |
| 11 | `CALVES` | 종아리 | `--muscle-calves` | `oklch(0.52 0.094 223.1)` | `#0E7490` | `oklch(0.797 0.134 211.5)` | `#22D3EE` |
| 12 | `FULL_BODY` | 전신 | `--muscle-full-body` | `oklch(0.446 0.037 257.3)` | `#475569` | `oklch(0.711 0.035 256.8)` | `#94A3B8` |
| 13 | `CARDIO` | 유산소 | `--muscle-cardio` | `oklch(0.473 0.125 46.2)` | `#92400E` | `oklch(0.666 0.157 58.3)` | `#D97706` |

- 상체 밀기(가슴·어깨·삼두)는 빨강~자홍, 당기기(등·이두)는 파랑~보라, 하체(대퇴사두·햄스트링·둔근·종아리)는 초록~청록, 그 외(복근·전신·유산소)는 노랑·회색·갈색 계열로 묶었다. 같은 묶음 안의 색이 비슷한 것은 의도한 것이다.
- 모든 부위 색은 카드 면 대비 3:1 이상이다(4장 끝 줄).

---

## 4. 명도 대비 검증

기준: IA 5.6절 — 본문 텍스트 4.5:1 이상, 큰 텍스트·아이콘·입력 테두리·포커스 링(그래픽 요소) 3:1 이상. 대비는 WCAG 2.1 상대 휘도 공식으로 계산했고, OKLCH 반올림 후 실제로 렌더링될 sRGB 값을 썼다(검증 스크립트 `명도 대비` 테스트). 텍스트로 쓰일 수 있는 조합은 아이콘 용도라도 4.5:1로 판정했다.

| 용도 | 전경 / 배경 | 기준 | 라이트 | 다크 | 판정 |
| --- | --- | --- | --- | --- | --- |
| 본문 | `foreground` / `background` | 4.5:1 | 17.73 | 19.05 | 충족 |
| 카드 본문 | `card-foreground` / `card` | 4.5:1 | 17.73 | 16.98 | 충족 |
| 보조 텍스트 | `muted-foreground` / `background` | 4.5:1 | 6.62 | 7.77 | 충족 |
| 보조 텍스트(muted 위), placeholder | `muted-foreground` / `muted` | 4.5:1 | 6.01 | 5.81 | 충족 |
| 보조 텍스트(카드 위) | `muted-foreground` / `card` | 4.5:1 | 6.62 | 6.92 | 충족 |
| Primary 버튼 라벨 | `primary-foreground` / `primary` | 4.5:1 | 5.47 | 7.79 | 충족 |
| 링크·강조 텍스트, 활성 탭 | `primary` / `background` | 4.5:1 | 5.47 | 10.70 | 충족 |
| 카드 안 강조 텍스트 | `primary` / `card` | 4.5:1 | 5.47 | 9.54 | 충족 |
| Secondary 버튼 라벨 | `secondary-foreground` / `secondary` | 4.5:1 | 16.11 | 14.26 | 충족 |
| 선택된 칩·hover 행 | `accent-foreground` / `accent` | 4.5:1 | 8.38 | 10.95 | 충족 |
| 파괴적 버튼 라벨 | `destructive-foreground` / `destructive` | 4.5:1 | 4.83 | 5.84 | 충족 |
| 오류 문구 | `destructive` / `background` | 4.5:1 | 4.83 | 7.20 | 충족 |
| 카드 안 오류 문구 | `destructive` / `card` | 4.5:1 | 4.83 | 6.42 | 충족 |
| 입력 테두리 | `input` / `background` | 3:1 | 3.37 | 4.42 | 충족 |
| 카드 안 입력 테두리 | `input` / `card` | 3:1 | 3.37 | 3.94 | 충족 |
| 포커스 링 | `ring` / `background` | 3:1 | 3.75 | 10.70 | 충족 |
| 카드 안 포커스 링 | `ring` / `card` | 3:1 | 3.75 | 9.54 | 충족 |
| 보조 아이콘(탭 바 비활성 탭 등) | `muted-foreground` / `background` | 3:1 | 6.62 | 7.77 | 충족 |
| 사이드 내비 항목 | `sidebar-foreground` / `sidebar` | 4.5:1 | 16.98 | 18.05 | 충족 |
| 사이드 내비 활성 항목 | `sidebar-accent-foreground` / `sidebar-accent` | 4.5:1 | 8.38 | 10.95 | 충족 |
| 완료 텍스트·아이콘 | `success` / `background` | 4.5:1 | 5.02 | 11.40 | 충족 |
| 성공 배지(채움) | `success-foreground` / `success` | 4.5:1 | 5.02 | 8.55 | 충족 |
| 성공 배지(옅은 배경) | `success-soft-foreground` / `success-soft` | 4.5:1 | 8.27 | 12.13 | 충족 |
| 경고·놓침 텍스트 | `warning` / `background` | 4.5:1 | 5.03 | 11.92 | 충족 |
| 경고 배지(채움) | `warning-foreground` / `warning` | 4.5:1 | 5.03 | 8.98 | 충족 |
| 경고 배지(옅은 배경) | `warning-soft-foreground` / `warning-soft` | 4.5:1 | 8.14 | 12.07 | 충족 |
| 정보 텍스트 | `info` / `background` | 4.5:1 | 6.71 | 7.83 | 충족 |
| 정보 배지(채움) | `info-foreground` / `info` | 4.5:1 | 6.71 | 5.79 | 충족 |
| 정보 배지(옅은 배경) | `info-soft-foreground` / `info-soft` | 4.5:1 | 8.49 | 11.11 | 충족 |
| 세트 완료 행 본문 | `foreground` / `success-soft` | 4.5:1 | 16.12 | 14.08 | 충족 |
| 세트 완료 행 체크 아이콘 | `success` / `success-soft` | 3:1 | 4.57 | 8.42 | 충족 |
| 저장 안 됨 행 문구 | `destructive-soft-foreground` / `destructive-soft` | 4.5:1 | 6.80 | 11.27 | 충족 |
| 저장 안 됨 행 본문(값) | `foreground` / `destructive-soft` | 4.5:1 | 14.53 | 15.60 | 충족 |
| 저장 안 됨 행 아이콘·세로 막대 | `destructive` / `destructive-soft` | 3:1 | 3.96 | 5.90 | 충족 |
| 주간 계획 예정 아이콘 | `muted-foreground` / `background` | 3:1 | 6.62 | 7.77 | 충족 |
| 주간 계획 오늘 테두리(accent 위) | `primary` / `accent` | 3:1 | 4.84 | 6.63 | 충족 |
| 차트 1 | `chart-1` / `card` | 3:1 | 5.47 | 9.54 | 충족 |
| 차트 2 | `chart-2` / `card` | 3:1 | 5.19 | 7.84 | 충족 |
| 차트 3 | `chart-3` / `card` | 3:1 | 10.36 | 11.89 | 충족 |
| 차트 4 | `chart-4` / `card` | 3:1 | 6.32 | 7.21 | 충족 |
| 차트 5 | `chart-5` / `card` | 3:1 | 10.46 | 6.92 | 충족 |
| 체중 선 | `chart-weight` / `card` | 3:1 | 10.46 | 11.99 | 충족 |
| 골격근량 선 | `chart-muscle` / `card` | 3:1 | 6.71 | 6.98 | 충족 |
| 체지방량 선 | `chart-fat` / `card` | 3:1 | 5.19 | 7.84 | 충족 |
| 부위 색 13개(최솟값) | `muscle-*` / `card` | 3:1 | 4.92 (복근) | 5.57 (유산소) | 충족 |

- **미달 조합 없음.** 처음 후보 중 미달이었던 조합과 대체안은 다음과 같고, 위 표는 대체안을 반영한 값이다.

| 처음 후보(shadcn 기본 등) | 대비 | 문제 | 대체안(채택) |
| --- | --- | --- | --- |
| 라이트 `muted-foreground` zinc-500 `#71717A` / `muted` `#F4F4F5` | 약 4.4 | 4.5:1 미달 | `#5C5C66` → 6.01 |
| 라이트 `input` = `border` `#E4E4E7` / `background` | 약 1.3 | 입력 테두리 3:1 미달 | `#8B8B94` → 3.37 |
| 다크 흰 글자 / `destructive` `#F87171` | 2.77 | 4.5:1 미달 | `destructive-foreground` `#450A0A` → 5.84 |

- 장식용 `--border`(카드 구분선)는 정보를 전달하지 않으므로 3:1 대상이 아니다(3.2절). 테두리로 범위를 알려야 하는 요소는 `--input`을 쓴다.
- 차트 축·격자: 축 눈금 글자는 `muted-foreground`(위 "보조 텍스트(카드 위)" 행)라 충족한다. 격자선은 장식이므로 `border`를 쓴다.

---

## 5. 타이포그래피

### 5.1 글꼴

| 후보 | 라이선스 | 크기(woff2, 참고) | 숫자 `tnum` | 평가 |
| --- | --- | --- | --- | --- |
| **Pretendard Variable** | SIL OFL 1.1 | 전체 가변 파일 약 2 MB, 동적 서브셋(유니코드 범위별 분할) 사용 시 화면당 수십~수백 KB | 지원 | **추천.** 국내 앱·웹에서 가장 흔한 산세리프, 시스템 UI(SF·Roboto)와 라틴 글자 모양이 비슷해 대체 글꼴로 바뀌어도 어색함이 적다. 굵기 축 하나로 400~700을 모두 쓴다 |
| Noto Sans KR (가변) | SIL OFL 1.1 | 가변 전체 수 MB, Google Fonts 분할 제공 | 지원 | 안정적이나 같은 크기에서 글자가 다소 크고 숫자 폭이 넓다 |
| SUIT Variable | SIL OFL 1.1 | 약 1~2 MB | 확인 필요 | 숫자 모양이 깔끔하나 사용 사례·문서가 Pretendard보다 적다 |
| Spoqa Han Sans Neo | SIL OFL 1.1 | 굵기별 정적 파일, 굵기당 수백 KB~1 MB | 지원 | 가변 글꼴이 아니라 굵기마다 파일이 늘어난다 |
| 시스템 글꼴만 | — | 0 | 플랫폼마다 다름 | 번들 0이지만 Android 기종·Windows에서 한글 모양이 제각각 |

- 위 라이선스·크기·`tnum` 지원 여부는 **(기준 시점 2026-10, 확인 필요)**. 특히 크기는 배포 버전·서브셋 방식에 따라 크게 다르다.
- **결정(제안)**: Pretendard Variable을 **앱에 포함해(self-host) 배포**한다. 오프라인 우선 앱이고 Capacitor 앱에서도 같은 화면이 나와야 하므로 CDN에 의존하지 않는다.
  - 웹(PWA): 동적 서브셋 CSS + woff2 파일을 정적 자산으로 두고 서비스 워커가 사용 중 받은 조각을 캐시한다. 첫 화면은 `font-display: swap`으로 시스템 글꼴이 먼저 보인다.
  - 앱(Capacitor): 같은 파일을 번들에 넣는다. 번들 크기가 문제가 되면 KS X 1001 2,350자 + 라틴 서브셋 1개 파일(약 300~500 KB 예상, 확인 필요)로 바꾼다.
  - 라이선스(OFL)는 글꼴 단독 판매만 금지하므로 앱 번들 포함은 문제없다. 라이선스 파일을 `public/fonts/`에 함께 둔다. **(기준 시점 2026-10, 확인 필요)**
- 대체 글꼴 순서(시스템 폰트 대체):

```css
font-family: "Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, system-ui,
  "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", "Segoe UI", Roboto, sans-serif;
```

### 5.2 크기·굵기·줄간격 스케일

기준 폭 360px, `1rem = 16px`. 브라우저 글자 크기 설정을 따르도록 `rem`으로 쓴다. 한글은 받침 때문에 줄간격을 라틴 기준보다 넉넉히(본문 1.5) 둔다.

| 토큰 (Tailwind) | 크기 | 줄간격 | 굵기 | 용도 |
| --- | --- | --- | --- | --- |
| `text-num-display` | 48px (3rem) | 56px | 600 | 휴식 타이머 남은 시간(S-09) |
| `text-num-xl` | 32px (2rem) | 40px | 600 | 요약 카드 대표 수치(최근 체중, 세션 요약 볼륨) |
| `text-num-lg` | 22px (1.375rem) | 28px | 600 | 세션 세트 행의 중량·횟수 표시, 스테퍼 값(S-08) |
| `text-xl` | 20px | 28px | 600 | 화면 제목(`PageHeader`), 시트·다이얼로그 제목 |
| `text-lg` | 18px | 26px | 600 | 섹션·카드 제목, 세션의 운동 이름 |
| `text-base` | 16px | 24px | 400 / 500 | 본문 기본, **모든 입력칸**, 버튼 라벨(500) |
| `text-sm` | 14px | 20px | 400 / 500 | 보조 본문, 목록 보조 줄, 칩 라벨, 오류 문구. **본문 최소 크기** |
| `text-xs` | 12px | 16px | 500 | 탭 바 라벨, 차트 축 눈금(T7 7.2절), 배지 안 숫자에만 쓴다. 이 크기에만 있는 정보는 두지 않는다 |

- 굵기는 400(본문), 500(버튼·라벨·강조), 600(제목·숫자) 세 가지만 쓴다. 700 이상은 쓰지 않는다(P-3).
- 숫자 옆 단위는 숫자보다 한 단계 작고 `muted-foreground`, 굵기 400이다. 예: `text-num-lg` 값 `62.5` + `text-sm` 단위 `kg`.
- 자간: 본문 0, `text-num-*`는 `-0.01em`(큰 숫자는 벌어져 보이므로).
- 200% 확대(IA 5.6절): 고정 높이 컨테이너에 글자를 가두지 않고 `min-h-*`를 쓴다. 탭 바 라벨은 확대 시 줄바꿈 대신 말줄임한다.

### 5.3 숫자 규칙 (`tabular-nums`)

- 숫자가 들어가는 모든 요소에 `tabular-nums`를 건다. 세트 표, 스테퍼, 타이머, 차트 축·툴팁, 체성분 목록, 통계 카드, 날짜 숫자. 간단히 하기 위해 `body`에 기본으로 걸고(`font-variant-numeric: tabular-nums`), 긴 문장 안 숫자 모양이 어색한 곳(설명 문단)만 `proportional-nums`로 되돌린다.
- 같은 열의 숫자는 오른쪽 정렬한다(세트 표의 중량·횟수, 체성분 목록). 소수점 자리는 IA 5.1절 형식을 따르므로 자리 맞춤은 오른쪽 정렬로 충분하다.
- 타이머(`mm:ss`)의 `:`가 흔들리지 않도록 타이머는 `tabular-nums` + 고정 `min-w`(문자 수 × `1ch`)를 쓴다.

### 5.4 입력칸 글자 크기

- 모든 입력칸(`Input`, `NumberStepper`, `DurationInput`, `Textarea`, `Select` 트리거)의 글자는 **16px 이상**(IA 5.6절)이다. iOS Safari는 16px 미만 입력칸에 포커스하면 화면을 자동 확대한다. **(기준 시점 2026-10, 확인 필요)**
- shadcn/ui `Input` 기본 클래스는 `text-base md:text-sm`(모바일 16px, `md` 이상 14px)이다. **(기준 시점 2026-10, 확인 필요)** 이 프로젝트는 `md:text-sm`을 지우고 모든 폭에서 `text-base`로 둔다(태블릿 폭에서도 iOS 확대가 일어나므로).
- 세션 스테퍼 입력칸은 `text-num-lg`(22px)로 더 크게 쓴다(P-2).

---

## 6. 간격·라운드·그림자·아이콘·터치 대상

### 6.1 간격

Tailwind 기본 4px 단위(`--spacing: 0.25rem`)를 그대로 쓴다. 자주 쓰는 값만 의미를 정한다.

| 의미 | 값 | Tailwind | 비고 |
| --- | --- | --- | --- |
| 화면 좌우 여백 | 16px | `px-4` | IA 1.3절 |
| 카드 안쪽 여백 | 16px | `p-4` | |
| 섹션 사이 | 24px | `gap-6` / `space-y-6` | |
| 카드 안 요소 사이 | 12px | `gap-3` | |
| 라벨–입력 사이 | 8px | `gap-2` | |
| 인접 터치 대상 사이 최소 | 8px | `gap-2` | IA 5.6절 |
| 목록 행 높이 최소 | 56px | `min-h-14` | 2줄 행 기준. 1줄 행도 44px 이상 |
| 하단 고정 영역(탭 바·저장 버튼) 아래 | 안전 영역 | `pb-[env(safe-area-inset-bottom)]` | IA 1.3절 |

### 6.2 라운드·그림자

| 토큰 | 값 | 용도 |
| --- | --- | --- |
| `--radius` | `0.625rem` (10px) | shadcn 기본값 유지 **(기준 시점 2026-10, 확인 필요)** |
| `rounded-sm` | `calc(var(--radius) - 4px)` = 6px | 체크박스, 작은 배지 |
| `rounded-md` | `calc(var(--radius) - 2px)` = 8px | 입력칸, 버튼, 스테퍼 |
| `rounded-lg` | `var(--radius)` = 10px | 카드, 다이얼로그 |
| `rounded-xl` | `calc(var(--radius) + 4px)` = 14px | 바텀시트 위 모서리 |
| `rounded-full` | 9999px | 필터 칩, 주간 계획 요일 원, 점 배지 |

| 그림자 | 용도 | 다크 모드 |
| --- | --- | --- |
| 없음 | 카드(테두리 `border`로 구분, P-3) | 면 밝기로 구분(3.2절) |
| `shadow-sm` | 하단 고정 액션 영역 위 경계, `ActiveSessionBar` | 위쪽 1px `border` 추가 |
| `shadow-lg` | 드롭다운 메뉴, 바텀시트, 다이얼로그, 토스트 | 그대로 두되 `border` 1px 추가 |

### 6.3 아이콘 (lucide-react)

lucide 기본값은 24px, `strokeWidth` 2다. **(기준 시점 2026-10, 확인 필요)**

| 위치 | 아이콘 크기 | stroke | 히트 영역 |
| --- | --- | --- | --- |
| 하단 탭 바(IA 1.1절 `House`·`ListChecks`·`CalendarDays`·`Scale`·`Settings`) | 24px | 2 (활성 탭 2.25) | 탭 칸 전체(폭 1/5 × 높이 56px), 아이콘 아래 `text-xs` 라벨 |
| `lg` 사이드 내비 | 20px | 2 | 행 높이 44px |
| 헤더 아이콘 버튼(뒤로, 더보기) | 24px | 2 | 44 × 44px |
| 버튼 안 아이콘(라벨 앞) | 20px (`size-5`), `text-sm` 버튼은 16px | 2 | 버튼 크기 |
| 세션 스테퍼 `-`/`+` (`Minus`/`Plus`) | 24px | 2.5 | 48 × 48px |
| 목록 행 끝 `ChevronRight`, 인라인 상태 아이콘 | 16px (`size-4`) | 2 | 행 전체 |
| 빈 상태(`EmptyState`) 아이콘 | 40px | 1.5 | — |
| 주간 계획 상태 아이콘(3.4절) | 20px | 2 | 요일 칸 44 × 56px |

- 활성 탭은 아이콘·라벨을 `primary`로, 비활성 탭은 `muted-foreground`로 쓰고, 활성 탭 라벨은 굵기 600으로 바꿔 색 외에도 구분한다(IA 5.6절). `aria-current="page"`.
- 진행 중 세션 점 배지(IA 1.1절)는 홈 아이콘 오른쪽 위 8px 원, `primary`. 접근성 이름에 "진행 중인 운동 있음"을 더한다.

### 6.4 터치 대상

| 대상 | 크기 | 근거 |
| --- | --- | --- |
| 모든 터치 대상 최소 | 44 × 44px (보이는 크기가 작으면 히트 영역을 넓힌다) | IA 5.6절 |
| Primary 버튼 | 높이 48px (`h-12`), 하단 고정 영역은 전체 폭 | IA 1.4절·5.6절 |
| 일반 버튼 | 높이 44px (`h-11`) | shadcn 기본 `h-9`(36px)을 바꾼다 **(기준 시점 2026-10, 확인 필요)** |
| 작은 버튼(`size="sm"`) | 보이는 높이 36px 허용, 히트 영역은 44px(`after:` 가상 요소 확장) | 카드 안 보조 동작 |
| 세션 화면(S-08) 스테퍼 버튼·세트 완료 체크 | 48 × 48px (체크박스 보이는 크기 28px) | P-1 운동 중 한 손 |
| 필터 칩 | 높이 36px 보이게, 히트 영역 44px, 칩 사이 8px | IA 3.6절 |
| 인접 대상 간격 | 8px 이상 | IA 5.6절 |

---

## 7. 모션

| 토큰 | 값 | 용도 |
| --- | --- | --- |
| `--duration-fast` | 120ms | 버튼 누름, 칩 선택, 체크 표시 |
| `--duration-base` | 200ms | 페이드, 토스트 등장, 다이얼로그 등장 |
| `--duration-exit` | 150ms | 토스트·다이얼로그 퇴장 |
| `--duration-sheet` | 300ms | 바텀시트 올라옴 (내려감 200ms) |
| `--ease-out` | `cubic-bezier(0.2, 0, 0, 1)` | 등장(빠르게 시작해 부드럽게 멈춤) |
| `--ease-in` | `cubic-bezier(0.4, 0, 1, 1)` | 퇴장 |
| `--ease-sheet` | `cubic-bezier(0.32, 0.72, 0, 1)` | 바텀시트(vaul 기본 곡선과 같게 둠) |

| 대상 | 등장 | 퇴장 | 비고 |
| --- | --- | --- | --- |
| 바텀시트(`Drawer`, vaul) | 아래에서 위로 300ms `ease-sheet` | 200ms `ease-in` | vaul 기본은 약 500ms **(기준 시점 2026-10, 확인 필요)**. 운동 중 대기 시간을 줄이려 300ms로 줄인다. 드래그로 닫을 때는 손가락을 따른다 |
| 다이얼로그(`Dialog`, `AlertDialog`) | 페이드 + 96%→100% 확대 200ms `ease-out` | 150ms | |
| 토스트(`Sonner`) | 아래에서 8px 올라오며 페이드 200ms `ease-out` | 150ms | 표시 시간은 IA 3.5절(3~6초) |
| 세트 완료 체크 | 체크 아이콘 그리기 + 행 배경 전환 120ms | — | 진동(Capacitor Haptics, 짧게)은 모션 설정과 무관하게 설정에 따른다 |
| 차트 | Recharts 기본 애니메이션 | — | T7 7.2절 |
| 스켈레톤 | `animate-pulse` | — | IA 5.8절 |

**`prefers-reduced-motion: reduce` 대응** (IA 5.6절)

- 이동·확대 애니메이션(시트 슬라이드, 다이얼로그 확대, 토스트 슬라이드)을 **페이드 100ms**로 바꾼다. 시트는 위치 이동 없이 제자리에 나타난다.
- 차트 애니메이션 끔(`isAnimationActive={!prefersReducedMotion}`, T7 7.2절), 스켈레톤 `animate-pulse` 끔(정지된 `muted` 면).
- 휴식 타이머 진행 표시(원형 막대)는 매초 끊어서 갱신하고 부드러운 보간을 하지 않는다.
- 스크롤 맨 위로 이동(IA 1.1절 탭 다시 누르기)은 `behavior: 'auto'`(즉시).
- 구현: CSS는 8.5절 코드 블록의 미디어 쿼리, JS는 `matchMedia('(prefers-reduced-motion: reduce)')`를 읽는 훅 `usePrefersReducedMotion()` 하나로 통일한다.

---

## 8. 차트 팔레트

### 8.1 공통 규칙

- 차트는 Recharts + shadcn/ui `Chart` 래퍼(T7 7장). 색은 `ChartConfig`에 `color: 'var(--chart-weight)'`처럼 CSS 변수로 넘겨 다크 모드에서 자동으로 바뀌게 한다.
- 선 굵기 2px 이상, 점 반지름 3px(선택된 점 5px + `card` 색 2px 외곽선).
- **색 외 구분 수단**: 계열이 2개 이상인 차트는 ① 선 모양(실선·굵은 선·점선)이나 점 모양, ② 범례 라벨, ③ 툴팁·`표로 보기`(IA 5.6절)의 텍스트 라벨을 함께 쓴다. 계열이 1개인 차트는 카드 제목이 범례를 대신한다(T7 7.2절).
- 격자는 `border`, 축 글자는 `muted-foreground` `text-xs` `tabular-nums`.

### 8.2 체성분 3계열 (S-14, 체성분 명세 변형 A)

| 계열 | 변수 | 라이트 | 다크 | 선 모양 | 점 모양 | 범례·툴팁 라벨 |
| --- | --- | --- | --- | --- | --- | --- |
| 체중 | `--chart-weight` | `#3F3F46` `oklch(0.37 0.012 285.8)` | `#D4D4D8` `oklch(0.871 0.005 286.3)` | 실선 2px | 원 | 체중 |
| 골격근량 | `--chart-muscle` | `#1D4ED8` `oklch(0.488 0.217 264.4)` | `#60A5FA` `oklch(0.714 0.143 254.6)` | **굵은 실선 3px** | 사각형 | 골격근량 |
| 체지방량 | `--chart-fat` | `#C2410C` `oklch(0.553 0.174 38.4)` | `#FB923C` `oklch(0.758 0.159 55.9)` | **점선 2px** (`strokeDasharray="6 4"`) | 삼각형 | 체지방량 |

- 체중을 중립(회색 계열)으로 둔 것은 체중이 기준선이고 골격근·지방이 그 구성이라는 인바디 결과지 읽기 순서를 따른 것이다(P-5). 파랑–주황은 모든 색각 이상 유형에서 가장 잘 구분되는 축이다(8.4절 최소 ΔE 0.146).
- 선 모양(실선 / 굵은 실선 / 점선)은 체성분 명세 와이어프레임 범례 `-- 체중  == 골격근량  .. 체지방량`과 같다. 선 끝(마지막 점) 오른쪽에 계열 이름을 직접 적는 직접 라벨을 `md` 이상에서 추가한다(모바일은 폭이 좁아 범례만).
- 체중만 보기(`metric=weight`), 체지방률 보기(`metric=fatPercent`)는 단일 계열이며 각각 `--chart-weight`, `--chart-fat`을 쓴다(같은 지표는 어느 보기에서든 같은 색).

### 8.3 볼륨·1RM과 다계열 (S-03, S-13)

| 지표 | 변수 | 모양 | 비고 |
| --- | --- | --- | --- |
| 볼륨(기간·운동별, C-1·C-4) | `--chart-1` | 막대 | T7 7.2절 단일 계열 |
| 추정 1RM·최고 횟수·최장 시간(C-3) | `--chart-1` | 실선 + 원 점 | 단일 계열 |
| 1RM을 볼륨과 겹쳐 그릴 때(후속) | `--chart-2` | 점선 + 다이아몬드 점 | MVP 화면에는 없음. 겹치면 볼륨 막대 `chart-1`, 1RM 선 `chart-2` |
| 부위별 세트 수(C-2) | 부위 색 `--muscle-*`(3.5절) | 가로 막대, Y축에 부위 이름 | FP-86에서 단일 색 대신 막대마다 그 부위 색을 쓰기로 바꿨다. 부위 이름은 축 라벨로 늘 함께 붙으므로 색은 보조다 |
| 다계열 일반(3개 이상, 후속) | `--chart-1` ~ `--chart-5` 순서 | 계열마다 선 모양·점 모양을 다르게 | 5개를 넘는 계열은 그리지 않고 "기타"로 묶는다 |

- 부위 13색(3.5절)은 부위 이름 앞 점, 부위 배지, 향후 부위별 **누적** 막대(주간 부위 구성)처럼 같은 막대 안에서 부위를 나눠야 할 때만 쓴다. 이때 각 조각 안이나 옆에 부위 이름을 직접 적고, 조각이 좁아 이름을 못 적으면 툴팁·표로 보기에 반드시 둔다. 조각 사이에 `card` 색 1px 간격을 두어 인접 색이 비슷해도 경계가 보이게 한다.

### 8.4 색각 이상 시뮬레이션 결과

Machado 외(2009) 모델(심도 1.0, 완전 색맹)로 제1색맹(protan)·제2색맹(deutan)·제3색맹(tritan)을 시뮬레이션하고, 결과 색 사이의 OKLab 거리(ΔE)를 계산했다(검증 스크립트 `색각 이상 시뮬레이션` 테스트). 기준은 ΔE ≥ 0.08이면 "충분히 구분", 0.05~0.08 "인접 배치 시 구분 가능", 0.05 미만 "색만으로 구분 불가"로 둔다(이 프로젝트의 작업 기준이며 표준 수치는 아니다).

| 묶음 | 테마 | 정상 | 제1색맹 | 제2색맹 | 제3색맹 | 판정과 색 외 수단 |
| --- | --- | --- | --- | --- | --- | --- |
| 체성분 3계열 | 라이트 | 0.237 | 0.146 | 0.234 | 0.169 | 모든 유형에서 충분히 구분. 그래도 선 모양·점 모양·라벨을 함께 쓴다(8.2절) |
| 체성분 3계열 | 다크 | 0.198 | 0.178 | 0.175 | 0.197 | 같음 |
| `chart-1~5` | 라이트 | 0.127 | 0.075 (3–4) | 0.107 | 0.068 (3–5) | 최소 0.068 — 인접 배치 시 구분 가능. 다계열에는 선·점 모양을 반드시 다르게(8.3절) |
| `chart-1~5` | 다크 | 0.155 | 0.086 | 0.070 (1–5) | 0.067 (2–4) | 같음 |
| 주간 계획 4종 | 라이트 | 0.086 | 0.065 | 0.031 (예정–오늘) | 0.016 (완료–오늘) | **색만으로 구분 불가.** 아이콘 모양 + 텍스트 라벨이 1차 수단(3.4절) |
| 주간 계획 4종 | 다크 | 0.096 | 0.073 | 0.070 | 0.013 (완료–오늘) | 같음 |
| 부위 13색 | 라이트 | 0.045 (대퇴사두–둔근) | 0.024 | 0.004 (등–이두) | 0.016 | **색만으로 구분 불가.** 부위 이름 텍스트 필수(3.5절, 8.3절) |
| 부위 13색 | 다크 | 0.069 | 0.004 (이두–삼두) | 0.003 (등–이두) | 0.013 | 같음 |

- 괄호는 가장 가까운 쌍이다. 전체 쌍 목록은 스크립트 출력에 있다.
- 처음 후보였던 `chart-1~5`(청록·주황·남색·황갈·분홍)는 제2색맹에서 주황–황갈이 ΔE 0.006으로 겹쳐 버렸다. 남색을 더 어둡게(`#1E3A8A`), 황갈을 자홍(`#A21CAF`)으로, 분홍을 중립 회색(`#3F3F46`)으로 바꿔 명도 차이로 구분되게 했다.
- 13개 범주를 색만으로 모든 색각 이상 유형에서 구분하는 팔레트는 현실적으로 만들 수 없다. 그래서 부위는 **라벨이 주, 색이 보조**라는 규칙을 정하고, MVP의 부위별 차트(C-2)는 막대마다 부위 색을 칠하되 축 라벨로 부위 이름을 함께 붙인다(FP-86).
- 시안 단계에서는 Figma/브라우저 개발자 도구의 색각 이상 에뮬레이션(Chrome DevTools Rendering 패널 "Emulate vision deficiencies")으로 실제 화면을 한 번 더 확인한다. **(기준 시점 2026-10, 확인 필요)**

### 8.5 Tailwind 설정·globals.css 초안

Tailwind CSS v4 + shadcn/ui 형식이다(`tailwind.config.*` 없이 CSS에서 설정). **(기준 시점 2026-10, 확인 필요)** 파일 위치는 `src/styles/globals.css`(구현 시 확정).

```css
/* src/styles/globals.css — FP-33 디자인 토큰 초안 */
@import "tailwindcss";
@import "tw-animate-css";

@custom-variant dark (&:is(.dark *));

/* ---------- 글꼴 (self-host, 5.1절) ---------- */
@import "../assets/fonts/pretendard/pretendardvariable-dynamic-subset.css";

/* ---------- 라이트 ---------- */
:root {
  color-scheme: light;
  --radius: 0.625rem;

  --background: oklch(1 0 0);
  --foreground: oklch(0.21 0.006 285.9);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.21 0.006 285.9);
  --popover: oklch(1 0 0);
  --popover-foreground: oklch(0.21 0.006 285.9);
  --primary: oklch(0.511 0.086 186.4);
  --primary-foreground: oklch(1 0 0);
  --secondary: oklch(0.967 0.001 0);
  --secondary-foreground: oklch(0.21 0.006 285.9);
  --muted: oklch(0.967 0.001 0);
  --muted-foreground: oklch(0.478 0.016 285.8);
  --accent: oklch(0.956 0.015 186.7);
  --accent-foreground: oklch(0.386 0.059 188.4);
  --destructive: oklch(0.577 0.215 27.3);
  --destructive-foreground: oklch(1 0 0);
  --border: oklch(0.92 0.004 286.3);
  --input: oklch(0.64 0.013 286);
  --ring: oklch(0.6 0.104 184.7);
  --chart-1: oklch(0.511 0.086 186.4);
  --chart-2: oklch(0.553 0.174 38.4);
  --chart-3: oklch(0.379 0.138 265.5);
  --chart-4: oklch(0.518 0.226 323.9);
  --chart-5: oklch(0.37 0.012 285.8);
  --sidebar: oklch(0.985 0 0);
  --sidebar-foreground: oklch(0.21 0.006 285.9);
  --sidebar-primary: oklch(0.511 0.086 186.4);
  --sidebar-primary-foreground: oklch(1 0 0);
  --sidebar-accent: oklch(0.956 0.015 186.7);
  --sidebar-accent-foreground: oklch(0.386 0.059 188.4);
  --sidebar-border: oklch(0.92 0.004 286.3);
  --sidebar-ring: oklch(0.6 0.104 184.7);

  /* 의미 색 (3.3절) */
  --success: oklch(0.527 0.137 150.1);
  --success-foreground: oklch(1 0 0);
  --success-soft: oklch(0.962 0.043 156.7);
  --success-soft-foreground: oklch(0.393 0.09 152.5);
  --warning: oklch(0.555 0.146 49);
  --warning-foreground: oklch(1 0 0);
  --warning-soft: oklch(0.962 0.058 95.6);
  --warning-soft-foreground: oklch(0.414 0.105 45.9);
  --info: oklch(0.488 0.217 264.4);
  --info-foreground: oklch(1 0 0);
  --info-soft: oklch(0.932 0.032 255.6);
  --info-soft-foreground: oklch(0.379 0.138 265.5);
  --destructive-soft: oklch(0.936 0.031 17.7);
  --destructive-soft-foreground: oklch(0.444 0.161 26.9);

  /* 체성분 차트 (8.2절) */
  --chart-weight: oklch(0.37 0.012 285.8);
  --chart-muscle: oklch(0.488 0.217 264.4);
  --chart-fat: oklch(0.553 0.174 38.4);

  /* 부위 (3.5절) */
  --muscle-chest: oklch(0.505 0.19 27.5);
  --muscle-back: oklch(0.488 0.217 264.4);
  --muscle-shoulders: oklch(0.553 0.174 38.4);
  --muscle-biceps: oklch(0.491 0.241 292.6);
  --muscle-triceps: oklch(0.518 0.226 323.9);
  --muscle-forearms: oklch(0.525 0.199 4);
  --muscle-abs: oklch(0.554 0.121 66.4);
  --muscle-quadriceps: oklch(0.527 0.137 150.1);
  --muscle-hamstrings: oklch(0.511 0.086 186.4);
  --muscle-glutes: oklch(0.532 0.141 131.6);
  --muscle-calves: oklch(0.52 0.094 223.1);
  --muscle-full-body: oklch(0.446 0.037 257.3);
  --muscle-cardio: oklch(0.473 0.125 46.2);
}

/* ---------- 다크 ---------- */
.dark {
  color-scheme: dark;

  --background: oklch(0.141 0.004 285.8);
  --foreground: oklch(0.985 0 0);
  --card: oklch(0.21 0.006 285.9);
  --card-foreground: oklch(0.985 0 0);
  --popover: oklch(0.21 0.006 285.9);
  --popover-foreground: oklch(0.985 0 0);
  --primary: oklch(0.785 0.133 181.9);
  --primary-foreground: oklch(0.277 0.045 192.5);
  --secondary: oklch(0.274 0.005 286);
  --secondary-foreground: oklch(0.985 0 0);
  --muted: oklch(0.274 0.005 286);
  --muted-foreground: oklch(0.712 0.013 286.1);
  --accent: oklch(0.322 0.046 186.3);
  --accent-foreground: oklch(0.953 0.05 180.8);
  --destructive: oklch(0.711 0.166 22.2);
  --destructive-foreground: oklch(0.258 0.089 26);
  --border: oklch(0.303 0.009 285.9);
  --input: oklch(0.569 0.014 286);
  --ring: oklch(0.785 0.133 181.9);
  --chart-1: oklch(0.785 0.133 181.9);
  --chart-2: oklch(0.758 0.159 55.9);
  --chart-3: oklch(0.87 0.062 274);
  --chart-4: oklch(0.748 0.207 322.2);
  --chart-5: oklch(0.712 0.013 286.1);
  --sidebar: oklch(0.179 0.004 286);
  --sidebar-foreground: oklch(0.985 0 0);
  --sidebar-primary: oklch(0.785 0.133 181.9);
  --sidebar-primary-foreground: oklch(0.277 0.045 192.5);
  --sidebar-accent: oklch(0.322 0.046 186.3);
  --sidebar-accent-foreground: oklch(0.953 0.05 180.8);
  --sidebar-border: oklch(0.303 0.009 285.9);
  --sidebar-ring: oklch(0.785 0.133 181.9);

  --success: oklch(0.8 0.182 151.7);
  --success-foreground: oklch(0.266 0.063 152.9);
  --success-soft: oklch(0.272 0.05 155.4);
  --success-soft-foreground: oklch(0.925 0.081 156);
  --warning: oklch(0.837 0.164 84.4);
  --warning-foreground: oklch(0.279 0.074 45.6);
  --warning-soft: oklch(0.272 0.045 78.4);
  --warning-soft-foreground: oklch(0.924 0.115 95.7);
  --info: oklch(0.714 0.143 254.6);
  --info-foreground: oklch(0.282 0.087 267.9);
  --info-soft: oklch(0.256 0.058 263.4);
  --info-soft-foreground: oklch(0.882 0.057 254.1);
  --destructive-soft: oklch(0.251 0.061 22.4);
  --destructive-soft-foreground: oklch(0.885 0.059 18.3);

  --chart-weight: oklch(0.871 0.005 286.3);
  --chart-muscle: oklch(0.714 0.143 254.6);
  --chart-fat: oklch(0.758 0.159 55.9);

  --muscle-chest: oklch(0.711 0.166 22.2);
  --muscle-back: oklch(0.714 0.143 254.6);
  --muscle-shoulders: oklch(0.758 0.159 55.9);
  --muscle-biceps: oklch(0.709 0.159 293.5);
  --muscle-triceps: oklch(0.748 0.207 322.2);
  --muscle-forearms: oklch(0.725 0.175 349.8);
  --muscle-abs: oklch(0.861 0.173 91.9);
  --muscle-quadriceps: oklch(0.8 0.182 151.7);
  --muscle-hamstrings: oklch(0.785 0.133 181.9);
  --muscle-glutes: oklch(0.849 0.207 128.8);
  --muscle-calves: oklch(0.797 0.134 211.5);
  --muscle-full-body: oklch(0.711 0.035 256.8);
  --muscle-cardio: oklch(0.666 0.157 58.3);
}

/* ---------- 도메인 상태 별칭 (3.4절) — 테마와 무관하게 의미 색을 가리킨다 ---------- */
:root {
  --plan-done: var(--success);
  --plan-missed: var(--warning);
  --plan-scheduled: var(--muted-foreground);
  --plan-today: var(--primary);
  --set-done: var(--success);
  --set-done-soft: var(--success-soft);
  --unsaved: var(--destructive);
  --unsaved-soft: var(--destructive-soft);
  --unsaved-soft-foreground: var(--destructive-soft-foreground);
}

/* ---------- Tailwind 테마 연결 ---------- */
@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);
  --color-chart-1: var(--chart-1);
  --color-chart-2: var(--chart-2);
  --color-chart-3: var(--chart-3);
  --color-chart-4: var(--chart-4);
  --color-chart-5: var(--chart-5);
  --color-sidebar: var(--sidebar);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-sidebar-primary: var(--sidebar-primary);
  --color-sidebar-primary-foreground: var(--sidebar-primary-foreground);
  --color-sidebar-accent: var(--sidebar-accent);
  --color-sidebar-accent-foreground: var(--sidebar-accent-foreground);
  --color-sidebar-border: var(--sidebar-border);
  --color-sidebar-ring: var(--sidebar-ring);

  --color-success: var(--success);
  --color-success-foreground: var(--success-foreground);
  --color-success-soft: var(--success-soft);
  --color-success-soft-foreground: var(--success-soft-foreground);
  --color-warning: var(--warning);
  --color-warning-foreground: var(--warning-foreground);
  --color-warning-soft: var(--warning-soft);
  --color-warning-soft-foreground: var(--warning-soft-foreground);
  --color-info: var(--info);
  --color-info-foreground: var(--info-foreground);
  --color-info-soft: var(--info-soft);
  --color-info-soft-foreground: var(--info-soft-foreground);
  --color-destructive-soft: var(--destructive-soft);
  --color-destructive-soft-foreground: var(--destructive-soft-foreground);

  --color-plan-done: var(--plan-done);
  --color-plan-missed: var(--plan-missed);
  --color-plan-scheduled: var(--plan-scheduled);
  --color-plan-today: var(--plan-today);
  --color-set-done: var(--set-done);
  --color-set-done-soft: var(--set-done-soft);
  --color-unsaved: var(--unsaved);
  --color-unsaved-soft: var(--unsaved-soft);
  --color-unsaved-soft-foreground: var(--unsaved-soft-foreground);

  --color-chart-weight: var(--chart-weight);
  --color-chart-muscle: var(--chart-muscle);
  --color-chart-fat: var(--chart-fat);

  --color-muscle-chest: var(--muscle-chest);
  --color-muscle-back: var(--muscle-back);
  --color-muscle-shoulders: var(--muscle-shoulders);
  --color-muscle-biceps: var(--muscle-biceps);
  --color-muscle-triceps: var(--muscle-triceps);
  --color-muscle-forearms: var(--muscle-forearms);
  --color-muscle-abs: var(--muscle-abs);
  --color-muscle-quadriceps: var(--muscle-quadriceps);
  --color-muscle-hamstrings: var(--muscle-hamstrings);
  --color-muscle-glutes: var(--muscle-glutes);
  --color-muscle-calves: var(--muscle-calves);
  --color-muscle-full-body: var(--muscle-full-body);
  --color-muscle-cardio: var(--muscle-cardio);

  /* 라운드 (6.2절) */
  --radius-sm: calc(var(--radius) - 4px);
  --radius-md: calc(var(--radius) - 2px);
  --radius-lg: var(--radius);
  --radius-xl: calc(var(--radius) + 4px);

  /* 글꼴 (5.1절) */
  --font-sans: "Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, system-ui,
    "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", "Segoe UI", Roboto, sans-serif;

  /* 글자 크기 (5.2절) — 기본 text-xs~text-xl은 Tailwind 값을 덮어 줄간격을 맞춘다 */
  --text-xs: 0.75rem;
  --text-xs--line-height: 1rem;
  --text-sm: 0.875rem;
  --text-sm--line-height: 1.25rem;
  --text-base: 1rem;
  --text-base--line-height: 1.5rem;
  --text-lg: 1.125rem;
  --text-lg--line-height: 1.625rem;
  --text-xl: 1.25rem;
  --text-xl--line-height: 1.75rem;
  --text-num-lg: 1.375rem;
  --text-num-lg--line-height: 1.75rem;
  --text-num-lg--font-weight: 600;
  --text-num-lg--letter-spacing: -0.01em;
  --text-num-xl: 2rem;
  --text-num-xl--line-height: 2.5rem;
  --text-num-xl--font-weight: 600;
  --text-num-xl--letter-spacing: -0.01em;
  --text-num-display: 3rem;
  --text-num-display--line-height: 3.5rem;
  --text-num-display--font-weight: 600;
  --text-num-display--letter-spacing: -0.01em;

  /* 모션 (7장) */
  --ease-out: cubic-bezier(0.2, 0, 0, 1);
  --ease-in: cubic-bezier(0.4, 0, 1, 1);
  --ease-sheet: cubic-bezier(0.32, 0.72, 0, 1);
}

:root {
  --duration-fast: 120ms;
  --duration-base: 200ms;
  --duration-exit: 150ms;
  --duration-sheet: 300ms;
}

/* ---------- 기본 스타일 ---------- */
@layer base {
  * {
    @apply border-border outline-ring/50;
  }
  body {
    @apply bg-background text-foreground font-sans text-base;
    font-variant-numeric: tabular-nums; /* 5.3절 */
    -webkit-tap-highlight-color: transparent;
  }
  /* 입력칸 16px 이상 (5.4절, IA 5.6절) */
  input,
  select,
  textarea {
    font-size: max(1rem, 1em);
  }
  :focus-visible {
    @apply outline-2 outline-offset-2 outline-ring;
  }
}

/* ---------- 움직임 줄이기 (7장, IA 5.6절) ---------- */
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 100ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 100ms !important;
    scroll-behavior: auto !important;
  }
  .animate-pulse {
    animation: none !important;
  }
  /* vaul 시트: 이동 대신 페이드 */
  [data-vaul-drawer] {
    transform: none !important;
  }
}
```

- 클래스 사용 예: `bg-set-done-soft`, `text-plan-missed`, `border-l-3 border-unsaved`, `text-num-lg tabular-nums`, `fill-chart-weight`, `bg-muscle-chest`.
- vaul 선택자(`[data-vaul-drawer]`), `tw-animate-css` 이름은 라이브러리 버전에 따라 다를 수 있다. **(기준 시점 2026-10, 확인 필요)**

Tailwind v3를 써야 하는 경우(v4 도입이 막힐 때)의 대응 초안이다. 색 변수 값은 위와 같은 OKLCH 전체 값을 그대로 두고 `var()`로만 참조한다(v3도 임의 CSS 색 문자열을 받는다). **(기준 시점 2026-10, 확인 필요)**

```ts
// tailwind.config.ts — Tailwind v3 대응 초안 (v4에서는 쓰지 않는다)
import type { Config } from 'tailwindcss';
import animate from 'tailwindcss-animate';

const v = (name: string) => `var(--${name})`;
const muscles = ['chest', 'back', 'shoulders', 'biceps', 'triceps', 'forearms', 'abs',
  'quadriceps', 'hamstrings', 'glutes', 'calves', 'full-body', 'cardio'] as const;

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        background: v('background'),
        foreground: v('foreground'),
        card: { DEFAULT: v('card'), foreground: v('card-foreground') },
        popover: { DEFAULT: v('popover'), foreground: v('popover-foreground') },
        primary: { DEFAULT: v('primary'), foreground: v('primary-foreground') },
        secondary: { DEFAULT: v('secondary'), foreground: v('secondary-foreground') },
        muted: { DEFAULT: v('muted'), foreground: v('muted-foreground') },
        accent: { DEFAULT: v('accent'), foreground: v('accent-foreground') },
        destructive: {
          DEFAULT: v('destructive'), foreground: v('destructive-foreground'),
          soft: v('destructive-soft'), 'soft-foreground': v('destructive-soft-foreground'),
        },
        border: v('border'),
        input: v('input'),
        ring: v('ring'),
        chart: {
          1: v('chart-1'), 2: v('chart-2'), 3: v('chart-3'), 4: v('chart-4'), 5: v('chart-5'),
          weight: v('chart-weight'), muscle: v('chart-muscle'), fat: v('chart-fat'),
        },
        sidebar: {
          DEFAULT: v('sidebar'), foreground: v('sidebar-foreground'),
          primary: v('sidebar-primary'), 'primary-foreground': v('sidebar-primary-foreground'),
          accent: v('sidebar-accent'), 'accent-foreground': v('sidebar-accent-foreground'),
          border: v('sidebar-border'), ring: v('sidebar-ring'),
        },
        success: { DEFAULT: v('success'), foreground: v('success-foreground'), soft: v('success-soft'), 'soft-foreground': v('success-soft-foreground') },
        warning: { DEFAULT: v('warning'), foreground: v('warning-foreground'), soft: v('warning-soft'), 'soft-foreground': v('warning-soft-foreground') },
        info: { DEFAULT: v('info'), foreground: v('info-foreground'), soft: v('info-soft'), 'soft-foreground': v('info-soft-foreground') },
        plan: { done: v('plan-done'), missed: v('plan-missed'), scheduled: v('plan-scheduled'), today: v('plan-today') },
        'set-done': { DEFAULT: v('set-done'), soft: v('set-done-soft') },
        unsaved: { DEFAULT: v('unsaved'), soft: v('unsaved-soft'), 'soft-foreground': v('unsaved-soft-foreground') },
        muscle: Object.fromEntries(muscles.map((m) => [m, v(`muscle-${m}`)])),
      },
      borderRadius: {
        sm: 'calc(var(--radius) - 4px)',
        md: 'calc(var(--radius) - 2px)',
        lg: 'var(--radius)',
        xl: 'calc(var(--radius) + 4px)',
      },
      fontFamily: {
        sans: ['"Pretendard Variable"', 'Pretendard', '-apple-system', 'BlinkMacSystemFont', 'system-ui',
          '"Apple SD Gothic Neo"', '"Noto Sans KR"', '"Malgun Gothic"', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
      fontSize: {
        xs: ['0.75rem', { lineHeight: '1rem' }],
        sm: ['0.875rem', { lineHeight: '1.25rem' }],
        base: ['1rem', { lineHeight: '1.5rem' }],
        lg: ['1.125rem', { lineHeight: '1.625rem' }],
        xl: ['1.25rem', { lineHeight: '1.75rem' }],
        'num-lg': ['1.375rem', { lineHeight: '1.75rem', fontWeight: '600', letterSpacing: '-0.01em' }],
        'num-xl': ['2rem', { lineHeight: '2.5rem', fontWeight: '600', letterSpacing: '-0.01em' }],
        'num-display': ['3rem', { lineHeight: '3.5rem', fontWeight: '600', letterSpacing: '-0.01em' }],
      },
      transitionTimingFunction: {
        out: 'cubic-bezier(0.2, 0, 0, 1)',
        in: 'cubic-bezier(0.4, 0, 1, 1)',
        sheet: 'cubic-bezier(0.32, 0.72, 0, 1)',
      },
      transitionDuration: { fast: '120ms', base: '200ms', exit: '150ms', sheet: '300ms' },
    },
  },
  plugins: [animate],
} satisfies Config;
```

Recharts에서 체성분 3계열을 그리는 설정 예(8.2절):

```tsx
// src/ui/charts/bodyChartConfig.ts (초안)
export const bodyChartConfig = {
  weight: { label: '체중', color: 'var(--chart-weight)' },
  muscle: { label: '골격근량', color: 'var(--chart-muscle)' },
  fatMass: { label: '체지방량', color: 'var(--chart-fat)' },
} satisfies ChartConfig;

// <Line dataKey="weight"  stroke="var(--color-weight)"  strokeWidth={2} dot={{ r: 3 }} />
// <Line dataKey="muscle"  stroke="var(--color-muscle)"  strokeWidth={3} dot={<SquareDot />} connectNulls />
// <Line dataKey="fatMass" stroke="var(--color-fatMass)" strokeWidth={2} strokeDasharray="6 4" dot={<TriangleDot />} connectNulls />
```

---

## 9. 다크 모드·플랫폼 부가 규칙

- 상태 표시줄·브라우저 UI 색: `<meta name="theme-color" content="#FFFFFF" media="(prefers-color-scheme: light)">`, 다크는 `#09090B`. 이 두 `<meta>`는 JS가 꺼진 환경의 기본값이고, 테마 선택값이 있으면 인라인 스크립트가 덮어쓴다. Capacitor `StatusBar` 스타일·내비게이션 바·스플래시 규칙은 T9 5.5.5절. **(기준 시점 2026-10, 확인 필요)**
- 첫 화면 깜빡임(FOUC) 방지: `index.html` `<head>`의 인라인 스크립트에서 `localStorage['fp.theme']`과 `matchMedia('(prefers-color-scheme: dark)')`를 읽어 `.dark`를 먼저 붙인다(스크립트 전문은 T9 5.5.3절).
- 이미지·일러스트를 쓰지 않으므로(P-3) 다크 모드 전용 자산은 없다. 빈 상태 아이콘은 `muted-foreground`.

---

## 10. 후속 작업

- T7 7.2절의 `hsl(var(--chart-1))`, `hsl(var(--muted-foreground))`, `hsl(var(--muted))` 표기를 이 문서 3.1절 형식(`var(--chart-1)`)으로 고친다.
- IA 3장 공통 컴포넌트 크기(일반 버튼 44px, 세션 스테퍼 48px, 칩 히트 영역)를 6.4절과 맞춰 IA에 참조를 추가한다.
- Claude Design 시안(FP-23 하위)에서 이 토큰으로 S-01·S-08·S-14 시안을 만들고, 실제 화면에서 색각 이상 에뮬레이션으로 8.4절 결과를 다시 확인한다.
- 구현 착수 시 "기준 시점 2026-10, 확인 필요" 항목(shadcn 변수 형식, Tailwind v4 설정, Pretendard 라이선스·크기, lucide·vaul 기본값)을 공식 문서로 확인하고 다른 점을 이 문서에 반영한다.
- ~~앱 안 테마 선택(라이트/다크/시스템)을 S-16 설정에 넣을지 결정한다(2장).~~ → FP-34에서 넣기로 결정(F-SE-01, T9 5.5절).
