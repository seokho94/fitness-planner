import { createContext } from 'react';
import type { BodyMeasurementRepository } from '@/data/repositories/bodyMeasurementRepository';
import type { ExerciseRepository } from '@/data/repositories/exerciseRepository';
import type { RoutineRepository } from '@/data/repositories/routineRepository';
import type { SessionRepository } from '@/data/repositories/sessionRepository';
import type { SetRepository } from '@/data/repositories/setRepository';
import type { WeeklyPlanRepository } from '@/data/repositories/weeklyPlanRepository';

/** 화면이 쓰는 Repository 묶음. 앱은 runtime에서, 테스트는 테스트 DB로 만든다 */
export interface AppRepositories {
  exercises: ExerciseRepository;
  routines: RoutineRepository;
  weeklyPlans: WeeklyPlanRepository;
  sessions: SessionRepository;
  sets: SetRepository;
  bodyMeasurements: BodyMeasurementRepository;
  /** 빠진 기본 운동 다시 넣기(T3 3.5절 `다시 시도`) */
  ensureSeed: () => Promise<unknown>;
}

export const RepositoriesContext = createContext<AppRepositories | null>(null);
