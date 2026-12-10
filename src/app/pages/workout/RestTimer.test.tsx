import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FitnessDb } from '@/data/dexie/db';
import { DexieSettingsRepository } from '@/data/dexie/settingsRepository';
import { seedExercises } from '@/data/seed/exerciseSeed';
import { REST_ALERT_VIBRATE_MS } from '@/domain/platform/restTimerNotifier';
import type { AppRepositories } from '@/state/repositoriesContext';
import { useRestTimerStore } from '@/state/restTimerStore';
import { TEST_NOW } from '@/test/clock';
import { createTestDb } from '@/test/db';
import { AppToaster, notify } from '@/ui/components/common';
import { createTestRepositories, renderAt } from '../../testUtils';

// 남은 시간은 Date로만 계산한다. Date를 가짜로 두고 옮긴 뒤, 250ms 화면 갱신 한 번을 기다린다.
// setTimeout·setInterval은 진짜로 두어 IndexedDB(fake-indexeddb)와 RTL 대기가 그대로 동작한다.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(TEST_NOW) });
});

afterEach(() => {
  act(() => notify.dismiss());
  // 화면을 먼저 내려야 진짜 시계로 돌아간 뒤 남은 타이머가 종료로 처리되어 표시 상태에 남지 않는다.
  cleanup();
  vi.useRealTimers();
  useRestTimerStore.getState().reset();
});

const SEED = seedExercises();
const BENCH = '바벨 벤치프레스';
const PULLUP = '풀업';
const seedId = (name: string) => SEED.find((e) => e.name === name)!.id;

/** 가짜 시계를 `ms`만큼 옮기고 화면이 다시 계산될 때까지 기다린다 */
async function advance(ms: number) {
  vi.setSystemTime(Date.now() + ms);
  await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
}

async function setup(before?: (repos: AppRepositories, db: FitnessDb) => Promise<void>) {
  const db = createTestDb();
  await db.exercises.bulkPut(SEED.filter((e) => [BENCH, PULLUP].includes(e.name)));
  const repos = createTestRepositories(db);
  await before?.(repos, db);
  render(<AppToaster />);
  const view = renderAt(['/', '/workout'], { repositories: repos });
  return { ...view, db, repositories: repos };
}

/** 벤치프레스 2세트(60kg×10)와 풀업 1세트(10회)가 있는 빈 세션 */
async function startSession(repos: AppRepositories) {
  const session = await repos.sessions.start({ routineId: null });
  await repos.sessions.addExercises(session.id, [seedId(BENCH), seedId(PULLUP)]);
  await repos.sets.addSet(session.id, seedId(BENCH));
  const { sets } = (await repos.sessions.getDetail(session.id))!;
  for (const set of sets) {
    const bench = set.exerciseId === seedId(BENCH);
    await repos.sets.update(set.id, bench ? { weight: 60, reps: 10 } : { reps: 10 });
  }
  return session;
}

const endsAt = async (repos: AppRepositories) =>
  (await repos.sessions.getInProgress())!.session.restTimerEndsAt;

const sheet = () => screen.queryByRole('dialog', { name: '휴식' });
const findSheet = () => screen.findByRole('dialog', { name: '휴식' });
const headerRest = () => screen.queryByRole('button', { name: /^휴식 \d{2}:\d{2}$/ });

async function complete(label: string) {
  fireEvent.click(await screen.findByRole('checkbox', { name: `${label} 완료` }));
  await waitFor(() =>
    expect(screen.getByRole('checkbox', { name: `${label} 완료`, hidden: true })).toHaveAttribute(
      'aria-checked',
      'true',
    ),
  );
}

