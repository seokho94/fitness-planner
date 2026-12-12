import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FitnessDb } from '@/data/dexie/db';
import { DexieSessionRepository } from '@/data/dexie/sessionRepository';
import { DexieSetRepository } from '@/data/dexie/setRepository';
import type { RoutineExerciseInput } from '@/data/repositories/routineRepository';
import type { SetRepository } from '@/data/repositories/setRepository';
import { seedExercises } from '@/data/seed/exerciseSeed';
import type { WorkoutSet } from '@/domain/types';
import type { AppRepositories } from '@/state/repositoriesContext';
import { useRestTimerStore } from '@/state/restTimerStore';
import { createTestClock, TEST_NOW } from '@/test/clock';
import { createTestDb } from '@/test/db';
import { AppToaster, notify } from '@/ui/components/common';
import { createTestRepositories, renderAt, resetViewport, setViewportWidth } from '../../testUtils';

afterEach(() => {
  act(() => notify.dismiss());
  // 휴식 타이머 표시 상태(Zustand)는 테스트 사이에 남는다. 화면을 내린 뒤 지운다.
  cleanup();
  vi.useRealTimers();
  useRestTimerStore.getState().reset();
  vi.restoreAllMocks();
  resetViewport();
});

const SEED = seedExercises();
const BENCH = '바벨 벤치프레스';
const PULLUP = '풀업';
const PLANK = '플랭크';
const ROW = '바벨 로우';
const seedId = (name: string) => SEED.find((e) => e.name === name)!.id;

const target = (
  name: string,
  targetSets: number,
  targetReps: number | null,
  targetWeight: number | null = null,
  targetDurationSec: number | null = null,
): RoutineExerciseInput => ({
  exerciseId: seedId(name),
  targetSets,
  targetReps,
  targetWeight,
  targetDurationSec,
});

interface SetupOptions {
  /** `/workout` 앞의 이동 기록 */
  entries?: string[];
  repositories?: (db: FitnessDb) => Partial<AppRepositories>;
  before?: (repos: AppRepositories) => Promise<void>;
}

async function setup({ entries = ['/'], repositories, before }: SetupOptions = {}) {
  const db = createTestDb();
  await db.exercises.bulkPut(SEED.filter((e) => [BENCH, PULLUP, PLANK, ROW].includes(e.name)));
  const repos = createTestRepositories(db, repositories?.(db));
  await before?.(repos);
  render(<AppToaster />);
  const view = renderAt([...entries, '/workout'], { repositories: repos });
  return { ...view, db, repositories: repos };
}

/** 진행 중 세션의 살아 있는 세트, 블록·세트 순서대로 */
async function liveSets(repos: AppRepositories): Promise<WorkoutSet[]> {
  const current = await repos.sessions.getInProgress();
  if (!current) return [];
  return (await repos.sessions.getDetail(current.session.id))!.sets;
}

/** 지난 세션 하나를 `values` 순서의 완료 세트로 남긴다 */
async function finishedSession(
  repos: AppRepositories,
  exerciseName: string,
  values: Array<Partial<Pick<WorkoutSet, 'weight' | 'reps' | 'durationSec'>>>,
) {
  const session = await repos.sessions.start({ routineId: null });
  await repos.sessions.addExercises(session.id, [seedId(exerciseName)]);
  for (let i = 1; i < values.length; i++) await repos.sets.addSet(session.id, seedId(exerciseName));
  const sets = await liveSets(repos);
  for (const [i, set] of sets.entries()) await repos.sets.complete(set.id, values[i]);
  await repos.sessions.finish(session.id);
}

const startEmpty = (repos: AppRepositories) => repos.sessions.start({ routineId: null });

async function startWith(repos: AppRepositories, ...names: string[]) {
  const session = await startEmpty(repos);
  await repos.sessions.addExercises(session.id, names.map(seedId));
  return session;
}

const spin = (label: string) => screen.getByRole('spinbutton', { name: label }) as HTMLInputElement;
const findSpin = async (label: string) =>
  (await screen.findByRole('spinbutton', { name: label })) as HTMLInputElement;
/** 세트를 완료하면 휴식 시트(S-09)가 열려 뒤 화면이 aria-hidden이 되므로 숨은 요소도 찾는다 */
const check = (label: string) =>
  screen.getByRole('checkbox', { name: `${label} 완료`, hidden: true });
/** 휴식 시트가 열리면 헤더가 aria-hidden이 되어 접근성 이름이 비므로 글자로 찾는다 */
const finishButton = () => screen.getByText('종료', { selector: 'button' });

/** 직접 입력: 포커스 → 값 → blur */
function typeInto(input: HTMLInputElement, value: string) {
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
}

/** 선택 모드 S-02에서 운동을 골라 추가한다 */
async function pick(...names: string[]) {
  const list = await screen.findByLabelText('운동 목록');
  for (const name of names) {
    const row = within(list).getByText(name, { selector: 'p' }).closest('label')!;
    fireEvent.click(within(row).getByRole('checkbox'));
  }
  fireEvent.click(screen.getByRole('button', { name: `${names.length}개 추가` }));
}

