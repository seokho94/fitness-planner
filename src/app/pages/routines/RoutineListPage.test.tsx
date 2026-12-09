import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { seedExercises } from '@/data/seed/exerciseSeed';
import type { AppRepositories } from '@/state/repositoriesContext';
import { createTestDb } from '@/test/db';
import { createTestRepositories, renderAt } from '../../testUtils';

const SEED = seedExercises();
const seedId = (name: string) => SEED.find((e) => e.name === name)!.id;

async function setup(before?: (repos: AppRepositories) => Promise<void>) {
  const db = createTestDb();
  await db.exercises.bulkPut(SEED.filter((e) => ['바벨 벤치프레스', '풀업'].includes(e.name)));
  const repositories = createTestRepositories(db);
  await before?.(repositories);
  return { ...renderAt(['/routines'], { repositories }), repositories };
}

const cards = () => within(screen.getByRole('list', { name: '루틴 목록' })).getAllByRole('link');

describe('S-05 루틴 목록 (T5 3장)', () => {
  it('루틴이 없으면 빈 상태와 `루틴 만들기`만 보이고 하단 `새 루틴`은 숨긴다', async () => {
    const { router } = await setup();

    expect(await screen.findByText('아직 루틴이 없어요')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '새 루틴' })).not.toBeInTheDocument();
    // 바로가기는 유지한다(T5 3.2절).
    expect(screen.getByRole('link', { name: '주간 계획' })).toHaveAttribute(
      'href',
      '/routines/plan',
    );
    expect(screen.getByRole('link', { name: '라이브러리' })).toHaveAttribute('href', '/exercises');

    fireEvent.click(screen.getByRole('button', { name: '루틴 만들기' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/routines/new'));
  });

  it('카드에 이름, `운동 N개, M세트`, 배정 요일을 updatedAt 최신순으로 보여 준다', async () => {
    let upperId = '';
    await setup(async ({ routines, weeklyPlans }) => {
      const upper = await routines.save({ name: '상체 A' }, [
        {
          exerciseId: seedId('바벨 벤치프레스'),
          targetSets: 4,
          targetReps: 8,
          targetWeight: 60,
          targetDurationSec: null,
        },
        {
          exerciseId: seedId('풀업'),
          targetSets: 3,
          targetReps: 10,
          targetWeight: null,
          targetDurationSec: null,
        },
      ]);
      upperId = upper.routine.id;
      await weeklyPlans.assign(4, upperId);
      await weeklyPlans.assign(1, upperId);
      // 나중에 저장해 updatedAt이 더 최신이다.
      await new Promise((resolve) => setTimeout(resolve, 5));
      await routines.save({ name: '팔 집중' }, [
        {
          exerciseId: seedId('풀업'),
          targetSets: 2,
          targetReps: 8,
          targetWeight: null,
          targetDurationSec: null,
        },
      ]);
    });

    await screen.findByText('상체 A');
    const [first, second] = cards();
    expect(first).toHaveTextContent('팔 집중운동 1개, 2세트배정 없음');
    expect(second).toHaveTextContent('상체 A운동 2개, 7세트매주 월, 목');
    expect(second).toHaveAttribute('href', `/routines/${upperId}/edit`);
    expect(screen.getByRole('link', { name: '새 루틴' })).toHaveAttribute('href', '/routines/new');
  });

  it('다른 곳에서 루틴이 바뀌면 목록에 반영한다', async () => {
    const { repositories } = await setup();
    await screen.findByText('아직 루틴이 없어요');

    await repositories.routines.save({ name: '하체 A' }, [
      {
        exerciseId: seedId('풀업'),
        targetSets: 3,
        targetReps: 10,
        targetWeight: null,
        targetDurationSec: null,
      },
    ]);
    expect(await screen.findByText('하체 A')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '새 루틴' })).toBeInTheDocument();
  });
});

describe('S-05 카드 메뉴 (T5 3.1절 #3, 7.1절)', () => {
  const bench = {
    exerciseId: seedId('바벨 벤치프레스'),
    targetSets: 3,
    targetReps: 10,
    targetWeight: null,
    targetDurationSec: null,
  };

  it('`편집`·`복제`는 S-06으로, 배정 없는 루틴 삭제는 요일 문장 없이 묻는다', async () => {
    let id = '';
    const { router } = await setup(async ({ routines }) => {
      id = (await routines.save({ name: '팔 집중' }, [bench])).routine.id;
    });
    const trigger = await screen.findByRole('button', { name: '팔 집중 더보기' });

    fireEvent.keyDown(trigger, { key: 'Enter' });
    fireEvent.click(await screen.findByRole('menuitem', { name: '복제' }));
    await waitFor(() => expect(router.state.location.search).toBe(`?copyFrom=${id}`));
    expect(router.state.location.pathname).toBe('/routines/new');

    await act(() => router.navigate(-1));
    fireEvent.keyDown(await screen.findByRole('button', { name: '팔 집중 더보기' }), {
      key: 'Enter',
    });
    fireEvent.click(await screen.findByRole('menuitem', { name: '편집' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/routines/${id}/edit`));

    await act(() => router.navigate(-1));
    fireEvent.keyDown(await screen.findByRole('button', { name: '팔 집중 더보기' }), {
      key: 'Enter',
    });
    fireEvent.click(await screen.findByRole('menuitem', { name: '삭제' }));
    const dialog = await screen.findByRole('alertdialog', { name: '루틴을 삭제할까요?' });
    expect(dialog).toHaveTextContent("'팔 집중' 루틴이 삭제돼요. 지난 운동 기록은 남아요.");
    fireEvent.click(within(dialog).getByRole('button', { name: '삭제' }));
    expect(await screen.findByText('아직 루틴이 없어요')).toBeInTheDocument();
  });
});