describe('F-WS-06 휴식 타이머 (T6 4.4.7절)', () => {
  it('세트를 완료하면 restTimerEndsAt이 +90초로 저장되고 시트가 열려 01:30부터 줄어든다', async () => {
    const { repositories } = await setup((repos) => startSession(repos).then(() => undefined));

    await complete(`${BENCH} 1세트`);

    expect(await endsAt(repositories)).toBe(new Date(Date.parse(TEST_NOW) + 90_000).toISOString());
    const dialog = await findSheet();
    expect(within(dialog).getByText('01:30')).toHaveAttribute('aria-live', 'off');
    expect(within(dialog).getByText(`다음: ${BENCH} 2세트`)).toBeInTheDocument();

    await advance(1000);
    expect(within(dialog).getByText('01:29')).toBeInTheDocument();
    await advance(29_000);
    expect(within(dialog).getByText('01:00')).toBeInTheDocument();
  });

  it('다른 세트를 완료하면 새 완료 시각 + 90초로 다시 시작한다', async () => {
    const { repositories } = await setup((repos) => startSession(repos).then(() => undefined));
    await complete(`${BENCH} 1세트`);
    await findSheet();
    await advance(50_000);
    expect(within(sheet()!).getByText('00:40')).toBeInTheDocument();

    fireEvent.click(within(sheet()!).getByRole('button', { name: '닫기' }));
    await waitFor(() => expect(sheet()).not.toBeInTheDocument());
    await complete(`${BENCH} 2세트`);

    const dialog = await findSheet();
    expect(within(dialog).getByText('01:30')).toBeInTheDocument();
    expect(await endsAt(repositories)).toBe(new Date(Date.now() + 90_000).toISOString());
    expect(within(dialog).getByText(`다음: ${PULLUP} 1세트`)).toBeInTheDocument();
  });

  it('시트를 닫아도 타이머는 돌고 헤더에 남은 시간이 보이며, 다시 열면 종료 예정 시각 기준으로 맞다', async () => {
    await setup((repos) => startSession(repos).then(() => undefined));
    await complete(`${BENCH} 1세트`);
    await findSheet();

    fireEvent.click(within(sheet()!).getByRole('button', { name: '닫기' }));
    await waitFor(() => expect(sheet()).not.toBeInTheDocument());
    expect(headerRest()).toHaveTextContent('휴식 01:30');

    await advance(20_000);
    expect(headerRest()).toHaveTextContent('휴식 01:10');

    fireEvent.click(headerRest()!);
    const dialog = await findSheet();
    expect(within(dialog).getByText('01:10')).toBeInTheDocument();
    // 시트가 열려 있으면 헤더 휴식 표시는 숨긴다(T6 3.1절 #2).
    expect(headerRest()).not.toBeInTheDocument();
  });

  it('새로고침해도 남은 시간이 종료 예정 시각 기준으로 맞다', async () => {
    const { repositories, unmount } = await setup((repos) =>
      startSession(repos).then(() => undefined),
    );
    await complete(`${BENCH} 1세트`);
    await findSheet();
    await advance(30_000);

    // 새로고침: 화면과 표시 상태(Zustand)를 버리고 같은 DB로 다시 그린다.
    unmount();
    act(() => useRestTimerStore.getState().reset());
    await advance(15_000);
    renderAt(['/workout'], { repositories });

    await waitFor(() => expect(headerRest()).toHaveTextContent('휴식 00:45'));
    fireEvent.click(headerRest()!);
    expect(within(await findSheet()).getByText('00:45')).toBeInTheDocument();
  });

  it('화면에 있을 때 0초가 되면 진동·알림음과 "휴식이 끝났어요"를 한 번 내고 restTimerEndsAt을 null로 저장한다', async () => {
    const { repositories, platform } = await setup((repos) =>
      startSession(repos).then(() => undefined),
    );
    await complete(`${BENCH} 1세트`);
    const dialog = await findSheet();
    await advance(89_000);
    expect(within(dialog).getByText('00:01')).toBeInTheDocument();
    expect(platform.haptics.vibrations).toEqual([]);

    await advance(1000);

    expect(within(dialog).getByText('00:00')).toBeInTheDocument();
    expect(within(dialog).getByText('휴식이 끝났어요')).toHaveAttribute('aria-live', 'assertive');
    await waitFor(() => expect(platform.sound.played).toBe(1));
    expect(platform.haptics.vibrations).toEqual([REST_ALERT_VIBRATE_MS]);
    await waitFor(async () => expect(await endsAt(repositories)).toBeNull());

    // 한 번만 울리고, 5초 동안 아무것도 하지 않으면 시트가 닫힌다.
    await advance(4000);
    expect(sheet()).toBeInTheDocument();
    await advance(1000);
    await waitFor(() => expect(sheet()).not.toBeInTheDocument());
    expect(platform.sound.played).toBe(1);
    expect(platform.haptics.vibrations).toHaveLength(1);
    expect(headerRest()).not.toBeInTheDocument();
  });

  it('종료 화면에서 다음 세트로를 누르면 시트가 닫히고 다음 미완료 세트로 포커스가 간다', async () => {
    await setup((repos) => startSession(repos).then(() => undefined));
    await complete(`${BENCH} 1세트`);
    await findSheet();
    await advance(90_000);

    fireEvent.click(await within(sheet()!).findByRole('button', { name: '다음 세트로' }));

    await waitFor(() => expect(sheet()).not.toBeInTheDocument());
    const row = screen.getByRole('listitem', { name: `${BENCH} 2세트` });
    await waitFor(() => expect(row).toContainElement(document.activeElement as HTMLElement));
  });

  it('시트가 닫혀 있을 때 0초가 되면 시트를 열지 않고 헤더에 "휴식 끝"을 3초 보여 준다', async () => {
    const { repositories, platform } = await setup((repos) =>
      startSession(repos).then(() => undefined),
    );
    await complete(`${BENCH} 1세트`);
    fireEvent.click(within(await findSheet()).getByRole('button', { name: '닫기' }));
    await waitFor(() => expect(sheet()).not.toBeInTheDocument());

    await advance(90_000);

    expect(screen.getByRole('status')).toHaveTextContent('휴식 끝');
    expect(sheet()).not.toBeInTheDocument();
    await waitFor(() => expect(platform.sound.played).toBe(1));
    expect(platform.haptics.vibrations).toEqual([REST_ALERT_VIBRATE_MS]);
    await waitFor(async () => expect(await endsAt(repositories)).toBeNull());

    await advance(3000);
    expect(screen.queryByText('휴식 끝')).not.toBeInTheDocument();
  });

  it('건너뛰기를 누르면 restTimerEndsAt이 null이 되고 시트와 헤더 휴식 표시가 사라진다 (T6 5.2절)', async () => {
    const { repositories, platform } = await setup((repos) =>
      startSession(repos).then(() => undefined),
    );
    await complete(`${BENCH} 1세트`);
    await findSheet();

    fireEvent.click(within(sheet()!).getByRole('button', { name: '건너뛰기' }));

    await waitFor(() => expect(sheet()).not.toBeInTheDocument());
    await waitFor(async () => expect(await endsAt(repositories)).toBeNull());
    expect(headerRest()).not.toBeInTheDocument();
    await advance(90_000);
    expect(platform.sound.played).toBe(0);
    expect(platform.haptics.vibrations).toEqual([]);
  });

  it('남은 01:00에서 +15초를 누르면 restTimerEndsAt이 15초 늦춰지고 01:15가 보인다 (T6 5.2절)', async () => {
    const { repositories } = await setup((repos) => startSession(repos).then(() => undefined));
    await complete(`${BENCH} 1세트`);
    const dialog = await findSheet();
    await advance(30_000);
    expect(within(dialog).getByText('01:00')).toBeInTheDocument();
    const before = (await endsAt(repositories))!;

    fireEvent.click(within(dialog).getByRole('button', { name: '+15초' }));

    await waitFor(async () =>
      expect(await endsAt(repositories)).toBe(new Date(Date.parse(before) + 15_000).toISOString()),
    );
    await waitFor(() => expect(within(dialog).getByText('01:15')).toBeInTheDocument());

    fireEvent.click(within(dialog).getByRole('button', { name: '-15초' }));
    await waitFor(async () => expect(await endsAt(repositories)).toBe(before));
    await waitFor(() => expect(within(dialog).getByText('01:00')).toBeInTheDocument());
  });

  it('저장이 화면에 반영되기 전에 +15초를 두 번 눌러도 30초가 늘어난다', async () => {
    const { repositories } = await setup((repos) => startSession(repos).then(() => undefined));
    await complete(`${BENCH} 1세트`);
    const dialog = await findSheet();
    const before = (await endsAt(repositories))!;

    const plus = within(dialog).getByRole('button', { name: '+15초' });
    fireEvent.click(plus);
    fireEvent.click(plus);

    await waitFor(async () =>
      expect(await endsAt(repositories)).toBe(new Date(Date.parse(before) + 30_000).toISOString()),
    );
    await waitFor(() => expect(within(dialog).getByText('02:00')).toBeInTheDocument());
  });

  it('남은 시간은 3600초를 넘지 않는다', async () => {
    const { repositories } = await setup(async (repos) => {
      const session = await startSession(repos);
      await repos.sessions.setRestTimer(session.id, new Date(Date.now() + 3590_000).toISOString());
    });
    fireEvent.click(await screen.findByRole('button', { name: /^휴식 / }));
    const dialog = await findSheet();
    expect(within(dialog).getByText('59:50')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: '+15초' }));

    await waitFor(async () =>
      expect(await endsAt(repositories)).toBe(new Date(Date.now() + 3600_000).toISOString()),
    );
    await waitFor(() => expect(within(dialog).getByText('1:00:00')).toBeInTheDocument());
  });

  it('남은 10초에서 -15초를 누르면 소리 없이 바로 종료하고 restTimerEndsAt을 null로 저장한다 (T6 5.2절)', async () => {
    const { repositories, platform } = await setup((repos) =>
      startSession(repos).then(() => undefined),
    );
    await complete(`${BENCH} 1세트`);
    const dialog = await findSheet();
    await advance(80_000);
    expect(within(dialog).getByText('00:10')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: '-15초' }));

    await waitFor(() => expect(sheet()).not.toBeInTheDocument());
    await waitFor(async () => expect(await endsAt(repositories)).toBeNull());
    expect(screen.getByRole('status')).toHaveTextContent('휴식 끝');
    expect(headerRest()).not.toBeInTheDocument();
    await advance(10_000);
    expect(platform.sound.played).toBe(0);
    expect(platform.haptics.vibrations).toEqual([]);
  });

  it('백그라운드에 있는 동안 끝났으면 복귀 때 소리 없이 정리하고 "휴식 끝"을 보여 준다 (T6 4.4.4절 웹)', async () => {
    const { repositories, platform, lifecycle } = await setup((repos) =>
      startSession(repos).then(() => undefined),
    );
    await complete(`${BENCH} 1세트`);
    await findSheet();
    await advance(30_000);

    const target = await endsAt(repositories);
    act(() => platform.appState.emitBackground());
    // 알림 예약은 RestTimerNotifier에 맡긴다. 웹 구현은 아무 일도 하지 않고, 가짜 Platform은 기록만 한다(T6 AN-1).
    await waitFor(() =>
      expect(platform.notifications.scheduled).toMatchObject([
        { at: new Date(target!), title: '휴식이 끝났어요', body: `다음 세트: ${BENCH} 2세트` },
      ]),
    );
    await advance(90_000);
    expect(platform.sound.played).toBe(0);

    await act(() => lifecycle.handleForeground());

    expect(platform.notifications.scheduled).toEqual([]);

    await waitFor(async () => expect(await endsAt(repositories)).toBeNull());
    expect(screen.getByRole('status')).toHaveTextContent('휴식 끝');
    expect(sheet()).not.toBeInTheDocument();
    expect(platform.sound.played).toBe(0);
    expect(platform.haptics.vibrations).toEqual([]);
  });

  it('복귀했을 때 아직 남아 있으면 남은 시간을 다시 계산해 보여 준다', async () => {
    const { platform, lifecycle } = await setup((repos) =>
      startSession(repos).then(() => undefined),
    );
    await complete(`${BENCH} 1세트`);
    fireEvent.click(within(await findSheet()).getByRole('button', { name: '닫기' }));
    await waitFor(() => expect(sheet()).not.toBeInTheDocument());

    act(() => platform.appState.emitBackground());
    vi.setSystemTime(Date.now() + 60_000);
    await act(() => lifecycle.handleForeground());

    await waitFor(() => expect(headerRest()).toHaveTextContent('휴식 00:30'));
  });

  it('화면에 들어왔을 때 이미 지난 타이머는 소리 없이 정리한다 (T6 4.4.2절)', async () => {
    const { repositories, platform } = await setup(async (repos) => {
      const session = await startSession(repos);
      await repos.sessions.setRestTimer(session.id, new Date(Date.now() - 1000).toISOString());
    });

    await waitFor(async () => expect(await endsAt(repositories)).toBeNull());
    expect(platform.sound.played).toBe(0);
    expect(sheet()).not.toBeInTheDocument();
  });
});

