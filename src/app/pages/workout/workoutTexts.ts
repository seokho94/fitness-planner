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
  more: '더보기',
  rpeOpen: 'RPE 입력',
  rpeClose: 'RPE 닫기',
} as const;

/** 세션 종료·취소 문구 (T6 4.6.1·4.6.4절, IA 5.4절) */
export const FINISH_TEXTS = {
  confirmTitle: '운동을 종료할까요?',
  confirmDescription: (count: number) => `완료하지 않은 세트 ${count}개는 기록에서 빠져요.`,
  confirm: '종료',
  emptyTitle: '기록된 세트가 없어요',
  emptyDescription: '완료한 세트가 없어 이 세션을 삭제합니다.',
  deleteSession: '세션 삭제',
  cancelMenu: '세션 취소',
  cancelTitle: '세션을 취소할까요?',
  cancelDescription: '이 세션의 기록이 모두 삭제돼요',
  deleted: '세션을 삭제했어요',
} as const;

/** S-10 세션 요약 문구 (T6 3.3절, 4.6.2절) */
export const SUMMARY_TEXTS = {
  sessionDuration: '세션 시간',
  volume: '볼륨',
  totalReps: '총 횟수',
  totalDuration: '총 운동 시간',
  setCount: '세트 수',
  exerciseCount: '운동 수',
  metrics: '요약 지표',
  byExercise: '운동별',
  done: '완료',
} as const;

/** S-09 휴식 타이머 문구 (T6 3.2절, AN-6) */
export const REST_TEXTS = {
  title: '휴식',
  headerLabel: '휴식',
  headerFinished: '휴식 끝',
  remaining: '남은 시간',
  finished: '휴식이 끝났어요',
  skip: '건너뛰기',
  minus: '-15초',
  plus: '+15초',
  nextSet: '다음 세트로',
  next: '다음:',
  noNextSet: '남은 세트가 없어요',
  notificationNoNext: '운동을 이어가세요',
} as const;

/** 블록당 세트 수, 세션당 운동 블록 수 상한 (T6 3.1절 #7, 4.2.3절) */
export const MAX_SETS_PER_BLOCK = 20;
export const MAX_EXERCISES_PER_SESSION = 30;
