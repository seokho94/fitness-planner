# S-02 운동 라이브러리 화면과 부위·장비 필터

- 작업: FP-59 (상위: FP-38 운동 라이브러리)
- 작성일: 2026-12-08
- 기준 문서: [운동 라이브러리 명세](../2.feature/mvp-spec/exercise-library.md)(T3) 2.1~2.4절, 3~5장, [공통 UI·IA·내비게이션 명세](../1.architectur/mvp-design/ia-navigation.md)(IA) 2.2·2.5절

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/app/pages/exercises/ExerciseLibrary.tsx` | `ExerciseLibrary` (`mode='browse' \| 'select'`). 필터 칩, 결과 머리줄, 목록, 빈·오류·로딩 상태, 선택 모드 하단 `N개 추가` |
| `src/app/pages/exercises/ExerciseLibraryPage.tsx` | `ExerciseLibraryPage`(둘러보기 `/exercises`, 헤더 `[+]` → `/exercises/new`), `ExercisePickerRoute`(선택 모드, `useOutletContext`로 `onPick`·`excludedIds`를 받는다) |
| `src/app/pages/exercises/exerciseFilter.ts` | `muscle`·`equipment`·`q` 파라미터 읽기·정규화·쓰기, 메모리 거르기, 빈 결과 설명 문구 |
| `src/domain/labels.ts` | 부위·장비·기록 유형 표시 이름(T3 2.1절). `ui/charts/format.ts`의 `MUSCLE_LABELS`는 여기서 다시 내보낸다 |
| `src/state/repositoriesContext.ts`, `useRepositories.ts` | 화면이 Repository를 받는 context. 앱은 `runtime.repositories`, 테스트는 `createTestRepositories()` |
| `src/state/useExerciseList.ts` | `useLiveQuery`로 살아 있는 운동 전체를 구독. 실패하면 렌더 중 던지지 않고 `{ status: 'error' }`, `retry()`로 다시 구독 |
| `src/ui/components/common/FilterChipGroup.tsx` | `description` prop 추가(그룹 아래 도움말, `aria-describedby` 연결) |

## 2. 동작

| 항목 | 구현 |
| --- | --- |
| 목록 | 이름 가나다순(Repository `list()`). 1줄 이름(말줄임), 2줄 `주 부위 / 장비`. `REPS_ONLY`·`DURATION`은 `/ 횟수만`·`/ 시간`, 사용자 정의 운동은 `/ 내 운동`(`UserRound` 아이콘) |
| 필터 | 부위 13개·장비 8개 `FilterChipGroup type='multiple' allLabel='전체'`. 주 부위만 보고, 그룹 안 OR·그룹 사이 AND. 검색어 `q`와도 AND로 거른다(검색은 [운동 이름 검색](exercise-search.md)) |
| URL | 칩을 누르면 `navigate({ search }, { replace: true })`. 쉼표는 `%2C`로 바꾸지 않고 `?muscle=CHEST,BACK`으로 쓴다. 모두 고르면 파라미터를 지운다 |
| 잘못된 파라미터 | 모르는 값·소문자는 버리고 중복 제거·표 순서 정렬. 값이 바뀌면 URL을 replace로 고친다. 토스트 없음 |
| 필터 초기화 | 조건이 있고 결과가 1개 이상이면 결과 머리줄에 보인다. 빈 결과에서는 `EmptyState`의 버튼만 보인다. `muscle`·`equipment`·`q`를 모두 지운다 |
| 빈 결과 | `EmptyState(no-results)` "조건에 맞는 운동이 없어요", 설명 "가슴 / 케틀벨 조건을 바꿔 보세요"(30자를 넘으면 "선택한 조건을 바꿔 보세요") |
| 로딩 | `LoadingRegion` + 행 모양 스켈레톤 6줄, 머리줄 "운동 –개" |
| 오류 | 조회 실패 또는 기본 운동이 0개면 `EmptyState(error)` + `다시 시도`. 다시 시도는 `ensureSeed()` 후 다시 구독한다. 필터 칩은 그대로 보인다 |
| 선택 모드 | 행 전체가 체크박스 라벨. 선택 순서대로 모으고, 필터를 바꿔도 유지한다. 머리줄 "운동 N개 / M개 선택됨"(M은 안 보이는 선택 포함, 삭제된 운동 제외). `excludedIds`는 비활성 + "추가됨". 하단 sticky Primary 버튼 `M개 추가`(0개면 비활성 "운동을 선택하세요") → `onPick(ids)` 후 헤더 뒤로와 같은 규칙으로 부모에 돌아간다 |
| 그룹 라벨 | 선택이 있으면 "부위 2"처럼 개수를 붙인다 |
| 360px | 그룹 라벨 열은 고정 폭, 칩 열은 `minmax(0, 1fr)` 안에서만 가로 스크롤. 행은 `min-w-0`, 이름·보조 줄은 `truncate` |

## 3. 정의서와 다른 점

- 그룹 라벨의 선택 개수("부위 2")는 T3 4.2절이 "선택 칩이 가로 스크롤 바깥에 있을 때"로 정했지만, 스크롤 위치를 재지 않고 선택이 있으면 늘 보인다.
- `ExercisePickerContext`에 `excludedIds?`를 더했다. 지금 부모(`PickerHostPage` 자리 표시)는 넘기지 않는다. S-06·S-08 작업에서 채운다.

## 4. 테스트

| 파일 | 확인 |
| --- | --- |
| `src/app/pages/exercises/ExerciseLibrary.test.tsx` | AC-EX01-01·04·05·06, AC-EX02-01~06, AC-EX03-01~05. `?muscle=CHEST,BACK` 직접 진입(새로고침) 유지, `?muscle=FOO` 무시, 선택 3개 → `3개 추가` → 콜백이 고른 순서대로 id 3개, 확정 전 삭제된 선택 제외, 시드 없음·조회 실패 → 다시 시도, `useLiveQuery` 갱신, S-03·S-04 이동, 360px 클래스 확인 |
| `src/app/pages/exercises/exerciseFilter.test.ts` | 파라미터 정규화·쓰기, 거르기, 빈 결과 문구 |
| `src/state/useExerciseList.test.tsx` | 훅만 그려 다른 경로의 `save()`·`remove()`가 구독 결과에 반영되는지(빈 DB, 시드 DB) |

- 141행 화면에서 `findByText`로 갱신을 기다리면, 실패할 때마다 문서 전체를 찍는 비용 때문에 이벤트 루프가 막혀 갱신이 화면에 닿지 못한다. 화면 테스트는 결과 머리줄 텍스트만 비교하는 `findCount`로 기다리고, DB 갱신을 기다리는 테스트는 `?muscle=SHOULDERS`처럼 결과가 작은 화면에서 확인한다.
| `src/ui/components/common/FilterChipGroup.test.tsx` | `description` 연결 |

- AC-EX01-01~03 중 시드 넣기(저장·멱등·빠진 것만)는 FP-57 `ensureSeed.test.ts`가 확인한다. 이 작업은 화면의 개수·정렬만 확인한다.

## 5. 남은 확인 사항

- `npm test`(54파일 797건), `npm run lint`, `npm run build`(tsc 포함)를 직접 돌려 통과를 확인했다.
- jsdom은 레이아웃을 계산하지 않아 360px 가로 스크롤 없음은 클래스·인라인 폭으로만 확인했다. 실제 브라우저 360px 확인이 필요하다.
- 검색 입력칸(F-EX-04)은 FP-82에서 넣었다([운동 이름 검색](exercise-search.md)).

- 운동 미디어 적용: [exercise-media-screen.md](exercise-media-screen.md)
