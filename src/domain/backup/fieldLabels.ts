// 가져오기 오류 문구에 쓰는 테이블·필드 표시 이름 (T9 3.8절, 3.10절 E)
import type { BackupTableName } from './schema';

/** 오류 목록 묶음 제목. `세트 (workoutSets)`처럼 키와 함께 보인다 */
export const BACKUP_TABLE_LABELS: Record<BackupTableName, string> = {
  exercises: '운동',
  routines: '루틴',
  routineExercises: '루틴 운동',
  weeklyPlans: '주간 계획',
  workoutSessions: '운동 기록',
  workoutSets: '세트',
  bodyMeasurements: '체성분',
  settings: '설정',
};

/** 레코드 필드 표시 이름 (T1 2장 필드) */
export const FIELD_LABELS: Record<string, string> = {
  id: 'id',
  createdAt: '생성 시각',
  updatedAt: '수정 시각',
  deletedAt: '삭제 시각',
  name: '이름',
  primaryMuscle: '주 부위',
  secondaryMuscles: '보조 부위',
  equipment: '장비',
  trackingType: '기록 유형',
  isCustom: '사용자 정의 여부',
  note: '메모',
  routineId: '루틴',
  exerciseId: '운동',
  orderIndex: '순서',
  targetSets: '목표 세트',
  targetReps: '목표 횟수',
  targetWeight: '목표 중량',
  targetDurationSec: '목표 시간',
  restSec: '휴식 시간',
  dayOfWeek: '요일',
  status: '상태',
  startedAt: '시작 시각',
  endedAt: '종료 시각',
  restTimerEndsAt: '휴식 종료 시각',
  sessionId: '세션',
  exerciseOrder: '운동 순서',
  setOrder: '세트 순서',
  setType: '세트 유형',
  weight: '중량',
  reps: '횟수',
  durationSec: '시간',
  rpe: 'RPE',
  isCompleted: '완료 여부',
  completedAt: '완료 시각',
  measuredOn: '측정일',
  weightKg: '체중',
  bodyFatPercent: '체지방률',
  skeletalMuscleKg: '골격근량',
  defaultRestSec: '휴식 타이머 기본값',
  weightUnit: '무게 단위',
  weekStartsOn: '주 시작 요일',
};

/** 경로 첫 마디의 표시 이름. 사전에 없으면 필드 이름 그대로, 경로가 없으면 `레코드` */
export function fieldLabel(path: readonly PropertyKey[]): string {
  const [first] = path;
  if (first === undefined) return '레코드';
  return FIELD_LABELS[String(first)] ?? String(first);
}

/** 받침이 있으면 `은`, 없으면 `는`. 한글로 끝나지 않으면 `는` */
export function topicParticle(word: string): '은' | '는' {
  const code = word.charCodeAt(word.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return '는';
  return code % 28 === 0 ? '는' : '은';
}
