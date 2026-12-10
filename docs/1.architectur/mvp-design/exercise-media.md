# 운동 미디어 설계 (그림·동작 애니메이션)

- 작업: FP-98 (상위: FP-93 운동 라이브러리 그림·동작 애니메이션 추가)
- 작성일: 2026-12-10
- 상태: 초안
- 기준 문서
  - [운동 동작 표현 방식과 이미지·애니메이션 에셋 소스 조사](../../0.refference/exercise-media-research.md) (이하 **조사**) 4장(라이선스), 5장(애니메이션 방식), 6장(권장안)
  - [현재 UI 진단](../../5.improvements/ui-audit.md) S-02·S-03 절
  - [기본 운동 시드 목록 v1](./exercise-seed.md) (이하 **T4**), [공통 UI·IA·내비게이션 명세](./ia-navigation.md) (이하 **IA**)
  - [사전조사 종합 요약](../pre-research-summary.md) Q-4
- 짝 문서: [운동 미디어 기능 정의서](../../2.feature/exercise-media.md)

> **확인 필요 두 가지**
> 1. 작업 지시는 UI 재설계 문서 `docs/5.improvements/ui-redesign.md`(T3)의 S-02·S-03 배치를 읽으라고 했지만, 이 브랜치에는 그 파일이 없다. 5장은 `ui-audit.md`의 진단과 현재 화면 구조를 근거로 배치를 정했다. T3가 합쳐지면 크기·간격만 T3에 맞춰 조정한다.
> 2. 작업 지시의 전제(free-exercise-db 이미지를 1순위로 번들)는 조사 4.1절 때문에 따르지 않았다. 이유는 1장에 있다.

---

## 1. 결정: 소스, 스타일, 애니메이션 방식, Q-4 결론

| 항목 | 결정 | 근거 |
| --- | --- | --- |
| Q-4 결론 | **기본 운동에 그림을 넣는다.** 결정일 2026-12-10 | 조사 2장: 확인한 6개 앱이 모두 움직이는 시연을 쓴다. S-02에서 운동을 모양으로 알아볼 단서가 없다는 점은 UI 진단이 지적했다 |
| 소스 | **자체 제작 SVG 일러스트** | 조사 4.1절: free-exercise-db의 Unlicense는 코드·데이터에만 해당하고, 저장소 소유자가 이미지 출처·저작권을 모른다고 답했다. 상업 앱에 번들하면 권리가 불확실하다. 조사 6.1절이 자체 제작을 권장한다 |
| 스타일 | 단색 실루엣·선 그림(사람 모양 관절 모델 + 장비 기호). 배경 투명 | 한 모델에서 141개를 같은 화풍으로 만든다. 단색이라 다크 모드에서 색만 바꿔 쓴다(2장) |
| 애니메이션 | **2프레임 크로스페이드**(시작 자세, 끝 자세) | 조사 5장: 용량이 가장 작고 `prefers-reduced-motion`으로 끄기 쉽다 |
| 재생 위치 | 상세(S-03)에서만 움직인다. 목록·피커는 첫 프레임 정지 | 조사 5장 결론, 배터리와 산만함 |
| 자산 위치 | 저장소 `public/exercise-media/{code}/`에 번들. 외부 URL 사용 안 함 | 오프라인 우선 PWA |
| 매핑 관리 | 시드 `code`를 키로 하는 정적 manifest JSON. Exercise 엔터티·Dexie 스키마·백업 포맷은 바꾸지 않는다 | 작업 가정 유지. DB 버전이 바뀌지 않는다 |
| 제작 범위 | 단계적. 동작 패턴 템플릿 53개 중 대표 템플릿부터 만들고, manifest에 없는 운동은 대체 이미지(6장)를 쓴다 | 조사 6.1절 "대표 동작부터". 사용자 확인 전까지 단계적으로 가는 쪽을 택했다 **(확인 필요)** |
| 대체 소스 | wger의 CC0 이미지 6장은 쓰지 않는다 | 수가 너무 적고(조사 4.2절) 화풍이 섞인다 |

free-exercise-db를 쓰지 않는 대신, 이 설계는 소스에 의존하지 않도록 manifest에 `source`·`license`를 둔다. 나중에 권리가 확인된 외부 이미지(예: WorkoutLabs 장당 구매)를 일부 운동에 섞어도 manifest만 바꾸면 된다.

---

## 2. 데이터 구조

### 2.1 manifest

파일: `src/data/seed/exerciseMedia.v1.json`. 시드 `exercises.v1.json`과 같은 위치·같은 버전 규칙(`v1`)을 쓴다.

```jsonc
{
  "version": 1,
  "entries": [
    {
      "code": "BARBELL_BENCH_PRESS",
      "frames": [
        "/exercise-media/BARBELL_BENCH_PRESS/0.svg",
        "/exercise-media/BARBELL_BENCH_PRESS/1.svg"
      ],
      "thumb": "/exercise-media/BARBELL_BENCH_PRESS/0.svg",
      "source": "self",
      "license": "own-work",
      "matchedFrom": "P01",
      "fallbackReason": null
    },
    {
      "code": "TREADMILL_RUN",
      "frames": [],
      "thumb": null,
      "source": null,
      "license": null,
      "matchedFrom": null,
      "fallbackReason": "CARDIO_MACHINE"
    }
  ]
}
```

