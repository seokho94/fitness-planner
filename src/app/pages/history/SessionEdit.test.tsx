import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FitnessDb } from '@/data/dexie/db';
import { EX, SES, STATS_SETS_BY_LABEL, STATS_TODAY } from '@/test/statsFixture';
import { AppToaster, notify } from '@/ui/components/common';
import { createTestRepositories, renderAt } from '../../testUtils';
import { createStatsHistoryDb, freeze } from './historyTestUtils';

afterEach(() => {
  act(() => notify.dismiss());
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function open(db: FitnessDb, sessionId: string, entries: string[] = []) {
  const repositories = createTestRepositories(db);
  render(<AppToaster />);
  return {
    ...renderAt([...entries, `/history/sessions/${sessionId}`], { repositories }),
    repositories,
  };
}

const A2 = STATS_SETS_BY_LABEL.a2!;
const block = (name: string) => screen.findByRole('region', { name });
const spin = (name: string) => screen.getByRole('spinbutton', { name }) as HTMLInputElement;
const saveButton = () => screen.getByRole('button', { name: '저장' });

/** 직접 입력: 포커스 → 값 → blur */
function typeInto(input: HTMLInputElement, value: string) {
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
}

async function openMenu(item: '수정' | '세션 삭제') {
  const more = await screen.findByRole('button', { name: '더보기' });
  await waitFor(() => expect(more).toBeEnabled());
  fireEvent.keyDown(more, { key: 'Enter' });
  fireEvent.click(await screen.findByRole('menuitem', { name: item }));
}

const aliveSets = (db: FitnessDb, sessionId: string) =>
  db.workoutSets
    .where('sessionId')
    .equals(sessionId)
    .filter((s) => s.deletedAt === null)
    .toArray();

describe('S-12 수정 모드 (T6 3.4절, 5.3.7절)', () => {
  it('세트 중량을 고쳐 저장하면 요약·S-11 볼륨·S-03 추이가 다시 계산된다', async () => {
    freeze(STATS_TODAY);
    const db = await createStatsHistoryDb();
    const { router } = open(db, SES.A, ['/history']);
    await block('풀업');

    await openMenu('수정');
    expect(screen.getByRole('heading', { level: 1, name: '세션 수정' })).toBeInTheDocument();
    // 수정 모드에서는 요약 지표를 숨긴다
    expect(screen.queryByLabelText('세션 요약')).not.toBeInTheDocument();
    typeInto(spin('바벨 벤치프레스 1세트 중량'), '62.5');
    fireEvent.click(saveButton());

    expect(await screen.findByText('저장했어요')).toBeInTheDocument();
    expect(await screen.findByText('볼륨 1,855 kg')).toBeInTheDocument();
    expect(await db.workoutSets.get(A2.id)).toMatchObject({
      weight: 62.5,
      reps: 10,
      completedAt: A2.completedAt,
    });

    // S-11: 이번 주 머리글 볼륨(A 1,855 + B 1,960)
    act(() => void router.navigate('/history'));
    const thisWeek = await screen.findByRole('region', { name: /^이번 주/ });
    expect(await within(thisWeek).findByText('세션 2회 볼륨 3,815 kg')).toBeInTheDocument();

    // S-03 볼륨 추이: 가장 최근 세션 A의 벤치프레스 볼륨
    act(() => void router.navigate(`/exercises/${EX.bench}?metric=volume`));
    await waitFor(() =>
      expect(screen.getByText(/^최근/).parentElement).toHaveTextContent('최근 1,855 kg'),
    );
  });

  it('추가한 세트는 완료 상태로 종료 시각에 기록된다', async () => {
    freeze(STATS_TODAY);
    const db = await createStatsHistoryDb();
    open(db, SES.A);
    await block('풀업');

    await openMenu('수정');
    fireEvent.click(screen.getByRole('button', { name: '풀업 세트 추가' }));
    expect(spin('풀업 3세트 횟수').value).toBe('8');
    fireEvent.click(saveButton());

    expect(await screen.findByText('저장했어요')).toBeInTheDocument();
    const pullups = (await aliveSets(db, SES.A)).filter((s) => s.exerciseId === EX.pullup);
    expect(pullups.find((s) => s.setOrder === 2)).toMatchObject({
      reps: 8,
      isCompleted: true,
      completedAt: '2026-09-28T11:32:00.000Z',
      setType: 'NORMAL',
    });
    expect(await screen.findByText('총 횟수 26회')).toBeInTheDocument();
  });

  it('필수 값을 비우거나 시각 순서가 틀리면 저장하지 않고 첫 오류 칸으로 포커스한다', async () => {
    freeze(STATS_TODAY);
    const db = await createStatsHistoryDb();
    open(db, SES.A);
    await block('풀업');

    await openMenu('수정');
    const weight = spin('바벨 벤치프레스 1세트 중량');
    typeInto(weight, '');
    fireEvent.change(screen.getByLabelText('종료 시각'), { target: { value: '18:30' } });
    fireEvent.click(saveButton());

    expect(await screen.findByText('중량을 입력해 주세요')).toBeInTheDocument();
    expect(screen.getByText('종료는 시작 이후여야 해요')).toBeInTheDocument();
    expect(weight).toHaveAttribute('aria-invalid', 'true');
    // 시각 칸이 화면에서 먼저다
    expect(screen.getByLabelText('종료 날짜')).toHaveFocus();
    expect(screen.getByRole('heading', { level: 1, name: '세션 수정' })).toBeInTheDocument();
    expect(screen.queryByText('저장하지 못했어요')).not.toBeInTheDocument();
    expect((await db.workoutSets.get(A2.id))?.weight).toBe(60);
    expect((await db.workoutSessions.get(SES.A))?.endedAt).toBe('2026-09-28T11:32:00.000Z');
  });

  it('시작 날짜를 옮기면 세션 날짜와 세트 completedAt이 함께 옮겨진다', async () => {
    freeze(STATS_TODAY);
    const db = await createStatsHistoryDb();
    open(db, SES.A);
    await block('풀업');

    await openMenu('수정');
    fireEvent.change(screen.getByLabelText('시작 날짜'), { target: { value: '2026-09-26' } });
    fireEvent.change(screen.getByLabelText('종료 날짜'), { target: { value: '2026-09-26' } });
    fireEvent.click(saveButton());

    expect(
      await screen.findByRole('heading', { level: 1, name: '9월 26일 (토)' }),
    ).toBeInTheDocument();
    expect((await db.workoutSessions.get(SES.A))?.startedAt).toBe('2026-09-26T10:30:00.000Z');
    expect((await db.workoutSets.get(A2.id))?.completedAt).toBe(
      new Date(Date.parse(A2.completedAt!) - 2 * 86_400_000).toISOString(),
    );
  });

  it('저장에 실패하면 입력 값을 유지하고 다시 시도할 수 있다', async () => {
    freeze(STATS_TODAY);
    const db = await createStatsHistoryDb();
    const { repositories } = open(db, SES.A);
    await block('풀업');
    const update = vi
      .spyOn(repositories.sessions, 'updateCompleted')
      .mockRejectedValueOnce(new Error('disk'));
    vi.spyOn(console, 'error').mockImplementation(() => {});

    await openMenu('수정');
    typeInto(spin('바벨 벤치프레스 1세트 중량'), '65');
    fireEvent.click(saveButton());

    expect(await screen.findByText('저장하지 못했어요')).toBeInTheDocument();
    expect(spin('바벨 벤치프레스 1세트 중량').value).toBe('65');
    await waitFor(() => expect(saveButton()).toBeEnabled());
    expect((await db.workoutSets.get(A2.id))?.weight).toBe(60);

    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByText('저장했어요')).toBeInTheDocument();
    expect(update).toHaveBeenCalledTimes(2);
    expect((await db.workoutSets.get(A2.id))?.weight).toBe(65);
  });

  it('저장하지 않은 변경이 있으면 화면 이동 전에 확인하고, 취소하면 버리기 확인 뒤 보기 모드로 돌아간다', async () => {
    freeze(STATS_TODAY);
    const db = await createStatsHistoryDb();
    const { router } = open(db, SES.A);
    await block('풀업');

    await openMenu('수정');
    typeInto(spin('바벨 벤치프레스 1세트 중량'), '65');
    act(() => void router.navigate('/'));

    const blocked = await screen.findByRole('alertdialog', { name: '변경 사항을 버릴까요?' });
    expect(router.state.location.pathname).toBe(`/history/sessions/${SES.A}`);
    fireEvent.click(within(blocked).getByRole('button', { name: '취소' }));

    fireEvent.click(screen.getByRole('button', { name: '취소' }));
    const confirm = await screen.findByRole('alertdialog', { name: '변경 사항을 버릴까요?' });
    fireEvent.click(within(confirm).getByRole('button', { name: '버리기' }));

    expect(await screen.findByLabelText('세션 요약')).toBeInTheDocument();
    expect((await db.workoutSets.get(A2.id))?.weight).toBe(60);
  });

  it('바꾼 것 없이 저장하면 DB에 쓰지 않고 보기 모드로 돌아간다', async () => {
    freeze(STATS_TODAY);
    const db = await createStatsHistoryDb();
    const { repositories } = open(db, SES.A);
    await block('풀업');
    const update = vi.spyOn(repositories.sessions, 'updateCompleted');

    await openMenu('수정');
    fireEvent.click(saveButton());

    expect(await screen.findByLabelText('세션 요약')).toBeInTheDocument();
    expect(update).not.toHaveBeenCalled();
  });
});

describe('S-12 세트·세션 삭제 (T6 5.3.4절)', () => {
  it('세트를 지우면 실행 취소로 되돌릴 수 있고, 모두 지우고 저장하면 세션 삭제를 확인한다', async () => {
    freeze(STATS_TODAY);
    const db = await createStatsHistoryDb();
    const { router } = open(db, SES.B);
    await block('바벨 백 스쿼트');

    await openMenu('수정');
    const editBlock = () => screen.getByRole('region', { name: '바벨 백 스쿼트' });
    const weights = () => within(editBlock()).getAllByRole('spinbutton', { name: /중량$/ });
    fireEvent.click(within(editBlock()).getByRole('button', { name: '1세트 삭제' }));
    expect(await screen.findByText('세트를 삭제했어요')).toBeInTheDocument();
    expect(weights()).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: '실행 취소' }));
    await waitFor(() => expect(weights()).toHaveLength(3));

    for (let i = 0; i < 3; i++) {
      fireEvent.click(within(editBlock()).getAllByRole('button', { name: /세트 삭제$/ })[0]!);
    }
    expect(screen.queryByRole('region', { name: '바벨 백 스쿼트' })).not.toBeInTheDocument();
    fireEvent.click(saveButton());

    const dialog = await screen.findByRole('alertdialog', { name: '기록된 세트가 없어요' });
    fireEvent.click(within(dialog).getByRole('button', { name: '세션 삭제' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/history'));
    expect(router.state.historyAction).toBe('REPLACE');
    const deleted = await db.workoutSessions.get(SES.B);
    expect(deleted?.deletedAt).not.toBeNull();
    const sets = await db.workoutSets.where('sessionId').equals(SES.B).toArray();
    expect(sets).toHaveLength(3);
    expect(sets.every((s) => s.deletedAt === deleted?.deletedAt)).toBe(true);
    expect(await screen.findByText('세션을 삭제했어요')).toBeInTheDocument();
    expect(screen.queryByText('삭제되었거나 없는 세션이에요')).not.toBeInTheDocument();
  });

  it('세션을 삭제하면 /history로 대체 이동하고, 실행 취소하면 진행 중 세션이 있어도 COMPLETED로 되살아난다', async () => {
    freeze(STATS_TODAY);
    // SES.C는 진행 중 세션이다
    const db = await createStatsHistoryDb();
    const { router } = open(db, SES.A, ['/history']);
    await block('풀업');

    await openMenu('세션 삭제');
    const dialog = await screen.findByRole('alertdialog', { name: '세션을 삭제할까요?' });
    expect(
      within(dialog).getByText(
        '9월 28일 상체 A 세션과 세트 8개가 삭제됩니다. 통계에서도 빠집니다.',
      ),
    ).toBeInTheDocument();
    await waitFor(() => expect(within(dialog).getByRole('button', { name: '취소' })).toHaveFocus());
    fireEvent.click(within(dialog).getByRole('button', { name: '삭제' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/history'));
    expect(router.state.historyAction).toBe('REPLACE');
    const deleted = await db.workoutSessions.get(SES.A);
    expect(deleted?.status).toBe('COMPLETED');
    expect(deleted?.deletedAt).not.toBeNull();
    const removed = await db.workoutSets
      .where('sessionId')
      .equals(SES.A)
      .filter((s) => s.deletedAt === deleted?.deletedAt)
      .toArray();
    expect(removed).toHaveLength(8);
    const thisWeek = await screen.findByRole('region', { name: /^이번 주/ });
    expect(await within(thisWeek).findByText('세션 1회 볼륨 1,960 kg')).toBeInTheDocument();

    fireEvent.click(await screen.findByRole('button', { name: '실행 취소' }));

    expect(await screen.findByText('세션을 되살렸어요')).toBeInTheDocument();
    expect(await db.workoutSessions.get(SES.A)).toMatchObject({
      status: 'COMPLETED',
      deletedAt: null,
    });
    expect(await aliveSets(db, SES.A)).toHaveLength(8);
    expect(await within(thisWeek).findByText('세션 2회 볼륨 3,790 kg')).toBeInTheDocument();
  });

  it('수정 중에 세션이 삭제되면 /history로 이동하고 변경을 저장하지 못했다고 알린다', async () => {
    freeze(STATS_TODAY);
    const db = await createStatsHistoryDb();
    const { router } = open(db, SES.A);
    await block('풀업');

    await openMenu('수정');
    typeInto(spin('바벨 벤치프레스 1세트 중량'), '65');
    await db.workoutSessions.update(SES.A, { deletedAt: '2026-10-01T03:00:00.000Z' });

    await waitFor(() => expect(router.state.location.pathname).toBe('/history'));
    expect(
      await screen.findByText('세션이 삭제되어 변경 사항을 저장하지 못했어요'),
    ).toBeInTheDocument();
  });
});
