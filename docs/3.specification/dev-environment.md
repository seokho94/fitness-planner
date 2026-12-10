# 개발 환경·의존성 버전

- 작업: FP-46 Vite React-TS 프로젝트 초기화와 개발 도구 설정
- **버전 기준 시점: 2026-10-02** (npm 레지스트리 `latest` 태그, Node.js 배포 목록 기준)
- 관련 문서: [사전조사 종합 요약](../1.architectur/pre-research-summary.md) ADR-001~005, 4.2절(레이어 구조), R-4(버전 재확인)

## 1. 런타임·도구

| 항목 | 버전 | 비고 |
| --- | --- | --- |
| Node.js | 24.x LTS (기준 시점 최신 v24.21.0 "Krypton") | `.nvmrc`=`24`. v26은 기준 시점에 Current(LTS 전환 전)라 쓰지 않음. jsdom 30이 `^24.15.0`을 요구해 `engines.node`=`>=24.15.0` |
| pnpm | 12.8.1 | `packageManager` 필드로 고정, Corepack 사용 |

## 2. 런타임 의존성 (`dependencies`)

| 패키지 | 버전 | 용도 / 근거 |
| --- | --- | --- |
| react, react-dom | 19.3.0 | UI (ADR-001) |
| react-router-dom | 7.18.4 | 라우팅 (ADR-005) |
| dexie | 4.4.6 | IndexedDB 저장소 (ADR-002) |
| dexie-react-hooks | 4.4.0 | `useLiveQuery` (ADR-003) |
| zustand | 5.0.15 | UI 상태 (ADR-003) |
| react-hook-form | 7.89.0 | 폼 (ADR-005) |
| zod | 4.6.5 | 폼·가져오기 검증 스키마 (ADR-005) |
| @hookform/resolvers | 5.9.1 | RHF ↔ Zod 연결 (zod ^4 지원) |
| date-fns | 4.4.0 | 날짜 계산 (ADR-005) |
| recharts | 3.10.1 | 차트 (ADR-004) |
| react-is | 19.3.0 | recharts 피어 의존성 |
| uuid | 14.0.2 | UUID v7 생성(`v7()`), 자체 타입 포함 |
| lucide-react | 1.49.0 | 아이콘 (shadcn/ui 기본 아이콘) |
| class-variance-authority | 0.7.1 | shadcn/ui 변형 클래스 |
| clsx | 2.1.1 | shadcn/ui `cn()` |
| tailwind-merge | 3.7.0 | shadcn/ui `cn()` |
| radix-ui | ^1.4.3 | shadcn/ui 프리미티브(Dialog, AlertDialog, ToggleGroup, Slot). FP-54에서 추가 |
| vaul | ^1.1.2 | shadcn/ui `Drawer`(바텀시트). FP-54에서 추가 |
| sonner | ^2.0.7 | shadcn/ui `Sonner`(토스트). FP-54에서 추가 |

- FP-54 추가분 3개는 설치할 수 없는 환경에서 알려진 최신 안정 버전 계열을 `^` 범위로 적었다. 첫 `pnpm install` 때 설치된 버전을 이 표에 적는다.

## 3. 개발 의존성 (`devDependencies`)

