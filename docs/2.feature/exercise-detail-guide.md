# 운동 상세 설명 강화(F-EX-G) 기능 정의서

- 작업: FP-109 (상위: FP-107 운동 상세 설명 강화)
- 작성일: 2026-12-11
- 상태: 초안
- 대상 화면: S-03 운동 상세
- 기준 문서
  - [운동 상세 설명 표현 방식 조사](../0.refference/exercise-detail-guide-research.md) (이하 **조사**). 권장안 7장을 따른다.
  - [운동 라이브러리(F-EX) 상세 기능 명세](./mvp-spec/exercise-library.md)
  - [운동 미디어(F-EX-M) 기능 정의서](./exercise-media.md)와 [운동 미디어 설계](../1.architectur/mvp-design/exercise-media.md)
  - [데이터 모델 v1](../1.architectur/mvp-design/data-model-v1.md), [운동 시드](../1.architectur/mvp-design/exercise-seed.md)
  - [디자인 토큰](../1.architectur/design-system/design-tokens.md) 3.5절(`--muscle-*`)

이 문서는 조사의 권장안(후보 C 단계 적용)을 구현할 수 있는 규칙과 완료 조건(AC)으로 옮긴다. 결정이 안 된 값은 **(확인 필요)** 로 표시했다.

---

## 1. 범위와 범위 밖

### 1.1 범위

| ID | 기능 | MoSCoW | 화면 |
| --- | --- | --- | --- |
| F-EX-G-01 | 세부 근육 분류 체계(근육 ID → 상위 `MUSCLE_GROUPS`) | S | S-03 |
| F-EX-G-02 | 설명 매니페스트 조회(시드 `code` 기준) | S | S-03 |
| F-EX-G-03 | 근육 지도(앞·뒷면 SVG, 주동·보조 표시, 이름 목록) | S | S-03 |
| F-EX-G-04 | 국면별 동작 카드(설명·큐·호흡) | S | S-03 |
| F-EX-G-05 | 흔한 실수·팁·출처 표시 | S | S-03 |
| F-EX-G-06 | 국면과 동작 시연 프레임 연동 | C | S-03 |
| F-EX-G-07 | 사용자 정의 운동의 근육 지도 | S | S-03 |

- 기존 F-EX-01~07(M)은 바꾸지 않는다. 이 기능은 S(Should)다. 설명이 없어도 S-03은 지금처럼 동작해야 한다.
- 이 기능은 S-03(운동 상세)만 바꾼다. S-02·S-06·S-08 목록·피커는 바꾸지 않는다.

### 1.2 범위 밖

| 항목 | 처리 |
| --- | --- |
| 그림·애니메이션 제작(SVG 프레임 추가·수정, 3프레임 이상 확장) | **FP-93 범위.** 이 문서는 다루지 않는다. `frameRef`는 기존 프레임 0·1만 가리킨다 |
| DB 스키마 변경 | 하지 않는다. Dexie 버전, `Exercise` 필드, 백업(JSON·CSV) 포맷은 그대로다 |
| `MUSCLE_GROUPS` 13개와 `primaryMuscle`·`secondaryMuscles` 변경 | 하지 않는다(1.3절) |
| 사용자 정의 운동의 설명 콘텐츠 입력 | 하지 않는다. 지도만 보인다(5.6절). 개선 항목 후보 |
| 외부 인체 지도 에셋·외부 API | 쓰지 않는다. 지도는 저장소 안에서 직접 그린 SVG다 |
| 성별별 체형 | 하지 않는다. **가정: 성별 구분이 없는 중립 체형 하나**를 쓴다 |
| 변형 운동 목록 | 하지 않는다. 시드가 변형을 별개 항목으로 가진다(조사 2장) |
| 영상·음성 안내 | 하지 않는다 |
| 141개 전체 가이드 작성 | 이 문서의 AC는 매니페스트 형식과 화면 규칙이다. 작성 분량은 7장 작업 순서에서 운동군별로 나눈다 |

### 1.3 기존 MUSCLE_GROUPS 호환 방침

