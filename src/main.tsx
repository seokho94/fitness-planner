import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/app/App';
import { startThemeController } from '@/ui/theme/themeController';
import '@/styles/globals.css';

// index.html 인라인 스크립트가 첫 페인트 전에 dark 클래스를 붙였다. 이후 변경은 themeController가 맡는다.
startThemeController();

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('#root 요소를 찾을 수 없습니다.');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