describe('S-08 진입 가드와 헤더 (T6 3.1절)', () => {
  it('진행 중 세션 없이 /workout에 들어가면 /로 이동하고 토스트가 보인다', async () => {
    const { router } = await setup();

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(await screen.findByText('진행 중인 세션이 없어요')).toBeInTheDocument();
    // 대체 이동이라 뒤로 가도 /workout으로 돌아오지 않는다.
    expect(router.state.historyAction).toBe('REPLACE');
  });

  it('뒤로를 누르면 세션을 유지한 채 홈으로 간다 (IA 2.4절)', async () => {
    const { router, repositories } = await setup({
      entries: ['/history'],
      before: async (repos) => void (await startEmpty(repos)),
    });
    await screen.findByRole('heading', { level: 1, name: '빈 세션' });

    fireEvent.click(screen.getByRole('button', { name: '뒤로' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect((await repositories.sessions.getInProgress())?.session.status).toBe('IN_PROGRESS');
  });

  it('헤더에 경과 시간과 종료 버튼이 보인다', async () => {
    await setup({ before: async (repos) => void (await startEmpty(repos)) });
    await screen.findByRole('heading', { level: 1, name: '빈 세션' });

    expect(screen.getByText(/^\d{2}:\d{2}$/)).toHaveAttribute('aria-live', 'off');
    expect(finishButton()).toBeEnabled();
  });
});

describe('F-WS-01 루틴 기반 세션 (T6 4.1.5절)', () => {
  it('오늘 루틴으로 시작한 세션은 목표값이 미리 채워져 보인다', async () => {
    await setup({
      before: async (repos) => {
        const { routine } = await repos.routines.save({ name: '상체 A' }, [
          target(BENCH, 3, 10, 60),
          target(PULLUP, 2, 10),
          target(PLANK, 1, null, null, 60),
        ]);
        await repos.sessions.start({ routineId: routine.id });
      },
    });

    expect(await screen.findByRole('heading', { level: 1, name: '상체 A' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: `1. ${BENCH}` })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: `2. ${PULLUP}` })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: `3. ${PLANK}` })).toBeInTheDocument();
    for (const n of [1, 2, 3]) {
      expect(spin(`${BENCH} ${n}세트 중량`)).toHaveValue('60');
      expect(spin(`${BENCH} ${n}세트 횟수`)).toHaveValue('10');
      expect(check(`${BENCH} ${n}세트`)).toHaveAttribute('aria-checked', 'false');
    }
    expect(spin(`${PULLUP} 2세트 횟수`)).toHaveValue('10');
    expect(screen.queryByRole('spinbutton', { name: `${PULLUP} 1세트 중량` })).toBeNull();
    expect(spin(`${PLANK} 1세트 시간`)).toHaveValue('01:00');
  });

  it('목표 중량이 없는 운동은 빈 칸에 이전 기록이 placeholder로 보인다', async () => {
    const { repositories } = await setup({
      before: async (repos) => {
        await finishedSession(repos, ROW, [{ weight: 100, reps: 8 }]);
        const { routine } = await repos.routines.save({ name: '등' }, [target(ROW, 1, 8)]);
        await repos.sessions.start({ routineId: routine.id });
      },
    });

    const weight = await findSpin(`${ROW} 1세트 중량`);
    expect(weight).toHaveValue('');
    await waitFor(() => expect(weight).toHaveAttribute('placeholder', '100'));
    expect(spin(`${ROW} 1세트 횟수`)).toHaveValue('8');
    expect((await liveSets(repositories))[0]).toMatchObject({ weight: null, reps: 8 });
  });
});

