/** S-08 화면 문구 (T6 3.1절, 4.2·4.3·4.5절, IA 5.5절) */
export const WORKOUT_TEXTS = {
  noSession: '진행 중인 세션이 없어요',
  emptySessionTitle: '빈 세션',
  emptyTitle: '운동을 추가해 주세요',
  emptyDescription: '라이브러리에서 고른 운동이 여기에 표시돼요',
  addExercise: '운동 추가',
  addSet: '세트 추가',
  finish: '종료',
  setLimit: '세트는 20개까지 추가할 수 있어요',
  exerciseLimit: '운동은 30개까지 추가할 수 있어요',
  addFailed: '운동을 추가하지 못했어요',
  notSaved: '저장 안 됨',
  retry: '재시도',
  unsavedBlocksFinish: '저장되지 않은 세트가 있어요. 재시도해 주세요',
  cannotClearCompleted: '완료한 세트는 값을 비울 수 없어요',
  previousColumn: '지난',
  previousHeading: '지난 기록',
  firstRecord: '첫 기록',
  previousFailed: '지난 기록을 불러오지 못했어요',
} as const;

/** 블록당 세트 수, 세션당 운동 블록 수 상한 (T6 3.1절 #7, 4.2.3절) */
export const MAX_SETS_PER_BLOCK = 20;
export const MAX_EXERCISES_PER_SESSION = 30;
