// S-11 캘린더 보기 (T7 5.1절, F-ST-02)
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FitnessDb } from '@/data/dexie/db';
import { SES, STATS_TODAY, statsSession } from '@/test/statsFixture';
import { notify } from '@/ui/components/common';
import { createTestRepositories, renderAt } from '../../testUtils';
import { createHistoryDb, createStatsHistoryDb, freeze, ROUTINE } from './historyTestUtils';

afterEach(() => {
  act(() => notify.dismiss());
  cleanup();
  vi.useRealTimers();
});

function open(db: FitnessDb, path = '/history?view=calendar&month=2026-09') {
  return renderAt([path], { repositories: createTestRepositories(db) });
}

const monthTitle = (name: string) => screen.findByRole('heading', { level: 2, name });
const summary = () => screen.getByTestId('calendar-month-summary');
/** 운동 표시가 있는 날의 이름 */
const markedDays = () =>
  [...document.querySelectorAll('[data-date]')]
    .map((el) => el.getAttribute('aria-label') ?? '')
    .filter((label) => label.includes('운동'));

describe('S-11 캘린더 (T7 5.1절)', () => {
  it('5.1절 예시: 9월 27·28·30일에 표시하고 월 요약은 운동 3회 볼륨 6,240 kg', async () => {
    freeze(STATS_TODAY);
    open(await createStatsHistoryDb());

    await monthTitle('2026년 9월');
    expect(markedDays()).toEqual([
      '9월 27일, 운동 1회',
      '9월 28일, 운동 1회',
      '9월 30일, 운동 1회',
    ]);
    expect(summary()).toHaveTextContent('9월 운동 3회 볼륨 6,240 kg');
    // 월요일 시작
    const head = screen.getAllByRole('columnheader').map((th) => th.textContent);
    expect(head).toEqual(['월', '화', '수', '목', '금', '토', '일']);
  });

  it('9/21·9/23·9/27 세션이 그날 칸에 표시된다', async () => {
    freeze(STATS_TODAY);
    const db = await createHistoryDb();
    await db.workoutSessions.bulkAdd([
      statsSession('0193b000-0000-7000-8000-0000000000c1', {
        startedAt: '2026-09-21T10:00:00.000Z',
        endedAt: '2026-09-21T11:00:00.000Z',
      }),
      statsSession('0193b000-0000-7000-8000-0000000000c2', {
        startedAt: '2026-09-23T10:00:00.000Z',
        endedAt: '2026-09-23T11:00:00.000Z',
      }),
      statsSession('0193b000-0000-7000-8000-0000000000c3', {
        startedAt: '2026-09-27T13:00:00.000Z',
        endedAt: '2026-09-27T13:55:00.000Z',
      }),
    ]);
    open(db);

    await monthTitle('2026년 9월');
    await waitFor(() =>
      expect(markedDays()).toEqual([
        '9월 21일, 운동 1회',
        '9월 23일, 운동 1회',
        '9월 27일, 운동 1회',
      ]),
    );
    // 세트가 없으면 볼륨 –
    expect(summary()).toHaveTextContent('9월 운동 3회 볼륨 –');
  });

  it('자정을 넘긴 세션은 시작한 9월 30일에 있고, 10월 1일에는 없다(진행 중 세션 C도 없다)', async () => {
    freeze(STATS_TODAY);
    open(await createStatsHistoryDb(), '/history?view=calendar&month=2026-10');

    await monthTitle('2026년 10월');
    expect(markedDays()).toEqual([]);
    expect(summary()).toHaveTextContent('이번 달에는 운동 기록이 없어요');
    // 오늘은 테두리, 미래 날짜는 누를 수 없다
    const day1 = document.querySelector('[data-date="2026-10-01"]')!;
    expect(day1).toHaveClass('border-primary');
    expect(document.querySelector('[data-date="2026-10-02"]')!.tagName).toBe('DIV');
  });

  it('month 파라미터로 달을 옮기면 URL이 replace로 바뀌고, 그 URL로 다시 열어도 같은 달이다', async () => {
    freeze(STATS_TODAY);
    const db = await createStatsHistoryDb();
    const { router } = open(db, '/history?view=calendar');

    await monthTitle('2026년 10월');
    // 이번 달보다 뒤로는 갈 수 없다
    expect(screen.getByRole('button', { name: '다음 달' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '이전 달' }));

    await monthTitle('2026년 9월');
    expect(router.state.location.search).toBe('?view=calendar&month=2026-09');
    expect(router.state.historyAction).toBe('REPLACE');
    // 첫 세션이 있는 9월보다 앞으로는 갈 수 없다
    expect(screen.getByRole('button', { name: '이전 달' })).toBeDisabled();

    // 새로고침: 같은 URL로 처음부터 연다
    cleanup();
    open(db, `/history${router.state.location.search}`);
    await monthTitle('2026년 9월');
    expect(summary()).toHaveTextContent('9월 운동 3회 볼륨 6,240 kg');
  });

  it('갈 수 없는 달·잘못된 값은 범위 안 달로 고쳐 쓴다', async () => {
    freeze(STATS_TODAY);
    const db = await createStatsHistoryDb();
    const { router } = open(db, '/history?view=calendar&month=2026-03');
    await waitFor(() => expect(router.state.location.search).toBe('?view=calendar&month=2026-09'));
    await monthTitle('2026년 9월');

    cleanup();
    const second = open(db, '/history?view=calendar&month=2027-01');
    await waitFor(() =>
      expect(second.router.state.location.search).toBe('?view=calendar&month=2026-10'),
    );
  });

  it('세션이 1개인 날을 누르면 S-12로 간다', async () => {
    freeze(STATS_TODAY);
    const { router } = open(await createStatsHistoryDb());

    await monthTitle('2026년 9월');
    fireEvent.click(screen.getByRole('link', { name: '9월 28일, 운동 1회' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/history/sessions/${SES.A}`));
  });

  it('세션이 2개 이상인 날은 숫자 배지와 그날 세션 목록 시트를 연다', async () => {
    freeze(STATS_TODAY);
    const db = await createStatsHistoryDb();
    await db.workoutSessions.add(
      statsSession('0193b000-0000-7000-8000-0000000000d1', {
        routineId: ROUTINE.upperA,
        startedAt: '2026-09-28T01:00:00.000Z',
        endedAt: '2026-09-28T02:00:00.000Z',
      }),
    );
    open(db);

    await monthTitle('2026년 9월');
    const day = await screen.findByRole('button', { name: '9월 28일, 운동 2회' });
    expect(day).toHaveTextContent('282');
    fireEvent.click(day);

    const sheet = await screen.findByRole('dialog', { name: '9월 28일 (월) 운동' });
    const links = within(sheet).getAllByRole('link');
    expect(links).toHaveLength(2);
    expect(links[0]).toHaveTextContent('10:00');
    expect(links[1]).toHaveTextContent('19:30');
  });

  it('완료한 세션이 없으면 목록과 같은 빈 상태', async () => {
    freeze(STATS_TODAY);
    open(await createHistoryDb(), '/history?view=calendar');
    expect(await screen.findByText('아직 운동 기록이 없어요')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
