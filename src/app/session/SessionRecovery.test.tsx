import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FitnessDb } from '@/data/dexie/db';
import { DexieSessionRepository } from '@/data/dexie/sessionRepository';
import { seedExercises } from '@/data/seed/exerciseSeed';
import { createRestTimerNotifier } from '@/domain/platform/restTimerNotifier';
import type { UUID, WorkoutSession } from '@/domain/types';
import { createFakePlatform } from '@/platform/fake';
import { recoverInProgressSession } from '@/state/recoverInProgressSession';
import type { AppRepositories } from '@/state/repositoriesContext';
import { useRestTimerStore } from '@/state/restTimerStore';
import { useRepositories } from '@/state/useRepositories';
import { TEST_NOW } from '@/test/clock';
import { createTestDb } from '@/test/db';
import { AppToaster, notify } from '@/ui/components/common';
import { createTestRepositories, renderAt } from '../testUtils';
import { useSessionConflict } from './useSessionConflict';

// 경과·남은 시간은 Date로만 계산한다. Date만 가짜로 두어 IndexedDB와 RTL 대기는 진짜 타이머로 돈다.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(TEST_NOW) });
});

afterEach(() => {
  act(() => notify.dismiss());
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  useRestTimerStore.getState().reset();
});

const SEED = seedExercises();
const BENCH = '바벨 벤치프레스';
const BENCH_ID = SEED.find((e) => e.name === BENCH)!.id;
const NOW = Date.parse(TEST_NOW);

/** 가짜 시계를 옮기고 화면이 다시 계산될 때까지 기다린다 */
async function advance(ms: number) {
  vi.setSystemTime(Date.now() + ms);
  await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
}

async function createDb() {
  const db = createTestDb();
  await db.exercises.bulkPut(SEED.filter((e) => e.name === BENCH));
  return db;
}

/** "상체 A"(벤치프레스 3세트) 루틴으로 시작한 세션 */
async function startUpperA(repos: AppRepositories) {
  const { routine } = await repos.routines.save({ name: '상체 A' }, [
    {
      exerciseId: BENCH_ID,
      targetSets: 3,
      targetReps: 10,
      targetWeight: 60,
      targetDurationSec: null,
    },
  ]);
  return repos.sessions.start({ routineId: routine.id });
}

const firstSetId = async (repos: AppRepositories, sessionId: UUID) =>
  (await repos.sessions.getDetail(sessionId))!.sets[0]!.id;

function rawSession(
  id: string,
  startedAt: number,
  fields: Partial<WorkoutSession> = {},
): WorkoutSession {
  const at = new Date(startedAt).toISOString();
  return {
    id,
    createdAt: at,
    updatedAt: at,
    deletedAt: null,
    routineId: null,
    status: 'IN_PROGRESS',
    startedAt: at,
    endedAt: null,
    note: '',
    restTimerEndsAt: null,
    ...fields,
  };
}

/** 앱 시작 4단계를 실행한 뒤 홈을 그린다 */
async function bootAt(entries: string[], repositories: AppRepositories) {
  const platform = createFakePlatform();
  await recoverInProgressSession({
    sessions: repositories.sessions,
    notifier: createRestTimerNotifier(platform),
  });
  render(<AppToaster />);
  return renderAt(entries, { repositories });
}

const banner = () => screen.findByRole('region', { name: '진행 중인 운동' });
const emptyStart = () => screen.getByRole('button', { name: '빈 세션으로 시작' });
const liveInProgress = (db: FitnessDb) =>
  db.workoutSessions.filter((s) => s.status === 'IN_PROGRESS' && s.deletedAt === null).count();

