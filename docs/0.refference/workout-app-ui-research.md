# 운동 기록 앱 UI/UX 레퍼런스 조사

> 기준 시점: 2026-12-10
> 관련 작업: FP-94 (상위: FP-92 UI/UX 재점검 및 시각 개선)
> 이 문서의 외부 사실에는 모두 출처 링크와 확인 날짜를 붙였다. 출처 없이 쓴 문장은 작성자의 추론이며 **(추론)** 으로 표시했다.
> 스크린샷은 저작권 때문에 저장소에 넣지 않았다. 화면이 필요하면 각 출처 링크에서 본다.

---

## 1. 조사 방법과 날짜

- 조사일: 2026-12-10 (모든 확인 날짜가 같다)
- 검색어: `운동 앱`, `workout tracker app`, `gym log app`과 앱 이름별 검색(예: `Hevy app design`, `플랜핏 앱 UI`).
- 대상 앱 7개: Strong, Hevy, Fitbod, Nike Training Club(NTC), JEFIT, 플랜핏(Planfit), 번핏(BurnFit).
- 읽은 자료와 한계
  - App Store 상세 페이지: 앱 설명, 버전별 릴리스 노트, 사용자 리뷰를 읽었다. 화면 요소 이름(탭, 버튼, 열 이름)은 주로 릴리스 노트에서 얻었다.
  - 공식 웹사이트·기능 소개 페이지: Hevy는 기능별 페이지(`/features/...`)가 자세해서 세트 입력 방식을 여기서 확인했다.
  - 디자인 사례: ScreensDesign(screensdesign.com)의 Hevy·Fitbod 화면 해설을 읽었다. Mobbin은 로그인해야 화면을 볼 수 있어 쓰지 않았다.
  - 주요 색·글꼴: 앱 안의 색과 글꼴을 직접 확인할 방법이 없어서, 공식 웹사이트 HTML·CSS를 받아 많이 쓰인 색과 `font-family`를 셌다. **웹사이트 값이므로 앱 화면 값과 다를 수 있다.** 표에는 "웹사이트 CSS"라고 따로 적었다.
  - 접근 실패: fitbod.me는 봇 차단 페이지("Just a moment...")만 돌려줘서 CSS를 못 봤다. Google Play 상세 페이지는 JavaScript 없이는 내용이 비어 있어 쓰지 못했다.
- 기존 문서 `docs/0.refference/market-research.md`는 웹 확인 없이 쓴 기능 조사다. 이 문서는 시각·상호작용만 다루고, 기능 비교는 그 문서를 따른다.

---

## 2. 앱별 요약표

표의 "확인 못 함"은 읽은 공개 자료에 정보가 없다는 뜻이다. 셀 안 링크 문구는 `출처, 확인 날짜` 형식이다.

