# S-05 루틴 목록과 S-06 루틴 생성·편집 (F-RT-01·02)

- 작업: FP-62 (상위: FP-39 루틴·주간 계획·홈)
- 작성일: 2026-12-08
- 기준 문서: [루틴·주간 계획·홈 명세](../2.feature/mvp-spec/routine-plan-home.md)(T5) 2.1·2.2절, 3~4장, [공통 UI·IA·내비게이션 명세](../1.architectur/mvp-design/ia-navigation.md)(IA) 2.2·2.4절, 3.1절

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/app/pages/routines/RoutineListPage.tsx` | S-05 `/routines`. 바로가기(주간 계획, 라이브러리), 루틴 카드, 빈·로딩·오류 상태, 하단 고정 `새 루틴` |
| `src/app/pages/routines/RoutineEditorPage.tsx` | S-06 `/routines/new`, `/routines/:routineId/edit`. 폼, 선택 모드 `<Outlet context>`, 저장, 이동 확인 |
| `src/app/pages/routines/RoutineItemCard.tsx` | 운동 항목 1개: 핸들·이름·`[...]`, `장비, 기록 유형`, 기록 유형별 목표값 칸 |
| `src/app/pages/routines/ReorderHandle.tsx` | 순서 변경 핸들. 마우스 끌기, 터치 250ms 길게 눌러 끌기, 키보드(Space·↑↓·Esc) |
| `src/app/pages/routines/ItemMenu.tsx` | 항목 `[...]` 메뉴(`위로 이동`, `아래로 이동`, `삭제`). 바깥 누름·ESC로 닫힘, ↑↓ 포커스 이동 |
| `src/app/pages/routines/routineEditorTexts.ts` | S-06 화면 문구 |
| `src/domain/routineFormat.ts` | 목표값 한 줄 요약, `운동 N개, M세트`, `매주 월, 목`/`배정 없음`, 목적격 조사(`을`/`를`) |
| `src/domain/schemas/routineForm.ts` | 폼 Zod 스키마와 문구, 새 항목 기본값, 저장 루틴 → 폼 값, 폼 항목 → `RoutineExerciseInput` |
| `src/state/useRoutineList.ts` | `useLiveQuery`로 루틴 목록 + 항목 수·세트 합·배정 요일 구독. 실패하면 `{ status: 'error' }` |
| `src/state/repositoriesContext.ts` | `AppRepositories`에 `routines`, `weeklyPlans` 추가. `runtime.ts`, `createTestRepositories()`도 함께 바꿨다 |
| `src/app/routes.tsx` | `/routines` → `RoutineListPage`, `/routines/new`·`/routines/:routineId/edit` → `RoutineEditorPage`(자식 `exercises`는 그대로 선택 모드 S-02) |

## 2. 동작

### 2.1 S-05

| 항목 | 구현 |
| --- | --- |
| 카드 | 이름, `운동 N개, M세트`(0개면 `운동 0개`), `매주 월, 목`(표시 순서 월~일) 또는 `배정 없음`. 카드 전체가 `/routines/:id/edit` 링크. 순서는 Repository `list()`의 `updatedAt` 최신순 |
| 빈 상태 | `EmptyState(empty)` "아직 루틴이 없어요" + `루틴 만들기`(→ `/routines/new`). 하단 `새 루틴`은 숨기고 바로가기는 유지 |
| 로딩·오류 | `LoadingRegion` + 카드 스켈레톤 3개. 조회 실패는 `EmptyState(error)` + `다시 시도`(다시 구독) |
| 새 루틴 | 화면 하단 sticky. 모바일은 탭 바 위(`bottom: 3.5rem + 안전 영역`), PC(lg)는 맨 아래 |
| 갱신 | 다른 곳에서 루틴·항목·배정이 바뀌면 `useLiveQuery`로 다시 그린다 |

### 2.2 S-06

| 항목 | 구현 |
| --- | --- |
| 폼 | `useForm` + `zodResolver(routineFormSchema)`, `mode: 'onTouched'`(이름 칸 blur·저장 때 검사). 항목은 `useFieldArray('items')`. 항목 값에 운동 이름·장비·기록 유형을 함께 들고 다닌다(표시용) |
| 생성·편집 | 생성은 빈 폼에 이름 칸 자동 포커스. 편집은 `getWithExercises()`와 항목 운동(`includeDeleted`)을 한 번 읽어 `reset()`. 루틴이 없거나 삭제됐으면 정보 토스트 "삭제된 루틴이에요" + `/routines` replace |
| 목표값 칸 | `WEIGHT_REPS`: 세트·횟수·중량(빈 칸 허용, placeholder `비우면 세션에서 입력`). `REPS_ONLY`: 세트·횟수. `DURATION`: 세트·시간(`DurationInput` + `DURATION_PRESETS.targetDuration`, 5초~60분). 세트 1~20, 횟수 1~100, 중량 0~1000(2.5 단위, 소수 2자리). 스테퍼 접근성 이름은 `벤치프레스 세트`처럼 운동 이름을 붙인다 |
| 요약 | 폼의 현재 값으로 `운동 N개, M세트`를 다시 계산한다 |
| 운동 추가 | `운동 추가` 링크 → 자식 라우트 `exercises`(선택 모드). `excludedIds`에 폼의 운동을 넘겨 `추가됨`으로 막는다. 고른 순서대로 4.2절 기본값으로 끝에 붙이고 첫 추가 항목으로 스크롤한다. 부모 화면이 언마운트되지 않아 입력 값이 남는다 |
| 삭제 | 메뉴 `삭제` → 폼에서 바로 빼고 `<운동>을/를 뺐어요` + `실행 취소`(5초). 실행 취소는 같은 위치에 같은 값(기존 항목 id 포함)으로 되돌린다. 그 사이 같은 운동을 다시 넣었으면 되돌리지 않는다 |
| 순서 변경 | 메뉴 `위로 이동`/`아래로 이동`(맨 위·맨 아래에서 비활성). 핸들: 마우스는 바로, 터치는 250ms 눌러 들고(그 전에 8px 넘게 움직이면 스크롤로 보고 취소), 포인터 위치보다 위에 있는 항목 수로 놓일 자리를 정해 바로 옮긴다. 키보드는 Space 들기 → ↑/↓ → Space 놓기, Esc는 처음 자리로. 이동·놓기 뒤 `aria-live="polite"`로 "벤치프레스, 3개 중 2번째". 운동이 1개면 핸들·이동 메뉴 비활성 |
| 저장 | Zod 검증 실패 시 이름 오류면 이름 칸, 운동 0개면 `운동 추가`로 포커스. 통과하면 `RoutineRepository.save()`에 기록 유형에 쓰지 않는 목표 필드를 null로 맞춰 넘긴다. 저장 중 `BusyButton`으로 비활성. 성공하면 헤더 뒤로와 같은 규칙으로 이전 화면(기록 없으면 `/routines` replace), 토스트 없음 |
| 저장 실패 | `RoutineNotFoundError` → 오류 토스트 "삭제된 루틴이라 저장하지 못했어요" + `/routines` replace. 그 밖은 `notifySaveFailure`(도메인 오류는 문구 그대로, 용량 부족은 `설정으로`, 알 수 없는 오류는 `다시 시도`). 입력 값은 유지한다 |
| 삭제된 운동 | 운동 목록을 구독해 폼 안 운동이 다른 곳에서 삭제되면 정보 줄에 `! 삭제된 운동`을 표시한다. 저장하면 Repository의 "삭제된 운동이 있어요. 빼고 저장해 주세요." 토스트 |
| 이동 확인 | `useUnsavedChangesBlocker(isDirty)` + `DiscardChangesDialog`. 폼 아래 경로(선택 모드)는 막지 않는다. 저장 성공·루틴 삭제로 떠날 때는 확인을 끈 뒤 이동한다. 변경이 있는 동안 `beforeunload`에서 `preventDefault()`로 브라우저 기본 경고 |

## 3. 정의서와 다른 점

- S-05 카드 `[...]`(편집·복제·삭제)와 S-06 편집 헤더 `[...]`(복제·삭제), `?copyFrom` 복제는 F-RT-03 작업(S18)에서 넣는다. 지금 카드는 누르면 편집으로만 간다.
- 끌어 놓기는 라이브러리 없이 포인터 이벤트로 만들었다. 항목이 옮겨질 때 DOM 노드가 다시 붙으면서 포인터 캡처와 포커스가 풀리므로, 끄는 동안은 `window`에서 포인터를 받고 키보드 이동 뒤에는 핸들에 포커스를 되돌린다.
- 운동 삭제 표시(`! 삭제된 운동`)는 저장 실패 뒤가 아니라 삭제를 감지한 즉시 보인다.
- 메모 칸은 공통 Textarea 컴포넌트가 없어 `textarea`에 Input과 같은 클래스를 썼다.

## 4. 테스트

| 파일 | 확인 |
| --- | --- |
| `src/app/pages/routines/RoutineEditorPage.test.tsx` | RT01-AC-01~08, RT02-AC-01(키보드·마우스 끌기)~05. 선택 모드 다녀온 뒤 이름·메모·목표값 유지, Esc 취소, 운동 1개일 때 비활성, 변경 없으면 묻지 않음, 편집 화면 초기값, 없는 루틴 진입, 편집 중 루틴 삭제 후 저장, 편집 중 운동 삭제 표시와 저장 오류 |
| `src/app/pages/routines/RoutineListPage.test.tsx` | 빈 상태·`새 루틴` 숨김·바로가기, 카드 요약·배정 요일·최신순·편집 링크, 다른 곳의 변경 반영 |
| `src/domain/routineFormat.test.ts` | 목표값 요약 4형식, 루틴 요약, 배정 요일 순서, 목적격 조사 |
| `src/domain/schemas/routineForm.test.ts` | 새 항목 기본값, 이름·항목 수·시간 범위·필수 값 오류, 저장 입력의 null 맞춤 |

- 화면 테스트는 기본 운동 141개 대신 필요한 4개(바벨 벤치프레스, 풀업, 플랭크, 바벨 로우)만 넣는다. 선택 모드 목록이 작아 `findBy*`로 기다려도 느려지지 않는다.
- `ExerciseLibrary.test.tsx`의 결과 머리줄 찾기를 `[data-screen="S-02"]` 안으로 좁혔다. 선택 모드 아래의 S-06에도 `aria-live` 영역이 생겼기 때문이다. 앱 라우트 선택 모드 확인은 없는 루틴(`/routines/r-1/edit`) 대신 `/routines/new`에서 한다(없는 루틴은 이제 `/routines`로 바뀐다).
- RT02-AC-06(지난 세션 보존)은 세션 시작(F-WS-01)이 아직 없어 화면 테스트를 두지 않았다. S-06은 세션을 건드리지 않고, 목표값을 세트로 복사하는 규칙은 세션 시작 작업에서 확인한다.

## 5. 남은 확인 사항

- `pnpm lint`, `pnpm typecheck`, `pnpm test`(60파일 874건), `pnpm build`를 직접 돌려 통과를 확인했다.
- jsdom은 레이아웃을 계산하지 않아 끌기 테스트는 `getBoundingClientRect`를 항목당 100px로 흉내 냈다. 실제 기기에서 터치 길게 누르기·스크롤 충돌, 하단 고정 버튼 위치 확인이 필요하다.

## UI 개선 (FP-105)

기능·라우트는 그대로 두고 시각만 바꿨다. 근거는 [ui-redesign.md](../5.improvements/ui-redesign.md) 5.2절이다.

- S-05: 루틴 카드를 테두리 대신 `card` 면(반경 16px)으로 바꾸고, 운동·세트 수를 한 단계 굵게 올렸다. 바로가기 버튼은 `secondary`로 낮췄다.
- S-06: `RoutineItemCard`의 테두리를 면으로 바꿨다.
- 보류: 부위 색 점(최대 3개)은 `RoutineSummary`에 부위 정보가 없어 상태 훅 변경이 필요하므로 뺐다. 편집 카드의 접힘/펼침, 하단 고정 `저장`, 라이브러리 진입 아이콘도 구조 변경이라 후속으로 남긴다.