| 패키지 | 버전 | 용도 |
| --- | --- | --- |
| vite | 8.3.2 | 번들러·개발 서버 |
| @vitejs/plugin-react | 6.1.1 | React 플러그인 (vite ^8) |
| typescript | ~6.0.3 | 아래 4.1 참고 |
| @types/react, @types/react-dom | 19.3.0 | React 타입 |
| @types/node | ^24 (설치 24.19.4) | Node LTS(24)에 맞춤. `vite.config.ts` 타입 |
| tailwindcss, @tailwindcss/vite | 4.3.3 | Tailwind CSS v4 (Vite 플러그인 방식, `tailwind.config` 없음) |
| tw-animate-css | 1.4.0 | shadcn/ui 애니메이션 |
| shadcn | 4.21.1 | shadcn/ui CLI (`components.json`) |
| eslint | 10.11.0 | 린트 (flat config) |
| @eslint/js | 10.0.1 | ESLint 기본 규칙 |
| typescript-eslint | 8.71.0 | TS 린트 |
| eslint-plugin-react-hooks | 7.1.1 | `configs.flat.recommended` |
| eslint-plugin-react-refresh | 0.5.7 | `reactRefresh.configs.vite()` |
| eslint-config-prettier | 10.1.8 | Prettier와 겹치는 규칙 끄기 |
| globals | 17.13.0 | 브라우저 전역 |
| prettier | 3.9.9 | 포맷터 |
| prettier-plugin-tailwindcss | 0.8.1 | Tailwind 클래스 정렬 |
| vitest | 5.0.3 | 단위 테스트 (jsdom 환경) |
| jsdom | 30.1.1 | 테스트 DOM |
| @testing-library/react | 16.3.3 | RTL |
| @testing-library/dom | 10.4.2 | RTL 피어 의존성 |
| @testing-library/jest-dom | 7.0.1 | DOM 매처 (`/vitest` 진입점) |
| fake-indexeddb | 6.2.5 | Node에서 IndexedDB 대체 (`fake-indexeddb/auto`, 테스트 셋업에서 로드) |
| @playwright/test | ^1.65.2 (설치 1.65.2) | E2E 테스트. FP-56에서 추가. 상세는 [e2e-setup.md](./e2e-setup.md) |

`package.json`은 위 버전을 `^`(TypeScript만 `~`) 범위로 적는다. 실제 설치 버전은 `pnpm-lock.yaml`이 고정한다.

### 4.1 TypeScript 6.0을 쓰는 이유

- 기준 시점 `typescript@latest`는 **7.0.2**(Go 기반 네이티브 컴파일러)다.
- `typescript-eslint` 8.71.0의 피어 범위가 `typescript >=4.8.4 <6.1.0`이라 7.0과 함께 쓸 수 없다.
- 그래서 6.0 계열 최신 패치(**6.0.3**)를 `~6.0.3`으로 고정한다. Vite 공식 `create-vite` react-ts 템플릿도 `~6.0.2`를 쓴다.
- **재검토 조건**: typescript-eslint가 TS 7을 지원하면 올린다.
- TS 6.0 기본값 변화 대응: `types` 기본값이 빈 배열이 되어 `tsconfig.app.json`에 `vite/client`, `tsconfig.node.json`에 `node`를 직접 적는다. `baseUrl`이 deprecated라 `paths`만 쓴다.

## 5. 설정 요약

| 항목 | 파일 | 내용 |
| --- | --- | --- |
| TypeScript | `tsconfig.json`(참조), `tsconfig.app.json`(src), `tsconfig.node.json`(설정 파일), `tsconfig.e2e.json`(e2e, `playwright.config.ts`) | `strict`, `noUnusedLocals/Parameters`, `noUncheckedSideEffectImports`, 경로 별칭 `@/*` → `src/*` |
| Vite | `vite.config.ts` | React·Tailwind 플러그인, 별칭 `@` → `src` |
| Vitest | `vitest.config.ts` | Vite 설정 병합, `environment: 'jsdom'`, 셋업 `src/test/setup.ts`, 대상 `src/**/*.{test,spec}.{ts,tsx}`(docs의 검증 스크립트 제외) |
| 테스트 셋업 | `src/test/setup.ts` | jest-dom 매처, `fake-indexeddb/auto`, 테스트마다 `cleanup()` |
| ESLint | `eslint.config.js` | `@eslint/js` recommended + typescript-eslint recommended + react-hooks + react-refresh(vite) + prettier. `dist`, `coverage`, `docs` 제외 |
| Prettier | `.prettierrc.json`, `.prettierignore` | 작은따옴표, trailing comma all, 폭 100, Tailwind 클래스 정렬. `docs` 제외 |
| Tailwind | `src/styles/globals.css` | `@import 'tailwindcss'`, 디자인 토큰(shadcn/ui 변수 + 확장 토큰) 라이트/다크, `.dark` 변형. 상세는 [design-tokens-theme.md](./design-tokens-theme.md) |
| shadcn/ui | `components.json` | style `new-york`, baseColor `neutral`, 아이콘 `lucide`, 별칭: components `@/ui/components`, ui `@/ui/components/ui`, utils `@/ui/lib/utils`, hooks `@/state/hooks` |

