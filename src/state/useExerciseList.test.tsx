import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import type { FitnessDb } from '@/data/dexie/db';
import { ensureSeed } from '@/data/dexie/ensureSeed';
import { DexieBodyMeasurementRepository } from '@/data/dexie/bodyMeasurementRepository';
import { DexieExerciseRepository } from '@/data/dexie/exerciseRepository';
import { DexieRoutineRepository } from '@/data/dexie/routineRepository';
import { DexieSessionRepository } from '@/data/dexie/sessionRepository';
import { DexieSetRepository } from '@/data/dexie/setRepository';
import { DexieWeeklyPlanRepository } from '@/data/dexie/weeklyPlanRepository';
import { seedExercises } from '@/data/seed/exerciseSeed';
import type { ExerciseInput } from '@/data/repositories/exerciseRepository';
import { createTestDb } from '@/test/db';
import { RepositoriesContext, type AppRepositories } from './repositoriesContext';
import { useExerciseList, type ExerciseListResult } from './useExerciseList';

const INPUT: ExerciseInput = {
  name: '케이블 Y 레이즈',
  primaryMuscle: 'SHOULDERS',
  secondaryMuscles: [],
  equipment: 'CABLE',
  trackingType: 'WEIGHT_REPS',
};

const countOf = (result: ExerciseListResult) =>
  result.status === 'ready' ? result.exercises.length : -1;

function setup(db: FitnessDb = createTestDb()) {
  const exercises = new DexieExerciseRepository(db);
  const repositories: AppRepositories = {
    exercises,
    routines: new DexieRoutineRepository(db),
    weeklyPlans: new DexieWeeklyPlanRepository(db),
    sessions: new DexieSessionRepository(db),
    sets: new DexieSetRepository(db),
    bodyMeasurements: new DexieBodyMeasurementRepository(db),
    ensureSeed: () => Promise.resolve(0),
  };
  const wrapper = ({ children }: { children: ReactNode }) => (
    <RepositoriesContext value={repositories}>{children}</RepositoriesContext>
  );
  const view = renderHook(() => useExerciseList(), { wrapper });
  return { ...view, exercises };
}

describe('useExerciseList', () => {
  it('다른 경로에서 운동을 추가·삭제하면 구독 결과가 바뀐다', async () => {
    const { result, exercises } = setup();
    await waitFor(() => expect(countOf(result.current.result)).toBe(0));

    const created = await exercises.save(INPUT);
    await waitFor(() => expect(countOf(result.current.result)).toBe(1));

    await exercises.remove(created.id);
    await waitFor(() => expect(countOf(result.current.result)).toBe(0));
  });

  it('시드가 든 DB에서도 추가를 반영한다', async () => {
    const db = createTestDb();
    await ensureSeed(db);
    const { result, exercises } = setup(db);
    const seeded = seedExercises().length;
    await waitFor(() => expect(countOf(result.current.result)).toBe(seeded));

    await exercises.save(INPUT);
    await waitFor(() => expect(countOf(result.current.result)).toBe(seeded + 1));
  });
});
