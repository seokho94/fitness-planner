// 가져오기 병합 (T9 6.2절, F-IO-05). 기기 데이터와 파일 데이터를 메모리에서 합치는 순수 함수.
// 읽기·쓰기는 data/importService가 한 `rw` 트랜잭션 안에서 맡는다.
import { TEXT_LIMITS } from '../constants';
import { normalizeName } from '../exerciseName';
import type { BaseEntity, Exercise, IsoDateTime, UUID } from '../types';
import type { BackupDataV1 } from './importValidation';
import { BACKUP_TABLE_NAMES, type BackupTableName } from './schema';

export interface MergeResult {
  /** 테이블별로 써야 할 레코드(추가·교체·보정). `bulkPut`으로 쓴다 */
  writes: { [K in BackupTableName]: BackupDataV1[K] };
  /** 기기에 없던 파일 레코드 수 */
  added: number;
  /** 파일 쪽으로 교체했거나 보정으로 바뀐 기기 레코드 수 */
  updated: number;
}

export interface MergeOptions {
  /** 보정 시각. 모든 보정에 같은 값을 쓴다 */
  now: IsoDateTime;
  /** 앱 기본 운동 id. 기기에 레코드가 없어도 살아 있는 부모로 본다(보정 1-1) */
  seedExerciseIds?: ReadonlySet<UUID>;
}

type Change = 'added' | 'updated';

/** 테이블 하나의 병합 상태. 맵 순서는 기기 레코드 → 새로 추가한 파일 레코드 순이다 */
class MergedTable<T extends BaseEntity> {
  readonly rows = new Map<UUID, T>();
  readonly changes = new Map<UUID, Change>();

  constructor(device: readonly T[]) {
    for (const row of device) this.rows.set(row.id, row);
  }

  alive(): T[] {
    return [...this.rows.values()].filter((row) => row.deletedAt === null);
  }

  /** 레코드를 바꾼다. 이미 추가로 센 레코드는 추가로 남긴다 */
  set(row: T, change: Change): void {
    this.rows.set(row.id, row);
    if (this.changes.get(row.id) !== 'added') this.changes.set(row.id, change);
  }

  changed(): T[] {
    return [...this.changes.keys()].map((id) => this.rows.get(id)!);
  }
}

type MergedTables = { [K in BackupTableName]: MergedTable<BackupDataV1[K][number]> };

/** `updatedAt`이 늦은 순. 같으면 id 큰 순으로 정해 결과가 항상 같게 한다 */
function byLatest(a: BaseEntity, b: BaseEntity): number {
  if (a.updatedAt !== b.updatedAt) return a.updatedAt < b.updatedAt ? 1 : -1;
  return a.id < b.id ? 1 : a.id > b.id ? -1 : 0;
}

const laterOf = (a: IsoDateTime, b: IsoDateTime) => (a > b ? a : b);

/**
 * 레코드 단위 LWW(C-9) 뒤에 보정 1~5단계를 차례로 적용한다(T9 6.2절).
 * `updatedAt`은 이긴 쪽 값을 그대로 쓰고, 보정한 레코드만 `now`로 바꾼다. 같은 파일을 다시 병합하면
 * 추가 0건, 갱신 0건이다(멱등).
 */
export function mergeBackupData(
  device: BackupDataV1,
  file: BackupDataV1,
  options: MergeOptions,
): MergeResult {
  const tables = Object.fromEntries(
    BACKUP_TABLE_NAMES.map((name) => [name, new MergedTable<BaseEntity>(device[name])]),
  ) as unknown as MergedTables;

  for (const name of BACKUP_TABLE_NAMES) {
    mergeRecords(tables[name] as MergedTable<BaseEntity>, file[name]);
  }

  const { now } = options;
  softDeleteOrphans(tables, now, options.seedExerciseIds ?? new Set());
  dedupeRoutineExercises(tables, now);
  keepLatest(tables.weeklyPlans, (plan) => String(plan.dayOfWeek), now);
  keepLatest(tables.bodyMeasurements, (m) => m.measuredOn, now);
  renameExerciseConflicts(tables.exercises, now);

  let added = 0;
  let updated = 0;
  for (const name of BACKUP_TABLE_NAMES) {
    for (const change of tables[name].changes.values()) {
      if (change === 'added') added += 1;
      else updated += 1;
    }
  }
  const writes = Object.fromEntries(
    BACKUP_TABLE_NAMES.map((name) => [name, tables[name].changed()]),
  ) as unknown as MergeResult['writes'];
  return { writes, added, updated };
}

/** 비교 규칙 표: 없으면 추가, 파일이 더 늦으면 교체(삭제 상태 포함), 같거나 이르면 기기 유지 */
function mergeRecords<T extends BaseEntity>(table: MergedTable<T>, fileRows: readonly T[]): void {
  for (const fileRow of fileRows) {
    const deviceRow = table.rows.get(fileRow.id);
    if (!deviceRow) {
      table.set(fileRow, 'added');
      continue;
    }
    // 기본 운동은 기기에 있으면 항상 기기 쪽을 남긴다
    if ((deviceRow as Partial<Exercise>).isCustom === false) continue;
    if (fileRow.updatedAt > deviceRow.updatedAt) table.set(fileRow, 'updated');
  }
}

/**
 * 보정 1단계 (I-09). 삭제됐거나 없는 Routine·Exercise를 가리키는 살아 있는 RoutineExercise·WeeklyPlan을
 * 부모의 `deletedAt`으로 연쇄 soft delete한다. 부모는 되살리지 않는다.
 */
