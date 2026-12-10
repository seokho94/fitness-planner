// S-03·S-04 문구 (T3 6~8장)
import type { TrackingType } from '@/domain/enums';
import type { ExerciseUsage } from '@/data/repositories/exerciseRepository';

const HANGUL_FIRST = 0xac00;
const HANGUL_LAST = 0xd7a3;
const FINALS = 28;

/** 목적격 조사. 마지막 글자가 받침 있는 한글이면 '을', 아니면 '를' */
export function objectParticle(word: string): '을' | '를' {
  const code = word.codePointAt(word.length - 1) ?? 0;
  if (code < HANGUL_FIRST || code > HANGUL_LAST) return '를';
  return (code - HANGUL_FIRST) % FINALS === 0 ? '를' : '을';
}

/** `'케이블 Y 레이즈'를` */
export function quotedObject(name: string): string {
  return `'${name}'${objectParticle(name)}`;
}

export const EXERCISE_TEXTS = {
  added: (name: string) => `${quotedObject(name)} 추가했어요`,
  deleted: (name: string) => `${quotedObject(name)} 삭제했어요`,
  deleteTitle: (name: string) => `${quotedObject(name)} 삭제할까요?`,
  inUse: '진행 중인 세션에서 쓰고 있어 삭제할 수 없어요',
  toSession: '세션으로',
  undoFailed: '되돌리지 못했어요',
  usageFailed: '운동 사용 현황을 불러오지 못했어요',
  notFound: '운동을 찾을 수 없어요',
  alreadyDeleted: '이미 삭제된 운동이에요',
  view: '보기',
  secondaryMax: '보조 부위는 최대 5개까지 고를 수 있어요',
  secondaryRemoved: '주 부위와 같은 보조 부위를 뺐어요',
  primaryAffectsStats: '주 부위를 바꾸면 지난 기록의 부위별 통계도 함께 바뀌어요',
  cardioSuggested: "유산소 운동이라 '시간'으로 바꿨어요",
  noDistance: '거리는 기록하지 않아요.',
  trackingLocked: '기록이 있는 운동은 기록 유형을 바꿀 수 없습니다. 새 운동을 추가하세요.',
  trackingLockUnknown: '기록 유형을 바꿀 수 있는지 확인하지 못했어요',
  weightedHint: "무게를 더해서 하면 '중량 × 횟수'로 따로 만들어 주세요",
} as const;

/** 기록 유형 카드 설명 (T3 8.2절) */
export const TRACKING_TYPE_DESCRIPTIONS: Record<
  TrackingType,
  { description: string; example: string }
> = {
  WEIGHT_REPS: {
    description: '무게와 횟수를 기록해요. 볼륨과 추정 1RM에 쓰여요.',
    example: '예: 바벨 컬, 레그 프레스',
  },
  REPS_ONLY: { description: '무게 없이 횟수만 기록해요.', example: '예: 풀업, 푸시업, 크런치' },
  DURATION: { description: '수행 시간을 기록해요.', example: '예: 플랭크, 트레드밀 러닝' },
};

const ROUTINE_NAMES_SHOWN = 2;

/** 삭제 확인 다이얼로그 설명 (T3 7.4.2절) */
export function deleteDescription(
  usage: Pick<ExerciseUsage, 'routineNames' | 'completedSetCount'>,
) {
  const { routineNames, completedSetCount } = usage;
  const parts: string[] = [];
  if (routineNames.length > 0) {
    const shown = routineNames.slice(0, ROUTINE_NAMES_SHOWN).join(', ');
    const rest = routineNames.length - ROUTINE_NAMES_SHOWN;
    const names = rest > 0 ? `${shown} 외 ${rest}개` : shown;
    parts.push(`라이브러리에서 사라지고 루틴 ${routineNames.length}개(${names})에서도 빠져요.`);
  } else {
    parts.push('라이브러리에서 사라져요.');
  }
  if (completedSetCount > 0) parts.push(`지난 기록 ${completedSetCount}세트는 그대로 남아요.`);
  return parts.join(' ');
}
