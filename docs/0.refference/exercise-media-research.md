# 운동 동작 표현 방식과 이미지·애니메이션 에셋 소스 조사

> 기준 시점: 2026-12-10
> 관련 작업: FP-97 (상위: FP-93 운동 라이브러리 그림·동작 애니메이션 추가)
> 외부 사실에는 출처 링크와 확인 날짜(모두 2026-12-10)를 붙였다. 링크가 없는 문장은 작성자의 추론이며 **(추론)** 으로 표시했다.
> **먼저 읽을 결론**: free-exercise-db는 저장소 라이선스가 Unlicense지만, 이미지의 출처와 저작권은 저장소 소유자도 모른다고 답했다(4.1절). 그래서 이 문서는 free-exercise-db 이미지를 앱에 번들하는 안을 권장하지 않는다.

---

## 1. 조사 방법과 날짜

- 조사일: 2026-12-10
- 검색어: `운동 앱`, `exercise library app`, `exercise animation`, `exercise GIF dataset`, `ExerciseDB API terms of use`, `WorkoutLabs exercise illustration license`.
- 앱 표현 방식은 App Store 설명, 공식 기능 페이지, 블로그에서 읽었다. 앱을 직접 설치해 보지 않았으므로 "재생 방식(루프, 자동재생 여부)"과 "오프라인 여부"는 대부분 확인하지 못했다.
- 에셋 소스는 저장소 파일·공식 API·약관 페이지를 직접 받아 확인했다.
- 매칭률은 `src/data/seed/exercises.v1.json`의 141개 `nameEn`과 각 소스의 영문 운동명을 스크립트로 비교해 계산했다(3.2절). 이미지 내용은 눈으로 확인하지 않았다.
- 한계: Wikimedia Commons는 검색 결과에서 체계적인 운동 일러스트 세트를 찾지 못했고 파일 단위 검토는 하지 않았다.

---

## 2. 앱별 미디어 표현 비교

