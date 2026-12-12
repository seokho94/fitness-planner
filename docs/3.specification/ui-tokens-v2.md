# 디자인 토큰 v2와 Pretendard 셀프 호스팅 (FP-99)

- 작성일: 2026-12-10
- 상위: FP-92 UI/UX 재점검 / 기준: [ui-redesign.md](../5.improvements/ui-redesign.md) 2·3장
- 이전 값: [design-tokens-theme.md](design-tokens-theme.md)

## 1. 변경 내용

| 파일 | 내용 |
| --- | --- |
| `src/styles/globals.css` | 3.1절 표대로 라이트·다크 토큰 교체. 신규 `--surface-2`, `--highlight`, `--highlight-soft`, `--highlight-soft-foreground`와 `--color-*` 연결. `--radius` 0.75rem, `--radius-xl` 1rem, `--shadow-float` 추가. Pretendard CSS import |
| `src/styles/tokens.test.ts` | 신규 토큰 연결·대비 쌍(안쪽 면, 개인 기록, 선택 칩 등) 추가, 대표 값을 3.2절 표 기준으로 갱신, 반경·글꼴 확인 |
| `src/assets/fonts/pretendard/` | Pretendard Variable 동적 서브셋 CSS + woff2 92개(약 3.1MB) + `LICENSE`(SIL OFL 1.1). 패키지 의존성은 추가하지 않았다 |
| `public/fonts/Pretendard-LICENSE.txt` | 빌드 결과(`dist/fonts/`)에 라이선스 원문을 넣기 위한 사본 |
| `index.html` | 서브셋 91(라틴·숫자·자주 쓰는 한글) preload, 정적 스플래시 글꼴에 Pretendard 추가 |
| `e2e/smoke.spec.ts` | 계산된 font-family 첫 글꼴이 Pretendard Variable이고 로드됐는지 확인 |

## 2. 결정

- 3.1절에 값이 없는 `--sidebar-*`(foreground·primary·accent·border·ring)는 짝이 되는 본 토큰과 같은 값으로 맞췄다.
- `--secondary`·`--muted`는 `var(--surface-2)` 별칭 대신 같은 값을 직접 적었다. 토큰 테스트가 OKLCH 리터럴을 요구하고, 별칭이면 테마별 값 확인이 어렵다.
- `--chart-*`, `--muscle-*`, `warning`, `info`는 설계대로 바꾸지 않았다. 그래서 `--chart-1`·`--muscle-hamstrings`는 이전 primary 값 그대로이고 새 primary와 약간 다르다.
- 이 작업은 토큰 값만 바꾼다. 카드 테두리 제거, 컴포넌트 반경 클래스, `shadow-float` 적용은 컴포넌트 작업(ui-redesign 7장)에서 한다.

## 3. 확인

- `pnpm lint`, `typecheck`, `test`, `build` 통과.
- 빌드 결과 `dist/assets/`에 `PretendardVariable.subset.*.woff2`가 포함되고 `dist/fonts/Pretendard-LICENSE.txt`가 복사된다.
- 글꼴 로드는 `e2e/smoke.spec.ts`의 Pretendard 테스트로 확인한다.
- 설정 > 오픈소스 라이선스에는 이미 `Pretendard / SIL OFL 1.1` 항목이 있다(`settingsTexts.ts`).
- 전후 비교 캡처: 이전은 `docs/5.improvements/ui-audit/`(FP-95), 이후는 `UI_AUDIT_OUT=ui-audit-after pnpm ui-audit`로 만든 `docs/5.improvements/ui-audit-after/`(33장, 파일 이름이 같다). 컴포넌트 클래스는 아직 바뀌지 않아 배경·글꼴·색조·반경 토큰 차이만 보인다.

## 4. 남은 일

- 컴포넌트 단계에서 `surface-2`, `highlight`, `shadow-float`를 실제로 쓴다.