| 필드 | 형식 | 설명 |
| --- | --- | --- |
| `code` | string | 시드 `code`. manifest 안에서 유일. 시드에 없는 값이면 검증 테스트가 실패한다 |
| `frames` | string[] | 재생 순서의 프레임 경로. 길이 2(시작, 끝). 빈 배열이면 대체 이미지 |
| `thumb` | string \| null | 목록·피커용 정지 이미지. 기본은 `frames[0]`과 같은 파일이라 별도 파일을 만들지 않는다 |
| `source` | `"self"` \| 외부 소스 이름 \| null | 이미지 출처. 지금은 `self`만 쓴다 |
| `license` | string \| null | `own-work`(자체 제작) 또는 외부 라이선스 식별자(SPDX 등). 9장 화면에 모아 표기 |
| `matchedFrom` | string \| null | 4장의 동작 패턴 템플릿 id(`P01`~`P53`). 소스가 외부일 때는 소스 쪽 id |
| `fallbackReason` | string \| null | `frames`가 비는 이유. `CARDIO_MACHINE`(장비 형상이 동작의 핵심), `NOT_YET`(템플릿은 있으나 아직 안 만듦) |

- 읽기 전용 정적 데이터다. 앱은 DB에 쓰지 않고 `exerciseMediaByCode: Map<string, MediaEntry>`를 한 번 만들어 쓴다.
- 조회 규칙: `isCustom=true`이거나 시드 `code`가 없으면 항상 대체 이미지. manifest에 항목이 없거나 `frames`가 비어도 대체 이미지.
- `matchedFrom`·`fallbackReason`은 앱 동작에는 쓰이지 않고 검증 테스트와 4장 표를 맞추는 데만 쓴다.
- 시드 `code`는 DB에 저장되지 않고(T4) 시드 JSON에서 오므로, 화면은 운동 `id`로 시드 `code`를 찾는 기존 경로를 쓴다. 시드 `id`↔`code` 대응은 `exercises.v1.json`에 있다.

### 2.2 바뀌지 않는 것

Dexie 스키마, `Exercise` 필드, 백업(JSON·CSV) 포맷, DB 버전. 이미지가 DB에 없으므로 가져오기·내보내기에도 영향이 없다.

---

## 3. 에셋 파이프라인

외부 이미지를 내려받지 않고, **포즈 데이터에서 SVG를 생성**한다. 조사 6.1절의 제작 방식을 따른다.

```
poses/{템플릿}.json  →  generate.ts  →  svgo 최적화  →  public/exercise-media/{code}/{0,1}.svg
(관절 각도·장비 기호)    (사람 모양 + 장비 그리기)        (용량 줄이기)
```

| 단계 | 내용 |
| --- | --- |
| 1. 포즈 정의 | 템플릿 하나(`P01` 등)에 시작·끝 자세의 관절 각도와 장비 기호(바벨·덤벨·머신·케이블·밴드)를 적는다. 같은 템플릿을 쓰는 운동은 장비·각도 매개변수만 바꾼다(인클라인이면 벤치 각도 +30°) |
| 2. 생성 | 스크립트 `scripts/exercise-media/generate.ts`가 템플릿과 운동별 매개변수를 읽어 프레임 SVG를 만들고 manifest 항목을 함께 쓴다 |
| 3. 최적화 | `svgo`로 숫자 자릿수와 불필요한 속성을 줄인다 |
| 4. 배치 | `public/exercise-media/{code}/0.svg`, `1.svg`. 폴더 이름은 시드 `code`를 그대로 쓴다 |
| 5. 검증 | Vitest가 manifest와 파일 존재·용량 예산을 확인한다(기능 정의서 AC-02, AC-03) |

프레임 규격

| 항목 | 값 |
| --- | --- |
| 형식 | SVG. 래스터 변환(WebP)은 하지 않는다. 벡터라 해상도와 무관하고 용량이 작다 |
| 화면 비율·viewBox | 4:3, `0 0 320 240` |
| 색 | 단색(`#000`), 배경 투명. 앱이 CSS `mask`로 `currentColor`를 입힌다(5장). SVG 안에 색·그라디언트·외부 참조를 쓰지 않는다 |
| 선 | 굵기 6(viewBox 기준), 둥근 끝. 몸통·팔다리는 선분과 원으로만 그린다 |

용량 예산 **(확인 필요)**

| 항목 | 상한 | 비고 |
| --- | --- | --- |
| 프레임 1장 | 60KB | 작업 지시의 값을 유지. 목표는 10KB 이하다(추론: 선분 수십 개 SVG) |
| 전체 | 15MB | 작업 지시의 값을 유지. 141개 × 2장 × 10KB는 약 2.8MB로 예상된다(추론, 샘플 제작 후 실측) |
| 서비스 워커 사전 캐시 | 전체 포함 | 오프라인에서도 보이게 한다. 용량이 문제가 되면 상세 진입 시 캐시하는 방식으로 바꾼다 |

