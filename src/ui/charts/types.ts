// 차트에 넘기는 계산된 데이터 (T7 7.1절). 화면은 이 배열만 만들어 넘긴다.
import type { MuscleGroup } from '@/domain/enums';
import type { LocalDate, UUID } from '@/domain/types';

/** 기간 버킷 1개(주 또는 월). 0인 버킷도 빼지 않고 넣는다(T7 7.5절). */
export type BucketDatum = {
  key: LocalDate;
  start: LocalDate;
  endInclusive: LocalDate;
  value: number;
  sessionCount: number;
};

export type BucketUnit = 'week' | 'month';

/** 세션 1개의 지표 값. 값이 없는 세션은 배열에 넣지 않는다(T7 7.5절). */
export type SessionDatum = {
  sessionId: UUID;
  /** startedAt epoch ms */
  t: number;
  value: number;
  /** 1RM 근거 세트 */
  basis?: { weight: number; reps: number };
};

export type MuscleDatum = { muscle: MuscleGroup; sets: number; reps: number | null };