describe('F-WS-02 빈 세션·운동 추가 (T6 4.2.5절)', () => {
  it('빈 세션은 "빈 세션" 제목과 운동 추가 빈 상태를 보여 준다', async () => {
    await setup({ before: async (repos) => void (await startEmpty(repos)) });

    expect(await screen.findByRole('heading', { level: 1, name: '빈 세션' })).toBeInTheDocument();
    expect(screen.getByText('운동을 추가해 주세요')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '운동 추가' })).toBeEnabled();
  });

  it('빈 세션에서 운동 2개를 추가하면 운동 블록 2개가 빈 세트 1개씩과 함께 나타난다', async () => {
    const { router, repositories } = await setup({
      before: async (repos) => void (await startEmpty(repos)),
    });
    fireEvent.click(await screen.findByRole('button', { name: '운동 추가' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/workout/exercises'));

    await pick(BENCH, PULLUP);

    await waitFor(() => expect(router.state.location.pathname).toBe('/workout'));
    expect(
      await screen.findByRole('heading', { level: 2, name: `1. ${BENCH}` }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: `2. ${PULLUP}` })).toBeInTheDocument();
    expect(
      within(screen.getByRole('list', { name: `${BENCH} 세트` })).getAllByRole('listitem'),
    ).toHaveLength(1);
    expect(
      within(screen.getByRole('list', { name: `${PULLUP} 세트` })).getAllByRole('listitem'),
    ).toHaveLength(1);
    expect(spin(`${BENCH} 1세트 중량`)).toHaveValue('');
    expect(spin(`${PULLUP} 1세트 횟수`)).toHaveValue('');

    const sets = await liveSets(repositories);
    expect(sets).toEqual([
      expect.objectContaining({
        exerciseId: seedId(BENCH),
        exerciseOrder: 0,
        setOrder: 0,
        weight: null,
        reps: null,
        isCompleted: false,
      }),
      expect.objectContaining({
        exerciseId: seedId(PULLUP),
        exerciseOrder: 1,
        setOrder: 0,
        reps: null,
        isCompleted: false,
      }),
    ]);
  });

  it('이미 세션에 있는 운동은 다시 고를 수 없다', async () => {
    await setup({ before: async (repos) => void (await startWith(repos, PULLUP)) });
    fireEvent.click(await screen.findByRole('link', { name: '운동 추가' }));

    const list = await screen.findByLabelText('운동 목록');
    const row = within(list).getByText(PULLUP, { selector: 'p' }).closest('label')!;
    expect(within(row).getByRole('checkbox')).toBeDisabled();
    expect(within(row).getByText('추가됨')).toBeInTheDocument();
  });

  it('추가 저장에 실패하면 선택 화면에 머물고 오류 토스트가 보인다 (T6 4.2.4절)', async () => {
    const { router } = await setup({
      repositories: (db) => {
        const sessions = new DexieSessionRepository(db);
        vi.spyOn(sessions, 'addExercises').mockRejectedValueOnce(new Error('disk'));
        return { sessions };
      },
      before: async (repos) => void (await startEmpty(repos)),
    });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    fireEvent.click(await screen.findByRole('button', { name: '운동 추가' }));

    await pick(BENCH);

    expect(await screen.findByText('운동을 추가하지 못했어요')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/workout/exercises');
    expect(screen.getByRole('button', { name: '1개 추가' })).toBeEnabled();
  });

  it('운동 블록을 삭제하고 실행 취소하면 세트와 순서가 돌아온다', async () => {
    const { repositories } = await setup({
      before: async (repos) => void (await startWith(repos, BENCH, PULLUP)),
    });
    await screen.findByRole('heading', { level: 2, name: `1. ${BENCH}` });

    fireEvent.click(screen.getByRole('button', { name: `${BENCH} 메뉴` }));
    fireEvent.click(screen.getByRole('menuitem', { name: '운동 삭제' }));

    expect(
      await screen.findByRole('heading', { level: 2, name: `1. ${PULLUP}` }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: new RegExp(BENCH) })).toBeNull();

    fireEvent.click(await screen.findByRole('button', { name: '실행 취소' }));

    expect(
      await screen.findByRole('heading', { level: 2, name: `1. ${BENCH}` }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: `2. ${PULLUP}` })).toBeInTheDocument();
    expect((await liveSets(repositories)).map((s) => s.exerciseOrder)).toEqual([0, 1]);
  });
});

