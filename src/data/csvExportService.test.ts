import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CSV_BOM } from '@/domain/backup/csv';
import { fixedClock } from '@/domain/clock';
import type { BodyMeasurement, Routine } from '@/domain/types';
import { createFakePlatform, type FakePlatform } from '@/platform/fake';
import { createTestDbEnv, type TestDbEnv } from '@/test/db';
import { EX, statsSession, statsSet, STATS_EXERCISES } from '@/test/statsFixture';
import { exportCsv } from './csvExportService';
import type { FitnessDb } from './dexie/db';

// KST 2026-09-24 21:10:00 (vitest.config.ts가 TZ=Asia/Seoul로 고정한다)
const EXPORTED_AT = '2026-09-24T12:10:00.000Z';
const SESSION = '0193d000-0000-7000-8000-000000000001';
const DELETED_SESSION = '0193d000-0000-7000-8000-000000000002';
const IN_PROGRESS = '0193d000-0000-7000-8000-000000000003';
const ROUTINE = '0193f000-0000-7000-8000-000000000001';
const DELETED_AT = '2026-09-24T12:00:00.000Z';

const SET_HEADER =
  'date,session_started_at,routine_name,exercise_name,primary_muscle,tracking_type,exercise_order,set_order,set_type,weight_kg,reps,duration_sec,rpe,volume_kg';
const BODY_HEADER = 'measured_on,weight_kg,body_fat_percent,skeletal_muscle_kg,body_fat_kg,note';

let env: TestDbEnv;
let db: FitnessDb;
let platform: FakePlatform;

beforeEach(() => {
  env = createTestDbEnv();
  db = env.open();
  platform = createFakePlatform();
});

afterEach(() => env.close());

function run(target: 'sets' | 'body') {
  return exportCsv(db, target, { files: platform.files, clock: fixedClock(EXPORTED_AT) });
}

function exported(index = 0) {
  return platform.files.exported[index]!;
}

/** BOM을 떼고 줄로 나눈다. 마지막 CRLF 뒤의 빈 줄은 버린다 */
function lines(content: string): string[] {
  return content.slice(1).split('\r\n').slice(0, -1);
}

const routine: Routine = {
  id: ROUTINE,
  createdAt: DELETED_AT,
  updatedAt: DELETED_AT,
  deletedAt: null,
  name: '가슴 데이',
  note: '',
};

function measurement(id: string, fields: Partial<BodyMeasurement>): BodyMeasurement {
  return {
    id,
    createdAt: DELETED_AT,
    updatedAt: DELETED_AT,
    deletedAt: null,
    measuredOn: '2026-09-24',
    weightKg: 72.4,
    bodyFatPercent: null,
    skeletalMuscleKg: null,
    note: '',
    ...fields,
  };
}

async function seedSession(sets: Parameters<typeof db.workoutSets.bulkAdd>[0]) {
  await db.exercises.bulkAdd(STATS_EXERCISES);
  await db.routines.add(routine);
  await db.workoutSessions.add(
    statsSession(SESSION, {
      routineId: ROUTINE,
      startedAt: '2026-09-24T11:00:00.000Z',
      endedAt: '2026-09-24T12:00:00.000Z',
    }),
  );
  await db.workoutSets.bulkAdd(sets);
}

