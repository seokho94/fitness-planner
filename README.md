# my-fitness-planner

로컬 우선(Local-first) 운동 기록·계획 앱. React + Vite + TypeScript로 만든 웹앱을 PWA → Capacitor(Android)로 확장한다.
설계 문서는 [docs/](docs)에 있다.

## 개발 환경

- Node.js LTS (`.nvmrc` 참고, 24.x)
- pnpm (`package.json`의 `packageManager` 참고, Corepack 사용 권장)

버전과 기준 시점은 [개발 환경·의존성 버전](docs/3.specification/dev-environment.md)에 정리한다.

## 실행 방법

```bash
nvm use            # .nvmrc의 Node 버전 사용
corepack enable    # packageManager에 적힌 pnpm 사용
pnpm install
pnpm dev           # http://localhost:5173
```

## 스크립트

| 명령 | 설명 |
| --- | --- |
| `pnpm dev` | 개발 서버(HMR) |
| `pnpm build` | 타입 검사 후 프로덕션 빌드(`dist/`) |
| `pnpm preview` | 빌드 결과 미리보기 |
| `pnpm test` | Vitest 단위 테스트 1회 실행 (`pnpm test:watch`로 감시 모드) |
| `pnpm e2e` | Playwright E2E 테스트 (빌드 후 `vite preview`를 띄워 Desktop Chrome·모바일 360px에서 실행). 처음 한 번 `pnpm exec playwright install chromium` 필요 |
| `pnpm lint` | ESLint 검사 |
| `pnpm typecheck` | TypeScript 타입 검사(`tsc -b`) |
| `pnpm format` | Prettier 포맷 적용 (`pnpm format:check`로 검사만) |

## 폴더 구조

```
src/
  app/                 앱 셸·진입 컴포넌트
  ui/                  화면·컴포넌트 (shadcn/ui: ui/components/ui, 유틸: ui/lib)
  state/               Zustand 스토어, useLiveQuery 훅
  domain/              업무 규칙·통계 계산·Zod 스키마
  data/repositories/   Repository 인터페이스
  data/dexie/          Dexie 구현체
  platform/            Platform 인터페이스 (web/, capacitor/ 구현체)
  test/                테스트 셋업
e2e/                   Playwright E2E 테스트 (support/: IndexedDB 초기화 fixture, 시간 고정 유틸)
```

레이어 규칙은 [사전조사 종합 요약 4.2절](docs/1.architectur/pre-research-summary.md)을 따른다. 경로 별칭 `@/`는 `src/`를 가리킨다.

shadcn/ui 컴포넌트는 `pnpm dlx shadcn@latest add <컴포넌트>`로 추가한다(`components.json` 설정 사용).
