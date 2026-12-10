import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SCHEMA_VERSIONS } from '@/data/dexie/db';
import { createMemoryPrefs } from '@/domain/platform/localPrefs';
import { PlatformProvider } from '@/platform';
import { createFakePlatform, type FakePlatform } from '@/platform/fake';
import { createTestDbEnv, type TestDbEnv } from '@/test/db';
import { IDBKeyRange } from 'fake-indexeddb';
import { App } from '../App';
import { BACKUP_EXPORT_TEXTS } from '../backup/backupExport';
import { OPEN_TIMEOUT_MS, type BootEmit, type BootEvent } from '../bootstrap';
import { createAppRuntime, type AppRuntimeOptions } from '../runtime';
import { BootGate } from './BootGate';
import {
  BLOCKED_TEXT,
  BOOT_ACTIONS,
  FATAL_TEXTS,
  IDB_UNAVAILABLE_ANDROID_BODY,
  OUTDATED_TEXT,
  SPLASH_MESSAGE_DELAY_MS,
  SPLASH_MESSAGES,
  STORAGE_WARNING_TEXT,
} from './bootTexts';

const quotaError = () => new DOMException('공간 없음', 'QuotaExceededError');
const heading = (name: string | RegExp) => screen.getByRole('heading', { level: 1, name });
// 실제 홈(S-01) 헤더는 오늘 날짜다(T5 6.1절)
const HOME_TITLE = /^오늘 /;
const findHeading = (name: string | RegExp) => screen.findByRole('heading', { level: 1, name });

let env: TestDbEnv;
let platform: FakePlatform;

