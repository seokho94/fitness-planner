import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DexieSessionRepository } from '@/data/dexie/sessionRepository';
import type { WorkoutSession } from '@/domain/types';
import { TEST_NOW } from '@/test/clock';
import { createTestDb } from '@/test/db';
import { recoverInProgressSession } from './recoverInProgressSession';
import { useRestTimerStore } from './restTimerStore';

const NOW = Date.parse(TEST_NOW);
const at = (offsetMs: number) => new Date(NOW + offsetMs).toISOString();

function session(id: string, fields: Partial<WorkoutSession> = {}): WorkoutSession {
  return {
    id,
    createdAt: at(-600_000),
    updatedAt: at(-600_000),
    deletedAt: null,
    routineId: null,
    status: 'IN_PROGRESS',
    startedAt: at(-600_000),
    endedAt: null,
    note: '',
    restTimerEndsAt: null,
    ...fields,
  };
}

async function setup(...rows: WorkoutSession[]) {
  const db = createTestDb();
  await db.workoutSessions.bulkAdd(rows);
  const sessions = new DexieSessionRepository(db);
  const notifier = { cancel: vi.fn().mockResolvedValue(undefined) };
  const recover = () => recoverInProgressSession({ sessions, notifier, now: () => NOW });
  const stored = async (id: string) => (await db.workoutSessions.get(id))!;
  return { db, sessions, notifier, recover, stored };
}

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  useRestTimerStore.getState().reset();
});

describe('recoverInProgressSession (T6 4.7.3절)', () => {
  it('진행 중 세션이 없으면 아무것도 하지 않는다', async () => {
    const { recover, notifier } = await setup(session('s-done', { status: 'COMPLETED' }));
    expect(await recover()).toEqual({ status: 'none' });
    expect(notifier.cancel).not.toHaveBeenCalled();
  });

  it('삭제된 진행 중 세션은 복구하지 않는다', async () => {
    const { recover } = await setup(session('s-1', { deletedAt: at(-1000) }));
    expect(await recover()).toEqual({ status: 'none' });
  });

  it('휴식 시간이 남아 있으면 종료 예정 시각을 그대로 두고 예약 알림만 취소한다', async () => {
    const { recover, notifier, stored } = await setup(
      session('s-1', { restTimerEndsAt: at(40_000) }),
    );

    const result = await recover();

    expect(result).toMatchObject({ status: 'recovered', restTimer: 'running', othersCount: 0 });
    expect(notifier.cancel).toHaveBeenCalledOnce();
    expect((await stored('s-1')).restTimerEndsAt).toBe(at(40_000));
    expect(useRestTimerStore.getState().sheetOpen).toBe(false);
  });

  it('휴식 시간이 이미 지났으면 restTimerEndsAt을 null로 저장한다', async () => {
    const { recover, stored } = await setup(session('s-1', { restTimerEndsAt: at(-210_000) }));

    expect(await recover()).toMatchObject({ status: 'recovered', restTimer: 'expired' });
    expect((await stored('s-1')).restTimerEndsAt).toBeNull();
    expect(useRestTimerStore.getState().noticeAt).toBeNull();
  });

  it('null 저장에 실패하면 화면은 대기로 보이게 표시만 해 둔다(T6 4.7.5절)', async () => {
    const { recover, sessions, stored } = await setup(
      session('s-1', { restTimerEndsAt: at(-1000) }),
    );
    vi.spyOn(sessions, 'setRestTimer').mockRejectedValue(new Error('쓰기 실패'));

    expect(await recover()).toMatchObject({ status: 'recovered', restTimer: 'expired' });
    expect((await stored('s-1')).restTimerEndsAt).toBe(at(-1000));
    expect(useRestTimerStore.getState()).toMatchObject({
      handledEndsAt: at(-1000),
      noticeAt: null,
    });
  });

  it('타이머가 없으면 대기 상태로 둔다', async () => {
    const { recover } = await setup(session('s-1'));
    expect(await recover()).toMatchObject({ status: 'recovered', restTimer: 'idle' });
  });

  it('진행 중 세션이 2개 이상이면 가장 늦게 시작한 세션을 복구 대상으로 쓰고 콘솔에 기록한다', async () => {
    const { recover } = await setup(
      session('s-old', { startedAt: at(-7_200_000) }),
      session('s-new', { startedAt: at(-60_000) }),
    );

    const result = await recover();

    expect(result).toMatchObject({ status: 'recovered', othersCount: 1 });
    expect(result.status === 'recovered' && result.session.id).toBe('s-new');
    expect(console.error).toHaveBeenCalled();
  });

  it('알림 취소에 실패해도 복구를 계속한다', async () => {
    const { recover, notifier, stored } = await setup(
      session('s-1', { restTimerEndsAt: at(-1000) }),
    );
    notifier.cancel.mockRejectedValue(new Error('취소 실패'));

    expect(await recover()).toMatchObject({ restTimer: 'expired' });
    expect((await stored('s-1')).restTimerEndsAt).toBeNull();
  });

  it('조회에 실패하면 오류를 그대로 던진다(부트가 SESSION_LOOKUP_FAILED로 기록)', async () => {
    const { sessions, notifier } = await setup();
    vi.spyOn(sessions, 'getInProgress').mockRejectedValue(new Error('조회 실패'));
    await expect(recoverInProgressSession({ sessions, notifier })).rejects.toThrow('조회 실패');
  });
});
