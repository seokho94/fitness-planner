import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createPlatform, PlatformProvider } from '@/platform';
import { App } from '@/app/App';
import { createAppRuntime } from '@/app/runtime';
import { startThemeController } from '@/ui/theme/themeController';
import '@/styles/globals.css';

// index.html 인라인 스크립트가 첫 페인트 전에 dark 클래스를 붙였다. 이후 변경은 themeController가 맡는다.
startThemeController();

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('#root 요소를 찾을 수 없습니다.');
}

// 구현체는 앱 시작 때 한 번만 고른다(PI 2.3절). 렌더하면 index.html 정적 스플래시가 BootGate 스플래시로 바뀐다.
void createPlatform().then((platform) => {
  const runtime = createAppRuntime(platform);
  createRoot(rootElement).render(
    <StrictMode>
      <PlatformProvider value={platform}>
        <App runtime={runtime} />
      </PlatformProvider>
    </StrictMode>,
  );
});
