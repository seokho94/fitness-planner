import { act, configure, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RoutineExerciseInput } from '@/data/repositories/routineRepository';
import { seedExercises } from '@/data/seed/exerciseSeed';
import type { AppRepositories } from '@/state/repositoriesContext';
import { createTestDb } from '@/test/db';
import { AppToaster, notify } from '@/ui/components/common';
import { createTestRepositories, renderAt } from '../../testUtils';

vi.setConfig({ testTimeout: 20_000 });
configure({ asyncUtilTimeout: 5_000 });

afterEach(() => {
  act(() => notify.dismiss());
  vi.restoreAllMocks();
});

const SEED = seedExercises();
const BENCH = '바벨 벤치프레스';
const PULLUP = '풀업';
const PLANK = '플랭크';
const ROW = '바벨 로우';
const seedId = (name: string) => SEED.find((e) => e.name === name)!.id;

async function setup(entries: string[], before?: (repos: AppRepositories) => Promise<void>) {
  const db = createTestDb();
  await db.exercises.bulkPut(SEED.filter((e) => [BENCH, PULLUP, PLANK, ROW].includes(e.name)));
  const repositories = createTestRepositories(db);
  await before?.(repositories);
  const view = renderAt(entries, { repositories });
  return { ...view, db, repositories };
}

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

/** 벤치프레스 · 풀업 · 바벨 로우 순서로 저장된 루틴을 편집 화면으로 연다 */
async function setupSaved() {
  let id = '';
  const view = await setup(['/routines'], async ({ routines }) => {
    const saved = await routines.save({ name: '상체 B', note: '가슴과 등 위주' }, [
      target(BENCH, 4, 8, 60),
      target(PULLUP, 3, 10),
      target(ROW, 3, 12, 40),
    ]);
    id = saved.routine.id;
  });
  await act(() => view.router.navigate(`/routines/${id}/edit`));
  await screen.findByRole('listitem', { name: BENCH });
  return { ...view, id };
}

const nameInput = () => screen.getByLabelText('루틴 이름') as HTMLInputElement;
const card = (name: string) => screen.getByRole('listitem', { name });
const spin = (label: string) => screen.getByRole('spinbutton', { name: label }) as HTMLInputElement;
const itemNames = () =>
  within(screen.getByRole('list', { name: '루틴 운동 목록' }))
    .getAllByRole('listitem')
    .map((li) => li.getAttribute('aria-label'));

/** 직접 입력: 포커스 → 값 → blur */
function typeInto(input: HTMLInputElement, value: string) {
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
}

/** 선택 모드 S-02에서 운동을 골라 추가하고 편집 화면으로 돌아온다 */
async function pick(...names: string[]) {
  fireEvent.click(screen.getAllByRole('link', { name: '운동 추가' })[0]!);
  const list = await screen.findByLabelText('운동 목록');
  for (const name of names) {
    const row = within(list).getByText(name, { selector: 'p' }).closest('label')!;
    fireEvent.click(within(row).getByRole('checkbox'));
  }
  fireEvent.click(screen.getByRole('button', { name: `${names.length}개 추가` }));
  await waitFor(() => expect(screen.queryByLabelText('운동 목록')).not.toBeInTheDocument());
  await screen.findByRole('listitem', { name: names.at(-1) });
}

const save = () => fireEvent.click(screen.getByRole('button', { name: '저장' }));

