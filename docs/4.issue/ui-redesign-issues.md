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

## 3. 작업 브랜치에 FP-101이 빠져 결과를 잘못 판정했다

- 현상: 처음 작성할 때 S-01, S-08, S-09, S-10 개선 커밋이 보이지 않았다. 그래서 H-5를 보류로, S2를 미착수로 적었다. 통합 브랜치에 병합할 때는 `ui-audit/after/` PNG 19개와 `SessionCard.tsx`, `SessionDetailPage.tsx`, `InProgressBanner.tsx`가 양쪽에서 달라 충돌했다.
- 원인: 이 브랜치는 선행 브랜치 `agile/FP-104`(+FP-105) 위에서 시작했다. 그 사이 통합 브랜치에 FP-101(우선 화면)과 FP-102 후속 커밋(`2f3492c`, LICENSE 출처 명시)이 들어갔다. FP-101과 FP-105가 같은 캡처 파일을 각자 다시 찍었다.
- 조치: `git merge`가 허용되지 않아, 이 작업의 문서 4개를 뺀 모든 경로를 `git restore --source=agile/integration`으로 통합 브랜치 내용과 맞췄다. 그다음 새 캡처와 FP-101 명세로 결과 문서를 다시 판정했다.
- 반영: [ui-redesign-result.md](../3.specification/ui-redesign-result.md) 1·2·3·5·6장. H-5는 해결로 바꿨고, H-3 잔여는 `SessionEditor.tsx` 두 곳만 남았다.
- 확인: 통합 브랜치와의 차이가 이 작업의 문서 4개뿐이다(`git diff --stat agile/integration`). 모션·피드백 전반(S4)은 아직 별도 작업이 없다.

## 4. 오프라인 이미지 캐시가 없다

- 현상: AC-EXM-11(오프라인에서 썸네일 표시)을 확인할 수 없다.
- 원인: 이 저장소에 서비스 워커·캐시 등록이 없다.
- 조치: 미충족으로 표시했다.
- 반영: 결과 문서 4·6장.
- 확인: 열림. PWA 작업 때 처리한다.

## 5. CLAUDE.md 추가가 통합 브랜치 병합을 막았다

- 현상: 처음에는 이 브랜치에 `CLAUDE.md`를 새로 커밋했다. 그런데 통합 브랜치로 병합할 때 `error: The following untracked working tree files would be overwritten by merge`로 실패했다.
- 원인: 저장소에 커밋된 `CLAUDE.md`는 없다. 다만 통합 브랜치를 체크아웃한 원본 저장소(`C:\dev\git\my\fitness-planner`)에는 set-claude가 만든 추적되지 않는 `CLAUDE.md`가 있다. 그 파일에는 `## 주의`의 커밋 작성자 메모 등 사용자가 쓴 내용이 있다. 같은 경로를 커밋으로 들이면 git이 이 파일을 덮어쓰지 않으려고 병합을 거부한다. 다른 추적되지 않는 파일(`.claude/`, `docs/README.md` 등)은 이 브랜치에 없어 충돌하지 않는다.
- 조치: 작업 폴더 밖의 사용자 파일은 고칠 수 없고 지워서도 안 된다. 그래서 이 브랜치에서 `CLAUDE.md`를 뺐다. 갱신할 현황 문구는 아래에 남긴다.
- 반영: 원본 저장소 `CLAUDE.md`의 `## 프로젝트 현황` 절에 다음 문단을 넣는다(사용자 작업).

  ```markdown
  기준일 2026-12-10.

  - MVP M 기능 27개 구현 완료. 요약은 `docs/3.specification/mvp-completion-summary.md`.
  - UI 개선(FP-92): 디자인 토큰 v2·Pretendard·공통 컴포넌트·우선 화면(S-01, S-08~S-10)·나머지 화면 개선 완료. 모션·피드백 전반은 미착수. 상세와 H-3·H-6 보류 사유는 `docs/3.specification/ui-redesign-result.md`.
  - 운동 미디어(FP-93): 자체 제작 SVG 130개 운동과 manifest 141개, 목록 썸네일, 상세 2프레임 동작 시연, 대체 이미지 구현 완료. 외부 이미지는 쓰지 않는다. 오프라인 캐시(AC-EXM-11)는 미구현이다.
  ```

- 확인: 이 브랜치의 트리에 원본 저장소의 추적되지 않는 경로가 하나도 없는지 `git cat-file -e`로 확인했다. CLAUDE.md를 저장소에 커밋할지는 사용자가 정한다. 커밋하려면 원본의 추적되지 않는 파일을 먼저 커밋해야 한다.
