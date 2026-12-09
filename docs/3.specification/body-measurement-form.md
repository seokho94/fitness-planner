# S-15 체성분 입력·수정·삭제

- 작업: FP-77 (상위: FP-42 체중·체성분 기록)
- 작성일: 2026-12-09
- 기준 문서: [체중·체성분 명세](../2.feature/mvp-spec/body-measurement.md)(T8) 2~4장, 5.2·5.3절, 6.1·6.2·6.4절, [공통 UI·IA·내비게이션 명세](../1.architectur/mvp-design/ia-navigation.md)(IA) 2.4·3.1·3.3·5.5절

## 1. 파일

| 경로 | 내용 |
| --- | --- |
| `src/app/pages/body/BodyMeasurementFormPage.tsx` | S-15. `/body/new`는 새 측정, `/body/:measurementId/edit`는 기록을 한 번 읽어 수정 폼을 연다. React Hook Form + `zodResolver(bodyMeasurementFormSchema(today))` |
| `src/app/pages/body/useBodyMeasurementDelete.tsx` | 삭제 흐름: `ConfirmDialog`(destructive) → `remove()` → `실행 취소` 토스트 → `restore()`. S-14 행 메뉴에서도 쓰도록 화면과 분리했다 |
| `src/app/pages/body/bodyTexts.ts` | 화면 문구 |
| `src/data/repositories/bodyMeasurementRepository.ts`, `src/data/dexie/bodyMeasurementRepository.ts` | `restore(id)` 추가. 같은 날짜에 살아 있는 기록이 있으면 `DuplicateMeasuredOnError` |
| `src/ui/components/common/StepperField.tsx` | `emptyStart` prop 추가: 빈 칸에서 `-`/`+`를 누를 때 시작할 값 |
| `src/app/navigation/useBackNavigation.ts` | `hasAppHistory()`를 내보낸다(`from=home` 저장 후 이동에 씀) |
| `src/app/routes.tsx` | S-15 자리 표시를 실제 화면으로 바꾸고 헤더 제목을 T8대로 "측정 추가"·"측정 수정"으로 고쳤다 |

## 2. 동작

| 항목 | 구현 |
| --- | --- |
| 측정일 | 기본은 오늘(`useToday`). `min=2000-01-01`, `max=오늘`. 값이 바뀔 때마다 `getByDate()`를 `useLiveQuery`로 조회한다 |
| 숫자 입력 | `NumberStepper` 프리셋(`bodyWeight`·`bodyFatPercent`·`skeletalMuscle`), `clamp={false}`. 범위 밖 값은 그대로 두고 Zod 오류(V-6~V-8)를 필드 아래 보인다 |
| placeholder | 항목별 가장 최근 값. 빈 칸에서 `-`/`+`는 그 값(없으면 70.0 / 20.0 / 30.0)에서 시작한다 |
| 교차 검증 | 체중·체지방률이 바뀌면 골격근량을 다시 검사해 V-9·V-10을 골격근량 필드에 보인다 |
| 체지방량 | 체중·체지방률이 모두 범위 안일 때만 `bodyFatMassKg()`로 계산해 "체지방량 13.9 kg (자동 계산)"을 보인다. 저장하지 않는다 |
| 건드리지 않은 값 | 가져온 72.35는 72.4로 보이고, 같은 표시 값을 다시 확정해도 바꾼 것으로 보지 않아 72.35를 유지한다 |
| 메모 | 한 줄, 200자 제한, `N/200` 카운터 |
| 첫 오류 포커스 | Controller `field.ref`에 "감싼 요소 안 입력칸에 포커스"하는 객체를 넘긴다 |
| 같은 날짜(새 측정) | "10월 1일 기록이 이미 있어요" + `기존 기록 수정하기`(replace 이동, 입력이 있으면 변경 확인). 저장하면 덮어쓰기 확인 다이얼로그에 바뀌는 항목만 `기존 → 새 값`(비우면 `비움`, 메모가 바뀌면 "메모")으로 보인다. `바꾸기`는 `save(input, { overwrite: true })`, 토스트 "10월 1일 기록을 바꿨어요 [실행 취소]"는 이전 값으로 다시 저장한다. 저장 직전 다른 경로로 기록이 생겨 `DuplicateMeasuredOnError`가 나도 다이얼로그를 띄운다 |
| 같은 날짜(수정) | 다른 기록이 있는 날짜를 고르면 측정일 필드에 "9월 29일에는 이미 기록이 있어요". 저장하면 Repository 오류를 같은 문구로 보이고 머문다 |
| 저장 후 | `from=home`이면 홈(기록이 있으면 `navigate(-1)`, 없으면 `/`로 replace). 아니면 헤더 뒤로와 같은 규칙이라 S-14의 URL 상태가 유지된다 |
| 바뀐 값 없음 | 수정 화면에서 값이 그대로면 쓰지 않고 돌아간다(`updatedAt` 그대로) |
| 변경 확인 | 폼 값과 처음 값을 직접 비교해 `useUnsavedChangesBlocker`에 넘긴다. RHF `isDirty`는 비동기 검증이 끝난 뒤 바뀌어 입력 직후 이동을 놓칠 수 있기 때문이다. 브라우저 닫기·새로고침은 `beforeunload` |
| 삭제 | 헤더 `[...]` → `삭제` → "측정 기록을 삭제할까요?" → soft delete, `/body`로 replace, "측정 기록을 삭제했어요 [실행 취소]"(5초). 같은 날짜에 새 기록이 생겼으면 "같은 날짜에 새 기록이 있어 되돌릴 수 없어요" |
| 경로 검사 | 수정 경로의 기록이 없거나 삭제됐으면 `/body`로 replace + "삭제된 기록이에요" |

## 3. 정의서와 다른 점

- 측정일은 shadcn `Calendar` + `Popover` 대신 브라우저 날짜 입력(`<input type="date">`)을 쓴다. 두 컴포넌트와 react-day-picker 의존성이 아직 없어서다. 범위 밖 날짜는 `min`·`max`로 막고 저장할 때 V-2·V-3으로 다시 검사한다.
- 체중 스테퍼는 `allowEmpty`로 두고 필수 검사는 Zod V-5("체중을 입력해 주세요")가 한다. `allowEmpty=false`면 스테퍼가 빈 칸을 이전 값으로 들고 있으면서 공통 문구를 보이기 때문이다.
- 저장 성공 토스트는 덮어쓰기에만 띄운다(T8에 정한 문구가 덮어쓰기뿐이다).

## 4. 테스트

`src/app/pages/body/BodyMeasurementForm.test.tsx`(Date만 가짜로 2026-10-01 고정):

- 6.1절: AC-BM-01-1~8, 덮어쓰기 취소, 입력 후 `기존 기록 수정하기`의 변경 확인, `from=home` 저장·덮어쓰기 후 홈 복귀
- 6.2절: AC-BM-02-1·2·4~7, 체중 72.8 + 체지방률 19.1 → 체지방량 13.9 kg, placeholder·빈 칸 시작값
- 6.4절: AC-BM-04-1~6·8, 바뀐 값 없는 저장, 삭제된 기록 진입

`src/data/dexie/bodyMeasurementRepository.test.ts`에 `restore()` 3건을 더했다.

## 5. 남은 일

- AC-BM-01-1의 S-14 목록 표시, AC-BM-02-3, AC-BM-04-7(S-14 행 메뉴 삭제), AC-BM-03-7은 S-14 화면이 생긴 뒤 확인한다. S-14는 `useBodyMeasurementDelete`를 그대로 쓰면 된다.
