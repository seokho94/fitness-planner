import { useState } from 'react';
import { RouterProvider } from 'react-router-dom';
import { AppToaster } from '@/ui/components/common/AppToaster';
import { AppErrorBoundary } from './ErrorBoundary';
import { createAppRouter } from './routes';

// 앱 셸 (IA 1~2장). BootGate(LC 2장)는 후속 작업에서 붙인다.
export function App() {
  const [router] = useState(createAppRouter);
  return (
    <AppErrorBoundary>
      <RouterProvider router={router} />
      <AppToaster />
    </AppErrorBoundary>
  );
}