describe('F-WS-11 진행 중 세션 복구 (T6 4.7.6절)', () => {
  it('진행 중 세션이 있으면 홈에서 새 세션을 시작할 수 없다', async () => {
    const repos = createTestRepositories(await createDb());
    await startUpperA(repos);
    renderAt(['/'], { repositories: repos });

    const region = await banner();
    expect(within(region).getByText('상체 A')).toBeInTheDocument();
    expect(within(region).getByText('완료 0 / 3세트')).toBeInTheDocument();
    expect(within(region).getByRole('button', { name: '이어하기' })).toBeEnabled();
    expect(await screen.findByRole('button', { name: '빈 세션으로 시작' })).toBeDisabled();
    expect(emptyStart()).toHaveAccessibleDescription('진행 중인 운동이 있어요');
  });

  it('갱신되지 않은 화면에서 시작하면 새 세션 없이 다이얼로그를 띄우고, 이어하기로 기존 세션을 연다', async () => {
    const db = await createDb();
    const real = new DexieSessionRepository(db);
    // 탭 B: 다른 탭이 세션을 시작한 것을 아직 모르는 화면. 시작을 누른 뒤부터는 DB 값을 본다.
    let stale = true;
    const tabB = Object.assign(Object.create(real) as DexieSessionRepository, {
      getInProgress: () => (stale ? Promise.resolve(null) : real.getInProgress()),
      start: (input: Parameters<typeof real.start>[0]) => {
        stale = false;
        return real.start(input);
      },
    });
    const repos = createTestRepositories(db, { sessions: tabB });
    const { router } = renderAt(['/'], { repositories: repos });
    expect(await screen.findByRole('button', { name: '빈 세션으로 시작' })).toBeEnabled();

    // 탭 A가 10분 전에 "상체 A"를 시작했다
    vi.setSystemTime(NOW - 600_000);
    await startUpperA(createTestRepositories(db));
    vi.setSystemTime(NOW);

    fireEvent.click(emptyStart());

    const dialog = await screen.findByRole('alertdialog', { name: '진행 중인 운동이 있어요' });
    expect(dialog).toHaveAccessibleDescription(
      '상체 A (10분 경과)를 이어서 하거나 취소한 뒤 새로 시작할 수 있어요.',
    );
    expect(await liveInProgress(db)).toBe(1);
    // 다이얼로그가 뒤 화면을 숨기므로 숨은 요소도 찾는다
    expect(
      screen.getByRole('button', { name: '빈 세션으로 시작', hidden: true }),
    ).not.toHaveAttribute('aria-busy');

    fireEvent.click(within(dialog).getByRole('button', { name: '이어하기' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/workout'));
    expect(await screen.findByRole('heading', { level: 1, name: '상체 A' })).toBeInTheDocument();
    expect(await liveInProgress(db)).toBe(1);
  });

  it('충돌 다이얼로그에서 닫기를 누르면 홈에 머문다', async () => {
    const db = await createDb();
    const real = new DexieSessionRepository(db);
    let stale = true;
    const tabB = Object.assign(Object.create(real) as DexieSessionRepository, {
      getInProgress: () => (stale ? Promise.resolve(null) : real.getInProgress()),
      start: (input: Parameters<typeof real.start>[0]) => {
        stale = false;
        return real.start(input);
      },
    });
    const { router } = renderAt(['/'], {
      repositories: createTestRepositories(db, { sessions: tabB }),
    });
    await screen.findByRole('button', { name: '빈 세션으로 시작' });
    await real.start({ routineId: null });

    fireEvent.click(emptyStart());
    const dialog = await screen.findByRole('alertdialog', { name: '진행 중인 운동이 있어요' });
    expect(dialog).toHaveAccessibleDescription(
      '빈 세션 (1분 미만 경과)를 이어서 하거나 취소한 뒤 새로 시작할 수 있어요.',
    );
    fireEvent.click(within(dialog).getByRole('button', { name: '닫기' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe('/');
    expect(await liveInProgress(db)).toBe(1);
  });

  it('앱 재시작 후 세션과 휴식 타이머를 복구한다', async () => {
    const db = await createDb();
    const repos = createTestRepositories(db);
    const session = await startUpperA(repos);
    // 10:00:00에 세트 완료 → restTimerEndsAt 10:01:30
    await repos.sets.complete(await firstSetId(repos, session.id), undefined, 90);
    // 10:00:50에 다시 실행
    vi.setSystemTime(NOW + 50_000);
    const { platform } = await bootAt(['/'], createTestRepositories(db));

    const region = await banner();
    expect(within(region).getByText('완료 1 / 3세트')).toBeInTheDocument();
    expect(within(region).getByText('휴식 00:40')).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: '휴식' })).not.toBeInTheDocument();

    fireEvent.click(within(region).getByRole('button', { name: '이어하기' }));

    expect(await screen.findByRole('button', { name: '휴식 00:40' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: '휴식' })).not.toBeInTheDocument();
    await advance(1000);
    expect(screen.getByRole('button', { name: '휴식 00:39' })).toBeInTheDocument();

    await advance(39_000);
    await waitFor(() => expect(platform.calls).toContain('sound.playAlert'));
    await waitFor(async () =>
      expect((await db.workoutSessions.get(session.id))!.restTimerEndsAt).toBeNull(),
    );
  });

  it('앱 재시작 시 휴식 시간이 이미 지났으면 조용히 정리한다', async () => {
    const db = await createDb();
    const repos = createTestRepositories(db);
    const session = await startUpperA(repos);
    await repos.sets.complete(await firstSetId(repos, session.id), undefined, 90);
    vi.setSystemTime(NOW + 300_000);

    const { platform } = await bootAt(['/'], createTestRepositories(db));

    const region = await banner();
    expect((await db.workoutSessions.get(session.id))!.restTimerEndsAt).toBeNull();
    expect(within(region).queryByText(/^휴식/)).not.toBeInTheDocument();
    fireEvent.click(within(region).getByRole('button', { name: '이어하기' }));
    expect(await screen.findByRole('heading', { level: 1, name: '상체 A' })).toBeInTheDocument();
    expect(screen.queryByText('휴식 끝')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^휴식 \d/ })).not.toBeInTheDocument();
    expect(platform.calls).not.toContain('sound.playAlert');
    expect(platform.calls).not.toContain('haptics.vibrate');
  });

  it('세션 경과 시간은 앱이 꺼져 있던 시간도 포함한다', async () => {
    const db = await createDb();
    await db.workoutSessions.add(rawSession('s-1', NOW - 30 * 60_000));

    await bootAt(['/'], createTestRepositories(db));

    expect(within(await banner()).getByText('경과 30:00')).toBeInTheDocument();
  });

  it('진행 중 세션을 조회하지 못하면 시작을 막는다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const db = await createDb();
    const sessions = new DexieSessionRepository(db);
    vi.spyOn(sessions, 'getInProgress').mockRejectedValue(new Error('조회 실패'));
    renderAt(['/'], { repositories: createTestRepositories(db, { sessions }) });

    expect(await screen.findByText('불러오지 못했어요')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: '빈 세션으로 시작' })).toBeDisabled();
  });

  it('조회 실패 뒤 다시 시도가 성공하면 홈이 정상 상태로 돌아온다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const db = await createDb();
    const sessions = new DexieSessionRepository(db);
    const lookup = vi
      .spyOn(sessions, 'getInProgress')
      .mockRejectedValueOnce(new Error('조회 실패'));
    renderAt(['/'], { repositories: createTestRepositories(db, { sessions }) });

    fireEvent.click(await screen.findByRole('button', { name: '다시 시도' }));

    await waitFor(() => expect(emptyStart()).toBeEnabled());
    expect(screen.queryByText('불러오지 못했어요')).not.toBeInTheDocument();
    expect(lookup).toHaveBeenCalled();
  });

  it('빈 세션으로 시작하면 /workout으로 이동한다', async () => {
    const db = await createDb();
    const { router } = renderAt(['/'], { repositories: createTestRepositories(db) });

    fireEvent.click(await screen.findByRole('button', { name: '빈 세션으로 시작' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/workout'));
    expect(await liveInProgress(db)).toBe(1);
  });
});

describe('진행 중 세션 바 (IA 1.4절)', () => {
  it('탭 화면에서 바가 보이고 누르면 /workout으로 이동한다', async () => {
    const db = await createDb();
    await db.workoutSessions.add(
      rawSession('s-1', NOW - 65_000, { restTimerEndsAt: new Date(NOW + 72_000).toISOString() }),
    );
    const { router } = renderAt(['/routines'], { repositories: createTestRepositories(db) });

    const bar = await screen.findByRole('button', {
      name: /^진행 중인 운동\s*빈 세션.*, 이어하기$/,
    });
    expect(bar).toHaveTextContent('경과 01:05');
    expect(bar).toHaveTextContent('휴식 01:12');
    expect(screen.getByTestId('session-badge')).toBeInTheDocument();

    fireEvent.click(bar);

    await waitFor(() => expect(router.state.location.pathname).toBe('/workout'));
    expect(screen.queryByRole('button', { name: /이어하기$/ })).not.toBeInTheDocument();
  });

  it('홈은 배너로 대신하므로 바를 그리지 않고, 진행 중 세션이 없으면 어디에도 없다', async () => {
    const db = await createDb();
    renderAt(['/routines'], { repositories: createTestRepositories(db) });
    await screen.findByRole('heading', { level: 1, name: '루틴' });
    expect(screen.queryByRole('button', { name: /^진행 중인 운동/ })).not.toBeInTheDocument();
    expect(screen.queryByTestId('session-badge')).not.toBeInTheDocument();
    cleanup();

    await db.workoutSessions.add(rawSession('s-1', NOW));
    renderAt(['/'], { repositories: createTestRepositories(db) });
    await banner();
    expect(screen.queryByRole('button', { name: /^진행 중인 운동/ })).not.toBeInTheDocument();
  });

  it('다른 탭에서 세션을 시작·종료하면 바가 나타나고 사라진다', async () => {
    const db = await createDb();
    const repos = createTestRepositories(db);
    renderAt(['/history'], { repositories: repos });
    await screen.findByRole('heading', { level: 1, name: '히스토리' });

    const session = await repos.sessions.start({ routineId: null });
    const bar = await screen.findByRole('button', {
      name: /^진행 중인 운동\s*빈 세션.*, 이어하기$/,
    });
    expect(bar).toBeInTheDocument();

    await repos.sessions.cancel(session.id);
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /^진행 중인 운동/ })).not.toBeInTheDocument(),
    );
  });
});

