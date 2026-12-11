import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FitnessDb } from '@/data/dexie/db';
import type { WorkoutSession, WorkoutSet } from '@/domain/types';
import { EX, SES, STATS_TODAY, statsSession, statsSet } from '@/test/statsFixture';
import { notify } from '@/ui/components/common';
import { createTestRepositories, renderAt } from '../../testUtils';
import {
  createHistoryDb,
  createStatsHistoryDb,
  freeze,
  HISTORY_SESSIONS,
  ROUTINE,
} from './historyTestUtils';

afterEach(() => {
  act(() => notify.dismiss());
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function open(db: FitnessDb, path = '/history') {
  return renderAt([path], { repositories: createTestRepositories(db) });
}

const weekSection = (name: string | RegExp) => screen.findByRole('region', { name });
const sessionLinks = (container: HTMLElement = document.body) =>
  within(container)
    .queryAllByRole('link')
    .filter((a) => a.getAttribute('href')?.startsWith('/history/sessions/'));

/** 그 주 안 세션 항목 글자, 위에서부터 */
async function itemsOf(name: string | RegExp) {
  const section = await weekSection(name);
  return sessionLinks(section).map((a) => a.textContent ?? '');
}

describe('S-11 히스토리 목록 (T7 4.1.5절)', () => {
  it('주(월~일)로 묶어 최신순으로 보여 주고, 진행 중 세션은 목록 대신 진행 중 세션 바로 보인다', async () => {
    freeze(STATS_TODAY);
    const db = await createStatsHistoryDb();
    open(db);

    const thisWeek = await weekSection('이번 주 9월 28일 ~ 10월 4일');
    expect(within(thisWeek).getByText('세션 2회 볼륨 3,790 kg')).toBeInTheDocument();
    const items = await itemsOf('이번 주 9월 28일 ~ 10월 4일');
    expect(items).toHaveLength(2);
    expect(items[0]).toContain('어제 23:40');
    expect(items[0]).toContain('하체 A');
    expect(items[1]).toContain('9월 28일 (월) 19:30');
    expect(items[1]).toContain('상체 A');

    const lastWeek = await weekSection('지난주 9월 21일 ~ 9월 27일');
    expect(within(lastWeek).getByText('세션 1회 볼륨 2,450 kg')).toBeInTheDocument();
    const lastItems = await itemsOf('지난주 9월 21일 ~ 9월 27일');
    // 삭제된 루틴도 이름 그대로 보인다
    expect(lastItems).toEqual([expect.stringContaining('상체 B')]);

    // 주 순서도 최신순이고, 진행 중 세션 C는 목록에 없다
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(['이번 주 9월 28일 ~ 10월 4일', '지난주 9월 21일 ~ 9월 27일']);
    expect(sessionLinks().map((a) => a.getAttribute('href'))).not.toContain(
      `/history/sessions/${SES.C}`,
    );
    expect(
      await screen.findByRole('button', { name: /^진행 중인 운동\s*상체 A.*, 이어하기$/ }),
    ).toBeInTheDocument();
  });

  it('자정을 넘긴 세션은 시작한 날짜에 속한다', async () => {
    freeze(STATS_TODAY);
    open(await createStatsHistoryDb());

    const [b] = await itemsOf(/^이번 주/);
    expect(b).toContain('어제 23:40');
    expect(b).toContain('1시간 10분');
  });

  it('주 경계는 기기 로컬 시간 기준이다', async () => {
    freeze(STATS_TODAY);
    const db = await createHistoryDb();
    await db.workoutSessions.add(
      statsSession('0193b000-0000-7000-8000-0000000000aa', {
        startedAt: '2026-10-04T22:30:00.000Z',
        endedAt: '2026-10-04T23:30:00.000Z',
      }),
    );
    open(db);

    const items = await itemsOf('10월 5일 ~ 10월 11일');
    expect(items).toEqual([expect.stringContaining('10월 5일 (월) 07:30')]);
    expect(items[0]).toContain('빈 세션');
  });

  it('세션 항목의 볼륨, 운동 수, 세트 수 (워밍업·삭제된 세트 제외)', async () => {
    freeze(STATS_TODAY);
    open(await createStatsHistoryDb());

    const section = await weekSection(/^이번 주/);
    const a = within(section).getByRole('link', { name: /상체 A/ });
    expect(a).toHaveTextContent('1,830 kg');
    expect(a).toHaveTextContent('1시간 2분 운동 3개 7세트');
  });

  it('볼륨이 없는 세션은 볼륨 자리에 – 를 보이고 세트 수는 그대로 보인다', async () => {
    freeze(STATS_TODAY);
    const db = await createHistoryDb();
    const id = '0193b000-0000-7000-8000-0000000000bb';
    await db.workoutSessions.add(
      statsSession(id, {
        startedAt: '2026-09-29T10:00:00.000Z',
        endedAt: '2026-09-29T10:30:00.000Z',
      }),
    );
    await db.workoutSets.bulkAdd([
      statsSet(id, EX.pullup, 0, { reps: 10 }),
      statsSet(id, EX.plank, 0, { durationSec: 60, exerciseOrder: 1 }),
    ]);
    open(db);

    const section = await weekSection(/^이번 주/);
    expect(within(section).getByText('세션 1회 볼륨 –')).toBeInTheDocument();
    const [item] = sessionLinks(section);
    expect(item).toHaveTextContent('빈 세션–');
    expect(item).toHaveTextContent('30분 운동 2개 2세트');
  });

  it('0 kg 세트만 있으면 볼륨은 – 가 아니라 0 kg이다 (I-24)', async () => {
    freeze(STATS_TODAY);
    const db = await createHistoryDb();
    const id = '0193b000-0000-7000-8000-0000000000cc';
    await db.workoutSessions.add(
      statsSession(id, {
        startedAt: '2026-09-29T10:00:00.000Z',
        endedAt: '2026-09-29T10:30:00.000Z',
      }),
    );
    await db.workoutSets.add(statsSet(id, EX.bench, 0, { weight: 0, reps: 10 }));
    open(db);

    const section = await weekSection(/^이번 주/);
    expect(within(section).getByText('세션 1회 볼륨 0 kg')).toBeInTheDocument();
  });

  it('기록이 없으면 빈 상태를 보이고, 진행 중 세션이 있어도 운동 시작은 활성이며 홈으로 간다 (I-29)', async () => {
    freeze(STATS_TODAY);
    const db = await createHistoryDb();
    await db.workoutSessions.add(HISTORY_SESSIONS.find((s) => s.id === SES.C)!);
    const { router } = open(db);

    expect(await screen.findByText('아직 운동 기록이 없어요')).toBeInTheDocument();
    expect(screen.getByText('운동을 마치면 여기에 쌓여요')).toBeInTheDocument();
    expect(
      await screen.findByRole('button', { name: /^진행 중인 운동\s*상체 A.*, 이어하기$/ }),
    ).toBeInTheDocument();
    // 빈 상태에서도 통계로 갈 수 있다
    expect(screen.getByRole('button', { name: '통계' })).toBeInTheDocument();

    const start = screen.getByRole('button', { name: '운동 시작' });
    expect(start).toBeEnabled();
    fireEvent.click(start);
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    // 홈에서 세션을 새로 만들지 않았다
    expect(await db.workoutSessions.count()).toBe(1);
  });

  it('세션 항목을 누르면 S-12로 가고 그 세션의 세트가 운동별로 보인다', async () => {
    freeze(STATS_TODAY);
    const { router } = open(await createStatsHistoryDb());

    const section = await weekSection(/^이번 주/);
    fireEvent.click(within(section).getByRole('link', { name: /상체 A/ }));

    await waitFor(() => expect(router.state.location.pathname).toBe(`/history/sessions/${SES.A}`));
    expect(await screen.findByRole('region', { name: '바벨 벤치프레스' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: '풀업' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: '플랭크' })).toBeInTheDocument();
  });

  it('통계 > 를 누르면 S-13으로 간다', async () => {
    freeze(STATS_TODAY);
    const { router } = open(await createStatsHistoryDb());

    fireEvent.click(screen.getByRole('button', { name: '통계' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/history/stats'));
  });

  it('목록·캘린더 전환은 ?view=를 replace로 바꾼다', async () => {
    freeze(STATS_TODAY);
    const { router } = open(await createStatsHistoryDb());
    await weekSection(/^이번 주/);

    expect(screen.getByRole('tab', { name: '목록' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByRole('tab', { name: '캘린더' }));

    await waitFor(() => expect(router.state.location.search).toBe('?view=calendar'));
    expect(router.state.historyAction).toBe('REPLACE');
    expect(screen.getByRole('tab', { name: '캘린더' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByRole('region', { name: /^이번 주/ })).not.toBeInTheDocument();
  });
});

describe('S-11 묶음 읽기 (T7 4.1.3절)', () => {
  const MONDAY = new Date(2026, 8, 28, 10); // 9/28(월) 10:00 KST

  /** 이번 주부터 과거로 `weeks`주 동안 주마다 `perWeek`개(월요일부터 하루씩) */
  async function weeklySessions(weeks: number, perWeek: number) {
    const db = await createHistoryDb();
    const sessions: WorkoutSession[] = [];
    const sets: WorkoutSet[] = [];
    for (let w = 0; w < weeks; w++) {
      for (let d = 0; d < perWeek; d++) {
        const start = new Date(MONDAY);
        start.setDate(start.getDate() - w * 7 + d);
        const id = `0193e000-0000-7000-8000-${String(w * 10 + d).padStart(12, '0')}`;
        sessions.push(
          statsSession(id, {
            routineId: ROUTINE.upperA,
            startedAt: start.toISOString(),
            endedAt: new Date(start.getTime() + 3_600_000).toISOString(),
          }),
        );
        sets.push(statsSet(id, EX.bench, 0, { weight: 100, reps: 5 }));
      }
    }
    await db.workoutSessions.bulkAdd(sessions);
    await db.workoutSets.bulkAdd(sets);
    return db;
  }

  it('페이지 경계에서도 주 합계가 잘리지 않는다: 주 5개 × 10주면 처음에 6주 30개', async () => {
    freeze(new Date(2026, 9, 4, 12));
    open(await weeklySessions(10, 5));

    const lastShown = await weekSection('8월 24일 ~ 8월 30일');
    expect(within(lastShown).getByText('세션 5회 볼륨 2,500 kg')).toBeInTheDocument();
    expect(sessionLinks(lastShown)).toHaveLength(5);
    expect(sessionLinks()).toHaveLength(30);
    expect(screen.queryByRole('region', { name: '8월 17일 ~ 8월 23일' })).not.toBeInTheDocument();
  });

  it('30번째 세션이 주 중간이면 그 주의 남은 세션도 읽는다', async () => {
    freeze(new Date(2026, 9, 4, 12));
    open(await weeklySessions(6, 7));

    // 7개씩이면 30번째는 5주째(8/31~9/6)의 둘째 세션이다
    const week5 = await weekSection('8월 31일 ~ 9월 6일');
    expect(within(week5).getByText('세션 7회 볼륨 3,500 kg')).toBeInTheDocument();
    expect(sessionLinks(week5)).toHaveLength(7);
    expect(sessionLinks()).toHaveLength(35);
  });

  it('목록 끝이 보이면 다음 묶음을 읽는다', async () => {
    freeze(new Date(2026, 9, 4, 12));
    const observers: Array<(entries: Array<{ isIntersecting: boolean }>) => void> = [];
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: Array<{ isIntersecting: boolean }>) => void) {
          observers.push(callback);
        }
        observe() {}
        disconnect() {}
      },
    );
    open(await weeklySessions(10, 5));
    await weekSection('8월 24일 ~ 8월 30일');
    await waitFor(() => expect(observers.length).toBeGreaterThan(0));

    act(() => observers.at(-1)!([{ isIntersecting: true }]));

    expect(await weekSection('7월 27일 ~ 8월 2일')).toBeInTheDocument();
    await waitFor(() => expect(sessionLinks()).toHaveLength(50));
    expect(screen.queryByTestId('history-load-more')).not.toBeInTheDocument();
  });
});
