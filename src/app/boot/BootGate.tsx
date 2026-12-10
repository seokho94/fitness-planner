import { useEffect, useEffectEvent, useReducer, type ReactNode } from 'react';
import type { PlatformKind, Unsubscribe } from '@/platform/types';
import type { BootEmit, BootEvent } from '../bootstrap';
import { bootReducer, initialBootState } from './bootState';
import {
  BlockedScreen,
  FatalScreen,
  OutdatedScreen,
  StorageWarningScreen,
  type ExportHandler,
} from './FaultScreens';
import { SplashScreen } from './SplashScreen';

function reloadPage() {
  // 웹은 location.reload(), Android는 같은 동작(WebView 다시 불러오기) (LC 4.1절)
  window.location.reload();
}

export interface BootGateProps {
  /** 부트 1회. 보통 `(emit) => bootstrap(emit, deps)` */
  boot: (emit: BootEmit) => Promise<void>;
  /** 부트 밖에서 오는 이벤트(복귀 때 DB 다시 열기 실패 등)를 받는다 */
  subscribe?: (listener: (event: BootEvent) => void) => Unsubscribe;
  platformKind: PlatformKind;
  /** 스플래시 대신 첫 화면이나 장애 화면을 그린 직후 (Android SplashScreen.hide, LC 3.1절) */
  onSplashDone?: () => void;
  onReload?: () => void;
  /** 화면 B·C 비상 내보내기 (LC 4.3절) */
  onEmergencyExport?: ExportHandler;
  /** 화면 E 일반 내보내기 (T9 2장) */
  onExport?: ExportHandler;
  /** Ready에서 그릴 라우터 */
  children: ReactNode;
}

/** 라우터 바깥에서 부트 상태에 따라 스플래시·장애 화면·라우터 중 하나를 그린다 (LC 2.4절) */
export function BootGate({
  boot,
  subscribe,
  platformKind,
  onSplashDone,
  onReload = reloadPage,
  onEmergencyExport,
  onExport,
  children,
}: BootGateProps) {
  const [state, dispatch] = useReducer(bootReducer, initialBootState);
  const { phase, attempt } = state;
  const runBoot = useEffectEvent((emit: BootEmit) => boot(emit));

  useEffect(() => {
    // 다시 시도하거나 StrictMode로 다시 실행되면 이전 부트의 이벤트는 버린다
    let current = true;
    void runBoot((event) => {
      if (current) dispatch(event);
    }).catch((error: unknown) => {
      console.error('[boot] 처리하지 못한 오류', error);
      if (current) dispatch({ type: 'fatal', reason: 'OPEN_FAILED' });
    });
    return () => {
      current = false;
    };
  }, [attempt]);

  useEffect(() => subscribe?.(dispatch), [subscribe]);

  const splash = phase === 'opening' || phase === 'upgrading' || phase === 'initializing';
  useEffect(() => {
    if (!splash) onSplashDone?.();
  }, [splash, onSplashDone]);

  switch (phase) {
    case 'opening':
    case 'initializing':
      return <SplashScreen />;
    case 'upgrading':
      return <SplashScreen upgrading />;
    case 'blocked':
      return <BlockedScreen onReload={onReload} />;
    case 'fatal':
      return (
        <FatalScreen
          reason={state.reason ?? 'OPEN_FAILED'}
          platformKind={platformKind}
          onRetry={() => dispatch({ type: 'retry' })}
          onReload={onReload}
          onEmergencyExport={onEmergencyExport}
        />
      );
    case 'storageWarning':
      return (
        <StorageWarningScreen
          onContinue={() => dispatch({ type: 'continue' })}
          onExport={onExport}
        />
      );
    case 'outdated':
      return <OutdatedScreen onReload={onReload} />;
    case 'ready':
      return children;
  }
}
