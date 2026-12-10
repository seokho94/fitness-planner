# MVP 개발 완료 요약

- 작업: FP-90 반응형·접근성 점검과 MVP 개발 완료 문서 정리 (상위: FP-45 MVP 통합 검증)
- 기준일: 2026-12-09
- 관련 문서: [기능 정의서](../2.feature/feature-definition.md), [MVP 상세 명세 인덱스](../2.feature/mvp-spec/README.md)(3장 추적 매트릭스), 이 폴더의 개발 명세 34개, [반응형·접근성 점검 결과](../4.issue/a11y-responsive-review.md)

MVP(1단계)의 M 기능 27개는 모두 구현했다. S 기능 10개 중 완료는 1개, 일부 구현은 1개다. 나머지 8개는 아직 하지 않았다. 핵심 사용 시나리오 1~4와 새로고침 복구, 접근성·반응형 점검을 Playwright E2E로 Desktop과 360px에서 확인한다.

## 1. 구현 범위

| 영역 | 화면 | 개발 명세 |
| --- | --- | --- |
| 기반 | 앱 셸·내비게이션, 앱 시작·DB 장애 화면, Platform 계층, 디자인 토큰·테마, 공통 컴포넌트, 차트 | [app-shell](./app-shell.md), [app-lifecycle-boot](./app-lifecycle-boot.md), [platform-layer](./platform-layer.md), [design-tokens-theme](./design-tokens-theme.md), [common-components](./common-components.md), [chart-components](./chart-components.md) |
| 데이터 | Dexie 스키마·Repository 5종, 기본 운동 시드 141개, 계산·표시 형식, 통계 집계 | [data-layer-foundation](./data-layer-foundation.md), [exercise-repository](./exercise-repository.md), [session-set-repository](./session-set-repository.md), [body-measurement-repository](./body-measurement-repository.md), [exercise-seed](./exercise-seed.md), [domain-calc-format](./domain-calc-format.md), [stats-aggregation](./stats-aggregation.md) |
| 운동 라이브러리 | S-02, S-03, S-04 | [exercise-library-screen](./exercise-library-screen.md), [exercise-form-detail](./exercise-form-detail.md), [exercise-history-screen](./exercise-history-screen.md) |
| 루틴·홈 | S-01, S-05, S-06, S-07 | [home-screen](./home-screen.md), [routine-screens](./routine-screens.md), [weekly-plan-screen](./weekly-plan-screen.md), [routine-copy-delete-week-progress](./routine-copy-delete-week-progress.md) |
| 운동 세션 | S-08, S-09, S-10 | [workout-session-screen](./workout-session-screen.md), [rest-timer](./rest-timer.md), [workout-previous-record](./workout-previous-record.md), [workout-session-end-summary](./workout-session-end-summary.md), [workout-session-recovery](./workout-session-recovery.md) |
| 히스토리·통계 | S-11, S-12(보기), S-13 | [history-list-session-detail](./history-list-session-detail.md), [stats-screen](./stats-screen.md) |
| 체성분 | S-14, S-15 | [body-trend-screen](./body-trend-screen.md), [body-measurement-form](./body-measurement-form.md) |
| 설정·백업 | S-16 | [settings-screen](./settings-screen.md), [data-export](./data-export.md), [data-import](./data-import.md) |
| 검증 | E2E | [dev-environment](./dev-environment.md), [e2e-setup](./e2e-setup.md), [e2e-core-scenarios](./e2e-core-scenarios.md), 이 문서 5장 |

`src/app/routes.tsx`의 경로는 모두 실제 화면에 연결돼 있고, 자리 표시 화면은 남아 있지 않다.

## 2. 기능 상태

### 2.1 M 기능 (27개)