describe('진행 중 세션 2개 이상 (T6 4.7.5절)', () => {
  it('정리가 필요한 세션을 보여 주고, 완료 세트가 있으면 기록으로 남기고 없으면 삭제한다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const db = await createDb();
    await db.workoutSessions.bulkAdd([
      rawSession('s-new', NOW - 60_000),
      rawSession('s-done', NOW - 86_400_000),
      rawSession('s-empty', NOW - 2 * 86_400_000),
    ]);
    const repos = createTestRepositories(db);
    // s-done에는 완료 세트 1개
    await db.workoutSets.add({
      id: 'set-1',
      createdAt: TEST_NOW,
      updatedAt: TEST_NOW,
      deletedAt: null,
      sessionId: 's-done',
      exerciseId: BENCH_ID,
      exerciseOrder: 0,
      setOrder: 0,
      setType: 'NORMAL',
      weight: 60,
      reps: 10,
      durationSec: null,
      rpe: null,
      isCompleted: true,
      completedAt: TEST_NOW,
    });

    await bootAt(['/'], repos);

    const notice = await screen.findByRole('region', { name: '정리가 필요한 세션 2개' });
    expect(within(await banner()).getByText('경과 01:00')).toBeInTheDocument();

    fireEvent.click(within(notice).getByRole('button', { name: /완료 1세트 종료$/ }));
    await waitFor(async () =>
      expect((await db.workoutSessions.get('s-done'))!.status).toBe('COMPLETED'),
    );
    const updated = await screen.findByRole('region', { name: '정리가 필요한 세션 1개' });

    fireEvent.click(within(updated).getByRole('button', { name: /완료 0세트 삭제$/ }));
    await waitFor(async () =>
      expect((await db.workoutSessions.get('s-empty'))!.deletedAt).not.toBeNull(),
    );
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: /^정리가 필요한 세션/ })).not.toBeInTheDocument(),
    );
    expect((await db.workoutSessions.get('s-new'))!.status).toBe('IN_PROGRESS');
    expect(await liveInProgress(db)).toBe(1);
  });
});

