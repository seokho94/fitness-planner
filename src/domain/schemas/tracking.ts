// 기록 유형(trackingType)별 필수·null 규칙 (T1 4.1절, 2.3절)
// 세트·루틴 항목만으로는 trackingType을 알 수 없으므로 운동의 trackingType을 받아 검사한다.
// 폼은 *SchemaFor()를, 가져오기 6-2단계와 Repository는 check*()를 쓴다.
import type { z } from 'zod';
import type { TrackingType } from '../enums';
import type { RoutineExercise, WorkoutSet } from '../types';
import { RoutineExerciseSchema, WorkoutSetSchema } from './entities';

export interface FieldIssue {
  path: string;
  message: string;
}

type SetValueField = 'weight' | 'reps' | 'durationSec';

/** 오류 문구용 이름. 조사(을/를, 이/가)를 함께 둔다. */
const FIELD_LABELS: Record<SetValueField, { object: string; subject: string }> = {
  weight: { object: '중량을', subject: '중량이' },
  reps: { object: '횟수를', subject: '횟수가' },
  durationSec: { object: '시간을', subject: '시간이' },
};

const TRACKING_LABELS: Record<TrackingType, string> = {
  WEIGHT_REPS: '중량×횟수 기록 운동',
  REPS_ONLY: '횟수 기록 운동',
  DURATION: '시간 기록 운동',
};

/** 기록 유형별로 값을 쓰는 필드. 목록에 없는 필드는 항상 null이다(T1 4.1절 표). */
export const SET_FIELDS_BY_TRACKING_TYPE: Record<TrackingType, readonly SetValueField[]> = {
  WEIGHT_REPS: ['weight', 'reps'],
  REPS_ONLY: ['reps'],
  DURATION: ['durationSec'],
};

const SET_VALUE_FIELDS: readonly SetValueField[] = ['weight', 'reps', 'durationSec'];

/**
 * WorkoutSet의 weight/reps/durationSec가 기록 유형 규칙을 지키는지 검사한다.
 * - 유형 밖 필드는 완료 여부와 관계없이 null이어야 한다.
 * - 완료 세트(isCompleted=true)는 유형 필드가 모두 있어야 한다.
 * 값 범위는 WorkoutSetSchema가 검사한다.
 */
export function checkSetTrackingFields(
  set: Pick<WorkoutSet, SetValueField | 'isCompleted'>,
  trackingType: TrackingType,
): FieldIssue[] {
  const used = SET_FIELDS_BY_TRACKING_TYPE[trackingType];
  const issues: FieldIssue[] = [];
  for (const field of SET_VALUE_FIELDS) {
    const value = set[field];
    if (!used.includes(field)) {
      if (value !== null) {
        issues.push({
          path: field,
          message: `${TRACKING_LABELS[trackingType]}에는 ${FIELD_LABELS[field].object} 넣을 수 없어요`,
        });
      }
    } else if (set.isCompleted && value === null) {
      issues.push({
        path: field,
        message: `완료한 세트에는 ${FIELD_LABELS[field].subject} 필요해요`,
      });
    }
  }
  return issues;
}

/**
 * RoutineExercise 목표 필드가 기록 유형 규칙을 지키는지 검사한다(T1 2.3절).
 * - targetReps: WEIGHT_REPS·REPS_ONLY면 필수, DURATION이면 null
 * - targetWeight: WEIGHT_REPS만 값 허용(선택), 그 외 null
 * - targetDurationSec: DURATION이면 필수, 그 외 null
 */
export function checkRoutineExerciseTrackingFields(
  item: Pick<RoutineExercise, 'targetReps' | 'targetWeight' | 'targetDurationSec'>,
  trackingType: TrackingType,
): FieldIssue[] {
  const issues: FieldIssue[] = [];
  const label = TRACKING_LABELS[trackingType];
  const usesReps = trackingType !== 'DURATION';

  if (usesReps && item.targetReps === null) {
    issues.push({ path: 'targetReps', message: '목표 횟수가 필요해요' });
  }
  if (!usesReps && item.targetReps !== null) {
    issues.push({ path: 'targetReps', message: `${label}에는 목표 횟수를 넣을 수 없어요` });
  }
  if (trackingType !== 'WEIGHT_REPS' && item.targetWeight !== null) {
    issues.push({ path: 'targetWeight', message: `${label}에는 목표 중량을 넣을 수 없어요` });
  }
  if (trackingType === 'DURATION' && item.targetDurationSec === null) {
    issues.push({ path: 'targetDurationSec', message: '목표 시간이 필요해요' });
  }
  if (trackingType !== 'DURATION' && item.targetDurationSec !== null) {
    issues.push({
      path: 'targetDurationSec',
      message: `${label}에는 목표 시간을 넣을 수 없어요`,
    });
  }
  return issues;
}

function addIssues(ctx: z.RefinementCtx, issues: FieldIssue[]): void {
  for (const issue of issues) {
    ctx.addIssue({ code: 'custom', path: [issue.path], message: issue.message });
  }
}

/** 기록 유형 규칙까지 검사하는 WorkoutSet 스키마 */
export function workoutSetSchemaFor(trackingType: TrackingType) {
  return WorkoutSetSchema.superRefine((set, ctx) =>
    addIssues(ctx, checkSetTrackingFields(set, trackingType)),
  );
}

/** 기록 유형 규칙까지 검사하는 RoutineExercise 스키마 */
export function routineExerciseSchemaFor(trackingType: TrackingType) {
  return RoutineExerciseSchema.superRefine((item, ctx) =>
    addIssues(ctx, checkRoutineExerciseTrackingFields(item, trackingType)),
  );
}