- `src/domain/enums.ts`의 `MUSCLE_GROUPS` 13개(`CHEST, BACK, SHOULDERS, BICEPS, TRICEPS, FOREARMS, ABS, QUADRICEPS, HAMSTRINGS, GLUTES, CALVES, FULL_BODY, CARDIO`)와 `Exercise.primaryMuscle`·`secondaryMuscles`는 **그대로 둔다.**
- 세부 근육 ID는 상위 그룹 하나에 묶이는 **별도 체계**다. 세부 근육은 DB·내보내기·통계에 저장하거나 쓰지 않는다. 통계와 내보내기는 지금처럼 13개 값만 본다.
- 색은 상위 그룹의 `--muscle-*` 토큰과 `src/ui/lib/muscleTint.ts`를 다시 쓴다. 새 색 토큰을 만들지 않는다.

### 1.4 FP-93과의 경계

| 구분 | FP-93(운동 미디어) | 이 기능(FP-109 이후) |
| --- | --- | --- |
| 다루는 것 | 2프레임 SVG 그림, 재생 컴포넌트, `exerciseMedia.v1.json` | 근육 분류, 설명 텍스트, 근육 지도, 가이드 화면 |
| 프레임 | 만들고 고친다 | 읽기만 한다. `frameRef` 0·1로 가리킨다 |
| 파일 | `public/exercise-media/**`, `exerciseMedia.v1.json` | `exerciseGuide.v1.json`, 근육 지도 SVG, 가이드 컴포넌트 |
| 겹치는 곳 | S-03 플레이어 | 플레이어에 현재 프레임 번호를 받아 국면 카드를 강조한다(5.4절). 플레이어의 재생 규칙(F-EX-M-03)은 바꾸지 않는다 |

---

## 2. 세부 근육 분류 체계

근육 ID는 대문자 snake case이고 정의서·매니페스트·코드에서 같은 값을 쓴다. 상위 그룹은 `MUSCLE_GROUPS` 값이다. `FULL_BODY`, `CARDIO`는 세부 근육이 없다.

면 열: `앞` = 앞면 지도에만, `뒤` = 뒷면 지도에만, `앞·뒤` = 양쪽 지도에 영역이 보인다.

| # | 근육 ID | 한국어명 | 영문명 | 상위 그룹 | 면 |
| --- | --- | --- | --- | --- | --- |
| 1 | `CHEST_UPPER` | 대흉근 상부(쇄골부) | Pectoralis major, clavicular head | `CHEST` | 앞 |
| 2 | `CHEST_MID` | 대흉근 중부(흉골부) | Pectoralis major, sternal head | `CHEST` | 앞 |
| 3 | `CHEST_LOWER` | 대흉근 하부(복부) | Pectoralis major, costal/abdominal head | `CHEST` | 앞 |
| 4 | `LATS` | 광배근 | Latissimus dorsi | `BACK` | 뒤 |
| 5 | `TRAPS_UPPER` | 상부 승모근 | Upper trapezius | `BACK` | 뒤 |
| 6 | `TRAPS_MID_LOWER` | 중·하부 승모근 | Middle and lower trapezius | `BACK` | 뒤 |
| 7 | `RHOMBOIDS` | 능형근 | Rhomboids | `BACK` | 뒤 |
| 8 | `ERECTORS` | 척추기립근 | Erector spinae | `BACK` | 뒤 |
| 9 | `DELT_FRONT` | 삼각근 전면 | Anterior deltoid | `SHOULDERS` | 앞 |
| 10 | `DELT_SIDE` | 삼각근 측면 | Lateral deltoid | `SHOULDERS` | 앞·뒤 |
| 11 | `DELT_REAR` | 삼각근 후면 | Posterior deltoid | `SHOULDERS` | 뒤 |
| 12 | `ROTATOR_CUFF` | 회전근개 | Rotator cuff | `SHOULDERS` | 뒤 |
| 13 | `BICEPS_BRACHII` | 상완이두근 | Biceps brachii | `BICEPS` | 앞 |
| 14 | `BRACHIALIS` | 상완근 | Brachialis | `BICEPS` | 앞 |
| 15 | `TRICEPS_LONG` | 상완삼두근 장두 | Triceps brachii, long head | `TRICEPS` | 뒤 |
| 16 | `TRICEPS_LAT_MED` | 상완삼두근 외측·내측두 | Triceps brachii, lateral and medial heads | `TRICEPS` | 뒤 |
| 17 | `FOREARM_FLEXORS` | 전완 굴근 | Forearm flexors | `FOREARMS` | 앞 |
| 18 | `FOREARM_EXTENSORS` | 전완 신근(완요골근 포함) | Forearm extensors, brachioradialis | `FOREARMS` | 뒤 |
| 19 | `RECTUS_ABDOMINIS` | 복직근 | Rectus abdominis | `ABS` | 앞 |
| 20 | `OBLIQUES` | 복사근 | Obliques | `ABS` | 앞 |
| 21 | `QUAD_RECTUS_FEMORIS` | 대퇴직근 | Rectus femoris | `QUADRICEPS` | 앞 |
| 22 | `QUAD_VASTUS` | 광근군(외측·내측·중간) | Vastus lateralis, medialis, intermedius | `QUADRICEPS` | 앞 |
| 23 | `BICEPS_FEMORIS` | 대퇴이두근 | Biceps femoris | `HAMSTRINGS` | 뒤 |
| 24 | `SEMI_TENDINOSUS_MEMBRANOSUS` | 반건양근·반막양근 | Semitendinosus, semimembranosus | `HAMSTRINGS` | 뒤 |
| 25 | `GLUTEUS_MAXIMUS` | 대둔근 | Gluteus maximus | `GLUTES` | 뒤 |
| 26 | `GLUTEUS_MEDIUS_MINIMUS` | 중둔근·소둔근 | Gluteus medius, minimus | `GLUTES` | 뒤 |
| 27 | `GASTROCNEMIUS` | 비복근 | Gastrocnemius | `CALVES` | 뒤 |
| 28 | `SOLEUS` | 가자미근 | Soleus | `CALVES` | 뒤 |

