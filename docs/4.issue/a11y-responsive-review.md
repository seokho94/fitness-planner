# 반응형·접근성 점검 결과 (FP-90)

- 상태: 일부 열림 (발견한 문제 중 4.2절 3건은 보류)
- 관련 작업: FP-90 (부모 FP-45 MVP 통합 검증)
- 기준 문서: [시안 브리프](../1.architectur/design-system/screen-design-brief.md) 7장 검수 체크리스트 B·C·D·E, [IA](../1.architectur/mvp-design/ia-navigation.md) 1.3절(반응형)·5.1~5.3절(형식)·5.6절(접근성), [S2](../1.architectur/design-system/design-tokens.md) 3장(색)·4장(대비)
- 자동 점검: `e2e/a11y.spec.ts`

## 1. 점검 방법

시안 검수 체크리스트는 시안 이미지를 보고 판정하도록 만든 표다. 구현된 화면에는 아래처럼 적용했다.

| 항목 | 적용 방법 |
| --- | --- |
| 반응형 | Playwright `desktop-chrome`(1280px)과 `mobile-360`(360 × 780) 두 프로젝트에서 화면마다 `documentElement.scrollWidth - clientWidth`가 0 이하인지 본다 |
| B 숫자·날짜 형식 | 화면 코드가 `src/domain/format.ts`(IA 5.1~5.3절 구현, 단위 테스트 `format.test.ts`)를 거치는지 코드 검색으로 확인. 시나리오 E2E가 `60 kg × 10`, 볼륨 `1,100`, `오늘 1월 15일 (목)`, 휴식 `01:30` 같은 실제 표시를 확인한다 |
| C 접근성 | `@axe-core/playwright`로 WCAG 2.0·2.1·2.2 A/AA 규칙(`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`)을 돌려 serious·critical 위반이 0건인지 본다. 라이트·다크 두 테마(`colorScheme`) 모두 |
| D Primary 1개 | 화면(오버레이가 열려 있으면 그 오버레이) 안에서 보이는 활성 `[data-slot="button"].bg-primary`가 1개 이하인지 본다. 비활성 Primary는 세지 않는다(D-02) |
| E 토큰 밖 색 | `src`에서 HEX·`rgb()`, Tailwind 기본 팔레트 클래스(`bg-black` 등), 토큰 색의 투명도 수정자(`bg-muted/40` 등)를 검색해 하나씩 판정 |

점검한 화면: S-01(빈 상태, 오늘 루틴, 진행 중 배너), S-02, S-03, S-04(추가), S-05, S-06(추가), S-07, S-08, S-08 종료 확인 다이얼로그, S-09, S-10, S-11, S-12, S-13, S-14, S-15(추가), S-16. 탭 루트 5개는 빈 상태와 데이터가 있는 상태를 모두 본다. 편집 경로(S-04·S-06·S-15 편집)와 선택 모드 S-02는 추가 화면과 같은 컴포넌트라 따로 돌리지 않았다.

## 2. 고친 문제

### 2.1 보이는 글자가 접근성 이름에 없음 (C-05, WCAG 2.5.3, axe `label-content-name-mismatch`)

- 현상: 버튼에 `aria-label`을 붙여 보이는 글자와 다른 이름을 줬다. 음성 입력 사용자가 화면에 보이는 글자로 버튼을 부를 수 없다.

| 화면 | 버튼 | 보이는 글자 | 고치기 전 이름 | 고친 뒤 이름 |
| --- | --- | --- | --- | --- |
| S-01 | 오늘 루틴(누르면 S-06) | `상체 A (운동 1개, 2세트)` + 미리보기 | `상체 A 루틴 편집` | 보이는 글자 + `, 루틴 편집` |
| S-08 | 세트 번호 메뉴 | `1` | `바벨 벤치프레스 1세트 메뉴` | `바벨 벤치프레스 1 세트 메뉴` |
| S-12 | 운동 블록 헤더(누르면 S-03) | `1. 바벨 벤치프레스` | `바벨 벤치프레스 운동 상세` | 보이는 글자 + `, 운동 상세` |
| 탭 화면 | 진행 중 세션 바 | `상체 A 경과 12:34 휴식 01:10` | `진행 중인 운동 상체 A, 이어하기` | `진행 중인 운동 ` + 보이는 글자 + `, 이어하기` |

- 조치: `aria-label`을 지우고 보이는 글자에 화면 밖(`sr-only`) 안내만 앞뒤로 붙였다. S-08 세트 번호는 버튼 안 숫자가 이름에서 한 단어가 되도록 띄어 썼다(`ItemMenu`에 `triggerLabel` 추가).
- 반영: `HomePage.tsx`, `SetRow.tsx`, `ItemMenu.tsx`, `SessionDetailPage.tsx`, `ActiveSessionBar.tsx`, 각 `*Texts.ts`와 단위 테스트의 이름 조회.

### 2.2 채운 버튼 hover 대비 부족 (C-02, E-01)

