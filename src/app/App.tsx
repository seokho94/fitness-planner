import { useCallback, useState } from 'react';
import { RouterProvider } from 'react-router-dom';
import { RepositoriesContext } from '@/state/repositoriesContext';
import { AppToaster } from '@/ui/components/common/AppToaster';
import { BootGate } from './boot/BootGate';
import { AppErrorBoundary } from './ErrorBoundary';
import { ForegroundContext } from './lifecycle/foregroundContext';
import { createAppRouter } from './routes';
import type { AppRuntime } from './runtime';

// 앱 셸 (IA 1~2장). 라우터는 부트가 끝난 뒤에만 그린다(LC 2.4절).
export function App({ runtime }: { runtime: AppRuntime }) {
  const [router] = useState(createAppRouter);
  const { platform } = runtime;
  const hideSplash = useCallback(() => {
    void platform.systemUi.hideSplash().catch((error: unknown) => {
      console.error('[boot] 스플래시 숨기기 실패', error);
    });
  }, [platform]);

  return (
    <AppErrorBoundary>
      <ForegroundContext value={runtime.lifecycle}>
        <BootGate
          boot={runtime.boot}
          subscribe={runtime.subscribe}
          platformKind={platform.kind}
          onSplashDone={hideSplash}
        >
          <RepositoriesContext value={runtime.repositories}>
            <RouterProvider router={router} />
          </RepositoriesContext>
        </BootGate>
      </ForegroundContext>
      <AppToaster />
    </AppErrorBoundary>
  );
}