규칙

1. 세부 근육은 28개다. 상위 그룹마다 2~5개이고(`CHEST` 3, `BACK` 5, `SHOULDERS` 4, 나머지 2), `FULL_BODY`·`CARDIO`는 0개다.
2. 근육 ID는 상위 그룹 하나에만 속한다. 매핑표는 `src/domain`의 상수로 한 곳에 둔다(파일명 **(확인 필요)**).
3. 한국어명은 화면에 쓰고, 영문명은 매니페스트 검수와 출처 대조에 쓴다.
4. 목록에 없는 근육(내전근, 전경골근, 심부 복횡근, 장요근 등)은 이번 범위에서 지도와 매니페스트에 쓰지 않는다. 필요해지면 ID를 추가한다. 상위 그룹이 마땅치 않은 근육(내전근 등)의 처리는 **(확인 필요)**.
5. 근육 구분의 근거는 ACE·ExRx 등 공개 자료다. 정확한 분류와 각 운동의 근육 지정에 쓴 URL과 확인 날짜는 매니페스트의 `sources`에 남긴다(3.2절). 이 표의 구분은 조사 4장의 제안을 정의로 옮긴 것이며, 매니페스트 작성 단계에서 ACE·ExRx로 대조해 고친다.

---

## 3. 설명 매니페스트 형식

### 3.1 파일과 조회

- 경로는 `src/data/seed/exerciseGuide.v1.json`이다(가정). 최상위는 항목 배열이고, 시드 `code`가 키다.
- 시드 운동에만 항목이 있다. 시드 운동이어도 항목이 없을 수 있고, 그때는 지도만 보인다(5.6절).
- 로딩·검증은 기존 `exerciseMedia.ts`·`schemas/exerciseMedia.ts`와 같은 방식(Zod 스키마 + 조회 함수)으로 한다. 스키마 파일 위치는 **(확인 필요)**.
- `public/`이 아닌 `src/data/seed/`에 둔다. 번들에 포함되어 오프라인에서도 보인다.

### 3.2 항목 필드

항목(Guide)

| 필드 | 타입 | 필수 | 규칙 |
| --- | --- | --- | --- |
| `code` | string | 필수 | `exercises.v1.json`에 있는 시드 `code`. 파일 안에서 중복 불가 |
| `primaryMuscles` | MuscleId[] | 필수 | 2장의 근육 ID. 1~4개. 중복 불가. 주동근. 시드 운동의 `primaryMuscle`이 `FULL_BODY`·`CARDIO`면 빈 배열 허용 |
| `secondaryMuscles` | MuscleId[] | 필수 | 같은 규칙. 0~8개. `primaryMuscles`와 겹치면 안 된다. 보조·협동·안정근 |
| `phases` | Phase[] | 필수 | 1~6개. 배열 순서가 동작 순서 |
| `commonMistakes` | string[] | 필수 | 0~5개. 항목당 1~120자 |
| `tips` | string[] | 필수 | 0~5개. 항목당 1~120자 |
| `sources` | Source[] | 필수 | 1개 이상 |

