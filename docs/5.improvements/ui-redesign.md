# UI 개선 설계 (FP-96)

작성일: 2026-12-10 · 상위 작업: FP-92 UI/UX 재점검 및 시각 개선

근거 문서

- T1 조사: [workout-app-ui-research.md](../0.refference/workout-app-ui-research.md)(FP-94 브랜치 `8852d26`에 있고 이 브랜치에는 아직 없다). 아래 근거 칸의 `R-3.1`은 이 문서 3.1절, `R-4#3`은 4장 3번 요소를 뜻한다.
- T2 진단: [ui-audit.md](ui-audit.md). `H-1`~`L-8`은 5장 심각도 번호, `A-3.1`은 3.1절을 뜻한다.
- 기존 설계: [design-tokens.md](../1.architectur/design-system/design-tokens.md)(S2, `DT`로 줄임), [screen-design-brief.md](../1.architectur/design-system/screen-design-brief.md)(`SB`로 줄임).

이 문서는 설계만 다룬다. 코드는 바꾸지 않는다. 구현은 7장의 작업 순서를 따른다.

---

## 1. 목표와 범위

### 1.1 목표

"AI가 만든 느낌"의 원인으로 T2가 꼽은 것(shadcn 기본 중립색·라운드·그림자, Pretendard 미적용, 모든 묶음이 같은 테두리 카드, 단조로운 위계, 그림 없는 운동 목록)을 바꾼다. 운동 앱처럼 보이는 요소(숫자 중심 위계, 색의 역할 분리, 완료 순간의 반응, 운동 그림 자리)를 더한다.

### 1.2 불변 범위

- 기능, Dexie 스키마, 백업 포맷, 라우트(S-01~S-16, `ia-navigation.md` 2.1절)는 바꾸지 않는다.
- 화면 구성의 정보 항목은 그대로 두고 시각·배치·상호작용만 바꾼다. 탭 5개 구성도 유지한다. 라이브러리를 탭으로 올리는 안(T2 L-8)은 라우트와 IA를 건드리므로 이번 범위에서 뺀다(5.4절 후보로만 남긴다).
- 운동 그림·애니메이션 파일 수집과 변환은 별도 작업(E2)이다. 이 문서는 S-02·S-03에서 미디어가 놓일 자리와 대체 표시만 정한다.

### 1.3 유지하는 원칙

DT 1장의 원칙 P-1~P-5와 4장의 대비 기준(본문 4.5:1, 큰 글자·아이콘·입력 테두리·포커스 링 3:1)은 유지한다. 다음 두 곳만 해석을 바꾼다.

