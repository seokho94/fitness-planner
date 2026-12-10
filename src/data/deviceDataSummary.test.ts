import { describe, expect, it } from 'vitest';
import validV1 from '@/domain/backup/__fixtures__/valid-v1.json';
import type { BodyMeasurement, WorkoutSession } from '@/domain/types';
import { createTestDb } from '@/test/db';
import { readDeviceDataSummary } from './deviceDataSummary';

const session = validV1.data.workoutSessions[0] as WorkoutSession;
const measurement = validV1.data.bodyMeasurements[0] as BodyMeasurement;

describe('readDeviceDataSummary (T9 3.9절, 5.3절)', () => {
  it('빈 DB는 0건, 진행 중 세션 없음', async () => {
    expect(await readDeviceDataSummary(createTestDb())).toEqual({
      completedSessions: 0,
      bodyMeasurements: 0,
      hasInProgressSession: false,
    });
  });

  it('살아 있는 완료 세션·체성분만 세고, 진행 중 세션이 있는지 알려 준다', async () => {
    const db = createTestDb();
    const deletedAt = '2026-09-30T00:00:00.000Z';
    await db.workoutSessions.bulkAdd([
      session,
      { ...session, id: 's-deleted', deletedAt },
      { ...session, id: 's-live', status: 'IN_PROGRESS', endedAt: null },
    ]);
    await db.bodyMeasurements.bulkAdd([
      measurement,
      { ...measurement, id: 'm-deleted', measuredOn: '2026-09-22', deletedAt },
    ]);

    expect(await readDeviceDataSummary(db)).toEqual({
      completedSessions: 1,
      bodyMeasurements: 1,
      hasInProgressSession: true,
    });
  });

  it('삭제된 진행 중 세션은 진행 중으로 보지 않는다', async () => {
    const db = createTestDb();
    await db.workoutSessions.add({
      ...session,
      status: 'IN_PROGRESS',
      endedAt: null,
      deletedAt: '2026-09-30T00:00:00.000Z',
    });

    expect((await readDeviceDataSummary(db)).hasInProgressSession).toBe(false);
  });
});
