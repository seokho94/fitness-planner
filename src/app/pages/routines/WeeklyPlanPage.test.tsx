import {
  act,
  cleanup,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FitnessDb } from '@/data/dexie/db';
import type { DayOfWeek, UUID, WeeklyPlan } from '@/domain/types';
import { createTestDb } from '@/test/db';
import { AppToaster, notify } from '@/ui/components/common';
import { createTestRepositories, renderAt } from '../../testUtils';

configure({ asyncUtilTimeout: 10_000 });

// 2026-10-01(목) 10:00 KST. 이번 주는 9/28(월)~10/4(일)
const NOW = new Date('2026-10-01T10:00:00+09:00');
const AT = '2026-09-01T00:00:00.000Z';

let sequence = 0;
function nextId(): UUID {
  return `01999a3c-4444-7000-8000-${String(++sequence).padStart(12, '0')}`;
}

async function addRoutine(db: FitnessDb, name: string, exerciseCount: number, updatedAt = AT) {
  const id = nextId();
  await db.routines.add({ id, createdAt: AT, updatedAt, deletedAt: null, name, note: '' });
  for (let orderIndex = 0; orderIndex < exerciseCount; orderIndex++) {
    await db.routineExercises.add({
      id: nextId(),
      createdAt: AT,
      updatedAt: AT,
      deletedAt: null,
      routineId: id,
      exerciseId: nextId(),
      orderIndex,
      targetSets: 3,
      targetReps: 10,
      targetWeight: null,
      targetDurationSec: null,
      restSec: null,
    });
  }
  return id;
}

async function addPlan(db: FitnessDb, dayOfWeek: DayOfWeek, routineId: UUID) {
  const plan: WeeklyPlan = {
    id: nextId(),
    createdAt: AT,
    updatedAt: AT,
    deletedAt: null,
    dayOfWeek,
    routineId,
  };
  await db.weeklyPlans.add(plan);
  return plan;
}

const alivePlans = async (db: FitnessDb, dayOfWeek: DayOfWeek) =>
  (await db.weeklyPlans.where('dayOfWeek').equals(dayOfWeek).toArray()).filter(
    (p) => p.deletedAt === null,
  );

function draw(db: FitnessDb, path = '/routines/plan') {
  const repositories = createTestRepositories(db);
  const view = renderAt(['/routines', path], { repositories });
  render(<AppToaster />);
  return { ...view, repositories };
}

const DISPLAY = ['월', '화', '수', '목', '금', '토', '일'] as const;

/** 요일 행 버튼. 월요일부터 표시 순서 */
async function rows() {
  const list = await screen.findByRole('list', { name: '요일 목록' });
  return within(list).getAllByRole('button');
}

async function row(day: (typeof DISPLAY)[number]) {
  return (await rows())[DISPLAY.indexOf(day)];
}

async function openSheet(day: (typeof DISPLAY)[number]) {
  fireEvent.click(await row(day));
  return screen.findByRole('radiogroup', { name: `${day}요일 루틴` });
}

async function choose(day: (typeof DISPLAY)[number], option: RegExp) {
  const group = await openSheet(day);
  fireEvent.click(within(group).getByRole('radio', { name: option }));
}

/** 그 문구 토스트의 `실행 취소`를 누른다. 앞 토스트가 닫히는 중이어도 헷갈리지 않게 토스트 안에서 찾는다 */
async function undo(message: string) {
  const text = await screen.findByText(message);
  const toast = text.closest('li') ?? document.body;
  fireEvent.click(within(toast as HTMLElement).getByRole('button', { name: '실행 취소' }));
}

const sheetClosed = () =>
  waitFor(() => expect(screen.queryByRole('radiogroup')).not.toBeInTheDocument());

