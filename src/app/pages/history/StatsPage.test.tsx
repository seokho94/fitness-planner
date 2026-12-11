import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FitnessDb } from '@/data/dexie/db';
import type { Exercise, WorkoutSet } from '@/domain/types';
import { EX, STATS_TODAY, statsSession, statsSet } from '@/test/statsFixture';
import { notify } from '@/ui/components/common';
import { SINGLE_POINT_NOTE } from '@/ui/charts';
import { createTestRepositories, renderAt } from '../../testUtils';
import { createHistoryDb, createStatsHistoryDb, freeze } from './historyTestUtils';

afterEach(() => {
  act(() => notify.dismiss());
  cleanup();
  vi.useRealTimers();
});

function open(db: FitnessDb, path = '/history/stats') {
  return renderAt([path], { repositories: createTestRepositories(db) });
}

const card = (name: string | RegExp) => screen.findByRole('region', { name });

/** 카드의 `표로 보기`를 펼쳐 본문 행의 글자를 돌려준다 */
async function tableRows(name: string | RegExp): Promise<string[][]> {
  const region = await card(name);
  fireEvent.click(within(region).getByRole('button', { name: '표로 보기' }));
  const table = within(region).getByRole('table');
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((c) => c.textContent ?? ''),
    );
}

const SESSION_X = '0193b000-0000-7000-8000-0000000000e1';
const EXT = '0193a000-0000-7000-8000-0000000000e1';

/** 2.6절 운동만 있는 DB에 세션 하나와 세트를 넣는다 */
async function dbWith(
  startedAt: string,
  sets: (sessionId: string) => WorkoutSet[],
  extra: Exercise[] = [],
) {
  const db = await createHistoryDb();
  if (extra.length) await db.exercises.bulkAdd(extra);
  await db.workoutSessions.add(statsSession(SESSION_X, { startedAt, endedAt: startedAt }));
  await db.workoutSets.bulkAdd(sets(SESSION_X));
  return db;
}