describe('휴식 시간 (T6 4.4.5절)', () => {
  it('루틴 항목의 휴식 시간이 있으면 그 값으로 시작한다', async () => {
    const { repositories } = await setup(async (repos) => {
      const { routine } = await repos.routines.save({ name: '상체' }, [
        {
          exerciseId: seedId(PULLUP),
          targetSets: 1,
          targetReps: 10,
          targetWeight: null,
          targetDurationSec: null,
          restSec: 60,
        },
      ]);
      await repos.sessions.start({ routineId: routine.id });
    });

    await complete(`${PULLUP} 1세트`);

    expect(within(await findSheet()).getByText('01:00')).toBeInTheDocument();
    expect(await endsAt(repositories)).toBe(new Date(Date.now() + 60_000).toISOString());
  });

  it('휴식 시간이 10~600초 밖이면 Settings.defaultRestSec로 대신한다', async () => {
    await setup(async (repos, db) => {
      await new DexieSettingsRepository(db).update({ defaultRestSec: 120 });
      const { routine, exercises } = await repos.routines.save({ name: '상체' }, [
        {
          exerciseId: seedId(PULLUP),
          targetSets: 1,
          targetReps: 10,
          targetWeight: null,
          targetDurationSec: null,
        },
      ]);
      // 가져오기 등으로 들어온 범위 밖 값
      await db.routineExercises.update(exercises[0]!.id, { restSec: 5 });
      await repos.sessions.start({ routineId: routine.id });
    });

    await complete(`${PULLUP} 1세트`);

    expect(within(await findSheet()).getByText('02:00')).toBeInTheDocument();
  });
});
