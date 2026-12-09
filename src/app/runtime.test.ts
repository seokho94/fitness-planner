import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import validV1 from '@/domain/backup/__fixtures__/valid-v1.json';
import { createMemoryPrefs } from '@/domain/platform/localPrefs';
import type { Settings } from '@/domain/types';
import { createFakePlatform } from '@/platform/fake';
import { useRestTimerStore } from '@/state/restTimerStore';
import { createTestDbEnv, type TestDbEnv } from '@/test/db';
import type { BootEvent } from './bootstrap';
import { createAppRuntime } from './runtime';

describe('createAppRuntime', () => {
  // 테스트마다 새 DB를 써서 앞 테스트의 시드가 남지 않게 한다
  let env: TestDbEnv;

  beforeEach(() => {
    env = createTestDbEnv();
  });

  afterEach(() => {
    env.close();
    vi.restoreAllMocks();
  });

  it('AC-LC-8: 부트 직후 DB에 기본 운동 141건이 있다', async () => {
    const db = env.open();
    const runtime = createAppRuntime(createFakePlatform(), { db, prefs: createMemoryPrefs() });
    const events: BootEvent[] = [];

    await runtime.boot((event) => events.push(event));

    expect(events.at(-1)).toEqual({ type: 'ready', warnings: [] });
    expect(await db.exercises.count()).toBe(141);
  });

  it('시드가 실패하면 SEED_FAILED 경고만 남기고 ready로 끝난다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const db = env.open();
    const runtime = createAppRuntime(createFakePlatform(), {
      db,
      prefs: createMemoryPrefs(),
      ensureSeed: () => Promise.reject(new Error('시드 실패')),
    });
    const events: BootEvent[] = [];

    await runtime.boot((event) => events.push(event));

    expect(events.at(-1)).toEqual({ type: 'ready', warnings: ['SEED_FAILED'] });
    expect(await db.exercises.count()).toBe(0);
  });

  it('dataManagement: 내보내기 뒤 마지막 백업 시각을 읽고, 기기 건수와 Settings 저장소를 준다 (T9 5장)', async () => {
    const db = env.open();
    const platform = createFakePlatform();
    const runtime = createAppRuntime(platform, { db, prefs: createMemoryPrefs() });
    const data = runtime.dataManagement;

    expect(data.readLastBackupAt()).toBeNull();
    await data.exportBackup();
    expect(data.readLastBackupAt()).not.toBeNull();
    expect(platform.files.exported).toHaveLength(1);

    await data.applyImport(
      await data.prepareImport(new Blob([JSON.stringify(validV1)])),
      'overwrite',
    );
    expect(await data.readDeviceSummary()).toEqual({
      completedSessions: 1,
      bodyMeasurements: 1,
      hasInProgressSession: false,
    });
    expect((await data.settings.update({ defaultRestSec: 120 })).defaultRestSec).toBe(120);
  });

  describe('applyImport (T9 3.6·3.7절)', () => {
    const SESSION_ID = validV1.data.workoutSessions[0]!.id;

    /** 진행 중 세션이 있고 휴식 타이머 종료 시각이 이미 지난 파일 */
    function inProgressFile(): Blob {
      const file = structuredClone(validV1);
      Object.assign(file.data.workoutSessions[0]!, {
        status: 'IN_PROGRESS',
        endedAt: null,
        restTimerEndsAt: '2026-09-21T10:15:00.000Z',
      });
      return new Blob([JSON.stringify(file)]);
    }

    afterEach(() => {
      useRestTimerStore.getState().reset();
    });

    it('AC-IO02-18: 커밋 뒤 휴식 타이머 상태를 초기화하고 Settings를 다시 알리며, 지난 restTimerEndsAt을 지운다', async () => {
      const db = env.open();
      const onSettings = vi.fn<(settings: Settings) => void>();
      const runtime = createAppRuntime(createFakePlatform(), {
        db,
        prefs: createMemoryPrefs(),
        onSettings,
      });
      useRestTimerStore.getState().openSheet();

      await runtime.applyImport(await runtime.prepareImport(inProgressFile()));

      expect(useRestTimerStore.getState().sheetOpen).toBe(false);
      expect(onSettings).toHaveBeenCalledWith(validV1.data.settings[0]);
      const session = await db.workoutSessions.get(SESSION_ID);
      expect(session).toMatchObject({ status: 'IN_PROGRESS', restTimerEndsAt: null });
      // 홈 이어하기 배너가 읽는 조회
      expect((await runtime.repositories.sessions.getInProgress())?.session.id).toBe(SESSION_ID);
    });

    it('쓰기에 실패하면 Zustand 상태를 그대로 둔다', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const db = env.open();
      const runtime = createAppRuntime(createFakePlatform(), { db, prefs: createMemoryPrefs() });
      const backup = await runtime.prepareImport(inProgressFile());
      useRestTimerStore.getState().openSheet();
      vi.spyOn(db.workoutSets, 'bulkAdd').mockRejectedValue(new Error('쓰기 실패'));

      await expect(runtime.applyImport(backup)).rejects.toMatchObject({ code: 'WRITE_FAILED' });

      expect(useRestTimerStore.getState().sheetOpen).toBe(true);
      expect(await db.workoutSessions.count()).toBe(0);
    });
  });
});
