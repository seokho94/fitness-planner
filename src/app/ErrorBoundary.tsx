import { Component, useEffect, type ErrorInfo, type ReactNode } from 'react';
import { TriangleAlert } from 'lucide-react';
import { useRouteError } from 'react-router-dom';

function reloadPage() {
  // 웹은 location.reload(), Android는 같은 동작(WebView 다시 불러오기) (LC 2.3절 7단계, 4장)
  window.location.reload();
}

/** 렌더 오류 화면 '문제가 생겼어요' + 다시 불러오기 (LC 2.3절 7단계) */
export function ErrorScreen({ onReload = reloadPage }: { onReload?: () => void }) {
  return (
    <main
      role="alert"
      className="flex min-h-svh flex-col items-center justify-center gap-4 bg-background px-6 pt-(--fp-safe-top) pb-(--fp-safe-bottom) text-center text-foreground"
    >
      <TriangleAlert aria-hidden="true" className="size-10 text-destructive" />
      <h1 className="text-xl font-semibold">문제가 생겼어요</h1>
      <p className="text-sm text-muted-foreground">
        화면을 그리는 중 오류가 났어요. 기록은 기기에 그대로 있어요.
      </p>
      <button
        type="button"
        onClick={onReload}
        className="touch-target-lg rounded-md bg-primary px-6 font-semibold text-primary-foreground"
      >
        다시 불러오기
      </button>
    </main>
  );
}

/** 라우터 안 렌더 오류. 최상위 라우트의 errorElement로 쓴다 */
export function RouteErrorScreen() {
  const error = useRouteError();
  useEffect(() => {
    console.error('[RouteErrorScreen]', error);
  }, [error]);
  return <ErrorScreen />;
}

interface AppErrorBoundaryProps {
  children?: ReactNode;
  onReload?: () => void;
}

/** 라우터 밖(프로바이더 등) 렌더 오류까지 잡는 최상위 경계 */
export class AppErrorBoundary extends Component<AppErrorBoundaryProps, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[AppErrorBoundary]', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) return <ErrorScreen onReload={this.props.onReload} />;
    return this.props.children;
  }
}