---

## 4. 매칭 규칙과 141개 매핑 표

### 4.1 규칙

외부 소스를 쓰지 않으므로 "소스 id"는 **동작 패턴 템플릿 id**(`P01`~`P53`)다.

1. 같은 신체 움직임과 같은 자세 변화를 가진 운동은 하나의 템플릿을 공유한다. 장비 차이(바벨, 덤벨, 머신)는 템플릿 매개변수로 처리한다.
2. 그립·각도 변형(인클라인, 클로즈 그립, 스미스 머신)은 같은 템플릿에서 매개변수만 바꾼다.
3. 머신 운동은 사람이 앉은 자세와 움직이는 부분(손잡이, 패드)을 그리고 기계 몸체는 단순화한 윤곽으로만 그린다.
4. 동작보다 기구 형상이 핵심인 유산소 머신(트레드밀, 바이크, 로잉, 스텝밀, 일립티컬)과 아웃도어 런, 줄넘기는 템플릿을 만들지 않고 `CARDIO_MACHINE` 사유로 대체 이미지를 쓴다. 정지 자세 2장으로는 반복 동작이 전달되지 않는다.
5. 이름이 같아 보이는 운동도 템플릿에 억지로 넣지 않는다. 자세 변화가 크게 다르면 새 템플릿을 만든다(예: 파이크 푸시업은 푸시업 `P04`와 분리해 `P53`).
6. 표의 `matchedFrom`이 비어 있는 행은 모두 사유를 적었다. 사유가 `NOT_YET`인 행은 지금은 없다(전부 템플릿에 배정했다). 제작 단계에서 만들지 못한 템플릿이 생기면 해당 행을 `NOT_YET`으로 바꾼다.

### 4.2 동작 패턴 템플릿

| 템플릿 | 동작 | 운동 수 |
| --- | --- | --- |
| P01 | 누워서 밀기(벤치 계열) | 10 |
| P02 | 플라이·크로스오버 | 4 |
| P03 | 풀오버 | 1 |
| P04 | 푸시업 | 1 |
| P05 | 딥(평행봉·머신) | 3 |
| P06 | 벤치 딥 | 1 |
| P07 | 바닥에서 들기(데드리프트 계열) | 3 |
| P08 | 힙 힌지(루마니안 계열) | 4 |
| P09 | 엎드려 당기기(벤트오버 로우) | 3 |
| P10 | 인버티드 로우 | 1 |
| P11 | 위에서 아래로 당기기(풀다운·하이로우) | 4 |
| P12 | 턱걸이 | 3 |
| P13 | 앉아서 당기기(시티드 로우) | 2 |
| P14 | 백 익스텐션 | 1 |
| P15 | 슈러그 | 2 |
| P16 | 오버헤드 프레스 | 6 |
| P17 | 레터럴 레이즈 | 3 |
| P18 | 프런트 레이즈 | 1 |
| P19 | 리버스 플라이·밴드 풀어파트 | 3 |
| P20 | 페이스 풀·업라이트 로우 | 2 |
| P21 | 컬 | 11 |
| P22 | 푸시다운 | 2 |
| P23 | 오버헤드 트라이셉스 익스텐션 | 2 |
| P24 | 라잉 트라이셉스 익스텐션 | 1 |
| P25 | 킥백 | 1 |
| P26 | 리스트 컬 | 1 |
| P27 | 데드 행 | 1 |
| P28 | 스쿼트 | 7 |
| P29 | 레그 프레스·핵 스쿼트 | 3 |
| P30 | 레그 익스텐션 | 1 |
| P31 | 런지·스텝업 | 4 |
| P32 | 월 싯 | 1 |
| P33 | 힙 내전·외전 머신 | 2 |
| P34 | 레그 컬 | 2 |
| P35 | 힙 쓰러스트·브릿지 | 3 |
| P36 | 글루트 킥백·동키 킥 | 2 |
| P37 | 케틀벨 스윙 | 1 |
| P38 | 카프 레이즈 | 4 |
| P39 | 크런치·싯업 | 5 |
| P40 | 바이시클 크런치 | 1 |
| P41 | 라잉 레그 레이즈 | 1 |
| P42 | 행잉 레그·니 레이즈 | 2 |
| P43 | 러시안 트위스트 | 1 |
| P44 | 마운틴 클라이머 | 1 |
| P45 | ab 휠 롤아웃 | 1 |
| P46 | 플랭크 계열 | 3 |
| P47 | 버피 | 1 |
| P48 | 점핑 잭 | 1 |
| P49 | 클린·스러스터 | 2 |
| P50 | 터키시 겟업 | 1 |
| P51 | 배틀 로프 | 1 |
| P52 | 밴드 래터럴 워크 | 1 |
| P53 | 파이크 푸시업 | 1 |

### 4.3 시드 141개 매핑