describe('F-WS-03 세트 기록 (T6 4.3.5절)', () => {
  it.each([
    {
      name: BENCH,
      inputs: { 중량: '62.5', 횟수: '8' },
      expected: { weight: 62.5, reps: 8, durationSec: null },
    },
    {
      name: PULLUP,
      inputs: { 횟수: '12' },
      expected: { weight: null, reps: 12, durationSec: null },
    },
    {
      name: PLANK,
      inputs: { 시간: '1:30' },
      expected: { weight: null, reps: null, durationSec: 90 },
    },
  ])(
    '$name 세트를 완료하면 즉시 저장되고 휴식 종료 예정 시각이 +90초다',
    async ({ name, inputs, expected }) => {
      // 화면의 휴식 타이머도 같은 시각을 보게 한다. 아니면 지난 종료 예정 시각으로 보고 바로 정리한다.
      vi.useFakeTimers({ toFake: ['Date'], now: new Date(TEST_NOW) });
      const clock = createTestClock();
      const { repositories } = await setup({
        repositories: (db) => ({
          sessions: new DexieSessionRepository(db, { clock }),
          sets: new DexieSetRepository(db, { clock }),
        }),
        before: async (repos) => void (await startWith(repos, name)),
      });
      for (const [field, value] of Object.entries(inputs)) {
        typeInto(await findSpin(`${name} 1세트 ${field}`), value);
      }
      await waitFor(async () => expect((await liveSets(repositories))[0]).toMatchObject(expected));

      clock.advance(1000);
      fireEvent.click(check(`${name} 1세트`));

      await waitFor(() => expect(check(`${name} 1세트`)).toHaveAttribute('aria-checked', 'true'));
      const [set] = await liveSets(repositories);
      const completedAt = new Date(Date.parse(TEST_NOW) + 1000).toISOString();
      expect(set).toMatchObject({ ...expected, isCompleted: true, completedAt });
      const { session } = (await repositories.sessions.getInProgress())!;
      expect(session.restTimerEndsAt).toBe(
        new Date(Date.parse(completedAt) + 90_000).toISOString(),
      );
    },
  );

  it('필수 값 없이 완료하면 저장되지 않고 중량 칸에 오류가 보인다', async () => {
    const { repositories } = await setup({
      before: async (repos) => void (await startWith(repos, BENCH)),
    });
    typeInto(await findSpin(`${BENCH} 1세트 횟수`), '10');
    await waitFor(async () => expect((await liveSets(repositories))[0]?.reps).toBe(10));

    fireEvent.click(check(`${BENCH} 1세트`));

    expect(await screen.findByText('중량을 입력해 주세요')).toBeInTheDocument();
    const weight = spin(`${BENCH} 1세트 중량`);
    expect(weight).toHaveAttribute('aria-invalid', 'true');
    expect(weight).toHaveAccessibleDescription('중량을 입력해 주세요');
    expect(weight).toHaveFocus();
    expect(check(`${BENCH} 1세트`)).toHaveAttribute('aria-checked', 'false');
    expect((await liveSets(repositories))[0]?.isCompleted).toBe(false);
    expect((await repositories.sessions.getInProgress())!.session.restTimerEndsAt).toBeNull();

    // 값을 넣으면 오류가 사라진다.
    fireEvent.change(weight, { target: { value: '60' } });
    fireEvent.blur(weight);
    await waitFor(() => expect(screen.queryByText('중량을 입력해 주세요')).toBeNull());
  });

  it('빈 칸은 이전 기록 값으로 채워서 완료한다', async () => {
    const { repositories } = await setup({
      before: async (repos) => {
        await finishedSession(repos, BENCH, [
          { weight: 60, reps: 10 },
          { weight: 60, reps: 8 },
        ]);
        const session = await startWith(repos, BENCH);
        await repos.sets.addSet(session.id, seedId(BENCH));
      },
    });
    const weight = await findSpin(`${BENCH} 2세트 중량`);
    await waitFor(() => expect(weight).toHaveAttribute('placeholder', '60'));
    expect(spin(`${BENCH} 2세트 횟수`)).toHaveAttribute('placeholder', '8');

    fireEvent.click(check(`${BENCH} 2세트`));

    await waitFor(() => expect(check(`${BENCH} 2세트`)).toHaveAttribute('aria-checked', 'true'));
    expect((await liveSets(repositories))[1]).toMatchObject({
      weight: 60,
      reps: 8,
      isCompleted: true,
    });
  });

  it('중량을 입력하고 새로고침해도 값이 남아 있다 (즉시 저장)', async () => {
    const { repositories, unmount } = await setup({
      before: async (repos) => void (await startWith(repos, BENCH)),
    });
    typeInto(await findSpin(`${BENCH} 1세트 중량`), '72,5');
    await waitFor(async () => expect((await liveSets(repositories))[0]?.weight).toBe(72.5));

    unmount();
    renderAt(['/workout'], { repositories });

    expect(await findSpin(`${BENCH} 1세트 중량`)).toHaveValue('72.5');
  });

  it('횟수 칸에 0을 입력하면 빈 칸으로 보이고, 그 세트는 완료할 수 없다', async () => {
    const { repositories } = await setup({
      before: async (repos) => void (await startWith(repos, PULLUP)),
    });
    const reps = await findSpin(`${PULLUP} 1세트 횟수`);
    typeInto(reps, '5');
    await waitFor(async () => expect((await liveSets(repositories))[0]?.reps).toBe(5));

    typeInto(reps, '0');

    await waitFor(async () => expect((await liveSets(repositories))[0]?.reps).toBeNull());
    // 입력칸은 DB 변경이 useLiveQuery로 돌아온 뒤 다시 그려진다
    await waitFor(() => expect(reps).toHaveValue(''));
    fireEvent.click(check(`${PULLUP} 1세트`));
    expect(await screen.findByText('횟수를 1 이상 입력해 주세요')).toBeInTheDocument();
    expect((await liveSets(repositories))[0]?.isCompleted).toBe(false);
  });

  it('완료한 세트의 필수 칸은 비울 수 없다', async () => {
    const { repositories } = await setup({
      before: async (repos) => {
        await startWith(repos, PULLUP);
        const [set] = await liveSets(repos);
        await repos.sets.complete(set!.id, { reps: 12 });
      },
    });
    const reps = await findSpin(`${PULLUP} 1세트 횟수`);
    await waitFor(() => expect(reps).toHaveValue('12'));

    typeInto(reps, '0');

    expect(await screen.findByText('완료한 세트는 값을 비울 수 없어요')).toBeInTheDocument();
    expect(reps).toHaveValue('12');
    expect((await liveSets(repositories))[0]).toMatchObject({ reps: 12, isCompleted: true });
  });

  it('완료를 해제하면 미완료로 돌아간다', async () => {
    const { repositories } = await setup({
      before: async (repos) => {
        await startWith(repos, PULLUP);
        const [set] = await liveSets(repos);
        await repos.sets.complete(set!.id, { reps: 12 });
      },
    });
    await waitFor(() => expect(check(`${PULLUP} 1세트`)).toHaveAttribute('aria-checked', 'true'));

    fireEvent.click(check(`${PULLUP} 1세트`));

    await waitFor(() => expect(check(`${PULLUP} 1세트`)).toHaveAttribute('aria-checked', 'false'));
    expect((await liveSets(repositories))[0]).toMatchObject({
      isCompleted: false,
      completedAt: null,
      reps: 12,
    });
  });

  it('세트 저장에 실패하면 행에 표시되고 종료가 막힌다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { repositories } = await setup({
      repositories: (db) => {
        const sets: SetRepository = new DexieSetRepository(db);
        vi.spyOn(sets, 'complete').mockRejectedValueOnce(new Error('transaction aborted'));
        return { sets };
      },
      before: async (repos) => void (await startWith(repos, PULLUP)),
    });
    typeInto(await findSpin(`${PULLUP} 1세트 횟수`), '12');
    await waitFor(async () => expect((await liveSets(repositories))[0]?.reps).toBe(12));

    fireEvent.click(check(`${PULLUP} 1세트`));

    expect(await screen.findByText('저장 안 됨')).toBeInTheDocument();
    expect(check(`${PULLUP} 1세트`)).toHaveAttribute('aria-checked', 'false');
    expect(spin(`${PULLUP} 1세트 횟수`)).toHaveValue('12');
    await waitFor(() => expect(finishButton()).toBeDisabled());
    expect(screen.getByText('저장되지 않은 세트가 있어요. 재시도해 주세요')).toBeInTheDocument();
    expect(await screen.findByText('저장하지 못했어요')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '재시도' }));

    await waitFor(() => expect(check(`${PULLUP} 1세트`)).toHaveAttribute('aria-checked', 'true'));
    expect(screen.queryByText('저장 안 됨')).toBeNull();
    expect(finishButton()).toBeEnabled();
    expect((await liveSets(repositories))[0]).toMatchObject({ reps: 12, isCompleted: true });
  });

  it('값 변경 저장에 실패해도 입력 값은 화면에 남는다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { repositories } = await setup({
      repositories: (db) => {
        const sets: SetRepository = new DexieSetRepository(db);
        vi.spyOn(sets, 'update').mockRejectedValueOnce(new Error('transaction aborted'));
        return { sets };
      },
      before: async (repos) => void (await startWith(repos, BENCH)),
    });
    const weight = await findSpin(`${BENCH} 1세트 중량`);

    typeInto(weight, '80');

    expect(await screen.findByText('저장 안 됨')).toBeInTheDocument();
    expect(weight).toHaveValue('80');
    expect((await liveSets(repositories))[0]?.weight).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '재시도' }));
    await waitFor(async () => expect((await liveSets(repositories))[0]?.weight).toBe(80));
    expect(screen.queryByText('저장 안 됨')).toBeNull();
  });

  it('세트를 추가하면 마지막 세트 값이 복사된다', async () => {
    const { repositories } = await setup({
      before: async (repos) => {
        await startWith(repos, BENCH);
        const [set] = await liveSets(repos);
        await repos.sets.update(set!.id, { weight: 62.5, reps: 8 });
      },
    });
    await findSpin(`${BENCH} 1세트 중량`);

    fireEvent.click(screen.getByRole('button', { name: `${BENCH} 세트 추가` }));

    expect(await findSpin(`${BENCH} 2세트 중량`)).toHaveValue('62.5');
    expect(spin(`${BENCH} 2세트 횟수`)).toHaveValue('8');
    expect((await liveSets(repositories))[1]).toMatchObject({
      setOrder: 1,
      weight: 62.5,
      reps: 8,
      isCompleted: false,
    });
  });

  it('세트를 삭제하고 실행 취소하면 원래 자리로 돌아온다', async () => {
    const { repositories } = await setup({
      before: async (repos) => {
        const session = await startWith(repos, BENCH);
        const [set] = await liveSets(repos);
        await repos.sets.update(set!.id, { weight: 60, reps: 10 });
        await repos.sets.addSet(session.id, seedId(BENCH));
        await repos.sets.update((await liveSets(repos))[1]!.id, { weight: 70 });
      },
    });
    await findSpin(`${BENCH} 2세트 중량`);

    fireEvent.click(screen.getByRole('button', { name: `${BENCH} 1 세트 메뉴` }));
    fireEvent.click(screen.getByRole('menuitem', { name: '세트 삭제' }));

    await waitFor(() =>
      expect(screen.queryByRole('spinbutton', { name: `${BENCH} 2세트 중량` })).toBeNull(),
    );
    expect(spin(`${BENCH} 1세트 중량`)).toHaveValue('70');

    fireEvent.click(await screen.findByRole('button', { name: '실행 취소' }));

    await waitFor(() => expect(spin(`${BENCH} 2세트 중량`)).toHaveValue('70'));
    expect(spin(`${BENCH} 1세트 중량`)).toHaveValue('60');
    expect((await liveSets(repositories)).map((s) => s.weight)).toEqual([60, 70]);
  });

  it('블록당 20세트면 세트 추가가 비활성이다', async () => {
    await setup({
      before: async (repos) => {
        const session = await startWith(repos, PULLUP);
        for (let i = 1; i < 20; i++) await repos.sets.addSet(session.id, seedId(PULLUP));
      },
    });
    await findSpin(`${PULLUP} 20세트 횟수`);

    expect(screen.getByRole('button', { name: `${PULLUP} 세트 추가` })).toBeDisabled();
    expect(screen.getByText('세트는 20개까지 추가할 수 있어요')).toBeInTheDocument();
  });

  it('입력 보조 바의 +/-는 누르는 즉시 저장한다', async () => {
    const { repositories } = await setup({
      before: async (repos) => {
        await startWith(repos, BENCH);
        const [set] = await liveSets(repos);
        await repos.sets.update(set!.id, { weight: 60 });
      },
    });
    const weight = await findSpin(`${BENCH} 1세트 중량`);
    await waitFor(() => expect(weight).toHaveValue('60'));

    fireEvent.focus(weight);
    const bar = screen.getByRole('toolbar', { name: '입력 보조' });
    fireEvent.click(within(bar).getByRole('button', { name: `${BENCH} 1세트 중량 2.5 kg 늘리기` }));

    await waitFor(async () => expect((await liveSets(repositories))[0]?.weight).toBe(62.5));
    expect(weight).toHaveValue('62.5');

    fireEvent.click(within(bar).getByRole('button', { name: '다음' }));
    expect(spin(`${BENCH} 1세트 횟수`)).toHaveFocus();
  });
});

