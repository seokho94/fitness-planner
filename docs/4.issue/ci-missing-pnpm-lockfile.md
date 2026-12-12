# CI 통과 불가: `pnpm-lock.yaml` 없음

- 발견: 2026-10-07, FP-47 GitHub Actions CI 구성 작업 중
- 상태: **열림**
- 관련: FP-46(프로젝트 초기화), FP-47(CI), [개발 환경 문서](../3.specification/dev-environment.md) 8·9장

## 1. 현상

- `.github/workflows/ci.yml`은 `pnpm install --frozen-lockfile`로 의존성을 설치한다.
- 저장소에 `pnpm-lock.yaml`이 커밋되어 있지 않다. lockfile이 없으면 `--frozen-lockfile` 설치가 바로 실패한다.
- 그래서 `main`·`dev`로 push하거나 PR을 열면 CI가 Install 단계에서 실패하고, lint·typecheck·test·build는 실행되지 않는다.

## 2. 원인

- FP-46과 FP-47 작업 환경에서는 `pnpm install`을 실행할 수 없었다. 그래서 lockfile을 만들지 못했다.
- 같은 이유로 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`도 한 번도 실제로 실행해 보지 못했다.

## 3. 영향

- FP-47 인수 조건 중 다음 두 개를 아직 확인하지 못했다.
  - dev 브랜치로 push하면 CI가 실행되고 네 단계가 모두 통과한다
  - lint 오류가 있는 커밋을 올리면 CI가 실패한다(Install에서 먼저 실패하므로 lint 단계 동작을 확인할 수 없다)
- 인수 조건 "lockfile이 고정된 상태로 설치한다(`--frozen-lockfile`)"는 워크플로에 반영했다.

## 4. 해결 방법

1. pnpm 12.8.1(`packageManager`)과 Node 24(`.nvmrc`) 환경에서 `pnpm install`을 실행해 `pnpm-lock.yaml`을 만들고 커밋한다.
2. 로컬에서 `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`를 실행한다. 실패하면 고친다.
3. 설치된 `@types/node` 버전을 [개발 환경 문서](../3.specification/dev-environment.md)에 적는다.
4. `dev`로 push해 CI가 네 단계 모두 통과하는지 확인한다.
5. lint 오류를 넣은 커밋(예: 쓰지 않는 변수)을 PR로 올려 CI가 Lint 단계에서 실패하는지 확인한 뒤 PR을 닫는다.
6. 확인을 마치면 이 문서의 상태를 **해결**로 바꾸고 해결 날짜를 적는다.

## 5. 진행 (2026-12-07)

- 1번: Node 24.18.0, pnpm 12.8.1에서 `pnpm install`을 실행하고 `pnpm-lock.yaml`을 커밋했다.
- 2번: `agile/integration`에서 처음 실행했을 때 lint·typecheck·build가 각 1건, test가 11건(파일 3개) 실패했다. 고친 뒤 네 단계 모두 통과한다(test 22개 파일, 411개).
  - `MuscleSetsChart.tsx`가 쓰지 않는 `ChartSize`를 import했다. 지웠다.
  - Vitest는 `test.css.include`에 없는 CSS를 빈 문자열로 바꾼다. 그래서 `globals.css?raw`를 읽는 `tokens.test.ts`(파일 로드 실패)와 `charts.test.tsx` 팔레트 테스트 10건이 실패했다. `vitest.config.ts`에 `css: { include: [/globals\.css/] }`를 넣었다.
  - 플랫폼 경계 테스트(PI P-1)가 `requestPersistOnce.test.ts`의 테스트 이름 문자열 `navigator.storage.persist`를 위반으로 잡았다. 테스트 코드는 가짜 Platform만 쓰므로 이름에서 그 부분을 뺐다. 검사 범위는 줄이지 않았다.
- 3번: `@types/node` 24.19.4가 설치됐다. 개발 환경 문서 3장에 적었다.
- 4·5번은 남았다.
- `pnpm format:check`은 24개 파일에서 실패한다. CI 단계에는 없어 이번에는 고치지 않았다. REVIEW 중인 브랜치(FP-52·54·58·76)와 충돌하지 않도록 그 브랜치들을 머지한 뒤 따로 적용한다.
