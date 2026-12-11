# S-11 히스토리 목록과 S-12 세션 상세 조회 (F-ST-01)

- 작업: FP-73 (상위: FP-41 히스토리·통계)
- 작성일: 2026-12-09
- 기준 문서: [히스토리·통계 명세](../2.feature/mvp-spec/history-stats.md)(T7) 4.1절, [운동 세션 기록 명세](../2.feature/mvp-spec/workout-session.md)(T6) 3.4절(보기 모드), [IA](../1.architectur/mvp-design/ia-navigation.md) 2.1·5.8절
- 선행: [통계 집계 서비스](./stats-aggregation.md)(FP-71)의 `groupSessionsByWeek()`, `StatsService` 위에 만들었다.

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/app/pages/history/HistoryPage.tsx` | S-11 `/history`. 헤더 `통계 >`, `?view=list\|calendar` 탭, 목록 보기(주 머리글·세션 항목·빈 상태·이어 읽기) |
| `src/app/pages/history/SessionDetailPage.tsx` | S-12 `/history/sessions/:sessionId` 보기 모드. 세션 정보, 요약 지표, 운동 블록 |
| `src/app/pages/history/historyTexts.ts` | S-11·S-12 문구 |
| `src/state/useSessionHistory.ts` | S-11 목록 구독. 30개씩 이어 읽기, 루틴 이름(삭제된 루틴 포함) |
| `src/state/useSessionDetail.ts` | S-12 상세 구독. 세션이 없거나 삭제되면 `missing` |
| `src/data/statsService.ts` | `recentSessionWeeks(limit)`: 최근 세션 묶음 + 마지막 주 나머지 + `hasMore` |
| `src/data/repositories/sessionRepository.ts`, `src/data/dexie/sessionRepository.ts` | `listRecentCompleted(limit)`: 살아 있는 `COMPLETED` 세션 `startedAt` 내림차순 |
| `src/app/routes.tsx` | `/history`, `/history/sessions/:sessionId`를 새 화면으로 연결 |

## 2. 동작

| 항목 | 구현 |
| --- | --- |
| 주 묶음 | `startedAt` 로컬 날짜 기준 월요일 시작 주. 주와 주 안 세션 모두 최신순. 이번 주·지난주는 머리글 앞에 `이번 주`/`지난주` |
| 주 머리글 | `세션 N회  볼륨 X kg`. 볼륨이 모두 없으면 `–`, 0kg만 있으면 `0 kg`(I-24) |
| 세션 항목 | 날짜(`어제`, `9월 28일 (월)`) + 시작 시각, 루틴 이름(없으면 `빈 세션`, 삭제된 루틴도 이름), 볼륨, 세션 시간·운동 수·세트 수. 누르면 S-12 |
| 이어 읽기 | 30개를 읽고 30번째 세션이 속한 주의 나머지 세션도 읽어 주 합계가 잘리지 않게 한다(T7 4.1.3절). 목록 끝이 보이면(`IntersectionObserver`) 30개 더. 이어 읽기에 실패하면 이미 보인 항목은 두고 끝에 오류 + `다시 시도` |
| 빈 상태 | "아직 운동 기록이 없어요" + `운동 시작`. 진행 중 세션이 있어도 활성이고 홈(`/`)으로만 간다(I-29) |
| 보기 전환 | 탭을 누르면 `?view=`를 replace로 바꾼다. 캘린더 보기는 문구만 있는 자리(S21) |
| S-12 정보 | 헤더 제목은 세션 날짜, 본문 제목은 루틴 이름, `19:30 ~ 20:32`(종료가 다른 날이면 `23:40 ~ 10월 1일 00:50`). 요약은 세션 시간, 볼륨·총 횟수·총 운동 시간(그 유형 세트가 있을 때만), 세트 수 |
| 운동 블록 | `exerciseOrder` 순. 헤더 `N. 운동 이름`(누르면 S-03 PUSH), 세트 행은 유형별(`60 kg × 10회`, `10회`, `01:00`), 워밍업은 `W` + `집계 제외`, RPE가 있으면 오른쪽. 끝 줄은 유형별 대표 값 |
| 삭제된 운동 | `getDetail()`이 삭제된 운동도 돌려주므로 이름·세트가 그대로 보이고 `삭제된 운동` 표시를 붙인다. 헤더를 누르면 S-03으로 간다 |
| 대체 이동 | 세션이 없거나 삭제됐으면(보는 중 삭제 포함) "삭제되었거나 없는 세션이에요" 토스트 후 `/history`로 replace. 진행 중 세션이면 `/workout`으로 replace |

## 3. 정의서와 달라진 점

- 수정·삭제 모드(T6 3.4절 편집)는 이 작업 범위가 아니다(S20).
- 캘린더 보기(F-ST-02)는 탭과 자리만 있다(S21).
- 운동 정보를 찾지 못한 세트는 `알 수 없는 운동`으로 보이고 헤더를 누를 수 없다. 정상 데이터에서는 생기지 않는다.

## 4. 인수 조건

| 조건 | 상태 | 테스트 |
| --- | --- | --- |
| T7 4.1.5 주(월~일)로 묶어 최신순, ActiveSessionBar | 완료 | `HistoryPage.test.tsx` `주(월~일)로 묶어 …` |
| T7 4.1.5 자정을 넘긴 세션은 시작한 날짜 | 완료 | `자정을 넘긴 세션은 …` |
| T7 4.1.5 주 경계는 로컬 시간 | 완료 | `주 경계는 기기 로컬 시간 기준이다` |
| T7 4.1.5 세션 항목의 볼륨과 세트 수 | 완료 | `세션 항목의 볼륨, 운동 수, 세트 수 …` |
| T7 4.1.5 볼륨이 없는 세션 | 완료 | `볼륨이 없는 세션은 …`, `0 kg 세트만 있으면 …` |
| T7 4.1.5 빈 상태(I-29 포함) | 완료 | `기록이 없으면 빈 상태를 보이고 …` |
| T7 4.1.5 세션 항목 → S-12, 세트가 운동별로 보인다 | 완료 | `세션 항목을 누르면 S-12로 가고 …` |
| T7 4.1.5 페이지 경계에서도 주 합계가 잘리지 않는다 | 완료 | `페이지 경계에서도 …`, `30번째 세션이 주 중간이면 …`, `목록 끝이 보이면 …` |
| 삭제한 사용자 정의 운동도 S-12에 이름·세트 | 완료 | `SessionDetailPage.test.tsx` `사용자 정의 운동을 삭제한 뒤에도 …` |
| 삭제된 세션 id → `/history` | 완료 | `삭제된 세션 id로 들어오면 …`, `없는 세션 id로 …`, `보는 중에 세션이 삭제되면 …` |

서비스 단위 테스트는 `src/data/statsService.test.ts`의 `listRecentCompleted`, `recentSessionWeeks`에 있다.

## 5. 남은 일

- S20: S-12 수정·삭제 모드
- S21: S-11 캘린더 보기
- S-13 통계 화면(`/history/stats`)은 아직 자리 화면이다.

## UI 개선 (FP-105)

- S-11: `목록/캘린더` 전환을 pill 세그먼트로, 주 구분을 회색 띠 대신 굵은 소제목으로 바꿨다. 세션 항목의 볼륨은 굵고 크게 보인다.
- S-12: 요약·운동 카드의 테두리를 `card` 면으로 바꿨다. 세트 표의 `tabular-nums`는 유지한다.
- 보류: 주 근육 색 점은 `SessionListItem`에 부위 정보가 없어 집계 변경이 필요하므로 뺐다. `통계` 링크의 헤더 아이콘화는 접근 가능한 이름과 e2e 선택자에 영향이 있어 텍스트 버튼으로 둔다.
