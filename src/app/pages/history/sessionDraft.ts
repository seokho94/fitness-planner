// S-12 수정 모드 초안 (T6 3.4절 수정 모드, 5.3.2·5.3.3·5.3.5절). 화면 없이 테스트한다.
import { format } from 'date-fns';
import type { CompletedSessionDraft, SessionDetail } from '@/data/repositories/sessionRepository';
import type { SetType, TrackingType } from '@/domain/enums';
import type { Exercise, IsoDateTime, UUID } from '@/domain/types';
import {
  isCompletableValue,
  MISSING_VALUE_MESSAGES,
  setFieldsOf,
  type SetValueField,
} from '../workout/setValues';
import { MAX_SETS_PER_BLOCK } from '../workout/workoutTexts';
import { SESSION_EDIT_TEXTS as T } from './historyTexts';

export interface DraftSet {
  /** 화면 key. 기존 세트는 id, 새 세트는 `new-N` */
  key: string;
  /** 기존 세트 id. 새로 추가한 세트는 `null` */
  id: UUID | null;
  setType: SetType;
  weight: number | null;
  reps: number | null;
  durationSec: number | null;
  rpe: number | null;
}

export interface DraftBlock {
  exerciseId: UUID;
  /** 레코드가 없으면(데이터 손상) `undefined`. 그 블록은 읽기 전용이다(T6 5.3.6절) */
  exercise: Exercise | undefined;
  /** 비면 화면에서 블록을 감춘다. 실행 취소로 다시 채울 수 있다 */
  sets: DraftSet[];
}

/** 날짜 `yyyy-MM-dd`와 시각 `HH:mm`은 입력칸 값 그대로 둔다 */
export interface SessionDraft {
  startDate: string;
  startTime: string;
  endDate: string;
  endTime: string;
  blocks: DraftBlock[];
  /** 지운 기존 세트 id */
  removedSetIds: UUID[];
}

export type TimeField = 'start' | 'end';

/** 첫 오류 칸으로 포커스를 옮길 때 쓰는 입력칸 id */
export const editInputId = {
  time: (which: TimeField) => `session-edit-${which}-date`,
  set: (key: string, field: SetValueField) => `session-edit-${key}-${field}`,
};

export interface DraftErrors {
  start?: string;
  end?: string;
  /** 세트 key → 칸별 문구 */
  sets: Record<string, Partial<Record<SetValueField, string>>>;
}

const dateOf = (at: IsoDateTime) => format(new Date(at), 'yyyy-MM-dd');
const timeOf = (at: IsoDateTime) => format(new Date(at), 'HH:mm');

/** 저장된 세션에서 초안을 만든다. `detail.sets`는 이미 블록·세트 순서다 */
export function draftFromDetail({ session, sets, exercises }: SessionDetail): SessionDraft {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const blocks: DraftBlock[] = [];
  for (const set of sets) {
    let block = blocks.find((b) => b.exerciseId === set.exerciseId);
    if (!block) {
      block = { exerciseId: set.exerciseId, exercise: byId.get(set.exerciseId), sets: [] };
      blocks.push(block);
    }
    block.sets.push({
      key: set.id,
      id: set.id,
      setType: set.setType,
      weight: set.weight,
      reps: set.reps,
      durationSec: set.durationSec,
      rpe: set.rpe,
    });
  }
  const endedAt = session.endedAt ?? session.startedAt;
  return {
    startDate: dateOf(session.startedAt),
    startTime: timeOf(session.startedAt),
    endDate: dateOf(endedAt),
    endTime: timeOf(endedAt),
    blocks,
    removedSetIds: [],
  };
}

/**
 * 입력칸 값을 ISO 시각으로 바꾼다. 날짜·시각을 바꾸지 않았으면 원래 값(초 포함)을 그대로 쓰고,
 * 바꿨으면 초를 0으로 둔다(T6 3.4절 수정 모드 #2). 칸이 비었으면 `null`.
 */
export function draftTime(date: string, time: string, original: IsoDateTime): IsoDateTime | null {
  if (date === dateOf(original) && time === timeOf(original)) return original;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const at = new Date(`${date}T${time}:00`);
  return Number.isNaN(at.getTime()) ? null : at.toISOString();
}

/** 수정 모드 검증 (T6 5.3.5절). 오류가 없으면 `null` */
export function validateDraft(
  draft: SessionDraft,
  original: { startedAt: IsoDateTime; endedAt: IsoDateTime },
  now: Date,
): DraftErrors | null {
  const errors: DraftErrors = { sets: {} };
  const nowIso = now.toISOString();
  const startedAt = draftTime(draft.startDate, draft.startTime, original.startedAt);
  const endedAt = draftTime(draft.endDate, draft.endTime, original.endedAt);
  if (startedAt === null) errors.start = T.timeRequired;
  else if (startedAt > nowIso) errors.start = T.futureTime;
  if (endedAt === null) errors.end = T.timeRequired;
  else if (endedAt > nowIso) errors.end = T.futureTime;
  else if (startedAt !== null && endedAt < startedAt) errors.end = T.endBeforeStart;

  for (const block of draft.blocks) {
    if (!block.exercise) continue; // 읽기 전용 블록은 고칠 수 없으므로 검사하지 않는다
    for (const set of block.sets) {
      const setErrors = setValueErrors(set, block.exercise.trackingType);
      if (setErrors) errors.sets[set.key] = setErrors;
    }
  }
  const hasErrors =
    errors.start !== undefined || errors.end !== undefined || Object.keys(errors.sets).length > 0;
  return hasErrors ? errors : null;
}

