# 공통 차트 컴포넌트 (Recharts 래퍼)

- 작업: FP-72 (상위: FP-41 히스토리·통계)
- 작성일: 2026-10-07
- 기준 문서
  - [히스토리·통계 명세](../2.feature/mvp-spec/history-stats.md)(이하 T7) 3.2절 빈 상태 원칙, 7장 차트 사양
  - [디자인 시스템·디자인 토큰](../1.architectur/design-system/design-tokens.md)(이하 S2) 8장 차트 팔레트
  - [데이터 입출력·설정 명세](../2.feature/mvp-spec/data-io-settings.md)(이하 T9) 5.5.6절 차트 색 확인 규칙

## 1. 파일 (`src/ui/charts/`)

| 파일 | 내용 |
| --- | --- |
| `types.ts` | T7 7.1절 `BucketDatum`, `SessionDatum`, `MuscleDatum`, `BucketUnit` |
| `palette.ts` | `CHART_COLORS`(S2 8.2·8.3절 변수 참조), 축 눈금 12px, 공통 여백, 점 반지름 3px / 활성 5px |
| `format.ts` | 축·툴팁·요약 형식: `M/d`, `M월`(1월은 `yy년 1월`), `9월 30일 (수)`, `9월 28일 ~ 10월 4일`, `2026년 9월`, `3.8천`, `3,790 kg`, `mm:ss`/`h:mm:ss`, `3세트 · 33회`, 부위 한국어 이름 |
| `metrics.ts` | 지표별 이름·툴팁 라벨·단위·형식(`volume`, `totalReps`, `totalDuration`, `oneRm`, `maxReps`, `maxDuration`), 1RM Y축 domain, 점 1개일 때 X축 ±3일 |
| `summary.ts` | `role="img"` `aria-label` 요약 문구 조립 |
| `ChartFrame.tsx` | 공통 틀(`ResponsiveContainer`, 높이 200/240px, `tabular-nums`, 단위 표시, 안내 문구), `ChartTooltipBox`, `ChartEmptyState` |
| `BarTrendChart.tsx` | C-1 기간 볼륨, C-4 운동별 볼륨·총 횟수·총 시간. `buckets`+`unit` 또는 `sessions`를 받는다 |
| `LineTrendChart.tsx` | C-3 추정 1RM·최고 횟수·최장 시간 |
| `MuscleSetsChart.tsx` | C-2 부위별 세트 수(가로 막대, 높이 = 부위 수 × 32px) |
| `index.ts` | 화면(S-03, S-13, S-15)에서 쓰는 공개 API |

## 2. 사용 예

```tsx
<BarTrendChart title="주간 볼륨" metric="volume" buckets={buckets} unit="week"
  emptyState={<ChartEmptyState title="이 기간에는 기록이 없어요" action={...} />} />
<LineTrendChart title="벤치프레스 추정 1RM" metric="oneRm" data={sessions} periodLabel="최근 12주" />
<MuscleSetsChart title="부위별 세트 수" periodLabel="이번 주" data={muscles} />
```

- 화면은 계산된 배열만 넘긴다. 선 차트에는 값이 없는 세션을 넣지 않는다(T7 7.5절).
- `emptyState`를 주지 않으면 기본 `ChartEmptyState`("이 기간에는 기록이 없어요")를 그린다. 화면별 문구(T7 6장)는 화면에서 넘긴다.
- `size`(막대·선)·`width`(부위)는 고정 크기용이다. jsdom에는 레이아웃이 없어 테스트에서만 쓴다.

## 3. 규칙 반영

| 항목 | 구현 |
| --- | --- |
| 빈 데이터·막대 값 모두 0 | 차트를 렌더링하지 않고 빈 상태를 그린다 |
| 점 1개 | 점을 그리고 "기록이 2회 이상 쌓이면 추이를 볼 수 있어요" 안내. X축은 앞뒤 3일 |
| 점 30개 초과 | 평소 점 숨김, 활성 점만 |
| 색 | `var(--chart-1)` 등 CSS 변수 문자열. 테마를 바꾸면 다시 그리지 않아도 색이 바뀐다. T7 7.2절의 `hsl(var(--chart-1))` 표기는 S2 2장 정정에 따라 `var(--chart-1)`로 썼다 |
| 움직임 줄이기 | `usePrefersReducedMotion()`이 참이면 막대·선·툴팁 `isAnimationActive={false}` |
| 접근성 | 래퍼 `role="img"` + `aria-label`. 예: "주간 볼륨, 7월 13일부터 10월 4일까지 12주, 최고 9월 28일 주 3,790 kg" |
| lint | `src/ui/charts/**`(테스트 제외)에서 HEX·`rgb()`·`oklch()`·`hsl(var(` 문자열 금지(`eslint.config.js`, T9 5.5.6절) |

## 4. 확인 방법

- `npm test` — `src/ui/charts/format.test.ts`(축·툴팁 형식, 1RM domain), `src/ui/charts/charts.test.tsx`(빈 상태, 점 1개, 팔레트 라이트/다크 값, aria-label 요약, `tabular-nums`)
- 수동: 화면 연결 후 다크 모드 전환 시 막대·선 색이 바로 바뀌는지, OS 움직임 줄이기에서 애니메이션이 없는지 본다.

## 5. 남은 일

- `표로 보기`(같은 데이터 표)와 모바일 탭 고정 툴팁 동작은 각 화면(S-03, S-13) 작업에서 붙인다.
- shadcn/ui `Chart`(`ChartContainer`) 컴포넌트는 아직 생성되지 않아 같은 역할을 `ChartFrame`이 맡는다. 다계열 차트(S-15 체성분)에서 범례가 필요해지면 shadcn `Chart`를 추가하고 `ChartFrame`과 합친다.
- 이 작업 환경에는 의존성이 설치되어 있지 않아(`node_modules` 없음, 설치 명령 불가) 테스트·타입 검사·lint를 직접 돌려 보지 못했다. 처음 설치한 환경에서 `npm test`, `npm run lint`, `npm run build`로 확인한다.

## UI 개선 (FP-105)

- 툴팁 상자를 테두리 대신 `shadow-float`와 반경 12px로 바꿨다(다크 모드는 테두리 유지).
- 볼륨 축 눈금을 `formatInteger`로 바꿨다. `formatCompact`는 남겨 둔다.
- 대비: 차트 계열 색(`chart-1~5`, `chart-weight/muscle/fat`)과 부위 색 13개는 `src/styles/tokens.test.ts`가 라이트·다크 모두에서 `card` 면 대비 3:1 이상을 검증한다. 이번 작업에서 색 값은 바꾸지 않았다.
