import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FitnessDb } from '@/data/dexie/db';
import { DexieSessionRepository } from '@/data/dexie/sessionRepository';
import { DexieSetRepository } from '@/data/dexie/setRepository';
import { seedExercises } from '@/data/seed/exerciseSeed';
import type { UUID, WorkoutSet } from '@/domain/types';
import type { AppRepositories } from '@/state/repositoriesContext';
import { useRestTimerStore } from '@/state/restTimerStore';
import { createTestClock, type TestClock } from '@/test/clock';
import { createTestDb } from '@/test/db';
import { AppToaster, notify } from '@/ui/components/common';
import { createTestRepositories, renderAt } from '../../testUtils';

afterEach(() => {
  act(() => notify.dismiss());
  cleanup();
  vi.useRealTimers();
  useRestTimerStore.getState().reset();
  vi.restoreAllMocks();
});

const SEED = seedExercises();
const BENCH = '바벨 벤치프레스';
const PULLUP = '풀업';
const PLANK = '플랭크';
const seedId = (name: string) => SEED.find((e) => e.name === name)!.id;

/** 로컬 시각. 테스트 TZ는 Asia/Seoul */
const at = (hour: number, minute = 0, second = 0) => new Date(2026, 9, 1, hour, minute, second);

interface Setup {
  /** 렌더 전에 세션·세트를 만든다. 시계는 19:00:00에서 시작한다 */
  before?: (repos: AppRepositories, ctx: { db: FitnessDb; clock: TestClock }) => Promise<void>;
  /** 시작 경로. 기본은 홈 다음 `/workout` */
  entries?: (repos: AppRepositories) => Promise<string[]>;
}

async function setup({ before, entries }: Setup = {}) {
  vi.useFakeTimers({ toFake: ['Date'], now: at(19) });
  const clock = createTestClock(at(19));
  const db = createTestDb();
  await db.exercises.bulkPut(SEED.filter((e) => [BENCH, PULLUP, PLANK].includes(e.name)));
  const repos = createTestRepositories(db, {
    sessions: new DexieSessionRepository(db, { clock }),
    sets: new DexieSetRepository(db, { clock }),
  });
  await before?.(repos, { db, clock });
  render(<AppToaster />);
  const view = renderAt(entries ? await entries(repos) : ['/', '/workout'], {
    repositories: repos,
  });
  return { ...view, db, clock, repositories: repos };
}

/** 시계(저장소·화면)를 함께 옮긴다 */
function moveTo(clock: TestClock, date: Date) {
  clock.set(date);
  vi.setSystemTime(date);
}

async function setsOf(repos: AppRepositories, sessionId: UUID): Promise<WorkoutSet[]> {
  return (await repos.sessions.getDetail(sessionId, { includeDeleted: true }))!.sets;
}

/** 운동별로 세트 값을 채운다. `done=false`면 값만 넣고 완료하지 않는다 */
async function record(
  repos: AppRepositories,
  sessionId: UUID,
  name: string,
  values: Array<{
    value: Partial<Pick<WorkoutSet, 'weight' | 'reps' | 'durationSec'>>;
    done?: boolean;
  }>,
) {
  const exerciseId = seedId(name);
  await repos.sessions.addExercises(sessionId, [exerciseId]);
  for (let i = 1; i < values.length; i++) await repos.sets.addSet(sessionId, exerciseId);
  const sets = (await setsOf(repos, sessionId)).filter((s) => s.exerciseId === exerciseId);
  for (const [i, set] of sets.entries()) {
    const { value, done = true } = values[i]!;
    if (done) await repos.sets.complete(set.id, value, 0);
    else await repos.sets.update(set.id, value);
  }
  return sets;
}

