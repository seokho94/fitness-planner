// CSV 내보내기 (T9 6.1절, F-IO-03). JSON 백업과 달리 마지막 백업 시각을 바꾸지 않는다(T9 5.2절).
import { systemClock, type Clock } from '@/domain/clock';
import {
  BODY_CSV_COLUMNS,
  buildBodyCsvRows,
  buildSetCsvRows,
  SET_CSV_COLUMNS,
  toCsv,
  type CsvTarget,
} from '@/domain/backup/csv';
import { csvFileName } from '@/domain/backup/fileName';
import type { ExportResult, FilePort } from '@/platform/types';
import type { FitnessDb } from './dexie/db';

export interface CsvExportDeps {
  files: FilePort;
  clock?: Clock;
}

export interface CsvExportOutcome {
  result: ExportResult;
  fileName: string;
}

/** 대상 테이블을 한 읽기 트랜잭션으로 읽어 CSV 문자열을 만든다 */
export async function buildCsv(db: FitnessDb, target: CsvTarget): Promise<string> {
  if (target === 'body') {
    const measurements = await db.bodyMeasurements.toArray();
    return toCsv(BODY_CSV_COLUMNS, buildBodyCsvRows(measurements));
  }
  const source = await db.transaction(
    'r',
    [db.workoutSessions, db.workoutSets, db.exercises, db.routines],
    async () => {
      const [sessions, sets, exercises, routines] = await Promise.all([
        db.workoutSessions.toArray(),
        db.workoutSets.toArray(),
        db.exercises.toArray(),
        db.routines.toArray(),
      ]);
      return { sessions, sets, exercises, routines };
    },
  );
  return toCsv(SET_CSV_COLUMNS, buildSetCsvRows(source));
}

/** 파일 하나를 `text/csv`로 내보낸다. 읽기·파일 쓰기에 실패하면 reject한다 */
export async function exportCsv(
  db: FitnessDb,
  target: CsvTarget,
  deps: CsvExportDeps,
): Promise<CsvExportOutcome> {
  const clock = deps.clock ?? systemClock;
  const content = await buildCsv(db, target);
  const fileName = csvFileName(target, clock.now());
  const result = await deps.files.exportFile({ fileName, mimeType: 'text/csv', content });
  return { result, fileName };
}
