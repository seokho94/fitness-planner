import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DexieSessionRepository } from '@/data/dexie/sessionRepository';
import { seedExercises } from '@/data/seed/exerciseSeed';
import { createMemoryPrefs } from '@/domain/platform/localPrefs';
import type { WorkoutSession } from '@/domain/types';
import { PlatformProvider } from '@/platform';
import { createFakePlatform } from '@/platform/fake';
import { TEST_NOW } from '@/test/clock';
import { createTestDbEnv } from '@/test/db';
import { App } from './App';
import { createAppRuntime } from './runtime';

describe('App', () => {
  // 테스트마다 새 DB를 쓴다
  let env = createTestDbEnv();

  afterEach(() => {
    env.close();
    env = createTestDbEnv();
    vi.restoreAllMocks();
    window.history.replaceState(null, '', '/');
  });

  /** 같은 DB로 앱을 처음부터 띄운다(새로고침과 같음) */
  function launch() {
    const platform = createFakePlatform();
    const runtime = createAppRuntime(platform, {
      db: env.open(),
      prefs: createMemoryPrefs(),
      ensureSeed: () => Promise.resolve(0),
    });
    return render(
      <PlatformProvider value={platform}>
        <App runtime={runtime} />
      </PlatformProvider>,
    );
  }

  it('부트가 끝나면 브라우저 라우터로 시작 화면(S-01 홈)을 그린다', async () => {
    launch();
    expect(await screen.findByRole('heading', { level: 1, name: /^오늘 / })).toBeInTheDocument();
  });

  it('세트를 입력한 뒤 새로고침하면 홈에 이어하기 배너가 보이고, 누르면 입력한 값이 그대로 있다', async () => {
    const db = env.open();
    const bench = seedExercises().find((e) => e.name === '바벨 벤치프레스')!;
    await db.exercises.put(bench);
    const session = await new DexieSessionRepository(db).start({ routineId: null });
    await new DexieSessionRepository(db).addExercises(session.id, [bench.id]);

    window.history.replaceState(null, '', '/workout');
    const first = launch();
    const weight = (await screen.findByRole('spinbutton', {
      name: '바벨 벤치프레스 1세트 중량',
    })) as HTMLInputElement;
    fireEvent.focus(weight);
    fireEvent.change(weight, { target: { value: '62,5' } });
    fireEvent.blur(weight);
    await waitFor(async () => {
      const { sets } = (await new DexieSessionRepository(db).getDetail(session.id))!;
      expect(sets[0]?.weight).toBe(62.5);
    });

    // 새로고침: 앱을 내리고 홈 주소로 다시 띄운다
    first.unmount();
    window.history.replaceState(null, '', '/');
    launch();

    const banner = await screen.findByRole('region', { name: '진행 중인 운동' });
    expect(within(banner).getByText('빈 세션')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/');
    fireEvent.click(within(banner).getByRole('button', { name: '이어하기' }));

    expect(
      await screen.findByRole('spinbutton', { name: '바벨 벤치프레스 1세트 중량' }),
    ).toHaveValue('62.5');
    expect(window.location.pathname).toBe('/workout');
  });

  it('IN_PROGRESS 세션이 2개인 DB 상태에서 부팅하면 정리 안내가 보인다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const db = env.open();
    const session = (id: string, startedAt: string): WorkoutSession => ({
      id,
      createdAt: startedAt,
      updatedAt: startedAt,
      deletedAt: null,
      routineId: null,
      status: 'IN_PROGRESS',
      startedAt,
      endedAt: null,
      note: '',
      restTimerEndsAt: null,
    });
    await db.workoutSessions.bulkAdd([
      session('s-old', '2026-10-06T09:00:00.000Z'),
      session('s-new', TEST_NOW),
    ]);

    launch();

    const notice = await screen.findByRole('region', { name: '정리가 필요한 세션 1개' });
    expect(within(notice).getByRole('button', { name: /삭제$/ })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: '진행 중인 운동' })).toBeInTheDocument();
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('진행 중 세션이 2개'), [
      's-old',
    ]);
  });
});