/** T6 4.6.2절 계산 예시 세션. 19:00:00 시작, 벤치 3세트(1개 WARMUP), 풀업 1세트, 플랭크 3세트(1개 미완료) */
async function exampleSession(repos: AppRepositories, db: FitnessDb) {
  const session = await repos.sessions.start({ routineId: null });
  const bench = await record(repos, session.id, BENCH, [
    { value: { weight: 60, reps: 10 } },
    { value: { weight: 60, reps: 8 } },
    { value: { weight: 40, reps: 12 } },
  ]);
  // MVP UI로는 만들 수 없지만 가져오기 데이터에 있을 수 있다(T6 4.6.2절).
  await db.workoutSets.update(bench[2]!.id, { setType: 'WARMUP' });
  await record(repos, session.id, PULLUP, [{ value: { reps: 10 } }]);
  await record(repos, session.id, PLANK, [
    { value: { durationSec: 60 } },
    { value: { durationSec: 45 } },
    { value: { durationSec: 30 }, done: false },
  ]);
  return session;
}

const finishButton = () => screen.getByRole('button', { name: '종료' });
const dialog = () => screen.getByRole('alertdialog');
/** S-10 요약 지표 줄의 값 */
const metric = (label: string) =>
  within(screen.getByLabelText('요약 지표')).getByText(label, { selector: 'dt' }).nextElementSibling
    ?.textContent;
const metricLabels = () =>
  within(screen.getByLabelText('요약 지표'))
    .getAllByRole('term')
    .map((dt) => dt.textContent);

