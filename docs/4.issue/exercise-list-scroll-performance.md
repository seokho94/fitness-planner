# 운동 목록 썸네일 스크롤 성능과 가상화 결정 (FP-104)

- 상태: 닫힘 (lazy 로딩 유지, 가상화 도입 안 함)
- 관련 작업: FP-104 (상위 FP-93)
- 측정일: 2026-12-10
- 측정 스크립트: `scripts/perf/exercise-list-scroll.mjs`

## 1. 현상

S-02 운동 목록(시드 141개)에 56px 썸네일(`ExerciseThumb`, `loading="lazy"`)을 넣은 뒤 CPU 4x 감속에서 처음 스크롤하면 프레임이 밀린다. 4초 동안 끝까지 스크롤할 때 프레임 약 128개 중 40~49개가 33.4ms(60Hz 두 프레임)를 넘었다. 썸네일을 넣기 전 목록은 같은 조건에서 0~2개였다.

## 2. 원인

### 2.1 측정 방법

- `pnpm build` 결과를 `vite preview`로 띄우고 Playwright Chromium(headless)으로 연다.
- 뷰포트 360×780, DPR 3, 터치. CDP `Emulation.setCPUThrottlingRate`로 CPU 4x 감속, 네트워크 캐시는 끈다.
- 측정 전에 한 번 열어 시드를 넣고, 다시 열어 141번째 행이 붙을 때까지의 시간(`renderMs`)을 잰다.
- `networkidle` 뒤(`IMMEDIATE=1`이면 기다리지 않고) rAF마다 `scrollTop`을 늘려 4초 동안 끝까지 스크롤한다. 프레임 간격, 33.4ms를 넘은 프레임 수, long task(50ms 이상) 수, `/exercise-media/` 요청 수를 기록한다.
- 구성마다 3회 재고, 기기 부하에 따른 흔들림을 줄이려고 미리보기 서버를 하나씩만 띄워 구성을 번갈아 쟀다.

### 2.2 수치 (CPU 4x, 3회 범위)

| 구성 | 첫 렌더 ms | 스크롤 전 / 후 이미지 요청 | 평균 프레임 ms | 드롭 프레임 | long task |
| --- | --- | --- | --- | --- | --- |
| 썸네일 없음 (FP-103 목록) | 2,559~4,472 | 0 / 0 | 16.5~16.9 | 0~2 | 0~1 |
| lazy SVG (현재) | 2,415~3,811 | 47 / 130 | 29.5~33.5 | 40~49 | 0~3 (최대 81ms) |
| lazy, 빈 SVG로 대체 | 3,367~3,541 | 47 / 130 | 31.6~32.5 | 44~47 | 0~3 |
| lazy, 168px PNG로 대체 | 3,055~5,235 | 47 / 130 | 23.3~31.1 | 26~31 | 2~13 |
| eager SVG | 4,359~5,061 | 130 / 130 | 16.5~16.7 | 0 | 0 |
| lazy + 유휴 시간 분할 미리 불러오기 (시험) | 3,106~3,640 | 47 / 130 | 30.1~32.0 | 42~50 | 1~2 |

CPU 감속 없음(1x): lazy 첫 렌더 452~538ms, 드롭 0. eager 628~677ms, 드롭 0. 썸네일 없음 350~367ms, 드롭 0.

DOM 노드는 썸네일 없음 1,158개, 썸네일 있음 1,484개다.

### 2.3 해석

- 썸네일이 없는 141행 목록은 4x에서도 드롭이 거의 없다. 행 수(DOM 크기)는 병목이 아니다.
- 드롭은 스크롤하면서 화면에 들어온 이미지 83장을 불러오고 그리는 비용에서 나온다. 빈 SVG나 PNG로 바꿔도 드롭이 남으므로 SVG 내용이나 형식 문제가 아니다.
- 모든 이미지를 먼저 불러 두면(eager) 스크롤 드롭은 0이 된다.

## 3. 조치

