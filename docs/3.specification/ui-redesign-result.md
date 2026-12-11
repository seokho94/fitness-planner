# UI 개선·운동 미디어 결과 (FP-106)

- 작업: FP-106 (상위: FP-92 UI/UX 재점검 및 시각 개선, FP-93 운동 미디어)
- 작성일: 2026-12-10
- 근거: [ui-audit.md](../5.improvements/ui-audit.md), [ui-redesign.md](../5.improvements/ui-redesign.md), [exercise-media.md](../2.feature/exercise-media.md)
- 이슈 기록: [ui-redesign-issues.md](../4.issue/ui-redesign-issues.md)

판정은 코드와 전후 캡처로 확인했다. "이후" 캡처는 `docs/5.improvements/ui-audit/after/`(FP-101·FP-105 반영 후, 통합 브랜치의 최종 상태)다. FP-99 시점 캡처 `docs/5.improvements/ui-audit-after/`는 토큰만 바뀐 중간 상태라 비교표에 쓰지 않는다.

## 1. 반영 요약

| 작업 | 내용 | 명세 |
| --- | --- | --- |
| FP-99 | 디자인 토큰 v2(청록 기운 중립색, 반경 12px, `surface-2`·`highlight`·`shadow-float`), Pretendard Variable 셀프 호스팅 | [ui-tokens-v2](./ui-tokens-v2.md) |
| FP-100 | 공통 컴포넌트·앱 셸: `Card`, `ListRow`, 활성 탭 pill, 체성분 탭 `Activity` 아이콘, 페이지 헤더, 버튼·입력·시트 | [common-components](./common-components.md) |
| FP-101 | 우선 화면: S-01 primary 면 히어로·`ProgressRing`, S-08 세트 행(`60×8`, `surface-2` 입력, 원형 완료 체크, `secondary` 종료), S-09 버튼 위계, S-10 숫자 카드·고정 완료 버튼 | home-screen, workout-session-screen, rest-timer, workout-session-end-summary 끝의 FP-101 절 |
| FP-102 | 운동 동작 SVG 130개(260프레임)와 manifest 141개, 생성 스크립트 | [exercise-media-assets](./exercise-media-assets.md) |
| FP-103 | `ExerciseThumb`, `ExerciseMotion`, `ExerciseMediaFallback` | [exercise-media-screen](./exercise-media-screen.md) |
| FP-104 | S-02 썸네일, S-03 동작 시연, S-04 미리보기, 오픈소스 라이선스 줄, 스크롤 성능 측정 | [exercise-media-screen](./exercise-media-screen.md) |
| FP-105 | S-05~S-07, S-11~S-14, S-16 화면 시각 개선, 부위 차트 Y축 폭, 주간 볼륨 Y축 단위 | 각 화면 명세 끝의 FP-105 절 |

기능·데이터 모델·라우트·Dexie 스키마(`SCHEMA_VERSIONS`가 `[1]`)는 바뀌지 않았다.

이 작업(FP-106)은 문서만 바꾼다. 코드를 바꾸지 않았다.

## 2. 화면별 전후 스크린샷 비교표

캡처 조건은 [ui-audit.md](../5.improvements/ui-audit.md) 1장과 같다(360×800 모바일 라이트·다크, 1024×768 PC 라이트).