| 기능 | 상태 | 개발 명세 | 비고 |
| --- | --- | --- | --- |
| F-EX-01 기본 운동 목록 | 완료 | exercise-seed, exercise-library-screen | |
| F-EX-02 부위 필터 / F-EX-03 장비 필터 | 완료 | exercise-library-screen | |
| F-EX-05 사용자 정의 운동 추가 | 완료 | exercise-form-detail, exercise-repository | |
| F-EX-06 사용자 정의 운동 수정·삭제 | 완료 | exercise-form-detail | 삭제 실행 취소 포함 |
| F-EX-07 기록 유형 구분 | 완료 | exercise-form-detail | 참조가 있으면 잠금 |
| F-RT-01 루틴 생성 / F-RT-02 루틴 편집 | 완료 | routine-screens | |
| F-RT-04 요일별 루틴 배정 | 완료 | weekly-plan-screen | |
| F-WS-01·02 세션 시작(루틴, 빈 세션) | 완료 | workout-session-screen, home-screen | |
| F-WS-03 세트 기록 | 완료 | workout-session-screen | |
| F-WS-06 휴식 타이머 | 완료(웹) | rest-timer | Android 백그라운드 알림은 2단계 |
| F-WS-08 이전 기록 표시 | 완료 | workout-previous-record | |
| F-WS-10 세션 종료·요약 | 완료 | workout-session-end-summary | |
| F-WS-11 진행 중 세션 복구 | 완료 | workout-session-recovery | |
| F-ST-01 세션 히스토리 목록 | 완료 | history-list-session-detail | |
| F-ST-03 운동별 기록 히스토리 | 완료 | exercise-history-screen | |
| F-ST-04 볼륨 통계 / F-ST-05 1RM 추정 | 완료 | stats-aggregation, stats-screen, exercise-history-screen | |
| F-BM-01·02 체중·체성분 기록 | 완료 | body-measurement-form | |
| F-BM-03 추이 그래프 | 완료 | body-trend-screen | |
| F-BM-04 측정 기록 수정·삭제 | 완료 | body-measurement-form, body-trend-screen | |
| F-IO-01 JSON 내보내기 | 완료(웹) | data-export | AC-IO01-4 Android 공유는 부분 |
| F-IO-02 JSON 가져오기 | 완료 | data-import | 덮어쓰기만. 병합은 F-IO-05 |
| F-SE-01 화면 테마 선택 | 완료 | settings-screen, design-tokens-theme | AC-ST-13 첫 페인트 확인은 부분 |

화면 단위 M 항목인 홈 구성(S-01), 설정 화면(S-16), 공통 레이아웃·내비게이션, 앱 시작·DB 장애 처리도 모두 구현했다. 홈 HOME-AC-13의 이번 주 표시는 F-RT-05 작업(FP-83)에서 마쳤다.

### 2.2 S 기능 (10개)

| 기능 | 상태 | 현재 코드 |
| --- | --- | --- |
| F-WS-04 세트 추가·삭제 | 완료 | `+ 세트 추가`, 세트 번호 메뉴 `세트 삭제`(실행 취소). 밀어서 삭제는 없다 |
| F-EX-04 운동 이름 검색 | 일부 | 거르기 로직과 `?q=` 파라미터는 있으나 S-02에 검색 입력칸이 없다 |
| F-RT-03 루틴 복제·삭제 | 완료 | S-05 카드·S-06 헤더 `[...]`, `?copyFrom` 복제, 삭제 확인·실행 취소(routine-copy-delete-week-progress) |
| F-RT-05 주간 완료 현황·놓침 | 완료 | S-07 완료 요약·요일 상태, 홈 블록 ③ 요일 줄(routine-copy-delete-week-progress) |
| F-WS-07 휴식 ±15초 조절 | 미구현 | S-09에는 `건너뛰기`만 있다 |
| F-WS-12 지난 세션 수정·삭제 | 완료 | S-12 `[...]` 수정 모드(시각·세트 수정·추가·삭제), 세션 삭제·실행 취소(session-edit-delete) |
| F-ST-02 캘린더 보기 | 미구현 | S-11에 탭만 있고 "준비 중" 안내 |
| F-ST-06 부위별 빈도 | 미구현 | `muscleFrequency()`와 차트 컴포넌트는 있으나 화면에서 쓰지 않는다 |
| F-IO-03 CSV 내보내기 | 완료 | S-16 `CSV로 내보내기` 시트에서 운동 기록·체성분 중 하나를 골라 BOM 포함 CSV로 저장(csv-export) |
| F-IO-05 병합 가져오기 | 미구현 | `ImportMode`가 `'overwrite'`뿐. S-16에서 병합 선택을 숨겼다 |
| F-IO-03 CSV 내보내기 | 미구현 | S-16에서 버튼을 숨겼다 |
| F-IO-05 병합 가져오기 | 완료 (FP-88) | [가져오기 병합](./data-import-merge.md). 병합 E2E는 남음 |

운동 이미지·동작 애니메이션은 기준일(2026-12-09) 시점에 MVP 범위 밖이었으나 2026-12-10에 범위에 넣어 구현했다(F-EX-M, S 기능). 결과는 [ui-redesign-result](./ui-redesign-result.md) 4장에 있다.

C 기능(F-RT-06, F-WS-05, F-WS-09, F-ST-07, F-BM-05, F-IO-04)은 MVP 범위 밖이다. 데이터 필드는 v1 스키마에 있다(명세 인덱스 3.2절).

## 3. 명세와 달라진 점

