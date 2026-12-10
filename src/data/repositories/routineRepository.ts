import type { IsoDateTime, Routine, RoutineExercise, UUID } from '../../domain/types';
import type { QueryOptions } from './common';

/** 루틴 편집 폼의 루틴 값. 없으면 새로 만들고, `id`가 있으면 그 루틴을 고친다. */
export interface RoutineInput {
  id?: UUID;
  name: string;
  /** 생략하면 `''` */
  note?: string;
}

/** 루틴 편집 폼의 항목 하나. 배열 순서가 곧 `orderIndex`다. */
export interface RoutineExerciseInput {
  /** 기존 항목이면 그 id. 없으면 새 항목 */
  id?: UUID;
  exerciseId: UUID;
  targetSets: number;
  targetReps: number | null;
  targetWeight: number | null;
  targetDurationSec: number | null;
  /** MVP UI는 입력받지 않는다(T1 2.3절). 생략하면 기존 값, 새 항목은 `null` */
  restSec?: number | null;
}

export interface RoutineWithExercises {
  routine: Routine;
  /** 살아 있는 항목, `orderIndex` 오름차순 */
  exercises: RoutineExercise[];
}

/** 루틴 저장소 (T1 2.2·2.3절, T5 4·7장) */
export interface RoutineRepository {
  /** 살아 있는 루틴을 `updatedAt` 최신순(같으면 id 오름차순)으로 돌려준다 (T5 3절) */
  list(): Promise<Routine[]>;
  /** 루틴과 살아 있는 항목. 기본은 살아 있는 루틴만. 지난 기록에서 열 때는 `includeDeleted` */
  getWithExercises(id: UUID, options?: QueryOptions): Promise<RoutineWithExercises | undefined>;
  /**
   * 루틴과 항목 목록을 한 트랜잭션에 저장한다(T5 4.5절). 항목은 배열 순서대로 `orderIndex`를 0부터 다시 매기고,
   * 목록에서 빠진 기존 항목은 soft delete한다.
   * - 이름·메모·항목 수·목표값 규칙 위반, `exerciseId` 중복, 이 루틴에 없는 항목 id: `RoutineValidationError`
   * - 없거나 삭제된 운동: `RoutineExerciseUnavailableError`
   * - 수정 대상 루틴이 없거나 삭제됨: `RoutineNotFoundError`
   */
  save(routine: RoutineInput, items: readonly RoutineExerciseInput[]): Promise<RoutineWithExercises>;
  /**
   * 루틴을 soft delete하고 그 루틴의 RoutineExercise와 WeeklyPlan도 같은 `deletedAt`으로 지운다(T1 1.3절).
   * 이미 삭제된 루틴은 그대로 돌려준다.
   * - 루틴이 없음: `RoutineNotFoundError`
   */
  remove(id: UUID): Promise<Routine>;
  /**
   * 삭제의 실행 취소(T5 7.1절). 루틴과 같은 `deletedAt`을 가진 RoutineExercise·WeeklyPlan을 함께 되살린다.
   * 그 사이 같은 요일에 다른 배정이 생겼으면 그 요일 배정은 되살리지 않는다. 살아 있는 루틴은 그대로 돌려준다.
   * - 루틴이 없거나 `deletedAt`이 다름: `RoutineNotFoundError`
   */
  restore(id: UUID, deletedAt: IsoDateTime): Promise<Routine>;
}