| # | `code` | 영문명 | 템플릿 | 매칭 없음 사유 |
| --- | --- | --- | --- | --- |
| 1 | `BARBELL_BENCH_PRESS` | Barbell Bench Press | P01 | — |
| 2 | `INCLINE_BARBELL_BENCH_PRESS` | Incline Barbell Bench Press | P01 | — |
| 3 | `DECLINE_BARBELL_BENCH_PRESS` | Decline Barbell Bench Press | P01 | — |
| 4 | `DUMBBELL_BENCH_PRESS` | Dumbbell Bench Press | P01 | — |
| 5 | `INCLINE_DUMBBELL_BENCH_PRESS` | Incline Dumbbell Bench Press | P01 | — |
| 6 | `DUMBBELL_FLY` | Dumbbell Fly | P02 | — |
| 7 | `INCLINE_DUMBBELL_FLY` | Incline Dumbbell Fly | P02 | — |
| 8 | `MACHINE_CHEST_PRESS` | Machine Chest Press | P01 | — |
| 9 | `INCLINE_MACHINE_CHEST_PRESS` | Incline Machine Chest Press | P01 | — |
| 10 | `PEC_DECK_FLY` | Pec Deck Fly | P02 | — |
| 11 | `CABLE_CROSSOVER` | Cable Crossover | P02 | — |
| 12 | `SMITH_MACHINE_BENCH_PRESS` | Smith Machine Bench Press | P01 | — |
| 13 | `SMITH_MACHINE_INCLINE_BENCH_PRESS` | Smith Machine Incline Bench Press | P01 | — |
| 14 | `DUMBBELL_PULLOVER` | Dumbbell Pullover | P03 | — |
| 15 | `PUSH_UP` | Push-up | P04 | — |
| 16 | `CHEST_DIP` | Chest Dip | P05 | — |
| 17 | `WEIGHTED_DIP` | Weighted Dip | P05 | — |
| 18 | `CONVENTIONAL_DEADLIFT` | Conventional Deadlift | P07 | — |
| 19 | `BARBELL_ROW` | Bent-over Barbell Row | P09 | — |
| 20 | `ONE_ARM_DUMBBELL_ROW` | One-arm Dumbbell Row | P09 | — |
| 21 | `LAT_PULLDOWN` | Lat Pulldown | P11 | — |
| 22 | `CLOSE_GRIP_LAT_PULLDOWN` | Close-grip Lat Pulldown | P11 | — |
| 23 | `SEATED_CABLE_ROW` | Seated Cable Row | P13 | — |
| 24 | `T_BAR_ROW` | T-Bar Row | P09 | — |
| 25 | `SEATED_ROW_MACHINE` | Seated Row Machine | P13 | — |
| 26 | `HIGH_ROW_MACHINE` | Machine High Row | P11 | — |
| 27 | `STRAIGHT_ARM_PULLDOWN` | Straight-arm Pulldown | P11 | — |
| 28 | `PULL_UP` | Pull-up | P12 | — |
| 29 | `CHIN_UP` | Chin-up | P12 | — |
| 30 | `WEIGHTED_PULL_UP` | Weighted Pull-up | P12 | — |
| 31 | `INVERTED_ROW` | Inverted Row | P10 | — |
| 32 | `BACK_EXTENSION` | Back Extension | P14 | — |
| 33 | `RACK_PULL` | Rack Pull | P07 | — |
| 34 | `BARBELL_SHRUG` | Barbell Shrug | P15 | — |
| 35 | `DUMBBELL_SHRUG` | Dumbbell Shrug | P15 | — |
| 36 | `BARBELL_OVERHEAD_PRESS` | Barbell Overhead Press | P16 | — |
| 37 | `DUMBBELL_SHOULDER_PRESS` | Dumbbell Shoulder Press | P16 | — |
| 38 | `MACHINE_SHOULDER_PRESS` | Machine Shoulder Press | P16 | — |
| 39 | `SMITH_MACHINE_SHOULDER_PRESS` | Smith Machine Shoulder Press | P16 | — |
| 40 | `ARNOLD_PRESS` | Arnold Press | P16 | — |
| 41 | `DUMBBELL_LATERAL_RAISE` | Dumbbell Lateral Raise | P17 | — |
| 42 | `CABLE_LATERAL_RAISE` | Cable Lateral Raise | P17 | — |
| 43 | `MACHINE_LATERAL_RAISE` | Machine Lateral Raise | P17 | — |
| 44 | `DUMBBELL_FRONT_RAISE` | Dumbbell Front Raise | P18 | — |
| 45 | `BENT_OVER_LATERAL_RAISE` | Bent-over Lateral Raise | P19 | — |
| 46 | `REVERSE_PEC_DECK` | Reverse Pec Deck Fly | P19 | — |
| 47 | `FACE_PULL` | Face Pull | P20 | — |
| 48 | `BARBELL_UPRIGHT_ROW` | Barbell Upright Row | P20 | — |
| 49 | `LANDMINE_PRESS` | Landmine Press | P16 | — |
| 50 | `PIKE_PUSH_UP` | Pike Push-up | P53 | — |
| 51 | `BARBELL_CURL` | Barbell Curl | P21 | — |
| 52 | `EZ_BAR_CURL` | EZ-Bar Curl | P21 | — |
| 53 | `DUMBBELL_CURL` | Dumbbell Curl | P21 | — |
| 54 | `HAMMER_CURL` | Hammer Curl | P21 | — |
| 55 | `INCLINE_DUMBBELL_CURL` | Incline Dumbbell Curl | P21 | — |
| 56 | `CONCENTRATION_CURL` | Concentration Curl | P21 | — |
| 57 | `EZ_BAR_PREACHER_CURL` | EZ-Bar Preacher Curl | P21 | — |
| 58 | `MACHINE_BICEPS_CURL` | Machine Biceps Curl | P21 | — |
| 59 | `CABLE_CURL` | Cable Curl | P21 | — |
| 60 | `CABLE_TRICEPS_PUSHDOWN` | Cable Triceps Pushdown | P22 | — |
| 61 | `ROPE_TRICEPS_PUSHDOWN` | Rope Triceps Pushdown | P22 | — |
| 62 | `CABLE_OVERHEAD_TRICEPS_EXTENSION` | Cable Overhead Triceps Extension | P23 | — |
| 63 | `LYING_TRICEPS_EXTENSION` | Lying Triceps Extension (Skull Crusher) | P24 | — |
| 64 | `DUMBBELL_OVERHEAD_TRICEPS_EXTENSION` | Dumbbell Overhead Triceps Extension | P23 | — |
| 65 | `DUMBBELL_KICKBACK` | Dumbbell Triceps Kickback | P25 | — |
| 66 | `CLOSE_GRIP_BENCH_PRESS` | Close-grip Bench Press | P01 | — |
| 67 | `BENCH_DIP` | Bench Dip | P06 | — |
| 68 | `MACHINE_DIP` | Machine Dip | P05 | — |
| 69 | `BARBELL_WRIST_CURL` | Barbell Wrist Curl | P26 | — |
| 70 | `REVERSE_BARBELL_CURL` | Reverse Barbell Curl | P21 | — |
| 71 | `DEAD_HANG` | Dead Hang | P27 | — |
| 72 | `BARBELL_BACK_SQUAT` | Barbell Back Squat | P28 | — |
| 73 | `BARBELL_FRONT_SQUAT` | Barbell Front Squat | P28 | — |
| 74 | `SMITH_MACHINE_SQUAT` | Smith Machine Squat | P28 | — |
| 75 | `LEG_PRESS` | Leg Press | P29 | — |
| 76 | `HACK_SQUAT_MACHINE` | Machine Hack Squat | P29 | — |
| 77 | `V_SQUAT_MACHINE` | V-Squat Machine | P29 | — |
| 78 | `LEG_EXTENSION` | Leg Extension | P30 | — |
| 79 | `GOBLET_SQUAT` | Goblet Squat | P28 | — |
| 80 | `BULGARIAN_SPLIT_SQUAT` | Dumbbell Bulgarian Split Squat | P31 | — |
| 81 | `DUMBBELL_LUNGE` | Dumbbell Lunge | P31 | — |
| 82 | `DUMBBELL_STEP_UP` | Dumbbell Step-up | P31 | — |
| 83 | `BODYWEIGHT_SQUAT` | Bodyweight Squat | P28 | — |
| 84 | `BODYWEIGHT_LUNGE` | Bodyweight Lunge | P31 | — |
| 85 | `JUMP_SQUAT` | Jump Squat | P28 | — |
| 86 | `WALL_SIT` | Wall Sit | P32 | — |
| 87 | `HIP_ADDUCTION_MACHINE` | Hip Adduction Machine | P33 | — |
| 88 | `BARBELL_ROMANIAN_DEADLIFT` | Barbell Romanian Deadlift | P08 | — |
| 89 | `DUMBBELL_ROMANIAN_DEADLIFT` | Dumbbell Romanian Deadlift | P08 | — |
| 90 | `STIFF_LEG_DEADLIFT` | Stiff-leg Deadlift | P08 | — |
| 91 | `LYING_LEG_CURL` | Lying Leg Curl | P34 | — |
| 92 | `SEATED_LEG_CURL` | Seated Leg Curl | P34 | — |
| 93 | `GOOD_MORNING` | Good Morning | P08 | — |
| 94 | `BARBELL_HIP_THRUST` | Barbell Hip Thrust | P35 | — |
| 95 | `HIP_THRUST_MACHINE` | Hip Thrust Machine | P35 | — |
| 96 | `GLUTE_BRIDGE` | Glute Bridge | P35 | — |
| 97 | `CABLE_GLUTE_KICKBACK` | Cable Glute Kickback | P36 | — |
| 98 | `HIP_ABDUCTION_MACHINE` | Hip Abduction Machine | P33 | — |
| 99 | `SUMO_DEADLIFT` | Sumo Deadlift | P07 | — |
| 100 | `DUMBBELL_SUMO_SQUAT` | Dumbbell Sumo Squat | P28 | — |
| 101 | `KETTLEBELL_SWING` | Kettlebell Swing | P37 | — |
| 102 | `DONKEY_KICK` | Donkey Kick | P36 | — |
| 103 | `STANDING_CALF_RAISE_MACHINE` | Standing Calf Raise Machine | P38 | — |
| 104 | `SEATED_CALF_RAISE_MACHINE` | Seated Calf Raise Machine | P38 | — |
| 105 | `LEG_PRESS_CALF_RAISE` | Leg Press Calf Raise | P38 | — |
| 106 | `BODYWEIGHT_CALF_RAISE` | Bodyweight Calf Raise | P38 | — |
| 107 | `CRUNCH` | Crunch | P39 | — |
| 108 | `SIT_UP` | Sit-up | P39 | — |
| 109 | `DECLINE_SIT_UP` | Decline Sit-up | P39 | — |
| 110 | `BICYCLE_CRUNCH` | Bicycle Crunch | P40 | — |
| 111 | `LYING_LEG_RAISE` | Lying Leg Raise | P41 | — |
| 112 | `HANGING_LEG_RAISE` | Hanging Leg Raise | P42 | — |
| 113 | `CAPTAINS_CHAIR_KNEE_RAISE` | Captain's Chair Knee Raise | P42 | — |
| 114 | `RUSSIAN_TWIST` | Russian Twist | P43 | — |
| 115 | `MOUNTAIN_CLIMBER` | Mountain Climber | P44 | — |
| 116 | `AB_WHEEL_ROLLOUT` | Ab Wheel Rollout | P45 | — |
| 117 | `CABLE_CRUNCH` | Cable Crunch | P39 | — |
| 118 | `AB_CRUNCH_MACHINE` | Ab Crunch Machine | P39 | — |
| 119 | `PLANK` | Plank | P46 | — |
| 120 | `SIDE_PLANK` | Side Plank | P46 | — |
| 121 | `HOLLOW_BODY_HOLD` | Hollow Body Hold | P46 | — |
| 122 | `BURPEE` | Burpee | P47 | — |
| 123 | `JUMPING_JACK` | Jumping Jack | P48 | — |
| 124 | `POWER_CLEAN` | Power Clean | P49 | — |
| 125 | `BARBELL_THRUSTER` | Barbell Thruster | P49 | — |
| 126 | `KETTLEBELL_TURKISH_GET_UP` | Kettlebell Turkish Get-up | P50 | — |
| 127 | `BATTLE_ROPE` | Battle Rope | P51 | — |
| 128 | `TREADMILL_RUN` | Treadmill Running | — | CARDIO_MACHINE |
| 129 | `TREADMILL_WALK` | Treadmill Walking | — | CARDIO_MACHINE |
| 130 | `TREADMILL_INCLINE_WALK` | Treadmill Incline Walking | — | CARDIO_MACHINE |
| 131 | `OUTDOOR_RUN` | Outdoor Running | — | CARDIO_MACHINE |
| 132 | `STATIONARY_BIKE` | Stationary Bike | — | CARDIO_MACHINE |
| 133 | `RECUMBENT_BIKE` | Recumbent Bike | — | CARDIO_MACHINE |
| 134 | `AIR_BIKE` | Air Bike (Assault Bike) | — | CARDIO_MACHINE |
| 135 | `ROWING_MACHINE` | Rowing Machine | — | CARDIO_MACHINE |
| 136 | `STAIRMILL` | Stair Climber (Stepmill) | — | CARDIO_MACHINE |
| 137 | `ELLIPTICAL` | Elliptical Trainer | — | CARDIO_MACHINE |
| 138 | `JUMP_ROPE` | Jump Rope | — | CARDIO_MACHINE |
| 139 | `BAND_PULL_APART` | Band Pull-apart | P19 | — |
| 140 | `BAND_CURL` | Band Curl | P21 | — |
| 141 | `BAND_LATERAL_WALK` | Band Lateral Walk | P52 | — |

