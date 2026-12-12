import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Exercise } from '@/domain/types';
import {
  addRoutine,
  addRoutineItem,
  addSession,
  addSets,
  chooseMenu,
  dismissToasts,
  formReady,
  SCREEN_TIMEOUT,
  seed,
  setupScreen,
  Y_RAISE,
} from './exerciseTestUtils';

vi.setConfig({ testTimeout: 30_000 });
configure({ asyncUtilTimeout: SCREEN_TIMEOUT });

afterEach(() => {
  dismissToasts();
  vi.restoreAllMocks();
});

const detailEntries = (exercise: Exercise) => ['/exercises', `/exercises/${exercise.id}`];
const confirmDialog = () => screen.findByRole('alertdialog', { name: "'케이블 Y 레이즈'를 삭제할까요?" });
const IN_USE = '진행 중인 세션에서 쓰고 있어 삭제할 수 없어요';

describe('S-03 운동 정보 (T3 7.1절)', () => {
  it('운동 정보와 내 운동 표시를 보이고, 사용자 정의 운동이면 편집으로 갈 수 있다', async () => {
    const { ctx, router } = await setupScreen(detailEntries, {
      before: ({ exercises }) => exercises.save(Y_RAISE),
    });

    expect(
      await screen.findByRole('heading', { level: 2, name: '케이블 Y 레이즈' }),
    ).toBeInTheDocument();
    const info = screen.getByLabelText('운동 정보');
    expect(info).toHaveTextContent('주 부위어깨');
    expect(info).toHaveTextContent('보조 부위등');
    expect(info).toHaveTextContent('장비케이블');
    expect(info).toHaveTextContent('기록 유형중량 × 횟수');
    expect(screen.getByText('내 운동')).toBeInTheDocument();

    await chooseMenu('편집');

    await waitFor(() => expect(router.state.location.pathname).toBe(`/exercises/${ctx.id}/edit`));
    // 편집 화면은 운동을 읽는 동안 로딩 헤더를 그렸다가 폼으로 바꾼다. 폼이 나온 뒤 제목을 확인한다.
    expect(await formReady()).toHaveValue('케이블 Y 레이즈');
    expect(screen.getByRole('heading', { level: 1, name: '운동 편집' })).toBeInTheDocument();
  });

  it('AC-EX06-07 기본 운동의 S-03에는 [...] 메뉴가 없다', async () => {
    const bench = seed('바벨 벤치프레스');
    await setupScreen(() => ['/exercises', `/exercises/${bench.id}`]);

    expect(
      await screen.findByRole('heading', { level: 2, name: '바벨 벤치프레스' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('운동 정보')).toHaveTextContent('보조 부위삼두, 어깨');
    expect(screen.queryByRole('button', { name: '더보기' })).not.toBeInTheDocument();
    expect(screen.queryByText('내 운동')).not.toBeInTheDocument();
  });

  it('없는 운동이면 /exercises로 보내고 알린다', async () => {
    const { router } = await setupScreen(() => [
      '/exercises/01999a3c-9999-7000-8000-000000000000',
    ]);

    await waitFor(() => expect(router.state.location.pathname).toBe('/exercises'));
    expect(await screen.findByText('운동을 찾을 수 없어요')).toBeInTheDocument();
  });
});

describe('S-03 운동 삭제 (T3 7.7절)', () => {
  it('AC-EX06-03 기록이 있는 운동을 지우면 기록은 남고 S-02에서 사라진다', async () => {
    const { ctx, db, router } = await setupScreen(detailEntries, {
      before: async ({ db: database, exercises }) => {
        const created = await exercises.save(Y_RAISE);
        await addSets(database, await addSession(database, 'COMPLETED'), created.id, 24);
        return created;
      },
    });
    await screen.findByRole('heading', { level: 2, name: '케이블 Y 레이즈' });

    await chooseMenu('삭제');
    const dialog = await confirmDialog();
    expect(dialog).toHaveTextContent('라이브러리에서 사라져요. 지난 기록 24세트는 그대로 남아요.');
    fireEvent.click(within(dialog).getByRole('button', { name: '삭제' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/exercises'));
    expect(await screen.findByText("'케이블 Y 레이즈'를 삭제했어요")).toBeInTheDocument();
    expect((await db.exercises.get(ctx.id))?.deletedAt).not.toBeNull();
    const sets = await db.workoutSets.where('exerciseId').equals(ctx.id).toArray();
    expect(sets).toHaveLength(24);
    expect(sets.every((s) => s.deletedAt === null)).toBe(true);
    const list = await screen.findByLabelText('운동 목록');
    expect(within(list).queryByText('케이블 Y 레이즈')).not.toBeInTheDocument();
  });

  it('AC-EX06-04·05 루틴에서 빠졌다가 실행 취소하면 운동과 루틴 항목이 원래 자리로 돌아온다', async () => {
    const { ctx, db, router } = await setupScreen<{ exercise: Exercise; items: string[] }>(
      ({ exercise }) => detailEntries(exercise),
      {
        before: async ({ db: database, exercises }) => {
          const exercise = await exercises.save(Y_RAISE);
          const routineId = await addRoutine(database, '상체 A');
          const items = [
            await addRoutineItem(database, routineId, seed('바벨 벤치프레스').id, 0),
            await addRoutineItem(database, routineId, exercise.id, 1),
            await addRoutineItem(database, routineId, seed('덤벨 컬').id, 2),
          ];
          return { exercise, items };
        },
      },
    );
    const [bench, yRaise, curl] = ctx.items;
    const orderOf = async (id: string) => (await db.routineExercises.get(id))?.orderIndex;
    await screen.findByRole('heading', { level: 2, name: '케이블 Y 레이즈' });

    await chooseMenu('삭제');
    const dialog = await confirmDialog();
    expect(dialog).toHaveTextContent('라이브러리에서 사라지고 루틴 1개(상체 A)에서도 빠져요.');
    fireEvent.click(within(dialog).getByRole('button', { name: '삭제' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/exercises'));

    const deleted = await db.exercises.get(ctx.exercise.id);
    expect(deleted?.deletedAt).not.toBeNull();
    expect((await db.routineExercises.get(yRaise))?.deletedAt).toBe(deleted?.deletedAt);
    expect([await orderOf(bench), await orderOf(curl)]).toEqual([0, 1]);

    fireEvent.click(await screen.findByRole('button', { name: '실행 취소' }));

    await waitFor(async () =>
      expect((await db.exercises.get(ctx.exercise.id))?.deletedAt).toBeNull(),
    );
    expect((await db.routineExercises.get(yRaise))?.deletedAt).toBeNull();
    expect([await orderOf(bench), await orderOf(yRaise), await orderOf(curl)]).toEqual([0, 1, 2]);
    const list = await screen.findByLabelText('운동 목록');
    expect(await within(list).findByText('케이블 Y 레이즈')).toBeInTheDocument();
  });

  it('실행 취소 때 같은 이름의 운동이 생겼으면 되살리지 않고 알린다', async () => {
    const { ctx, db, exercises } = await setupScreen(detailEntries, {
      before: ({ exercises: repo }) => repo.save(Y_RAISE),
    });
    await screen.findByRole('heading', { level: 2, name: '케이블 Y 레이즈' });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await chooseMenu('삭제');
    fireEvent.click(within(await confirmDialog()).getByRole('button', { name: '삭제' }));
    const undo = await screen.findByRole('button', { name: '실행 취소' });
    await exercises.save(Y_RAISE);
    fireEvent.click(undo);

    expect(
      await screen.findByText('같은 이름의 운동이 있어 되돌리지 못했어요'),
    ).toBeInTheDocument();
    expect((await db.exercises.get(ctx.id))?.deletedAt).not.toBeNull();
  });

  it('AC-EX06-06 진행 중 세션에서 쓰는 운동은 다이얼로그 없이 토스트로 알린다', async () => {
    const { ctx, db, router } = await setupScreen(detailEntries, {
      before: async ({ db: database, exercises }) => {
        const created = await exercises.save(Y_RAISE);
        await addSets(database, await addSession(database, 'IN_PROGRESS'), created.id, 1);
        return created;
      },
    });
    await screen.findByRole('heading', { level: 2, name: '케이블 Y 레이즈' });

    await chooseMenu('삭제');

    expect(await screen.findByText(IN_USE)).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect((await db.exercises.get(ctx.id))?.deletedAt).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '세션으로' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/workout'));
  });

  it('다이얼로그를 연 뒤 진행 중 세션이 생기면 다이얼로그에 오류를 보인다', async () => {
    const { ctx, db, router } = await setupScreen(detailEntries, {
      before: ({ exercises }) => exercises.save(Y_RAISE),
    });
    await screen.findByRole('heading', { level: 2, name: '케이블 Y 레이즈' });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await chooseMenu('삭제');
    const dialog = await confirmDialog();
    await addSets(db, await addSession(db, 'IN_PROGRESS'), ctx.id, 1);
    fireEvent.click(within(dialog).getByRole('button', { name: '삭제' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(IN_USE);
    expect(router.state.location.pathname).toBe(`/exercises/${ctx.id}`);
    expect((await db.exercises.get(ctx.id))?.deletedAt).toBeNull();
  });

  it('삭제된 운동은 "삭제된 운동"으로 읽기 전용이다', async () => {
    await setupScreen(detailEntries, {
      before: async ({ exercises }) => {
        const created = await exercises.save(Y_RAISE);
        return exercises.remove(created.id);
      },
    });

    expect(await screen.findByText('삭제된 운동')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '더보기' })).not.toBeInTheDocument();
  });
});
