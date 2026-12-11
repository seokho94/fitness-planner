# 운동 미디어 에셋과 manifest

- 작업: FP-102 (상위: FP-93)
- 근거: [운동 미디어 설계](../1.architectur/mvp-design/exercise-media.md) 3·4장
- 작성일: 2026-12-10

## 1. 설계와 다르게 한 점

작업 설명은 외부 소스 이미지를 내려받아 WebP로 바꾸는 파이프라인을 적었다. 설계 문서 1장이 외부 이미지를 쓰지 않기로 했으므로(free-exercise-db의 이미지 저작권이 불확실하다) 설계를 따랐다.

- 소스: 외부 이미지 없음. 포즈 데이터에서 SVG를 생성한다. 출처 URL과 수집 날짜는 없다. 권리는 저장소 소유자에게 있다(`license: own-work`).
- 변환: WebP 대신 SVG다. `sharp`·`svgo` 같은 devDependency를 추가하지 않았고 lockfile은 바뀌지 않았다. 숫자를 소수 첫째 자리로 줄여 직접 쓴다.
- LICENSE: 외부 소스가 없어 `public/exercise-media/LICENSE`에 자체 제작 고지를 둔다.
- 대체 소스를 쓰게 되면 manifest의 `source`·`license`만 바꾸면 된다.

### 1.1 출처와 날짜

| 구분 | 출처 | 날짜 | 라이선스 | 사용 |
| --- | --- | --- | --- | --- |
| 번들한 SVG 260장 | 이 저장소의 `scripts/exercise-media/generate.mjs` (포즈 데이터에서 생성) | 생성 2026-12-10 | own-work. 고지는 `public/exercise-media/LICENSE` | 사용 |
| 검토한 외부 소스 | https://github.com/yuhonas/free-exercise-db | 확인 2026-12-10 | Unlicense(코드·데이터만). 이미지 권리 불명 | 사용 안 함(설계 1장) |

외부 소스에서 받은 파일이 없으므로 외부 LICENSE 사본은 없다. 외부 이미지를 섞게 되면 그 소스의 LICENSE 원문을 `public/exercise-media/`에 함께 두고 이 표에 수집 날짜를 더한다.

## 2. 파일

| 경로 | 내용 |
| --- | --- |
| `scripts/exercise-media/generate.mjs` | 생성기. `pnpm exercise-media`로 수동 실행한다. CI에서는 돌리지 않는다 |
| `scripts/exercise-media/mapping.json` | 시드 141개 code → 동작 템플릿(`P01`~`P53`) 또는 `CARDIO_MACHINE`. 설계 4.3절 표에서 옮겼다 |
| `public/exercise-media/{code}/{0,1}.svg` | 시작·끝 프레임. 130개 운동, 260장 |
| `public/exercise-media/LICENSE` | 자체 제작 고지 |
| `src/data/seed/exerciseMedia.v1.json` | manifest. 141개 항목 |
| `src/domain/schemas/exerciseMedia.ts` | `ExerciseMediaManifestSchema` |
| `src/data/seed/exerciseMedia.test.ts` | 검증 테스트 |

## 3. 동작

- 사람은 옆모습 관절 모델이다. 템플릿은 엉덩이 위치와 몸통·위팔·아래팔·허벅지·종아리 각도로 시작·끝 자세를 적는다.
- 장비는 시드 `equipment`로 정한다. 바벨은 원판 기호, 덤벨·케틀벨은 원, 케이블·밴드는 손에서 위쪽 고정점까지 선, 머신은 손잡이 원이다. 인클라인·디클라인은 몸통 각도를 바꾼다.
- 발이 바닥에 닿고 몸이 가운데에 오도록 자세를 옮긴다. 매달리는 템플릿(P12, P27, P42)은 고정 철봉에 맞춘다.
- 유산소 기구 11개는 `frames: []`, `fallbackReason: CARDIO_MACHINE`이다.
- 규격: viewBox `0 0 320 240`, 단색 `#000`, 배경 투명.

## 4. 완료 조건

| 조건 | 상태 | 확인 |
| --- | --- | --- |
| manifest가 스키마를 통과한다 | 완료 | `exerciseMedia.test.ts` |
| 시드 141개 code가 모두 있고 항목마다 frames 또는 fallbackReason이 있다 | 완료 | 같은 테스트 |
| 참조 파일이 있고 프레임당 60KB·전체 15MB 이하다 | 완료 | 같은 테스트. 실측 전체 약 0.3MB |
| 소스 LICENSE 사본, 출처 URL·수집 날짜 | 완료(대체) | 외부 소스를 쓰지 않았다. `public/exercise-media/LICENSE`에 출처와 생성 날짜를 적은 자체 제작 고지를 두고, 출처·날짜는 1.1절에 적었다 |

## 5. 남은 일

- 그림이 단순한 선 그림이다. 포즈 각도는 눈으로 대략 맞춘 값이고 동작별 세부 자세(그립 폭, 시선, 장비 위치)는 거칠다. 같은 템플릿을 쓰는 운동은 장비 기호 외에는 같은 그림이다. 품질 개선은 별도 작업으로 다룬다.
- 화면 표시(`ExerciseMedia` 컴포넌트, 플레이어, 대체 이미지)는 이 작업 범위가 아니다.