describe('세션 복원 충돌 (IA 5.7절)', () => {
  /** 취소한 세션을 되살리는 진입점(세션 취소 토스트의 실행 취소와 같은 호출) */
  function RestoreProbe({ sessionId }: { sessionId: UUID }) {
    const { sessions } = useRepositories();
    const { handleConflict, conflictDialog } = useSessionConflict();
    const [result, setResult] = useState('');
    return (
      <>
        <button
          type="button"
          onClick={() =>
            void sessions.restore(sessionId).then(
              () => setResult('restored'),
              (error: unknown) => setResult(handleConflict(error) ? 'conflict' : 'other'),
            )
          }
        >
          되살리기
        </button>
        <p>{result}</p>
        {conflictDialog}
      </>
    );
  }

  it('다른 진행 중 세션이 있으면 restore()도 같은 다이얼로그를 띄우고 되살리려던 세션은 삭제된 채로 둔다', async () => {
    const db = await createDb();
    const repos = createTestRepositories(db);
    const cancelled = await repos.sessions.start({ routineId: null });
    await repos.sessions.cancel(cancelled.id);
    await startUpperA(repos);
    const { router } = renderAt(['/probe'], {
      repositories: repos,
      routes: [
        { path: '/probe', element: <RestoreProbe sessionId={cancelled.id} /> },
        { path: '/workout', element: <p>운동 세션 화면</p> },
      ],
    });

    fireEvent.click(await screen.findByRole('button', { name: '되살리기' }));

    const dialog = await screen.findByRole('alertdialog', { name: '진행 중인 운동이 있어요' });
    expect(screen.getByText('conflict')).toBeInTheDocument();
    expect(dialog).toHaveAccessibleDescription(
      '상체 A (1분 미만 경과)를 이어서 하거나 취소한 뒤 새로 시작할 수 있어요.',
    );
    expect((await db.workoutSessions.get(cancelled.id))!.deletedAt).not.toBeNull();

    fireEvent.click(within(dialog).getByRole('button', { name: '이어하기' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/workout'));
  });

  it('세션 정보를 읽지 못하면 일반 문구로 다이얼로그를 띄운다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const db = await createDb();
    const real = new DexieSessionRepository(db);
    const cancelled = await real.start({ routineId: null });
    await real.cancel(cancelled.id);
    await real.start({ routineId: null });
    vi.spyOn(real, 'getInProgress').mockRejectedValue(new Error('조회 실패'));
    renderAt(['/probe'], {
      repositories: createTestRepositories(db, { sessions: real }),
      routes: [{ path: '/probe', element: <RestoreProbe sessionId={cancelled.id} /> }],
    });

    fireEvent.click(await screen.findByRole('button', { name: '되살리기' }));

    expect(
      await screen.findByRole('alertdialog', { name: '진행 중인 운동이 있어요' }),
    ).toHaveAccessibleDescription(
      '진행 중인 운동을 이어서 하거나 취소한 뒤 새로 시작할 수 있어요.',
    );
  });
});
