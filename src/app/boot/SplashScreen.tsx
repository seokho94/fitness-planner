import { useEffect, useState } from 'react';
import { Dumbbell, LoaderCircleIcon } from 'lucide-react';
import { SPLASH_MESSAGE_DELAY_MS, SPLASH_MESSAGES } from './bootTexts';

/**
 * 부트 스플래시 (LC 3장). 최소 표시 시간은 없고, 빠른 시작에서는 로고만 보였다 사라진다.
 * 로고 위치·배경은 index.html 정적 스플래시와 같다.
 */
export function SplashScreen({ upgrading = false }: { upgrading?: boolean }) {
  const [delayPassed, setDelayPassed] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDelayPassed(true), SPLASH_MESSAGE_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  // 업그레이드 문구는 1초를 기다리지 않고 바로 보인다
  const message = upgrading
    ? SPLASH_MESSAGES.upgrading
    : delayPassed
      ? SPLASH_MESSAGES.loading
      : null;

  return (
    <div
      data-testid="boot-splash"
      className="fixed inset-0 flex flex-col items-center justify-center gap-3 bg-background text-foreground"
    >
      <Dumbbell aria-hidden="true" className="size-16 text-primary" />
      <p className="text-xl font-semibold">헬스 플래너</p>
      <div
        role="status"
        aria-live="polite"
        className="mt-8 flex h-12 flex-col items-center gap-2 text-sm text-muted-foreground"
      >
        {message && (
          <>
            <span>{message}</span>
            <LoaderCircleIcon aria-hidden="true" className="size-5 motion-safe:animate-spin" />
          </>
        )}
      </div>
    </div>
  );
}