집계: 템플릿 배정 130개, 매칭 없음 11개(`CARDIO_MACHINE`). 합계 141개.

---

## 5. 화면

### 5.1 이미지 표시 컴포넌트

`ExerciseMedia` 한 컴포넌트를 목록·상세·피커가 함께 쓴다. 입력은 운동(시드 `code` 또는 사용자 정의 여부, 주 근육, 기록 유형)과 변형(`thumb` \| `player`).

- 프레임은 `<img>`가 아니라 `<span>`에 `mask-image: url(...)`, `background-color: currentColor`로 그린다. SVG를 단색 실루엣으로 만들었으므로 다크·라이트에서 글자색을 따라간다.
- 타일 배경은 주 근육 색 토큰의 옅은 톤이다: `color-mix(in oklch, var(--muscle-{주 근육}) 14%, var(--background))`. UI 진단이 "부위 색 토큰이 목록에서 쓰이지 않는다"고 지적한 부분을 이 타일이 채운다.
- 그림 색은 `--foreground`다. 근육 색 위의 대비는 구현 단계에서 라이트·다크 모두 4.5:1 이상인지 측정한다(검증은 AC-09).

### 5.2 S-02 운동 라이브러리 목록

| 항목 | 값 |
| --- | --- |
| 위치 | 행 왼쪽 |
| 크기 | 56×56px(정사각 타일, 내부 그림은 4:3을 가운데 맞춤), 모서리 `--radius` 한 단계 |
| 내용 | 첫 프레임 정지. 움직이지 않는다 |
| 행 높이 | 최소 72px. 이름, 메타(부위·장비)는 그대로 오른쪽에 둔다 |
| 이름·메타 | 바꾸지 않는다. 이미지가 정보를 대신하지 않으므로 이름 텍스트는 유지한다 |
| 선택 모드 | 이미지는 같고, 선택 표시(체크)는 오른쪽에 둔다 |
| 터치 영역 | 행 전체 44px 이상. 이미지는 탭 대상이 아니다 |