국면(Phase)

| 필드 | 타입 | 필수 | 규칙 |
| --- | --- | --- | --- |
| `title` | string | 필수 | 1~20자. 예: `시작 자세`, `내리기`, `밀어 올리기` |
| `description` | string | 필수 | 1~200자. 한국어 평서문 |
| `cues` | string[] | 필수 | 0~4개. 항목당 1~60자. 짧은 동작 신호 |
| `breathing` | string \| null | 필수 | 1~40자 또는 `null`(호흡 안내 없음). 키는 생략하지 않는다 |
| `frameRef` | `0` \| `1` \| `null` | 필수 | 이 국면과 맞는 동작 시연 프레임 번호. 맞는 프레임이 없으면 `null`. 2 이상은 쓰지 않는다 |

출처(Source)

| 필드 | 타입 | 필수 | 규칙 |
| --- | --- | --- | --- |
| `title` | string | 필수 | 자료 이름 |
| `url` | string | 필수 | `https://`로 시작하는 URL |
| `checkedAt` | string | 필수 | 확인 날짜. `YYYY-MM-DD` |

### 3.3 형식 예

```json
{
  "code": "TRICEPS_DIP",
  "primaryMuscles": ["TRICEPS_LAT_MED", "TRICEPS_LONG"],
  "secondaryMuscles": ["CHEST_LOWER", "DELT_FRONT"],
  "phases": [
    { "title": "시작 자세", "description": "…", "cues": ["…"], "breathing": "들이마신다", "frameRef": 0 },
    { "title": "밀어 올리기", "description": "…", "cues": [], "breathing": null, "frameRef": 1 }
  ],
  "commonMistakes": ["…"],
  "tips": ["…"],
  "sources": [{ "title": "…", "url": "https://…", "checkedAt": "2026-12-11" }]
}
```

예의 `code`와 문구는 형식을 보이기 위한 것이다. 실제 `code`는 시드에서 확인한다.

### 3.4 콘텐츠 규칙

1. 한국어로 쓴다. 의학적 효능·부상 치료를 단정하지 않고 동작 설명에 머문다.
2. 근육 지정(`primaryMuscles`·`secondaryMuscles`)은 공개 자료로 확인하고 `sources`에 남긴다. 자료에서 확인하지 못한 근육은 넣지 않는다.
3. `frameRef`는 프레임 0(시작)·1(끝)이 실제 자세와 맞을 때만 붙인다. 애매하면 `null`로 둔다.

---

## 4. 매니페스트와 시드의 상위 그룹 일치 규칙

세부 근육의 상위 그룹을 `group(m)`이라 하고, 시드 운동의 `primaryMuscle`을 P, `secondaryMuscles`를 S라 한다. 매니페스트 항목마다 다음이 모두 참이어야 한다.

1. `code`가 시드에 있다(대소문자 포함 일치).
2. P가 `FULL_BODY`·`CARDIO`가 아니면 `primaryMuscles`의 상위 그룹 중에 P가 있다.
3. 모든 세부 근육의 상위 그룹은 `{P} ∪ S` 안에 있다. 시드에 없는 그룹의 근육을 넣을 수 없다.
4. S의 각 그룹은 `primaryMuscles`와 `secondaryMuscles`를 합친 상위 그룹 안에 하나 이상 있다. 시드가 보조로 적은 부위가 지도에서 빠지면 안 된다.
5. P가 `FULL_BODY`·`CARDIO`이면 2~4번을 적용하지 않고 `primaryMuscles`는 빈 배열이다. 이때 지도에 무엇을 보일지는 **(확인 필요)**(후보: 지도 없이 국면 카드만).
6. 시드의 `primaryMuscle`·`secondaryMuscles`가 바뀌면 이 규칙 검사가 실패해 매니페스트 갱신이 필요하다는 신호가 된다.

세부 근육 지정이 시드 보다 좁은 것(예: 시드 `TRICEPS`, 매니페스트 `TRICEPS_LONG`)은 허용한다. 반대로 시드의 그룹을 넓히거나 바꾸는 일은 이 기능에서 하지 않는다.