describe('S-07 주간 계획 (T5 5장, F-RT-04)', () => {
  let db: FitnessDb;
  let upperA: UUID;
  let lowerA: UUID;

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    db = createTestDb();
    upperA = await addRoutine(db, '상체 A', 5, '2026-09-03T00:00:00.000Z');
    lowerA = await addRoutine(db, '하체 A', 4, '2026-09-02T00:00:00.000Z');
  });

  afterEach(() => {
    act(() => {
      notify.dismiss();
    });
    vi.useRealTimers();
  });

  it('월요일부터 일요일까지 7행과 날짜를 보이고 오늘(목) 행을 강조한다', async () => {
    draw(db);
    const all = await rows();
    expect(all.map((b) => b.textContent?.slice(0, 1))).toEqual([...DISPLAY]);
    expect(all[0]).toHaveTextContent('9/28');
    expect(all[6]).toHaveTextContent('10/4');
    expect(
      screen.getByRole('heading', { level: 2, name: '9월 28일 ~ 10월 4일' }),
    ).toBeInTheDocument();

    const today = all[3];
    expect(today).toHaveAttribute('aria-current', 'date');
    expect(today).toHaveTextContent('오늘');
    expect(today).toHaveClass('font-bold');
    expect(all.filter((b) => b.hasAttribute('aria-current'))).toHaveLength(1);
    // 이번 주라 `이번 주로`는 없다
    expect(screen.queryByRole('button', { name: '이번 주로' })).not.toBeInTheDocument();
    // 배정 0개 안내
    expect(screen.getByText('요일을 눌러 루틴을 배정해 보세요')).toBeInTheDocument();
  });

  it('RT04-AC-01 목요일에 배정하면 바로 반영되고 토스트가 뜨며, 새로고침해도 유지된다', async () => {
    draw(db);
    const group = await openSheet('목');
    expect(screen.getByText('매주 목요일에 할 루틴을 고르세요')).toBeInTheDocument();
    // S-05와 같은 순서(updatedAt 최신순) + 맨 끝 휴식
    expect(
      within(group)
        .getAllByRole('radio')
        .map((r) => r.closest('label')?.textContent),
    ).toEqual(['상체 A(운동 5개)', '하체 A(운동 4개)', '휴식 (배정 없음)']);
    expect(within(group).getByRole('radio', { name: /휴식/ })).toBeChecked();

    fireEvent.click(within(group).getByRole('radio', { name: /^상체 A/ }));

    await sheetClosed();
    await waitFor(async () => expect(await row('목')).toHaveTextContent('상체 A'));
    expect(await screen.findByText('목요일에 상체 A를 배정했어요')).toBeInTheDocument();
    const plans = await alivePlans(db, 4);
    expect(plans).toHaveLength(1);
    expect(plans[0]).toMatchObject({ dayOfWeek: 4, routineId: upperA });

    // 새로고침: 화면을 지우고 같은 DB로 다시 그린다
    cleanup();
    draw(db);
    await waitFor(async () => expect(await row('목')).toHaveTextContent('상체 A'));
  });

  it('RT04-AC-02 배정을 바꾸면 같은 레코드의 routineId만 바뀐다', async () => {
    const plan = await addPlan(db, 4, upperA);
    draw(db);
    await waitFor(async () => expect(await row('목')).toHaveTextContent('상체 A'));

    await choose('목', /^하체 A/);

    await waitFor(async () => expect(await row('목')).toHaveTextContent('하체 A'));
    const plans = await alivePlans(db, 4);
    expect(plans).toHaveLength(1);
    expect(plans[0]).toMatchObject({ id: plan.id, routineId: lowerA });
  });

  it('RT04-AC-03 휴식을 고르면 soft delete되고 그 요일은 휴식·배정 없음으로 보인다', async () => {
    const plan = await addPlan(db, 4, upperA);
    draw(db);
    await waitFor(async () => expect(await row('목')).toHaveTextContent('상체 A'));

    await choose('목', /휴식/);

    await sheetClosed();
    await waitFor(async () => expect(await row('목')).toHaveTextContent('휴식'));
    expect(await row('목')).toHaveTextContent('배정 없음');
    expect(await screen.findByText('목요일을 휴식일로 바꿨어요')).toBeInTheDocument();
    expect((await db.weeklyPlans.get(plan.id))?.deletedAt).not.toBeNull();
    expect(await alivePlans(db, 4)).toHaveLength(0);
  });

  it('RT04-AC-04 같은 루틴을 여러 요일에 배정할 수 있다', async () => {
    await addPlan(db, 1, upperA);
    draw(db);
    await waitFor(async () => expect(await row('월')).toHaveTextContent('상체 A'));

    await choose('목', /^상체 A/);

    await waitFor(async () => expect(await row('목')).toHaveTextContent('상체 A'));
    expect(await row('월')).toHaveTextContent('상체 A');
  });

  it('RT04-AC-05 일요일 배정은 7번째 행에 보인다', async () => {
    await addPlan(db, 0, lowerA);
    draw(db);
    await waitFor(async () => expect((await rows())[6]).toHaveTextContent('하체 A'));
    expect((await rows())[6]).toHaveTextContent(/^일/);
  });

  it('RT04-AC-06 ?week가 월요일이 아니면 그 주 월요일로 replace한다', async () => {
    const { router } = draw(db, '/routines/plan?week=2026-10-01');
    await waitFor(() => expect(router.state.location.search).toBe('?week=2026-09-28'));
    expect(router.state.historyAction).toBe('REPLACE');
    expect(
      await screen.findByRole('heading', { level: 2, name: '9월 28일 ~ 10월 4일' }),
    ).toBeInTheDocument();
  });

  it('?week=2026-09-28이면 9/28(월)~10/4(일)을 보인다', async () => {
    vi.setSystemTime(new Date('2026-12-08T10:00:00+09:00'));
    const { router } = draw(db, '/routines/plan?week=2026-09-28');
    const all = await rows();
    expect(all[0]).toHaveTextContent(/^월9\/28/);
    expect(all[6]).toHaveTextContent(/^일10\/4/);
    expect(
      screen.getByRole('heading', { level: 2, name: '9월 28일 ~ 10월 4일' }),
    ).toBeInTheDocument();
    expect(router.state.location.search).toBe('?week=2026-09-28');
    // 이번 주가 아니라 오늘 강조가 없고 `이번 주로`가 보인다
    expect(all.some((b) => b.hasAttribute('aria-current'))).toBe(false);
    expect(screen.getByRole('button', { name: '이번 주로' })).toBeInTheDocument();
  });

  it.each(['2026-13-01', 'abc'])(
    '?week=%s는 파라미터를 지우고 이번 주로 replace한다',
    async (value) => {
      const { router } = draw(db, `/routines/plan?week=${value}`);
      await waitFor(() => expect(router.state.location.search).toBe(''));
      expect(router.state.historyAction).toBe('REPLACE');
      expect(
        await screen.findByRole('heading', { level: 2, name: '9월 28일 ~ 10월 4일' }),
      ).toBeInTheDocument();
    },
  );

  it('이전 주·다음 주로 이동하면 ?week를 push하고, 이번 주로 버튼으로 돌아온다', async () => {
    await addPlan(db, 4, upperA);
    const { router } = draw(db);
    await rows();

    fireEvent.click(screen.getByRole('button', { name: '다음 주' }));
    await waitFor(() => expect(router.state.location.search).toBe('?week=2026-10-05'));
    expect(router.state.historyAction).toBe('PUSH');
    expect(
      screen.getByRole('heading', { level: 2, name: '10월 5일 ~ 10월 11일' }),
    ).toBeInTheDocument();
    // 배정은 매주 같다
    expect(await row('목')).toHaveTextContent('상체 A');

    fireEvent.click(screen.getByRole('button', { name: '이전 주' }));
    fireEvent.click(screen.getByRole('button', { name: '이전 주' }));
    await waitFor(() => expect(router.state.location.search).toBe('?week=2026-09-21'));

    fireEvent.click(screen.getByRole('button', { name: '이번 주로' }));
    await waitFor(() => expect(router.state.location.search).toBe(''));
    expect(
      screen.getByRole('heading', { level: 2, name: '9월 28일 ~ 10월 4일' }),
    ).toBeInTheDocument();
  });

  it('RT04-AC-07 루틴을 삭제하면 그 루틴의 요일은 휴식이 된다', async () => {
    const monday = await addPlan(db, 1, upperA);
    const thursday = await addPlan(db, 4, upperA);
    const { repositories } = draw(db);
    await waitFor(async () => expect(await row('목')).toHaveTextContent('상체 A'));

    await act(() => repositories.routines.remove(upperA));

    await waitFor(async () => expect(await row('월')).toHaveTextContent('휴식'));
    expect(await row('목')).toHaveTextContent('휴식');
    const deletedAt = (await db.routines.get(upperA))?.deletedAt;
    expect(deletedAt).not.toBeNull();
    expect((await db.weeklyPlans.get(monday.id))?.deletedAt).toBe(deletedAt);
    expect((await db.weeklyPlans.get(thursday.id))?.deletedAt).toBe(deletedAt);
  });

  it('RT04-AC-08 변경 직후 실행 취소하면 이전 루틴으로 돌아온다', async () => {
    await addPlan(db, 4, upperA);
    draw(db);
    await waitFor(async () => expect(await row('목')).toHaveTextContent('상체 A'));

    await choose('목', /^하체 A/);
    await waitFor(async () => expect(await row('목')).toHaveTextContent('하체 A'));
    await undo('목요일에 하체 A를 배정했어요');

    await waitFor(async () => expect((await alivePlans(db, 4))[0]?.routineId).toBe(upperA));
    await waitFor(async () => expect(await row('목')).toHaveTextContent('상체 A'));
    expect(await alivePlans(db, 4)).toHaveLength(1);
  });

  it('새 배정을 실행 취소하면 휴식일로, 휴식 지정을 실행 취소하면 같은 레코드를 되살린다', async () => {
    const plan = await addPlan(db, 1, upperA);
    draw(db);
    await waitFor(async () => expect(await row('월')).toHaveTextContent('상체 A'));

    await choose('월', /휴식/);
    await waitFor(async () => expect(await row('월')).toHaveTextContent('휴식'));
    await undo('월요일을 휴식일로 바꿨어요');
    await waitFor(async () => expect((await db.weeklyPlans.get(plan.id))?.deletedAt).toBeNull());
    await waitFor(async () => expect(await row('월')).toHaveTextContent('상체 A'));

    act(() => {
      notify.dismiss();
    });
    await choose('수', /^하체 A/);
    // 배정이 보인 뒤에 되돌려야 '휴식' 확인이 배정 전 화면에 걸려 넘어가지 않는다
    await waitFor(async () => expect(await row('수')).toHaveTextContent('하체 A'));
    await undo('수요일에 하체 A를 배정했어요');
    await waitFor(async () => expect(await alivePlans(db, 3)).toHaveLength(0));
    await waitFor(async () => expect(await row('수')).toHaveTextContent('휴식'));
  });

  it('실행 취소 전에 그 요일이 다시 바뀌었으면 되돌리지 않고 알린다', async () => {
    draw(db);
    await choose('목', /^상체 A/);
    await screen.findByText('목요일에 상체 A를 배정했어요');
    // 다른 탭에서 바꾼 경우
    await act(() => createTestRepositories(db).weeklyPlans.assign(4, lowerA));

    await undo('목요일에 상체 A를 배정했어요');

    expect(
      await screen.findByText('이미 다른 루틴이 배정되어 되돌리지 않았어요'),
    ).toBeInTheDocument();
    expect((await alivePlans(db, 4))[0].routineId).toBe(lowerA);
  });

  it('현재 선택을 다시 누르면 저장 없이 닫는다', async () => {
    const plan = await addPlan(db, 4, upperA);
    draw(db);
    await waitFor(async () => expect(await row('목')).toHaveTextContent('상체 A'));

    await choose('목', /^상체 A/);

    await sheetClosed();
    expect(await db.weeklyPlans.get(plan.id)).toEqual(plan);
    expect(screen.queryByText('목요일에 상체 A를 배정했어요')).not.toBeInTheDocument();
  });

  it('방향키로 포커스만 옮기면 저장하지 않고, 누르거나 Space로 고르면 저장한다', async () => {
    const { repositories } = draw(db);
    const assign = vi.spyOn(repositories.weeklyPlans, 'assign');
    const unassign = vi.spyOn(repositories.weeklyPlans, 'unassign');
    const group = await openSheet('목');
    const [first, second, third] = within(group).getAllByRole('radio');

    act(() => first.focus());
    fireEvent.keyDown(first, { key: 'ArrowDown' });
    act(() => second.focus());
    fireEvent.keyDown(second, { key: 'ArrowDown' });
    act(() => third.focus());

    expect(assign).not.toHaveBeenCalled();
    expect(unassign).not.toHaveBeenCalled();
    expect(screen.getByRole('radiogroup', { name: '목요일 루틴' })).toBeInTheDocument();
    expect(third).toHaveFocus();

    // 방향키를 떼고 Space(브라우저는 button의 click으로 보낸다)로 고른다
    fireEvent.keyUp(third, { key: 'ArrowDown' });
    act(() => second.focus());
    fireEvent.keyDown(second, { key: ' ' });
    fireEvent.keyUp(second, { key: ' ' });
    fireEvent.click(second);

    await sheetClosed();
    expect(assign).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith(4, lowerA);
    await waitFor(async () => expect(await row('목')).toHaveTextContent('하체 A'));
  });

  it('시트의 루틴 편집은 배정된 루틴의 S-06으로 가고, 휴식일이면 비활성이다', async () => {
    await addPlan(db, 1, upperA);
    const { router } = draw(db);

    await openSheet('화');
    expect(screen.getByRole('button', { name: '루틴 편집' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '닫기' }));
    await sheetClosed();

    await waitFor(async () => expect(await row('월')).toHaveTextContent('상체 A'));
    await openSheet('월');
    fireEvent.click(screen.getByRole('button', { name: '루틴 편집' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(`/routines/${upperA}/edit`));
  });

  it('고른 루틴이 그 사이 삭제됐으면 시트에 오류를 보이고 닫지 않는다 (T5 5.5절)', async () => {
    draw(db);
    const group = await openSheet('목');
    const radio = within(group).getByRole('radio', { name: /^하체 A/ });
    await act(() => db.routines.update(lowerA, { deletedAt: AT }));

    fireEvent.click(radio);

    expect(
      await screen.findByText('삭제된 루틴이에요. 다른 루틴을 골라 주세요'),
    ).toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: '목요일 루틴' })).toBeInTheDocument();
    await waitFor(() =>
      expect(within(group).queryByRole('radio', { name: /^하체 A/ })).not.toBeInTheDocument(),
    );
    expect(await alivePlans(db, 4)).toHaveLength(0);
  });

  it('저장이 실패하면 시트를 연 채 오류를 보이고 다시 시도 토스트를 띄운다 (T5 5.6절)', async () => {
    const { repositories } = draw(db);
    const assign = vi
      .spyOn(repositories.weeklyPlans, 'assign')
      .mockRejectedValueOnce(new Error('DB 오류'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await choose('목', /^상체 A/);

    const sheet = await screen.findByRole('radiogroup', { name: '목요일 루틴' });
    await waitFor(() => expect(screen.getAllByText('저장하지 못했어요')).toHaveLength(2));
    expect(sheet).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    await sheetClosed();
    await waitFor(async () => expect(await row('목')).toHaveTextContent('상체 A'));
    expect(assign).toHaveBeenCalledTimes(2);
  });

  it('루틴이 없으면 요일 목록 대신 빈 상태와 루틴 만들기를 보인다', async () => {
    const empty = createTestDb();
    const { router } = draw(empty);
    expect(await screen.findByText('배정할 루틴이 없어요')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: '요일 목록' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '루틴 만들기' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/routines/new'));
  });
});

describe('S-07 완료 현황 (T5 7.2절, F-RT-05)', () => {
  let db: FitnessDb;
  let upperA: UUID;
  let lowerA: UUID;

  /** 로컬 시각에 시작해 끝난 세션 */
  async function addCompleted(startedAt: string, routineId: UUID | null) {
    const at = new Date(startedAt).toISOString();
    await db.workoutSessions.add({
      id: nextId(),
      createdAt: at,
      updatedAt: at,
      deletedAt: null,
      routineId,
      status: 'COMPLETED',
      startedAt: at,
      endedAt: at,
      note: '',
      restTimerEndsAt: null,
    });
  }

  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    db = createTestDb();
    upperA = await addRoutine(db, '상체 A', 5, '2026-09-03T00:00:00.000Z');
    lowerA = await addRoutine(db, '하체 A', 4, '2026-09-02T00:00:00.000Z');
    // 월·화·목·토 배정, 월·화 완료 (T5 7.2절 예시)
    await addPlan(db, 1, upperA);
    await addPlan(db, 2, lowerA);
    await addPlan(db, 4, upperA);
    await addPlan(db, 6, lowerA);
    await addCompleted('2026-09-28T19:00:00+09:00', upperA);
    await addCompleted('2026-09-29T19:00:00+09:00', lowerA);
  });

  afterEach(() => {
    act(() => {
      notify.dismiss();
    });
    vi.useRealTimers();
  });

  it('예시 데이터: `이번 주 2/4 완료`, 월·화 완료, 목 오늘, 토 예정', async () => {
    draw(db);
    expect(await screen.findByText('2/4 완료')).toBeInTheDocument();
    expect(screen.getByText('이번 주')).toBeInTheDocument();
    await waitFor(async () => expect(await row('월')).toHaveTextContent('완료'));
    expect(await row('화')).toHaveTextContent('하체 A완료');
    expect(await row('목')).toHaveTextContent('상체 A오늘');
    expect(await row('토')).toHaveTextContent('하체 A예정');
    for (const day of ['수', '금', '일'] as const) {
      expect(await row(day)).toHaveTextContent('휴식');
    }
  });

  it('오늘이 금요일이고 목요일 운동을 하지 않았으면 목요일은 놓침', async () => {
    vi.setSystemTime(new Date('2026-10-02T10:00:00+09:00'));
    draw(db);
    await waitFor(async () => expect(await row('목')).toHaveTextContent('상체 A놓침'));
  });

  it('지난주 미완료 요일에는 놓침을 표시하지 않고 `이 주 N/M 완료`를 보인다', async () => {
    draw(db, '/routines/plan?week=2026-09-21');
    expect(await screen.findByText('0/4 완료')).toBeInTheDocument();
    expect(screen.getByText('이 주')).toBeInTheDocument();
    expect(await row('월')).toHaveTextContent(/상체 A$/);
    expect(screen.queryByText('놓침')).not.toBeInTheDocument();
  });

  it('다음 주는 배정 있는 날을 모두 예정으로 보인다', async () => {
    draw(db, '/routines/plan?week=2026-10-05');
    expect(await screen.findByText('0/4 완료')).toBeInTheDocument();
    for (const day of ['월', '화', '목', '토'] as const) {
      await waitFor(async () => expect(await row(day)).toHaveTextContent('예정'));
    }
  });

  it('휴식일에 한 운동은 완료로 보이지만 분자에 넣지 않는다', async () => {
    await addCompleted('2026-09-30T19:00:00+09:00', null);
    draw(db);
    expect(await screen.findByText('2/4 완료')).toBeInTheDocument();
    await waitFor(async () => expect(await row('수')).toHaveTextContent('완료'));
  });
});