lazy 로딩을 그대로 두고 가상화는 넣지 않는다.

- 가상화는 원인을 없애지 못한다. 가상화해도 스크롤 중 새 행이 붙을 때마다 이미지를 불러오고, 행 마운트 비용까지 더해진다. 브라우저 찾기, 목록 의미 구조, 기존 e2e 셀렉터도 깨질 위험이 있다.
- eager는 스크롤을 매끄럽게 하지만 4x에서 첫 렌더가 약 1.5~1.8초 늦어진다(1x에서 약 0.15초). 목록은 루틴·세션 피커로도 자주 열리므로 첫 화면 속도를 우선한다.
- 드롭은 4x 감속에서 처음 한 번 스크롤할 때만 생긴다. 한 번 불러온 뒤에는 캐시를 쓰고, 1x에서는 드롭이 없다. 50ms를 넘는 long task는 최대 81ms였다.
- 유휴 시간에 몇 장씩 `new Image()`로 미리 불러오는 방법도 시험했다. 스크롤 전 요청 수(47)와 드롭이 바뀌지 않아 효과가 없었고, 이 코드는 넣지 않았다. `requestIdleCallback`으로 130장을 한 번에 eager로 바꾸는 방법은 700ms 넘는 long task가 생겨 더 나빴다.

## 4. 반영

- 코드: 변경 없음. `ExerciseThumb`는 `loading="lazy"`, `decoding="async"`를 유지한다.
- 측정 스크립트 `scripts/perf/exercise-list-scroll.mjs`를 추가했다. 환경 변수 `CPU_RATE`, `STUB_IMAGES=1|png`, `IMMEDIATE=1`로 위 구성을 다시 잴 수 있다.
- 개발 명세 `docs/3.specification/exercise-media-screen.md` '알아 둘 점'에서 이 문서를 링크한다.
- 후속 후보(이번 범위 밖): 썸네일 130장을 스프라이트 한 장으로 묶어 요청과 이미지 수를 줄이면 첫 렌더를 늦추지 않고 스크롤 드롭을 줄일 수 있다. 실제 저사양 기기에서 끊김이 보고되면 검토한다.

## 5. 확인

- 측정: `pnpm build && pnpm preview --port 4173`을 띄운 뒤 `node scripts/perf/exercise-list-scroll.mjs`를 실행한다. 비교 대상 빌드는 `vite build --outDir`로 따로 만들어 `vite preview --outDir ... --bypass-lock`으로 띄운다.
- 한계: headless Chromium에서 CPU 감속으로 흉내 낸 결과다. 실제 기기의 GPU 래스터와 이미지 디코딩 스레드는 다를 수 있다. 같은 기기에서도 다른 작업 부하에 따라 첫 렌더 시간이 2배까지 흔들렸으므로, 구성은 같은 시간대에 번갈아 잰 값끼리만 비교했다.
- e2e: `e2e/exercise-media.spec.ts`가 목록 첫 화면 썸네일 로드와 루틴 편집 피커 썸네일(행으로 스크롤한 뒤 로드)을 확인한다.

## 6. 라이선스 URL (임시 경로)

설정 > 앱 정보 > 오픈소스 라이선스의 운동 그림 항목은 URL 칸에 앱 안 경로 `/exercise-media/`를 보인다. 이 경로는 임시 값이다.

- 운동 그림은 FP-102가 포즈 데이터에서 만든 자체 제작 SVG(`license: own-work`)라 외부 출처 URL이 없다.
- 이 프로젝트의 공개 저장소 URL이 아직 정해지지 않았다. `package.json`에 `repository`·`homepage` 필드가 없다.
- 저장소 URL이 정해지면 `src/app/pages/settings/settingsTexts.ts`의 `OPEN_SOURCE_LICENSES` 항목 `url`을 그 저장소의 `public/exercise-media/` 경로나 생성기(`scripts/exercise-media/`) 경로로 바꾸고, `e2e/exercise-media.spec.ts`의 기대 문구도 함께 바꾼다.