---

## 5. 화면 구성 (S-03)

S-03의 기존 영역(동작 시연 플레이어, 기본 정보, 편집·삭제 진입, 기록·1RM)은 그대로 두고, 아래 영역을 플레이어 아래에 더한다. 치수·간격은 디자인 토큰을 따른다 **(확인 필요: 정확한 치수는 T3 UI 개편과 맞춘다)**.

### 5.1 근육 지도 (F-EX-G-03)

- 앞면·뒷면 인체 SVG 두 개를 나란히 보인다. 중립 체형 하나이고 저장소 안에서 직접 그린다.
- 주동근은 상위 그룹의 `--muscle-*` 색으로 채운다. 보조근은 같은 색의 옅은 채움 + 점선 윤곽으로 구분한다. 색만으로 구분하지 않는다.
- 해당 없는 영역은 중립 회색이다. 선택된 근육이 없는 면은 그대로 보이되 흐리게 한다 **(확인 필요)**.
- 지도 옆(또는 아래)에 **근육 이름 목록**을 `주동근`·`보조근` 두 묶음으로 보인다. 지도가 주는 정보는 모두 이 목록에도 있어야 한다.
- 지도 SVG는 장식이다(`aria-hidden="true"`). 의미는 이름 목록이 전한다.

### 5.2 국면 카드 (F-EX-G-04)

- `phases` 순서대로 카드를 쌓는다. 카드마다 번호·`title`·`description`, `cues`(있을 때만), `breathing`(`null`이 아닐 때만 `호흡: …`)을 보인다.
- `frameRef`가 있으면 카드에 `시연 보기`(또는 해당 프레임 썸네일) 컨트롤을 둔다(5.4절).
- 카드는 접지 않는다. 국면 수는 최대 6개라 길이가 제한된다.

### 5.3 흔한 실수·팁 (F-EX-G-05)

- `commonMistakes`가 있으면 `흔한 실수`, `tips`가 있으면 `팁` 제목 아래 목록으로 보인다. 둘 다 비면 영역을 그리지 않는다. 빈 제목만 남기지 않는다.
- 맨 아래에 `sources`를 `출처` 목록(자료 이름 + 확인 날짜, 링크)으로 보인다. 링크는 새 창에서 연다.

### 5.4 애니메이션 연동 (F-EX-G-06)

- 플레이어가 지금 보이는 프레임 번호(0·1)를 부모에 알리면, `frameRef`가 같은 국면 카드를 강조한다(테두리·배경 + 현재 단계라는 텍스트 표식). 강조는 색만으로 하지 않는다.
- 카드의 `시연 보기`를 누르면 플레이어를 정지하고 해당 프레임을 보인다. 플레이어의 정지·재생 버튼은 F-EX-M-03 규칙대로 남는다.
- 플레이어에 프레임이 없는 운동(대체 이미지)은 연동하지 않고 강조 없이 카드만 보인다.
- `prefers-reduced-motion: reduce`에서는 플레이어가 첫 프레임에 멈추므로 프레임 0 국면만 강조한다. 카드 강조에 전환 애니메이션을 쓰지 않는다.
- 연동 방식(콜백 prop 대 상태 공유)은 **(확인 필요)**. 플레이어의 기존 AC(AC-EXM-06~09)를 깨면 안 된다.

### 5.5 접근성

- 국면 카드 목록은 순서 있는 목록(`ol`)이고, 목록 제목은 `동작 단계`다.
- 지도 SVG는 `aria-hidden`이며, 근육 이름 목록이 스크린 리더용 대체다. 목록 제목은 `주동근`, `보조근`이다.
- 현재 단계 강조는 `aria-current="step"`과 눈에 보이는 `지금 단계` 텍스트를 함께 쓴다. 프레임이 바뀔 때마다 스크린 리더가 읽지 않게 `aria-live`는 쓰지 않는다.
- 근육 색과 배경의 대비는 기존 `--muscle-*` 토큰이 이미 3:1 이상이다(디자인 토큰 문서의 대비 표). 지도의 윤곽선과 점선 구분은 색에 의존하지 않는다.
- 터치 대상(`시연 보기`)은 44×44px 이상이다.

### 5.6 사용자 정의 운동과 설명 없는 운동 (F-EX-G-07)