describe('S-13 기간 볼륨 (T7 4.3.5절)', () => {
  it('주간 볼륨은 WEIGHT_REPS 집계 대상 세트만 더하고, 일요일 밤 세션은 그 주에, 세션 없는 주는 0으로 그린다', async () => {
    freeze(STATS_TODAY);
    open(await createStatsHistoryDb(), '/history/stats?range=4w');

    const region = await card('주간 볼륨');
    expect(within(region).getByText('이번 주').parentElement).toHaveTextContent('이번 주 3,790 kg');
    // 증감은 부호 + 천 단위 쉼표 (IA 5.1절)
    expect(within(region).getByText('+1,340 kg')).toBeInTheDocument();
    expect(within(region).getByText('지난주 대비')).toBeInTheDocument();
    expect(within(region).getByRole('img')).toHaveAccessibleName(
      expect.stringContaining('최고 9월 28일 주 3,790 kg'),
    );

    expect(await tableRows('주간 볼륨')).toEqual([
      ['9월 7일 ~ 9월 13일', '0 kg', '0회'],
      ['9월 14일 ~ 9월 20일', '0 kg', '0회'],
      // P(9/27 일 22:00)는 9/21 주에 들어간다
      ['9월 21일 ~ 9월 27일', '2,450 kg', '1회'],
      // A 1,830(a4 750 포함, a1·a5·풀업·플랭크 제외) + B 1,960. 진행 중 C 제외
      ['9월 28일 ~ 10월 4일', '3,790 kg', '2회'],
    ]);
  });

  it('range를 4w에서 1y로 바꾸면 월간 볼륨으로 바뀌고 2025년 11월부터 2026년 10월까지 막대 12개다', async () => {
    freeze(STATS_TODAY);
    const { router } = open(await createStatsHistoryDb(), '/history/stats?range=4w');

    await card('주간 볼륨');
    fireEvent.click(screen.getByRole('radio', { name: '1년' }));

    await card('월간 볼륨');
    expect(router.state.location.search).toContain('range=1y');
    expect(screen.queryByRole('region', { name: '주간 볼륨' })).not.toBeInTheDocument();
    const rows = await tableRows('월간 볼륨');
    expect(rows).toHaveLength(12);
    expect(rows[0]![0]).toBe('2025년 11월');
    expect(rows[10]).toEqual(['2026년 9월', '6,240 kg', '3회']);
    expect(rows[11]).toEqual(['2026년 10월', '0 kg', '0회']);
    const region = await card('월간 볼륨');
    expect(within(region).getByText('이번 달').parentElement).toHaveTextContent('이번 달 0 kg');
    expect(within(region).getByText('지난달 대비')).toBeInTheDocument();
    expect(within(region).getByText('-6,240 kg')).toBeInTheDocument();
  });

  it('잘못된 range는 12w로 바꾼다', async () => {
    freeze(STATS_TODAY);
    const { router } = open(await createStatsHistoryDb(), '/history/stats?range=2w');

    await card('주간 볼륨');
    await waitFor(() => expect(router.state.location.search).toContain('range=12w'));
    expect(await tableRows('주간 볼륨')).toHaveLength(12);
  });

  it('직전 버킷이 0이면 증감 줄을 숨긴다', async () => {
    freeze(STATS_TODAY);
    const db = await dbWith('2026-09-29T10:00:00.000Z', (id) => [
      statsSet(id, EX.bench, 0, { weight: 60, reps: 10 }),
    ]);
    open(db, '/history/stats?range=4w');

    const region = await card('주간 볼륨');
    expect(within(region).getByText('이번 주').parentElement).toHaveTextContent('이번 주 600 kg');
    expect(within(region).queryByText('지난주 대비')).not.toBeInTheDocument();
  });

  it('중량 운동이 없는 기간에는 볼륨 카드와 운동별 볼륨 카드에 안내를 보인다', async () => {
    freeze(STATS_TODAY);
    const db = await dbWith('2026-09-29T10:00:00.000Z', (id) => [
      statsSet(id, EX.pullup, 0, { reps: 10 }),
      statsSet(id, EX.plank, 1, { durationSec: 60, exerciseOrder: 1 }),
    ]);
    open(db, '/history/stats?range=4w');

    const volume = await card('주간 볼륨');
    expect(within(volume).getByText('이 기간에 기록한 중량 운동이 없어요')).toBeInTheDocument();
    expect(within(volume).getByText('볼륨은 중량 × 횟수 운동만 집계해요')).toBeInTheDocument();
    expect(within(volume).queryByRole('img')).not.toBeInTheDocument();
    const exercises = await card('운동별 볼륨');
    expect(within(exercises).getByText('이 기간에 기록한 중량 운동이 없어요')).toBeInTheDocument();
    // REPS_ONLY·DURATION 운동은 1RM 대상이 아니다 (T7 4.4.5절)
    const oneRm = await card('추정 1RM 추이');
    expect(within(oneRm).getByText('추정 1RM을 계산할 세트가 없어요')).toBeInTheDocument();
    expect(within(oneRm).getByText('중량 운동을 1~12회로 기록하면 계산돼요')).toBeInTheDocument();
    expect(within(oneRm).queryByRole('combobox')).not.toBeInTheDocument();
  });

  it('선택 기간에 세션이 없으면 볼륨 카드에 안내와 전체 기간 보기를 두고 다른 카드는 숨긴다', async () => {
    freeze(new Date('2027-03-03T03:00:00.000Z'));
    const { router } = open(await createStatsHistoryDb(), '/history/stats?range=4w');

    const volume = await card('주간 볼륨');
    expect(within(volume).getByText('이 기간에는 운동 기록이 없어요')).toBeInTheDocument();
    expect(within(volume).queryByText('이번 주')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /운동별 볼륨/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: '추정 1RM 추이' })).not.toBeInTheDocument();
    expect(screen.getByRole('radiogroup', { name: '기간' })).toBeInTheDocument();

    fireEvent.click(within(volume).getByRole('button', { name: '전체 기간 보기' }));
    await waitFor(() => expect(router.state.location.search).toContain('range=all'));
    // 첫 세션(2026-09-27)부터 12주를 넘으므로 월 버킷
    expect(await card('월간 볼륨')).toBeInTheDocument();
  });

  it('기록이 없으면 빈 상태만 보이고 기간 필터와 카드는 없다', async () => {
    freeze(STATS_TODAY);
    open(await createHistoryDb());

    expect(await screen.findByText('통계를 낼 기록이 부족해요')).toBeInTheDocument();
    expect(screen.getByText('운동을 1회 이상 마치면 보여요')).toBeInTheDocument();
    expect(screen.queryByRole('radiogroup', { name: '기간' })).not.toBeInTheDocument();
    expect(screen.queryAllByRole('region')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: '운동 시작' })).not.toBeInTheDocument();
  });
});

