import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FitnessDb } from '@/data/dexie/db';
import { DexieSessionRepository } from '@/data/dexie/sessionRepository';
import { seedExercises } from '@/data/seed/exerciseSeed';
import type { DayOfWeek, UUID, WorkoutSession } from '@/domain/types';
import type { AppRepositories } from '@/state/repositoriesContext';
import { useRestTimerStore } from '@/state/restTimerStore';
import { createTestDb } from '@/test/db';
import { AppToaster, notify } from '@/ui/components/common';
import { createTestRepositories, renderAt } from '../../testUtils';

afterEach(() => {
  act(() => notify.dismiss());
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  useRestTimerStore.getState().reset();
});

const SEED = seedExercises();
const idOf = (name: string) => SEED.find((e) => e.name === name)!.id;
/** "상체 A" 운동 5개, 4+4+4+3+3 = 18세트 */
const UPPER_A = [
  ['바벨 벤치프레스', 4],
  ['바벨 로우', 4],
  ['풀업', 4],
  ['바벨 오버헤드 프레스', 3],
  ['덤벨 숄더 프레스', 3],
] as const;

/** 로컬(KST) 시각 */
const local = (month: number, day: number, hour = 10, minute = 0, second = 0, ms = 0) =>
  new Date(2026, month - 1, day, hour, minute, second, ms);

/** 경과·날짜는 Date로만 계산한다. Date만 가짜로 두어 IndexedDB와 RTL 대기는 진짜 타이머로 돈다 */
function freeze(at: Date) {
  vi.useFakeTimers({ toFake: ['Date'], now: at });
}

async function createDb() {
  const db = createTestDb();
  const names = new Set<string>(UPPER_A.map(([name]) => name));
  await db.exercises.bulkPut(SEED.filter((e) => names.has(e.name)));
  return db;
}

async function saveRoutine(
  repos: AppRepositories,
  name: string,
  items: readonly (readonly [string, number])[] = UPPER_A,
) {
  const { routine } = await repos.routines.save(
    { name },
    items.map(([exercise, sets]) => ({
      exerciseId: idOf(exercise),
      targetSets: sets,
      targetReps: 10,
      targetWeight: null,
      targetDurationSec: null,
    })),
  );
  return routine.id;
}

async function setup(before?: (repos: AppRepositories, db: FitnessDb) => Promise<void>) {
  const db = await createDb();
  const repos = createTestRepositories(db);
  await before?.(repos, db);
  render(<AppToaster />);
  return { db, ...renderAt(['/'], { repositories: repos }) };
}

/** 목요일(4)에 "상체 A"를 배정한다 */
async function assignUpperA(repos: AppRepositories, day: DayOfWeek = 4) {
  const routineId = await saveRoutine(repos, '상체 A');
  await repos.weeklyPlans.assign(day, routineId);
  return routineId;
}

function completedSession(id: string, startedAt: Date, routineId: UUID | null): WorkoutSession {
  const at = startedAt.toISOString();
  return {
    id,
    createdAt: at,
    updatedAt: at,
    deletedAt: null,
    routineId,
    status: 'COMPLETED',
    startedAt: at,
    endedAt: at,
    note: '',
    restTimerEndsAt: null,
  };
}

const todayRegion = () => screen.findByRole('region', { name: '오늘 할 운동' });
const banner = () => screen.findByRole('region', { name: '진행 중인 운동' });
const liveSessions = (db: FitnessDb) =>
  db.workoutSessions.filter((s) => s.status === 'IN_PROGRESS' && s.deletedAt === null).toArray();