| 화면 | 이전 | 이후 | 눈에 띄는 변화 |
| --- | --- | --- | --- |
| S-01 홈 | [라이트](../5.improvements/ui-audit/S-01_360_light.png) · [다크](../5.improvements/ui-audit/S-01_360_dark.png) · [PC](../5.improvements/ui-audit/S-01_1024_light.png) | [라이트](../5.improvements/ui-audit/after/S-01_360_light.png) · [다크](../5.improvements/ui-audit/after/S-01_360_dark.png) · [PC](../5.improvements/ui-audit/after/S-01_1024_light.png) | 오늘의 루틴이 primary 면 히어로, 이번 주 진행 링 |
| S-02 운동 라이브러리 | [라이트](../5.improvements/ui-audit/S-02_360_light.png) · [다크](../5.improvements/ui-audit/S-02_360_dark.png) · [PC](../5.improvements/ui-audit/S-02_1024_light.png) | [라이트](../5.improvements/ui-audit/after/S-02_360_light.png) · [다크](../5.improvements/ui-audit/after/S-02_360_dark.png) · [PC](../5.improvements/ui-audit/after/S-02_1024_light.png) | 행마다 56px 썸네일 |
| S-03 운동 상세 | [라이트](../5.improvements/ui-audit/S-03_360_light.png) · [다크](../5.improvements/ui-audit/S-03_360_dark.png) · [PC](../5.improvements/ui-audit/S-03_1024_light.png) | [라이트](../5.improvements/ui-audit/after/S-03_360_light.png) · [다크](../5.improvements/ui-audit/after/S-03_360_dark.png) · [PC](../5.improvements/ui-audit/after/S-03_1024_light.png) | 상단 동작 시연과 재생·정지 버튼 |
| S-06 루틴 편집 | [라이트](../5.improvements/ui-audit/S-06_360_light.png) · [다크](../5.improvements/ui-audit/S-06_360_dark.png) · [PC](../5.improvements/ui-audit/S-06_1024_light.png) | [라이트](../5.improvements/ui-audit/after/S-06_360_light.png) · [다크](../5.improvements/ui-audit/after/S-06_360_dark.png) · [PC](../5.improvements/ui-audit/after/S-06_1024_light.png) | 카드 면·반경 정리 |
| S-08 세션 진행 | [라이트](../5.improvements/ui-audit/S-08_360_light.png) · [다크](../5.improvements/ui-audit/S-08_360_dark.png) · [PC](../5.improvements/ui-audit/S-08_1024_light.png) | [라이트](../5.improvements/ui-audit/after/S-08_360_light.png) · [다크](../5.improvements/ui-audit/after/S-08_360_dark.png) · [PC](../5.improvements/ui-audit/after/S-08_1024_light.png) | 지난 기록 `60×10`이 잘리지 않음, 면 입력칸과 원형 완료 체크, 종료 버튼 secondary |
| S-09 휴식 타이머 | [라이트](../5.improvements/ui-audit/S-09_360_light.png) · [다크](../5.improvements/ui-audit/S-09_360_dark.png) · [PC](../5.improvements/ui-audit/S-09_1024_light.png) | [라이트](../5.improvements/ui-audit/after/S-09_360_light.png) · [다크](../5.improvements/ui-audit/after/S-09_360_dark.png) · [PC](../5.improvements/ui-audit/after/S-09_1024_light.png) | 공용 진행 링, `건너뛰기`만 primary |
| S-10 세션 요약 | [라이트](../5.improvements/ui-audit/S-10_360_light.png) · [다크](../5.improvements/ui-audit/S-10_360_dark.png) · [PC](../5.improvements/ui-audit/S-10_1024_light.png) | [라이트](../5.improvements/ui-audit/after/S-10_360_light.png) · [다크](../5.improvements/ui-audit/after/S-10_360_dark.png) · [PC](../5.improvements/ui-audit/after/S-10_1024_light.png) | 볼륨 큰 숫자 카드와 지표 3열 |
| S-11 히스토리 | [라이트](../5.improvements/ui-audit/S-11_360_light.png) · [다크](../5.improvements/ui-audit/S-11_360_dark.png) · [PC](../5.improvements/ui-audit/S-11_1024_light.png) | [라이트](../5.improvements/ui-audit/after/S-11_360_light.png) · [다크](../5.improvements/ui-audit/after/S-11_360_dark.png) · [PC](../5.improvements/ui-audit/after/S-11_1024_light.png) | 헤더·카드 면 정리 |
| S-13 통계 | [라이트](../5.improvements/ui-audit/S-13_360_light.png) · [다크](../5.improvements/ui-audit/S-13_360_dark.png) · [PC](../5.improvements/ui-audit/S-13_1024_light.png) | [라이트](../5.improvements/ui-audit/after/S-13_360_light.png) · [다크](../5.improvements/ui-audit/after/S-13_360_dark.png) · [PC](../5.improvements/ui-audit/after/S-13_1024_light.png) | 주간 볼륨 Y축이 `2,250` 형식, 부위 이름 표시 |
| S-14 체성분 | [라이트](../5.improvements/ui-audit/S-14_360_light.png) · [다크](../5.improvements/ui-audit/S-14_360_dark.png) · [PC](../5.improvements/ui-audit/S-14_1024_light.png) | [라이트](../5.improvements/ui-audit/after/S-14_360_light.png) · [다크](../5.improvements/ui-audit/after/S-14_360_dark.png) · [PC](../5.improvements/ui-audit/after/S-14_1024_light.png) | 큰 숫자 위계 유지. 꺾은선 끝 끊김은 그대로 |
| S-16 설정 | [라이트](../5.improvements/ui-audit/S-16_360_light.png) · [다크](../5.improvements/ui-audit/S-16_360_dark.png) · [PC](../5.improvements/ui-audit/S-16_1024_light.png) | [라이트](../5.improvements/ui-audit/after/S-16_360_light.png) · [다크](../5.improvements/ui-audit/after/S-16_360_dark.png) · [PC](../5.improvements/ui-audit/after/S-16_1024_light.png) | 섹션 제목·버튼 위계 정리 |