describe('S-06 루틴 생성 (T5 4.8절 RT01)', () => {
  it('RT01-AC-01 이름·벤치프레스 목표를 저장하면 S-05 맨 위에 카드가 보인다', async () => {
    const { router, repositories } = await setup(['/routines', '/routines/new']);
    expect(nameInput()).toHaveFocus();

    fireEvent.change(nameInput(), { target: { value: '상체 A' } });
    await pick(BENCH);
    fireEvent.click(screen.getByRole('button', { name: `${BENCH} 세트 1세트 늘리기` }));
    fireEvent.click(screen.getByRole('button', { name: `${BENCH} 횟수 1회 줄이기` }));
    fireEvent.click(screen.getByRole('button', { name: `${BENCH} 횟수 1회 줄이기` }));
    typeInto(spin(`${BENCH} 중량`), '60');
    expect(screen.getByText('운동 1개, 4세트')).toBeInTheDocument();
    save();

    await waitFor(() => expect(router.state.location.pathname).toBe('/routines'));
    const [routine] = await repositories.routines.list();
    expect(routine).toMatchObject({ name: '상체 A', note: '' });
    const saved = await repositories.routines.getWithExercises(routine!.id);
    expect(saved!.exercises).toEqual([
      expect.objectContaining({
        orderIndex: 0,
        targetSets: 4,
        targetReps: 8,
        targetWeight: 60,
        targetDurationSec: null,
        restSec: null,
      }),
    ]);
    const first = await screen.findByRole('link', { name: /상체 A/ });
    expect(first).toHaveTextContent('상체 A운동 1개, 4세트배정 없음');
  });

  it('선택 모드에서 운동을 추가하고 돌아와도 입력한 이름과 목표값이 남아 있다', async () => {
    await setup(['/routines', '/routines/new']);
    fireEvent.change(nameInput(), { target: { value: '상체 A' } });
    fireEvent.change(screen.getByLabelText('메모 (선택)'), { target: { value: '가슴 위주' } });
    await pick(BENCH);
    fireEvent.click(screen.getByRole('button', { name: `${BENCH} 세트 1세트 늘리기` }));
    typeInto(spin(`${BENCH} 중량`), '62.5');

    await pick(PULLUP, PLANK);

    expect(nameInput()).toHaveValue('상체 A');
    expect(screen.getByLabelText('메모 (선택)')).toHaveValue('가슴 위주');
    expect(spin(`${BENCH} 세트`)).toHaveValue('4');
    expect(spin(`${BENCH} 중량`)).toHaveValue('62.5');
    // 고른 순서대로 목록 끝에 붙는다(T5 4.3절).
    expect(itemNames()).toEqual([BENCH, PULLUP, PLANK]);
  });

  it('RT01-AC-02·03·04 기록 유형마다 알맞은 목표값 칸을 보이고 맞게 저장한다', async () => {
    const { router, repositories } = await setup(['/routines', '/routines/new']);
    fireEvent.change(nameInput(), { target: { value: '전신' } });
    await pick(BENCH, PULLUP, PLANK);

    const spinNames = (name: string) =>
      within(card(name))
        .getAllByRole('spinbutton')
        .map((el) => el.getAttribute('aria-label'));
    // WEIGHT_REPS: 세트·횟수·중량(빈 칸)
    expect(spinNames(BENCH)).toEqual([`${BENCH} 세트`, `${BENCH} 횟수`, `${BENCH} 중량`]);
    expect(spin(`${BENCH} 중량`)).toHaveValue('');
    expect(spin(`${BENCH} 중량`)).toHaveAttribute('placeholder', '비우면 세션에서 입력');
    // REPS_ONLY: 세트(3)·횟수(10)만
    expect(spinNames(PULLUP)).toEqual([`${PULLUP} 세트`, `${PULLUP} 횟수`]);
    expect(spin(`${PULLUP} 세트`)).toHaveValue('3');
    expect(spin(`${PULLUP} 횟수`)).toHaveValue('10');
    // DURATION: 세트·시간만
    expect(spinNames(PLANK)).toEqual([`${PLANK} 세트`, `${PLANK} 시간`]);
    expect(spin(`${PLANK} 시간`)).toHaveValue('01:00');
    expect(within(card(PLANK)).getByText('맨몸, 시간')).toBeInTheDocument();

    typeInto(spin(`${PLANK} 시간`), '1:30');
    expect(spin(`${PLANK} 시간`)).toHaveValue('01:30');
    save();

    await waitFor(() => expect(router.state.location.pathname).toBe('/routines'));
    const [routine] = await repositories.routines.list();
    const { exercises } = (await repositories.routines.getWithExercises(routine!.id))!;
    expect(exercises.map((e) => [e.targetReps, e.targetWeight, e.targetDurationSec])).toEqual([
      [10, null, null],
      [10, null, null],
      [null, null, 90],
    ]);
  });

  it('RT01-AC-05 시간이 00:05이면 `-`가 비활성이고 값이 머문다', async () => {
    await setup(['/routines/new']);
    await pick(PLANK);

    typeInto(spin(`${PLANK} 시간`), '0:05');
    expect(spin(`${PLANK} 시간`)).toHaveValue('00:05');
    const minus = screen.getByRole('button', { name: `${PLANK} 시간 5초 줄이기` });
    expect(minus).toBeDisabled();
    fireEvent.click(minus);
    expect(spin(`${PLANK} 시간`)).toHaveValue('00:05');
  });

  it.each([
    ['비어 있으면', ''],
    ['공백만 있으면', '   '],
  ])('RT01-AC-06 이름이 %s 필드 오류를 보이고 포커스를 옮기며 저장하지 않는다', async (_, name) => {
    const { router, repositories } = await setup(['/routines', '/routines/new']);
    await pick(BENCH);
    fireEvent.change(nameInput(), { target: { value: name } });
    save();

    expect(await screen.findByText('루틴 이름을 입력해 주세요')).toBeInTheDocument();
    await waitFor(() => expect(nameInput()).toHaveFocus());
    expect(nameInput()).toHaveAttribute('aria-invalid', 'true');
    expect(router.state.location.pathname).toBe('/routines/new');
    expect(await repositories.routines.list()).toEqual([]);
  });

  it('RT01-AC-07 운동이 0개면 오류를 보이고 운동 추가 버튼으로 포커스를 옮긴다', async () => {
    const { repositories } = await setup(['/routines/new']);
    expect(screen.getByText('아직 추가한 운동이 없어요')).toBeInTheDocument();
    expect(screen.getByText('운동 0개')).toBeInTheDocument();
    fireEvent.change(nameInput(), { target: { value: '상체 A' } });
    save();

    expect(await screen.findByText('운동을 하나 이상 추가해 주세요')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('link', { name: '운동 추가' })).toHaveFocus());
    expect(await repositories.routines.list()).toEqual([]);
  });

  it('RT01-AC-08 폼에 있는 운동은 선택 모드에서 `추가됨`이고 고를 수 없다', async () => {
    await setupSaved();
    fireEvent.click(screen.getByRole('link', { name: '운동 추가' }));
    const list = await screen.findByLabelText('운동 목록');

    const row = within(list).getByText(BENCH, { selector: 'p' }).closest('label')!;
    expect(within(row).getByText('추가됨')).toBeInTheDocument();
    expect(within(row).getByRole('checkbox')).toBeDisabled();
    const plank = within(list).getByText(PLANK, { selector: 'p' }).closest('label')!;
    expect(within(plank).getByRole('checkbox')).toBeEnabled();
  });
});