| 경우 | 지도 | 국면·실수·팁·출처 |
| --- | --- | --- |
| 시드 운동 + 매니페스트 항목 있음 | 세부 근육 단위(주동·보조) | 보인다 |
| 시드 운동 + 항목 없음 | 상위 그룹 단위. `primaryMuscle`은 주동, `secondaryMuscles`는 보조로 그룹 전체 영역을 칠한다 | 영역 자체를 그리지 않는다 |
| 사용자 정의 운동 | 위와 같음 | 같음 |
| `primaryMuscle`이 `FULL_BODY`·`CARDIO`이고 항목 없음 | 지도를 그리지 않는다 **(확인 필요)** | 그리지 않는다 |

- "설명 없음" 같은 결핍을 알리는 문구를 쓰지 않는다. 있는 정보만 보인다(F-EX-M-04와 같은 태도).

### 5.7 다크 테마

- 지도의 채움·윤곽·중립 영역은 CSS 변수로 칠해 라이트·다크가 토큰 값으로 바뀐다. 하드코딩한 색을 쓰지 않는다.
- 중립 회색 영역(해당 없음)의 토큰은 기존 `--muted` 계열을 쓴다 **(확인 필요)**. 새 토큰이 필요하면 디자인 토큰 문서에 먼저 추가한다.
- 라이트·다크 모두에서 주동·보조·해당 없음 세 상태가 구분된다.

---

## 6. 완료 조건 (AC)

테스트 종류: 단위 = Vitest(`src/**`), 컴포넌트 = Vitest + Testing Library, E2E = Playwright(`e2e/`).

**AC-EXG-01 세부 근육 체계가 정의대로 있다**
- 코드의 근육 목록이 2장 표와 같은 28개이고 ID가 중복되지 않는다.
- 모든 근육의 상위 그룹이 `MUSCLE_GROUPS` 값이며 `FULL_BODY`·`CARDIO`에 속한 근육은 없다. 앞·뒤 면 값은 `앞`, `뒤`, `앞·뒤` 중 하나다.
- 확인: 단위 테스트.

**AC-EXG-02 기존 근육 enum·스키마가 바뀌지 않는다**
- `MUSCLE_GROUPS`가 13개 그대로이고 Dexie 스키마 버전, JSON·CSV 내보내기 결과, `Exercise` 필드가 이 기능 전과 같다. 기존 가져오기·내보내기·통계 테스트가 수정 없이 통과한다.
- 확인: 기존 단위 테스트 통과, 내보내기 스냅샷 비교.

**AC-EXG-03 매니페스트가 스키마를 지킨다**
- `exerciseGuide.v1.json`의 모든 항목이 3.2절의 타입·필수·길이·개수 규칙을 만족한다. 규칙을 어긴 항목을 넣으면 스키마 검사가 실패한다(어긴 경우 3가지 이상 확인).
- `phases[].frameRef`는 `0`, `1`, `null` 외의 값을 거부하고 `breathing` 키가 없으면 거부한다.
- 확인: 단위 테스트(정상 항목 + 위반 항목).

**AC-EXG-04 매니페스트 `code`가 시드와 맞다**
- 모든 `code`가 `exercises.v1.json`에 있고 중복이 없다.
- 확인: 단위 테스트(파일 읽기).

**AC-EXG-05 상위 그룹 일치 규칙을 지킨다**
- 4장 1~5번을 모든 항목이 만족한다. 시드의 `primaryMuscle`이 빠진 항목, 시드에 없는 그룹의 근육을 가진 항목, 시드 보조 그룹이 지도에서 빠진 항목은 검사에서 실패한다.
- 확인: 단위 테스트(실제 파일 + 위반 입력 3가지).

**AC-EXG-06 출처가 있다**
- 모든 항목의 `sources`가 1개 이상이고 `url`이 `https://`로 시작하며 `checkedAt`이 유효한 `YYYY-MM-DD` 날짜다. 미래 날짜는 거부한다.
- 확인: 단위 테스트.

**AC-EXG-07 프레임 참조가 실제 프레임과 맞는다**
- `frameRef`가 `0` 또는 `1`인 국면을 가진 항목의 `code`는 `exerciseMedia.v1.json`에서 `frames`가 2개다. 프레임이 없는 운동(`fallbackReason` 있음)의 국면은 모두 `frameRef: null`이다.
- 확인: 단위 테스트(두 manifest 교차 확인).