각 개발 명세의 "정의서와 달라진 점"에서 동작·화면에 영향이 있는 것만 모았다. 세부 이유는 각 문서에 있다.

| 영역 | 달라진 점 | 문서 |
| --- | --- | --- |
| 앱 시작 | `BootEvent`에 `initializing`·`outdated`를 더했다. DB가 앱보다 새 버전인지를 저장된 버전과 비교해서도 판단한다(Dexie 4 대응). 스키마만 바뀌는 버전은 `upgrading`을 보내지 않는다 | app-lifecycle-boot |
| 운동 | S-03 헤더 제목은 `운동 상세`이고 운동 이름은 본문 h2. 잠금 조회 중에는 로딩 표시 없이 기록 유형 선택지만 비활성 | exercise-form-detail |
| 루틴 | 끌어 놓기를 라이브러리 없이 포인터 이벤트로 구현 | routine-screens |
| 홈 | 이번 주 요일 줄은 기호 대신 아이콘 + 글자. 오늘 블록 접근성 이름은 늘 `오늘 할 운동` | home-screen, routine-copy-delete-week-progress |
| 세션 | 세트 시간은 두 칸이 아니라 `mm:ss` 한 칸 `DurationInput`. 세트 삭제는 밀기 대신 메뉴 | workout-session-screen |
| 세션 | 지난 열을 `60 kg × 10`으로 쓴다(T6 예시는 `60 x 10`) | workout-previous-record |
| 휴식 타이머 | 종료 화면은 띄운 뒤 5초에 닫힌다. 다른 화면에서 0초가 될 때의 소리·토스트는 없다 | rest-timer |
| 세션 | RPE 줄(F-WS-04, T6 5.1절)은 길게 누르기 대신 세트 번호 메뉴 `RPE 입력`으로 연다. S-09에 `-15초`·`+15초`(F-WS-07)를 넣었다 | rpe-rest-adjust |
| 세션 복구 | 앱 복귀 때 복구 흐름을 다시 돌리지 않는다(휴식 끝 안내와 겹침). 홈 탭 점 배지는 장식 | workout-session-recovery |
| 세션 요약 | 기존 `sessionSummary()`를 다시 쓰고, 집계 대상 세트가 없는 운동은 운동별 줄에서 뺀다 | workout-session-end-summary |
| 통계 | 운동 선택은 네이티브 `select`. 불러오기 실패는 카드별이 아니라 화면 하나로 보인다 | stats-screen |
| 차트 | 색을 `hsl(var())`가 아니라 `var(--chart-n)`로 쓴다 | chart-components |
| 체성분 | 측정일은 shadcn Calendar 대신 `<input type="date">`. 저장 성공 토스트는 덮어쓸 때만 | body-measurement-form |
| 체성분 | `composition` 요약은 계열마다 최근 값과 날짜를 따로 보인다. md 이상에서 선 끝 라벨 대신 범례 | body-trend-screen |
| 가져오기 | settings `id`가 `SETTINGS_ID`와 다르면 무결성 오류. 레코드 오류가 있으면 파일 내부 규칙 검사를 건너뛴다. 필드 라벨 사전(`domain/backup/fieldLabels.ts`) 추가 | data-import |
| 설정 | 병합 선택 숨김. 화면을 떠날 때 기다리던 설정 값을 바로 저장. 오픈소스 라이선스는 주요 의존성 10개를 손으로 적었다 | settings-screen |
| 접근성 | 보이는 글자와 다른 `aria-label` 4곳을 보이는 글자 + 화면 밖 안내로 바꿨다. 채운 버튼 hover 반투명 면을 없앴다 | [점검 결과](../4.issue/a11y-responsive-review.md) 2장 |

## 4. 완료가 아닌 완료 조건