describe('S-06 루틴 편집 (T5 4.8절 RT02)', () => {
  it('RT02-AC-01 키보드로 맨 아래 항목을 맨 위로 옮겨 저장하면 orderIndex를 다시 매긴다', async () => {
    const { router, repositories, id } = await setupSaved();
    const handle = screen.getByRole('button', { name: `${ROW} 순서 변경` });

    fireEvent.keyDown(handle, { key: ' ' });
    expect(handle).toHaveAttribute('aria-pressed', 'true');
    fireEvent.keyDown(handle, { key: 'ArrowUp' });
    fireEvent.keyDown(handle, { key: 'ArrowUp' });
    fireEvent.keyDown(handle, { key: ' ' });
    expect(itemNames()).toEqual([ROW, BENCH, PULLUP]);
    expect(screen.getByText(`${ROW}, 3개 중 1번째`)).toBeInTheDocument();
    save();

    await waitFor(() => expect(router.state.location.pathname).toBe('/routines'));
    const { exercises } = (await repositories.routines.getWithExercises(id))!;
    expect(exercises.map((e) => [e.exerciseId, e.orderIndex])).toEqual([
      [seedId(ROW), 0],
      [seedId(BENCH), 1],
      [seedId(PULLUP), 2],
    ]);
  });

  it('RT02-AC-01 마우스로 핸들을 끌어 맨 위에 놓는다', async () => {
    await setupSaved();
    // jsdom은 레이아웃이 없어 항목마다 높이 100px로 둔다.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: HTMLElement,
    ) {
      const index = Number(this.dataset.itemIndex ?? 0);
      return DOMRect.fromRect({ x: 0, y: index * 100, width: 300, height: 100 });
    });
    const handle = screen.getByRole('button', { name: `${ROW} 순서 변경` });

    fireEvent.pointerDown(handle, { button: 0, pointerType: 'mouse', clientY: 250 });
    fireEvent.pointerMove(window, { clientY: 140 });
    expect(itemNames()).toEqual([BENCH, ROW, PULLUP]);
    fireEvent.pointerMove(window, { clientY: 10 });
    fireEvent.pointerUp(window, { clientY: 10 });

    expect(itemNames()).toEqual([ROW, BENCH, PULLUP]);
    expect(handle).toHaveAttribute('aria-pressed', 'false');
  });

  it('키보드로 든 항목은 Esc로 원래 자리에 돌아간다', async () => {
    await setupSaved();
    const handle = screen.getByRole('button', { name: `${BENCH} 순서 변경` });

    fireEvent.keyDown(handle, { key: ' ' });
    fireEvent.keyDown(handle, { key: 'ArrowDown' });
    expect(itemNames()).toEqual([PULLUP, BENCH, ROW]);
    fireEvent.keyDown(handle, { key: 'Escape' });
    expect(itemNames()).toEqual([BENCH, PULLUP, ROW]);
  });

  it('RT02-AC-02 첫 항목 메뉴는 `위로 이동`이 비활성이고 `아래로 이동`으로 두 번째에 옮긴다', async () => {
    await setupSaved();
    fireEvent.click(screen.getByRole('button', { name: `${BENCH} 메뉴` }));

    const menu = screen.getByRole('menu', { name: `${BENCH} 메뉴` });
    expect(within(menu).getByRole('menuitem', { name: '위로 이동' })).toBeDisabled();
    fireEvent.click(within(menu).getByRole('menuitem', { name: '아래로 이동' }));

    expect(itemNames()).toEqual([PULLUP, BENCH, ROW]);
    const live = screen.getByText(`${BENCH}, 3개 중 2번째`);
    expect(live).toHaveAttribute('aria-live', 'polite');
    // 마지막 항목은 `아래로 이동`이 비활성
    fireEvent.click(screen.getByRole('button', { name: `${ROW} 메뉴` }));
    expect(screen.getByRole('menuitem', { name: '아래로 이동' })).toBeDisabled();
  });

  it('운동이 1개면 핸들과 이동 메뉴가 비활성이다 (T5 4.4절)', async () => {
    await setup(['/routines/new']);
    await pick(BENCH);

    expect(screen.getByRole('button', { name: `${BENCH} 순서 변경` })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: `${BENCH} 메뉴` }));
    expect(screen.getByRole('menuitem', { name: '위로 이동' })).toBeDisabled();
    expect(screen.getByRole('menuitem', { name: '아래로 이동' })).toBeDisabled();
  });

  it('RT02-AC-03 삭제한 운동을 실행 취소하면 원래 위치와 목표값으로 돌아온다', async () => {
    render(<AppToaster />);
    await setupSaved();
    fireEvent.click(screen.getByRole('button', { name: `${PULLUP} 메뉴` }));
    fireEvent.click(screen.getByRole('menuitem', { name: '삭제' }));

    expect(itemNames()).toEqual([BENCH, ROW]);
    expect(await screen.findByText(`${PULLUP}을 뺐어요`)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '실행 취소' }));

    await waitFor(() => expect(itemNames()).toEqual([BENCH, PULLUP, ROW]));
    expect(spin(`${PULLUP} 세트`)).toHaveValue('3');
    expect(spin(`${PULLUP} 횟수`)).toHaveValue('10');
  });

  it('RT02-AC-04 삭제하고 저장하면 그 항목은 soft delete되고 남은 orderIndex는 0부터 연속이다', async () => {
    const { router, db, id } = await setupSaved();
    const before = await db.routineExercises.where('routineId').equals(id).toArray();
    const pullup = before.find((e) => e.exerciseId === seedId(PULLUP))!;

    fireEvent.click(screen.getByRole('button', { name: `${PULLUP} 메뉴` }));
    fireEvent.click(screen.getByRole('menuitem', { name: '삭제' }));
    save();

    await waitFor(() => expect(router.state.location.pathname).toBe('/routines'));
    expect((await db.routineExercises.get(pullup.id))!.deletedAt).not.toBeNull();
    const alive = await db.routineExercises
      .where('routineId')
      .equals(id)
      .filter((e) => e.deletedAt === null)
      .sortBy('orderIndex');
    expect(alive.map((e) => [e.exerciseId, e.orderIndex])).toEqual([
      [seedId(BENCH), 0],
      [seedId(ROW), 1],
    ]);
  });

  it('RT02-AC-05 저장하지 않고 뒤로 가면 확인하고, 취소는 남고 버리기는 저장 없이 나간다', async () => {
    const { router, repositories, id } = await setupSaved();
    fireEvent.click(screen.getByRole('button', { name: `${BENCH} 세트 1세트 늘리기` }));

    fireEvent.click(screen.getByRole('button', { name: '뒤로' }));
    const dialog = await screen.findByRole('alertdialog', { name: '변경 사항을 버릴까요?' });
    fireEvent.click(within(dialog).getByRole('button', { name: '취소' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe(`/routines/${id}/edit`);
    expect(spin(`${BENCH} 세트`)).toHaveValue('5');

    fireEvent.click(screen.getByRole('button', { name: '뒤로' }));
    fireEvent.click(await screen.findByRole('button', { name: '버리기' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/routines'));
    const { exercises } = (await repositories.routines.getWithExercises(id))!;
    expect(exercises[0]!.targetSets).toBe(4);
  });

  it('바꾼 것이 없으면 뒤로 가도 묻지 않는다', async () => {
    const { router } = await setupSaved();
    fireEvent.click(screen.getByRole('button', { name: '뒤로' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/routines'));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('편집 화면은 저장된 이름·메모·목표값으로 열린다', async () => {
    await setupSaved();

    expect(screen.getByRole('heading', { level: 1, name: '루틴 편집' })).toBeInTheDocument();
    expect(nameInput()).toHaveValue('상체 B');
    expect(screen.getByLabelText('메모 (선택)')).toHaveValue('가슴과 등 위주');
    expect(screen.getByText('8/500')).toBeInTheDocument();
    expect(screen.getByText('운동 3개, 10세트')).toBeInTheDocument();
    expect(spin(`${BENCH} 중량`)).toHaveValue('60');
    expect(spin(`${ROW} 횟수`)).toHaveValue('12');
  });
});

describe('S-06 예외 처리 (T5 4.7절)', () => {
  it('없는 루틴을 열면 /routines로 바꾸고 "삭제된 루틴이에요"를 알린다', async () => {
    const info = vi.spyOn(notify, 'info');
    const { router } = await setup(['/routines/no-such/edit']);

    await waitFor(() => expect(router.state.location.pathname).toBe('/routines'));
    expect(info).toHaveBeenCalledWith('삭제된 루틴이에요');
  });

  it('편집 중 다른 곳에서 루틴이 삭제되면 저장 시 오류를 알리고 /routines로 바꾼다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const error = vi.spyOn(notify, 'error');
    const { router, repositories, id } = await setupSaved();
    await repositories.routines.remove(id);
    fireEvent.click(screen.getByRole('button', { name: `${BENCH} 세트 1세트 늘리기` }));
    save();

    await waitFor(() => expect(router.state.location.pathname).toBe('/routines'));
    expect(error).toHaveBeenCalledWith('삭제된 루틴이라 저장하지 못했어요');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('편집 중 다른 곳에서 폼 안의 운동이 삭제되면 `삭제된 운동`을 표시하고 저장 시 오류를 알린다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const error = vi.spyOn(notify, 'error');
    let customId = '';
    let routineId = '';
    const view = await setup(['/routines'], async ({ exercises, routines }) => {
      const custom = await exercises.save({
        name: '케이블 Y 레이즈',
        primaryMuscle: 'SHOULDERS',
        secondaryMuscles: [],
        equipment: 'CABLE',
        trackingType: 'WEIGHT_REPS',
      });
      customId = custom.id;
      routineId = (await routines.save({ name: '어깨' }, [target(BENCH, 3, 10)])).routine.id;
    });
    await act(() => view.router.navigate(`/routines/${routineId}/edit`));
    await screen.findByRole('listitem', { name: BENCH });
    await pick('케이블 Y 레이즈');
    fireEvent.change(nameInput(), { target: { value: '어깨 A' } });

    // 다른 탭에서 운동 삭제. 폼에만 있는 항목이라 연쇄 삭제 대상이 아니다.
    await view.repositories.exercises.remove(customId);
    expect(await within(card('케이블 Y 레이즈')).findByText('삭제된 운동')).toBeInTheDocument();
    save();

    await waitFor(() =>
      expect(error).toHaveBeenCalledWith('삭제된 운동이 있어요. 빼고 저장해 주세요.'),
    );
    expect(view.router.state.location.pathname).toBe(`/routines/${routineId}/edit`);
    expect(nameInput()).toHaveValue('어깨 A');
  });
});