| 원칙 | 변경 | 이유 |
| --- | --- | --- |
| P-3 "차분한 기록 앱 톤 … 장식용 일러스트 하지 않음" | 운동 동작 그림은 장식이 아니라 정보이므로 허용한다. 장식 그라데이션·배지 남발 금지는 유지한다 | 7개 조사 앱이 모두 운동 그림을 쓴다(R-3.4). 요청 사항 2 |
| P-3 "강조색 1개" | 강조색은 그대로 1개(`primary`)로 유지하고, 운용 비율(2.2절)을 새로 정한다 | 문제는 색 수가 아니라 쓰는 방식이다(R-4#1, A-3.1) |

P-1 한 손 조작, P-2 숫자가 주인공, P-4 색만으로 말하지 않기, P-5 체성분 3계열 고정은 바꾸지 않는다. P-2는 2.4절에서 숫자 위계로 구체화한다.

---

## 2. 시각 방향 결정

모든 결정은 사용자 확인 없이 정했다. 확인이 필요한 항목에 **(확인 필요)** 를 붙였다.

### 2.1 브랜드 색: 청록 계열 유지, 색조와 채도를 바꾼다 (확인 필요)

| 항목 | 결정 | 근거 |
| --- | --- | --- |
| 색상 계열 | 청록 유지. 색상각을 186°에서 195°(청록에서 사이안 쪽)로 옮긴다 | 조사 앱 대부분이 한 가지 강조색을 쓰고 색 자체는 다양하다(R-2 요약, 파랑·민트·노랑). 색을 바꾸는 것보다 운용 방식이 영향이 크다(R-4#1). 색을 완전히 바꾸면 아이콘·차트·문서 전체를 다시 검증해야 한다 |
| success와 거리 | success 색상각을 150°에서 145°로, primary는 195°로 둬 거리를 36°에서 50°로 넓힌다. 세트 완료는 색에 더해 체크 아이콘과 왼쪽 막대로도 표시한다 | A-3.1, M-9 |
| 다크 primary | `oklch(0.785 0.133 181.9)`에서 `oklch(0.80 0.11 188)`로 채도를 낮춘다 | 다크에서 가장 강한 색면이 된다는 지적(A-S-01 관찰). 면 크기를 줄이는 것(2.2절)과 함께 쓴다 |

대안으로 검토한 파랑·주황 primary는 Hevy·Strong·JEFIT과 같은 파랑 계열이라 변별력이 없고, 주황은 warning 색과 겹쳐 채택하지 않았다.

### 2.2 강조색 운용 비율

화면 면적 기준으로 다음 비율을 목표로 한다.

| 용도 | 비율 | 규칙 |
| --- | --- | --- |
| 중립(배경·면·글자) | 90% 이상 | 3장 중립 체계 |
| primary | 화면당 5% 이내 | 화면의 주 행동 버튼 1개, 활성 탭, 포커스 링, 진행 링에만 쓴다. 선택된 칩은 primary 면 대신 accent 면 + primary 글자로 바꾼다 |
| 부위 색(`--muscle-*`) | 데이터·태그 | 운동 썸네일 대체 이미지, 히스토리 세션 부위 점, 부위 차트에만 쓴다 |
| 의미 색(success·warning·destructive·highlight) | 상태 | 상태 표시에만 쓴다(P-4) |

보조 버튼은 중립(`secondary` 또는 ghost)이고 primary 채운 버튼은 화면당 1개다(DT P-3, SB D항목 유지). 근거: R-4#1, R-4#2, 5장 H-3, M-3, L-6.

### 2.3 회색 체계: zinc에서 청록 기운이 도는 중립으로 (확인 필요)

shadcn zinc(색상각 286°)를 버리고 색상각 190~200°, 채도 0.004~0.015의 중립을 쓴다. 눈에 띄게 색이 도는 정도가 아니라 순수 회색보다 약간 차갑고 브랜드와 어울리는 정도다.

면 구분은 테두리가 아니라 명도 단계로 한다.

- 라이트: `background`(0.985) → `card`(1.0, 흰색) → `surface-2`(0.955, 입력·안쪽 면). 카드는 테두리 없이 배경과의 명도 차이로 구분한다.
- 다크: `background`(0.16) → `card`(0.21) → `surface-2`(0.26). 다크는 명도 차이가 커서 카드 테두리가 필요 없다.
- `--border`는 목록 행 사이 구분선과 입력 바깥선에만 쓴다. 전역 `* { border-color }`(`globals.css:339`)는 유지하되 카드에서 `border` 클래스를 뺀다.

근거: A-3.1, A-3.4, H-1, H-3. 조사 앱은 카드를 쓰지만 면 채움과 간격으로 구분한다(R-2 Hevy 카드·행 표기, R-4#4).

### 2.4 글꼴: Pretendard 셀프 호스팅, 숫자용 별도 서체는 쓰지 않는다 (확인 필요)

| 항목 | 결정 | 근거 |
| --- | --- | --- |
| 본문·제목 | Pretendard Variable 셀프 호스팅(`src/assets/fonts/pretendard/`, 동적 서브셋 woff2). 절차는 [pretendard-font-self-host.md](../4.issue/pretendard-font-self-host.md) 4장을 따른다. 번들에 못 넣으면 대체 글꼴 순서는 유지한다 | A-3.2, H-2. Windows에서 맑은 고딕으로 보이는 문제 |
| 숫자 | 별도 서체를 쓰지 않는다. Pretendard `tabular-nums`를 유지하고 크기·굵기로 위계를 만든다 | 조사 앱의 압축 서체(Abolition, Barlow Condensed)는 웹사이트 값이고 한글 글리프가 없다(R-2 요약). 서체를 추가하면 번들 용량과 한·영 혼용 시 굵기 불일치 위험이 있다. 오프라인 용량 예산도 운동 이미지에 쓴다 |
| 제목 | 페이지 제목은 탭 루트에서 왼쪽 정렬 `text-xl` 굵기 700, 하위 화면은 가운데 정렬 유지 | A-3.2, M-1 |
| 핵심 숫자 | 이미 정의된 `--text-num-lg/xl/display`를 핵심 숫자에 쓴다. S-10 요약 총 볼륨 `num-display`, S-01 이번 주 완료 수 `num-xl`, S-08 경과 시간 `num-lg`, S-14 체중 `num-xl` | P-2, M-1, M-4 |
| 굵기 | 본문 400, 라벨 500, 제목 700, 숫자 600~700. 현재 `font-semibold` 일변도를 줄인다 | A-3.2 |

대체 안으로 검토한 압축 서체 병용은 위 이유로 보류한다. 제목에 개성을 더하고 싶으면 후속 개선 후보로 남긴다.

### 2.5 모서리 반경

| 요소 | 현재 | 변경 | 근거 |
| --- | --- | --- | --- |
| 카드·시트·운동 썸네일 | 10px (`--radius`) | 16px (`--radius-xl` 값으로 쓴다) | A-3.4, 조사 JEFIT "rounded-square" 썸네일(R-3.4) |
| 버튼·입력·스테퍼 | 8~10px | 12px | 터치 대상이 큰 입력의 모양을 부드럽게 해 상자 격자 느낌을 줄인다(M-5) |
| 칩·태그·탭 활성 배경 | 8px | 완전한 둥근 모양(pill) | 칩과 버튼이 구분된다 |

`--radius` 기준값은 0.75rem(12px)로 바꾸고, `--radius-lg`=12px, `--radius-xl`=16px로 정의한다.

### 2.6 그림자와 테두리 규칙

- 카드: 테두리 없음, 그림자 없음. 2.3절의 명도 차이로 구분한다.
- 버튼·입력: `shadow-xs`를 뺀다(`button.tsx`, `input.tsx`). 입력은 테두리 `--input`(대비 3:1 필요)을 유지한다.
- 띄우는 요소(바텀시트, 다이얼로그, 토스트)만 그림자를 쓴다. 값은 `0 8px 24px oklch(0.2 0.02 200 / 0.14)` 하나로 통일한다. 다크에서는 그림자 대신 `surface-2` 면 + 1px `border`.
- 선택·활성은 테두리 두께로 말하지 않고 면 색(accent)과 글자색으로 말한다.

근거: A-3.4, H-3, L-3. 조사 앱은 카드 안에 세트 표를 넣고 구분은 면으로 한다(R-2 Hevy).

### 2.7 아이콘 크기와 굵기

- 기본 20px, 하단 탭 24px, 빈 상태·운동 대체 이미지 안 부위 아이콘 32px.
- lucide `strokeWidth`를 기본 2에서 1.75로 낮춘다. 활성 탭만 2.25.
- 활성 하단 탭은 아이콘 뒤 pill 배경(accent) + primary 색으로 모양도 바꾼다(L-3, P-4).
- 체성분 탭 아이콘 `Scale`을 `Activity`로 바꾼다. 법률·비교 연상을 피한다(L-3). 홈·루틴·히스토리·설정 아이콘은 유지한다.

근거: A-3.5, L-3.

---

## 3. 토큰 변경표

대비 비율은 WCAG 2.1 상대 휘도 공식으로 계산했다. OKLCH 값을 sRGB로 변환해 쓰는 `docs/1.architectur/design-system/tools/verify-tokens.test.mjs`와 같은 방식이다. 계산 일시는 2026-12-10이고, 구현(S1) 때 이 스크립트의 후보값을 새 값으로 바꿔 다시 돌린다. 기준은 본문 4.5:1, 그래픽(입력 테두리·포커스 링·아이콘) 3:1이다.

### 3.1 중립·브랜드 토큰 값

| 토큰 | 라이트 기존 → 새 | 다크 기존 → 새 |
| --- | --- | --- |
| `--background` | `oklch(1 0 0)` → `oklch(0.985 0.004 190)` | `oklch(0.141 0.004 285.8)` → `oklch(0.16 0.008 200)` |
| `--foreground` | `oklch(0.21 0.006 285.9)` → `oklch(0.20 0.012 200)` | `oklch(0.985 0 0)` → `oklch(0.965 0.004 190)` |
| `--card`, `--popover` | `oklch(1 0 0)` 유지 | `oklch(0.21 0.006 285.9)` → `oklch(0.21 0.009 200)` |
| `--surface-2` (신규) | `oklch(0.955 0.006 195)` | `oklch(0.26 0.01 200)` |
| `--secondary`, `--muted` | `oklch(0.967 0.001 0)` → `--surface-2`와 같은 값 | `oklch(0.274 0.005 286)` → `--surface-2`와 같은 값 |
| `--muted-foreground` | `oklch(0.478 0.016 285.8)` → `oklch(0.46 0.015 200)` | `oklch(0.712 0.013 286.1)` → `oklch(0.72 0.012 200)` |
| `--primary` | `oklch(0.511 0.086 186.4)` → `oklch(0.46 0.09 195)` | `oklch(0.785 0.133 181.9)` → `oklch(0.80 0.11 188)` |
| `--primary-foreground` | `oklch(1 0 0)` 유지 | `oklch(0.277 0.045 192.5)` → `oklch(0.22 0.04 195)` |
| `--accent` | `oklch(0.956 0.015 186.7)` → `oklch(0.945 0.03 190)` | `oklch(0.322 0.046 186.3)` → `oklch(0.30 0.04 192)` |
| `--accent-foreground` | `oklch(0.386 0.059 188.4)` → `oklch(0.35 0.07 195)` | `oklch(0.953 0.05 180.8)` → `oklch(0.94 0.04 188)` |
| `--input` | `oklch(0.64 0.013 286)` → `oklch(0.62 0.012 200)` | `oklch(0.569 0.014 286)` → `oklch(0.58 0.012 200)` |
| `--border` | `oklch(0.92 0.004 286.3)` → `oklch(0.91 0.006 195)` | `oklch(0.303 0.009 285.9)` → `oklch(0.30 0.01 200)` |
| `--ring` | `oklch(0.6 0.104 184.7)` → `oklch(0.58 0.10 195)` | `oklch(0.785 0.133 181.9)` → `oklch(0.80 0.11 188)` |
| `--success` | `oklch(0.527 0.137 150.1)` → `oklch(0.50 0.13 145)` | `oklch(0.8 0.182 151.7)` → `oklch(0.80 0.17 148)` |
| `--success-soft` | `oklch(0.962 0.043 156.7)` → `oklch(0.955 0.04 150)` | `oklch(0.272 0.05 155.4)` → `oklch(0.27 0.05 150)` |
| `--success-soft-foreground` | `oklch(0.393 0.09 152.5)` → `oklch(0.37 0.09 150)` | `oklch(0.925 0.081 156)` → `oklch(0.92 0.08 150)` |
| `--destructive` | `oklch(0.577 0.215 27.3)` → `oklch(0.55 0.20 27)` | `oklch(0.711 0.166 22.2)` → `oklch(0.72 0.16 22)` |
| `--destructive-foreground` | `oklch(1 0 0)` 유지 | `oklch(0.258 0.089 26)` → `oklch(0.22 0.07 25)` |
| `--highlight` (신규, 개인 기록·성취) | `oklch(0.48 0.11 70)` | `oklch(0.82 0.14 85)` |
| `--highlight-soft` (신규) | `oklch(0.955 0.06 90)` | `oklch(0.28 0.05 85)` |
| `--highlight-soft-foreground` (신규) | `oklch(0.38 0.09 65)` | `oklch(0.92 0.09 90)` |
| `--sidebar` | `oklch(0.985 0 0)` → `oklch(0.97 0.006 195)` | `oklch(0.179 0.004 286)` → `oklch(0.185 0.008 200)` |

`--warning`, `--info`, `--chart-*`, `--chart-weight/muscle/fat`, `--muscle-*` 값과 모든 `*-soft` 중 위에 없는 것은 바꾸지 않는다. 신규 `--highlight`는 개인 기록·성취 표시 전용이고 warning(경고)과 구분한다. 부위 색은 새 `card` 위에서 3:1 이상인지 구현 때 스크립트로 다시 확인한다(기존 최솟값 4.92, 5.57로 여유가 있다. 새 card는 라이트가 같고 다크가 약간 밝아져 다크 최솟값이 소폭 낮아질 수 있다).

### 3.2 대비 비율 (새 값 기준)

| 용도 | 전경 / 배경 | 기준 | 라이트 | 다크 | 판정 |
| --- | --- | --- | --- | --- | --- |
| 본문 | `foreground` / `background` | 4.5:1 | 17.31 | 17.54 | 충족 |
| 카드 본문 | `foreground` / `card` | 4.5:1 | 18.05 | 15.99 | 충족 |
| 안쪽 면 본문 | `foreground` / `surface-2` | 4.5:1 | 15.87 | 14.01 | 충족 |
| 보조 텍스트 | `muted-foreground` / `background` | 4.5:1 | 6.79 | 7.85 | 충족 |
| 보조 텍스트(카드 위) | `muted-foreground` / `card` | 4.5:1 | 7.07 | 7.16 | 충족 |
| 보조 텍스트(안쪽 면 위), placeholder | `muted-foreground` / `surface-2` | 4.5:1 | 6.22 | 6.27 | 충족 |
| Primary 버튼 라벨 | `primary-foreground` / `primary` | 4.5:1 | 6.69 | 9.57 | 충족 |
| 링크·활성 탭 글자 | `primary` / `background` | 4.5:1 | 6.42 | 10.86 | 충족 |
| 카드 안 강조 텍스트 | `primary` / `card` | 4.5:1 | 6.69 | 9.90 | 충족 |
| 선택 칩·활성 탭 pill | `accent-foreground` / `accent` | 4.5:1 | 9.28 | 11.41 | 충족 |
| 선택 칩 안 primary 글자 | `primary` / `accent` | 4.5:1 | 5.76 | 7.51 | 충족 |
| 입력 테두리 | `input` / `background` | 3:1 | 3.47 | 4.55 | 충족 |
| 입력 테두리(카드 위) | `input` / `card` | 3:1 | 3.62 | 4.15 | 충족 |
| 입력 테두리(안쪽 면 위) | `input` / `surface-2` | 3:1 | 3.18 | 3.64 | 충족 |
| 포커스 링 | `ring` / `background` | 3:1 | 3.91 | 10.86 | 충족 |
| 포커스 링(카드 위) | `ring` / `card` | 3:1 | 4.08 | 9.90 | 충족 |
| 사이드 내비 항목 | `foreground` / `sidebar` | 4.5:1 | 16.59 | 16.84 | 충족 |
| 사이드 내비 보조 | `muted-foreground` / `sidebar` | 4.5:1 | 6.50 | 7.54 | 충족 |
| 완료 텍스트·아이콘 | `success` / `background` | 4.5:1 | 5.44 | 11.04 | 충족 |
| 완료 텍스트(카드 위) | `success` / `card` | 4.5:1 | 5.67 | 10.06 | 충족 |
| 완료 행 본문 | `foreground` / `success-soft` | 4.5:1 | 16.05 | 13.40 | 충족 |
| 완료 행 글자(옅은 배경) | `success-soft-foreground` / `success-soft` | 4.5:1 | 8.91 | 12.01 | 충족 |
| 완료 행 체크 아이콘 | `success` / `success-soft` | 3:1 | 5.04 | 8.43 | 충족 |
| 개인 기록 텍스트 | `highlight` / `background` | 4.5:1 | 6.42 | 11.01 | 충족 |
| 개인 기록 텍스트(카드 위) | `highlight` / `card` | 4.5:1 | 6.69 | 10.04 | 충족 |
| 개인 기록 배지 | `highlight-soft-foreground` / `highlight-soft` | 4.5:1 | 8.97 | 11.56 | 충족 |
| 개인 기록 아이콘 | `highlight` / `highlight-soft` | 3:1 | 5.87 | 8.32 | 충족 |
| 오류 문구 | `destructive` / `background` | 4.5:1 | 5.15 | 7.28 | 충족 |
| 카드 안 오류 문구 | `destructive` / `card` | 4.5:1 | 5.37 | 6.64 | 충족 |
| 파괴적 버튼 라벨 | `destructive-foreground` / `destructive` | 4.5:1 | 5.37 | 6.63 | 충족 |

미달 조합은 없다. 카드(라이트 `oklch(1 0 0)`)와 배경(`0.985`)의 명도 차이는 대비 1.04:1 정도로 작다. 이는 면 구분용 장식이라 3:1 대상이 아니다. 카드 안 모든 정보는 글자·아이콘 대비로 읽히고, 카드의 존재가 정보 전달에 필수가 되는 곳(입력, 선택 상태)은 `input` 테두리나 글자·아이콘을 함께 쓴다(P-4).

대비 계산은 이 작업에서 임시 스크립트로 했다. 표에 쓴 값이 실제 구현과 맞는지는 S1에서 `verify-tokens.test.mjs`의 후보값을 새 토큰으로 바꿔 확인한다.

### 3.3 크기·간격 토큰

| 토큰 | 기존 | 새 | 근거 |
| --- | --- | --- | --- |
| `--radius` | 0.625rem | 0.75rem | 2.5절 |
| `--radius-xl` | `radius + 4px` | 1rem | 2.5절 |
| 화면 좌우 여백 | 16px 고정 | 모바일 16px, 홈·통계 등 탭 루트는 20px | 단조로운 리듬(A-3.3) |
| 섹션 간격 | 16px 고정 | 섹션 사이 24px, 같은 섹션 안 16px | A-3.3 |
| 본문 최대 폭 | 720px | 탭 루트 `lg` 이상에서 880px, 폼·세션 화면은 720px | M-8 |
| `--shadow-float` (신규) | — | `0 8px 24px oklch(0.2 0.02 200 / 0.14)` | 2.6절 |

---

## 4. 공통 컴포넌트 변경

대상 경로는 모두 저장소 기준이다. 담당 작업은 7장 매핑을 따른다.

| 컴포넌트 | 변경 | 파일 | 근거 | 담당 |
| --- | --- | --- | --- | --- |
| Button | `shadow-xs` 제거. 크기별 높이는 유지(기본 44, 세션 48). 라운드 12px. `default`(primary 채움)는 화면당 1개로 쓰고, 보조 행동 기본은 `secondary`(면 채움, 테두리 없음). `outline` 변형은 입력 옆 보조 버튼에만 쓴다 | `src/ui/components/ui/button.tsx` | H-1, H-3, L-6, R-4#1 | S1 |
| 카드 | 공통 `Card`(면 `card`, 반경 16px, 패딩 16px, 테두리·그림자 없음)를 만들어 `rounded-lg border p-4` 반복을 대체한다. 강조 카드(`variant="accent"`)는 `accent` 면, 홈의 오늘 카드는 `primary` 면(5.1절) | 신규 `src/ui/components/common/Card.tsx`, 호출부는 5장 | H-3, A-3.4 | S1 |
| 리스트 행 | 행 사이 구분은 `border` 1px 하나로 통일. 높이 최소 56px. 왼쪽에 36~48px 시각 요소(운동 썸네일, 부위 색 점, 날짜), 오른쪽에 숫자·값. 운동 목록 행은 5.4절의 썸네일 자리를 고정해 둔다 | 신규 `src/ui/components/common/ListRow.tsx` | M-2, H-4, R-3.4 | S1 |
| FilterChipGroup | 선택 칩을 primary 채움에서 `accent` 면 + `accent-foreground` 글자(+ 체크 아이콘 14px)로 바꾼다. pill 모양. 선택 여부를 색 외에 아이콘으로도 말한다 | `src/ui/components/common/FilterChipGroup.tsx` | A-3.1, R-4#1, P-4 | S1 |
| BottomSheet | 상단 핸들 + 반경 16px(위쪽만) + `--shadow-float`. 오버레이는 `oklch(0 0 0 / 0.4)`. 시트 높이는 내용에 맞추고 휴식 타이머는 5.2절 규칙 | `src/ui/components/common/BottomSheet.tsx`, `src/ui/components/ui/drawer.tsx` | A-3.4, 4.2절 휴식 시트 문제 | S1 |
| Dialog | 반경 16px, `--shadow-float`. 확대 96%→100% 유지 | `src/ui/components/ui/dialog.tsx`, `src/ui/components/ui/alert-dialog.tsx` | A-3.4 | S1 |
| EmptyState | 회색 `InboxIcon` 틀을 버리고 `surface-2` 원 64px 안에 부위·문맥 아이콘(32px, 1.75). 문구는 "무엇이 비었나 + 다음 행동 한 가지". 차트 빈 상태는 빈 축을 그리지 않고 EmptyState로 대체한다(5.3절) | `src/ui/components/common/EmptyState.tsx` | L-1, M-7 | S1 |
| PageHeader | 탭 루트(S-01, S-11, S-14, S-16)는 왼쪽 정렬 큰 제목(`text-xl`, 700) + 오른쪽 액션. 하위 화면은 뒤로 버튼 + 가운데 제목 유지. 헤더 배경은 `background`, 스크롤하면 하단 1px `border` | `src/app/layout/PageHeader.tsx` | M-1, A-3.2 | S1 |
| 하단 탭 | 활성 탭에 accent pill(아이콘 뒤) + primary 글자, 비활성은 `muted-foreground`. 아이콘 24px, 활성 굵기 2.25. 체성분 탭 아이콘 `Activity`. 탭 바는 `card` 면 + 상단 `border` 1px | `src/app/layout/NavLinks.tsx`, `src/app/layout/navItems.ts`, `src/app/layout/AppLayout.tsx` | L-3, A-3.5 | S1 |
| 사이드 내비 | 상단에 앱 이름 + 작은 로고 표식(2자 이니셜 원), 항목은 pill 활성. 폭 240px 유지. 본문은 3.3절 최대 폭 | `src/app/layout/AppLayout.tsx`, `src/app/layout/NavLinks.tsx` | M-8 | S1 |
| NumberStepper·StepperField | 테두리 사각형 대신 `surface-2` 면 버튼(테두리 없음), 가운데 숫자 `num-lg`. 입력은 `input` 테두리 유지(3:1) | `src/ui/components/common/NumberStepper.tsx`, `src/ui/components/common/StepperField.tsx` | M-5 | S1 |
| 진행 링·막대 | 신규 `ProgressRing`(홈 주간, 휴식 타이머 공용), `ProgressBar`(루틴 진행). primary 선 + `surface-2` 트랙 | 신규 `src/ui/components/common/ProgressRing.tsx` | 4.3절 홈 주간 진행 | S1 |

`FilterChipGroup`, `EmptyState`, `BottomSheet`는 공개 props를 바꾸지 않는다(호출부와 기존 테스트 유지). `Card`, `ListRow`, `ProgressRing`은 새 컴포넌트라 단위 테스트를 함께 만든다.

---

## 5. 화면별 변경 목록

경로는 `src/app/pages/` 기준이 아니라 저장소 기준 전체 경로로 적는다. 우선 대상은 S-01, S-08, S-09, S-10이다.

### 5.1 우선 화면

#### S-01 홈

| 변경 | 파일 | 근거 | 담당 |
| --- | --- | --- | --- |
| 첫 카드를 "오늘의 운동" 히어로로 바꾼다. `primary` 면(라이트·다크 모두 `primary-foreground` 글자) 위에 루틴 이름 `text-xl`, 운동 수·세트 수 `num-lg`, `운동 시작` 버튼은 흰색(`card` 면) 채운 큰 버튼. 화면의 primary 색면은 이 카드 하나다 | `src/app/pages/home/HomePage.tsx` | M-3, R-4#1 | S2 |
| 이번 주를 `ProgressRing` + `num-xl` 완료 수 + 요일 점(완료는 체크, 예정은 빈 원, 놓침은 `warning`)으로 바꾼다 | `src/app/pages/home/HomePage.tsx`, `src/ui/components/common/ProgressRing.tsx` | 4.3절, A-S-01 | S2 |
| 최근 체중 카드는 `Card` 일반형, 값 `num-xl` | `src/app/pages/home/HomePage.tsx` | M-1 | S2 |
| 헤더를 큰 제목 형식으로 | `src/app/layout/PageHeader.tsx` | M-1 | S1 |
| 문구 | `src/app/pages/home/homeTexts.ts` | — | S2 |

기존 홈 완료 조건(루틴 없음, 세션 진행 중 배너 등 상태 변형)은 그대로 유지한다.

#### S-08 세션 진행

| 변경 | 파일 | 근거 | 담당 |
| --- | --- | --- | --- |
| 세트 행 열 배분을 `번호 | 지난 기록(탭하면 값 복사) | kg | 회 | 체크`로 하되 360px에서 지난 기록 열에 최소 폭을 보장하고 `60×8` 형식으로 줄인다(`previousFormat.ts`에 짧은 표기 추가) | `src/app/pages/workout/SetRow.tsx`, `src/app/pages/workout/previousFormat.ts` | H-5, R-3.1 | S2 |
| 입력칸은 `surface-2` 면 + 숫자 `num-lg`. 완료 체크는 48px 원형 버튼(미완료는 `input` 테두리 원, 완료는 `success` 채움 + 체크 아이콘). 입력칸과 체크의 모양을 다르게 한다 | `src/app/pages/workout/SetRow.tsx`, `src/app/pages/workout/SetValueInput.tsx` | H-5, M-9 | S2 |
| 완료 행은 `success-soft` 배경 + 왼쪽 4px `success` 막대 + 체크 아이콘(색만으로 말하지 않음) | `src/app/pages/workout/SetRow.tsx` | R-3.1 Hevy Set Row, P-4 | S2 |
| 헤더에서 `종료`를 `secondary` 버튼으로 낮추고 경과 시간을 `num-lg`로 키운다. 종료는 확인 다이얼로그가 이미 있으므로 동작은 같다 | `src/app/pages/workout/WorkoutSessionPage.tsx` | M-6, 4.2절 | S2 |
| 하단 스테퍼 바의 `다음` 버튼을 primary로 맞추고, 바에 `벤치프레스 · 2세트 · 횟수`처럼 현재 칸 위치를 한 줄 표시한다 | `src/app/pages/workout/WorkoutSessionPage.tsx`, `src/app/pages/workout/ExerciseBlockCard.tsx` | 4.2절 | S2 |
| 운동 블록 헤더에 36px 썸네일 자리(5.4절 규칙)를 둔다 | `src/app/pages/workout/ExerciseBlockCard.tsx` | R-3.4 | S7 |

#### S-09 휴식 타이머

| 변경 | 파일 | 근거 | 담당 |
| --- | --- | --- | --- |
| 시트 높이를 줄여 다음 세트 입력칸이 보이게 한다(링 160px + 버튼 한 줄, 전체 약 40% 이하) | `src/app/pages/workout/RestTimerSheet.tsx` | 4.2절, R-3.2 하단 오버레이 | S2 |
| `건너뛰기`를 primary 버튼으로, `-15초`·`+15초`는 `secondary` 보조 버튼으로 | `src/app/pages/workout/RestTimerSheet.tsx` | 4.3절, R-3.2 | S2 |
| 진행 링은 공용 `ProgressRing` | `src/app/pages/workout/RestTimerSheet.tsx` | — | S2 |

#### S-10 세션 요약

| 변경 | 파일 | 근거 | 담당 |
| --- | --- | --- | --- |
| 상단에 총 볼륨 `num-display` + 지난번 같은 루틴 대비 증감(▲▼ 아이콘 + 글자)을 둔다. 지난 기록이 없으면 증감은 숨긴다 | `src/app/pages/workout/SessionSummaryPage.tsx` | M-4, P-2 | S2 |
| 시간·세트 수·운동 수를 `num-lg` 3열 지표로 | `src/app/pages/workout/SessionSummaryPage.tsx` | M-4 | S2 |
| 개인 기록을 세운 운동에 `highlight` 배지(`PR` + 아이콘)를 붙인다. 기존 계산(`stats`의 추정 1RM·볼륨 기록)을 쓰고 새 계산식은 만들지 않는다. 판정이 기존 데이터로 어려우면 이 항목만 후속으로 남긴다 (확인 필요) | `src/app/pages/workout/SessionSummaryPage.tsx` | R-4#7, M-4 | S4 |
| 간격 규칙 적용(날짜 아래 16px, 섹션 24px) | `src/app/pages/workout/SessionSummaryPage.tsx` | A-3.3 | S2 |
| 운동별 목록을 `ListRow`로, `완료` 버튼을 하단 고정 primary로 | `src/app/pages/workout/SessionSummaryPage.tsx` | — | S2 |

### 5.2 나머지 화면

| 화면 | 변경 | 파일 | 근거 | 담당 |
| --- | --- | --- | --- | --- |
| S-05 루틴 목록 | `Card` 적용. 루틴 카드에 부위 색 점 최대 3개와 운동·세트 수 `num-lg` | `src/app/pages/routines/RoutineListPage.tsx` | H-3, M-2 | S3 |
| S-06 루틴 편집 | 운동 카드를 접힘 상태(이름 + `3×10 · 60kg` 요약)와 펼침 상태로 나눠 높이를 줄인다. 스테퍼는 4장 새 스타일. `운동 추가`는 목록 끝 점선 아닌 `secondary` 버튼, `저장`은 하단 고정 primary로 위계를 나눈다 | `src/app/pages/routines/RoutineItemCard.tsx`, `src/app/pages/routines/RoutineEditorPage.tsx` | M-5 | S3 |
| S-07 주간 계획 | 요일 행에 완료·예정·놓침 상태 아이콘 유지, 오늘 행은 `accent` 면. 카드 테두리 제거 | `src/app/pages/routines/WeeklyPlanPage.tsx`, `src/app/pages/routines/DayStatusIcon.tsx` | H-3 | S3 |
| S-11 히스토리 | 세션 항목에 주 근육 색 점(최대 3), 볼륨 `num-lg`. `목록/캘린더`를 `ToggleGroup` pill 형식으로, `통계` 링크를 헤더 아이콘 버튼으로 옮겨 내비 형식을 줄인다. 주 구분선은 굵은 글자 소제목 | `src/app/pages/history/HistoryPage.tsx`, `src/app/pages/history/SessionCard.tsx` | M-2, L-5 | S3 |
| S-12 세션 상세 | `ListRow`, 세트 표 `tabular-nums` 유지 | `src/app/pages/history/SessionDetailPage.tsx` | H-3 | S3 |
| S-13 통계 | 카드를 `Card`로. `표로 보기`를 카드 헤더 아이콘 버튼(툴팁 라벨)으로 줄인다. 부위별 세트 수 차트는 Y축 폭을 이름 길이에 맞춰 늘려 잘림을 없애고 막대 한 계열로 한다(이중 막대가 무엇인지 범례 추가). Y축 눈금은 `2.3천` 대신 `2,300` 형식 | `src/app/pages/history/StatsPage.tsx`, `src/ui/charts/MuscleSetsChart.tsx`, `src/ui/charts/BarTrendChart.tsx` | H-6, L-7 | S3 |
| S-14 체성분 | 큰 숫자 위계 유지. 기간 칩과 지표 세그먼트를 한 줄(`가로 스크롤 칩`)로 합친다. 측정 기록 목록을 날짜 + 값 3개 `ListRow`로. 꺾은선 끝 끊김은 실제 화면에서 재현해 확인한다(확인 필요) | `src/app/pages/body/BodyPage.tsx` | L-4, H-6 | S3 |
| S-15 체성분 입력 | `StepperField` 새 스타일 적용 외 변경 없음 | `src/app/pages/body/BodyMeasurementFormPage.tsx` | — | S3 |
| S-16 설정 | 섹션 제목을 `text-xs` 대문자 느낌 라벨(`muted-foreground`, 굵기 600, 자간 +0.02em)로 올리고 섹션을 `Card` 하나로 묶는다. `JSON으로 내보내기`는 `secondary`로, 경고 박스는 `warning-soft` 유지. 휴식 타이머 기본값은 칩만 남기고 스테퍼는 `직접 입력` 접힘으로 | `src/app/pages/settings/SettingsPage.tsx`, `src/app/pages/settings/RestTimerSetting.tsx`, `src/app/pages/settings/StorageSection.tsx` | L-6 | S3 |
| 진행 중 세션 바·배너 | `Card` 적용, 경과 시간 `num-lg` | `src/app/session/ActiveSessionBar.tsx`, `src/app/session/InProgressBanner.tsx` | H-3 | S3 |

### 5.3 차트 빈 상태 (S-03·S-13 공통)

기록이 2회 미만이면 빈 축과 점 하나를 그리지 않는다. 마지막 기록 값을 `num-xl`로 보여 주고 "한 번 더 기록하면 추이가 보여요"를 한 줄 둔다. 대상: `src/app/pages/exercises/ExerciseHistorySection.tsx`, `src/app/pages/history/StatsPage.tsx`. 근거: M-7. 담당: S3.

### 5.4 S-02·S-03 운동 미디어 자리

이 절은 자리만 정한다. 이미지 데이터와 표시 컴포넌트 구현은 S7이다. 시드 코드를 키로 하는 정적 manifest를 쓰고 Exercise 엔터티는 바꾸지 않는다(FP-92 가정).

| 대상 | 규칙 | 파일 | 근거 | 담당 |
| --- | --- | --- | --- | --- |
| S-02 목록 행 | 왼쪽 56×56px 정사각 썸네일(반경 12px, `ListRow` 규격), 이름은 가운데, 오른쪽에 장비 태그. 썸네일은 두 프레임 중 첫 프레임 정지 이미지다. 목록에서는 움직이지 않는다(스크롤 성능, 전력) | `src/app/pages/exercises/ExerciseLibrary.tsx` | H-4, R-3.4(작은 정사각 썸네일) | S7 |
| S-02 대체 이미지 | 이미지가 없는 운동(사용자 운동 포함)은 `muscle-*` 주 근육 색 12% 투명도 면 + 부위 아이콘 32px. 모든 행에서 썸네일 칸이 비지 않게 한다 | 신규 `src/app/pages/exercises/ExerciseThumb.tsx` | M-2, R-5 가져올 후보 | S7 |
| S-02 필터 | 부위 칩과 장비 칩을 한 줄 가로 스크롤 하나(부위)와 `필터` 시트(장비)로 줄여 360px 첫 화면에 보이는 운동을 늘린다 | `src/app/pages/exercises/ExerciseLibrary.tsx`, `src/app/pages/exercises/exerciseFilter.ts` | A-S-02 관찰 | S3 |
| S-03 상세 상단 | 맨 위에 4:3(또는 1:1) 미디어 영역, 가로 전체 폭, 반경 16px, 2프레임을 약 800ms 간격 크로스페이드로 반복한다. 이미지가 없으면 대체 이미지를 크게 둔다. 그 아래에 이름 `text-xl`, 부위·장비 태그를 칩으로(정의 목록 대신) | `src/app/pages/exercises/ExerciseDetailPage.tsx`, 신규 `src/app/pages/exercises/ExerciseMedia.tsx` | A-S-03 관찰, R-3.4 | S7 |
| S-03 접근성 | 미디어에 `alt` = `{운동명} 시작 자세·끝 자세`. 모션 줄이기 설정이면 자동 재생 대신 첫 프레임 정지 + `재생` 버튼(5초 이내 한 번만 재생) | `src/app/pages/exercises/ExerciseMedia.tsx` | 6장 | S7 |
| S-03 컨트롤 | `추정 1RM / 볼륨` 세그먼트와 기간 칩을 한 줄로 합친다 | `src/app/pages/exercises/ExerciseHistorySection.tsx` | L-4 | S3 |
| S-04 폼 | 이미지 올리기는 이번 범위에서 만들지 않는다. 대체 이미지는 선택한 주 근육 색으로 미리 보여 준다 | `src/app/pages/exercises/ExerciseFormPage.tsx` | FP-92 가정 | S7 |

라이브러리를 하단 탭으로 올리는 안(L-8)은 라우트·IA 변경이라 이번에 하지 않는다. 대신 S-05 루틴 목록 헤더 오른쪽에 `운동 라이브러리` 진입 아이콘 버튼을 둔다(진입 경로 추가이고 라우트는 그대로). 담당 S3.

---

## 6. 모션·피드백 규칙

기존 모션 토큰(DT 7장: `--duration-fast` 120ms, `base` 200ms, `exit` 150ms, `sheet` 300ms)과 곡선은 유지한다. 실제로 쓰는 곳을 늘리는 것이 이번 변경이다(A-3.7).

| 순간 | 모션 | 길이 | 근거 |
| --- | --- | --- | --- |
| 세트 완료 | 체크 원이 `scale 0.8→1`로 채워지며 행 배경이 `success-soft`로 전환. 왼쪽 막대 늘어남. 진동은 `navigator.vibrate(15)`(지원 기기에서만, 설정이 켜져 있을 때) | 120~200ms | R-4#7, R-4#8, L-2 |
| 휴식 타이머 종료 | 링이 가득 찬 뒤 숫자가 `0:00`에서 한 번 커졌다 돌아온다. 소리·진동은 기존 설정 | 300ms | R-3.2 |
| 개인 기록 | `PR` 배지가 `scale 0.9→1`로 나타나고 `highlight-soft` 면이 한 번 깜빡인다. 색종이는 쓰지 않는다 | 300ms | R-5 가져오지 않을 패턴(ScreensDesign "generic" 평) |
| 세션 요약 | 큰 숫자가 0에서 값까지 카운트업 | 600ms | M-4 |
| 탭 전환 | 활성 pill이 아이콘 뒤에서 `opacity` 전환 | 120ms | L-3 |
| 운동 미디어 | 2프레임 크로스페이드 반복, 프레임당 약 800ms | 루프 | 5.4절 |
| 시트·다이얼로그·토스트 | DT 7장 값 유지 | — | — |

### prefers-reduced-motion

- 설정이 켜지면 위 모든 이동·확대·카운트업을 없애고 최종 값을 즉시 보인다. 색 전환은 100ms 페이드만 남긴다. DT 7장의 기존 대응(시트·다이얼로그 페이드 대체, 차트 애니메이션 끔, 스켈레톤 정지, 타이머 링 초 단위 갱신)은 그대로다.
- 운동 미디어 2프레임 루프는 자동 재생하지 않고 첫 프레임을 정지로 보인다. 사용자가 `재생`을 누르면 한 번 재생한다.
- 진동은 모션 설정과 무관하게 사용자 설정을 따르지만(DT 7장), 새 진동은 기본 꺼짐으로 두고 설정에서 켠다. 설정 항목 추가는 기능 변경이므로 이 항목은 S4에서 기존 설정에 진동 설정이 있는지 확인한 뒤 있으면 따르고, 없으면 진동을 넣지 않는다 (확인 필요).
- 구현은 DT 7장의 `usePrefersReducedMotion()` 훅 하나로 통일한다. 모든 새 애니메이션은 이 훅이나 `motion-safe:` 변형을 거친다.
- 무한 반복 모션은 미디어 2프레임 루프 외에는 만들지 않는다. 화면에 한 번에 재생되는 미디어는 1개다(S-03 상단).

---

## 7. 구현 순서와 작업 매핑

작업 이름은 이 문서에서 정한 약칭이다. 상위 작업 FP-92의 실제 하위 작업과 일치하는지는 확인이 필요하다 (확인 필요).

| 작업 | 내용 | 의존 |
| --- | --- | --- |
| S1 | 토큰(3장), 글꼴 셀프 호스팅, 공통 컴포넌트(4장), 내비·헤더 | 없음. 가장 먼저 한다 |
| S2 | 우선 화면 S-01, S-08, S-09, S-10(5.1절) | S1 |
| S3 | 나머지 화면과 차트 수정(5.2·5.3절, S-02 필터, S-03 컨트롤) | S1 |
| S4 | 모션·피드백(6장), 개인 기록 배지, 진동 확인 | S2 |
| S7 | 운동 미디어 UI(5.4절): 썸네일, 상세 미디어, 대체 이미지, manifest 연결 | S1, 이미지 수집·변환(E2의 T4·T5) |

순서: S1 → (S2, S3 병렬) → S4 → S7. 이미지 데이터가 늦어져도 S7은 대체 이미지만으로 먼저 끝낼 수 있다.

작업마다 지킬 것

- S1 완료 때 `pnpm lint`·`typecheck`·`test`·`build`가 통과하고, 토큰 검증 스크립트의 새 값 대비가 3.2절 표와 같다.
- 화면 작업(S2·S3·S7)은 기존 단위 테스트의 텍스트·역할 기준 검증을 깨지 않는다. 문구를 바꾸면 해당 테스트를 같이 고친다.
- 화면 작업 후 `pnpm ui-audit`로 360px 라이트·다크와 1024px을 다시 캡처해 `docs/5.improvements/ui-audit/`와 비교한다.
- 구현이 끝나면 `docs/3.specification/design-tokens-theme.md`와 DT(S2)의 해당 표를 새 값으로 갱신한다.
- 번들 용량: Pretendard 서브셋과 미디어를 합쳐 기본 예산(미디어 15MB, 프레임당 60KB)을 넘지 않는다.

---

## 8. 결정 기록

| 번호 | 날짜 | 결정 | 근거 | 상태 |
| --- | --- | --- | --- | --- |
| D-1 | 2026-12-10 | 브랜드 색은 청록 유지, 색상각 195°·다크 채도 하향. success 145° | R-2 요약, R-4#1, A-3.1, M-9 | (확인 필요) |
| D-2 | 2026-12-10 | 중립 회색을 zinc에서 청록 기운 중립(190~200°)으로 변경, 카드는 테두리 없이 명도 단계로 구분 | A-3.1, A-3.4, H-1, H-3 | (확인 필요) |
| D-3 | 2026-12-10 | 글꼴은 Pretendard 셀프 호스팅만 쓰고 숫자·제목용 별도 서체는 쓰지 않는다 | A-3.2, R-2 요약(한글 글리프 없음) | (확인 필요) |
| D-4 | 2026-12-10 | 반경 카드 16px / 컨트롤 12px / 칩 pill, 그림자는 띄우는 요소에만 | A-3.4, R-3.4 | (확인 필요) |
| D-5 | 2026-12-10 | 아이콘 굵기 1.75, 활성 탭 pill, 체성분 탭 `Activity` | A-3.5, L-3 | (확인 필요) |
| D-6 | 2026-12-10 | 강조색은 1개 유지하고 면적 5% 이내 운용. 선택 칩은 accent 면. 신규 `--highlight`는 성취 전용 | R-4#1, R-4#2 | (확인 필요) |
| D-7 | 2026-12-10 | P-3 일러스트 금지를 "운동 동작 그림은 정보이므로 허용"으로 완화. P-1·P-2·P-4·P-5와 대비 기준은 유지 | R-3.4 | (확인 필요) |
| D-8 | 2026-12-10 | 라이브러리 하단 탭 승격(L-8)은 이번 범위 밖. 루틴 목록 헤더에 진입 버튼만 추가 | 1.2절 라우트 불변 | (확인 필요) |
| D-9 | 2026-12-10 | 목록 썸네일은 정지 이미지, 상세에서만 2프레임 루프. 모션 줄이기 설정이면 자동 재생 안 함 | R-3.4, 6장 | 확정 |
| D-10 | 2026-12-10 | 세션 요약 개인 기록 배지와 새 진동은 기존 데이터·설정으로 가능할 때만 넣는다 | FP-92 기능 불변 가정 | (확인 필요) |
| D-11 | 2026-12-10 | 색종이 효과 등 흔한 보상 효과는 쓰지 않는다 | R-5 가져오지 않을 패턴 | 확정 |
| D-12 | 2026-12-10 | 3.2절 대비 값은 이 문서 작성 때 임시 스크립트로 계산했다. S1에서 `verify-tokens.test.mjs`로 재확인한다 | 3.2절 | 구현 때 확인 |

미해결

- T1 조사 문서가 아직 이 브랜치에 병합되지 않았다(FP-94 브랜치에 있음). 링크는 병합 후 유효하다.
- 7장 작업 약칭(S1~S4, S7)이 FP-92의 실제 하위 작업과 같은지 확인이 필요하다.
