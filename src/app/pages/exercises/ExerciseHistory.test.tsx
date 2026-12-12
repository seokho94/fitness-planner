// S-03 추이·기록 영역 (T7 4.2.5절, 4.4.5절의 S-03 시나리오). 공통 데이터는 T7 2.6절, 오늘 2026-10-01(목) KST.
import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FitnessDb } from '@/data/dexie/db';
import type { Exercise, UUID, WorkoutSet } from '@/domain/types';
import {
  EX,
  SES,
  STATS_EXERCISES,
  STATS_SESSIONS,
  STATS_SETS,
  STATS_TODAY,
  statsSession,
  statsSet,
} from '@/test/statsFixture';
import { dismissToasts, SCREEN_TIMEOUT, setupScreen } from './exerciseTestUtils';

vi.setConfig({ testTimeout: 30_000 });
configure({ asyncUtilTimeout: SCREEN_TIMEOUT });

afterEach(() => {
  dismissToasts();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const SEED_AT = '2026-09-01T00:00:00.000Z';

function customExercise(id: UUID, fields: Partial<Exercise>): Exercise {
  return {
    id,
    createdAt: SEED_AT,
    updatedAt: SEED_AT,
    deletedAt: null,
    name: '',
    primaryMuscle: 'CHEST',
    secondaryMuscles: [],
    equipment: 'BARBELL',
    trackingType: 'WEIGHT_REPS',
    isCustom: false,
    ...fields,
  };
}

const ROW = customExercise('0193a000-0000-7000-8000-000000000101', {
  name: '바벨 로우',
  primaryMuscle: 'BACK',
});
const LEG_EXT = customExercise('0193a000-0000-7000-8000-000000000102', {
  name: '레그 익스텐션',
  primaryMuscle: 'QUADRICEPS',
  equipment: 'MACHINE',
});
const FLY = customExercise('0193a000-0000-7000-8000-000000000103', {
  name: '케이블 플라이 변형',
  equipment: 'CABLE',
  isCustom: true,
  deletedAt: '2026-09-29T00:00:00.000Z',
});

/** T7 2.6절 공통 데이터를 넣고 `path`를 연다 */
async function open(path: string, extra?: (db: FitnessDb) => Promise<void>) {
  vi.useFakeTimers({ toFake: ['Date'], now: STATS_TODAY });
  return setupScreen(() => ['/exercises', path], {
    seeds: [],
    before: async ({ db }) => {
      await db.exercises.bulkAdd([...STATS_EXERCISES, ROW, LEG_EXT, FLY]);
      await db.workoutSessions.bulkAdd(STATS_SESSIONS);
      await db.workoutSets.bulkAdd(STATS_SETS);
      await extra?.(db);
    },
  });
}

async function addCompleted(db: FitnessDb, id: UUID, startedAt: string, sets: WorkoutSet[]) {
  await db.workoutSessions.add(statsSession(id, { startedAt, endedAt: startedAt }));
  await db.workoutSets.bulkAdd(sets);
}

/** 기록 목록의 세션 항목 */
async function sessionItems(): Promise<HTMLElement[]> {
  const list = await screen.findByRole('list', { name: '기록 목록' });
  return Array.from(list.children) as HTMLElement[];
}

const tab = (name: string) => screen.queryByRole('tab', { name });

async function showTable() {
  fireEvent.click(await screen.findByRole('button', { name: '표로 보기' }));
  return screen.getByRole('table');
}

describe('S-03 운동별 기록 (T7 4.2.5절)', () => {
  it('WEIGHT_REPS 운동의 세션별 기록: 최신순, 워밍업 집계 제외, 삭제된 세트·진행 중 세션 없음', async () => {
    await open(`/exercises/${EX.bench}`);

    const items = await sessionItems();
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('9월 28일 (월)');
    expect(items[1]).toHaveTextContent('9월 27일 (일)');
    expect(screen.queryByText(/10월 1일/)).not.toBeInTheDocument();

    const rows = within(items[0]).getAllByRole('listitem');
    expect(rows.map((r) => r.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'W 40 kg × 12회 집계 제외',
      '1 60 kg × 10회 1RM 80.0 kg',
      '2 60 kg × 8회 1RM 76.0 kg',
      '3 50 kg × 15회 1RM –12회 초과는 1RM에서 빠져요',
    ]);
    expect(items[0]).not.toHaveTextContent('60 kg × 6회');
    expect(items[0]).toHaveTextContent('볼륨 1,830 kg 추정 1RM 80.0 kg');
  });

  it('WEIGHT_REPS는 추정 1RM 탭이 기본이고, 탭을 바꾸면 URL의 metric이 바뀐다', async () => {
    const { router } = await open(`/exercises/${EX.bench}`);

    expect(await screen.findByRole('tab', { name: '추정 1RM' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(tab('볼륨')).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByText(/^최근/).parentElement).toHaveTextContent(
      '최근 80.0 kg 기간 최고 81.7 kg',
    );
    expect(screen.getByRole('img', { name: /바벨 벤치프레스 추정 1RM/ })).toBeInTheDocument();

    fireEvent.click(tab('볼륨')!);

    await waitFor(() => expect(router.state.location.search).toBe('?metric=volume'));
    expect(tab('볼륨')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText(/^최근/).parentElement).toHaveTextContent(
      '최근 1,830 kg 기간 합계 2,880 kg',
    );
    expect(screen.getByRole('img', { name: /바벨 벤치프레스 볼륨/ })).toBeInTheDocument();
  });

  it('세션 머리글을 누르면 S-12로 간다', async () => {
    const { router } = await open(`/exercises/${EX.bench}`);

    const [first] = await sessionItems();
    fireEvent.click(within(first).getByRole('link'));

    await waitFor(() => expect(router.state.location.pathname).toBe(`/history/sessions/${SES.A}`));
  });

  it('REPS_ONLY 운동은 볼륨·1RM 대신 횟수 추이를 보여 준다', async () => {
    await open(`/exercises/${EX.pullup}`);

    await screen.findByRole('tab', { name: '최고 횟수' });
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['최고 횟수', '총 횟수']);
    expect(tab('추정 1RM')).not.toBeInTheDocument();
    expect(tab('볼륨')).not.toBeInTheDocument();

    const table = await showTable();
    expect(within(table).getAllByRole('row')[1]).toHaveTextContent('9월 28일 (월)10회');

    fireEvent.click(tab('총 횟수')!);
    await waitFor(() =>
      expect(within(screen.getByRole('table')).getAllByRole('row')[1]).toHaveTextContent(
        '9월 28일 (월)18회',
      ),
    );
    const [item] = await sessionItems();
    expect(item).toHaveTextContent('총 18회 최고 10회');
  });

  it('DURATION 운동에는 1RM·볼륨 탭이 없고 시간 추이를 보여 준다', async () => {
    await open(`/exercises/${EX.plank}`);

    await screen.findByRole('tab', { name: '최장 시간' });
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['최장 시간', '총 시간']);
    expect(tab('추정 1RM')).not.toBeInTheDocument();
    expect(tab('볼륨')).not.toBeInTheDocument();
    expect(screen.getByText(/^최근/).parentElement).toHaveTextContent('최근 01:00 기간 최장 01:00');

    const table = await showTable();
    expect(within(table).getAllByRole('row')[1]).toHaveTextContent('9월 28일 (월)01:00');

    fireEvent.click(tab('총 시간')!);
    await waitFor(() =>
      expect(within(screen.getByRole('table')).getAllByRole('row')[1]).toHaveTextContent(
        '9월 28일 (월)01:45',
      ),
    );
    const [item] = await sessionItems();
    expect(item).toHaveTextContent('1 01:00');
    expect(item).toHaveTextContent('총 01:45 최장 01:00');
  });

  it('유형과 맞지 않는 metric은 그 유형의 기본 지표로 replace한다', async () => {
    const { router } = await open(`/exercises/${EX.pullup}?metric=e1rm`);

    await waitFor(() => expect(router.state.location.search).toBe('?metric=maxReps'));
    expect(await screen.findByRole('tab', { name: '최고 횟수' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(screen.getByRole('img', { name: /풀업 최고 횟수/ })).toBeInTheDocument();
  });

  it('기록이 없는 운동은 빈 상태만 보이고 지표 전환·기간 필터·기록 목록은 없다', async () => {
    await open(`/exercises/${ROW.id}`);

    expect(await screen.findByText('아직 이 운동 기록이 없어요')).toBeInTheDocument();
    expect(screen.getByText('세션에서 기록하면 추이가 보여요')).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('기간')).not.toBeInTheDocument();
    expect(screen.queryByRole('list', { name: '기록 목록' })).not.toBeInTheDocument();
  });

  it('진행 중 세션에서만 한 운동은 기록이 없는 것으로 본다', async () => {
    await open(`/exercises/${ROW.id}`, (db) =>
      db.workoutSets
        .add(statsSet(SES.C, ROW.id, 0, { weight: 50, reps: 10 }))
        .then(() => undefined),
    );

    expect(await screen.findByText('아직 이 운동 기록이 없어요')).toBeInTheDocument();
  });

  it('선택 기간에 기록이 없으면 차트 카드에 빈 상태와 전체 기간 보기를 보이고, 누르면 range=all', async () => {
    const MAY = '0193b000-0000-7000-8000-000000000101';
    const { router } = await open(`/exercises/${ROW.id}?range=4w`, (db) =>
      addCompleted(db, MAY, '2026-05-01T10:00:00.000Z', [
        statsSet(MAY, ROW.id, 0, { weight: 60, reps: 8 }),
      ]),
    );

    expect(await screen.findByText('이 기간에는 기록이 없어요')).toBeInTheDocument();
    const [item] = await sessionItems();
    expect(item).toHaveTextContent('5월 1일 (금)');
    expect(screen.queryByRole('img', { name: /추정 1RM/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '전체 기간 보기' }));

    await waitFor(() => expect(router.state.location.search).toBe('?range=all'));
    expect(await screen.findByRole('img', { name: /바벨 로우 추정 1RM/ })).toBeInTheDocument();
    expect(screen.queryByText('이 기간에는 기록이 없어요')).not.toBeInTheDocument();
  });

  it('삭제된 사용자 정의 운동도 읽기 전용으로 기록 목록과 추이 차트를 보인다', async () => {
    const FLY_SESSION = '0193b000-0000-7000-8000-000000000102';
    await open(`/exercises/${FLY.id}`, (db) =>
      addCompleted(db, FLY_SESSION, '2026-09-29T10:00:00.000Z', [
        statsSet(FLY_SESSION, FLY.id, 0, { weight: 20, reps: 10 }),
      ]),
    );

    expect(await screen.findByText('삭제된 운동')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '더보기' })).not.toBeInTheDocument();
    expect(
      await screen.findByRole('img', { name: /케이블 플라이 변형 추정 1RM/ }),
    ).toBeInTheDocument();
    const [item] = await sessionItems();
    expect(item).toHaveTextContent('1 20 kg × 10회 1RM 26.7 kg');
  });

  it('기록 목록은 10개씩 보여 주고 더 보기로 늘린다', async () => {
    await open(`/exercises/${ROW.id}`, async (db) => {
      for (let i = 0; i < 12; i++) {
        const id = `0193b000-0000-7000-8000-0000000002${String(i).padStart(2, '0')}`;
        const startedAt = new Date(Date.UTC(2026, 8, 1 + i, 10)).toISOString();
        await addCompleted(db, id, startedAt, [statsSet(id, ROW.id, 0, { weight: 50, reps: 5 })]);
      }
    });

    expect(await sessionItems()).toHaveLength(10);
    fireEvent.click(screen.getByRole('button', { name: '더 보기' }));
    await waitFor(async () => expect(await sessionItems()).toHaveLength(12));
    expect(screen.queryByRole('button', { name: '더 보기' })).not.toBeInTheDocument();
  });
});

describe('S-03 추정 1RM (T7 4.4.5절)', () => {
  it('12회 세트는 1RM에 들어가고 근거 세트를 표로 볼 수 있다', async () => {
    await open(`/exercises/${EX.squat}`);

    const [item] = await sessionItems();
    expect(item).toHaveTextContent('3 80 kg × 12회 1RM 112.0 kg');
    expect(item).toHaveTextContent('추정 1RM 116.7 kg');

    const table = await showTable();
    expect(within(table).getAllByRole('row')[1]).toHaveTextContent(
      '9월 30일 (수)116.7 kg100 kg × 5회',
    );
  });

  it('모든 세트가 12회 초과면 추정 1RM 탭은 빈 상태, 볼륨 탭은 정상', async () => {
    const LEG = '0193b000-0000-7000-8000-000000000103';
    await open(`/exercises/${LEG_EXT.id}`, (db) =>
      addCompleted(db, LEG, '2026-09-29T10:00:00.000Z', [
        statsSet(LEG, LEG_EXT.id, 0, { weight: 40, reps: 15 }),
        statsSet(LEG, LEG_EXT.id, 1, { weight: 40, reps: 15 }),
      ]),
    );

    expect(await screen.findByText('추정 1RM을 계산할 세트가 없어요')).toBeInTheDocument();
    expect(screen.getByText('1~12회, 0 kg보다 무거운 세트로 계산해요')).toBeInTheDocument();
    const [item] = await sessionItems();
    // 보조 문구는 그 세션에서 처음 한 번만
    expect(within(item).getAllByText('12회 초과는 1RM에서 빠져요')).toHaveLength(1);

    fireEvent.click(tab('볼륨')!);
    const table = await showTable();
    expect(within(table).getAllByRole('row')[1]).toHaveTextContent('9월 29일 (화)1,200 kg');
  });

  it('점이 하나뿐이면 안내 문구를 보인다', async () => {
    await open(`/exercises/${EX.squat}`);

    expect(
      await screen.findByText('기록이 2회 이상 쌓이면 추이를 볼 수 있어요'),
    ).toBeInTheDocument();
  });
});