describe('S-01 홈 상태 판정과 표시 (T5 6.7절 HOME-AC)', () => {
  it('HOME-AC-01 상태 B: 오늘 루틴과 미리보기, Primary 운동 시작이 보이고 헤더는 오늘 날짜다', async () => {
    freeze(local(10, 1));
    await setup((repos) => assignUpperA(repos).then(() => undefined));

    expect(
      await screen.findByRole('heading', { level: 1, name: '오늘 10월 1일 (목)' }),
    ).toBeInTheDocument();
    const region = await todayRegion();
    const start = await within(region).findByRole('button', { name: '운동 시작' });
    expect(within(region).getByText('오늘의 루틴')).toBeInTheDocument();
    expect(within(region).getByText('상체 A')).toBeInTheDocument();
    expect(within(region).getByText('운동 5개, 18세트')).toBeInTheDocument();
    expect(within(region).getByText('바벨 벤치프레스, 바벨 로우, 풀업 외 2개')).toBeInTheDocument();
    expect(start).toBeEnabled();
    // 오늘의 운동 카드가 primary 면이고, 그 위의 시작 버튼은 카드색 버튼이다.
    expect(region.firstElementChild).toHaveClass('bg-primary');
    expect(start).toHaveClass('bg-card');
    expect(within(region).getByRole('button', { name: '빈 세션으로 시작' })).toBeEnabled();
  });

  it('HOME-AC-02 운동 시작: 루틴 세션과 targetSets개의 미완료 세트를 만들고 /workout으로 간다', async () => {
    freeze(local(10, 1));
    let routineId = '';
    const { db, router } = await setup(async (repos) => {
      routineId = await assignUpperA(repos);
    });

    fireEvent.click(await within(await todayRegion()).findByRole('button', { name: '운동 시작' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/workout'));
    const [session] = await liveSessions(db);
    expect(session).toMatchObject({ routineId, status: 'IN_PROGRESS' });
    const sets = await db.workoutSets.where('sessionId').equals(session!.id).toArray();
    expect(sets).toHaveLength(18);
    expect(sets.every((set) => !set.isCompleted)).toBe(true);
  });

  it('HOME-AC-03 상태 A: 배너에 경과 mm:ss와 완료 세트 수가 보이고 시작 버튼은 비활성 + 사유', async () => {
    freeze(local(10, 1));
    await setup(async (repos) => {
      const routineId = await assignUpperA(repos);
      vi.setSystemTime(local(10, 1, 9, 27, 50));
      const session = await repos.sessions.start({ routineId });
      const detail = await repos.sessions.getDetail(session.id);
      for (const set of detail!.sets.slice(0, 8)) {
        await repos.sets.update(set.id, { weight: 40, reps: 10 });
        await repos.sets.complete(set.id);
      }
      vi.setSystemTime(local(10, 1));
    });

    const region = await banner();
    expect(within(region).getByText('상체 A')).toBeInTheDocument();
    expect(within(region).getByText('경과 32:10')).toBeInTheDocument();
    expect(within(region).getByText('완료 8 / 18세트')).toBeInTheDocument();
    expect(within(region).getByRole('button', { name: '이어하기' })).toBeEnabled();
    expect(within(region).getByRole('button', { name: '세션 취소' })).toBeEnabled();

    const today = await todayRegion();
    const start = await within(today).findByRole('button', { name: '운동 시작' });
    const empty = within(today).getByRole('button', { name: '빈 세션으로 시작' });
    expect(start).toBeDisabled();
    expect(empty).toBeDisabled();
    expect(start).toHaveAccessibleDescription('진행 중인 운동이 있어요');
    expect(empty).toHaveAccessibleDescription('진행 중인 운동이 있어요');
    expect(within(today).getAllByText('진행 중인 운동이 있어요')).toHaveLength(1);
  });

  it('HOME-AC-04 이어하기: 새 세션 없이 /workout으로 간다', async () => {
    freeze(local(10, 1));
    const { db, router } = await setup(async (repos) => {
      await repos.sessions.start({ routineId: await assignUpperA(repos) });
    });

    fireEvent.click(within(await banner()).getByRole('button', { name: '이어하기' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/workout'));
    expect(await liveSessions(db)).toHaveLength(1);
  });

  it('HOME-AC-05 세션 취소: 세션·세트를 지우고 시작 버튼이 다시 활성, 실행 취소로 되살린다', async () => {
    freeze(local(10, 1));
    const { db } = await setup(async (repos) => {
      await repos.sessions.start({ routineId: await assignUpperA(repos) });
    });

    fireEvent.click(within(await banner()).getByRole('button', { name: '세션 취소' }));
    const dialog = await screen.findByRole('alertdialog', { name: '진행 중인 운동을 취소할까요?' });
    expect(dialog).toHaveAccessibleDescription('이 세션의 기록이 모두 삭제돼요.');
    fireEvent.click(within(dialog).getByRole('button', { name: '세션 삭제' }));

    expect(await screen.findByText('세션을 삭제했어요')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('region', { name: '진행 중인 운동' })).not.toBeInTheDocument(),
    );
    expect(await liveSessions(db)).toHaveLength(0);
    expect(await db.workoutSets.filter((s) => s.deletedAt === null).count()).toBe(0);
    const today = await todayRegion();
    await waitFor(() =>
      expect(within(today).getByRole('button', { name: '운동 시작' })).toBeEnabled(),
    );

    fireEvent.click(screen.getByRole('button', { name: '실행 취소' }));
    expect(await banner()).toBeInTheDocument();
    expect(await liveSessions(db)).toHaveLength(1);
    expect(await db.workoutSets.filter((s) => s.deletedAt === null).count()).toBe(18);
  });

  it('HOME-AC-06 상태 C 휴식일: 다음 운동과 주간 계획 보기, 빈 세션 시작이 있고 운동 시작은 없다', async () => {
    freeze(local(9, 30));
    const { router } = await setup((repos) => assignUpperA(repos).then(() => undefined));

    const region = await todayRegion();
    expect(await within(region).findByText('오늘은 휴식일이에요')).toBeInTheDocument();
    expect(within(region).getByText('다음 운동: 10월 1일 (목) 상체 A')).toBeInTheDocument();
    expect(within(region).getByRole('button', { name: '빈 세션으로 시작' })).toBeEnabled();
    expect(within(region).queryByRole('button', { name: '운동 시작' })).not.toBeInTheDocument();

    fireEvent.click(within(region).getByRole('button', { name: '주간 계획 보기' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/routines/plan'));
  });

  it("HOME-AC-07 상태 C' 주간 계획 미설정: 안내 문구와 주간 계획 보기, 다음 운동 줄 없음", async () => {
    freeze(local(10, 1));
    await setup(async (repos) => {
      await saveRoutine(repos, '상체 A');
      await saveRoutine(repos, '하체 A');
    });

    const region = await todayRegion();
    expect(await within(region).findByText('오늘 배정된 루틴이 없어요')).toBeInTheDocument();
    expect(within(region).getByText('주간 계획에서 요일별 루틴을 정해 보세요')).toBeInTheDocument();
    expect(within(region).getByRole('button', { name: '주간 계획 보기' })).toBeInTheDocument();
    expect(within(region).queryByText(/다음 운동/)).not.toBeInTheDocument();
  });

  it('HOME-AC-08 상태 D 루틴 없음: Primary 루틴 만들기 → /routines/new', async () => {
    freeze(local(10, 1));
    const { router } = await setup();

    const region = await todayRegion();
    expect(await within(region).findByText('아직 루틴이 없어요')).toBeInTheDocument();
    const create = within(region).getByRole('button', { name: '루틴 만들기' });
    expect(create).toHaveClass('bg-primary');
    expect(within(region).getByRole('button', { name: '빈 세션으로 시작' })).toBeEnabled();

    fireEvent.click(create);
    await waitFor(() => expect(router.state.location.pathname).toBe('/routines/new'));
  });

  it('상태 A + D: 루틴 만들기는 활성이지만 Primary가 아닌 일반 버튼이다 (T5 6.3.2절)', async () => {
    freeze(local(10, 1));
    await setup(async (repos) => {
      await repos.sessions.start({ routineId: null });
    });

    const region = await todayRegion();
    const create = await within(region).findByRole('button', { name: '루틴 만들기' });
    expect(create).toBeEnabled();
    expect(create).not.toHaveClass('bg-primary');
    expect(within(region).getByRole('button', { name: '빈 세션으로 시작' })).toBeDisabled();
  });

  it('HOME-AC-09 빈 세션 시작: 세트 0개인 빈 세션을 만들고 /workout으로 간다', async () => {
    freeze(local(10, 1));
    const { db, router } = await setup();

    fireEvent.click(
      await within(await todayRegion()).findByRole('button', { name: '빈 세션으로 시작' }),
    );

    await waitFor(() => expect(router.state.location.pathname).toBe('/workout'));
    const [session] = await liveSessions(db);
    expect(session).toMatchObject({ routineId: null, status: 'IN_PROGRESS' });
    expect(await db.workoutSets.where('sessionId').equals(session!.id).count()).toBe(0);
  });

  it('HOME-AC-10 다른 탭에서 시작한 세션이 있으면 운동 시작은 다이얼로그를 띄우고, 닫으면 상태 A가 된다', async () => {
    freeze(local(10, 1));
    const db = await createDb();
    const real = new DexieSessionRepository(db);
    // 다른 탭이 세션을 시작한 것을 아직 모르는 화면. 시작을 누른 뒤부터는 DB 값을 본다.
    let stale = true;
    const tab = Object.assign(Object.create(real) as DexieSessionRepository, {
      // 세션 표는 읽어서 구독은 하되, 갱신 전 화면처럼 없음으로 답한다
      getInProgress: () => (stale ? real.getInProgress().then(() => null) : real.getInProgress()),
      start: (input: Parameters<typeof real.start>[0]) => {
        stale = false;
        return real.start(input);
      },
    });
    const repos = createTestRepositories(db, { sessions: tab });
    const routineId = await assignUpperA(repos);
    renderAt(['/'], { repositories: repos });
    const start = await within(await todayRegion()).findByRole('button', { name: '운동 시작' });

    await real.start({ routineId });
    fireEvent.click(start);

    const dialog = await screen.findByRole('alertdialog', { name: '진행 중인 운동이 있어요' });
    expect(await liveSessions(db)).toHaveLength(1);
    fireEvent.click(within(dialog).getByRole('button', { name: '닫기' }));

    // 세션 표가 다시 바뀌면 useLiveQuery가 다시 조회해 상태 A가 된다.
    await db.workoutSessions.toCollection().modify({ note: '메모' });
    expect(await banner()).toBeInTheDocument();
  });

  it('HOME-AC-11 자정이 지나면 새로 고침 없이 헤더와 오늘 루틴이 바뀐다', async () => {
    freeze(local(9, 30, 23, 59, 59, 700));
    await setup((repos) => assignUpperA(repos).then(() => undefined));
    expect(
      await screen.findByRole('heading', { level: 1, name: '오늘 9월 30일 (수)' }),
    ).toBeInTheDocument();
    expect(await within(await todayRegion()).findByText('오늘은 휴식일이에요')).toBeInTheDocument();

    vi.setSystemTime(local(10, 1, 0, 0, 0, 100));

    expect(
      await screen.findByRole('heading', { level: 1, name: '오늘 10월 1일 (목)' }),
    ).toBeInTheDocument();
    expect(
      await within(await todayRegion()).findByRole('button', { name: '운동 시작' }),
    ).toBeEnabled();
  });

  it('앱 복귀 때도 오늘 날짜를 다시 계산한다 (T5 6.6절)', async () => {
    freeze(local(9, 30, 22));
    const { lifecycle } = await setup((repos) => assignUpperA(repos).then(() => undefined));
    await screen.findByRole('heading', { level: 1, name: '오늘 9월 30일 (수)' });

    vi.setSystemTime(local(10, 1, 7));
    await act(() => lifecycle.handleForeground());

    expect(
      await screen.findByRole('heading', { level: 1, name: '오늘 10월 1일 (목)' }),
    ).toBeInTheDocument();
  });

  it('HOME-AC-12 운동 0개 루틴: 안내, 비활성 운동 시작 + 사유, 루틴 편집 버튼', async () => {
    freeze(local(10, 1));
    let routineId = '';
    const { router } = await setup(async (repos, db) => {
      routineId = await assignUpperA(repos);
      await db.routineExercises.toCollection().modify({ deletedAt: new Date().toISOString() });
    });

    const region = await todayRegion();
    const start = await within(region).findByRole('button', { name: '운동 시작' });
    expect(start).toBeDisabled();
    expect(start).toHaveAccessibleDescription('루틴에 운동이 없어요');
    expect(within(region).getByText('운동 0개')).toBeInTheDocument();

    fireEvent.click(within(region).getByRole('button', { name: '루틴 편집' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/routines/${routineId}/edit`));
  });

  it('HOME-AC-13 오늘 이미 완료: 오늘 완료 표시와 일반 버튼 한 번 더 운동하기', async () => {
    freeze(local(10, 1, 20));
    await setup(async (repos, db) => {
      const routineId = await assignUpperA(repos);
      await db.workoutSessions.add(
        completedSession('0192d000-0000-7000-8000-000000000001', local(10, 1, 9), routineId),
      );
    });

    const region = await todayRegion();
    const again = await within(region).findByRole('button', { name: '한 번 더 운동하기' });
    expect(again).toBeEnabled();
    expect(again).not.toHaveClass('bg-primary');
    expect(within(region).getByText('오늘 완료')).toBeInTheDocument();
    expect(within(region).queryByRole('button', { name: '운동 시작' })).not.toBeInTheDocument();
  });

  it('어제 완료한 세션은 오늘 완료로 치지 않는다', async () => {
    freeze(local(10, 1, 20));
    await setup(async (repos, db) => {
      const routineId = await assignUpperA(repos);
      await db.workoutSessions.add(
        completedSession('0192d000-0000-7000-8000-000000000002', local(9, 30, 23, 30), routineId),
      );
    });

    const region = await todayRegion();
    expect(await within(region).findByRole('button', { name: '운동 시작' })).toBeEnabled();
    expect(within(region).queryByText('오늘 완료')).not.toBeInTheDocument();
  });

  it('루틴 이름을 누르면 S-06 편집으로 간다', async () => {
    freeze(local(10, 1));
    let routineId = '';
    const { router } = await setup(async (repos) => {
      routineId = await assignUpperA(repos);
    });

    fireEvent.click(
      await within(await todayRegion()).findByRole('button', { name: /^상체 A.*, 루틴 편집$/ }),
    );
    await waitFor(() => expect(router.state.location.pathname).toBe(`/routines/${routineId}/edit`));
  });
});

describe('S-01 최근 체중·이번 주 블록 (T5 6.3.1절)', () => {
  it("최근 체중은 '72.4 kg (10월 1일)' 형식이고, 체중 입력은 /body/new?from=home으로 간다", async () => {
    freeze(local(10, 7));
    const { router } = await setup(async (repos) => {
      const input = { bodyFatPercent: null, skeletalMuscleKg: null, note: '' };
      await repos.bodyMeasurements.save({ ...input, measuredOn: '2026-09-28', weightKg: 73 });
      await repos.bodyMeasurements.save({ ...input, measuredOn: '2026-10-01', weightKg: 72.4 });
    });

    const region = await screen.findByRole('region', { name: '최근 체중' });
    expect(await within(region).findByText('72.4 kg (10월 1일)')).toBeInTheDocument();

    fireEvent.click(within(region).getByRole('button', { name: '체중 입력' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/body/new'));
    expect(router.state.location.search).toBe('?from=home');
  });

  it('측정 기록이 없으면 안내 문구를 보인다', async () => {
    freeze(local(10, 1));
    await setup();

    const region = await screen.findByRole('region', { name: '최근 체중' });
    expect(await within(region).findByText('측정 기록이 없어요')).toBeInTheDocument();
  });

  it('이번 주 블록의 주간 계획 보기는 S-07로 간다', async () => {
    freeze(local(10, 1));
    const { router } = await setup();

    const region = await screen.findByRole('region', { name: '이번 주' });
    fireEvent.click(within(region).getByRole('button', { name: '주간 계획 보기' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/routines/plan'));
  });
});

describe('S-01 로딩·오류 (T5 6.6절, T6 4.7.5절)', () => {
  it('첫 렌더에서 시작 버튼이 활성으로 그려졌다가 비활성으로 바뀌지 않는다', async () => {
    freeze(local(10, 1));
    const db = await createDb();
    const repos = createTestRepositories(db);
    await repos.sessions.start({ routineId: await assignUpperA(repos) });

    // 화면이 바뀔 때마다 시작 버튼이 활성으로 보인 적이 있는지 기록한다.
    const enabledSeen: string[] = [];
    const check = () => {
      for (const button of document.querySelectorAll('button')) {
        const name = button.textContent?.trim() ?? '';
        if ((name === '운동 시작' || name === '빈 세션으로 시작') && !button.disabled) {
          enabledSeen.push(name);
        }
      }
    };
    const observer = new MutationObserver(check);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true });
    try {
      renderAt(['/'], { repositories: repos });
      check();
      const start = await within(await todayRegion()).findByRole('button', { name: '운동 시작' });
      expect(start).toBeDisabled();
    } finally {
      observer.disconnect();
    }
    expect(enabledSeen).toEqual([]);
  });

  it('진행 중 세션 조회가 실패하면 오류 상태와 다시 시도를 보이고 시작 버튼을 막는다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    freeze(local(10, 1));
    const db = await createDb();
    const sessions = new DexieSessionRepository(db);
    const lookup = vi
      .spyOn(sessions, 'getInProgress')
      .mockRejectedValueOnce(new Error('조회 실패'));
    const repos = createTestRepositories(db, { sessions });
    await assignUpperA(repos);
    renderAt(['/'], { repositories: repos });

    expect(await screen.findByText('불러오지 못했어요')).toBeInTheDocument();
    const start = await within(await todayRegion()).findByRole('button', { name: '운동 시작' });
    expect(start).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    await waitFor(() => expect(start).toBeEnabled());
    expect(screen.queryByText('불러오지 못했어요')).not.toBeInTheDocument();
    expect(lookup).toHaveBeenCalled();
  });

  it('오늘 블록 조회가 실패하면 그 블록만 오류 상태가 되고 다른 블록은 그대로다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    freeze(local(10, 1));
    const db = await createDb();
    const repos = createTestRepositories(db);
    // 블록 ③도 루틴 목록을 읽으므로 횟수가 아니라 `다시 시도` 전까지 실패시킨다.
    let failing = true;
    const list = repos.routines.list.bind(repos.routines);
    vi.spyOn(repos.routines, 'list').mockImplementation(() =>
      failing ? Promise.reject(new Error('조회 실패')) : list(),
    );
    renderAt(['/'], { repositories: repos });

    const region = await todayRegion();
    expect(await within(region).findByText('불러오지 못했어요')).toBeInTheDocument();
    expect(
      await within(await screen.findByRole('region', { name: '최근 체중' })).findByText(
        '측정 기록이 없어요',
      ),
    ).toBeInTheDocument();

    failing = false;
    fireEvent.click(within(region).getByRole('button', { name: '다시 시도' }));
    expect(await within(region).findByText('아직 루틴이 없어요')).toBeInTheDocument();
  });
});

describe('S-01 블록 ③ 이번 주 완료 현황 (T5 7.2절, F-RT-05)', () => {
  const weekRegion = () => screen.findByRole('region', { name: '이번 주' });
  const weekDays = async () =>
    within(
      await within(await weekRegion()).findByRole('list', { name: '이번 주 요일별 완료 현황' }),
    ).getAllByRole('listitem');

  /** 월·화·목·토 배정, 월·화 완료 (T5 7.2절 예시) */
  async function exampleWeek(repos: AppRepositories, db: FitnessDb) {
    const upper = await saveRoutine(repos, '상체 A');
    const lower = await saveRoutine(repos, '하체 A', UPPER_A.slice(0, 2));
    await repos.weeklyPlans.assign(1, upper);
    await repos.weeklyPlans.assign(2, lower);
    await repos.weeklyPlans.assign(4, upper);
    await repos.weeklyPlans.assign(6, lower);
    await db.workoutSessions.bulkAdd([
      completedSession('0192d000-0000-7000-8000-000000000101', local(9, 28, 19), upper),
      completedSession('0192d000-0000-7000-8000-000000000102', local(9, 29, 19), lower),
    ]);
  }

  it('예시 데이터: `2/4 완료`와 월·화 완료, 목 오늘, 토 예정, 나머지 휴식', async () => {
    freeze(local(10, 1));
    await setup(exampleWeek);

    expect(await within(await weekRegion()).findByText('2/4 완료')).toBeInTheDocument();
    const days = await weekDays();
    expect(days.map((d) => d.textContent)).toEqual([
      '월완료',
      '화완료',
      '수휴식',
      '목오늘',
      '금휴식',
      '토예정',
      '일휴식',
    ]);
    expect(days[3]).toHaveAttribute('aria-current', 'date');
  });

  it('오늘이 금요일이고 목요일을 하지 않았으면 목요일은 놓침', async () => {
    freeze(local(10, 2));
    await setup(exampleWeek);

    const days = await weekDays();
    expect(days[3]).toHaveTextContent('목놓침');
    expect(within(await weekRegion()).getByText('2/4 완료')).toBeInTheDocument();
  });

  it('지난주 미완료 요일은 이번 주 현황에 들어가지 않는다', async () => {
    freeze(local(10, 5));
    await setup(exampleWeek);

    // 10/5(월)부터 새 주: 지난주 목·토 미완료는 보이지 않고 이번 주 월은 오늘이다.
    expect(await within(await weekRegion()).findByText('0/4 완료')).toBeInTheDocument();
    const days = await weekDays();
    expect(days.map((d) => d.textContent)).toEqual([
      '월오늘',
      '화예정',
      '수휴식',
      '목예정',
      '금휴식',
      '토예정',
      '일휴식',
    ]);
    expect(screen.queryByText('놓침')).not.toBeInTheDocument();
  });

  it('HOME-AC-13 오늘 완료한 목요일은 완료로 보인다', async () => {
    freeze(local(10, 1, 20));
    await setup(async (repos, db) => {
      const routineId = await assignUpperA(repos);
      await db.workoutSessions.add(
        completedSession('0192d000-0000-7000-8000-000000000103', local(10, 1, 9), routineId),
      );
    });

    expect(await within(await weekRegion()).findByText('1/1 완료')).toBeInTheDocument();
    expect((await weekDays())[3]).toHaveTextContent('목완료');
  });

  it('배정이 없으면 `운동 N회`, 운동하지 않았으면 요일 줄을 숨긴다', async () => {
    freeze(local(10, 1));
    await setup(async (repos) => {
      await saveRoutine(repos, '상체 A');
    });

    const region = await weekRegion();
    expect(await within(region).findByText('운동 0회')).toBeInTheDocument();
    expect(within(region).queryByRole('list')).not.toBeInTheDocument();
  });
});