beforeEach(() => {
  env = createTestDbEnv();
  platform = createFakePlatform();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  env.close();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function renderApp(options: AppRuntimeOptions = {}) {
  const runtime = createAppRuntime(platform, {
    db: env.open(),
    prefs: createMemoryPrefs(),
    ...options,
  });
  render(
    <PlatformProvider value={platform}>
      <App runtime={runtime} />
    </PlatformProvider>,
  );
  return runtime;
}

describe('App 부트 (LC 2장)', () => {
  it('정상이면 스플래시 다음에 홈 자리 표시 화면이 뜨고 Settings가 1건 생긴다', async () => {
    const runtime = renderApp();

    expect(screen.getByTestId('boot-splash')).toBeInTheDocument();
    expect(await findHeading(HOME_TITLE)).toBeInTheDocument();
    expect(screen.queryByTestId('boot-splash')).not.toBeInTheDocument();
    expect(await runtime.db.settings.count()).toBe(1);
    expect(platform.systemUi.splashHidden).toBe(true);
  });

  it('AC-LC-2: 빠르게 끝나는 부트에서는 "불러오는 중..."이 보이지 않는다', async () => {
    renderApp();
    expect(screen.queryByText(SPLASH_MESSAGES.loading)).not.toBeInTheDocument();
    await findHeading(HOME_TITLE);
    expect(screen.queryByText(SPLASH_MESSAGES.loading)).not.toBeInTheDocument();
  });

  it('AC-LC-3: indexedDB가 없으면 화면 A가 보이고 라우터·탭 바·백업 내보내기가 없다', async () => {
    vi.stubGlobal('indexedDB', undefined);
    try {
      renderApp();
      expect(await findHeading(FATAL_TEXTS.IDB_UNAVAILABLE.title)).toHaveFocus();
    } finally {
      vi.unstubAllGlobals();
    }
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(FATAL_TEXTS.IDB_UNAVAILABLE.body)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: BOOT_ACTIONS.retry })).toBeEnabled();
    expect(screen.queryByRole('button', { name: BOOT_ACTIONS.export })).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: HOME_TITLE })).not.toBeInTheDocument();
  });

  it('db.open이 10초 안에 끝나지 않으면 화면 B "응답 없음" 변형이 보인다', async () => {
    vi.useFakeTimers();
    const db = env.open();
    vi.spyOn(db, 'open').mockReturnValue(new Promise(() => {}) as never);
    renderApp({ db });

    await act(() => vi.advanceTimersByTimeAsync(OPEN_TIMEOUT_MS - 1));
    expect(screen.getByTestId('boot-splash')).toBeInTheDocument();
    expect(screen.getByText(SPLASH_MESSAGES.loading)).toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(heading(FATAL_TEXTS.OPEN_TIMEOUT.title)).toBeInTheDocument();
    expect(screen.getByText(FATAL_TEXTS.OPEN_TIMEOUT.body)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: BOOT_ACTIONS.export })).not.toBeInTheDocument();
  });

  it('2단계 QuotaExceededError면 화면 E가 1번 보이고, 계속 사용을 누르면 홈이 그려진다', async () => {
    const runtime = createAppRuntime(platform, {
      db: env.open(),
      prefs: createMemoryPrefs(),
      ensureSeed: () => Promise.reject(quotaError()),
    });
    vi.spyOn(runtime.settings, 'ensure').mockRejectedValue(quotaError());
    render(
      <PlatformProvider value={platform}>
        <App runtime={runtime} />
      </PlatformProvider>,
    );

    expect(await findHeading(STORAGE_WARNING_TEXT.title)).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { name: STORAGE_WARNING_TEXT.title })).toHaveLength(1);
    // 일반 내보내기(T9 2장). 내보낸 뒤에도 이 화면에 머문다(LC 4.7절)
    fireEvent.click(screen.getByRole('button', { name: BOOT_ACTIONS.export }));
    expect(await screen.findByText(BACKUP_EXPORT_TEXTS.saved)).toBeInTheDocument();
    expect(platform.files.exported).toHaveLength(1);
    expect(platform.files.exported[0]!.fileName).toMatch(
      /^fitness-planner-backup-\d{8}-\d{6}\.json$/,
    );
    expect(heading(STORAGE_WARNING_TEXT.title)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: BOOT_ACTIONS.continue }));

    expect(await findHeading(HOME_TITLE)).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: STORAGE_WARNING_TEXT.title }),
    ).not.toBeInTheDocument();
  });

  it('화면 C: 백업 내보내기는 앱 DB 대신 별도 인스턴스로 저장된 데이터를 읽어 내보낸다', async () => {
    const seeded = env.open();
    await seeded.routines.add({
      id: '01990a1d-1a00-7c44-8e21-5b6c7d8e9f02',
      createdAt: '2026-08-20T10:20:00.000Z',
      updatedAt: '2026-08-20T10:20:00.000Z',
      deletedAt: null,
      name: '상체 A',
      note: '',
    });
    seeded.close();

    const db = env.open();
    vi.spyOn(db, 'open').mockRejectedValue(
      Object.assign(new Error('업그레이드 실패'), { name: 'UpgradeError' }),
    );
    const prefs = createMemoryPrefs();
    renderApp({
      db,
      prefs,
      emergencyDb: { dbName: env.name, indexedDB: env.indexedDB, IDBKeyRange },
    });

    expect(await findHeading(FATAL_TEXTS.UPGRADE_FAILED.title)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: BOOT_ACTIONS.export }));

    // 앞 시험의 토스트가 남아 있을 수 있어 파일을 기다린다
    await waitFor(() => expect(platform.files.exported).toHaveLength(1));
    expect(await screen.findAllByText(BACKUP_EXPORT_TEXTS.saved)).not.toHaveLength(0);
    const file = JSON.parse(platform.files.exported[0]!.content) as {
      schemaVersion: number;
      data: { routines: { name: string }[] };
    };
    expect(file.schemaVersion).toBe(1);
    expect(file.data.routines.map((r) => r.name)).toEqual(['상체 A']);
    expect(prefs.get('fp.lastBackupAt')).not.toBeNull();
    expect(screen.getByRole('button', { name: BOOT_ACTIONS.export })).toBeEnabled();
  });

  it('AC-LC-9: Settings 읽기가 실패해도 장애 화면 없이 홈이 그려진다', async () => {
    const runtime = createAppRuntime(platform, { db: env.open(), prefs: createMemoryPrefs() });
    vi.spyOn(runtime.settings, 'ensure').mockRejectedValue(new Error('tx 실패'));
    render(
      <PlatformProvider value={platform}>
        <App runtime={runtime} />
      </PlatformProvider>,
    );

    expect(await findHeading(HOME_TITLE)).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it("LC 5.5절 versionchange: 다른 탭이 새 버전으로 열면 사용 중이던 탭은 화면 D'로 바뀐다", async () => {
    const runtime = renderApp();
    await findHeading(HOME_TITLE);

    const newDb = env.open({
      versions: [...SCHEMA_VERSIONS, { version: 2, stores: { routines: 'id, name, updatedAt' } }],
      version: 2,
    });
    const otherTab = createAppRuntime(createFakePlatform(), {
      db: newDb,
      prefs: createMemoryPrefs(),
    });
    const otherEvents: BootEvent[] = [];
    await act(() => otherTab.boot((e) => otherEvents.push(e)));

    expect(await findHeading(OUTDATED_TEXT.title)).toHaveFocus();
    expect(runtime.db.isOpen()).toBe(false);
    expect(otherEvents.at(-1)).toEqual({ type: 'ready', warnings: [] });
    expect(screen.getByRole('button', { name: BOOT_ACTIONS.reload })).toBeEnabled();
    expect(screen.queryByRole('heading', { name: HOME_TITLE })).not.toBeInTheDocument();
  });

  it('LC 5.5절 blocked: 이전 연결이 닫지 않으면 화면 D, 닫으면 새로고침 없이 홈으로 간다', async () => {
    const v1 = env.open({ version: 1 });
    await v1.open();
    v1.close();
    const raw = await new Promise<{ close(): void }>((resolve, reject) => {
      const request = env.indexedDB.open(env.name);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });

    renderApp({
      db: env.open({
        versions: [
          ...SCHEMA_VERSIONS,
          { version: 2, stores: { routines: 'id, name, updatedAt' }, upgrade: () => {} },
        ],
        version: 2,
      }),
    });

    expect(await findHeading(BLOCKED_TEXT.title)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: BOOT_ACTIONS.export })).not.toBeInTheDocument();

    raw.close();
    expect(await findHeading(HOME_TITLE)).toBeInTheDocument();
  });

  it('복귀 때 DB를 다시 열지 못하면 화면 B가 보인다', async () => {
    const runtime = renderApp();
    await findHeading(HOME_TITLE);

    runtime.db.close();
    vi.spyOn(runtime.db, 'open').mockRejectedValue(new Error('열기 실패'));
    act(() => platform.appState.emitForeground());

    expect(await findHeading(FATAL_TEXTS.OPEN_FAILED.title)).toBeInTheDocument();
  });
});