function setValueErrors(
  set: DraftSet,
  trackingType: TrackingType,
): Partial<Record<SetValueField, string>> | null {
  const result: Partial<Record<SetValueField, string>> = {};
  for (const field of setFieldsOf(trackingType)) {
    const value = set[field];
    if (!isCompletableValue(field, value)) {
      result[field] = value === null ? MISSING_VALUE_MESSAGES[field] : T.invalidValue;
    }
  }
  return Object.keys(result).length > 0 ? result : null;
}

/** 초안에 남은 세트 수 */
export function draftSetCount(draft: SessionDraft): number {
  return draft.blocks.reduce((sum, block) => sum + block.sets.length, 0);
}

/** 저장할 값이 처음과 같은지. 같으면 DB에 쓰지 않는다(T6 3.4절 수정 모드 #1) */
export function sameDraft(a: SessionDraft, b: SessionDraft): boolean {
  return JSON.stringify(comparable(a)) === JSON.stringify(comparable(b));
}

function comparable(draft: SessionDraft) {
  return {
    times: [draft.startDate, draft.startTime, draft.endDate, draft.endTime],
    sets: draft.blocks.flatMap((block) =>
      block.sets.map((s) => [s.id, block.exerciseId, s.weight, s.reps, s.durationSec, s.rpe]),
    ),
  };
}

/** Repository에 넘길 초안. 검증을 통과한 초안만 넘긴다 */
export function toCompletedSessionDraft(
  draft: SessionDraft,
  original: { startedAt: IsoDateTime; endedAt: IsoDateTime },
): CompletedSessionDraft {
  return {
    startedAt: draftTime(draft.startDate, draft.startTime, original.startedAt)!,
    endedAt: draftTime(draft.endDate, draft.endTime, original.endedAt)!,
    sets: draft.blocks.flatMap((block) =>
      block.sets.map((s) => ({
        id: s.id,
        exerciseId: block.exerciseId,
        weight: s.weight,
        reps: s.reps,
        durationSec: s.durationSec,
        rpe: s.rpe,
      })),
    ),
    removedSetIds: draft.removedSetIds,
  };
}

export function canAddSet(block: DraftBlock): boolean {
  return block.sets.length < MAX_SETS_PER_BLOCK;
}

let newKeySeq = 0;

/** 블록의 마지막 세트 값을 복사한 세트를 맨 아래에 추가한다(T6 3.4절 수정 모드 #4) */
export function addDraftSet(draft: SessionDraft, exerciseId: UUID): SessionDraft {
  return mapBlock(draft, exerciseId, (block) => {
    if (!canAddSet(block)) return block;
    const last = block.sets.at(-1);
    const added: DraftSet = {
      key: `new-${++newKeySeq}`,
      id: null,
      setType: 'NORMAL',
      weight: last?.weight ?? null,
      reps: last?.reps ?? null,
      durationSec: last?.durationSec ?? null,
      rpe: null,
    };
    return { ...block, sets: [...block.sets, added] };
  });
}

export function updateDraftSet(
  draft: SessionDraft,
  exerciseId: UUID,
  key: string,
  field: SetValueField,
  value: number | null,
): SessionDraft {
  return mapBlock(draft, exerciseId, (block) => ({
    ...block,
    sets: block.sets.map((s) => (s.key === key ? { ...s, [field]: value } : s)),
  }));
}

export interface RemovedDraftSet {
  exerciseId: UUID;
  index: number;
  set: DraftSet;
}

/** 세트를 초안에서 지운다. 기존 세트면 `removedSetIds`에 넣는다 */
export function removeDraftSet(
  draft: SessionDraft,
  exerciseId: UUID,
  key: string,
): { draft: SessionDraft; removed: RemovedDraftSet | null } {
  const block = draft.blocks.find((b) => b.exerciseId === exerciseId);
  const index = block?.sets.findIndex((s) => s.key === key) ?? -1;
  if (!block || index < 0) return { draft, removed: null };
  const set = block.sets[index]!;
  const next = mapBlock(draft, exerciseId, (b) => ({
    ...b,
    sets: b.sets.filter((s) => s.key !== key),
  }));
  return {
    draft: {
      ...next,
      removedSetIds: set.id === null ? next.removedSetIds : [...next.removedSetIds, set.id],
    },
    removed: { exerciseId, index, set },
  };
}

/** 세트 삭제 실행 취소: 원래 자리에 되돌린다 */
export function restoreDraftSet(draft: SessionDraft, removed: RemovedDraftSet): SessionDraft {
  const { exerciseId, index, set } = removed;
  const next = mapBlock(draft, exerciseId, (block) => {
    if (block.sets.some((s) => s.key === set.key)) return block;
    const sets = [...block.sets];
    sets.splice(Math.min(index, sets.length), 0, set);
    return { ...block, sets };
  });
  return { ...next, removedSetIds: next.removedSetIds.filter((id) => id !== set.id) };
}

function mapBlock(
  draft: SessionDraft,
  exerciseId: UUID,
  change: (block: DraftBlock) => DraftBlock,
): SessionDraft {
  return {
    ...draft,
    blocks: draft.blocks.map((block) => (block.exerciseId === exerciseId ? change(block) : block)),
  };
}
