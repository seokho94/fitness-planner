# 운동 미디어 화면 적용 개발 명세

- 작업: FP-104 (상위: FP-93)
- 작성일: 2026-12-10
- 근거: `docs/1.architectur/mvp-design/exercise-media.md`, `docs/5.improvements/ui-redesign.md` 5.4절, 컴포넌트는 FP-103

## 적용 위치

| 화면 | 파일 | 내용 |
| --- | --- | --- |
| S-02 목록(둘러보기·선택 모드) | `src/app/pages/exercises/ExerciseLibrary.tsx` | 행 왼쪽에 `ExerciseThumb`(56px). 루틴 편집·세션의 운동 추가 피커도 같은 컴포넌트라 함께 적용된다. 로딩 스켈레톤도 썸네일 칸을 둔다 |
| S-03 상세 | `ExerciseDetailPage.tsx` | 이름 위에 `ExerciseMotion`. 시드 운동은 2프레임 자동 재생과 재생·일시정지 버튼, 커스텀 운동은 대체 이미지 |
| S-04 폼 | `ExerciseFormPage.tsx` | 폼 상단에 96px 대체 이미지 미리보기. 주 부위와 기록 유형을 바꾸면 색과 아이콘이 따라 바뀐다 |
| S-16 설정 > 앱 정보 | `settingsTexts.ts`, `AppInfoRow.tsx` | `OPEN_SOURCE_LICENSES`에 `운동 그림(자체 제작 SVG)`, 라이선스 `자체 제작`, 위치 `/exercise-media/`를 추가. 항목에 선택 필드 `url`을 두었다 |

## 완료 조건 상태

| 조건 | 상태 | 확인 |
| --- | --- | --- |
| 시드 행 썸네일, 커스텀 행 대체 이미지 | 충족 | `e2e/exercise-media.spec.ts` |
| 상세 자동 재생, 일시정지, reduced-motion 정지 시작 | 충족 | 같은 파일 |
| 루틴·세션 피커 썸네일, 기존 e2e 통과 | 충족 | `exercise-media.spec.ts`의 루틴 편집 피커 썸네일 단언, `e2e/routine`, `e2e/workout` 통과. 세션 피커는 같은 `ExerciseLibrary` 선택 모드라 별도 단언은 없다 |
| 오픈소스 라이선스에 이미지 소스 표시 | 충족 | 같은 파일 |
| axe 위반 0건 | 충족 | `e2e/a11y`, `exercise-media.spec.ts` |

## 알아 둘 점

- 이미지는 FP-102가 만든 자체 제작 SVG라 외부 이미지 라이선스 고지는 없다. 저장소 공개 URL이 정해지지 않아 URL 칸에는 임시로 앱 안 경로(`/exercise-media/`)를 적었다. 바꿀 위치와 절차는 [exercise-list-scroll-performance.md](../4.issue/exercise-list-scroll-performance.md) 6장에 있다.
- 목록 스크롤 성능: CPU 4x 감속에서 측정했다. 드롭은 행 수가 아니라 스크롤 중 이미지 로딩에서 생기므로, lazy 로딩을 유지하고 가상화는 넣지 않았다. 측정 방법과 수치, 결정 근거는 [exercise-list-scroll-performance.md](../4.issue/exercise-list-scroll-performance.md)에 있다.
- e2e의 axe 점검은 유한 전환이 끝난 뒤 실행한다. 칩 색 전환 중간 색으로 대비가 계산되어 부하가 큰 환경에서 간헐적으로 실패했기 때문이다.

## 검증

`pnpm lint`, `typecheck`, `test`(1605개), `build` 통과. Playwright는 exercise-media, a11y, routine, workout 26개 통과.