**AC-EXG-08 조회 함수가 경우를 올바르게 나눈다**
- 시드 운동이고 항목이 있으면 항목을, 항목이 없는 시드 운동·사용자 정의 운동이면 "없음"을 돌려준다. 오류를 던지지 않는다.
- 확인: 단위 테스트(경우 3가지).

**AC-EXG-09 근육 지도가 주동·보조를 구분해 칠한다**
- 항목이 있는 운동의 S-03에서 `primaryMuscles`의 영역은 상위 그룹 `--muscle-*` 색 채움이고, `secondaryMuscles`의 영역은 옅은 채움 + 점선 윤곽이다. 그 밖 영역은 중립색이다.
- 앞면과 뒷면 지도가 모두 렌더링되고, 해당 면에 영역이 있는 근육만 그 면에서 칠해진다(`DELT_SIDE`는 양면).
- 확인: 컴포넌트 테스트(SVG 영역의 속성 확인).

**AC-EXG-10 근육 이름 목록이 지도와 같은 정보를 준다**
- S-03에 `주동근`, `보조근` 제목의 목록이 있고, 항목은 매니페스트의 한국어 근육명이다. 지도에 칠해진 모든 근육이 목록에 있고 그 반대도 같다.
- 지도 SVG는 `aria-hidden="true"`다.
- 확인: 컴포넌트 테스트(`getByRole('list', { name })`, 항목 집합 비교).

**AC-EXG-11 국면 카드가 순서대로 보인다**
- 항목의 `phases` 개수만큼 카드가 `동작 단계` 순서 있는 목록에 순서대로 나온다. 카드마다 `title`과 `description`이 있다.
- `cues`가 비면 큐 영역이, `breathing`이 `null`이면 호흡 줄이 없다. `breathing`이 있으면 `호흡: …`이 보인다.
- 확인: 컴포넌트 테스트.

**AC-EXG-12 실수·팁·출처 영역이 있을 때만 보인다**
- `commonMistakes`가 있을 때만 `흔한 실수` 제목과 목록이, `tips`가 있을 때만 `팁`이 보인다. 둘 다 비면 두 제목 모두 없다.
- `출처` 목록에 자료 이름과 확인 날짜가 있고 링크는 새 창으로 열린다(`rel="noopener noreferrer"`).
- 확인: 컴포넌트 테스트(있는 경우·없는 경우).

**AC-EXG-13 애니메이션 프레임과 국면이 연동된다**
- 플레이어가 프레임 1을 보이면 `frameRef: 1`인 국면 카드가 `aria-current="step"`과 `지금 단계` 텍스트를 가진다. 프레임이 바뀌면 강조가 따라 바뀐다.
- `시연 보기`를 누르면 플레이어가 정지하고 해당 프레임이 보인다.
- 프레임이 없는 운동에서는 어떤 카드도 강조되지 않는다.
- 확인: 컴포넌트 테스트(가짜 타이머로 900ms 경과), E2E.

**AC-EXG-14 움직임 줄이기를 따른다**
- `prefers-reduced-motion: reduce`에서 S-03에 들어가면 프레임이 바뀌지 않고, 프레임 0 국면만 강조된다. 카드 강조에 전환 애니메이션이 없다.
- 기존 AC-EXM-07이 그대로 통과한다.
- 확인: E2E(`emulateMedia({ reducedMotion: 'reduce' })`), 컴포넌트 테스트.

**AC-EXG-15 설명이 없는 운동은 정상 상태로 보인다**
- 사용자 정의 운동과 항목 없는 시드 운동의 S-03에서 `primaryMuscle`·`secondaryMuscles`로 그룹 단위 근육 지도와 이름 목록이 보이고, 국면·실수·팁·출처 영역은 없다. "설명 없음" 같은 문구가 없다.
- 확인: 컴포넌트 테스트, E2E.

**AC-EXG-16 라이트·다크에서 상태가 구분된다**
- 라이트·다크 각각에서 주동·보조·해당 없음 영역의 채움 색이 서로 다르고, 지도에 하드코딩한 색 값이 없다(`--muscle-*` 또는 토큰 변수만 쓴다).
- 근육 13개 색과 카드 배경의 대비가 3:1 이상이다(기존 토큰 확인).
- 확인: 단위 테스트(소스에서 색 리터럴 검색, 토큰 값으로 대비 계산).

