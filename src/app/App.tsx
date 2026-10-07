import { AppToaster } from '@/ui/components/common/AppToaster';

// 앱 셸. 라우팅·BootGate 등은 후속 작업에서 붙인다.
export function App() {
  return (
    <>
      <main className="flex min-h-svh items-center justify-center bg-background text-foreground">
        <h1 className="text-lg font-semibold">헬스 플래너</h1>
      </main>
      <AppToaster />
    </>
  );
}
