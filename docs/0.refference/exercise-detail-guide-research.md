# 운동 상세 설명(타겟 근육·동작 가이드) 표현 방식 조사

> 기준 시점: 2026-12-11
> 관련 작업: FP-108 (상위: FP-107 운동 상세 설명 강화)
> 외부 사실에는 출처 링크와 확인 날짜(모두 2026-12-11)를 붙였다. 링크가 없는 문장은 작성자의 추론이며 **(추론)** 으로 표시했다.
> **먼저 읽을 결론**: 참고 URL(repcountapp.com)은 접속하지 못해서 내용을 확인하지 못했다. 대체 서비스 5곳을 비교했고, 권장안은 "세부 근육 ID를 상위 13그룹에 묶고, 시드 운동에만 정적 가이드(단계·팁·실수·호흡)를 두며, 직접 그린 SVG 근육 지도로 보여 주는 안"이다(7장).

---

## 1. 조사 대상·방법·확인 날짜

- 조사일: 2026-12-11 (모든 확인 날짜가 같다)
- 참고 URL 접속 여부: **접속하지 못했다.** `https://www.repcountapp.com/ko/exercises/dips`를 WebFetch로 받으려 했으나 `getaddrinfo ENOTFOUND www.repcountapp.com` 오류가 났다(2026-12-11). 따라서 Repcount 상세 페이지의 구성은 이 문서에 쓰지 않았다. 사용자가 브라우저로 직접 열어 본 구성이 있으면 6·7장 판단에 보태야 한다.
- 대체 서비스: MuscleWiki, Hevy, Strong, Fitbod, JEFIT (5개). 근육 분류 기준 자료로 ExRx.net을 추가했다.
- 읽은 방법과 한계
  - 직접 페이지를 읽은 것: Hevy 기능 페이지, JEFIT 운동 목록 페이지.
  - 직접 접속하지 못한 것: MuscleWiki(`musclewiki.com`), Fitbod(`fitbod.me`, `help.fitbod.me`), ExRx(`exrx.net`)는 WebFetch가 DNS 오류(ENOTFOUND)를 냈다. 이 셋은 **웹 검색 결과 요약**만 근거로 삼았고, 표에서 "검색 요약 기준"으로 표시했다. 그래서 세부 항목(팁·실수 제공 여부 등)은 "확인 못 함"이 많다.
  - 앱을 직접 설치해 보지 않았다.
- 겹치는 내용은 링크로 대신한다. 앱별 미디어(영상·애니메이션) 표현과 에셋 소스는 [exercise-media-research.md](./exercise-media-research.md), 앱 화면·색·세트 입력 UI는 [workout-app-ui-research.md](./workout-app-ui-research.md)를 본다.

---

## 2. 서비스별 상세 화면 구성 비교표

"확인 못 함"은 읽은 자료에 정보가 없다는 뜻이며, 제공하지 않는다는 뜻이 아니다.