360px에서 한 화면에 보이는 운동은 현재 10개 남짓이고 행이 커져 줄어든다. 필터 칩 줄 높이 조정은 T3의 몫이라 이 문서에서 정하지 않는다.

### 5.3 S-03 운동 상세 플레이어

| 항목 | 값 |
| --- | --- |
| 위치 | 제목 영역 바로 아래, 기록·추이보다 위 |
| 크기 | 너비 100%, 최대 480px, 비율 4:3. PC(1024)에서는 본문 폭 안 가운데 |
| 재생 | 진입하면 자동 재생. 프레임 간격 900ms, 전환은 `opacity` 크로스페이드 300ms. 처음→끝→처음 순으로 계속 반복 |
| 컨트롤 | 이미지 오른쪽 아래에 정지·재생 토글 버튼(44×44px). 아이콘 `Pause`/`Play`. `aria-label`은 `동작 시연 정지`·`동작 시연 재생` |
| 정지 시 | 현재 프레임에서 멈춘다. 다시 누르면 이어서 재생 |
| 화면 이탈 | 탭이 숨겨지면(`visibilitychange`) 타이머를 멈추고, 돌아오면 이어 재생한다 |
| 프레임 없음 | 6장 대체 이미지를 같은 크기로 보이고 컨트롤은 숨긴다 |
| 삭제된 사용자 정의 운동 | 대체 이미지, 컨트롤 없음 |