describe('S-13 운동별 볼륨 (T7 4.3.5절)', () => {
  it('볼륨 내림차순으로 보이고 누르면 S-03으로 range를 넘긴다', async () => {
    freeze(STATS_TODAY);
    const { router } = open(await createStatsHistoryDb(), '/history/stats?range=4w');

    const region = await card('운동별 볼륨');
    const links = within(region).getAllByRole('link');
    expect(links.map((a) => a.textContent)).toEqual([
      '바벨 벤치프레스2,880 kg',
      '바벨 백 스쿼트1,960 kg',
      '덤벨 숄더 프레스1,400 kg',
    ]);
    expect(within(region).queryByText('풀업')).not.toBeInTheDocument();
    expect(within(region).queryByText('플랭크')).not.toBeInTheDocument();

    fireEvent.click(links[0]!);
    await waitFor(() => expect(router.state.location.pathname).toBe(`/exercises/${EX.bench}`));
    expect(router.state.location.search).toBe('?metric=volume&range=4w');
  });

  it('5개를 넘으면 상위 5개만 보이고 모두 보기로 펼친다', async () => {
    freeze(STATS_TODAY);
    const extra: Exercise[] = Array.from({ length: 6 }, (_, i) => ({
      id: `0193a000-0000-7000-8000-0000000000f${i}`,
      createdAt: '2026-09-01T00:00:00.000Z',
      updatedAt: '2026-09-01T00:00:00.000Z',
      deletedAt: null,
      name: `운동 ${i + 1}`,
      primaryMuscle: 'CHEST',
      secondaryMuscles: [],
      equipment: 'MACHINE',
      trackingType: 'WEIGHT_REPS',
      isCustom: true,
    }));
    const db = await dbWith(
      '2026-09-29T10:00:00.000Z',
      (id) =>
        extra.map((e, i) =>
          statsSet(id, e.id, 0, { weight: 10 * (6 - i), reps: 10, exerciseOrder: i }),
        ),
      extra,
    );
    open(db, '/history/stats?range=4w');

    const region = await card(/운동별 볼륨/);
    expect(within(region).getByText('(상위 5개)')).toBeInTheDocument();
    expect(within(region).getAllByRole('link')).toHaveLength(5);
    fireEvent.click(within(region).getByRole('button', { name: '모두 보기' }));
    expect(within(region).getAllByRole('link')).toHaveLength(6);
    expect(within(region).getAllByRole('link').at(-1)).toHaveTextContent('운동 6100 kg');
  });
});

