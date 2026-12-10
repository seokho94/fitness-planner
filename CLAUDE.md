# my-fitness-planner

운동 기록·루틴·체성분 관리 앱(React, Dexie, 오프라인 우선 PWA 계획). 문서는 `docs/` 번호 폴더 규칙을 따른다.

## 프로젝트 현황

기준일 2026-12-10.

- MVP M 기능 27개 구현 완료. 요약은 `docs/3.specification/mvp-completion-summary.md`.
- UI 개선(FP-92): 디자인 토큰 v2·Pretendard·공통 컴포넌트·나머지 화면(S-05~S-07, S-11~S-16) 개선 완료. 우선 화면 S-01·S-08~S-10 개선과 모션·피드백은 미착수. 상세와 H-3·H-5·H-6 보류 사유는 `docs/3.specification/ui-redesign-result.md`.
- 운동 미디어(FP-93): 자체 제작 SVG 130개 운동과 manifest 141개, 목록 썸네일, 상세 2프레임 동작 시연, 대체 이미지 구현 완료. 외부 이미지는 쓰지 않는다. 오프라인 캐시(AC-EXM-11)는 미구현이다.
- 개발 이슈는 `docs/4.issue/`, 개선 후보는 `docs/5.improvements/`에 있다.
