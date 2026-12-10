// CSV 내보내기 (T9 6.1절, F-IO-03). DB 읽기는 data/csvExportService.ts가 하고, 여기서는 행과 문자열만 만든다.
import { format } from 'date-fns';
import { bodyFatMassKg, isAggregatedSet, setVolume } from '../calc';
import { sessionLocalDate } from '../date';
import type {
  BodyMeasurement,
  Exercise,
  Routine,
  UUID,
  WorkoutSession,
  WorkoutSet,
} from '../types';

/** 엑셀이 UTF-8로 읽게 하는 BOM. 파일 첫 바이트가 EF BB BF가 된다 */
export const CSV_BOM = String.fromCharCode(0xfeff);
const CSV_EOL = '\r\n';

export const CSV_TARGETS = ['sets', 'body'] as const;
export type CsvTarget = (typeof CSV_TARGETS)[number];

export const SET_CSV_COLUMNS = [
  'date',
  'session_started_at',
  'routine_name',
  'exercise_name',
  'primary_muscle',
  'tracking_type',
  'exercise_order',
  'set_order',
  'set_type',
  'weight_kg',
  'reps',
  'duration_sec',
  'rpe',
  'volume_kg',
] as const;

export const BODY_CSV_COLUMNS = [
  'measured_on',
  'weight_kg',
  'body_fat_percent',
  'skeletal_muscle_kg',
  'body_fat_kg',
  'note',
] as const;

type CsvValue = string | number | null;
type CsvRow<C extends readonly string[]> = Record<C[number], CsvValue>;
export type SetCsvRow = CsvRow<typeof SET_CSV_COLUMNS>;
export type BodyCsvRow = CsvRow<typeof BODY_CSV_COLUMNS>;

/** RFC 4180: 쉼표·따옴표·줄바꿈이 있으면 따옴표로 감싸고 안의 따옴표는 두 번 쓴다 */
export function escapeCsvField(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** 계산 열은 소수 둘째 자리 반올림, 끝의 0 제거 (I-15). `217.04999…` → `217.05` */
export function roundCalculated(value: number): number {
  return Math.round(value * 100) / 100;
}

/** 값 없음은 빈 칸. 숫자는 `String()` 그대로라 반올림·천 단위 쉼표 없이 끝의 0을 쓰지 않는다(`61.25`, `60`) */
function cell(value: CsvValue): string {
  if (value === null) return '';
  return escapeCsvField(String(value));
}

/** BOM + 헤더 + 행. 줄바꿈은 CRLF이고 마지막 행 뒤에도 붙인다 */
export function toCsv<C extends readonly string[]>(columns: C, rows: readonly CsvRow<C>[]): string {
  const lines = [
    columns.join(','),
    ...rows.map((row) => columns.map((column: C[number]) => cell(row[column])).join(',')),
  ];
  return CSV_BOM + lines.map((line) => line + CSV_EOL).join('');
}

/** 로컬 시간대 `YYYY-MM-DD HH:mm` */
function localDateTime(iso: string): string {
  return format(new Date(iso), 'yyyy-MM-dd HH:mm');
}

/** 저장된 순서 값(소수가 섞일 수 있다)을 1부터 매긴 순번으로 바꾼다 */
function rankOf(values: readonly number[]): Map<number, number> {
  const sorted = [...new Set(values)].sort((a, b) => a - b);
  return new Map(sorted.map((value, index) => [value, index + 1]));
}

export interface SetCsvSource {
  sessions: readonly WorkoutSession[];
  sets: readonly WorkoutSet[];
  /** 삭제된 운동·루틴도 넣는다. 과거 기록의 이름을 보여야 한다 */
  exercises: readonly Exercise[];
  routines: readonly Routine[];
}

/**
 * 운동 기록 CSV 행 (T9 6.1절). 살아 있는 `COMPLETED` 세션의 살아 있는 완료 세트만 담는다(워밍업 포함).
 * 세션 시작 순, 세션 안에서는 운동 순서·세트 순서대로 놓는다.
 * `volume_kg`는 집계 대상 세트(T1 5장)인 `WEIGHT_REPS` 세트만 값이 있다.
 */
export function buildSetCsvRows(source: SetCsvSource): SetCsvRow[] {
  const exercises = new Map<UUID, Exercise>(source.exercises.map((e) => [e.id, e]));
  const routines = new Map<UUID, Routine>(source.routines.map((r) => [r.id, r]));
  const setsBySession = new Map<UUID, WorkoutSet[]>();
  for (const set of source.sets) {
    if (set.deletedAt !== null || !set.isCompleted) continue;
    const list = setsBySession.get(set.sessionId) ?? [];
    list.push(set);
    setsBySession.set(set.sessionId, list);
  }

  const sessions = source.sessions
    .filter((session) => session.deletedAt === null && session.status === 'COMPLETED')
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt) || a.id.localeCompare(b.id));

  const rows: SetCsvRow[] = [];
  for (const session of sessions) {
    const sets = (setsBySession.get(session.id) ?? []).sort(
      (a, b) => a.exerciseOrder - b.exerciseOrder || a.setOrder - b.setOrder,
    );
    const exerciseRank = rankOf(sets.map((set) => set.exerciseOrder));
    const routineName =
      session.routineId === null ? '' : (routines.get(session.routineId)?.name ?? '');
    const date = sessionLocalDate(session);
    const startedAt = localDateTime(session.startedAt);
    let previousExerciseOrder: number | null = null;
    let setNumber = 0;

    for (const set of sets) {
      setNumber = set.exerciseOrder === previousExerciseOrder ? setNumber + 1 : 1;
      previousExerciseOrder = set.exerciseOrder;
      const exercise = exercises.get(set.exerciseId);
      const volume =
        exercise?.trackingType === 'WEIGHT_REPS' &&
        set.weight !== null &&
        set.reps !== null &&
        isAggregatedSet(set, session)
          ? roundCalculated(setVolume(set, exercise.trackingType))
          : null;

      rows.push({
        date,
        session_started_at: startedAt,
        routine_name: routineName,
        exercise_name: exercise?.name ?? '',
        primary_muscle: exercise?.primaryMuscle ?? '',
        tracking_type: exercise?.trackingType ?? '',
        exercise_order: exerciseRank.get(set.exerciseOrder)!,
        set_order: setNumber,
        set_type: set.setType,
        weight_kg: set.weight,
        reps: set.reps,
        duration_sec: set.durationSec,
        rpe: set.rpe,
        volume_kg: volume,
      });
    }
  }
  return rows;
}

/** 체성분 CSV 행 (T9 6.1절). 살아 있는 기록만 측정일 순으로 담는다 */
export function buildBodyCsvRows(measurements: readonly BodyMeasurement[]): BodyCsvRow[] {
  return measurements
    .filter((m) => m.deletedAt === null)
    .sort((a, b) => a.measuredOn.localeCompare(b.measuredOn) || a.id.localeCompare(b.id))
    .map((m) => {
      const fatKg = bodyFatMassKg(m);
      return {
        measured_on: m.measuredOn,
        weight_kg: m.weightKg,
        body_fat_percent: m.bodyFatPercent,
        skeletal_muscle_kg: m.skeletalMuscleKg,
        body_fat_kg: fatKg === null ? null : roundCalculated(fatKg),
        note: m.note,
      };
    });
}
