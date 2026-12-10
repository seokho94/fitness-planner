# UI 개선·운동 미디어 개발 이슈 (FP-92 계열)

작성일: 2026-12-10 · 결과: [ui-redesign-result.md](../3.specification/ui-redesign-result.md)

## 1. 외부 이미지 대신 자체 제작 SVG를 쓴다

- 현상: 작업 지시는 free-exercise-db 이미지를 WebP로 변환해 번들하는 것을 1순위로 가정했다. 구현된 소스는 생성한 SVG다.
- 원인: 설계 문서(`docs/1.architectur/mvp-design/exercise-media.md`)와 조사 문서가 free-exercise-db 이미지의 저작권이 불확실하다고 판단해 외부 이미지를 쓰지 않기로 했다.
- 조치: FP-102가 포즈 템플릿으로 SVG 260장을 생성했다(`scripts/exercise-media/generate.mjs`).
- 반영: `public/exercise-media/`, `src/data/seed/exerciseMedia.v1.json`, [exercise-media-assets.md](../3.specification/exercise-media-assets.md).
- 확인: `exerciseMedia.test.ts`가 manifest·파일·용량 예산(실측 약 0.3MB)을 확인한다. 그림은 같은 템플릿끼리 거의 같다. 권리 확인 후 외부 소스로 바꿀 수 있다(manifest `source`·`license`).

## 2. 정의서의 접근성·라이선스 표기가 구현과 다르다

- 현상: 정의서는 목록 썸네일을 `aria-hidden`, 플레이어를 `role="img"`로 정했고 라이선스 파일을 `LICENSE.md`, 설정 줄을 `운동 일러스트`로 적었다. 구현은 `img`에 한국어 `alt`, `LICENSE`, `운동 그림(자체 제작 SVG)`이다.
- 원인: 구현 단계에서 `alt` 기반으로 만들었고 정의서를 다시 맞추지 않았다.
- 조치: 이 작업에서 코드를 바꾸지 않고 결과 문서 5장에 차이를 적었다.
- 반영: [ui-redesign-result.md](../3.specification/ui-redesign-result.md) 4·5장.
- 확인: 열림. 다음에 정의서를 고치거나 구현을 맞춘다.

## 3. 우선 화면과 모션 작업이 비어 있다

- 현상: S-01, S-08, S-09, S-10 개선과 모션·피드백(ui-redesign 7장 S2, S4)에 해당하는 커밋이 없다. 이후 캡처에서 S-08 지난 기록이 `60 kg × ...`로 잘리고 홈은 같은 테두리 카드 3개다.
- 원인: 하위 작업이 토큰(FP-99), 공통 컴포넌트(FP-100), 미디어(FP-102~104), 나머지 화면(FP-105)으로 나뉘었고 우선 화면 작업은 만들어지지 않았다.
- 조치: 결과 문서 3장에서 H-3, H-5, H-6을 보류로 표시하고 6장에 남은 일로 적었다.
- 반영: [ui-redesign-result.md](../3.specification/ui-redesign-result.md) 3·6장.
- 확인: 열림. 별도 작업으로 진행해야 한다.

## 4. 오프라인 이미지 캐시가 없다

- 현상: AC-EXM-11(오프라인에서 썸네일 표시)을 확인할 수 없다.
- 원인: 이 저장소에 서비스 워커·캐시 등록이 없다.
- 조치: 미충족으로 표시했다.
- 반영: 결과 문서 4·6장.
- 확인: 열림. PWA 작업 때 처리한다.

## 5. CLAUDE.md가 저장소에 없었다

- 현상: 작업 지시는 CLAUDE.md '프로젝트 현황' 갱신을 요구했지만 저장소에 파일이 없었다.
- 원인: 이 저장소는 CLAUDE.md를 커밋한 적이 없다(`git log --all -- CLAUDE.md` 결과 없음).
- 조치: 프로젝트 현황 절만 가진 CLAUDE.md를 새로 만들었다.
- 반영: `CLAUDE.md`.
- 확인: 내용은 코드가 아니라 docs 상태에서 확인했다. 개발 명령 표 등 나머지 절은 쓰지 않았다.