`prefers-reduced-motion: reduce`일 때의 동작은 7장이다.

### 5.4 루틴·세션 피커

- 루틴 편집(S-06)의 운동 행, 세션(S-08)의 운동 헤더, 선택 모드 S-02 목록에 같은 `ExerciseMedia`를 `thumb` 변형으로 쓴다.
- 크기: S-06·S-08 행은 40×40px, 선택 모드 S-02는 5.2절과 같은 56px.
- 세션 중에는 첫 프레임 정지다. 세트 입력에 시선이 가야 하므로 움직임을 두지 않는다.
- 터치 영역과 레이아웃은 기존 행을 유지하고 왼쪽에 타일만 더한다.

---

## 6. 대체 이미지

적용 조건: ① 사용자 정의 운동(`isCustom=true`) ② 시드 운동이지만 manifest에 항목이 없거나 `frames`가 빔 ③ 프레임 로딩 실패(`onerror` 또는 `mask-image`가 안 불러와진 경우, 이미지는 `Image()` 사전 로드로 확인).

| 요소 | 규칙 |
| --- | --- |
| 배경 | 5.1절 타일과 같다: 주 근육 색 토큰의 옅은 톤. 사용자 정의 운동도 주 근육이 있으므로 같은 색을 쓴다 |
| 아이콘 | `lucide-react` 아이콘 하나를 가운데에 둔다. 기록 유형·부위로 고른다: `DURATION` → `Timer`, `CARDIO` → `Activity`, `FULL_BODY` → `PersonStanding`, 나머지 → `Dumbbell` |
| 아이콘 색 | `--foreground`의 70% 투명도 |
| 움직임 | 없다 |
| 컨트롤 | 상세에서도 정지·재생 버튼을 보이지 않는다 |
| 대체 텍스트 | 7장 규칙을 따른다. 대체 이미지는 장식이므로 `aria-hidden` |

대체 이미지는 "이미지가 없다"는 문구를 보이지 않는다. 오류가 아니라 정상 상태이기 때문이다. 로딩 실패는 콘솔에 한 줄 남긴다(기존 `console.error` 방식).

사용자가 직접 사진을 올리는 기능은 이번 범위에 없다(5장 개선 항목 후보).

---

## 7. 접근성