describe('S-13 추정 1RM 카드 (T7 4.4.5절)', () => {
  it('기본 선택은 가장 최근에 1RM 대상 세트를 기록한 운동이다', async () => {
    freeze(STATS_TODAY);
    open(await createStatsHistoryDb(), '/history/stats?range=4w');

    const region = await card('추정 1RM 추이');
    const select = within(region).getByRole('combobox', { name: '운동 선택' });
    expect(select).toHaveValue(EX.squat);
    // 후보 순서: 스쿼트(9/30), 벤치(9/28), 숄더 프레스(9/27). 풀업·플랭크는 없다
    expect(
      within(select)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['바벨 백 스쿼트', '바벨 벤치프레스', '덤벨 숄더 프레스']);
    expect(within(region).getByText('최근').parentElement).toHaveTextContent('최근 116.7 kg');
    expect(await tableRows('추정 1RM 추이')).toEqual([
      ['9월 30일 (수)', '116.7 kg', '100 kg × 5회'],
    ]);
    expect(within(region).getByText(SINGLE_POINT_NOTE)).toBeInTheDocument();
  });

  it('운동을 고르면 URL에 exercise가 들어가고 새로고침해도 유지된다. 진행 중 세션 C는 점이 없다', async () => {
    freeze(STATS_TODAY);
    const db = await createStatsHistoryDb();
    const { router } = open(db, '/history/stats?range=4w');

    const region = await card('추정 1RM 추이');
    fireEvent.change(within(region).getByRole('combobox', { name: '운동 선택' }), {
      target: { value: EX.bench },
    });
    await waitFor(() => expect(router.state.location.search).toContain(`exercise=${EX.bench}`));
    expect(router.state.location.search).toContain('range=4w');

    await waitFor(() =>
      expect(within(region).getByText('최근').parentElement).toHaveTextContent('최근 80.0 kg'),
    );
    expect(within(region).getByText('기간 최고').parentElement).toHaveTextContent(
      '기간 최고 81.7 kg',
    );
    expect(await tableRows('추정 1RM 추이')).toEqual([
      ['9월 27일 (일)', '81.7 kg', '70 kg × 5회'],
      ['9월 28일 (월)', '80.0 kg', '60 kg × 10회'],
    ]);
    expect(within(region).getByRole('link', { name: '운동 상세' })).toHaveAttribute(
      'href',
      `/exercises/${EX.bench}?metric=e1rm&range=4w`,
    );

    // 새로고침: 같은 URL로 다시 연다
    const url = `${router.state.location.pathname}${router.state.location.search}`;
    cleanup();
    open(db, url);
    const reloaded = await card('추정 1RM 추이');
    await waitFor(() =>
      expect(within(reloaded).getByRole('combobox', { name: '운동 선택' })).toHaveValue(EX.bench),
    );
    expect(within(reloaded).getByText('최근').parentElement).toHaveTextContent('최근 80.0 kg');
  });

  it('후보에 없는 exercise는 기본 선택으로 바꾼다', async () => {
    freeze(STATS_TODAY);
    const { router } = open(
      await createStatsHistoryDb(),
      `/history/stats?range=4w&exercise=${EX.pullup}`,
    );

    const region = await card('추정 1RM 추이');
    expect(within(region).getByRole('combobox', { name: '운동 선택' })).toHaveValue(EX.squat);
    await waitFor(() => expect(router.state.location.search).toContain(`exercise=${EX.squat}`));
  });

  it('모든 세트가 12회 초과인 운동은 후보에 없다', async () => {
    freeze(STATS_TODAY);
    const legExtension: Exercise = {
      id: EXT,
      createdAt: '2026-09-01T00:00:00.000Z',
      updatedAt: '2026-09-01T00:00:00.000Z',
      deletedAt: null,
      name: '레그 익스텐션',
      primaryMuscle: 'QUADRICEPS',
      secondaryMuscles: [],
      equipment: 'MACHINE',
      trackingType: 'WEIGHT_REPS',
      isCustom: false,
    };
    const db = await createStatsHistoryDb();
    await db.exercises.add(legExtension);
    await db.workoutSessions.add(
      statsSession(SESSION_X, {
        startedAt: '2026-10-01T01:00:00.000Z',
        endedAt: '2026-10-01T02:00:00.000Z',
      }),
    );
    await db.workoutSets.bulkAdd([
      statsSet(SESSION_X, EXT, 0, { weight: 40, reps: 15 }),
      statsSet(SESSION_X, EXT, 1, { weight: 40, reps: 15 }),
    ]);
    open(db, '/history/stats?range=4w');

    const region = await card('추정 1RM 추이');
    const options = within(within(region).getByRole('combobox')).getAllByRole('option');
    expect(options.map((o) => o.textContent)).not.toContain('레그 익스텐션');
    // 볼륨에는 들어간다
    expect(
      within(await card('운동별 볼륨')).getByRole('link', { name: /레그 익스텐션/ }),
    ).toHaveTextContent('1,200 kg');
  });

  it('점이 하나뿐이면 안내 문구를 보인다', async () => {
    freeze(STATS_TODAY);
    const db = await dbWith('2026-09-29T10:00:00.000Z', (id) => [
      statsSet(id, EX.bench, 0, { weight: 140, reps: 1 }),
    ]);
    open(db, `/history/stats?range=4w&exercise=${EX.bench}`);

    const region = await card('추정 1RM 추이');
    expect(within(region).getByText(SINGLE_POINT_NOTE)).toBeInTheDocument();
    expect(within(region).getByText('최근').parentElement).toHaveTextContent('최근 140.0 kg');
  });
});