| 앱 | 목록 | 상세 | 형식 | 재생 방식 | 오프라인 |
| --- | --- | --- | --- | --- | --- |
| Hevy | 확인 못 함 | 단계별 설명과 "A demonstrational animation", 근육 부위 표시 ([Hevy 운동 라이브러리, 2026-12-10](https://www.hevyapp.com/features/exercise-library/)) | 애니메이션·일러스트. 사용자 운동에는 사진·영상·GIF를 직접 추가 | 확인 못 함 | 확인 못 함 |
| Strong | 확인 못 함 | "Detailed exercise instructions with a growing library of animated videos" ([App Store, 2026-12-10](https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577)) | 애니메이션 영상. 일부 운동만 있음("growing library") | 확인 못 함 | 확인 못 함 |
| Fitbod | 확인 못 함 | "Hi-res, multi-angle videos of each exercise". 운동 중 운동을 누르면 짧은 시연 영상 ([App Store, 2026-12-10](https://apps.apple.com/us/app/fitbod-gym-fitness-planner/id1041517543)) | 실사 영상, 여러 각도 | 상세·세션 화면에서 탭하면 재생 | 확인 못 함 |
| JEFIT | 썸네일을 둥근 사각형으로 표시(17.3.2) ([App Store, 2026-12-10](https://apps.apple.com/us/app/jefit-workout-planner-gym-log/id449810000)) | "clear-shot HD demonstrations ... now complete with a secondary angle" ([JEFIT 블로그, 2026-12-10](https://www.jefit.com/blog/major-feature-update-new-2023-hd-video-exercise-demonstrations)) | HD 실사 영상, 보조 각도 | 확인 못 함. 영상을 다시 받으려면 "resync" 필요 → 서버에서 내려받는 구조로 보임 | 다운로드 후 재사용 가능성 (추론) |
| 플랜핏 | 확인 못 함 | "1,100+ exercise videos" ([App Store US, 2026-12-10](https://apps.apple.com/us/app/id1511876936)) | 영상(실사인지 3D인지 확인 못 함) | 확인 못 함 | 확인 못 함 |
| Nike Training Club | 사진 카드 (추론) | 트레이너 영상(VOD)을 따라 하는 방식 ([App Store, 2026-12-10](https://apps.apple.com/us/app/nike-training-club-wellness/id301521403)) | 실사 영상 | 동작 순서대로 재생 | 확인 못 함 |

표에서 읽히는 점

- 확인된 6개 앱은 모두 정지 사진 한 장이 아니라 **움직이는 시연**(영상 또는 애니메이션)을 쓴다. 목록 썸네일 형식은 JEFIT 외에는 확인하지 못했다.
- 기록 중심 앱(Strong, Hevy)은 "애니메이션", 코칭 중심 앱(Fitbod, JEFIT, NTC)은 실사 영상이다. 개인 개발 앱이 실사 영상을 찍어 141개를 채우는 것은 현실적이지 않다 **(추론)**.
- 오프라인 번들 여부는 어느 앱도 공개 자료에 없다.

---

## 3. 에셋 소스 비교

### 3.1 비교표

| 소스 | 라이선스 | 상업 사용 | 표기 의무 | 수량 | 형식·해상도 | 시드 141개 매칭률 |
| --- | --- | --- | --- | --- | --- | --- |
| free-exercise-db | 저장소 Unlicense. **이미지 출처·저작권은 불명** | 저장소 기준 가능, 이미지는 불확실 | 없음(저장소 기준) | 880개, 이미지 있는 운동은 모두 2장 | JPG, 샘플 850×567, 장당 40~70KB | 이름 자동 일치 57개(40.4%), 수동 검수 시 최대 약 110개(약 78%) |
| wger | 코드 AGPL-3.0, 운동 데이터 "Creative Commons (see individual entries)". 이미지는 항목마다 CC-BY-SA 3/4, CC0 | 가능하나 CC-BY-SA는 동일 조건 배포 | 이미지마다 저자 표기 | 운동 982개(영어), 이미지 402장 | PNG 등, 운동당 보통 1장, AI 생성 표시 46장 | 이미지 있는 운동과 이름 일치 34개(24.1%) |
| ExerciseDB API (AscendAPI) | 상용 구독 약관 | 구독 중에만 | 확인 못 함 | 확인 못 함 | GIF | 측정 못 함(API 키 필요) |
| WorkoutLabs | 유료 라이선스 | 가능(계약 범위 내) | 확인 못 함 | 근력·가동성·짐 운동 680개 | PNG·SVG, 애니메이션 MP4·GIF | 측정 못 함 |
| Wikimedia Commons | 파일별(CC, 퍼블릭 도메인) | 파일별 | 파일별 | 체계적 세트 못 찾음 | 파일별 | 거의 0 (추론) |
| 자체 SVG·Lottie 제작 | 우리 소유 | 가능 | 없음 | 필요한 만큼(141개) | SVG, 벡터라 해상도 무관 | 100%(만드는 범위가 곧 매칭) |

근거 링크

- free-exercise-db: [저장소, 2026-12-10](https://github.com/yuhonas/free-exercise-db), [Issue #2, 2026-12-10](https://github.com/yuhonas/free-exercise-db/issues/2), [Issue #12, 2026-12-10](https://github.com/yuhonas/free-exercise-db/issues/12)
- wger: [저장소, 2026-12-10](https://github.com/wger-project/wger), [API exerciseimage, 2026-12-10](https://wger.de/api/v2/exerciseimage/), [API license, 2026-12-10](https://wger.de/api/v2/license/)
- ExerciseDB: [Terms of Use, 2026-12-10](https://exercisedb.notion.site/ExerciseDB-API-Terms-of-Use-226983b728ca8090bf7be79564e4b356)
- WorkoutLabs: [라이선스 안내, 2026-12-10](https://workoutlabs.com/exercise-illustrations-licensing/). 장당 연 $15·영구 $25, 전체 라이브러리 연 $1,200부터·영구 $3,500부터.

### 3.2 매칭률 산정 방법

- 비교 대상: 시드 141개의 `nameEn`(`code`는 `nameEn`과 같은 단어로 이뤄져 있어 이름 비교로 대신함)과 소스의 영문 운동명.
- 이름 정규화: 소문자, 영숫자 외 문자 제거, 공백 정리.
- free-exercise-db
  - 완전 일치 36개.
  - 단어 집합 일치(복수형 `s` 제거, 단어 순서 무시) 21개 추가 → 합계 57개(40.4%).
  - 남은 84개 중 단어 겹침이 큰 후보를 뽑아 이름만 보고 "같은 동작으로 보이는 것"을 세면 약 55개다. 예: `Machine Chest Press` ↔ `Leverage Chest Press`, `Pec Deck Fly` ↔ `Butterfly`, `Conventional Deadlift` ↔ `Barbell Deadlift`. 합계 약 110개(약 78%).
  - 이 78%는 상한에 가까운 추정이다. 같은 동작인지 이미지로 확인하지 않았고, 후보 이름 일부는 추정이다.
  - 못 찾은 약 31개는 `Dead Hang`, `Wall Sit`, `Hollow Body Hold`, `Band Lateral Walk`, `Jump Rope` 같은 항목이다.
- wger: 영어 번역이 있는 운동 982개 중 이미지가 있는 290개 이름과 단어 집합 일치로 비교해 34개(24.1%). 수동 검수는 하지 않았다.
- ExerciseDB, WorkoutLabs: 운동 목록을 받을 수 없어 계산하지 못했다.

### 3.3 이미지 용량 실측

- free-exercise-db 샘플 3개: `Barbell_Deadlift` 0.jpg 69,854B·1.jpg 67,563B, `Pushups` 66,786B·64,283B, `Pullups` 42,281B·40,018B. 한 운동 2장 합계 80~137KB.
- 141개 × 2장을 원본 그대로 넣으면 평균 약 110KB 기준 15MB 안팎이다 **(추론, 샘플 3개 기준)**. 예산(전체 15MB, 프레임당 60KB)을 맞추려면 WebP 변환과 축소가 필요하다.

---

## 4. 라이선스 원문 확인

### 4.1 free-exercise-db (확인일 2026-12-10)

- LICENSE 원문 URL: <https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/LICENSE.md> (파일 이름은 `LICENSE.md`다. GitHub API도 이 저장소 라이선스를 `Unlicense`(SPDX)로 표시한다.)
- 핵심 문장: "This is free and unencumbered software released into the public domain." / "Anyone is free to copy, modify, publish, use, compile, sell, or distribute this software, either in source code form or as a compiled binary, for any purpose, commercial or non-commercial, and by any means."
- **그러나 이 라이선스는 "software"에 대한 것이다.** 이미지에 대해서는 저장소 소유자가 [Issue #2](https://github.com/yuhonas/free-exercise-db/issues/2)에서 이렇게 답했다: "I actually have no idea where the images are from or if they are royalty free so usage would be at your own risk". 다른 사용자는 "It seems that the images aren't royalty free sadly"라고 적었고, 이는 원본 프로젝트(wrkout/exercises.json#305)의 논의에 근거한다. [Issue #12](https://github.com/yuhonas/free-exercise-db/issues/12)에서도 소유자는 README에 이미지 라이선스를 아직 못 적었다고 답했다.
- 판단: 운동명·분류 데이터는 Unlicense로 쓸 수 있지만, **이미지는 상업 앱에 번들하기에 권리가 불확실하다.** 운동 데이터의 원본(Ollie Jennings의 exercises.json)에서 온 것이므로 원 저작자를 확인하지 않는 한 쓰지 않는다.
- 기존 `docs/1.architectur/mvp-design/exercise-seed.md` 7장의 "퍼블릭 도메인(Unlicense)으로 알려짐"은 저장소 코드·데이터에는 맞지만, 이미지까지 포함한다는 뜻으로 읽으면 안 된다.

### 4.2 wger (확인일 2026-12-10)

- 코드: "Application Code: AGPL-3.0-or-later", 운동 데이터: "Creative Commons (see individual entries)" ([저장소 README, 2026-12-10](https://github.com/wger-project/wger)).
- 이미지 라이선스는 API의 `license` 필드로 항목마다 다르다. 이미지 402장 중 license 1(CC-BY-SA 3) 88장, license 2(CC-BY-SA 4) 308장, license 3(CC0) 6장이다. 라이선스 목록: <https://wger.de/api/v2/license/>. CC-BY-SA는 저자 표기와 동일 조건 배포 의무가 있다(원문: <https://creativecommons.org/licenses/by-sa/4.0/>). 앱 번들에 넣은 이미지를 바꾸면 그 결과물도 같은 조건으로 공개해야 하는지는 법률 검토가 필요하다.
- `license_author` 필드가 샘플에서 비어 있었다. 표기할 저자 정보를 항목별로 채울 수 있는지 확인되지 않았다.
- wger 원문을 일부만 읽었으므로 이미지 사용에 관한 공식 약관 페이지는 확인하지 못했다.

### 4.3 ExerciseDB (확인일 2026-12-10)

- 약관 URL: <https://exercisedb.notion.site/ExerciseDB-API-Terms-of-Use-226983b728ca8090bf7be79564e4b356>
- 핵심: 구독자는 구독 기간에 한한 "non-exclusive, non-transferable, and revocable license"를 받고, 데이터·콘텐츠·미디어를 **저장하는 것이 금지**되며 요청 때마다 API에서 새로 받아야 한다. 구독을 끊으면 사용 권리가 즉시 사라진다. (검색 결과 요약 기준이며 원문 전체를 읽지 못했다.)
- 판단: 저장 금지는 오프라인 번들 PWA와 맞지 않는다. 채택하지 않는다.

### 4.4 WorkoutLabs (확인일 2026-12-10)

- URL: <https://workoutlabs.com/exercise-illustrations-licensing/>
- 핵심: 장당 "$15/illustration (annual) or $25/illustration (perpetual)", 전체 "from $1,200/year, or $3,500+ for perpetual rights". 개별 일러스트의 재게시는 워터마크·표기가 있어도 허용하지 않는다고 검색 결과에 나온다.
- 판단: 품질은 좋지만 개인 프로젝트에는 비용이 크다. 대안 후보로만 둔다.

---

## 5. 애니메이션 구현 방식 비교

용량·배터리 수치는 이 조사에서 측정하지 않았다. 아래는 일반적인 특성과 3.3절 실측을 바탕으로 한 **(추론)** 이다.

| 방식 | 용량 | 배터리·성능 | 접근성 | 비고 |
| --- | --- | --- | --- | --- |
| 2프레임 크로스페이드 (이미지 2장 + CSS) | 정지 이미지 2장. 가장 작다 | 목록 여러 개가 동시에 움직여도 `opacity` 전환이라 가볍다 | `prefers-reduced-motion`이면 첫 프레임만 보이게 쉽게 끌 수 있다 | 오프라인 번들 쉬움. 동작이 2자세로 제한 |
| 스프라이트 시트 | 프레임 수에 비례 | 단일 이미지, `steps()` 애니메이션 | CSS로 끌 수 있음 | 3~6프레임 동작에 적합. 제작 도구 필요 |
| GIF | 크고 색이 256색 제한 | 디코딩 부담, 목록 다수 재생 시 불리 | 재생 제어가 어렵다 | 비권장 |
| 애니메이션 WebP | GIF보다 작음 | 브라우저 디코딩 | 자동 재생이라 끄기 어렵다 | 단일 파일. 재생 제어 약함 |
| 짧은 MP4/WebM | 길이에 비해 작다 | 하드웨어 디코딩, 단 목록에서 다수 동시 재생은 부담 | `<video>`에 제어·정지 가능 | 상세 화면 한 개에만 적합 |
| Lottie | 벡터라 작다 | JS 런타임 필요, 복잡하면 CPU 사용 | 라이브러리로 정지 가능 | 제작 비용이 크다 |

접근성 기준: 모든 움직임은 `prefers-reduced-motion: reduce`에서 정지하고 첫 프레임을 보여 준다. 움직이는 이미지는 대체 텍스트로 운동 이름을 가진다. 목록은 정지 이미지 한 장, 움직임은 상세 화면에서만 재생하는 쪽이 배터리와 산만함 모두에서 안전하다.

---

## 6. 권장안과 대안

### 6.1 권장 소스: 자체 제작 SVG 2프레임 일러스트

- 이유: 권리 문제가 없고(4장), 오프라인 번들과 용량(벡터)에 유리하며, 141개 전체를 같은 화풍으로 채울 수 있다. 외부 소스 중 이름 매칭률이 가장 높은 free-exercise-db도 이미지 권리가 불확실해서 앱에 넣을 수 없다.
- 제작 방식 제안: 하나의 사람 모양 관절 모델(머리·몸통·팔·다리 선분)을 정의하고 운동마다 시작·끝 자세 각도만 데이터로 적어 SVG를 생성한다 **(추론, 구현 가능성은 검증하지 않았다)**. 장비(바벨, 덤벨, 머신)는 기호 몇 가지로 표현한다.
- 비용: 141개 자세 정의가 필요하다. 이 작업이 크므로 부위·장비별 대표 동작부터 단계적으로 만든다.

### 6.2 권장 애니메이션 방식: 2프레임 크로스페이드

- 시작·끝 자세 SVG 두 장을 `opacity`로 번갈아 보여 준다. 목록은 첫 프레임 정지, 상세에서만 반복 재생한다. `prefers-reduced-motion`에서는 정지한다. 이미지 매핑은 Exercise 엔터티를 바꾸지 않고 `code`를 키로 하는 정적 manifest(JSON)로 관리한다(상위 작업의 가정 유지).

### 6.3 대안

1. **wger 이미지(CC0·CC-BY-SA 항목만)**: 표기와 동일 조건 배포 의무를 앱의 라이선스 화면에 반영해야 한다. 매칭률이 24%라 대부분 운동은 자체 일러스트나 근육 색 대체 이미지가 필요하다. 이 문서로는 CC-BY-SA 이미지를 번들할 때의 법적 영향을 확정하지 못했다.
2. **free-exercise-db 이미지**: 이미지 원 저작자를 확인하거나 소유자가 권리를 명시할 때만 가능하다. 그 전에는 개발 중 화면 확인용 임시 이미지로도 저장소에 커밋하지 않는다.
3. **WorkoutLabs 유료 라이선스**: 예산이 생기면 품질과 애니메이션이 가장 좋다. 장당 구매로 주요 운동 일부만 쓰는 방법도 있다.

### 6.4 부모 작업(FP-93)에 전할 사항

- 상위 작업의 가정 "free-exercise-db를 1순위로 쓴다"는 이 조사로 뒤집힌다. 후속 작업(T4 이미지 소스 확정, T5 대체 소스)은 6.1을 기본으로 삼고, 사용자 확인이 필요한 것은 아래 두 가지다. **(확인 필요)**
  - 자체 SVG 141개 제작을 이번 범위에 포함할지, 대표 동작부터 단계적으로 갈지.
  - 앱 번들에 외부 CC-BY-SA 이미지를 섞을지.

---

## 7. 출처

| 항목 | URL | 확인일 |
| --- | --- | --- |
| free-exercise-db 저장소 | <https://github.com/yuhonas/free-exercise-db> | 2026-12-10 |
| free-exercise-db LICENSE.md | <https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/LICENSE.md> | 2026-12-10 |
| free-exercise-db Issue #2 | <https://github.com/yuhonas/free-exercise-db/issues/2> | 2026-12-10 |
| free-exercise-db Issue #12 | <https://github.com/yuhonas/free-exercise-db/issues/12> | 2026-12-10 |
| free-exercise-db 운동 목록 JSON | <https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json> | 2026-12-10 |
| wger 저장소 | <https://github.com/wger-project/wger> | 2026-12-10 |
| wger API (운동·이미지·라이선스) | <https://wger.de/api/v2/exerciseinfo/>, <https://wger.de/api/v2/exerciseimage/>, <https://wger.de/api/v2/license/> | 2026-12-10 |
| ExerciseDB API Terms of Use | <https://exercisedb.notion.site/ExerciseDB-API-Terms-of-Use-226983b728ca8090bf7be79564e4b356> | 2026-12-10 |
| WorkoutLabs 라이선스 | <https://workoutlabs.com/exercise-illustrations-licensing/> | 2026-12-10 |
| Hevy 운동 라이브러리 | <https://www.hevyapp.com/features/exercise-library/> | 2026-12-10 |
| Strong App Store | <https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577> | 2026-12-10 |
| Fitbod App Store | <https://apps.apple.com/us/app/fitbod-gym-fitness-planner/id1041517543> | 2026-12-10 |
| JEFIT 블로그 | <https://www.jefit.com/blog/major-feature-update-new-2023-hd-video-exercise-demonstrations> | 2026-12-10 |
| JEFIT App Store | <https://apps.apple.com/us/app/jefit-workout-planner-gym-log/id449810000> | 2026-12-10 |
| 플랜핏 App Store | <https://apps.apple.com/us/app/id1511876936> | 2026-12-10 |
| Nike Training Club App Store | <https://apps.apple.com/us/app/nike-training-club-wellness/id301521403> | 2026-12-10 |
| CC BY-SA 4.0 | <https://creativecommons.org/licenses/by-sa/4.0/> | 2026-12-10 |
