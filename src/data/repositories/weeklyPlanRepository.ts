import type { DayOfWeek, IsoDateTime, UUID, WeeklyPlan } from '../../domain/types';

/** 요일별 루틴 배정 저장소 (T1 2.4절, T5 5장). 배정은 주차와 관계없이 매주 같다. */
export interface WeeklyPlanRepository {
  /** 살아 있는 배정을 `dayOfWeek` 오름차순으로 돌려준다. 요일마다 최대 1건 */
  listForWeek(): Promise<WeeklyPlan[]>;
  /** 그 요일의 살아 있는 배정. 휴식일이면 `undefined` */
  getForDay(dayOfWeek: DayOfWeek): Promise<WeeklyPlan | undefined>;
  /**
   * 요일에 루틴을 배정한다(T5 5.1절). 살아 있는 배정이 있으면 `routineId`를 바꾸고, 없으면 새로 만든다.
   * 같은 요일에 살아 있는 배정이 여럿이면 `updatedAt` 최신 1건만 남기고 나머지는 soft delete한다(T5 5.5절).
   * - 요일 값 오류: `RangeError`
   * - 루틴이 없거나 삭제됨: `RoutineNotFoundError`
   */
  assign(dayOfWeek: DayOfWeek, routineId: UUID): Promise<WeeklyPlan>;
  /** 그 요일의 살아 있는 배정을 모두 soft delete한다. 지운 배정이 없으면 `undefined` */
  unassign(dayOfWeek: DayOfWeek): Promise<WeeklyPlan | undefined>;
  /**
   * 휴식일 지정의 실행 취소(T5 5.4절). `deletedAt`이 같은 배정을 되살린다.
   * 그 사이 같은 요일에 살아 있는 배정이 생겼으면 되살리지 않고 `undefined`를 돌려준다(T5 5.6절).
   * - 배정이 없거나 `deletedAt`이 다름: `WeeklyPlanNotFoundError`
   * - 가리키는 루틴이 삭제됨: `RoutineNotFoundError`
   */
  restore(id: UUID, deletedAt: IsoDateTime): Promise<WeeklyPlan | undefined>;
}