function softDeleteOrphans(
  tables: MergedTables,
  now: IsoDateTime,
  seedExerciseIds: ReadonlySet<UUID>,
): void {
  /** 부모가 살아 있으면 null, 삭제 상태면 그 `deletedAt`, 없으면 `now` */
  const routineGone = (id: UUID): IsoDateTime | null => {
    const routine = tables.routines.rows.get(id);
    if (!routine) return now;
    return routine.deletedAt;
  };
  const exerciseGone = (id: UUID): IsoDateTime | null => {
    const exercise = tables.exercises.rows.get(id);
    if (!exercise) return seedExerciseIds.has(id) ? null : now;
    // 기본 운동은 삭제할 수 없으므로 대상이 아니다
    if (!exercise.isCustom) return null;
    return exercise.deletedAt;
  };

  for (const item of tables.routineExercises.alive()) {
    const gone = [routineGone(item.routineId), exerciseGone(item.exerciseId)].filter(
      (at): at is IsoDateTime => at !== null,
    );
    if (gone.length === 0) continue;
    const deletedAt = gone.reduce(laterOf);
    tables.routineExercises.set({ ...item, deletedAt, updatedAt: now }, 'updated');
  }
  for (const plan of tables.weeklyPlans.alive()) {
    const deletedAt = routineGone(plan.routineId);
    if (deletedAt === null) continue;
    tables.weeklyPlans.set({ ...plan, deletedAt, updatedAt: now }, 'updated');
  }
}

/**
 * 같은 키의 살아 있는 레코드가 2개 이상이면 `updatedAt`이 가장 늦은 1개만 남기고 나머지는 soft delete한다
 * (보정 2~4단계). 지운 레코드가 있는 키 목록을 돌려준다.
 */
function keepLatest<T extends BaseEntity>(
  table: MergedTable<T>,
  keyOf: (row: T) => string,
  now: IsoDateTime,
): T[][] {
  const groups = new Map<string, T[]>();
  for (const row of table.alive()) {
    const key = keyOf(row);
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const resolved: T[][] = [];
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const [, ...losers] = [...group].sort(byLatest);
    for (const loser of losers) table.set({ ...loser, deletedAt: now, updatedAt: now }, 'updated');
    resolved.push(group);
  }
  return resolved;
}

/** 보정 2단계. 같은 루틴 안 같은 운동 중복을 지우고, 그 루틴의 `orderIndex`가 비면 0부터 다시 매긴다 */
function dedupeRoutineExercises(tables: MergedTables, now: IsoDateTime): void {
  const items = tables.routineExercises;
  const groups = keepLatest(items, (item) => `${item.routineId}|${item.exerciseId}`, now);
  const routineIds = new Set(groups.map((group) => group[0]!.routineId));
  for (const routineId of routineIds) {
    const alive = items
      .alive()
      .filter((item) => item.routineId === routineId)
      .sort((a, b) => a.orderIndex - b.orderIndex || (a.id < b.id ? -1 : 1));
    alive.forEach((item, index) => {
      if (item.orderIndex !== index)
        items.set({ ...item, orderIndex: index, updatedAt: now }, 'updated');
    });
  }
}

/**
 * 보정 5단계. 살아 있는 운동 이름이 겹치면(대소문자·공백 무시) `updatedAt`이 가장 늦은 운동(기본 운동이 있으면
 * 기본 운동)은 그대로 두고, 나머지 사용자 정의 운동 이름 끝에 ` (2)`, ` (3)`…을 붙인다.
 */
function renameExerciseConflicts(exercises: MergedTable<Exercise>, now: IsoDateTime): void {
  const alive = exercises.alive();
  const taken = new Set(alive.map((exercise) => normalizeName(exercise.name)));
  const groups = new Map<string, Exercise[]>();
  for (const exercise of alive) {
    const key = normalizeName(exercise.name);
    groups.set(key, [...(groups.get(key) ?? []), exercise]);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const sorted = [...group].sort(
      (a, b) => Number(a.isCustom) - Number(b.isCustom) || byLatest(a, b),
    );
    for (const exercise of sorted.slice(1)) {
      if (!exercise.isCustom) continue;
      const name = nextFreeName(exercise.name, taken);
      taken.add(normalizeName(name));
      exercises.set({ ...exercise, name, updatedAt: now }, 'updated');
    }
  }
}

/**
 * 이름 충돌 접미사 (I-11). ` (N)`을 붙여 50자를 넘으면 원래 이름 뒤쪽을 잘라 50자에 맞추고 끝 공백을 지운다.
 * 결과가 다른 살아 있는 운동과 또 겹치면 다음 번호로 다시 계산한다.
 * 코드 포인트 단위로 자르되 UTF-16 길이(Zod `max`)도 50자를 넘지 않게 한다.
 */
export function suffixedName(name: string, n: number): string {
  const suffix = ` (${n})`;
  const chars = [...name];
  const max = TEXT_LIMITS.exerciseName.max;
  while (chars.length > 0 && chars.join('').length + suffix.length > max) chars.pop();
  return `${chars.join('').trimEnd()}${suffix}`;
}

function nextFreeName(name: string, taken: ReadonlySet<string>): string {
  for (let n = 2; ; n += 1) {
    const candidate = suffixedName(name, n);
    if (!taken.has(normalizeName(candidate))) return candidate;
  }
}