describe('F-WS-04 RPE 기록 (T6 5.1절)', () => {
  /** 세트 메뉴에서 RPE 입력 줄을 연다 */
  async function openRpe(label: string) {
    const [name, number] = label.split(/ (\d+)세트$/);
    fireEvent.click(await screen.findByRole('button', { name: `${name} ${number} 세트 메뉴` }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'RPE 입력' }));
    return findSpin(`${label} RPE`);
  }

  /** 완료한 벤치프레스 1세트(60kg×10)가 있는 세션. 휴식 시트가 열리지 않게 화면 밖에서 완료한다 */
  async function startCompleted(repos: AppRepositories) {
    await startWith(repos, BENCH);
    const [set] = await liveSets(repos);
    await repos.sets.complete(set!.id, { weight: 60, reps: 10 });
    await repos.sessions.setRestTimer(set!.sessionId, null);
  }

  it('RPE 입력 줄은 기본으로 접혀 있고, 메뉴에서 열면 입력칸에 포커스가 간다', async () => {
    await setup({ before: startCompleted });
    await findSpin(`${BENCH} 1세트 중량`);
    expect(screen.queryByRole('spinbutton', { name: `${BENCH} 1세트 RPE` })).not.toBeInTheDocument();

    const rpe = await openRpe(`${BENCH} 1세트`);

    await waitFor(() => expect(rpe).toHaveFocus());
  });

  it('완료한 세트에 RPE 8.5를 입력하면 저장되고 새로고침해도 행에 "RPE 8.5"가 보인다', async () => {
    const { repositories, unmount } = await setup({ before: startCompleted });

    typeInto(await openRpe(`${BENCH} 1세트`), '8.5');

    await waitFor(async () => expect((await liveSets(repositories))[0]?.rpe).toBe(8.5));
    expect((await liveSets(repositories))[0]).toMatchObject({ isCompleted: true, weight: 60 });

    unmount();
    renderAt(['/workout'], { repositories });

    const row = await screen.findByRole('listitem', { name: `${BENCH} 1세트` });
    expect(await within(row).findByText('RPE 8.5')).toBeInTheDocument();
    expect(check(`${BENCH} 1세트`)).toHaveAttribute('aria-checked', 'true');
    expect(await openRpe(`${BENCH} 1세트`)).toHaveValue('8.5');
  });

  it('미완료 세트에 RPE를 입력해도 완료되지 않는다', async () => {
    const { repositories } = await setup({
      before: async (repos) => void (await startWith(repos, BENCH)),
    });

    typeInto(await openRpe(`${BENCH} 1세트`), '7');

    await waitFor(async () => expect((await liveSets(repositories))[0]?.rpe).toBe(7));
    expect((await liveSets(repositories))[0]?.isCompleted).toBe(false);
  });

  it.each([
    ['11', 10],
    ['3', 6],
    ['8.3', 8.5],
  ])('범위·단위 밖 값 %s는 그대로 저장되지 않고 스테퍼가 %s로 맞춘다', async (typed, saved) => {
    const { repositories } = await setup({ before: startCompleted });
    const rpe = await openRpe(`${BENCH} 1세트`);

    typeInto(rpe, typed);

    await waitFor(async () => expect((await liveSets(repositories))[0]?.rpe).toBe(saved));
    await waitFor(() => expect(rpe).toHaveValue(String(saved)));
  });

  it('스테퍼 +는 0.5씩 늘려 저장한다', async () => {
    const { repositories } = await setup({
      before: async (repos) => {
        await startCompleted(repos);
        const [set] = await liveSets(repos);
        await repos.sets.update(set!.id, { rpe: 8.5 });
      },
    });
    await openRpe(`${BENCH} 1세트`);

    fireEvent.click(screen.getByRole('button', { name: `${BENCH} 1세트 RPE 0.5 늘리기` }));

    await waitFor(async () => expect((await liveSets(repositories))[0]?.rpe).toBe(9));
  });

  it('RPE 칸을 비우면 null로 저장한다', async () => {
    const { repositories } = await setup({
      before: async (repos) => {
        await startCompleted(repos);
        const [set] = await liveSets(repos);
        await repos.sets.update(set!.id, { rpe: 9 });
      },
    });
    const rpe = await openRpe(`${BENCH} 1세트`);
    await waitFor(() => expect(rpe).toHaveValue('9'));

    typeInto(rpe, '');

    await waitFor(async () => expect((await liveSets(repositories))[0]?.rpe).toBeNull());
  });
});

