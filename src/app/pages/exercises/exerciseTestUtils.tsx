// S-03·S-04 화면 테스트 도우미. 시드 141개를 모두 넣으면 S-02가 느려지므로 필요한 기본 운동만 넣는다.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import type { FitnessDb } from '@/data/dexie/db';
import { DexieExerciseRepository } from '@/data/dexie/exerciseRepository';
import type { ExerciseInput } from '@/data/repositories/exerciseRepository';
import { seedExercises } from '@/data/seed/exerciseSeed';
import type { SessionStatus } from '@/domain/enums';
import type { Exercise, UUID } from '@/domain/types';
import { createTestDb } from '@/test/db';
import { AppToaster, notify } from '@/ui/components/common';
import { createTestRepositories, renderAt } from '../../testUtils';

/**
 * 여러 시험 파일이 함께 돌면 화면 이동 뒤 다시 그리는 데 findBy·waitFor 기본값(1초)을 넘길 때가 있다.
 * 이 도우미를 쓰는 파일에서 `configure({ asyncUtilTimeout: SCREEN_TIMEOUT })`로 늘린다.
 */
export const SCREEN_TIMEOUT = 10_000;

const SEED = seedExercises();
const AT = '2026-10-01T00:00:00.000Z';
export const DEFAULT_SEEDS = ['바벨 벤치프레스', '랫풀다운', '풀업', '덤벨 컬'];

export function seed(name: string): Exercise {
  const found = SEED.find((e) => e.name === name);
  if (!found) throw new Error(`시드에 없는 운동: ${name}`);
  return found;
}

export const Y_RAISE: ExerciseInput = {
  name: '케이블 Y 레이즈',
  primaryMuscle: 'SHOULDERS',
  secondaryMuscles: ['BACK'],
  equipment: 'CABLE',
  trackingType: 'WEIGHT_REPS',
};

let sequence = 0;
function nextId(): UUID {
  return `01999a3c-2222-7000-8000-${String(++sequence).padStart(12, '0')}`;
}

interface SetupContext {
  db: FitnessDb;
  exercises: DexieExerciseRepository;
}

/** 기본 운동 몇 개를 넣고 `entries`(마지막이 현재 화면)로 앱을 그린다. 토스트 영역도 함께 그린다. */
export async function setupScreen<T = void>(
  entries: (ctx: T) => string[],
  options: { seeds?: string[]; before?: (ctx: SetupContext) => Promise<T> } = {},
) {
  const db = createTestDb();
  await db.exercises.bulkAdd((options.seeds ?? DEFAULT_SEEDS).map(seed));
  const exercises = new DexieExerciseRepository(db);
  const ctx = (await options.before?.({ db, exercises })) as T;
  const view = renderAt(entries(ctx), {
    repositories: { ...createTestRepositories(db), exercises },
  });
  render(<AppToaster />);
  return { ...view, db, exercises, ctx };
}

export function dismissToasts() {
  act(() => {
    notify.dismiss();
  });
}

export async function addRoutine(db: FitnessDb, name: string): Promise<UUID> {
  const id = nextId();
  await db.routines.add({ id, createdAt: AT, updatedAt: AT, deletedAt: null, name, note: '' });
  return id;
}

export async function addRoutineItem(
  db: FitnessDb,
  routineId: UUID,
  exerciseId: UUID,
  orderIndex: number,
): Promise<UUID> {
  const id = nextId();
  await db.routineExercises.add({
    id,
    createdAt: AT,
    updatedAt: AT,
    deletedAt: null,
    routineId,
    exerciseId,
    orderIndex,
    targetSets: 3,
    targetReps: 10,
    targetWeight: null,
    targetDurationSec: null,
    restSec: null,
  });
  return id;
}

export async function addSession(db: FitnessDb, status: SessionStatus): Promise<UUID> {
  const id = nextId();
  await db.workoutSessions.add({
    id,
    createdAt: AT,
    updatedAt: AT,
    deletedAt: null,
    routineId: null,
    status,
    startedAt: AT,
    endedAt: status === 'COMPLETED' ? AT : null,
    note: '',
    restTimerEndsAt: null,
  });
  return id;
}

export async function addSets(
  db: FitnessDb,
  sessionId: UUID,
  exerciseId: UUID,
  count: number,
  deletedAt: string | null = null,
): Promise<UUID[]> {
  const ids = Array.from({ length: count }, nextId);
  await db.workoutSets.bulkAdd(
    ids.map((id, setOrder) => ({
      id,
      createdAt: AT,
      updatedAt: AT,
      deletedAt,
      sessionId,
      exerciseId,
      exerciseOrder: 0,
      setOrder,
      setType: 'NORMAL' as const,
      weight: 10,
      reps: 12,
      durationSec: null,
      rpe: null,
      isCompleted: true,
      completedAt: AT,
    })),
  );
  return ids;
}

/** 칩 그룹(주 부위·보조 부위·장비) 안의 칩 */
export function chip(group: string, label: string): HTMLButtonElement {
  // 단일 선택 칩 그룹은 role이 group이 아니라서 aria-label로 찾는다.
  return within(screen.getByLabelText(group)).getByText(label, {
    selector: 'button',
  }) as HTMLButtonElement;
}

export const trackingGroup = () => screen.getByRole('radiogroup', { name: '기록 유형' });
export const trackingRadio = (name: string) => within(trackingGroup()).getByRole('radio', { name });
export const nameInput = () => screen.getByRole('textbox', { name: '운동 이름' });
/** 편집 화면은 운동을 읽은 뒤에 폼을 그린다 */
export const formReady = () => screen.findByRole('textbox', { name: '운동 이름' });

export function typeName(value: string) {
  fireEvent.change(nameInput(), { target: { value } });
}

/** 헤더 `[...]` 메뉴를 열고 항목을 누른다 */
export async function chooseMenu(item: '편집' | '삭제') {
  fireEvent.keyDown(screen.getByRole('button', { name: '더보기' }), { key: 'Enter' });
  fireEvent.click(await screen.findByRole('menuitem', { name: item }));
}
