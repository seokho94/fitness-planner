import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakePlatform, type FakePlatform } from '@/platform/fake';
import { createForegroundLifecycle, type ForegroundDb } from './foreground';

function createDb(open: () => Promise<unknown> = async () => undefined) {
  let opened = true;
  const db = {
    open: vi.fn(async () => {
      await open();
      opened = true;
    }),
    isOpen: () => opened,
    lose: () => {
      opened = false;
    },
  } satisfies ForegroundDb & { lose(): void };
  return db;
}

const closedError = () => Object.assign(new Error('closed'), { name: 'DatabaseClosedError' });

describe('포그라운드 복귀 (LC 6장)', () => {
  let platform: FakePlatform;

  beforeEach(() => {
    platform = createFakePlatform();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('start 뒤 복귀 이벤트마다 등록한 할 일을 순서대로 실행한다. start는 한 번만 구독한다', async () => {
    const db = createDb();
    const lifecycle = createForegroundLifecycle({
      appState: platform.appState,
      db,
      onDbReopenFailed: vi.fn(),
    });
    const order: string[] = [];
    lifecycle.register(() => {
      order.push('today');
    });
    lifecycle.register(async () => {
      order.push('restTimer');
    });

    lifecycle.start();
    lifecycle.start();
    expect(platform.calls.filter((c) => c === 'appState.onForeground')).toHaveLength(1);

    platform.appState.emitForeground();
    await vi.waitFor(() => expect(order).toEqual(['today', 'restTimer']));
  });

  it('등록을 풀면 실행하지 않고, 한 할 일이 실패해도 나머지는 실행한다', async () => {
    const db = createDb();
    const lifecycle = createForegroundLifecycle({
      appState: platform.appState,
      db,
      onDbReopenFailed: vi.fn(),
    });
    const removed = vi.fn();
    const after = vi.fn();
    lifecycle.register(() => {
      throw new Error('실패');
    });
    lifecycle.register(removed)();
    lifecycle.register(after);

    await lifecycle.handleForeground();
    expect(removed).not.toHaveBeenCalled();
    expect(after).toHaveBeenCalledOnce();
  });

  it('6.3절: 연결이 끊겼으면 한 번 다시 연 뒤 할 일을 실행한다', async () => {
    const db = createDb();
    const task = vi.fn();
    const lifecycle = createForegroundLifecycle({
      appState: platform.appState,
      db,
      onDbReopenFailed: vi.fn(),
    });
    lifecycle.register(task);

    db.lose();
    await lifecycle.handleForeground();
    expect(db.open).toHaveBeenCalledOnce();
    expect(task).toHaveBeenCalledOnce();

    await lifecycle.handleForeground();
    expect(db.open).toHaveBeenCalledOnce();
  });

  it('다시 열기에 실패하면 화면 B를 알리고 할 일은 실행하지 않는다', async () => {
    const error = new Error('열기 실패');
    const db = createDb(() => Promise.reject(error));
    const onDbReopenFailed = vi.fn();
    const task = vi.fn();
    const lifecycle = createForegroundLifecycle({
      appState: platform.appState,
      db,
      onDbReopenFailed,
    });
    lifecycle.register(task);

    db.lose();
    await lifecycle.handleForeground();
    expect(onDbReopenFailed).toHaveBeenCalledWith(error);
    expect(task).not.toHaveBeenCalled();
  });

  it('versionchange로 닫은 뒤에는 다시 열지 않는다', async () => {
    const db = createDb();
    const task = vi.fn();
    const lifecycle = createForegroundLifecycle({
      appState: platform.appState,
      db,
      onDbReopenFailed: vi.fn(),
    });
    lifecycle.register(task);

    lifecycle.markOutdated();
    db.lose();
    await lifecycle.handleForeground();
    expect(db.open).not.toHaveBeenCalled();
    expect(task).not.toHaveBeenCalled();
    await expect(lifecycle.withReconnect(() => Promise.reject(closedError()))).rejects.toThrow(
      'closed',
    );
  });

  it('withReconnect: DatabaseClosedError면 한 번 다시 열고 다시 시도한다', async () => {
    const db = createDb();
    const lifecycle = createForegroundLifecycle({
      appState: platform.appState,
      db,
      onDbReopenFailed: vi.fn(),
    });
    const operation = vi.fn().mockRejectedValueOnce(closedError()).mockResolvedValueOnce('저장됨');

    await expect(lifecycle.withReconnect(operation)).resolves.toBe('저장됨');
    expect(db.open).toHaveBeenCalledOnce();
    expect(operation).toHaveBeenCalledTimes(2);
  });

  it('withReconnect: 다시 실패하거나 다른 오류면 그대로 던진다', async () => {
    const db = createDb();
    const lifecycle = createForegroundLifecycle({
      appState: platform.appState,
      db,
      onDbReopenFailed: vi.fn(),
    });

    const always = vi.fn().mockRejectedValue(closedError());
    await expect(lifecycle.withReconnect(always)).rejects.toThrow('closed');
    expect(always).toHaveBeenCalledTimes(2);

    const other = vi.fn().mockRejectedValue(new Error('다른 오류'));
    await expect(lifecycle.withReconnect(other)).rejects.toThrow('다른 오류');
    expect(other).toHaveBeenCalledOnce();
  });

  it('stop 뒤에는 복귀 이벤트를 받지 않는다', async () => {
    const db = createDb();
    const task = vi.fn();
    const lifecycle = createForegroundLifecycle({
      appState: platform.appState,
      db,
      onDbReopenFailed: vi.fn(),
    });
    lifecycle.register(task);
    lifecycle.start();
    lifecycle.stop();

    platform.appState.emitForeground();
    await Promise.resolve();
    expect(task).not.toHaveBeenCalled();
  });
});