| 항목 | 규칙 |
| --- | --- |
| 대체 텍스트 | 상세 플레이어는 `role="img"`, `aria-label="{운동 이름} 동작 시연"`. 목록·피커 타일은 옆에 이름 텍스트가 있으므로 `aria-hidden="true"`로 두어 같은 이름이 두 번 읽히지 않게 한다. 프레임 전환은 알리지 않는다 |
| 움직임 줄이기 | `prefers-reduced-motion: reduce`이면 자동 재생하지 않고 첫 프레임에서 멈춘다. 크로스페이드 전환도 쓰지 않는다. 사용자가 재생 버튼을 누르면 그때 재생한다(전환 없이 프레임 교체) |
| 일시정지(WCAG 2.2.2) | 5초 넘게 자동으로 움직이는 정보에는 정지 수단이 있어야 한다. 5.3절의 토글 버튼이 이를 충족한다. 키보드로 접근 가능하고 포커스 표시가 보인다 |
| 깜빡임(WCAG 2.3.1) | 크로스페이드라 초당 3회 넘는 깜빡임이 없다. 간격 900ms |
| 대비 | 그림(`--foreground`)과 타일 배경의 대비 4.5:1 이상. 라이트·다크 모두 |
| 상태 알림 | 정지·재생 토글은 `aria-pressed`가 아니라 `aria-label` 교체로 상태를 전한다 |

---

## 8. 성능

| 항목 | 규칙 |
| --- | --- |
| 지연 로딩 | 목록 타일은 화면 밖 행의 이미지를 불러오지 않는다. `mask-image`는 `loading=lazy`가 없으므로 `IntersectionObserver`로 보일 때 `url()`을 붙인다. 구현이 복잡하면 `<img loading="lazy" decoding="async">`를 쓰고 SVG를 `filter`로 색칠하는 방식으로 바꾼다 **(확인 필요)** |
| 디코딩 | `<img>`를 쓰는 경우 `decoding="async"` |
| 가상화 | 하지 않는다. 시드가 141개이고 타일이 정적이라 행 수는 문제가 되지 않는다. 사용자 정의 운동이 많이 늘어 300개를 넘으면 다시 본다 |
| 동시 움직임 | 움직이는 이미지는 S-03의 한 개뿐이다 |
| 사전 로드 | S-03 진입 시 프레임 1(끝 자세)을 즉시 불러 첫 크로스페이드에서 깜빡이지 않게 한다 |
| 캐시 | 서비스 워커가 `/exercise-media/**`를 사전 캐시한다. 오프라인에서도 같은 화면이 나와야 한다 |
| 번들 | 이미지는 JS 번들에 넣지 않고 정적 파일로 둔다. manifest JSON만 번들에 들어간다(약 30KB 예상, 추론) |

---

## 9. 라이선스 표기

- 자체 제작 일러스트는 앱 코드와 같은 조건으로 배포한다. 저작권자는 저장소 소유자다. 외부 저작물은 포함하지 않는다.
- `public/exercise-media/LICENSE.md`를 둔다. 내용: 일러스트가 이 프로젝트가 직접 만든 것이고 어떤 조건으로 쓸 수 있는지(저장소 기본 라이선스를 따름), 작성 도구(생성 스크립트).
- 설정 > 앱 정보 > 오픈소스 라이선스 시트(`SETTINGS_TEXTS`·`OPEN_SOURCE_LICENSES`)에 줄을 하나 더한다: `운동 일러스트 — 자체 제작`.
- 외부 이미지를 섞게 되면 manifest의 `source`·`license`로 항목을 모아 같은 시트에 저작자와 라이선스를 적는다. CC-BY-SA처럼 동일 조건 배포 의무가 있는 이미지는 법률 검토 전에는 넣지 않는다(조사 4.2절).
- 기존 [기본 운동 시드](./exercise-seed.md) 7장의 "이미지 없이 시작" 문구는 이 문서가 대체한다. 시드 데이터(이름·부위·장비) 자체의 출처 표기는 바뀌지 않는다.

---

## 10. 작업 순서와 위험

세부 작업과 완료 조건은 [기능 정의서](../../2.feature/exercise-media.md)에 있다.

| 순서 | 내용 |
| --- | --- |
| S5 | manifest 스키마·검증 테스트, `ExerciseMedia` 컴포넌트(대체 이미지, 재생 컨트롤, reduced-motion) |
| S6 | 에셋 제작: 포즈 템플릿·생성 스크립트, 대표 템플릿부터 SVG 생성, 용량 점검 |
| S7 | 화면 적용(S-02, S-03, 피커), 라이선스 표기, 서비스 워커 캐시, E2E |

| 위험 | 대응 |
| --- | --- |
| 53개 템플릿 제작량이 크다 | 운동 수가 많은 템플릿(P01 10개, P21 11개, P28 7개)부터. 못 만든 템플릿은 `NOT_YET`으로 두고 대체 이미지를 쓴다 |
| 단색 실루엣만으로 운동 구분이 어렵다 | S6에서 대표 3개를 먼저 만들어 사용자에게 보이고 스타일을 확정한다 **(확인 필요)** |
| 근육 색 위 대비가 부족하다 | 타일 배경을 옅은 톤으로 두고 그림은 `--foreground`를 쓴다. 대비는 측정으로 확인한다 |
| 용량이 예산을 넘는다 | `svgo` 설정 조정, 선분 수 제한 |
