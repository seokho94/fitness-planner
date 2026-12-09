# Playwright E2E 기반

- 작업: FP-56 Playwright E2E 기반 설정과 CI 연동
- 관련 문서: [사전조사 종합 요약](../1.architectur/pre-research-summary.md) ADR-005, [개발 환경](./dev-environment.md) 8장

## 1. 완료 조건 상태

| 완료 조건 | 상태 | 확인 |
| --- | --- | --- |
| `pnpm e2e`로 스모크 테스트가 두 뷰포트에서 통과한다 | 완료 | 로컬(Windows)에서 `pnpm e2e` 10개 통과 (프로젝트 2개 × 테스트 5개) |
| CI에서 e2e 잡이 실행되고 통과한다 | 잡 추가 | `.github/workflows/ci.yml`의 `e2e` 잡. 작업 환경에서는 push할 수 없어 GitHub Actions 실행은 머지 후 확인한다 |
| 테스트 사이에 IndexedDB 데이터가 남지 않는다 | 완료 | `e2e/isolation.spec.ts` |

## 2. 구성

| 파일 | 내용 |
| --- | --- |
| `playwright.config.ts` | `testDir: e2e`, 프로젝트 `desktop-chrome`(Desktop Chrome 1280×720)과 `mobile-360`(Pixel 5 기반, 360×780). `timezoneId: Asia/Seoul`, `locale: ko-KR`. webServer `pnpm build && pnpm preview --port 4173 --strictPort`(로컬은 이미 떠 있는 서버를 재사용). trace·스크린샷은 실패한 테스트만 남긴다. CI는 재시도 1회 |
| `e2e/support/fixtures.ts` | `test`·`expect`를 다시 내보낸다. `page` fixture가 IndexedDB 초기화 스크립트를 건다. `listDatabases(page)` |
| `e2e/support/time.ts` | `freezeTime(page, at = DEFAULT_NOW)`: `page.clock.setFixedTime`으로 `Date`를 고정한다. 타이머는 그대로 흐른다. 기본 시각 `2026-01-15T09:00:00+09:00`(목) |
| `e2e/smoke.spec.ts` | 스모크 테스트 |
| `e2e/isolation.spec.ts` | IndexedDB 초기화 확인 |
| `tsconfig.e2e.json` | e2e와 `playwright.config.ts` 타입 검사(`tsc -b`에 참조로 포함). `page.evaluate` 코드 때문에 DOM lib를 넣는다 |

E2E 테스트는 `@playwright/test`가 아니라 `./support/fixtures.ts`에서 `test`를 가져온다.

## 3. 핵심 동작

### 3.1 IndexedDB 초기화

- `page` fixture가 `addInitScript`로 앱 스크립트보다 먼저 초기화 함수를 실행한다.
- 앱 DB(`my-fitness-planner`)는 동기로 `deleteDatabase`를 먼저 요청한다. 같은 이름의 open 요청은 삭제가 끝난 뒤 처리되므로 앱은 늘 빈 DB로 시작한다. 그 밖의 DB는 `indexedDB.databases()`로 찾아 지운다.
- 같은 테스트 안의 새로고침에서는 지우지 않는다. 테스트별 토큰(`testId#retry#repeatEachIndex`)을 localStorage `fp.e2e.idbReset`에 남기고, 토큰이 같으면 건너뛴다.
- Playwright는 테스트마다 새 브라우저 컨텍스트를 쓰므로 원래도 저장소가 섞이지 않는다. fixture는 나중에 storageState 재사용 같은 설정이 생겨도 데이터가 넘어가지 않도록 둔 안전장치다. `isolation.spec.ts`의 세 번째 테스트가 토큰이 다른 상황을 만들어 fixture가 DB를 지우는지 확인한다.

### 3.2 스모크 테스트

- 고정 시각에서 앱을 열고, 내비게이션 링크 5개(홈·루틴·히스토리·체성분·설정)를 차례로 눌러 URL, `aria-current="page"`, 화면 제목(h1)을 확인한 뒤 홈으로 돌아온다.
- 모바일 360px은 하단 탭(`하단 탭`)을 쓴다. Desktop Chrome(1280px)은 lg 이상이라 하단 탭이 없고 같은 5개 항목의 사이드 내비(`사이드 내비게이션`)를 쓴다(IA 1.3절).
- 홈 제목이 고정 시각의 날짜(`오늘 1월 15일 (목)`)로 나오는지 확인해 시간 고정 유틸이 동작함을 함께 본다.

## 4. CI 잡 `e2e`

| 순서 | 단계 | 내용 |
| --- | --- | --- |
| 1 | Checkout, pnpm, Node, Install | `check` 잡과 같다 |
| 2 | Read Playwright version | `pnpm exec playwright --version`으로 버전을 읽어 캐시 키에 쓴다 |
| 3 | Cache Playwright browsers | `actions/cache@v4`, 경로 `~/.cache/ms-playwright`, 키 `playwright-<OS>-<버전>-chromium` |
| 4 | Install Chromium | 캐시가 없을 때 `playwright install --with-deps chromium` |
| 5 | Install Chromium system dependencies | 캐시가 있을 때 `playwright install-deps chromium`(시스템 라이브러리는 캐시하지 않는다) |
| 6 | E2E | `pnpm e2e` (webServer가 빌드와 preview를 맡는다) |
| 7 | Upload traces | 실패했을 때만 `test-results/`를 `playwright-traces` 아티팩트로 7일간 올린다 |

## 5. 명령

```bash
pnpm exec playwright install chromium   # 처음 한 번
pnpm e2e                                # 두 프로젝트 모두
pnpm e2e --project=mobile-360           # 한 뷰포트만
pnpm exec playwright show-trace test-results/<폴더>/trace.zip
```

## 6. 그 밖의 변경

- 기준 브랜치에서 `src/app/routes.tsx`의 쓰지 않는 `PlaceholderPage` import 때문에 `pnpm lint`·`pnpm typecheck`가 실패해 이 import를 지웠다.
- `.gitignore`·`.prettierignore`·ESLint 제외 목록에 `test-results`, `playwright-report`, `blob-report`를 넣었다. ESLint는 e2e 파일에서 `react-hooks/rules-of-hooks`를 끈다(fixture의 `use()`는 React 훅이 아니다).

## 7. 남은 일

- GitHub Actions에서 `e2e` 잡이 통과하는지 첫 실행 때 확인한다.
- 핵심 시나리오 E2E(사전조사 요약 M 완료 기준, T2 5.3절 1~4)는 FP-89에서 추가했다. [핵심 사용 시나리오 E2E](./e2e-core-scenarios.md) 참고.