## 3. ui-audit.md 심각도 상 항목별 해결 여부

| 번호 | 항목 | 판정 | 근거 |
| --- | --- | --- | --- |
| H-1 | 중립색·라운드·그림자가 shadcn 기본값 | 해결 | FP-99. `src/styles/globals.css`가 청록 기운 중립색(`--background: oklch(0.985 0.004 190)` 등)과 `--radius: 0.75rem`을 쓴다. 대비는 `src/styles/tokens.test.ts`가 확인한다 |
| H-2 | Pretendard 미적용 | 해결 | FP-99. `src/assets/fonts/pretendard/` 셀프 호스팅, `e2e/smoke.spec.ts`가 로드를 확인한다. [pretendard-font-self-host.md](../4.issue/pretendard-font-self-host.md)는 이 반영으로 닫을 수 있다 |
| H-3 | 같은 `rounded-lg border p-4` 카드 반복 | 보류(일부 해결) | FP-100이 `Card` 컴포넌트를 만들었다. FP-101이 S-01·S-10에, FP-105가 S-05~S-07·S-11~S-16에 적용했다. 남은 곳은 S-12 수정 모드의 `SessionEditor.tsx:66,167` 두 곳이다. 이 화면은 개선 작업 범위에 없었다 |
| H-4 | 운동 라이브러리·상세에 그림이 없다 | 해결 | FP-102~104. S-02 썸네일, S-03 동작 시연. 외부 이미지가 아니라 자체 제작 SVG다(5장) |
| H-5 | 세션 세트 행에서 지난 기록이 잘리고 입력칸과 완료 체크가 같은 모양 | 해결 | FP-101. 이후 캡처 `S-08_360_light.png`에서 지난 기록이 `60×10`으로 다 보인다. 입력칸은 `surface-2` 면, 완료는 48px 원형 체크로 모양이 다르다. 하단 스테퍼 바의 `다음` 위계는 별도 작업으로 남았다([workout-session-screen](./workout-session-screen.md) FP-101 절) |
| H-6 | 부위별 세트 수 Y축 이름 잘림, 체성분 꺾은선 끝 끊김 | 보류(일부 해결) | 부위 이름은 이제 보인다(`MuscleSetsChart.tsx`가 Y축 폭을 이름 길이에 맞춘다). 이후 캡처 S-13에서 막대가 빨강·파랑 두 개로 그려져 의미를 알 수 없고, S-14 선은 마지막 점 앞에서 끊긴다(그리기 애니메이션 중 캡처인지 확인 필요) |

해결 4건, 보류 2건(H-3·H-6, 둘 다 일부 해결)이다.

## 4. 운동 미디어 AC별 상태표

기준은 [exercise-media.md](../2.feature/exercise-media.md) 3장이다.

