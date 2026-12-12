import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FitnessDb } from '@/data/dexie/db';
import { EX, SES, STATS_TODAY, statsSession, statsSet } from '@/test/statsFixture';
import { AppToaster, notify } from '@/ui/components/common';
import { createTestRepositories, renderAt } from '../../testUtils';
import { createHistoryDb, createStatsHistoryDb, freeze } from './historyTestUtils';

afterEach(() => {
  act(() => notify.dismiss());
  cleanup();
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

const block = (name: string) => screen.findByRole('region', { name });
const rowsOf = (region: HTMLElement) =>
  within(region)
    .getAllByRole('listitem')
    .map((li) => li.textContent);

describe('S-12 세션 상세 보기 모드 (T6 3.4절)', () => {
  it('세션 정보, 요약 지표, 운동별 세트를 기록 유형별 형식으로 보여 준다', async () => {
    freeze(STATS_TODAY);
    open(await createStatsHistoryDb(), SES.A);

    // 스켈레톤은 한 번 보이면 300ms 유지되므로, 머리글 제목보다 본문이 늦게 보일 수 있다
    expect(await screen.findByRole('heading', { level: 2, name: '상체 A' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: '9월 28일 (월)' })).toBeInTheDocument();
    expect(screen.getByText('19:30 ~ 20:32')).toBeInTheDocument();

    const summary = within(screen.getByLabelText('세션 요약'));
    const pairs = summary
      .getAllByRole('term')
      .map((dt) => [dt.textContent, dt.nextSibling?.textContent]);
    expect(pairs).toEqual([
      ['세션 시간', '1시간 2분'],
      ['볼륨', '1,830 kg'],
      ['총 횟수', '18회'],
      ['총 운동 시간', '01:45'],
      ['세트 수', '7세트'],
    ]);

    const bench = await block('바벨 벤치프레스');
    expect(
      within(bench).getByRole('button', { name: /^1\. 바벨 벤치프레스, 운동 상세$/ }),
    ).toHaveTextContent('1. 바벨 벤치프레스');
    // 워밍업은 W와 집계 제외, 삭제된 세트(a5)는 보이지 않는다
    expect(rowsOf(bench)).toEqual([
      'W40 kg × 12회집계 제외',
      '160 kg × 10회',
      '260 kg × 8회',
      '350 kg × 15회',
    ]);
    expect(
      within(bench).getByRole('listitem', { name: '1세트 60킬로그램 10회' }),
    ).toBeInTheDocument();
    expect(within(bench).getByText('볼륨 1,830 kg')).toBeInTheDocument();

    const pullup = await block('풀업');
    expect(within(pullup).getByRole('button', { name: /^2\. 풀업, 운동 상세$/ })).toHaveTextContent(
      '2. 풀업',
    );
    expect(rowsOf(pullup)).toEqual(['110회', '28회']);
    expect(within(pullup).getByText('총 횟수 18회')).toBeInTheDocument();

    const plank = await block('플랭크');
    expect(rowsOf(plank)).toEqual(['101:00', '200:45']);
    expect(within(plank).getByRole('listitem', { name: '1세트 1분' })).toBeInTheDocument();
    expect(within(plank).getByText('총 운동 시간 01:45')).toBeInTheDocument();
  });

  it('유형별 지표 줄은 해당 유형 세트가 있을 때만 보이고, 자정을 넘긴 종료 시각에는 날짜를 붙인다', async () => {
    freeze(STATS_TODAY);
    open(await createStatsHistoryDb(), SES.B);

    expect(await screen.findByText('23:40 ~ 10월 1일 00:50')).toBeInTheDocument();
    const terms = screen.getAllByRole('term').map((dt) => dt.textContent);
    expect(terms).toEqual(['세션 시간', '볼륨', '세트 수']);
    expect(screen.getByRole('heading', { level: 2, name: '하체 A' })).toBeInTheDocument();
  });

  it('RPE가 있으면 세트 행 오른쪽에 보인다', async () => {
    freeze(STATS_TODAY);
    const db = await createHistoryDb();
    const id = '0193b000-0000-7000-8000-0000000000dd';
    await db.workoutSessions.add(
      statsSession(id, {
        startedAt: '2026-09-29T10:00:00.000Z',
        endedAt: '2026-09-29T10:30:00.000Z',
      }),
    );
    await db.workoutSets.add(statsSet(id, EX.bench, 0, { weight: 60, reps: 10, rpe: 8.5 }));
    open(db, id);

    const bench = await block('바벨 벤치프레스');
    expect(
      within(bench).getByRole('listitem', { name: '1세트 60킬로그램 10회 RPE 8.5' }),
    ).toHaveTextContent('RPE 8.5');
    expect(screen.getByRole('heading', { level: 2, name: '빈 세션' })).toBeInTheDocument();
  });

  it('사용자 정의 운동을 삭제한 뒤에도 운동 이름과 세트가 보이고, 누르면 S-03으로 간다', async () => {
    freeze(STATS_TODAY);
    const db = await createHistoryDb();
    const repos = createTestRepositories(db);
    const custom = await repos.exercises.save({
      name: '내 케이블 로우',
      primaryMuscle: 'BACK',
      secondaryMuscles: [],
      equipment: 'CABLE',
      trackingType: 'WEIGHT_REPS',
    });
    const id = '0193b000-0000-7000-8000-0000000000ee';
    await db.workoutSessions.add(
      statsSession(id, {
        startedAt: '2026-09-29T10:00:00.000Z',
        endedAt: '2026-09-29T10:30:00.000Z',
      }),
    );
    await db.workoutSets.bulkAdd([
      statsSet(id, EX.bench, 0, { weight: 60, reps: 10 }),
      statsSet(id, custom.id, 0, { weight: 40, reps: 12, exerciseOrder: 1 }),
    ]);
    await repos.exercises.remove(custom.id);
    const { router } = open(db, id);

    const row = await block('내 케이블 로우');
    const header = within(row).getByRole('button', { name: /^2\. 내 케이블 로우.*, 운동 상세$/ });
    expect(header).toHaveTextContent('2. 내 케이블 로우삭제된 운동');
    expect(rowsOf(row)).toEqual(['140 kg × 12회']);
    expect(within(row).getByText('볼륨 480 kg')).toBeInTheDocument();
    // 요약 지표에도 들어간다
    expect(screen.getByText('1,080 kg')).toBeInTheDocument();

    fireEvent.click(header);
    await waitFor(() => expect(router.state.location.pathname).toBe(`/exercises/${custom.id}`));
    expect(router.state.historyAction).toBe('PUSH');
  });

  it('운동 블록 헤더를 누르면 S-03 운동 상세로 간다', async () => {
    freeze(STATS_TODAY);
    const { router } = open(await createStatsHistoryDb(), SES.A);

    fireEvent.click(await screen.findByRole('button', { name: /^2\. 풀업, 운동 상세$/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/exercises/${EX.pullup}`));
  });

  it('삭제된 세션 id로 들어오면 /history로 대체 이동하고 안내한다', async () => {
    freeze(STATS_TODAY);
    const db = await createStatsHistoryDb();
    const deletedAt = '2026-09-30T00:00:00.000Z';
    await db.workoutSessions.update(SES.A, { deletedAt });
    await db.workoutSets.where('sessionId').equals(SES.A).modify({ deletedAt });
    const { router } = open(db, SES.A, ['/']);

    await waitFor(() => expect(router.state.location.pathname).toBe('/history'));
    expect(router.state.historyAction).toBe('REPLACE');
    expect(await screen.findByText('삭제되었거나 없는 세션이에요')).toBeInTheDocument();
    // S-11에는 삭제된 세션이 없다
    const thisWeek = await screen.findByRole('region', { name: /^이번 주/ });
    expect(within(thisWeek).getByText('세션 1회 볼륨 1,960 kg')).toBeInTheDocument();
  });

  it('없는 세션 id로 들어와도 /history로 대체 이동한다', async () => {
    freeze(STATS_TODAY);
    const { router } = open(await createStatsHistoryDb(), 'no-such-session');

    await waitFor(() => expect(router.state.location.pathname).toBe('/history'));
    expect(await screen.findByText('삭제되었거나 없는 세션이에요')).toBeInTheDocument();
  });

  it('보는 중에 세션이 삭제되면 /history로 이동한다', async () => {
    freeze(STATS_TODAY);
    const db = await createStatsHistoryDb();
    const { router } = open(db, SES.A);
    await block('풀업');

    await db.workoutSessions.update(SES.A, { deletedAt: '2026-10-01T03:00:00.000Z' });
    await waitFor(() => expect(router.state.location.pathname).toBe('/history'));
  });

  it('진행 중 세션의 id로 들어오면 /workout으로 대체 이동한다', async () => {
    freeze(STATS_TODAY);
    const { router } = open(await createStatsHistoryDb(), SES.C);

    await waitFor(() => expect(router.state.location.pathname).toBe('/workout'));
    expect(router.state.historyAction).toBe('REPLACE');
  });
});
