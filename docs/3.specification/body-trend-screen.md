# S-14 체성분 추이 그래프와 기록 목록

- 작업: FP-78 (상위: FP-42 체중·체성분 기록)
- 작성일: 2026-12-09
- 기준 문서: [체중·체성분 명세](../2.feature/mvp-spec/body-measurement.md)(T8) 4장, 5.1절, 5.3절 삭제 확인, 6.3절, [디자인 토큰](../1.architectur/design-system/design-tokens.md)(S2) 8.2절

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/domain/bodyTrend.ts` | `range`·`metric` 해석(알 수 없으면 `3m`·`weight`), 오늘 기준 롤링 기간, 측정 1건 = 점 1개 변환, 계열별 첫 값·최근 값·변화량, Y축 범위 |
| `src/ui/charts/BodyTrendChart.tsx` | Recharts 선 차트. 시간 축 [시작일, 오늘] 고정, 계열마다 `connectNulls`, 모든 측정점에 마커 |
| `src/ui/charts/bodySeries.ts` | 계열별 색·선·점 모양(S2 8.2절), X축 눈금, 툴팁 값 줄 |
| `src/state/useBodyMeasurementList.ts` | 살아 있는 기록 전체를 `useLiveQuery`로 읽는다 |
| `src/app/pages/body/BodyPage.tsx` | S-14 화면. `routes.tsx`의 자리 표시를 바꿨다 |
| `src/app/pages/body/bodyTexts.ts` | S-14 문구, 기간·지표 라벨 추가 |

## 2. 동작

| 항목 | 구현 |
| --- | --- |
| URL | `?range=1m\|3m\|1y\|all`, `?metric=weight\|composition\|fatPercent`. 칩·탭을 바꾸면 replace로 URL만 바꾸고 화면은 URL에서 읽으므로 새로고침·S-15 다녀오기에도 유지된다. 알 수 없는 값은 기본값으로 replace |
| 기간 | `subMonths(today, 1\|3)`, `subYears(today, 1)`, `all`은 첫 기록일부터. 요약·그래프·목록에 모두 적용 |
| 계열 | `weight` 체중(`--chart-weight` 실선 2px·원), `composition` 체중 + 골격근량(`--chart-muscle` 굵은 실선 3px·사각형) + 체지방량(`--chart-fat` 점선 `6 4`·삼각형), `fatPercent` 체지방률(`--chart-fat` 실선·원) |
| 빠진 값 | 측정하지 않은 날은 점이 없다. 그 항목이 비어 있으면 그 계열에서만 빠지고 앞뒤 점을 잇는다. 체지방률이 없는 날은 체지방량도 계산하지 않아 체지방량 계열에서 빠지고 체중 점은 그대로다 |
| 요약 | 단일 계열: 가장 최근 값 + 날짜, `3개월 변화 -1.6 kg` + 감소/증가 화살표(`role="img"`). 값이 1개 이하이면 `–`. `composition`은 세 계열의 최근 값을 나란히 쓰고 변화량 줄은 생략한다 |
| 변화량 | 마지막 값 − 첫 값을 반올림 전 값으로 계산하고 표시할 때 `formatDelta`로 반올림한다. 73.95 − 72.4가 부동소수로 1.5499…가 되어 `-1.5`로 보이던 문제는 뺄셈 결과를 소수 6자리에서 정리해 막았다 |
| 범례 | `composition`에서만. 선 모양 견본 + 라벨 버튼(`aria-pressed`), 누르면 계열을 숨기거나 보인다. 값이 없는 계열은 `(기록 없음)`을 붙이고 비활성 |
| 대체 텍스트 | 예: "3개월 체중 74.0 kg에서 72.4 kg, 1.6 kg 감소, 측정 12회" |
| 목록 | 기간 안 기록을 측정일 내림차순으로, 제목 "측정 기록 N건", 날짜는 오늘·어제 상대 표기. 행을 누르면 `/body/:id/edit`, `[...]`(`10월 1일 기록 메뉴`) → 수정/삭제. 삭제는 `useBodyMeasurementDelete`를 써서 화면에 머문다 |
| 빈 상태 | 기록 0건: `EmptyState` "측정 기록이 없어요" + `측정 추가`만(칩·탭·목록 없음). 기간 안 0건: "이 기간에 측정 기록이 없어요" + `전체 기간 보기`(→ `range=all`). 지표 값 0개: 그래프 자리에 "이 기간에 체지방률 기록이 없어요", 목록은 그대로 |

## 3. 정의서와 다른 점

- `composition` 요약은 계열마다 기간 안 가장 최근 값을 쓴다. 체중보다 이른 날짜의 값이면 `체지방량 14.4 kg (9월 1일)`처럼 날짜를 붙인다. 정의서는 날짜를 하나만 적었지만 체지방률을 매번 입력하지 않으면 세 값의 날짜가 다를 수 있어서다.
- `md` 이상 선 끝 직접 라벨(S2 8.2절)은 붙이지 않았다. 범례가 선 모양과 라벨을 함께 보여 준다.
- 기간 칩·지표 탭 변경은 기록을 쌓지 않도록 replace로 바꾼다(S-03과 같다).

## 4. 테스트

- `src/app/pages/body/BodyPage.test.tsx`: AC-BM-03-1~7, URL 유지·잘못된 값 교체, 기본값, 범례 토글·`(기록 없음)`, 체지방률 변화량, 목록 최신순·상대 날짜, 헤더 `+`, 행 메뉴 수정, FP-77에서 미뤄 둔 AC-BM-01-1(S-14 목록), AC-BM-02-3, AC-BM-04-1(목록 반영), AC-BM-04-7
- `src/ui/charts/bodyTrendChart.test.tsx`: 선 3개의 색·굵기·점선, 빠진 항목의 점·꼭짓점 수(AC-BM-03-2·3), 체지방률 없는 날, 숨긴 계열, 툴팁 값 줄, X축 범위·눈금
- `src/domain/bodyTrend.test.ts`: URL 해석, 기간, 변화량, Y축 범위

jsdom에는 레이아웃이 없어 화면 테스트의 그래프는 `ResponsiveContainer` 크기가 0이다. 선·점 검사는 크기를 고정한 차트 단위 테스트에서 하고, 화면 테스트는 대체 텍스트로 점 수와 값을 확인한다. 툴팁도 jsdom에서 띄우기 어려워 툴팁 값 함수를 직접 검사했다.

## 5. 남은 일

- 실제 브라우저에서 다크 모드 색 전환, 범례 숨김, 툴팁 탭 동작을 눈으로 확인한다.