| AC | 상태 | 근거 |
| --- | --- | --- |
| AC-EXM-01 manifest가 시드와 맞다 | 충족 | `src/data/seed/exerciseMedia.test.ts` |
| AC-EXM-02 프레임 파일이 실제로 있다 | 충족 | `src/data/seed/exerciseMedia.test.ts`(참조 파일 존재, `fallbackReason` 규칙) |
| AC-EXM-03 용량 예산 | 충족 | `src/data/seed/exerciseMedia.test.ts`(프레임당 60KB, 전체 15MB). 실측 약 0.3MB |
| AC-EXM-04 조회 함수의 대체 판정 | 일부 | 구현은 `src/ui/lib/useExerciseMedia.ts`. 사용자 정의·매칭 없음 경우는 `src/ui/components/common/ExerciseMedia.test.tsx`가 확인한다. 조회 함수만 4경우로 나눈 단위 테스트는 없다 |
| AC-EXM-05 목록 썸네일 | 충족 | `src/ui/components/common/ExerciseMedia.test.tsx`(`ExerciseThumb`), `e2e/exercise-media.spec.ts`(목록 썸네일, 커스텀 운동 대체 이미지) |
| AC-EXM-06 상세 자동 재생·정지 | 충족 | `src/ui/components/common/ExerciseMedia.test.tsx`(간격마다 프레임 변경·정지), `e2e/exercise-media.spec.ts` |
| AC-EXM-07 움직임 줄이기 | 충족 | `src/ui/components/common/ExerciseMedia.test.tsx`, `e2e/exercise-media.spec.ts`(`reducedMotion: 'reduce'`) |
| AC-EXM-08 대체 이미지가 정상 상태 | 충족 | `src/ui/components/common/ExerciseMedia.test.tsx`(커스텀·매칭 없음, 로드 오류), `e2e/exercise-media.spec.ts` |
| AC-EXM-09 대체 텍스트 규칙 | 일부 | 정의서는 플레이어 `role="img"`+`aria-label`, 썸네일 `aria-hidden`이다. 구현은 프레임 `img`에 한국어 `alt`를 둔다(`ExerciseMedia.test.tsx` "모든 img에 한국어 alt"). 5장 참고 |
| AC-EXM-10 DB·백업 포맷 불변 | 충족 | `src/data/dexie/db.test.ts`(`SCHEMA_VERSIONS`가 `[1]`)와 기존 가져오기·내보내기 테스트 수정 없이 통과 |
| AC-EXM-11 오프라인 이미지 | 미충족 | 서비스 워커·캐시 구현이 이 저장소에 없고 오프라인 e2e도 없다. PWA 도입 때 같이 한다 |
| AC-EXM-12 라이선스 표기 | 일부 | `public/exercise-media/LICENSE`(파일 확인은 `exerciseMedia.test.ts`), 설정 시트 줄은 `e2e/exercise-media.spec.ts`. 파일 이름이 정의서의 `LICENSE.md`와 다르다(5장) |
| AC-EXM-13 대비 4.5:1 | 일부 | `src/styles/tokens.test.ts`가 근육 13개 토큰을 카드 배경에 3:1로 확인한다. 대체 이미지 타일의 그림·배경 4.5:1 검사는 없다 |

충족 8, 일부 4, 미충족 1이다. AC-EXM-12는 파일과 설정 줄은 있지만 이름이 정의서와 달라 일부로 본다.

## 5. 정의서와 달라진 점

- 소스: 작업 지시 가정(free-exercise-db 번들)과 달리 정의서·설계를 따라 외부 이미지를 쓰지 않고 SVG를 생성했다. 형식은 WebP가 아니라 SVG다. 근거는 [exercise-media-assets.md](./exercise-media-assets.md) 1장이다.
- 그림 품질: 템플릿 53개를 장비 기호만 바꿔 재사용해, 같은 템플릿 운동은 그림이 거의 같다.
- 접근성: 목록 썸네일에 `aria-hidden`이 아니라 한국어 `alt`를 둔다(AC-EXM-09).
- 라이선스 파일 이름은 `LICENSE`이고, 설정의 항목 이름은 `운동 그림(자체 제작 SVG)`이다(`운동 일러스트`가 아니다). 위치 칸은 임시로 `/exercise-media/`다.
- 가상화: 목록 가상화는 넣지 않고 lazy 로딩만 둔다([exercise-list-scroll-performance.md](../4.issue/exercise-list-scroll-performance.md)).
- UI 설계 7장의 S2(우선 화면)는 FP-101이 했다. 다만 S-10의 지난번 대비 증감·PR 배지와 S-08 하단 스테퍼 바는 보류했다. S4(모션·피드백 전반)는 별도 작업이 없다. FP-101이 세트 완료 체크 전환에만 `motion-safe:` 모션을 넣었다.

## 6. 남은 일

- FP-101 보류분: S-10 지난번 대비 증감·PR 배지(audit M-4 일부), S-08 하단 스테퍼 바 `다음` 위계, 홈 요일 점 표현.
- 모션·피드백(ui-redesign 6장, audit L-2): 세션 종료와 개인 기록 갱신 때의 움직임.
- H-3 잔여: `SessionEditor.tsx`의 `rounded-lg border p-4`를 `Card`로 바꾼다.
- H-6 잔여: 부위 차트 막대 색 두 개의 의미 확인, S-14 선 끝 끊김을 실제 화면에서 확인한다.
- M-7: 기록 1회일 때 빈 차트 대신 안내만 보이도록 한다(S-03, S-13).
- AC-EXM-11 서비스 워커 오프라인 캐시, AC-EXM-13의 대체 이미지 4.5:1 검사, AC-EXM-04 조회 함수 단위 테스트.
- 그림 품질 개선(동작별 세부 자세). 외부 소스를 쓰려면 권리 확인 후 manifest `source`만 바꾼다.
- 시각 방향 결정 D-1~D-8, D-10, D-12(ui-redesign 8장 `확인 필요`)는 사용자 확인이 남았다.