## 6. 폴더 구조 (사전조사 4.2절)

| 경로 | 레이어 |
| --- | --- |
| `src/app` | 앱 셸·진입 컴포넌트 |
| `src/ui` | UI 레이어 (shadcn/ui 컴포넌트, `cn()` 유틸) |
| `src/state` | 상태·훅 레이어 (Zustand, `useLiveQuery` 훅) |
| `src/domain` | 도메인·서비스 레이어 |
| `src/data/repositories` | Repository 인터페이스 |
| `src/data/dexie` | Dexie 구현체 |
| `src/platform/{web,capacitor}` | Platform 인터페이스와 구현체 |

빈 폴더는 `.gitkeep`으로 유지한다.

## 7. 스크립트

`dev`, `build`(`tsc -b && vite build`), `preview`, `test`(`vitest run`), `test:watch`, `e2e`(`playwright test`), `lint`(`eslint .`), `typecheck`(`tsc -b`), `format`(`prettier --write .`), `format:check`.

## 8. CI (GitHub Actions)

- 작업: FP-47. 파일: `.github/workflows/ci.yml`
- 트리거: `main`, `dev` 브랜치로 `push`, `main`, `dev`를 대상으로 하는 `pull_request`. 같은 ref에서 새 실행이 시작되면 이전 실행을 취소한다.
- 잡 `check`(ubuntu-latest)는 아래 순서로 실행하고, 한 단계라도 실패하면 잡이 실패한다.

| 순서 | 단계 | 내용 |
| --- | --- | --- |
| 1 | Setup pnpm | `pnpm/action-setup@v4`. 버전은 `packageManager`(pnpm 12.8.1)를 따른다 |
| 2 | Setup Node.js | `actions/setup-node@v5`, `node-version-file: .nvmrc`, `cache: pnpm` |
| 3 | Install | `pnpm install --frozen-lockfile` (lockfile과 `package.json`이 어긋나면 실패) |
| 4 | Lint | `pnpm lint` |
| 5 | Typecheck | `pnpm typecheck` |
| 6 | Test | `pnpm test` |
| 7 | Build | `pnpm build` |

- 잡 `e2e`(FP-56)는 `check`와 나란히 돌며 `pnpm e2e`를 실행한다. Chromium 바이너리를 캐시하고, 실패하면 `test-results/`(trace)를 아티팩트로 올린다. 상세는 [e2e-setup.md](./e2e-setup.md) 4장.
- `--frozen-lockfile`이라 `pnpm-lock.yaml`이 커밋되어 있어야 CI가 통과한다(9장 첫 항목, 이슈 [ci-missing-pnpm-lockfile](../4.issue/ci-missing-pnpm-lockfile.md)).

## 9. 남은 확인 사항

- ~~FP-46 작업 환경에서는 `pnpm install`을 실행할 수 없어 `pnpm-lock.yaml`을 만들지 못했고, dev·build·lint·typecheck·test도 직접 돌려 보지 못했다.~~ → 2026-12-07 lockfile을 커밋하고 lint·typecheck·test·build를 확인했다([이슈](../4.issue/ci-missing-pnpm-lockfile.md) 5장).
- ~~`@types/node`는 24.x 최신 패치를 확인하지 못해 `^24.0.0` 범위로 적었다.~~ → 설치 버전 24.19.4를 3장에 적었다.
- ~~디자인 토큰(design-tokens.md)을 `src/index.css`에 반영하는 일은 별도 작업으로 한다.~~ → FP-50에서 `src/styles/globals.css`로 반영했다.
