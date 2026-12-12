# Pretendard Variable 글꼴 self-host 미적용 (FP-91)

- 상태: 열림 (보류)
- 관련 작업: FP-91 (부모 FP-50 디자인 토큰·테마)
- 기준 문서: S2 `docs/1.architectur/design-system/design-tokens.md` 5.1절

## 1. 문제

S2 5.1절은 Pretendard Variable 동적 서브셋 CSS + woff2와 OFL 라이선스 파일을 앱에 넣고(self-host, CDN 의존 없음) `src/styles/globals.css` 앞부분에서 import하도록 정했다. 지금 저장소에는 글꼴 파일이 없어 `--font-sans`의 대체 글꼴 순서(`-apple-system`, `BlinkMacSystemFont`, `system-ui` …)대로 보인다.

## 2. 원인

작업 환경에서 글꼴 파일을 받을 수 없었다.

- 허용된 셸 명령에 패키지 설치(`pnpm add`, `npm install`)나 다운로드(curl 등)가 없다.
- 파일 도구는 텍스트만 쓸 수 있어 woff2(바이너리, 약 90개)를 만들 수 없다.
- `node_modules`와 로컬 pnpm 저장소에 `pretendard` 패키지가 없다.

파일 없이 `@import`만 넣으면 빌드가 깨지므로 `globals.css`는 바꾸지 않았다.

## 3. 영향

- 화면이 OS 기본 산세리프로 보인다. 레이아웃·토큰은 그대로이고 기능에는 영향이 없다.
- iOS·Android·데스크톱에서 글자 모양과 폭이 조금씩 다르다.

## 4. 해결 방법

글꼴 파일을 받을 수 있는 환경에서 다음을 진행한다.

1. `pnpm add pretendard`(또는 GitHub Releases `orioncactus/pretendard`)로 받는다.
2. `node_modules/pretendard/dist/web/variable/`의 `pretendardvariable-dynamic-subset.css`와 `woff2-dynamic-subset/` 폴더, 그리고 `LICENSE`(SIL OFL 1.1)를 `src/assets/fonts/pretendard/`에 복사해 커밋한다. 패키지 의존성으로 남기지 않고 파일을 저장소에 넣는다.
3. CSS 안의 `font-display`가 `swap`인지 확인한다(배포본 기본값은 `swap`).
4. `src/styles/globals.css`의 `@import 'tw-animate-css';` 다음 줄에 추가하고(CSS `@import`는 다른 규칙보다 앞에 있어야 한다), 8번째 줄의 "아직 넣지 않았다" 주석을 지운다.

   ```css
   @import '../assets/fonts/pretendard/pretendardvariable-dynamic-subset.css';
   ```

5. `npm run build` 결과에 woff2가 함께 나오는지, 개발자 도구 Network 탭에서 외부 CDN 요청이 없는지 확인한다.
6. `docs/3.specification/design-tokens-theme.md` 5절 "남은 일"에서 이 항목을 지운다.

## 5. 인수 조건(FP-91)

- [ ] 글꼴 파일과 라이선스 파일이 저장소에 포함되고 CDN에 의존하지 않는다
- [ ] globals.css에서 글꼴 CSS를 import하고 font-display: swap으로 시스템 글꼴이 먼저 보인다

## 6. 해결 (FP-99, 2026-12-10)

- 상태: 해결. `npm pack` 대신 `npm view pretendard dist.tarball`로 받은 패키지에서 동적 서브셋 CSS·woff2 92개를 `src/assets/fonts/pretendard/`에 복사하고, LICENSE는 orioncactus/pretendard 저장소 원문을 넣었다.
- `globals.css`에서 import, `index.html`에서 서브셋 91 preload. 내용은 [ui-tokens-v2.md](../3.specification/ui-tokens-v2.md).
