import type { Equipment, MuscleGroup } from '../../domain/enums';
import type { Exercise, IsoDateTime, UUID } from '../../domain/types';
import type { QueryOptions } from './common';

/** 목록 필터 (T3 2.3·2.4절). 그룹 안은 OR, 그룹 사이는 AND. 빈 배열·생략은 전체 */
export interface ExerciseFilter {
  /** 주 부위(`primaryMuscle`)만 본다 (T3 4.2절) */
  muscles?: readonly MuscleGroup[];
  equipments?: readonly Equipment[];
}

/** 운동 추가·편집 입력. `isCustom`은 Repository가 `true`로 넣는다. */
export interface ExerciseInput {
  /** 없으면 새로 만들고, 있으면 그 운동을 수정한다 */
  id?: UUID;
  name: string;
  primaryMuscle: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  equipment: Equipment;
  trackingType: Exercise['trackingType'];
}

/** 운동 저장소 (T1 8.2절, T3 2·7·8장) */
export interface ExerciseRepository {
  /** 살아 있는 운동을 이름 가나다순(같으면 id 오름차순)으로 돌려준다 (T3 2.3절) */
  list(filter?: ExerciseFilter): Promise<Exercise[]>;
  /** 기본은 살아 있는 운동만. 지난 기록에서 열 때는 `includeDeleted` */
  getById(id: UUID, options?: QueryOptions): Promise<Exercise | undefined>;
  /**
   * 사용자 정의 운동을 만들거나 고친다. 이름은 가공(T3 2.2절)해서 저장한다.
   * - 이름 중복: `DuplicateExerciseNameError`
   * - 기본 운동 수정: `BuiltInExerciseReadOnlyError`
   * - 참조가 있는 운동의 기록 유형 변경: `TrackingTypeLockedError`
   * - 필드 규칙 위반: `ExerciseValidationError`
   * - 수정 대상이 없거나 삭제됨: `ExerciseNotFoundError`
   */
  save(input: ExerciseInput): Promise<Exercise>;
  /**
   * 사용자 정의 운동을 soft delete하고, 참조하는 RoutineExercise도 같은 `deletedAt`으로 지운 뒤
   * 그 루틴의 남은 항목 `orderIndex`를 0부터 다시 매긴다(T1 1.3절, T3 7.3절). 삭제된 운동을 돌려준다.
   * - 기본 운동: `BuiltInExerciseReadOnlyError`
   * - 진행 중 세션에 살아 있는 세트가 있음: `ExerciseInUseError`
   * - 운동이 없음: `ExerciseNotFoundError`
   */
  remove(id: UUID): Promise<Exercise>;
  /**
   * `remove()`가 지운 운동과 같은 `deletedAt`의 RoutineExercise를 되살린다(T3 7.3절 실행 취소).
   * 루틴 항목은 삭제 전 `orderIndex` 자리에 다시 끼우고 뒤 항목을 1씩 민다. 그 사이 지워진 루틴의 항목은 두고 간다.
   * - 같은 이름의 살아 있는 운동이 생김: `DuplicateExerciseNameError`
   * - 운동이 없음: `ExerciseNotFoundError`
   */
  restore(id: UUID, deletedAt: IsoDateTime): Promise<Exercise>;
  /** WorkoutSet·RoutineExercise 참조(soft delete 포함)가 있으면 `true` (T1 4.3절, T3 8.4절) */
  isTrackingTypeLocked(id: UUID): Promise<boolean>;
  /** 삭제 확인 문구(T3 7.4.2절), 진행 중 세션 확인(7.4.3절), 편집 화면 주 부위 안내(7.2절)에 쓰는 사용 현황 */
  getUsage(id: UUID): Promise<ExerciseUsage>;
}

export interface ExerciseUsage {
  /** 이 운동이 살아 있는 항목으로 든 살아 있는 루틴 이름(가나다순) */
  routineNames: string[];
  /** 살아 있는 세트 수 */
  setCount: number;
  /** 살아 있는 완료 세트 수 */
  completedSetCount: number;
  /** 살아 있는 진행 중 세션에 살아 있는 세트가 있음(삭제 금지, T3 7.3절) */
  inUse: boolean;
}
