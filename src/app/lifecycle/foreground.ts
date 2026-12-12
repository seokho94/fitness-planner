// 포그라운드 복귀 처리 (LC 6장)
import type { AppStatePort, Unsubscribe } from '@/platform/types';

/** 복귀 때 할 일. 오늘 날짜 재계산, 휴식 타이머 재계산(S7) 등을 소유 모듈이 등록한다(LC 6.2절 2~5번). */
export type ForegroundTask = () => void | Promise<void>;

/** 복귀 처리가 쓰는 DB 기능 */
export interface ForegroundDb {
  open(): Promise<unknown>;
  isOpen(): boolean;
}

export interface ForegroundLifecycleDeps {
  appState: AppStatePort;
  db: ForegroundDb;
  /** 복귀 때 DB를 다시 열지 못함 → 화면 B (LC 6.2절 1번) */
  onDbReopenFailed: (error: unknown) => void;
}

export interface ForegroundLifecycle {
  /** 복귀 이벤트 구독을 시작한다. 여러 번 불러도 한 번만 구독한다(LC 2장 6단계). */
  start(): void;
  /** 구독을 끊는다 */
  stop(): void;
  /** 등록한 순서대로 실행한다 */
  register(task: ForegroundTask): Unsubscribe;
  /** versionchange로 연결을 닫았음. 이후 DB를 다시 열지 않는다(LC 6.3절) */
  markOutdated(): void;
  /** 복귀 1회 처리. 1번 DB 연결 확인 뒤 등록된 할 일을 실행한다 */
  handleForeground(): Promise<void>;
  /**
   * 사용 중 쓰기에서 `DatabaseClosedError`가 나면 한 번 다시 열고 그 작업을 한 번 다시 한다(LC 6.3절).
   * 다시 실패하면 오류를 그대로 던져 호출한 화면이 IA 5.5절 저장 실패 처리를 하게 한다.
   */
  withReconnect<T>(operation: () => Promise<T>): Promise<T>;
}

export function createForegroundLifecycle(deps: ForegroundLifecycleDeps): ForegroundLifecycle {
  const { appState, db } = deps;
  const tasks: ForegroundTask[] = [];
  let unsubscribe: Unsubscribe | null = null;
  let outdated = false;
  let reopening: Promise<void> | null = null;

  /** 동시에 여러 곳에서 불러도 다시 열기는 한 번만 한다 */
  const reopen = (): Promise<void> => {
    reopening ??= db
      .open()
      .then(() => undefined)
      .finally(() => {
        reopening = null;
      });
    return reopening;
  };

  const lifecycle: ForegroundLifecycle = {
    start() {
      if (unsubscribe) return;
      unsubscribe = appState.onForeground(() => {
        void lifecycle.handleForeground();
      });
    },

    stop() {
      unsubscribe?.();
      unsubscribe = null;
    },

    register(task) {
      tasks.push(task);
      return () => {
        const index = tasks.indexOf(task);
        if (index >= 0) tasks.splice(index, 1);
      };
    },

    markOutdated() {
      outdated = true;
    },

    async handleForeground() {
      if (outdated) return;

      // 1. DB 연결 확인
      if (!db.isOpen()) {
        try {
          await reopen();
        } catch (error) {
          console.error('[lifecycle] 복귀 때 DB 다시 열기 실패', error);
          deps.onDbReopenFailed(error);
          return;
        }
      }

      // 2~5. 한 할 일이 실패해도 나머지는 실행한다
      for (const task of [...tasks]) {
        try {
          await task();
        } catch (error) {
          console.error('[lifecycle] 복귀 처리 실패', error);
        }
      }
    },

    async withReconnect<T>(operation: () => Promise<T>): Promise<T> {
      try {
        return await operation();
      } catch (error) {
        if (outdated || !isDatabaseClosedError(error)) throw error;
        await reopen();
        return operation();
      }
    },
  };

  return lifecycle;
}

function isDatabaseClosedError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { name?: unknown }).name === 'DatabaseClosedError'
  );
}
