// 세션 히스토리 목록의 주별 묶음 (T7 4.1절, F-ST-01)
import {
  aggregatedSetsOf,
  isAggregatedSession,
  sessionSummary,
  type ExerciseLookup,
} from '../calc';
import { sessionLocalDate, weekStartOf } from '../date';
import type { LocalDate, WorkoutSession, WorkoutSet } from '../types';
import { groupSetsBySession, sumVolumes } from './volume';

export interface SessionListItem {
  session: WorkoutSession;
  /** 세션 날짜(`startedAt` 로컬) */
  localDate: LocalDate;
  /** 세션 볼륨. `WEIGHT_REPS` 집계 대상 세트가 없으면 `null`(`–`) */
  volumeKg: number | null;
  /** 집계 대상 세트 수(유형 무관) */
  setCount: number;
  /** 서로 다른 운동 수(집계 대상 세트 기준) */
  exerciseCount: number;
  /** 세션 시간(초). `endedAt`이 없으면 `null` */
  durationSec: number | null;
}

export interface SessionWeekGroup {
  /** 주의 월요일(로컬) */
  weekStart: LocalDate;
  /** `startedAt` 내림차순 */
  items: SessionListItem[];
  sessionCount: number;
  /** 주간 볼륨. 그 주에 `WEIGHT_REPS` 집계 대상 세트가 없을 때만 `null`(`볼륨 –`, I-24) */
  volumeKg: number | null;
}

/** 세션 목록 항목 하나 (T7 4.1.1절 #4). S-10·S-12와 같은 `sessionSummary()`로 계산한다 */
export function sessionListItem(
  session: WorkoutSession,
  sets: readonly WorkoutSet[],
  exercises: ExerciseLookup,
): SessionListItem {
  const summary = sessionSummary(session, sets, exercises);
  const exerciseIds = new Set(aggregatedSetsOf(session, sets).map((set) => set.exerciseId));
  return {
    session,
    localDate: sessionLocalDate(session),
    volumeKg: summary.weightRepsSetCount === 0 ? null : summary.volumeKg,
    setCount: summary.setCount,
    exerciseCount: exerciseIds.size,
    durationSec: summary.sessionDurationSec,
  };
}

/**
 * 집계 대상 세션을 로컬 주(월~일)로 묶는다 (T7 4.1.1절 #3). 주와 주 안 세션 모두 `startedAt` 내림차순.
 * 세션이 없는 주는 만들지 않는다. 진행 중·삭제된 세션은 빠진다.
 */
export function groupSessionsByWeek(
  sessions: readonly WorkoutSession[],
  sets: readonly WorkoutSet[],
  exercises: ExerciseLookup,
): SessionWeekGroup[] {
  const setsBySession = groupSetsBySession(sets);
  const sorted = sessions
    .filter(isAggregatedSession)
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt));

  const groups: SessionWeekGroup[] = [];
  for (const session of sorted) {
    const item = sessionListItem(session, setsBySession.get(session.id) ?? [], exercises);
    const weekStart = weekStartOf(item.localDate);
    let group = groups.at(-1);
    if (group?.weekStart !== weekStart) {
      group = { weekStart, items: [], sessionCount: 0, volumeKg: null };
      groups.push(group);
    }
    group.items.push(item);
  }
  for (const group of groups) {
    group.sessionCount = group.items.length;
    group.volumeKg = sumVolumes(group.items.map((item) => item.volumeKg));
  }
  return groups;
}
