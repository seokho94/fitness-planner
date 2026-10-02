import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/app/App';
import { createPlatform, PlatformProvider } from '@/platform';
import './index.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('#root 요소를 찾을 수 없습니다.');
}

// 구현체는 앱 시작 때 한 번만 고른다(PI 2.3절).
void createPlatform().then((platform) => {
  createRoot(rootElement).render(
    <StrictMode>
      <PlatformProvider value={platform}>
        <App />
      </PlatformProvider>
    </StrictMode>,
  );
});