| 서비스 | 근육 표시 방식 | 동작 설명 단위 | 팁 | 흔한 실수 | 호흡 | 변형 운동 | 근거 수준 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| MuscleWiki | 성별을 고르는 인체 지도에서 근육 그룹이 색으로 강조됨. 운동 페이지에 주동·보조 근육 구분이 있다고 소개됨 | 사람이 쓴 단계별 설명 + GIF·영상 | 확인 못 함 | 확인 못 함 | 확인 못 함 | 확인 못 함 | 검색 요약 ([InsideHook, 2026-12-11](https://www.insidehook.com/article/health-and-fitness/musclewiki-online-fintess-tool), [MuscleWiki About, 2026-12-11](https://musclewiki.com/About)) |
| Hevy | 이 페이지에는 근육 표시 방식 언급 없음. (이전 조사에서는 근육 부위 표시가 있다고 확인: [exercise-media-research.md](./exercise-media-research.md) 2장) | "단계별 설정·실행 지침"과 시연 애니메이션 | 언급 없음 | 언급 없음 | 언급 없음 | 언급 없음 | 직접 읽음 ([Hevy 운동 라이브러리, 2026-12-11](https://www.hevyapp.com/features/exercise-library/)) |
| Strong | 근육 그룹별로 분류. 설명에 "활성화되는 근육을 강조하는 영상"이 나온다 | "Detailed exercise instructions", 애니메이션 영상(일부 운동만) | 확인 못 함 | 확인 못 함 | 확인 못 함 | "different options for exercises"라는 소개 | App Store 설명 ([Strong, 2026-12-11](https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577)) |
| Fitbod | 운동 상세 화면에 "타겟 근육 그룹의 시각적 분해(visual breakdown)". 근육 그룹을 인체 이미지에서 눌러 고르는 UI | "How To" 단계 안내 + 영상 | 확인 못 함 | 확인 못 함 | 확인 못 함 | 확인 못 함 | 검색 요약 ([Fitbod 운동 상세 화면 안내, 2026-12-11](https://help.fitbod.me/hc/en-us/articles/30721437384215-How-to-Navigate-the-Exercise-Details-Screen), [Fitbod App Store, 2026-12-11](https://apps.apple.com/us/app/fitbod-gym-fitness-planner/id1041517543)) |
| JEFIT | 지도 없음. 근육 그룹 이름만 텍스트로 분류(예: "Back / Strength Machine"). 주동·보조 구분 명시 없음 | Setup → Starting Position → Execution → Lowering/Return 단계 + 호흡 | 별도 Tips 섹션이 있으나 일부 운동만 | 팁 섹션에 섞여 있음(예: 무릎을 완전히 펴 잠그지 말라는 주의) | 있음 | 약함. 변형은 별개 운동 항목(Wide Grip, Rope 등) | 직접 읽음 ([JEFIT 운동 목록, 2026-12-11](https://www.jefit.com/exercises/)) |
| ExRx.net (참고) | 텍스트 계층 분류: Target / Synergists / Dynamic Stabilizers / Stabilizers. 세부 근육 이름(예: pectoralis major sternal) | Preparation / Execution / Comments | Comments에 포함 | Comments에 포함 | 확인 못 함 | 변형을 별도 문서로 링크 | 검색 요약 ([ExRx 벤치프레스 운동역학, 2026-12-11](https://exrx.net/Kinesiology/BenchPress)) |
| Repcount | **접속 못 함** | - | - | - | - | - | ENOTFOUND (2026-12-11) |

표에서 읽히는 점

- 직접 읽은 두 곳(Hevy, JEFIT)에서도 팁·실수·호흡·변형을 모두 갖춘 곳은 없다. JEFIT이 가장 많이 갖췄지만 팁은 일부 운동에만 있다.
- 동작 설명의 단위는 "시작 자세 → 실행 → 복귀"의 3단 구조가 공통이고, 우리의 2프레임(시작·끝) 미디어와 자연스럽게 맞는다 **(추론)**.
- 호흡을 따로 적은 곳은 JEFIT뿐이다. 나머지는 확인하지 못했다.
- 변형은 "운동 하나에 변형 목록"보다 "변형마다 별개 운동 항목"인 경우가 확인된다(JEFIT). 우리 시드도 변형을 별개 항목으로 가진다(`INCLINE_BARBELL_BENCH_PRESS` 등, 5장).

---

## 3. 근육 시각화 방식 비교

| 방식 | 쓰는 곳 | 장점 | 단점 |
| --- | --- | --- | --- |
| 앞·뒷면 인체 지도(주동 진한 색, 보조 연한 색) | MuscleWiki(성별 선택), Fitbod(시각적 분해) | 한눈에 위치를 안다. 세부 근육을 구분해 칠할 수 있다 | 에셋을 만들어야 하고, 앞·뒷면 영역이 모두 필요하다. 색만으로 구분하면 접근성이 떨어진다 |
| 부위 아이콘·그룹 이름 | JEFIT(그룹 텍스트·아이콘), Strong(그룹 분류) | 구현이 가장 쉽다 | 어떤 근육이 쓰이는지 세부를 못 보인다 |
| 텍스트 계층(Target/Synergist/Stabilizer) | ExRx | 정보량이 가장 정확하다 | 읽는 부담이 크고 모바일에서 길다 |
| 영상·애니메이션 안의 강조 | Strong, Hevy | 동작과 근육이 함께 보인다 | 운동마다 제작해야 한다. 자체 제작 범위(FP-93)와 겹친다 |

접근성 메모 **(추론)**: 지도에 색만 쓰면 색각 이상 사용자가 주동·보조를 구분하기 어렵다. 지도 옆에 근육 이름 텍스트 목록을 같이 두는 방식이 안전하다.

---

## 4. 세부 근육 분류 사례

- ExRx: Target(주동근) / Synergists(협동근) / Dynamic Stabilizers / Stabilizers의 4단 구분. 벤치프레스는 Target이 pectoralis major, Synergist가 삼두와 삼각근, 동적 안정근이 이두(최대 수의 등척성 수축의 약 22%로 측정됨), 정적 안정근이 견갑 안정근(전거근, 중·하부 승모근)과 회전근개로 분류된다 ([ExRx 벤치프레스, 2026-12-11](https://exrx.net/Kinesiology/BenchPress); 검색 요약 기준).
- MuscleWiki: 주동·보조 근육을 나눠 보이고, 근육 그룹 지도로 운동을 찾는다 ([InsideHook, 2026-12-11](https://www.insidehook.com/article/health-and-fitness/musclewiki-online-fintess-tool)). 그룹 목록이 몇 개인지는 확인하지 못했다.
- JEFIT: 근육 그룹 단위 텍스트만 쓴다(2장).
- 세부 근육을 몇 개로 나눌지는 공개 자료만으로 정하기 어렵다. 7장에서 가슴(상·중·하), 어깨(전·측·후면)처럼 **상위 13그룹 각각에 2~4개씩 묶는 소규모 체계**를 제안한다 **(추론)**. 구체 목록과 근거는 후속 작업에서 ACE·ExRx 등으로 확정한다.

---

## 5. 현재 앱 상태

### 5.1 근육 enum

- `src/domain/enums.ts`의 `MUSCLE_GROUPS` 13개: `CHEST, BACK, SHOULDERS, BICEPS, TRICEPS, FOREARMS, ABS, QUADRICEPS, HAMSTRINGS, GLUTES, CALVES, FULL_BODY, CARDIO`.
- 운동은 `primaryMuscle` 하나와 `secondaryMuscles` 배열만 가진다. 세부 근육·주동/안정 구분은 없다.
- 색: `src/styles/globals.css`의 `--muscle-*` 토큰 13개(밝은·어두운 테마 각각), `src/ui/lib/muscleTint.ts`에서 사용.

### 5.2 시드 운동 141개

- `src/data/seed/exercises.v1.json`: 141개. 항목 예: `{ code: "BARBELL_BENCH_PRESS", name, nameEn, primaryMuscle: "CHEST", secondaryMuscles: ["TRICEPS","SHOULDERS"], equipment, trackingType }`.
- `primaryMuscle`별 개수(2026-12-11 스크립트로 집계): CHEST 17, BACK 18, SHOULDERS 16, BICEPS 10, TRICEPS 9, FOREARMS 3, ABS 15, QUADRICEPS 16, HAMSTRINGS 6, GLUTES 10, CALVES 4, FULL_BODY 6, CARDIO 11.
- 설명 텍스트(단계·팁·실수)는 현재 없다.

### 5.3 2프레임 SVG 미디어

- `src/data/seed/exerciseMedia.v1.json`: 141개 항목. `frames`가 2장(시작·끝)인 것이 130개, 나머지 11개는 `fallbackReason: "CARDIO_MACHINE"`(트레드밀·자전거 등)이고 프레임이 없다.
- 프레임 경로는 `/exercise-media/{CODE}/0.svg`, `1.svg`이며 파일은 `public/exercise-media/{CODE}/`에 있다.
- 검증은 `src/domain/schemas/exerciseMedia.ts`(frames는 0장 또는 2장), 로딩은 `src/data/seed/exerciseMedia.ts`, 표시는 `src/ui/components/common/ExerciseMotion.tsx`·`ExerciseThumb.tsx`·`ExerciseMediaFallback.tsx`.
- 설계 배경은 `docs/1.architectur/mvp-design/exercise-media.md`.

### 5.4 이 상태가 만드는 제약

- 프레임이 2장뿐이라 동작 가이드의 단계는 "시작(0)·끝(1)" 두 국면에 묶을 수 있다. 3단계 이상의 설명은 프레임 없이 텍스트로 이어진다.
- 사용자 정의 운동은 `code`가 시드와 달라 가이드 콘텐츠가 없다. 근육 필드(`primaryMuscle`, `secondaryMuscles`)만 쓸 수 있다.
- 통계·내보내기가 13개 enum에 의존하므로 enum은 바꾸지 않는 편이 안전하다.

---

## 6. 우리 방식 후보 3개와 장단점

| | 후보 A: 텍스트만 | 후보 B: 근육 지도 + 정적 가이드 | 후보 C: 지도 + 세부 근육 계층 + 국면별 가이드 |
| --- | --- | --- | --- |
| 내용 | 근육 이름을 주동/보조 칩으로 표시, 단계 설명 텍스트 추가 | 13그룹 단위로 직접 그린 앞·뒷면 SVG 지도에 주동·보조를 칠하고, 단계·팁·실수·호흡 텍스트를 시드 운동에 제공 | B에 더해 세부 근육 ID(예: 가슴 상부)를 상위 그룹에 묶어 지도 영역과 주동/협동/안정 구분까지 표시. 단계마다 프레임 0·1을 연결 |
| 장점 | 구현이 가장 작다. enum·데이터 변경 없음 | 위치가 한눈에 보인다. 기존 enum과 색 토큰을 그대로 쓴다 | 정보가 가장 정확하다(ExRx식). 단계와 그림이 이어진다 |
| 단점 | 근육 위치를 시각으로 못 보인다. 경쟁 서비스 대비 약하다 | 세부 근육(가슴 상부 등)은 표현 못 한다. 141개 가이드 작성량이 크다 | 세부 근육 지정·검수 부담이 가장 크다. 근거 자료를 운동마다 확인해야 한다. 지도 SVG 영역이 많다 |
| 데이터 영향 | 없음 | 가이드 매니페스트 추가 | 세부 근육 ID 체계와 매니페스트 추가(기존 enum은 유지) |
| 접근성 | 텍스트라 좋다 | 이름 목록을 지도 옆에 같이 둠 | 같음 |
| 위험 | 사용자 요구("자세하게")를 못 채울 수 있다 | 세부 근육 요구를 일부만 채운다 | 범위가 커서 한 번에 끝내기 어렵다 |

---

## 7. 권장안

**후보 C를 단계적으로 적용한다.** 지도(후보 B 수준)를 먼저 올리고 세부 근육 계층은 같은 구조 위에 더한다.

근거

1. 요청의 핵심이 "타겟 근육 부위와 동작을 자세하게"다. 지도 없는 후보 A는 이를 못 채운다. 근육 위치를 보여 주는 서비스(MuscleWiki, Fitbod)와 텍스트 계층을 쓰는 ExRx가 있어, 둘을 합치는 구성이 가장 자세하다(2~4장).
2. 확인한 서비스 중 팁·실수·호흡·변형을 모두 갖춘 곳을 찾지 못했다. JEFIT의 호흡·팁 구성을 기준으로 삼으면 경쟁 앱과 같은 수준 이상이 된다(2장).
3. enum을 바꾸지 않는다. 세부 근육 ID를 13그룹에 묶는 별도 체계로 두면 통계·내보내기 형식이 유지된다(5.4).
4. 시드 141개 중 130개가 2프레임이다. 가이드 단계에 `frameRef`를 0·1로만 달면 미디어를 새로 만들 필요가 없다(FP-93 범위 밖).
5. 외부 인체 지도 에셋은 라이선스 부담이 크므로(앞선 조사에서도 에셋 출처 문제가 컸다, [exercise-media-research.md](./exercise-media-research.md) 4장) 저장소 안에서 직접 그린 SVG로 한다. 기존 `--muscle-*` 토큰과 `muscleTint.ts`를 다시 쓴다.

적용 순서(제안)

1. 세부 근육 ID 목록과 상위 그룹 매핑을 정한다(ACE·ExRx 출처 표기).
2. 중립 체형의 앞·뒷면 SVG 지도를 만든다. 주동·보조·안정은 색 + 이름 목록으로 함께 표시한다.
3. 시드 운동 가이드 매니페스트를 만든다. 항목은 단계(`frameRef` 0·1), 팁, 흔한 실수, 호흡, 대표 변형. 설명이 없는 운동은 근육 지도만 보인다.
4. 사용자 정의 운동은 `primaryMuscle`·`secondaryMuscles`로 지도만 보여 준다.
5. 가이드 작성은 운동군별로 나눠 진행한다(141개를 한 번에 쓰지 않는다).

남은 불확실성

- Repcount 페이지를 보지 못했다. 사용자가 보고 싶은 구성이 있다면 알려 주면 반영한다.
- MuscleWiki·Fitbod·ExRx는 검색 요약 기준이라 실제 화면과 다를 수 있다.
- 세부 근육 목록의 개수와 이름은 이 문서에서 확정하지 않았다.

---

## 8. 출처

모든 확인일은 2026-12-11이다. "직접"은 페이지를 받아 읽은 것, "검색 요약"은 웹 검색 결과 요약만 본 것이다.

| 서비스 | URL | 확인 방식 |
| --- | --- | --- |
| Repcount (참고 URL) | https://www.repcountapp.com/ko/exercises/dips | **접속 실패**(ENOTFOUND) |
| MuscleWiki | https://musclewiki.com/About , https://www.insidehook.com/article/health-and-fitness/musclewiki-online-fintess-tool | 검색 요약. `musclewiki.com` 직접 접속은 ENOTFOUND |
| Hevy | https://www.hevyapp.com/features/exercise-library/ | 직접 |
| Strong | https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577 | 검색 요약 |
| Fitbod | https://help.fitbod.me/hc/en-us/articles/30721437384215-How-to-Navigate-the-Exercise-Details-Screen , https://apps.apple.com/us/app/fitbod-gym-fitness-planner/id1041517543 | 검색 요약. `fitbod.me`·`help.fitbod.me` 직접 접속은 ENOTFOUND |
| JEFIT | https://www.jefit.com/exercises/ | 직접 |
| ExRx.net | https://exrx.net/Kinesiology/BenchPress | 검색 요약. `exrx.net` 직접 접속은 ENOTFOUND |

앱 내부 사실의 출처는 5장의 파일 경로이며, 시드 수와 그룹별 개수는 2026-12-11에 저장소 파일을 스크립트로 집계했다.