- 현상: Button `default`·`destructive` variant가 hover 때 면을 `bg-primary/90`·`bg-destructive/90`으로 바꿨다. 라이트에서 흰 글자 대비가 `#27847D` 위 4.49:1, `#DC2626`의 90% 위 약 4.2:1로 4.5:1에 못 미친다. 반투명 면은 토큰에 없는 색이기도 하다.
- 발견: PC에서 `완료`를 누른 직후 마우스가 다음 화면의 Primary 위에 남아 axe가 hover 상태로 읽었다.
- 조치: 두 variant에서 hover 면 변경을 뺐다(`src/ui/components/ui/button.tsx`). 테두리·고스트 버튼의 `hover:bg-accent`는 토큰 색이라 그대로 둔다.

### 2.3 토큰 밖 색 (E-01)

| 위치 | 고치기 전 | 고친 뒤 | 근거 |
| --- | --- | --- | --- |
| S-08 `저장 안 됨` 줄 | `bg-destructive/10 text-destructive` | `bg-unsaved-soft text-unsaved-soft-foreground` | S2 3.4절 `--unsaved-soft` |
| S-08 세트 입력칸 placeholder | `text-muted-foreground/70` | `text-muted-foreground` | S2 3.2절 placeholder 색. 70% 투명도는 4.5:1(C-02)에 못 미친다 |
| S-11 주 머리글 | `bg-muted/40` | `bg-muted` | S2 3.2절 |
| S-11 세션 행, S-13 운동별 볼륨 행 hover | `hover:bg-muted/40` | `hover:bg-accent` | S2 3.2절 "hover 행"은 `accent` |

## 3. 문제 없음으로 판정한 항목

- **반응형**: 모든 점검 화면에서 360px·PC 모두 가로 넘침 0px.
- **B**: 화면의 숫자·날짜·시간은 `format.ts`를 거친다. 그 밖의 `toLocaleString`·`toFixed`는 백업 미리보기 개수(쉼표, B-09), 저장 공간 용량(MB·GB, IA에 형식 없음), 백업 파일 이름, 차트 축 눈금(`src/ui/charts/format.ts`)뿐이다.
- **D**: 점검 화면 모두 활성 Primary 1개 이하.
- **E 허용 예외**: 다이얼로그·시트 배경막 `bg-black/50`(E-02 shadcn 기본 배경막), 상태 표시줄 색 `src/platform/web/systemUi.ts`의 `#FFFFFF`·`#09090B`(`--background` 값과 같다), 비활성 `opacity-50`.

## 4. 남은 문제

### 4.1 점검하지 않은 항목

- 터치 대상 크기(C-01), 글자 크기 단계(F-02)처럼 측정이 필요한 항목은 이번 자동 점검에 넣지 않았다. 공통 컴포넌트 작업(`docs/3.specification/common-components.md`)의 기준을 따른다.
- 화면 읽기 프로그램(TalkBack, VoiceOver)으로 직접 들어 본 확인은 하지 않았다.

### 4.2 보류한 토큰 밖 색 (낮음)

정보를 전달하지 않는 hover·장식이라 대비 기준(4.5:1, 3:1) 대상이 아니다. 고칠 토큰을 정하려면 S2를 고쳐야 해서 이번에는 기록만 한다.

| 위치 | 클래스 | 용도 | 제안 |
| --- | --- | --- | --- |
| `src/app/layout/NavLinks.tsx` PC 사이드 내비 | `hover:bg-sidebar-accent/60` | 비활성 항목 hover | 활성 항목이 `bg-sidebar-accent`라 같은 색을 쓰면 hover와 활성이 같아 보인다. S2에 사이드 내비 hover 토큰을 정하거나 hover 표시를 없앤다 |
| `src/ui/components/ui/drawer.tsx` 시트 손잡이 | `bg-muted-foreground/40` | 장식(aria-hidden) | S2 3.2절에 손잡이 색을 정한다(`border` 또는 `input` 후보) |
| `src/ui/components/ui/button.tsx` `secondary` variant | `hover:bg-secondary/80` | hover | 화면에서 1곳만 쓴다. `hover:bg-accent`로 맞추거나 variant를 없앤다 |

### 4.3 axe의 반투명 `oklab` 색 해석

다크 테마에서 hover된 Primary(`oklab(… / 0.9)`)를 axe가 라이트 값(흰 글자 / `#27847D`)으로 읽은 적이 있다. 실제 계산 스타일은 다크 값이었다. 2.2절 조치로 반투명 면이 없어져 지금은 재현되지 않는다. 같은 오탐이 다시 나오면 `getComputedStyle` 값을 먼저 확인한다.

## 5. 자동 점검 동작 메모

- 칩 색 전환, 토스트 페이드처럼 점검 도중에 시작한 전환은 움직임 줄이기에서도 100ms 돈다(`globals.css`). 그 사이에 읽으면 중간 색으로 대비를 계산해 한순간만 위반이 된다. `a11y.spec.ts`는 끝나는 애니메이션이 멈출 때까지 기다린 뒤 점검하고, 위반이 나오면 5초 동안 다시 점검해 계속 남는 위반만 실패로 본다.
- 실패 메시지에는 규칙 ID, 요소 선택자, 대비 위반이면 읽은 글자색·배경색·대비값을 남긴다.