describe('F-WS-08 이전 기록 (T6 4.5.6절)', () => {
  /** 로컬 시각. 테스트 TZ는 Asia/Seoul */
  const local = (month: number, day: number, hour = 19) => new Date(2026, month - 1, day, hour);

  /** 시계를 고정한 저장소. 머리줄 날짜 형식(올해 여부)도 같은 시각을 기준으로 한다 */
  function clocked() {
    vi.useFakeTimers({ toFake: ['Date'], now: local(10, 7, 18) });
    const clock = createTestClock(local(10, 7, 18));
    return {
      clock,
      repositories: (db: FitnessDb) => ({
        sessions: new DexieSessionRepository(db, { clock }),
        sets: new DexieSetRepository(db, { clock }),
      }),
    };
  }

  afterEach(() => {
    vi.useRealTimers();
  });

  const row = (label: string) => screen.getByRole('listitem', { name: label });

  it.each([
    {
      name: BENCH,
      done: { weight: 57.5, reps: 8 },
      shown: '57.5 kg × 8',
      placeholders: { 중량: '57.5', 횟수: '8' },
    },
    { name: PULLUP, done: { reps: 12 }, shown: '12회', placeholders: { 횟수: '12' } },
    { name: PLANK, done: { durationSec: 90 }, shown: '01:30', placeholders: { 시간: '01:30' } },
  ])(
    '$name: 머리줄에 지난 세션 날짜, 1세트 지난 열에 $shown과 같은 값의 placeholder가 보인다',
    async ({ name, done, shown, placeholders }) => {
      const { clock, repositories } = clocked();
      await setup({
        repositories,
        before: async (repos) => {
          clock.set(local(9, 29));
          await finishedSession(repos, name, [done]);
          clock.set(local(10, 7, 18));
          await startWith(repos, name);
        },
      });

      const card = await screen.findByRole('region', { name });
      expect(await within(card).findByText('지난 기록 9월 29일 (화)')).toBeInTheDocument();
      expect(within(row(`${name} 1세트`)).getByText(shown)).toBeInTheDocument();
      for (const [field, value] of Object.entries(placeholders)) {
        const input = spin(`${name} 1세트 ${field}`);
        expect(input).toHaveValue('');
        expect(input).toHaveAttribute('placeholder', value);
      }
    },
  );

  it('지난 세션에서 60kg×10을 했으면 1세트 지난 열에 "60 kg × 10"이 보이고, 누르면 값이 채워져 저장된다', async () => {
    const { repositories } = await setup({
      before: async (repos) => {
        await finishedSession(repos, BENCH, [{ weight: 60, reps: 10 }]);
        await startWith(repos, BENCH);
      },
    });
    const previous = await screen.findByRole('button', {
      name: `${BENCH} 1세트 지난 기록 60킬로그램 10회`,
    });
    expect(previous).toHaveTextContent('60 kg × 10');

    fireEvent.click(previous);

    await waitFor(async () =>
      expect((await liveSets(repositories))[0]).toMatchObject({
        weight: 60,
        reps: 10,
        isCompleted: false,
      }),
    );
    expect(spin(`${BENCH} 1세트 중량`)).toHaveValue('60');
    expect(spin(`${BENCH} 1세트 횟수`)).toHaveValue('10');
    expect(check(`${BENCH} 1세트`)).toHaveAttribute('aria-checked', 'false');
  });

  it('이전 기록보다 세트가 많으면 남는 행의 지난 열은 "–"이고 placeholder가 없다', async () => {
    await setup({
      before: async (repos) => {
        await finishedSession(repos, BENCH, [
          { weight: 60, reps: 10 },
          { weight: 60, reps: 8 },
        ]);
        const session = await startWith(repos, BENCH);
        await repos.sets.addSet(session.id, seedId(BENCH));
        await repos.sets.addSet(session.id, seedId(BENCH));
      },
    });
    await waitFor(() =>
      expect(within(row(`${BENCH} 2세트`)).getByText('60 kg × 8')).toBeInTheDocument(),
    );

    const third = row(`${BENCH} 3세트`);
    expect(within(third).getByText('–')).toBeInTheDocument();
    expect(within(third).queryByRole('button', { name: /지난 기록/ })).toBeNull();
    expect(spin(`${BENCH} 3세트 중량`)).not.toHaveAttribute('placeholder');
    expect(spin(`${BENCH} 3세트 횟수`)).not.toHaveAttribute('placeholder');
  });

  it('처음 하는 운동은 머리줄에 "첫 기록"이 보이고 모든 지난 열이 "–"다', async () => {
    await setup({
      before: async (repos) => {
        const session = await startWith(repos, ROW);
        await repos.sets.addSet(session.id, seedId(ROW));
      },
    });

    expect(
      await within(await screen.findByRole('region', { name: ROW })).findByText('첫 기록'),
    ).toBeInTheDocument();
    for (const n of [1, 2]) {
      expect(within(row(`${ROW} ${n}세트`)).getByText('–')).toBeInTheDocument();
      expect(within(row(`${ROW} ${n}세트`)).getByText('지난 기록 없음')).toBeInTheDocument();
    }
  });

  it('삭제한 세션의 세트는 이전 기록으로 보이지 않고 그 전 세션 값이 보인다', async () => {
    const { clock, repositories } = clocked();
    const { db } = await setup({
      repositories,
      before: async (repos) => {
        clock.set(local(9, 26));
        await finishedSession(repos, BENCH, [{ weight: 55, reps: 10 }]);
        clock.set(local(9, 29));
        await finishedSession(repos, BENCH, [{ weight: 60, reps: 10 }]);
        clock.set(local(10, 7, 18));
        await startWith(repos, BENCH);
      },
    });
    const card = await screen.findByRole('region', { name: BENCH });
    expect(await within(card).findByText('지난 기록 9월 29일 (화)')).toBeInTheDocument();
    expect(within(row(`${BENCH} 1세트`)).getByText('60 kg × 10')).toBeInTheDocument();

    // 9월 29일 세션 삭제(T1 7.1절): 세션과 세트에 같은 deletedAt을 남긴다.
    const deletedAt = local(10, 7, 17).toISOString();
    const deleted = await db.workoutSessions
      .filter((s) => s.status === 'COMPLETED' && s.startedAt === local(9, 29).toISOString())
      .first();
    await db.transaction('rw', [db.workoutSessions, db.workoutSets], async () => {
      await db.workoutSessions.update(deleted!.id, { deletedAt });
      await db.workoutSets.where('sessionId').equals(deleted!.id).modify({ deletedAt });
    });

    expect(await within(card).findByText('지난 기록 9월 26일 (토)')).toBeInTheDocument();
    expect(within(row(`${BENCH} 1세트`)).getByText('55 kg × 10')).toBeInTheDocument();
    expect(within(row(`${BENCH} 1세트`)).queryByText('60 kg × 10')).toBeNull();
  });

  it('현재 세션에서 완료한 세트는 이전 기록이 되지 않는다', async () => {
    await setup({
      before: async (repos) => {
        await finishedSession(repos, BENCH, [
          { weight: 60, reps: 10 },
          { weight: 60, reps: 8 },
        ]);
        const session = await startWith(repos, BENCH);
        await repos.sets.addSet(session.id, seedId(BENCH));
        const [first] = await liveSets(repos);
        await repos.sets.complete(first!.id, { weight: 100, reps: 5 });
      },
    });

    await waitFor(() =>
      expect(within(row(`${BENCH} 2세트`)).getByText('60 kg × 8')).toBeInTheDocument(),
    );
    expect(within(row(`${BENCH} 1세트`)).getByText('60 kg × 10')).toBeInTheDocument();
  });

  it('조회에 실패하면 머리줄에 실패 문구, 지난 열 "–"가 보이고 입력은 그대로 된다 (T6 4.5.5절)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { repositories } = await setup({
      repositories: (db) => {
        const sets: SetRepository = new DexieSetRepository(db);
        vi.spyOn(sets, 'getPrevious').mockRejectedValue(new Error('disk'));
        return { sets };
      },
      before: async (repos) => void (await startWith(repos, BENCH)),
    });

    const card = await screen.findByRole('region', { name: BENCH });
    expect(await within(card).findByText('지난 기록을 불러오지 못했어요')).toBeInTheDocument();
    expect(within(row(`${BENCH} 1세트`)).getByText('–')).toBeInTheDocument();

    typeInto(spin(`${BENCH} 1세트 중량`), '60');
    await waitFor(async () => expect((await liveSets(repositories))[0]?.weight).toBe(60));
  });
});

describe('360px 터치 대상 (IA 5.6절)', () => {
  it('세트 표의 입력칸과 완료 체크가 44px 이상 터치 대상을 갖는다', async () => {
    setViewportWidth(360);
    await setup({ before: async (repos) => void (await startWith(repos, BENCH, PLANK)) });
    await findSpin(`${PLANK} 1세트 시간`);

    for (const input of screen.getAllByRole('spinbutton')) {
      expect(input).toHaveClass('min-h-11', 'min-w-11');
    }
    for (const box of screen.getAllByRole('checkbox')) expect(box).toHaveClass('touch-target');
    // 열 폭: 세트 번호·완료 2.75rem 고정, 지난 열 최소 4.5rem, 입력칸은 최소 2.75rem(44px)
    const row = screen.getByRole('listitem', { name: `${BENCH} 1세트` }).firstElementChild!;
    expect(row.className).toContain(
      'grid-cols-[2.75rem_minmax(4.5rem,1fr)_minmax(2.75rem,1fr)_minmax(2.75rem,1fr)_2.75rem]',
    );
  });
});