| 앱 | 주요 색 | 글꼴 | 정보 밀도 | 카드·리스트 모양 | 하단 탭 | 세션 화면 입력 방식 | 다크 모드 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Strong | 웹사이트 CSS에 파랑 `#0082f3`, 노랑 `#fccb26` ([strong.app CSS, 2026-12-10](https://strong.app/)). 릴리스 노트에 테마 색 선택 화면이 있다 ([App Store, 2026-12-10](https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577)) | 웹사이트 CSS는 Inter, Merriweather ([strong.app CSS, 2026-12-10](https://strong.app/)). 앱 글꼴은 확인 못 함 | 높음. "the simplest interface", "no unnecessary gimmicks"라고 소개 ([App Store, 2026-12-10](https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577)) | 템플릿·기록은 카드("Workout template cards", "history cards"), 세트는 행("Set rows") ([App Store 릴리스 노트, 2026-12-10](https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577)) | 탭 목록은 확인 못 함. 릴리스 노트에 "Exercises tab", Profile, History, Start Workout 화면이 나온다 ([App Store, 2026-12-10](https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577)) | 세트 행에 이전 값·+/- 버튼·RPE 피커. 세트 유형(Warm Up/Failure/Drop). 자동 휴식 카운트다운 ([App Store, 2026-12-10](https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577)) | 테마 선택과 "Liquid Glass theme"가 있다 ([App Store 릴리스 노트, 2026-12-10](https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577)). "dark mode"라는 말은 페이지에 없다 |
| Hevy | 파랑. 웹사이트 CSS 최다 강조색 `#1d83ea` ([hevyapp.com CSS, 2026-12-10](https://www.hevyapp.com/)). 앱 안 "blue + Add exercise", 회색 "+ Add Set", 빨간 Delete ([Hevy 기능 페이지, 2026-12-10](https://www.hevyapp.com/features/exercise-programming-options/)) | 웹사이트는 Inter ([hevyapp.com, 2026-12-10](https://www.hevyapp.com/)). 앱 글꼴은 확인 못 함 | 중간~높음. 운동 카드 안에 세트 표 ([ScreensDesign, 2026-12-10](https://screensdesign.com/apps/hevy-workout-tracker-gym-log/)) | 카드형: 운동 카드+세트 표, 루틴 카드, 피드 게시 카드, 바텀시트를 많이 씀 ([ScreensDesign, 2026-12-10](https://screensdesign.com/apps/hevy-workout-tracker-gym-log/)) | Home, Workout, Profile ([ScreensDesign, 2026-12-10](https://screensdesign.com/apps/hevy-workout-tracker-gym-log/); [Hevy 휴식 타이머, 2026-12-10](https://www.hevyapp.com/features/workout-rest-timer/)). 전체 목록인지는 확인 못 함 | 표 형식. PREVIOUS 열(탭하면 값 복사), KG/LBS, REPS(범위 전환), 선택 RPE 열, 체크로 완료 ([Hevy 운동 추적, 2026-12-10](https://www.hevyapp.com/features/track-exercises/); [Hevy 프로그래밍 옵션, 2026-12-10](https://www.hevyapp.com/features/exercise-programming-options/)) | 있음. "Use OS setting", "Dark" 선택 ([ScreensDesign, 2026-12-10](https://screensdesign.com/apps/hevy-workout-tracker-gym-log/)) |
| Fitbod | 확인 못 함 (fitbod.me 봇 차단) | 확인 못 함 | 높음. 운동 화면이 "clean but dense with information" ([ScreensDesign, 2026-12-10](https://screensdesign.com/showcase/fitbod-gym-fitness-planner)) | 확인 못 함. 큰 카드보다 촘촘한 목록으로 보인다 (추론) | 확인 못 함. 회복(Recovery) 탭이 하단에 늘 있다는 소개는 있다 ([ScreensDesign, 2026-12-10](https://screensdesign.com/showcase/fitbod-gym-fitness-planner)) | 앱이 세트별 무게·횟수를 제안하고 운동 중 고친다. 세트 사이 카운트다운 ([App Store, 2026-12-10](https://apps.apple.com/us/app/fitbod-gym-fitness-planner/id1041517543)). 운동마다 운동 강도 평가(Exertion Rating) ([ScreensDesign, 2026-12-10](https://screensdesign.com/showcase/fitbod-gym-fitness-planner)) | 확인 못 함. 리뷰에 배경색을 바꾸고 싶다는 요청이 있다 ([App Store, 2026-12-10](https://apps.apple.com/us/app/fitbod-gym-fitness-planner/id1041517543)) |
| Nike Training Club | 확인 못 함 | 웹사이트 CSS 기본은 'Helvetica Neue', Helvetica, Arial ([nike.com/ntc-app, 2026-12-10](https://www.nike.com/ntc-app)). 앱 글꼴은 확인 못 함 | 낮음. 사진·영상 중심 (추론, 웹페이지의 큰 트레이너 사진 기준 [nike.com/ntc-app, 2026-12-10](https://www.nike.com/ntc-app)) | 프로그램·운동을 사진 카드로 둘러보는 형태 (추론) | 확인 못 함. App Store 설명에 "Activity tab"이 나온다 ([App Store, 2026-12-10](https://apps.apple.com/us/app/nike-training-club-wellness/id301521403)) | 세트 입력이 아니라 트레이너 영상(VOD)과 동작 순서를 따라 하는 방식. Watch에서 다음 동작·일시정지·건너뛰기 ([App Store, 2026-12-10](https://apps.apple.com/us/app/nike-training-club-wellness/id301521403)) | 확인 못 함 |
| JEFIT | 웹사이트 CSS 최다 강조색 파랑 `#3179ff` ([jefit.com CSS, 2026-12-10](https://www.jefit.com/)). 앱 리뷰에 근육 선택 시 "dark blue → light blue" ([App Store, 2026-12-10](https://apps.apple.com/us/app/jefit-workout-planner-gym-log/id449810000)) | 웹사이트 CSS는 Barlow(일반·Condensed), Inter, JetBrains Mono ([jefit.com CSS, 2026-12-10](https://www.jefit.com/)). 앱 글꼴은 확인 못 함 | 높음. 볼륨, 근육별 주간 세트, 1RM 차트까지 한 앱에 ([App Store, 2026-12-10](https://apps.apple.com/us/app/jefit-workout-planner-gym-log/id449810000)) | 운동 썸네일을 "rounded-square"로 바꿨다 (17.3.2) ([App Store 릴리스 노트, 2026-12-10](https://apps.apple.com/us/app/jefit-workout-planner-gym-log/id449810000)) | 확인 못 함. 릴리스 노트에 Discover, Progress, Planned가 나온다 ([App Store, 2026-12-10](https://apps.apple.com/us/app/jefit-workout-planner-gym-log/id449810000)) | 세트 유형(warm-up/working/drop/failure), 세트 추가 시 직전 세트 복사(17.4.2), 카운트다운이 끝나면 세트 자동 기록(17.2.6). 리뷰에 숫자 입력이 키보드 대신 스크롤 피커로 바뀌어 불편하다는 의견 ([App Store, 2026-12-10](https://apps.apple.com/us/app/jefit-workout-planner-gym-log/id449810000)) | 있음. "dark-mode thumbnails look crisper" (17.3.5) ([App Store, 2026-12-10](https://apps.apple.com/us/app/jefit-workout-planner-gym-log/id449810000)) |
| 플랜핏 | 웹사이트 CSS 최다 강조색 민트 `#1bedc7`, 어두운 배경 `#1a1b1e`(theme-color) ([planfit.ai CSS, 2026-12-10](https://planfit.ai/)) | 웹사이트 본문 Apple SD Gothic Neo, 제목 Abolition(굵은 압축 서체) ([planfit.ai CSS, 2026-12-10](https://planfit.ai/)) | 확인 못 함. 릴리스 노트 3.237.3에 "가독성을 위해 일부 화면 디자인 개선" ([App Store US, 2026-12-10](https://apps.apple.com/us/app/id1511876936)) | 확인 못 함 | 확인 못 함 | "Log your sets with a single tap", 운동 강도·템포에 맞춰 자동 조절되는 휴식 타이머, 유료 음성 코칭("세트 간 쉬는시간, 운동 횟수는 플랜핏에 맡기고") ([App Store US, 2026-12-10](https://apps.apple.com/us/app/id1511876936); [App Store KR, 2026-12-10](https://apps.apple.com/kr/app/id1511876936)) | 웹사이트 theme-color가 `#1a1b1e`로 어둡다 ([planfit.ai, 2026-12-10](https://planfit.ai/)). 앱 다크 모드 언급은 확인 못 함 |
| 번핏 | 웹사이트 CSS는 흑백 위주(`#000000`, `#111`, `#fff`, 어두운 면 `#202127`)에 노랑 `#fec053` ([burnfit.io CSS, 2026-12-10](https://burnfit.io/)) | 웹사이트는 Noto Sans KR ([burnfit.io CSS, 2026-12-10](https://burnfit.io/)). 앱 글꼴은 확인 못 함 | 기본 화면은 여러 운동 목록, 2.298에서 현재 운동만 크게 보는 "Focus mode" 추가 ([App Store US, 2026-12-10](https://apps.apple.com/us/app/id1503464984)) | 확인 못 함. 이용 후기 "UI가 정말 깔끔하고 직관적" ([burnfit.io, 2026-12-10](https://burnfit.io/)) | 확인 못 함 | "무게/세트/횟수 체크", 이전 기록 불러오기·세트 복사, 세트 값을 바꾸면 아래 같은 세트도 함께 바뀜(2.298), 운동별 기본·사용자 휴식 시간 ([burnfit.io, 2026-12-10](https://burnfit.io/); [App Store US, 2026-12-10](https://apps.apple.com/us/app/id1503464984)) | 2021년 리뷰 답변에 "다크모드는 준비중" ([App Store KR, 2026-12-10](https://apps.apple.com/KR/app/id1503464984)). 출시 여부는 확인 못 함 |

표에서 읽히는 점

- 기록 중심 앱(Strong, Hevy, JEFIT, 번핏)은 정보 밀도가 높고, 세트를 표의 행으로 입력한다. NTC는 영상을 따라 하는 방식이라 세트 입력이 없다.
- 웹사이트 기준 강조색은 대부분 한 가지다. 파랑(Strong·Hevy·JEFIT), 민트(플랜핏), 흑백+노랑(번핏).
- 플랜핏·JEFIT은 제목에 압축·굵은 서체(Abolition, Barlow Condensed)를 따로 쓴다. 본문 글꼴과 제목 글꼴을 나눠 쓰는 경우다.

---

## 3. 공통 패턴

### 3.1 세트 입력

- 표 형식 세트 행: 세트 번호, 이전 기록, 무게, 횟수, 완료 체크가 한 줄이다. Hevy는 열 이름을 PREVIOUS, KG/LBS, REPS로 쓰고, 이전 값을 탭하면 그 세트에 복사한다 ([Hevy 운동 추적, 2026-12-10](https://www.hevyapp.com/features/track-exercises/)).
- 이전 값 미리 채우기: Strong("Previous set values"), 번핏("See your previous workout at a glance • Copy sets and load previous records"), JEFIT(세트 추가 시 직전 세트 복사) ([Strong App Store, 2026-12-10](https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577); [번핏 App Store US, 2026-12-10](https://apps.apple.com/us/app/id1503464984); [JEFIT App Store, 2026-12-10](https://apps.apple.com/us/app/jefit-workout-planner-gym-log/id449810000)).
- 세트 유형 표시: 워밍업, 드롭, 실패 세트를 세트 번호 자리에서 바꾼다. Hevy는 세트를 탭하면 Warm Up/Normal/Failure/Drop Set 메뉴가 열린다 ([Hevy 프로그래밍 옵션, 2026-12-10](https://www.hevyapp.com/features/exercise-programming-options/)). Strong·JEFIT·번핏도 같은 유형을 지원한다 (각 App Store 페이지, 2026-12-10).
- 완료 상태 강조: Hevy 3.1.10이 "Redesigned the Set Row UI — clearer active/checked states, an RPE color scale"이라고 적었다 ([Hevy App Store, 2026-12-10](https://apps.apple.com/us/app/hevy-workout-tracker-gym-log/id1458862350)). 완료한 행의 상태 변화가 핵심 피드백이다.
- 숫자 입력 수단: JEFIT 리뷰에 스크롤 피커가 키보드보다 불편하다는 의견이 있다 ([JEFIT App Store, 2026-12-10](https://apps.apple.com/us/app/jefit-workout-planner-gym-log/id449810000)). Strong은 +/- 버튼을 함께 둔다 ([Strong App Store, 2026-12-10](https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577)).

### 3.2 휴식 타이머

- 세트 완료 체크로 자동 시작: Hevy는 완료 표시 때 시작하고 운동별로 5초~5분 또는 끔으로 정한다 ([Hevy 휴식 타이머, 2026-12-10](https://www.hevyapp.com/features/workout-rest-timer/)). Strong도 "Built in Auto Countdown Timer"가 있다 ([Strong App Store, 2026-12-10](https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577)).
- ±15초 조절과 건너뛰기: Hevy 타이머와 Live Activity에서 -15/+15, skip을 쓴다 ([Hevy 휴식 타이머, 2026-12-10](https://www.hevyapp.com/features/workout-rest-timer/); [Hevy Live Activity, 2026-12-10](https://www.hevyapp.com/features/live-activity/)).
- 화면 하단 오버레이·원형 타이머: Hevy는 하단 휴식 타이머 오버레이와 원형 타이머 모달을 쓴다 ([ScreensDesign, 2026-12-10](https://screensdesign.com/apps/hevy-workout-tracker-gym-log/)).
- 앱 밖에서 보기: Strong 6.5.0, Hevy, JEFIT이 잠금 화면·Dynamic Island에 휴식 타이머를 띄운다 ([Strong App Store, 2026-12-10](https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577); [Hevy Live Activity, 2026-12-10](https://www.hevyapp.com/features/live-activity/); [JEFIT App Store, 2026-12-10](https://apps.apple.com/us/app/jefit-workout-planner-gym-log/id449810000)). 우리 앱은 PWA라 같은 기능은 못 쓰고, 알림·진동으로 대신한다 (추론).

### 3.3 진행 표시

- 세트 완료 수: Live Activity에 현재 운동, 다음 세트, 운동 시간이 보인다 ([Hevy Live Activity, 2026-12-10](https://www.hevyapp.com/features/live-activity/)).
- 근육별 회복·피로 지도: Fitbod는 바디맵으로 회복된 근육과 피로한 근육을 보여 준다 ([ScreensDesign, 2026-12-10](https://screensdesign.com/showcase/fitbod-gym-fitness-planner)). JEFIT("muscle recovery chart"), 번핏("근육 피로도 히트맵"), 플랜핏("Muscle Recovery Tracking")도 있다 ([JEFIT App Store, 2026-12-10](https://apps.apple.com/us/app/jefit-workout-planner-gym-log/id449810000); [burnfit.io, 2026-12-10](https://burnfit.io/); [플랜핏 App Store US, 2026-12-10](https://apps.apple.com/us/app/id1511876936)).
- 캘린더: 번핏은 캘린더로 운동일·휴식일을 보여 주고 하루 3회까지 기록한다 ([번핏 App Store US, 2026-12-10](https://apps.apple.com/us/app/id1503464984)). 플랜핏도 "캘린더, 일지를 통해 한 눈에" 돌아본다고 소개한다 ([플랜핏 App Store KR, 2026-12-10](https://apps.apple.com/kr/app/id1511876936)).
- 강도 표시: 번핏은 1RM 기준 세트별 강도(%)와 6단계 강도를 보여 준다 ([burnfit.io, 2026-12-10](https://burnfit.io/)).

### 3.4 운동 목록 썸네일

조사한 7개 앱 모두 운동마다 그림·애니메이션·영상 중 하나를 붙인다. 텍스트만 있는 운동 목록은 없었다.

| 앱 | 운동 시각 자료 | 출처 |
| --- | --- | --- |
| Strong | "growing library of animated videos" | [App Store, 2026-12-10](https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577) |
| Hevy | 운동별 "demonstrational animation", 상세 화면 "How to" 탭의 3D 일러스트. 사용자 운동에는 사진·영상·GIF를 올린다 | [Hevy 운동 라이브러리, 2026-12-10](https://www.hevyapp.com/features/exercise-library/); [ScreensDesign, 2026-12-10](https://screensdesign.com/apps/hevy-workout-tracker-gym-log/) |
| Fitbod | "Hi-res, multi-angle videos of each exercise", 운동 중 운동을 누르면 짧은 시범 영상 | [App Store, 2026-12-10](https://apps.apple.com/us/app/fitbod-gym-fitness-planner/id1041517543) |
| NTC | 트레이너 영상(VOD) | [App Store, 2026-12-10](https://apps.apple.com/us/app/nike-training-club-wellness/id301521403) |
| JEFIT | "HD video instructions and animations", 둥근 사각형 썸네일, 다크 모드용 썸네일 | [App Store, 2026-12-10](https://apps.apple.com/us/app/jefit-workout-planner-gym-log/id449810000) |
| 플랜핏 | "1,100+ exercise videos" | [App Store US, 2026-12-10](https://apps.apple.com/us/app/id1511876936) |
| 번핏 | "GIF exercise guides". 웹 라이브러리는 부위별 텍스트 목록 | [App Store US, 2026-12-10](https://apps.apple.com/us/app/id1503464984); [burnfit.io, 2026-12-10](https://burnfit.io/) |

- 영상(Fitbod·플랜핏·NTC)은 제작비가 크고, 짧은 반복 애니메이션·GIF(Hevy·번핏·Strong)는 가볍다. 상위 작업의 "2프레임 루프" 가정은 GIF 쪽에 가깝다 (추론).
- 목록에서는 작은 정사각형 썸네일, 상세에서는 큰 애니메이션을 쓰는 구성이 일반적이다. JEFIT 릴리스 노트의 "rounded-square" 썸네일이 그 예다 ([JEFIT App Store, 2026-12-10](https://apps.apple.com/us/app/jefit-workout-planner-gym-log/id449810000)).

---

## 4. 'AI·템플릿 느낌'과 구분되는 요소

현재 앱은 shadcn/ui 기본 토큰(흰 카드, 얇은 테두리, 같은 크기 텍스트, teal primary)에 가깝다 (`src/styles/globals.css`). 조사한 앱들이 템플릿과 달라 보이는 이유를 요소별로 정리했다.

| # | 요소 | 무엇이 다른가 | 근거 앱 |
| --- | --- | --- | --- |
| 1 | 강조색 한 가지를 행동 버튼에만 쓴다 | Hevy는 "운동 추가"만 파랑, "세트 추가"는 회색, 삭제는 빨강으로 버튼 역할마다 색을 나눈다. 모든 버튼이 primary인 템플릿과 다르다 | Hevy ([기능 페이지, 2026-12-10](https://www.hevyapp.com/features/exercise-programming-options/)) |
| 2 | 색을 의미 있는 값에만 쓴다 | Apple 피트니스 분석 글: 강조가 필요한 값에만 색을 쓰고, 지표마다 색을 정한다(시간 노랑, 칼로리 빨강). Hevy는 RPE 값에 색 척도를 쓴다 | Apple 피트니스 ([브런치 분석 글, 2026-12-10](https://brunch.co.kr/@hnjnkm/79)); Hevy ([App Store 3.1.10, 2026-12-10](https://apps.apple.com/us/app/hevy-workout-tracker-gym-log/id1458862350)) |
| 3 | 제목에 성격 있는 별도 서체 | 플랜핏은 제목에 Abolition, JEFIT은 Barlow Condensed를 써서 본문과 위계를 크게 벌린다. 한 글꼴·한 굵기로 끝나는 템플릿과 다르다 (웹사이트 기준) | 플랜핏 ([planfit.ai CSS, 2026-12-10](https://planfit.ai/)); JEFIT ([jefit.com CSS, 2026-12-10](https://www.jefit.com/)) |
| 4 | 어두운 배경을 기본 무대로 쓴다 | 플랜핏 웹은 theme-color `#1a1b1e`에 민트 강조, Hevy 스플래시는 검은 배경, Apple 피트니스는 검은 배경에 링 색만 쓴다 | 플랜핏 ([planfit.ai, 2026-12-10](https://planfit.ai/)); Hevy ([ScreensDesign, 2026-12-10](https://screensdesign.com/apps/hevy-workout-tracker-gym-log/)); Apple 피트니스 ([브런치, 2026-12-10](https://brunch.co.kr/@hnjnkm/79)) |
| 5 | 운동마다 그림·애니메이션 | 텍스트 목록 대신 썸네일과 시범 애니메이션을 둔다. 3.4절 표처럼 7개 앱 모두 해당한다 | Hevy ([운동 라이브러리, 2026-12-10](https://www.hevyapp.com/features/exercise-library/)); JEFIT ([App Store, 2026-12-10](https://apps.apple.com/us/app/jefit-workout-planner-gym-log/id449810000)) |
| 6 | 몸 그림으로 데이터 보여 주기 | 숫자 표 대신 바디맵·히트맵으로 근육별 회복·볼륨을 보여 준다 | Fitbod ([ScreensDesign, 2026-12-10](https://screensdesign.com/showcase/fitbod-gym-fitness-planner)); 번핏 ([burnfit.io, 2026-12-10](https://burnfit.io/)) |
| 7 | 기록 달성 순간의 마이크로 인터랙션 | 기록을 깨는 세트를 완료하면 바로 PR 배너가 뜨고, 세트 체크·PR 알림에 소리 크기를 따로 둔다. Fitbod는 운동 종료 요약에 색종이 효과를 쓴다(ScreensDesign은 "a bit generic"이라고 평했다) | Hevy ([Live PR, 2026-12-10](https://www.hevyapp.com/features/live-pr/); [운동 설정, 2026-12-10](https://www.hevyapp.com/features/workout-settings/)); Fitbod ([ScreensDesign, 2026-12-10](https://screensdesign.com/showcase/fitbod-gym-fitness-planner)) |
| 8 | 진동(햅틱)·물리 애니메이션 | JEFIT 온보딩은 "smooth entrance animations, satisfying haptics", 시즌 회고 화면은 물리 효과로 아이템이 쌓인다 | JEFIT ([App Store, 2026-12-10](https://apps.apple.com/us/app/jefit-workout-planner-gym-log/id449810000)) |
| 9 | 한 화면에 한 가지 질문 | 번핏 Focus mode는 현재 운동만 크게 보여 준다. 브런치 분석 글도 "하나의 화면에는 하나의 질문만" 남긴다고 정리한다 | 번핏 ([App Store US, 2026-12-10](https://apps.apple.com/us/app/id1503464984)); Apple 피트니스 ([브런치, 2026-12-10](https://brunch.co.kr/@hnjnkm/79)) |
| 10 | 맥락 안내 | Fitbod는 첫 운동 중에 해당 UI 옆에 툴팁을 띄운다. 빈 화면에 긴 설명을 두는 대신 쓸 때 알려 준다 | Fitbod ([ScreensDesign, 2026-12-10](https://screensdesign.com/showcase/fitbod-gym-fitness-planner)) |

---

## 5. 우리 앱에 가져올 패턴 후보와 가져오지 않을 패턴

기준: 기능·데이터 모델·라우트는 바꾸지 않고 시각·배치·상호작용만 바꾼다(FP-92 가정). 오프라인 PWA이고 1인용이다. 아래 판단은 이 조사에서 나온 작성자 의견이며, 최종 결정은 설계 문서(T3)에서 한다.

### 가져올 후보

| 패턴 | 이유 | 참고 |
| --- | --- | --- |
| 세트 행 완료 상태를 크게 바꾸기 (행 배경·체크 색) | 운동 중 가장 자주 보는 피드백이다. 현재 기능을 그대로 두고 시각만 바꿀 수 있다 | 3.1절 Hevy |
| PREVIOUS 열 탭으로 값 복사 | 이전 기록 표시가 이미 있다면 탭 동작만 붙이면 된다 (기존 기능 범위 확인 필요) | 3.1절 Hevy |
| 강조색은 주 행동 버튼에만, 보조 버튼은 중립색 | 템플릿 느낌의 가장 큰 원인인 "모든 버튼 primary"를 줄인다 | 4장 1번 |
| 제목용 별도 글꼴(압축·굵은 서체)과 큰 숫자 표기 | 무게·횟수·타이머 숫자를 크게 키우면 운동 앱다운 위계가 생긴다. 한글 지원과 오프라인 번들 용량을 T3에서 확인한다 | 4장 3번 |
| 어두운 배경 우선 테마 검토 | 운동 앱 다수가 어두운 화면을 무대로 쓴다. 라이트 모드는 유지한다 | 4장 4번 |
| 운동 목록 정사각 썸네일 + 상세 화면 반복 애니메이션 | 요청 2와 직접 맞닿는다. 이미지가 없는 운동은 주 근육 색(`--muscle-*`)과 부위 아이콘으로 대체한다 | 3.4절 |
| 근육 색을 값·태그에만 쓰기 | 이미 정의된 `--muscle-*` 토큰을 의미 있는 곳에만 써서 색에 역할을 준다 | 4장 2번 |
| 휴식 타이머 하단 고정 바 + ±15초·건너뛰기 | 화면을 덮지 않고 세트 입력을 계속할 수 있다. 시간 조절 기능 자체는 FP-84에서 이미 구현됐으므로 배치만 바꾼다 | 3.2절 Hevy |
| 세트 완료·PR 순간의 작은 애니메이션과 진동 (`navigator.vibrate` 지원 기기만) | 기록 달성 피드백. `prefers-reduced-motion`을 따른다 | 4장 7·8번 |

### 가져오지 않을 패턴

| 패턴 | 이유 |
| --- | --- |
| 운동 영상(VOD)·멀티앵글 영상 (NTC, Fitbod, 플랜핏) | 오프라인 번들 용량 예산(전체 15MB)을 넘는다. 제작·라이선스 부담도 크다 |
| AI 루틴 생성·음성 코칭 (플랜핏, Fitbod) | 기능 추가라 이번 범위(시각·배치) 밖이다 |
| 피드·좋아요·리더보드 (Hevy, JEFIT) | 1인용 앱이라 해당 없음 |
| Live Activity·Dynamic Island·Watch 앱 | 네이티브 전용이라 PWA에서 못 쓴다 |
| 운동 종료 색종이 효과 | ScreensDesign이 Fitbod 사례를 "a bit generic"이라고 평했다 ([ScreensDesign, 2026-12-10](https://screensdesign.com/showcase/fitbod-gym-fitness-planner)). 흔한 효과라 오히려 템플릿처럼 보일 수 있다 |
| 숫자 입력용 스크롤 피커 | JEFIT 리뷰에서 키보드보다 불편하다는 의견이 있었다 ([JEFIT App Store, 2026-12-10](https://apps.apple.com/us/app/jefit-workout-planner-gym-log/id449810000)). 숫자 키패드 입력을 유지한다 |
| 바디맵 회복도 화면 | 새 계산 로직과 화면이 필요한 기능 추가라 이번 범위 밖이다. 이후 개선 후보로 `docs/5.improvements`에 남길 수 있다 |
| 테마 색 선택·Liquid Glass 테마 (Strong) | 설정 기능 추가이고, 반투명 효과는 iOS 26 전용 디자인 언어다 |

---

## 6. 출처

모든 출처의 확인 날짜는 2026-12-10이다.

공식 스토어

- Strong App Store: https://apps.apple.com/us/app/strong-workout-tracker-gym-log/id464254577
- Hevy App Store: https://apps.apple.com/us/app/hevy-workout-tracker-gym-log/id1458862350
- Fitbod App Store: https://apps.apple.com/us/app/fitbod-gym-fitness-planner/id1041517543
- Nike Training Club App Store: https://apps.apple.com/us/app/nike-training-club-wellness/id301521403
- JEFIT App Store: https://apps.apple.com/us/app/jefit-workout-planner-gym-log/id449810000
- 플랜핏 App Store (US): https://apps.apple.com/us/app/id1511876936
- 플랜핏 App Store (KR): https://apps.apple.com/kr/app/id1511876936
- 번핏 App Store (US): https://apps.apple.com/us/app/id1503464984
- 번핏 App Store (KR): https://apps.apple.com/KR/app/id1503464984

공식 웹사이트 (CSS 색·글꼴은 페이지 HTML과 연결된 CSS 파일에서 셌다)

- Strong: https://strong.app/
- Hevy: https://www.hevyapp.com/
- Hevy 기능 페이지
  - https://www.hevyapp.com/features/exercise-programming-options/
  - https://www.hevyapp.com/features/track-exercises/
  - https://www.hevyapp.com/features/workout-rest-timer/
  - https://www.hevyapp.com/features/live-activity/
  - https://www.hevyapp.com/features/live-pr/
  - https://www.hevyapp.com/features/exercise-library/
  - https://www.hevyapp.com/features/workout-settings/
- Nike Training Club: https://www.nike.com/ntc-app
- JEFIT: https://www.jefit.com/
- 플랜핏: https://planfit.ai/
- 번핏: https://burnfit.io/
- Fitbod: https://fitbod.me/ (봇 차단으로 내용 확인 못 함)

디자인 사례·분석 글

- ScreensDesign, Hevy: https://screensdesign.com/apps/hevy-workout-tracker-gym-log/
- ScreensDesign, Fitbod: https://screensdesign.com/showcase/fitbod-gym-fitness-planner
- 김현준, "정보가 많을수록 단순해져야 하는 이유 – iOS 26 피트니스 스크린 하나씩 뜯어보기" (브런치, 2026-02-09 게시): https://brunch.co.kr/@hnjnkm/79
