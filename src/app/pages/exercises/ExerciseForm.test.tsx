import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Exercise } from '@/domain/types';
import {
  addRoutine,
  addRoutineItem,
  addSession,
  addSets,
  chip,
  dismissToasts,
  formReady,
  nameInput,
  SCREEN_TIMEOUT,
  seed,
  setupScreen,
  trackingGroup,
  trackingRadio,
  typeName,
  Y_RAISE,
} from './exerciseTestUtils';

vi.setConfig({ testTimeout: 30_000 });
configure({ asyncUtilTimeout: SCREEN_TIMEOUT });

afterEach(() => {
  dismissToasts();
  vi.restoreAllMocks();
});

const saveButton = () => screen.getByRole('button', { name: '저장' });
const customs = async (exercises: { list: () => Promise<Exercise[]> }) =>
  (await exercises.list()).filter((e) => e.isCustom);
const discardDialog = () => screen.queryByRole('alertdialog', { name: '변경 사항을 버릴까요?' });

function fillRequired(name: string, primary = '어깨', equipment = '케이블') {
  typeName(name);
  fireEvent.click(chip('주 부위', primary));
  fireEvent.click(chip('장비', equipment));
}

describe('S-04 운동 추가 (T3 6.6절)', () => {
  it('AC-EX05-01 정상 추가 후 S-02로 돌아가 토스트와 목록에 보인다', async () => {
    const { exercises, router } = await setupScreen(() => ['/exercises', '/exercises/new']);

    expect(nameInput()).toHaveFocus();
    fillRequired('케이블 Y 레이즈');
    fireEvent.click(chip('보조 부위', '등'));
    fireEvent.click(saveButton());

    expect(await screen.findByText("'케이블 Y 레이즈'를 추가했어요")).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.pathname).toBe('/exercises'));
    const [created] = await customs(exercises);
    expect(created).toMatchObject({
      name: '케이블 Y 레이즈',
      primaryMuscle: 'SHOULDERS',
      secondaryMuscles: ['BACK'],
      equipment: 'CABLE',
      trackingType: 'WEIGHT_REPS',
      isCustom: true,
      deletedAt: null,
    });
    // S-02 목록(useLiveQuery)에 바로 보인다.
    const list = await screen.findByLabelText('운동 목록');
    expect(await within(list).findByText('케이블 Y 레이즈')).toBeInTheDocument();
    expect(discardDialog()).not.toBeInTheDocument();
  });

  it('토스트의 보기를 누르면 새 운동의 S-03으로 간다', async () => {
    const { exercises, router } = await setupScreen(() => ['/exercises', '/exercises/new']);
    fillRequired('케이블 Y 레이즈');
    fireEvent.click(saveButton());

    fireEvent.click(await screen.findByRole('button', { name: '보기' }));

    const [created] = await customs(exercises);
    await waitFor(() => expect(router.state.location.pathname).toBe(`/exercises/${created.id}`));
  });

  it('AC-EX05-02 기본 운동과 이름이 겹치면 blur 뒤 오류를 보이고 저장되지 않는다', async () => {
    const { exercises } = await setupScreen(() => ['/exercises', '/exercises/new']);

    fillRequired(' 바벨 벤치 프레스 ', '가슴', '바벨');
    fireEvent.blur(nameInput());

    expect(await screen.findByText('이미 있는 운동이에요: 바벨 벤치프레스')).toBeInTheDocument();
    expect(nameInput()).toHaveAttribute('aria-invalid', 'true');

    fireEvent.click(saveButton());
    // 저장을 누르면 blur 때 오류가 지워졌다가 Repository 오류로 다시 생긴다. 저장이 끝난 뒤 확인한다.
    await waitFor(() => expect(saveButton()).not.toHaveAttribute('aria-busy'));
    expect(screen.getByText('이미 있는 운동이에요: 바벨 벤치프레스')).toBeInTheDocument();
    expect(await customs(exercises)).toEqual([]);
  });

  it('저장할 때 Repository가 던진 DuplicateExerciseNameError를 이름 필드 오류로 보인다', async () => {
    const { exercises, router } = await setupScreen(() => ['/exercises', '/exercises/new']);
    // blur 검사가 통과한 뒤 다른 경로로 같은 이름이 생긴 상황(T3 6.5절)
    vi.spyOn(exercises, 'list').mockResolvedValue([]);

    fillRequired('랫풀 다운', '등', '케이블');
    fireEvent.click(saveButton());

    expect(await screen.findByText('이미 있는 운동이에요: 랫풀다운')).toBeInTheDocument();
    await waitFor(() => expect(nameInput()).toHaveFocus());
    expect(router.state.location.pathname).toBe('/exercises/new');
  });

  it('AC-EX05-03 삭제된 운동 이름은 다시 쓸 수 있다', async () => {
    const { exercises, router } = await setupScreen(() => ['/exercises', '/exercises/new'], {
      before: async ({ exercises: repo }) => {
        const old = await repo.save({
          name: '싱글 레그 힙 쓰러스트',
          primaryMuscle: 'GLUTES',
          secondaryMuscles: [],
          equipment: 'BODYWEIGHT',
          trackingType: 'REPS_ONLY',
        });
        await repo.remove(old.id);
        return old;
      },
    });

    fillRequired('싱글 레그 힙 쓰러스트', '둔근', '맨몸');
    fireEvent.blur(nameInput());
    fireEvent.click(saveButton());

    await waitFor(() => expect(router.state.location.pathname).toBe('/exercises'));
    const created = await customs(exercises);
    expect(created.map((e) => e.name)).toEqual(['싱글 레그 힙 쓰러스트']);
  });

  it('AC-EX05-04 51자는 카운터를 빨갛게 보이고 저장되지 않으며, 50자로 줄이면 저장된다', async () => {
    const { exercises, router } = await setupScreen(() => ['/exercises', '/exercises/new']);

    fillRequired('가'.repeat(51));
    const counter = screen.getByText('51/50');
    expect(counter).toHaveClass('text-destructive');

    fireEvent.click(saveButton());
    expect(await screen.findByText('50자 이내로 입력해 주세요')).toBeInTheDocument();
    expect(await customs(exercises)).toEqual([]);

    typeName('가'.repeat(50));
    await waitFor(() =>
      expect(screen.queryByText('50자 이내로 입력해 주세요')).not.toBeInTheDocument(),
    );
    expect(screen.getByText('50/50')).not.toHaveClass('text-destructive');
    fireEvent.click(saveButton());

    await waitFor(() => expect(router.state.location.pathname).toBe('/exercises'));
    expect((await customs(exercises)).map((e) => e.name)).toEqual(['가'.repeat(50)]);
  });

  it('공백만 입력하고 칸을 떠나면 "운동 이름을 입력해 주세요"', async () => {
    await setupScreen(() => ['/exercises/new']);

    typeName('   ');
    fireEvent.blur(nameInput());

    expect(await screen.findByText('운동 이름을 입력해 주세요')).toBeInTheDocument();
  });

  it('AC-EX05-05 필수 선택이 빠지면 두 오류를 보이고 주 부위 칩 그룹으로 포커스한다', async () => {
    await setupScreen(() => ['/exercises/new']);

    typeName('케이블 Y 레이즈');
    fireEvent.click(saveButton());

    expect(await screen.findByText('주 부위를 하나 선택해 주세요')).toBeInTheDocument();
    expect(screen.getByText('장비를 선택해 주세요')).toBeInTheDocument();
    await waitFor(() => expect(chip('주 부위', '가슴')).toHaveFocus());

    fireEvent.click(chip('주 부위', '어깨'));
    await waitFor(() =>
      expect(screen.queryByText('주 부위를 하나 선택해 주세요')).not.toBeInTheDocument(),
    );
  });

  it('AC-EX05-06 주 부위로 고른 부위는 보조 부위에서 빠지고 비활성이 된다', async () => {
    await setupScreen(() => ['/exercises/new']);

    fireEvent.click(chip('보조 부위', '삼두'));
    fireEvent.click(chip('보조 부위', '어깨'));
    fireEvent.click(chip('주 부위', '어깨'));

    expect(chip('보조 부위', '삼두')).toHaveAttribute('data-state', 'on');
    expect(chip('보조 부위', '어깨')).toHaveAttribute('data-state', 'off');
    expect(chip('보조 부위', '어깨')).toBeDisabled();
    expect(screen.getByText('주 부위와 같은 보조 부위를 뺐어요')).toBeInTheDocument();
  });

  it('보조 부위를 5개 고르면 나머지 칩을 비활성으로 하고 안내한다', async () => {
    await setupScreen(() => ['/exercises/new']);

    for (const label of ['가슴', '등', '어깨', '이두', '삼두']) {
      fireEvent.click(chip('보조 부위', label));
    }

    expect(chip('보조 부위', '전완')).toBeDisabled();
    expect(chip('보조 부위', '삼두')).not.toBeDisabled();
    expect(screen.getByText('보조 부위는 최대 5개까지 고를 수 있어요')).toBeInTheDocument();
  });

  it('AC-EX05-07 이름을 가공해 저장한다', async () => {
    const { exercises, router } = await setupScreen(() => ['/exercises', '/exercises/new']);

    fillRequired('  원암   케이블  로우 ', '등', '케이블');
    fireEvent.click(saveButton());

    await waitFor(() => expect(router.state.location.pathname).toBe('/exercises'));
    expect((await customs(exercises)).map((e) => e.name)).toEqual(['원암 케이블 로우']);
  });

  it('바꾼 값이 있으면 뒤로 갈 때 확인 다이얼로그를 띄운다', async () => {
    const { router } = await setupScreen(() => ['/exercises', '/exercises/new']);
    typeName('케이블 Y 레이즈');

    fireEvent.click(screen.getByRole('button', { name: '뒤로' }));
    await waitFor(() => expect(discardDialog()).toBeInTheDocument());
    fireEvent.click(within(discardDialog() as HTMLElement).getByRole('button', { name: '취소' }));
    await waitFor(() => expect(discardDialog()).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe('/exercises/new');
    expect(nameInput()).toHaveValue('케이블 Y 레이즈');

    fireEvent.click(screen.getByRole('button', { name: '뒤로' }));
    fireEvent.click(await screen.findByRole('button', { name: '버리기' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/exercises'));
  });

  it('바꾼 값이 없으면 확인 없이 뒤로 간다', async () => {
    const { router } = await setupScreen(() => ['/exercises', '/exercises/new']);

    fireEvent.click(screen.getByRole('button', { name: '뒤로' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/exercises'));
    expect(discardDialog()).not.toBeInTheDocument();
  });
});

describe('S-04 기록 유형 (T3 8.8절)', () => {
  it('AC-EX07-01 3종 카드가 순서대로 설명과 함께 보이고 중량 × 횟수가 기본이다', async () => {
    await setupScreen(() => ['/exercises/new']);

    const radios = within(trackingGroup()).getAllByRole('radio');
    expect(radios.map((r) => r.getAttribute('value'))).toEqual([
      'WEIGHT_REPS',
      'REPS_ONLY',
      'DURATION',
    ]);
    expect(trackingRadio('중량 × 횟수')).toHaveAttribute('aria-checked', 'true');
    expect(trackingRadio('횟수만')).toHaveAttribute('aria-checked', 'false');
    expect(
      screen.getByText('무게와 횟수를 기록해요. 볼륨과 추정 1RM에 쓰여요.'),
    ).toBeInTheDocument();
    expect(screen.getByText('무게 없이 횟수만 기록해요.')).toBeInTheDocument();
    expect(screen.getByText('수행 시간을 기록해요.')).toBeInTheDocument();
    expect(screen.getByText('예: 플랭크, 트레드밀 러닝')).toBeInTheDocument();
    expect(screen.getByText('거리는 기록하지 않아요.')).toBeInTheDocument();
    expect(within(trackingGroup()).queryByRole('radio', { name: /거리/ })).not.toBeInTheDocument();
  });

  it('AC-EX07-02 횟수만을 골라 저장하면 S-02 보조 줄에 횟수만이 붙는다', async () => {
    const { exercises, router } = await setupScreen(() => ['/exercises', '/exercises/new']);

    fillRequired('토즈 투 바', '복근', '맨몸');
    fireEvent.click(trackingRadio('횟수만'));
    fireEvent.click(saveButton());

    await waitFor(() => expect(router.state.location.pathname).toBe('/exercises'));
    expect((await customs(exercises))[0]).toMatchObject({ trackingType: 'REPS_ONLY' });
    const list = await screen.findByLabelText('운동 목록');
    const row = (await within(list).findByText('토즈 투 바')).closest('a');
    expect(row?.querySelector('[data-slot="exercise-meta"]')).toHaveTextContent(
      '복근 / 맨몸 / 횟수만 / 내 운동',
    );
  });

  it('AC-EX07-08 유산소를 고르면 시간으로 바꾸고, 다시 고른 유형으로 저장한다', async () => {
    const { exercises, router } = await setupScreen(() => ['/exercises', '/exercises/new']);

    fillRequired('슬레드 푸시', '유산소', '기타');

    expect(trackingRadio('시간')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText("유산소 운동이라 '시간'으로 바꿨어요")).toBeInTheDocument();

    fireEvent.click(trackingRadio('중량 × 횟수'));
    fireEvent.click(saveButton());

    await waitFor(() => expect(router.state.location.pathname).toBe('/exercises'));
    expect((await customs(exercises))[0]).toMatchObject({
      primaryMuscle: 'CARDIO',
      trackingType: 'WEIGHT_REPS',
    });
  });

  it('AC-EX07-09 직접 고른 유형은 유산소를 골라도 바꾸지 않는다', async () => {
    await setupScreen(() => ['/exercises/new']);

    fireEvent.click(trackingRadio('횟수만'));
    fireEvent.click(chip('주 부위', '유산소'));

    expect(trackingRadio('횟수만')).toHaveAttribute('aria-checked', 'true');
    expect(screen.queryByText("유산소 운동이라 '시간'으로 바꿨어요")).not.toBeInTheDocument();
  });
});

describe('S-04 운동 편집 (T3 7.7·8.8절)', () => {
  const editEntries = (exercise: Exercise) => [
    '/exercises',
    `/exercises/${exercise.id}`,
    `/exercises/${exercise.id}/edit`,
  ];
  const waitUnlocked = () => waitFor(() => expect(trackingRadio('중량 × 횟수')).not.toBeDisabled());
  const lockNotice = '기록이 있는 운동은 기록 유형을 바꿀 수 없습니다. 새 운동을 추가하세요.';

  it('저장된 값을 채워 열고 바뀐 값이 없으면 쓰지 않고 S-03으로 돌아간다', async () => {
    const { ctx, db, router } = await setupScreen(editEntries, {
      before: ({ exercises }) => exercises.save(Y_RAISE),
    });

    expect(screen.getByRole('heading', { level: 1, name: '운동 편집' })).toBeInTheDocument();
    expect(await formReady()).toHaveValue('케이블 Y 레이즈');
    expect(chip('주 부위', '어깨')).toHaveAttribute('data-state', 'on');
    expect(chip('보조 부위', '등')).toHaveAttribute('data-state', 'on');
    expect(chip('장비', '케이블')).toHaveAttribute('data-state', 'on');
    await waitUnlocked();

    fireEvent.click(saveButton());

    await waitFor(() => expect(router.state.location.pathname).toBe(`/exercises/${ctx.id}`));
    expect(await db.exercises.get(ctx.id)).toEqual(ctx);
  });

  it('AC-EX06-01 이름을 바꾸면 S-03·S-02에 새 이름이 보이고 지난 세트는 그대로다', async () => {
    const { ctx, db, router } = await setupScreen(editEntries, {
      before: async ({ db: database, exercises }) => {
        const created = await exercises.save(Y_RAISE);
        await addSets(database, await addSession(database, 'COMPLETED'), created.id, 3);
        await addSets(database, await addSession(database, 'COMPLETED'), created.id, 3);
        return created;
      },
    });
    const setsBefore = await db.workoutSets.toArray();
    await formReady();

    typeName('케이블 Y-레이즈');
    fireEvent.click(saveButton());

    await waitFor(() => expect(router.state.location.pathname).toBe(`/exercises/${ctx.id}`));
    expect(
      await screen.findByRole('heading', { level: 2, name: '케이블 Y-레이즈' }),
    ).toBeInTheDocument();
    expect(await db.workoutSets.toArray()).toEqual(setsBefore);

    fireEvent.click(screen.getByRole('button', { name: '뒤로' }));
    const list = await screen.findByLabelText('운동 목록');
    expect(await within(list).findByText('케이블 Y-레이즈')).toBeInTheDocument();
  });

  it('AC-EX06-02 기본 운동 랫풀다운이 있으면 "랫풀다운"으로 바꿀 수 없다', async () => {
    const { db, ctx } = await setupScreen(editEntries, {
      // 기본 운동과 겹치는 이름은 Repository로 만들 수 없어 DB에 바로 넣는다.
      before: async ({ db: database }) => {
        const custom: Exercise = {
          ...seed('랫풀다운'),
          id: '01999a3c-3333-7000-8000-000000000001',
          name: '랫풀 다운',
          isCustom: true,
        };
        await database.exercises.add(custom);
        return custom;
      },
    });
    await waitUnlocked();

    typeName('랫풀다운');
    fireEvent.click(saveButton());

    expect(await screen.findByText('이미 있는 운동이에요: 랫풀다운')).toBeInTheDocument();
    expect((await db.exercises.get(ctx.id))?.name).toBe('랫풀 다운');
  });

  it('AC-EX06-02 기본 운동 랫풀다운이 없으면 자기 이름의 공백만 바꿔 저장된다', async () => {
    const { db, ctx, router } = await setupScreen(editEntries, {
      seeds: ['바벨 벤치프레스'],
      before: ({ exercises }) =>
        exercises.save({
          ...Y_RAISE,
          name: '랫풀 다운',
          primaryMuscle: 'BACK',
          secondaryMuscles: ['BICEPS'],
        }),
    });
    await waitUnlocked();

    typeName('랫풀다운');
    fireEvent.blur(nameInput());
    fireEvent.click(saveButton());

    await waitFor(() => expect(router.state.location.pathname).toBe(`/exercises/${ctx.id}`));
    expect((await db.exercises.get(ctx.id))?.name).toBe('랫풀다운');
  });

  it('AC-EX07-03 참조가 없으면 기록 유형을 바꿔 저장할 수 있다', async () => {
    const { db, ctx, router } = await setupScreen(editEntries, {
      before: ({ exercises }) =>
        exercises.save({
          name: '토즈 투 바',
          primaryMuscle: 'ABS',
          secondaryMuscles: [],
          equipment: 'BODYWEIGHT',
          trackingType: 'REPS_ONLY',
        }),
    });
    await waitFor(() => expect(trackingRadio('시간')).not.toBeDisabled());
    expect(screen.queryByText(lockNotice)).not.toBeInTheDocument();

    fireEvent.click(trackingRadio('시간'));
    fireEvent.click(saveButton());

    await waitFor(() => expect(router.state.location.pathname).toBe(`/exercises/${ctx.id}`));
    expect((await db.exercises.get(ctx.id))?.trackingType).toBe('DURATION');
  });

  it('AC-EX07-04 세트 기록이 있으면 기록 유형 선택이 비활성이고 다른 필드는 저장된다', async () => {
    const { db, ctx, router } = await setupScreen(editEntries, {
      before: async ({ db: database, exercises }) => {
        const created = await exercises.save(Y_RAISE);
        await addSets(database, await addSession(database, 'COMPLETED'), created.id, 1);
        return created;
      },
    });

    expect(await screen.findByText(lockNotice)).toBeInTheDocument();
    for (const name of ['중량 × 횟수', '횟수만', '시간']) {
      expect(trackingRadio(name)).toBeDisabled();
    }
    expect(trackingRadio('중량 × 횟수')).toHaveAttribute('aria-checked', 'true');
    expect(trackingGroup()).toHaveAccessibleDescription(lockNotice);
    // 잠기면 설명 문구는 접는다(T3 8.3.2절).
    expect(screen.queryByText('수행 시간을 기록해요.')).not.toBeInTheDocument();
    // 세트가 있으면 주 부위 변경 안내를 보인다(T3 7.2절).
    expect(
      await screen.findByText('주 부위를 바꾸면 지난 기록의 부위별 통계도 함께 바뀌어요'),
    ).toBeInTheDocument();

    typeName('케이블 Y-레이즈');
    fireEvent.click(chip('주 부위', '등'));
    fireEvent.click(chip('장비', '덤벨'));
    fireEvent.click(saveButton());

    await waitFor(() => expect(router.state.location.pathname).toBe(`/exercises/${ctx.id}`));
    expect(await db.exercises.get(ctx.id)).toMatchObject({
      name: '케이블 Y-레이즈',
      primaryMuscle: 'BACK',
      // 주 부위가 된 등은 보조 부위에서 빠진다.
      secondaryMuscles: [],
      equipment: 'DUMBBELL',
      trackingType: 'WEIGHT_REPS',
    });
  });

  it('AC-EX07-05 루틴에만 들어 있어도 잠긴다', async () => {
    await setupScreen(editEntries, {
      before: async ({ db: database, exercises }) => {
        const created = await exercises.save({ ...Y_RAISE, name: '토즈 투 바' });
        await addRoutineItem(database, await addRoutine(database, '코어'), created.id, 0);
        return created;
      },
    });

    expect(await screen.findByText(lockNotice)).toBeInTheDocument();
    expect(trackingRadio('시간')).toBeDisabled();
    expect(
      screen.queryByText('주 부위를 바꾸면 지난 기록의 부위별 통계도 함께 바뀌어요'),
    ).not.toBeInTheDocument();
  });

  it('AC-EX07-06 삭제된 세트도 참조로 센다', async () => {
    await setupScreen(editEntries, {
      before: async ({ db: database, exercises }) => {
        const created = await exercises.save({ ...Y_RAISE, name: '토즈 투 바' });
        const session = await addSession(database, 'COMPLETED');
        await addSets(database, session, created.id, 2, '2026-10-02T00:00:00.000Z');
        return created;
      },
    });

    expect(await screen.findByText(lockNotice)).toBeInTheDocument();
    expect(trackingRadio('횟수만')).toBeDisabled();
  });

  it('편집 화면을 연 뒤 참조가 생기면 저장 시 잠김 안내를 띄우고 유형을 되돌린다', async () => {
    const { db, ctx, router } = await setupScreen(editEntries, {
      before: ({ exercises }) => exercises.save(Y_RAISE),
    });
    await waitUnlocked();

    fireEvent.click(trackingRadio('시간'));
    typeName('케이블 Y-레이즈');
    await addSets(db, await addSession(db, 'COMPLETED'), ctx.id, 1);
    fireEvent.click(saveButton());

    expect(await screen.findByText(lockNotice)).toBeInTheDocument();
    expect(trackingRadio('중량 × 횟수')).toHaveAttribute('aria-checked', 'true');
    expect(trackingRadio('시간')).toBeDisabled();
    expect(nameInput()).toHaveValue('케이블 Y-레이즈');
    expect(router.state.location.pathname).toBe(`/exercises/${ctx.id}/edit`);

    fireEvent.click(saveButton());
    await waitFor(() => expect(router.state.location.pathname).toBe(`/exercises/${ctx.id}`));
    expect(await db.exercises.get(ctx.id)).toMatchObject({
      name: '케이블 Y-레이즈',
      trackingType: 'WEIGHT_REPS',
    });
  });

  it('잠금 조회가 실패하면 잠긴 것으로 두고 다시 시도할 수 있다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { exercises } = await setupScreen(editEntries, {
      before: async ({ exercises: repo }) => {
        const created = await repo.save(Y_RAISE);
        vi.spyOn(repo, 'isTrackingTypeLocked').mockRejectedValueOnce(new Error('boom'));
        return created;
      },
    });

    expect(
      await screen.findByText('기록 유형을 바꿀 수 있는지 확인하지 못했어요'),
    ).toBeInTheDocument();
    expect(trackingRadio('시간')).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    await waitUnlocked();
    expect(exercises.isTrackingTypeLocked).toHaveBeenCalledTimes(2);
  });

  it('AC-EX06-07 기본 운동의 편집 경로는 S-03으로 대체 이동한다', async () => {
    const bench = seed('바벨 벤치프레스');
    const { router } = await setupScreen(() => [`/exercises/${bench.id}/edit`]);

    await waitFor(() => expect(router.state.location.pathname).toBe(`/exercises/${bench.id}`));
    expect(
      await screen.findByRole('heading', { level: 2, name: '바벨 벤치프레스' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '더보기' })).not.toBeInTheDocument();
  });

  it('없는 운동의 편집 경로는 /exercises로 보내고 알린다', async () => {
    const { router } = await setupScreen(() => [
      '/exercises/01999a3c-9999-7000-8000-000000000000/edit',
    ]);

    await waitFor(() => expect(router.state.location.pathname).toBe('/exercises'));
    expect(await screen.findByText('운동을 찾을 수 없어요')).toBeInTheDocument();
  });

  it('삭제된 운동의 편집 경로는 S-03(읽기 전용)으로 보낸다', async () => {
    const { ctx, router } = await setupScreen((e: Exercise) => [`/exercises/${e.id}/edit`], {
      before: async ({ exercises }) => {
        const created = await exercises.save(Y_RAISE);
        return exercises.remove(created.id);
      },
    });

    await waitFor(() => expect(router.state.location.pathname).toBe(`/exercises/${ctx.id}`));
    expect(await screen.findByText('삭제된 운동')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '더보기' })).not.toBeInTheDocument();
  });

  it('편집 화면 메뉴의 삭제는 변경 확인 없이 S-02로 간다', async () => {
    const { ctx, db, router } = await setupScreen(editEntries, {
      before: ({ exercises }) => exercises.save(Y_RAISE),
    });
    await formReady();
    typeName('바꾸는 중');

    fireEvent.keyDown(screen.getByRole('button', { name: '더보기' }), { key: 'Enter' });
    expect(await screen.findByRole('menuitem', { name: '삭제' })).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: '편집' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('menuitem', { name: '삭제' }));
    const dialog = await screen.findByRole('alertdialog', {
      name: "'케이블 Y 레이즈'를 삭제할까요?",
    });
    fireEvent.click(within(dialog).getByRole('button', { name: '삭제' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/exercises'));
    expect(discardDialog()).not.toBeInTheDocument();
    expect((await db.exercises.get(ctx.id))?.deletedAt).not.toBeNull();
  });
});