describe('exportCsv 운동 기록 (T9 6.1절, 7.4절)', () => {
  it('AC-IO03-1: 완료 세션 1개(세트 3개 중 1개 워밍업)면 BOM + 헤더 + 3행이고 워밍업 행의 volume_kg는 빈 칸이다', async () => {
    await seedSession([
      statsSet(SESSION, EX.bench, 0, { setType: 'WARMUP', weight: 40, reps: 10 }),
      statsSet(SESSION, EX.bench, 1, { weight: 60, reps: 10, rpe: 8 }),
      statsSet(SESSION, EX.bench, 2, { weight: 61.25, reps: 3 }),
    ]);

    const outcome = await run('sets');

    expect(outcome).toEqual({
      result: 'saved',
      fileName: 'fitness-planner-sets-20260924-211000.csv',
    });
    expect(exported().mimeType).toBe('text/csv');
    const bytes = new TextEncoder().encode(exported().content);
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(lines(exported().content)).toEqual([
      SET_HEADER,
      '2026-09-24,2026-09-24 20:00,가슴 데이,바벨 벤치프레스,CHEST,WEIGHT_REPS,1,1,WARMUP,40,10,,,',
      '2026-09-24,2026-09-24 20:00,가슴 데이,바벨 벤치프레스,CHEST,WEIGHT_REPS,1,2,NORMAL,60,10,,8,600',
      '2026-09-24,2026-09-24 20:00,가슴 데이,바벨 벤치프레스,CHEST,WEIGHT_REPS,1,3,NORMAL,61.25,3,,,183.75',
    ]);
  });

  it('AC-IO03-3: weight=72.35, reps=3이면 weight_kg 72.35, volume_kg 217.05다', async () => {
    await seedSession([statsSet(SESSION, EX.bench, 0, { weight: 72.35, reps: 3 })]);

    await run('sets');

    expect(lines(exported().content)[1]).toMatch(/,NORMAL,72\.35,3,,,217\.05$/);
  });

  it('쉼표·따옴표가 들어간 운동 이름은 따옴표로 감싸 출력한다', async () => {
    await seedSession([statsSet(SESSION, EX.bench, 0, { weight: 60, reps: 10 })]);
    await db.exercises.update(EX.bench, { name: '벤치프레스, "인클라인"' });

    await run('sets');

    expect(lines(exported().content)[1]).toContain(',가슴 데이,"벤치프레스, ""인클라인""",CHEST,');
  });

  it('soft delete된 세션·세트, 미완료 세트, 진행 중 세션은 빠진다', async () => {
    await seedSession([
      statsSet(SESSION, EX.bench, 0, { weight: 60, reps: 10 }),
      statsSet(SESSION, EX.bench, 1, { weight: 70, reps: 5, deletedAt: DELETED_AT }),
      statsSet(SESSION, EX.bench, 2, { weight: 80, reps: 3, isCompleted: false }),
      statsSet(DELETED_SESSION, EX.bench, 0, { weight: 90, reps: 1 }),
      statsSet(IN_PROGRESS, EX.bench, 0, { weight: 100, reps: 1 }),
    ]);
    await db.workoutSessions.bulkAdd([
      statsSession(DELETED_SESSION, {
        startedAt: '2026-09-23T11:00:00.000Z',
        endedAt: '2026-09-23T12:00:00.000Z',
        deletedAt: DELETED_AT,
      }),
      statsSession(IN_PROGRESS, { status: 'IN_PROGRESS', startedAt: '2026-09-24T12:05:00.000Z' }),
    ]);

    await run('sets');

    const rows = lines(exported().content);
    expect(rows).toHaveLength(2);
    expect(rows[1]).toContain(',NORMAL,60,10,,,600');
  });

  it('삭제된 운동·루틴의 이름도 그대로 쓴다', async () => {
    await seedSession([statsSet(SESSION, EX.bench, 0, { weight: 60, reps: 10 })]);
    await db.exercises.update(EX.bench, { deletedAt: DELETED_AT });
    await db.routines.update(ROUTINE, { deletedAt: DELETED_AT });

    await run('sets');

    expect(lines(exported().content)[1]).toContain(',가슴 데이,바벨 벤치프레스,');
  });

  it('기록이 없으면 헤더만 있다', async () => {
    await run('sets');

    expect(exported().content).toBe(`${CSV_BOM}${SET_HEADER}\r\n`);
  });
});

describe('exportCsv 체성분 (T9 6.1절, 7.4절)', () => {
  it('AC-IO03-2: 체중 72.4, 체지방률 18.5면 body_fat_kg가 13.39다', async () => {
    await db.bodyMeasurements.add(
      measurement('m1', { weightKg: 72.4, bodyFatPercent: 18.5, skeletalMuscleKg: 33.1 }),
    );

    const outcome = await run('body');

    expect(outcome.fileName).toBe('fitness-planner-body-20260924-211000.csv');
    expect(exported().content.startsWith(CSV_BOM)).toBe(true);
    expect(lines(exported().content)).toEqual([BODY_HEADER, '2026-09-24,72.4,18.5,33.1,13.39,']);
  });

  it('AC-IO03-3: 가져온 체성분 weightKg=72.35는 반올림하지 않는다', async () => {
    await db.bodyMeasurements.add(measurement('m1', { weightKg: 72.35 }));

    await run('body');

    expect(lines(exported().content)[1]).toBe('2026-09-24,72.35,,,,');
  });

  it('soft delete된 기록은 빠지고, 쉼표·줄바꿈이 있는 메모는 따옴표로 감싼다', async () => {
    await db.bodyMeasurements.bulkAdd([
      measurement('m1', { measuredOn: '2026-09-25', weightKg: 72, note: '아침, 공복\n물 마심' }),
      measurement('m2', { measuredOn: '2026-09-24', deletedAt: DELETED_AT }),
    ]);

    await run('body');

    expect(exported().content).toBe(
      `${CSV_BOM}${BODY_HEADER}\r\n2026-09-25,72,,,,"아침, 공복\n물 마심"\r\n`,
    );
  });
});