describe('F-WS-10 세션 종료와 S-10 요약 (T6 4.6.7절)', () => {
  it('세션 요약 지표는 T1 계산 규칙과 같다', async () => {
    let sessionId = '';
    const { router, clock, repositories } = await setup({
      before: async (repos, { db }) => {
        sessionId = (await exampleSession(repos, db)).id;
      },
    });
    await screen.findByRole('heading', { level: 1, name: '빈 세션' });

    moveTo(clock, at(19, 52, 30));
    fireEvent.click(finishButton());
    expect(within(dialog()).getByText('운동을 종료할까요?')).toBeInTheDocument();
    expect(
      within(dialog()).getByText('완료하지 않은 세트 1개는 기록에서 빠져요.'),
    ).toBeInTheDocument();
    fireEvent.click(within(dialog()).getByRole('button', { name: '종료' }));

    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/workout/summary/${sessionId}`),
    );
    expect(router.state.historyAction).toBe('REPLACE');

    const detail = await repositories.sessions.getDetail(sessionId);
    expect(detail!.session).toMatchObject({
      status: 'COMPLETED',
      endedAt: at(19, 52, 30).toISOString(),
      restTimerEndsAt: null,
    });
    const plank = (await setsOf(repositories, sessionId)).filter(
      (s) => s.exerciseId === seedId(PLANK),
    );
    expect(plank.find((s) => s.durationSec === 30)?.deletedAt).not.toBeNull();

    expect(await screen.findByText('세션 시간', { selector: 'dt' })).toBeInTheDocument();
    expect(metric('세션 시간')).toBe('52분');
    expect(metric('볼륨')).toBe('1,080 kg');
    expect(metric('총 횟수')).toBe('10회');
    expect(metric('총 운동 시간')).toBe('01:45');
    expect(metric('세트 수')).toBe('5세트');
    expect(screen.getByText('10월 1일 (목) 19:00 ~ 19:52')).toBeInTheDocument();
  });

  it('운동별 줄에 집계 대상 세트 수와 유형별 대표 값을 보이고 누르면 S-03으로 간다', async () => {
    let sessionId = '';
    const { router } = await setup({
      before: async (repos, { db, clock }) => {
        const session = await exampleSession(repos, db);
        moveTo(clock, at(19, 52, 30));
        await repos.sessions.finish(session.id);
        sessionId = session.id;
      },
      entries: async () => ['/', `/workout/summary/${sessionId}`],
    });

    const list = await screen.findByRole('region', { name: '운동별' });
    const rows = within(list).getAllByRole('link');
    expect(rows.map((row) => row.textContent)).toEqual([
      `${BENCH}2세트1,080 kg`,
      `${PULLUP}1세트10회`,
      `${PLANK}2세트01:45`,
    ]);

    fireEvent.click(rows[1]!);
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/exercises/${seedId(PULLUP)}`),
    );
  });

  it('해당 유형 세트가 없으면 지표 줄을 숨긴다', async () => {
    await setup({
      before: async (repos) => {
        const session = await repos.sessions.start({ routineId: null });
        await record(repos, session.id, BENCH, [{ value: { weight: 60, reps: 10 } }]);
      },
    });
    await screen.findByRole('heading', { level: 1, name: '빈 세션' });

    fireEvent.click(finishButton());

    expect(await screen.findByText('세션 시간', { selector: 'dt' })).toBeInTheDocument();
    expect(metricLabels()).toEqual(['세션 시간', '볼륨', '세트 수', '운동 수']);
  });

  it('모든 세트를 완료했으면 확인 없이 종료한다', async () => {
    const { router } = await setup({
      before: async (repos) => {
        const session = await repos.sessions.start({ routineId: null });
        await record(repos, session.id, PULLUP, [{ value: { reps: 12 } }]);
      },
    });
    await screen.findByRole('heading', { level: 1, name: '빈 세션' });

    fireEvent.click(finishButton());

    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/workout\/summary\//));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    // 세션이 사라져도 "진행 중인 세션이 없어요" 이동은 일어나지 않는다.
    expect(screen.queryByText('진행 중인 세션이 없어요')).not.toBeInTheDocument();
  });

  it('완료 세트가 없으면 세션을 삭제한다', async () => {
    let sessionId = '';
    const { router, repositories } = await setup({
      before: async (repos) => {
        const session = await repos.sessions.start({ routineId: null });
        await record(repos, session.id, BENCH, [{ value: { weight: 60 }, done: false }]);
        sessionId = session.id;
      },
    });
    await screen.findByRole('heading', { level: 1, name: '빈 세션' });

    fireEvent.click(finishButton());
    expect(within(dialog()).getByText('기록된 세트가 없어요')).toBeInTheDocument();
    expect(
      within(dialog()).getByText('완료한 세트가 없어 이 세션을 삭제합니다.'),
    ).toBeInTheDocument();
    fireEvent.click(within(dialog()).getByRole('button', { name: '세션 삭제' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(router.state.historyAction).toBe('REPLACE');
    expect(await screen.findByText('세션을 삭제했어요')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '실행 취소' })).toBeInTheDocument();

    const detail = await repositories.sessions.getDetail(sessionId, { includeDeleted: true });
    expect(detail!.session.deletedAt).not.toBeNull();
    expect(detail!.sets.every((s) => s.deletedAt === detail!.session.deletedAt)).toBe(true);
  });

  it('S-10에서 뒤로 가면 홈으로 가고 S-08로 돌아가지 않는다', async () => {
    const { router } = await setup({
      before: async (repos) => {
        const session = await repos.sessions.start({ routineId: null });
        await record(repos, session.id, PULLUP, [{ value: { reps: 12 } }]);
      },
    });
    await screen.findByRole('heading', { level: 1, name: '빈 세션' });
    fireEvent.click(finishButton());
    await screen.findByRole('heading', { level: 1, name: '세션 요약' });

    // S-08 자리를 S-10이 대신했으므로 기록상 뒤로 가도 S-08이 아니다.
    act(() => void router.navigate(-1));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('S-10 헤더 뒤로와 완료는 홈으로 replace 이동한다', async () => {
    let sessionId = '';
    const entries = async () => ['/history', `/workout/summary/${sessionId}`];
    const before = async (repos: AppRepositories) => {
      const session = await repos.sessions.start({ routineId: null });
      await record(repos, session.id, PULLUP, [{ value: { reps: 12 } }]);
      await repos.sessions.finish(session.id);
      sessionId = session.id;
    };

    const first = await setup({ before, entries });
    fireEvent.click(await screen.findByRole('button', { name: '뒤로' }));
    await waitFor(() => expect(first.router.state.location.pathname).toBe('/'));
    expect(first.router.state.historyAction).toBe('REPLACE');
    cleanup();

    const second = await setup({ before, entries });
    fireEvent.click(await screen.findByRole('button', { name: '완료' }));
    await waitFor(() => expect(second.router.state.location.pathname).toBe('/'));
    expect(second.router.state.historyAction).toBe('REPLACE');
  });
});

describe('S-10 진입 가드 (T6 4.6.5절)', () => {
  it('진행 중인 세션 id로 들어가면 /history로 대체 이동한다', async () => {
    let sessionId = '';
    const { router } = await setup({
      before: async (repos) => {
        sessionId = (await repos.sessions.start({ routineId: null })).id;
      },
      entries: async () => ['/', `/workout/summary/${sessionId}`],
    });

    await waitFor(() => expect(router.state.location.pathname).toBe('/history'));
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('없거나 삭제된 세션 id면 /history로 대체 이동한다', async () => {
    let deletedId = '';
    const first = await setup({ entries: async () => ['/', '/workout/summary/missing'] });
    await waitFor(() => expect(first.router.state.location.pathname).toBe('/history'));
    cleanup();

    const second = await setup({
      before: async (repos) => {
        const session = await repos.sessions.start({ routineId: null });
        await repos.sessions.cancel(session.id);
        deletedId = session.id;
      },
      entries: async () => ['/', `/workout/summary/${deletedId}`],
    });
    await waitFor(() => expect(second.router.state.location.pathname).toBe('/history'));
  });
});

describe('세션 취소와 실행 취소 (T6 4.6.4절)', () => {
  async function cancelFromMenu() {
    await screen.findByRole('heading', { level: 1, name: '빈 세션' });
    fireEvent.keyDown(screen.getByRole('button', { name: '더보기' }), { key: 'Enter' });
    fireEvent.click(await screen.findByRole('menuitem', { name: '세션 취소' }));
    expect(within(dialog()).getByText('이 세션의 기록이 모두 삭제돼요')).toBeInTheDocument();
    fireEvent.click(within(dialog()).getByRole('button', { name: '세션 삭제' }));
  }

  it('취소하면 홈으로 replace 이동하고, 실행 취소로 세션과 세트가 IN_PROGRESS로 되살아난다', async () => {
    let sessionId = '';
    const { router, repositories } = await setup({
      before: async (repos) => {
        const session = await repos.sessions.start({ routineId: null });
        await record(repos, session.id, BENCH, [
          { value: { weight: 60, reps: 10 } },
          { value: { weight: 60 }, done: false },
        ]);
        sessionId = session.id;
      },
    });

    await cancelFromMenu();

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(router.state.historyAction).toBe('REPLACE');
    expect(await repositories.sessions.getInProgress()).toBeNull();
    const deleted = await repositories.sessions.getDetail(sessionId, { includeDeleted: true });
    expect(deleted!.session).toMatchObject({ restTimerEndsAt: null });
    expect(deleted!.session.deletedAt).not.toBeNull();

    await screen.findByText('세션을 삭제했어요');
    fireEvent.click(screen.getByRole('button', { name: '실행 취소' }));

    await waitFor(async () =>
      expect((await repositories.sessions.getInProgress())?.session.id).toBe(sessionId),
    );
    const restored = await repositories.sessions.getDetail(sessionId);
    expect(restored!.session).toMatchObject({ status: 'IN_PROGRESS', deletedAt: null });
    expect(restored!.sets).toHaveLength(2);
    expect(restored!.sets.every((s) => s.deletedAt === null)).toBe(true);
  });

  it('그사이 새 세션을 시작했으면 되살리지 않고 진행 중 세션 충돌 다이얼로그를 띄운다 (IA 5.7절)', async () => {
    let sessionId = '';
    const { router, repositories } = await setup({
      before: async (repos) => {
        sessionId = (await repos.sessions.start({ routineId: null })).id;
      },
    });

    await cancelFromMenu();
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    await screen.findByText('세션을 삭제했어요');
    const other = await repositories.sessions.start({ routineId: null });

    fireEvent.click(screen.getByRole('button', { name: '실행 취소' }));

    expect(
      await screen.findByText('진행 중인 운동이 있어요', { selector: 'h2' }),
    ).toBeInTheDocument();
    expect((await repositories.sessions.getInProgress())?.session.id).toBe(other.id);
    const old = await repositories.sessions.getDetail(sessionId, { includeDeleted: true });
    expect(old!.session.deletedAt).not.toBeNull();
  });
});