| 문서 | 완료 조건 | 상태 |
| --- | --- | --- |
| e2e-setup, e2e-core-scenarios | CI e2e 잡 통과 | 확인 필요. 로컬에서 `CI=1` 조건으로 통과. GitHub Actions 실행은 머지 후 |
| home-screen | HOME-AC-13 오늘 이미 완료 | 완료. 이번 주 표시는 routine-copy-delete-week-progress |
| settings-screen | AC-ST-13 새로고침해도 다크 | 부분. 첫 페인트 확인이 남음 |
| settings-screen | AC-ST-19 Android 스플래시 | 범위 밖(2단계) |
| data-export | AC-IO01-4 Android 공유 | 부분(2단계) |
| rest-timer | Android 백그라운드 알림·권한 거부(T6 4.4.7절 #4~#6) | 해당 없음(웹 단계) |

## 5. 반응형·접근성 점검 (FP-90)

| 완료 조건 | 상태 | 확인 |
| --- | --- | --- |
| 주요 화면 axe 점검에서 serious·critical 위반이 0건이다 | 완료 | `e2e/a11y.spec.ts`. S-01~S-16 화면 16개와 S-08 종료 확인 다이얼로그, 홈 진행 중 배너를 라이트·다크 × Desktop·360px에서 점검 |
| 360px 폭에서 모든 탭 루트 화면에 가로 스크롤이 없다 | 완료 | 같은 파일. 탭 루트 5개를 빈 상태와 데이터가 있는 상태에서 확인하고, 그 밖의 점검 화면도 같이 본다 |
| docs/3.specification에 MVP 개발 완료 요약 문서가 있다 | 완료 | 이 문서 |
| README 6.7절의 I-13·I-17 처리 상태가 '완료'다 | 완료 | [명세 인덱스](../2.feature/mvp-spec/README.md) 6.2·6.3·6.7절. T3 2.2·7.3·7.5·8.4절, IA 5.3절 수정 |

- 점검 방법과 발견한 문제, 보류한 3건은 [반응형·접근성 점검 결과](../4.issue/a11y-responsive-review.md)에 있다.
- 시안 검수 체크리스트 D(Primary 1개)도 같은 E2E가 화면마다 확인한다. B(형식)는 `format.ts` 단위 테스트와 시나리오 E2E로, E(토큰 밖 색)는 코드 검색으로 확인했다.
- 로컬(Windows) `CI=1 pnpm e2e` 28개 통과(a11y 8개 포함, 2.6분). `pnpm lint`·`typecheck`·`test`(1,390개)·`build` 통과.

## 6. 남은 일

### 6.1 기능

- S 기능 5개: F-EX-04 검색 입력칸, F-WS-07, F-ST-02, F-ST-06, F-IO-05(병합 E2E 포함). 2.2절 표 참고.
- 휴식 종료를 다른 화면에서 알리기(토스트·소리)와 알림 권한 요청 `ensureRestNotificationPermission` (rest-timer, platform-layer)
- 차트 모바일 탭 고정 툴팁 (chart-components, stats-screen, exercise-history-screen)
- 시간 입력을 두 칸으로 나눌지 결정 (workout-session-screen)

### 6.2 기반·품질

- GitHub Actions e2e 잡 첫 실행 확인, [CI lockfile 이슈](../4.issue/ci-missing-pnpm-lockfile.md) 4·5번 단계. `format:check`가 여러 파일에서 실패한다(설치된 prettier 버전과 기존 코드 형식이 다름)
- ~~Pretendard 글꼴 self-host~~ 완료(FP-99, [ui-tokens-v2](./ui-tokens-v2.md)). [이슈](../4.issue/pretendard-font-self-host.md)는 닫을 수 있다
- 앱 복귀 때 `refreshSystemTheme()` 호출 연결 (design-tokens-theme)
- Repository 쓰기에 `withReconnect` 적용 (app-lifecycle-boot)
- 안전 영역 `--fp-safe-*`를 `PlatformProvider`가 채우기 (app-shell, platform-layer)
- Recharts가 든 청크가 500 kB를 넘는다. 라우트 코드 분할 (exercise-history-screen)
- 오픈소스 라이선스 목록 자동 생성, AC-ST-13 첫 페인트 확인 (settings-screen)
- 보류한 토큰 밖 hover·장식 색 3건, 터치 대상 크기 측정, 화면 읽기 프로그램 직접 확인 ([점검 결과](../4.issue/a11y-responsive-review.md) 4장)

### 6.3 2단계(Android)로 넘기는 것

Android 공유(AC-IO01-4), 네이티브 스플래시·테마(AC-ST-14·15·19), 백그라운드 휴식 알림, `visibilitychange` 저장, 알림으로 열었을 때 이미 끝난 세션 처리, 실기기 끌기·터치와 360px 배치 확인. 출처는 각 개발 명세의 "남은 일"이다.

### 6.4 낡은 "남은 일" 문구

여러 개발 명세에 "node_modules가 없어 테스트를 돌리지 못했다"는 문구가 남아 있다. 지금은 lockfile이 커밋돼 있고 검증 명령 네 개가 통과하므로 낡은 문구다(ci-missing-pnpm-lockfile 5장). app-shell의 ActiveSessionBar·Toaster, app-lifecycle-boot의 내보내기·시드·복구 연결, exercise-repository의 실행 취소처럼 뒤 작업에서 이미 끝난 항목도 있다. 각 문서를 다음에 고칠 때 지운다.
