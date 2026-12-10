// 기기 데이터 건수 (T9 3.9절 덮어쓰기 확인 설명, 5.3절 백업 권장 경고 조건)
import type { FitnessDb } from './dexie/db';

export interface DeviceDataSummary {
  /** 살아 있는 `COMPLETED` 세션 수 */
  completedSessions: number;
  /** 살아 있는 체성분 기록 수 */
  bodyMeasurements: number;
  /** 살아 있는 `IN_PROGRESS` 세션이 있는지 */
  hasInProgressSession: boolean;
}

/** 한 읽기 트랜잭션에서 센다 */
export function readDeviceDataSummary(db: FitnessDb): Promise<DeviceDataSummary> {
  return db.transaction('r', db.workoutSessions, db.bodyMeasurements, async () => {
    const alive = <T extends { deletedAt: string | null }>(row: T) => row.deletedAt === null;
    const [completedSessions, inProgress, bodyMeasurements] = await Promise.all([
      db.workoutSessions.where('status').equals('COMPLETED').filter(alive).count(),
      db.workoutSessions.where('status').equals('IN_PROGRESS').filter(alive).count(),
      db.bodyMeasurements.filter(alive).count(),
    ]);
    return { completedSessions, bodyMeasurements, hasInProgressSession: inProgress > 0 };
  });
}