describe('S-13 부위별 세트 수 (T7 5.2절)', () => {
  it('주 부위만 세트당 1로 세고 세트 수 내림차순, 같으면 부위 정의 순이다', async () => {
    freeze(STATS_TODAY);
    const db = await createStatsHistoryDb();
    // 벤치프레스 보조 부위 삼두·어깨, 스쿼트 보조 부위 둔근·햄스트링은 더하지 않는다 (Q-1)
    await db.exercises.update(EX.bench, { secondaryMuscles: ['TRICEPS', 'SHOULDERS'] });
    await db.exercises.update(EX.squat, { secondaryMuscles: ['GLUTES', 'HAMSTRINGS'] });
    open(db, '/history/stats?range=4w');

    // 가슴 P 3 + A 3, 어깨는 덤벨 숄더 프레스 2세트뿐
    expect(await tableRows('부위별 세트 수')).toEqual([
      ['가슴', '6세트 · 48회'],
      ['대퇴사두', '3세트 · 22회'],
      ['등', '2세트 · 18회'],
      ['어깨', '2세트 · 20회'],
      ['복근', '2세트'],
    ]);
    const region = await card('부위별 세트 수');
    expect(within(region).getByRole('img')).toHaveAttribute(
      'aria-label',
      '부위별 세트 수, 4주, 5개 부위, 최다 가슴 6세트 · 48회',
    );
  });

  it('모든 부위 보기로 0세트 부위까지 13개를 펼친다', async () => {
    freeze(STATS_TODAY);
    open(await createStatsHistoryDb(), '/history/stats?range=4w');
    const region = await card('부위별 세트 수');
    fireEvent.click(within(region).getByRole('button', { name: '모든 부위 보기' }));
    expect(
      within(region).queryByRole('button', { name: '모든 부위 보기' }),
    ).not.toBeInTheDocument();
    const rows = await tableRows('부위별 세트 수');
    expect(rows).toHaveLength(13);
    expect(rows.at(-1)).toEqual(['유산소', '0세트']);
  });

  it('기간 필터와 연동된다: 기간 밖 세션은 세지 않고, 기간을 바꾸면 다시 센다', async () => {
    freeze(new Date('2026-10-20T03:00:00.000Z')); // 10/20(화): 4w = 9/28 ~ 10/25, P(9/27)는 빠진다
    const { router } = open(await createStatsHistoryDb(), '/history/stats?range=4w');
    expect(await tableRows('부위별 세트 수')).toEqual([
      ['가슴', '3세트 · 33회'],
      ['대퇴사두', '3세트 · 22회'],
      ['등', '2세트 · 18회'],
      ['복근', '2세트'],
    ]);

    fireEvent.click(screen.getByRole('radio', { name: '전체' }));
    await waitFor(() => expect(router.state.location.search).toContain('range=all'));
    // 표는 펼친 채로 남아 있다
    const region = await card('부위별 세트 수');
    await waitFor(() =>
      expect(within(region).getAllByRole('row')[1]).toHaveTextContent('가슴6세트 · 48회'),
    );
  });

  it('선택 기간에 세션이 없으면 카드 안에 안내를 보인다', async () => {
    freeze(new Date('2027-03-03T03:00:00.000Z'));
    open(await createStatsHistoryDb(), '/history/stats?range=4w');
    const region = await card('부위별 세트 수');
    expect(within(region).getByText('이 기간에는 운동 기록이 없어요')).toBeInTheDocument();
    expect(within(region).queryByRole('img')).not.toBeInTheDocument();
  });

  it('REPS_ONLY·DURATION만 있어도 정상으로 보인다', async () => {
    freeze(STATS_TODAY);
    const db = await dbWith('2026-09-29T10:00:00.000Z', (id) => [
      statsSet(id, EX.pullup, 0, { reps: 10 }),
      statsSet(id, EX.plank, 1, { durationSec: 60, exerciseOrder: 1 }),
    ]);
    open(db, '/history/stats?range=4w');
    expect(await tableRows('부위별 세트 수')).toEqual([
      ['등', '1세트 · 10회'],
      ['복근', '1세트'],
    ]);
  });
});