describe('BootGate 상태별 화면 (LC 2.4절, 4장)', () => {
  /** 테스트가 이벤트를 직접 보내는 부트 */
  function controlledBoot() {
    const emits: BootEmit[] = [];
    const boot = vi.fn((emit: BootEmit) => {
      emits.push(emit);
      return Promise.resolve();
    });
    return {
      boot,
      send: (event: BootEvent) => act(() => emits.at(-1)?.(event)),
    };
  }

  function renderGate(
    boot: (emit: BootEmit) => Promise<void>,
    props: Partial<Parameters<typeof BootGate>[0]> = {},
  ) {
    const onReload = vi.fn();
    render(
      <BootGate boot={boot} platformKind="web" onReload={onReload} {...props}>
        <h1>홈</h1>
      </BootGate>,
    );
    return { onReload };
  }

  it('upgrading이면 1초를 기다리지 않고 업그레이드 문구를 보인다', () => {
    const { boot, send } = controlledBoot();
    renderGate(boot);

    expect(screen.queryByText(SPLASH_MESSAGES.upgrading)).not.toBeInTheDocument();
    send({ type: 'upgrading' });
    expect(screen.getByRole('status')).toHaveTextContent(SPLASH_MESSAGES.upgrading);
  });

  it('스플래시는 1초가 지나면 "불러오는 중..."을 보인다', () => {
    vi.useFakeTimers();
    const { boot } = controlledBoot();
    renderGate(boot);

    act(() => {
      vi.advanceTimersByTime(SPLASH_MESSAGE_DELAY_MS - 1);
    });
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByRole('status')).toHaveTextContent(SPLASH_MESSAGES.loading);
  });

  it('blocked → 화면 D, 다른 탭이 닫히면(unblocked) 업그레이드 스플래시를 거쳐 첫 화면', () => {
    const { boot, send } = controlledBoot();
    const { onReload } = renderGate(boot);

    send({ type: 'blocked' });
    expect(heading(BLOCKED_TEXT.title)).toBeInTheDocument();
    act(() => screen.getByRole('button', { name: BOOT_ACTIONS.retry }).click());
    expect(onReload).toHaveBeenCalledOnce();

    send({ type: 'unblocked' });
    expect(screen.getByRole('status')).toHaveTextContent(SPLASH_MESSAGES.upgrading);
    send({ type: 'initializing' });
    send({ type: 'ready', warnings: [] });
    expect(heading('홈')).toBeInTheDocument();
  });

  it("ready 뒤 outdated → 화면 D'", () => {
    const { boot, send } = controlledBoot();
    renderGate(boot);
    send({ type: 'initializing' });
    send({ type: 'ready', warnings: [] });

    send({ type: 'outdated' });
    expect(heading(OUTDATED_TEXT.title)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: '홈' })).not.toBeInTheDocument();
  });

  it('화면 B: 다시 시도를 누르면 1단계부터 다시 부트한다. 비상 내보내기를 넘기지 않으면 비활성', () => {
    const { boot, send } = controlledBoot();
    renderGate(boot);

    send({ type: 'fatal', reason: 'OPEN_FAILED' });
    expect(heading(FATAL_TEXTS.OPEN_FAILED.title)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: BOOT_ACTIONS.export })).toBeDisabled();

    act(() => screen.getByRole('button', { name: BOOT_ACTIONS.retry }).click());
    expect(boot).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('boot-splash')).toBeInTheDocument();

    send({ type: 'initializing' });
    send({ type: 'ready', warnings: [] });
    expect(heading('홈')).toBeInTheDocument();
  });

  it('화면 B: 비상 내보내기가 실패하면 버튼을 비활성으로 바꾼다', async () => {
    const onEmergencyExport = vi.fn().mockRejectedValue(new Error('실패'));
    const { boot, send } = controlledBoot();
    renderGate(boot, { onEmergencyExport });

    send({ type: 'fatal', reason: 'OPEN_FAILED' });
    const button = screen.getByRole('button', { name: BOOT_ACTIONS.export });
    expect(button).toBeEnabled();
    fireEvent.click(button);

    expect(onEmergencyExport).toHaveBeenCalledOnce();
    await waitFor(() =>
      expect(screen.getByRole('button', { name: BOOT_ACTIONS.export })).toBeDisabled(),
    );
  });

  it('AC-LC-12 화면 B "새 버전": 새로고침 버튼만 있다', () => {
    const { boot, send } = controlledBoot();
    const { onReload } = renderGate(boot);

    send({ type: 'fatal', reason: 'DB_TOO_NEW' });
    expect(heading(FATAL_TEXTS.DB_TOO_NEW.title)).toBeInTheDocument();
    const buttons = screen.getAllByRole('button');
    expect(buttons.map((b) => b.textContent)).toEqual([BOOT_ACTIONS.reload]);
    act(() => buttons[0]!.click());
    expect(onReload).toHaveBeenCalledOnce();
  });

  it('화면 B "응답 없음": 웹은 다시 불러오기, Android는 1단계부터 다시', () => {
    const web = controlledBoot();
    const { onReload } = renderGate(web.boot);
    web.send({ type: 'fatal', reason: 'OPEN_TIMEOUT' });
    act(() => screen.getByRole('button', { name: BOOT_ACTIONS.retry }).click());
    expect(onReload).toHaveBeenCalledOnce();
    expect(web.boot).toHaveBeenCalledOnce();
  });

  it('화면 B "응답 없음" Android: 다시 시도는 부트를 다시 실행한다', () => {
    const android = controlledBoot();
    const { onReload } = renderGate(android.boot, { platformKind: 'android' });
    android.send({ type: 'fatal', reason: 'OPEN_TIMEOUT' });
    act(() => screen.getByRole('button', { name: BOOT_ACTIONS.retry }).click());
    expect(onReload).not.toHaveBeenCalled();
    expect(android.boot).toHaveBeenCalledTimes(2);
  });

  it.each(['UPGRADE_FAILED', 'UPGRADE_QUOTA'] as const)(
    '화면 C(%s): 백업 내보내기가 Primary, 다시 시도는 다시 불러오기',
    (reason) => {
      const { boot, send } = controlledBoot();
      const { onReload } = renderGate(boot);

      send({ type: 'fatal', reason });
      expect(heading(FATAL_TEXTS[reason].title)).toBeInTheDocument();
      const buttons = screen.getAllByRole('button');
      expect(buttons.map((b) => b.textContent)).toEqual([BOOT_ACTIONS.export, BOOT_ACTIONS.retry]);
      expect(buttons[0]).toBeDisabled();

      act(() => buttons[1]!.click());
      expect(onReload).toHaveBeenCalledOnce();
    },
  );

  it('화면 A Android 본문', () => {
    const { boot, send } = controlledBoot();
    renderGate(boot, { platformKind: 'android' });
    send({ type: 'fatal', reason: 'IDB_UNAVAILABLE' });
    expect(screen.getByText(IDB_UNAVAILABLE_ANDROID_BODY)).toBeInTheDocument();
  });

  it('스플래시가 끝날 때 onSplashDone을 부른다', () => {
    const onSplashDone = vi.fn();
    const { boot, send } = controlledBoot();
    renderGate(boot, { onSplashDone });
    expect(onSplashDone).not.toHaveBeenCalled();

    send({ type: 'fatal', reason: 'OPEN_FAILED' });
    expect(onSplashDone).toHaveBeenCalled();
  });

  it('실제 bootstrap: Fatal에서 다시 시도하면 1단계부터 다시 연다', async () => {
    const db = env.open();
    const open = vi
      .spyOn(db, 'open')
      .mockRejectedValueOnce(Object.assign(new Error('x'), { name: 'UnknownError' }));
    const runtime = createAppRuntime(platform, { db, prefs: createMemoryPrefs() });
    render(
      <BootGate boot={runtime.boot} platformKind="web">
        <h1>홈</h1>
      </BootGate>,
    );

    expect(await findHeading(FATAL_TEXTS.OPEN_FAILED.title)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: BOOT_ACTIONS.retry }));
    expect(await findHeading('홈')).toBeInTheDocument();
    expect(open).toHaveBeenCalledTimes(2);
    expect(await db.settings.count()).toBe(1);
  });
});