**AC-EXG-17 오프라인에서도 보인다**
- 서비스 워커 등록 후 오프라인 상태에서 S-03에 들어가도 지도와 국면 카드가 보인다.
- 확인: E2E(`context.setOffline(true)`).

**AC-EXG-18 번들 예산을 지킨다**
- 매니페스트 JSON과 지도 SVG를 합쳐 늘어난 번들이 gzip 기준 **(확인 필요: 예산 수치)** 이하다. 기준이 정해지기 전에는 `pnpm build` 결과로 증가분을 기록만 한다.
- 확인: 빌드 결과 비교.

---

## 7. 작업 순서

| 순서 | 내용 | 대응 AC |
| --- | --- | --- |
| G1 | 세부 근육 체계 상수·매핑, 매니페스트 스키마·조회 함수, 일치 규칙 검사 | AC-EXG-01~08 |
| G2 | 중립 체형 앞·뒷면 SVG 지도와 근육 영역, 지도 컴포넌트, 이름 목록, 그룹 단위 대체(사용자 운동·항목 없음) | AC-EXG-09, 10, 15, 16 |
| G3 | 국면 카드, 실수·팁·출처 영역, S-03 적용 | AC-EXG-11, 12, 17, 18 |
| G4 | 플레이어 프레임 연동, reduced-motion | AC-EXG-13, 14 |
| G5 | 가이드 콘텐츠 작성(운동군별: 가슴 → 등 → 어깨 → 팔 → 하체 → 복근 순 **(확인 필요)**) | AC-EXG-03~07 (항목이 늘 때마다 검사) |

- G1이 먼저인 이유: 콘텐츠 없이도 검사 코드가 있어야 G5 작성분이 규칙을 지키는지 매번 확인된다.
- G2는 G1과 병행할 수 있다. 매니페스트가 비어 있어도 그룹 단위 지도는 동작한다.
- G5는 분량이 커서 운동군별로 나눈 작업으로 낸다. 시작 대상으로 `딥스` 계열 운동 한 개를 먼저 써서 형식을 검증한다 **(확인 필요)**.
- 기준 URL(repcountapp.com)은 조사 단계에서 접속하지 못했다. 사용자가 그 화면의 구성을 알려 주면 5장의 영역 구성에 반영한다.

## 8. 리스크

| 리스크 | 영향 | 대응 |
| --- | --- | --- |
| 세부 근육 지정의 정확성(운동마다 주동·보조 판단이 갈린다) | 잘못된 안내 | 출처를 항목마다 남기고 AC-EXG-06으로 강제한다. 자료에서 확인되지 않는 근육은 넣지 않는다(3.4절) |
| 중립 체형 SVG 28개 영역을 직접 그리는 작업량과 품질 | 일정, 지도가 어색해 보임 | 영역 수를 28개로 고정한다. 첫 지도는 대표 영역 몇 개로 사용자 확인을 받는다 **(확인 필요)** |
| 141개 가이드 작성 분량 | 일정 | 운동군별로 쪼개고, 항목이 없어도 화면이 정상이게 한다(5.6절) |
| 시드의 `primaryMuscle`·`secondaryMuscles`가 바뀜 | 매니페스트가 어긋남 | 4장 규칙 검사가 단위 테스트로 잡는다 |
| 지도에서 색만으로 주동·보조를 구분 | 색각 이상 사용자가 못 읽음 | 점선 윤곽 + 이름 목록(5.1·5.5절) |
| 플레이어와 국면 카드 연동이 플레이어의 기존 AC를 깸 | 회귀 | G4를 마지막에 두고 AC-EXM-06~09를 함께 돌린다 |
| 모바일에서 S-03이 길어짐 | 스크롤 부담 | 영역 순서를 지도 → 국면 → 실수·팁 → 출처로 두고, 길이 문제는 사용 후 판단한다 **(확인 필요)** |
| 의학적 오해(부상 예방·치료로 읽힘) | 책임 | 동작 설명에 머문다(3.4절) |
| 참고 URL을 확인하지 못함 | 의도와 다른 구성 | 조사에 명시했고, 사용자가 확인해 주면 5장을 수정한다 |
