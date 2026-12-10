# S-04 운동 추가·편집, S-03 정보 영역, 기록 유형 선택

- 작업: FP-60 (상위: FP-38 운동 라이브러리)
- 작성일: 2026-12-08
- 기준 문서: [운동 라이브러리 명세](../2.feature/mvp-spec/exercise-library.md)(T3) 2.2절, 6~8장, [공통 UI·IA·내비게이션 명세](../1.architectur/mvp-design/ia-navigation.md)(IA) 2.1·2.4·3.3·3.5·5.5절

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/app/pages/exercises/ExerciseFormPage.tsx` | S-04. `/exercises/new`는 추가, `/exercises/:exerciseId/edit`는 운동을 한 번 읽어 편집 폼을 연다. React Hook Form + `zodResolver(ExerciseFormSchema)` |
| `src/app/pages/exercises/ExerciseDetailPage.tsx` | S-03 정보 영역. `useExercise`로 구독하고, 사용자 정의 운동이면 헤더 `[...]`에 편집·삭제 |
| `src/app/pages/exercises/useExerciseDelete.tsx` | 삭제 흐름: 사용 현황 조회 → 진행 중 세션이면 토스트, 아니면 `ConfirmDialog` → `remove()` → `실행 취소` 토스트 → `restore()` |
| `src/app/pages/exercises/ExerciseMoreMenu.tsx` | 헤더 더보기 메뉴(DropdownMenu). S-03은 편집·삭제, S-04 편집은 삭제만 |
| `src/app/pages/exercises/exerciseTexts.ts` | 화면 문구, 기록 유형 설명(T3 8.2절), 삭제 확인 설명 조립(7.4.2절), 을/를 조사 |
| `src/domain/schemas/exerciseForm.ts` | `ExerciseFormSchema`, 오류 문구, `exerciseNameError()`. 통과하면 이름을 가공한 저장 입력을 돌려준다 |
| `src/state/useExercise.ts` | 운동 하나를 `useLiveQuery`로 구독(삭제된 운동 포함) |
| `src/data/repositories/exerciseRepository.ts`, `src/data/dexie/exerciseRepository.ts` | `restore(id, deletedAt)`, `getUsage(id)` 추가 |
| `src/ui/components/ui/radio-group.tsx`, `dropdown-menu.tsx` | shadcn/ui RadioGroup, DropdownMenu(쓰는 부분만) |
| `src/app/routes.tsx` | S-03·S-04 자리 표시를 실제 화면으로 바꿨다 |

## 2. 동작

### 2.1 S-04 폼

| 항목 | 구현 |
| --- | --- |
| 이름 | 카운터 `N/50`(가공한 이름의 코드 포인트 수, 넘치면 빨간색). 자르지 않는다. 추가 화면은 자동 포커스 |
| 이름 검사 | blur: 공백만이면 "운동 이름을 입력해 주세요", 아니면 300ms 뒤 `list()`로 중복 확인(자기 자신 제외). 조회 실패는 넘어간다. 저장: Zod 검사 후 Repository의 `DuplicateExerciseNameError`를 이름 필드 오류로 보이고 이름 칸에 포커스 |
| 오류 지우기 | 이름을 고치면 이름 오류를 지운다. 저장을 한 번 누른 뒤에는 RHF가 값이 바뀔 때마다 다시 검사한다(`reValidateMode: 'onChange'`) |
| 첫 오류 포커스 | 칩 그룹은 Controller `field.ref`에 "그룹 안 첫 활성 칩에 포커스"하는 객체를 넘겨 RHF가 첫 오류 필드로 포커스하게 했다 |
| 주 부위 | 단일 칩. 고르면 보조 부위에서 같은 부위를 빼고 "주 부위와 같은 보조 부위를 뺐어요"를 3초 보인다 |
| 보조 부위 | 다중 칩. 주 부위 칩은 비활성, 5개를 고르면 나머지를 비활성으로 하고 "보조 부위는 최대 5개까지 고를 수 있어요" |
| 유산소 제안 | 추가 화면에서 기록 유형을 직접 고른 적이 없을 때 주 부위 "유산소"를 고르면 `DURATION`으로 바꾸고 안내를 3초(`aria-live="polite"`) |
| 기록 유형 | RadioGroup 카드 3개, 설명·예시 문구, `REPS_ONLY` 아래 가중 맨몸 운동 안내, 그 아래 "거리는 기록하지 않아요." |
| 잠금 | 편집 화면은 `isTrackingTypeLocked()` 결과가 오기 전까지 비활성. 잠기면 자물쇠 + T1 4.3절 문구(`aria-describedby`), 설명은 접는다. 조회 실패는 잠긴 것으로 두고 "기록 유형을 바꿀 수 있는지 확인하지 못했어요" + `다시 시도` |
| 저장 중 잠김 | `TrackingTypeLockedError`면 잠김 안내를 띄우고 유형만 저장된 값으로 되돌린다. 다른 변경은 남는다 |
| 주 부위 안내 | 편집 화면에서 살아 있는 세트가 있으면 "주 부위를 바꾸면 지난 기록의 부위별 통계도 함께 바뀌어요" |
| 저장 후 | 헤더 뒤로와 같은 규칙(기록이 있으면 `navigate(-1)`, 없으면 부모로 replace). 추가는 "'X'를 추가했어요 [보기]" 토스트. 편집은 토스트 없음. 바뀐 값이 없으면 Repository가 쓰지 않는다 |
| 저장 실패 | 이미 삭제된 운동이면 "이미 삭제된 운동이에요" 후 `/exercises`로 replace. 그 밖은 `notifySaveFailure`(다시 시도·설정으로) |
| 변경 확인 | `useUnsavedChangesBlocker` + `DiscardChangesDialog`. 브라우저 닫기·새로고침은 `beforeunload`. 저장·삭제 뒤 이동은 막기 조건을 푼 다음 Effect에서 이동해 확인을 건너뛴다 |
| 경로 검사 | 편집 경로에서 운동이 없으면 `/exercises`로 replace + "운동을 찾을 수 없어요", 기본 운동·삭제된 운동이면 S-03으로 replace |

### 2.2 S-03 정보 영역

| 항목 | 구현 |
| --- | --- |
| 정보 | 이름(h2), "내 운동"·"삭제된 운동" 표시, 주 부위·보조 부위·장비·기록 유형 |
| 메뉴 | 살아 있는 사용자 정의 운동만 `[...]`(편집·삭제). 기본 운동·삭제된 운동은 메뉴가 없다 |
| 없는 운동 | `/exercises`로 replace + "운동을 찾을 수 없어요" |

### 2.3 삭제와 실행 취소

| 항목 | 구현 |
| --- | --- |
| 삭제 누름 | `getUsage()` → 진행 중 세션에서 쓰면 다이얼로그 없이 "진행 중인 세션에서 쓰고 있어 삭제할 수 없어요 [세션으로]" |
| 확인 다이얼로그 | 제목 "'X'를 삭제할까요?", 설명은 T3 7.4.2절 조각(루틴 이름 2개까지 + "외 N개", 완료 세트 수). 다이얼로그를 연 뒤 `ExerciseInUseError`면 다이얼로그 안에 같은 문구 |
| 삭제 후 | `/exercises`로 replace, "'X'를 삭제했어요 [실행 취소]"(5초) |
| 실행 취소 | `restore(id, deletedAt)`: 같은 `deletedAt`의 RoutineExercise를 되살려 삭제 전 `orderIndex` 자리에 끼우고 뒤 항목을 민다. 지워진 루틴의 항목, 그 루틴에 같은 운동이 이미 있는 경우는 두고 간다. 이름이 겹치면 "같은 이름의 운동이 있어 되돌리지 못했어요", 그 밖의 실패는 "되돌리지 못했어요 [다시 시도]" |

## 3. 정의서와 다른 점

- S-03 헤더 제목은 라우트 제목 "운동 상세"를 그대로 두고 운동 이름은 본문 h2로 보인다.
- 삭제 확인 전 사용 현황 조회가 실패하면 "운동 사용 현황을 불러오지 못했어요 [다시 시도]" 토스트를 띄운다. T3에 정한 처리가 없어 더했다.
- 잠금 조회 중에는 로딩 표시 없이 선택지만 비활성으로 둔다(T3 8.7절은 100ms 넘으면 로딩 표시를 허용).
- 진행 중 세션 확인, 삭제 확인 문구, 주 부위 안내에 쓰려고 `ExerciseRepository.getUsage()`를 더했다. 완료 세트 수는 살아 있고 `isCompleted`인 세트만 센다.
- AC-EX06-01의 루틴 편집·히스토리 화면은 아직 없어 S-02·S-03에서만 새 이름을 확인했다.

## 4. 테스트

| 파일 | 확인 |
| --- | --- |
| `src/app/pages/exercises/ExerciseForm.test.tsx` | AC-EX05-01~07, AC-EX06-01·02·07, AC-EX07-01~06·08·09. 저장 시 중복 필드 오류, 추가 후 S-02 목록·토스트 `보기`, 보조 부위 5개 제한, 변경 확인 다이얼로그(취소·버리기·변경 없음), 저장 중 잠김, 잠금 조회 실패와 다시 시도, 없는·삭제된 운동 편집 경로, 편집 화면 메뉴 삭제 |
| `src/app/pages/exercises/ExerciseDetail.test.tsx` | 정보 영역, AC-EX06-03~07, 실행 취소 이름 충돌, 다이얼로그를 연 뒤 진행 중 세션, 삭제된 운동 읽기 전용, 없는 운동 |
| `src/app/pages/exercises/exerciseTexts.test.ts` | 을/를, 삭제 확인 설명 조각 |
| `src/domain/schemas/exerciseForm.test.ts` | 폼 스키마 필수·길이(코드 포인트)·보조 부위 규칙, 이름 가공 |
| `src/data/dexie/exerciseRepository.test.ts` | `restore()`(자리 복원, 이전 삭제·지워진 루틴 제외, 이름 충돌, 없음), `getUsage()` |

- AC-EX07-07(Repository 우회 방지)은 기존 `exerciseRepository.test.ts`의 기록 유형 잠금 시험이 확인한다.
- 화면 테스트는 시드 141개 대신 필요한 기본 운동 몇 개만 넣는다(`exerciseTestUtils.tsx`). S-02가 작은 목록이라 `useLiveQuery` 갱신을 바로 기다릴 수 있다.

## 5. 남은 확인 사항

- `npm test`(58파일 851건), `npm run lint`, `npm run build`(tsc 포함)를 직접 돌려 통과를 확인했다.
- 테스트에서 단일 선택 칩 그룹(`FilterChipGroup type='single'`)은 role이 `group`이 아니라서 `aria-label`로 찾는다. jsdom에 없는 `ResizeObserver`는 `src/test/setup.ts`에서 빈 구현으로 채운다.
- S-03의 추이·기록 영역은 통계 작업(S12)에서 더한다.
- 실제 브라우저에서 DropdownMenu·RadioGroup 카드의 360px 배치를 확인해야 한다.

- 운동 미디어 적용: [exercise-media-screen.md](exercise-media-screen.md)
