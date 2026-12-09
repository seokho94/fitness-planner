// 진행 중 세션 복구·충돌 문구 (T5 6.3.2절, T6 4.7절, IA 1.4·5.7절)

export const SESSION_TEXTS = {
  bannerTitle: '진행 중인 운동',
  emptySession: '빈 세션',
  elapsed: '경과',
  rest: '휴식',
  completed: (done: number, total: number) => `완료 ${done} / ${total}세트`,
  resume: '이어하기',
  barLabel: (name: string) => `진행 중인 운동 ${name}, 이어하기`,
  /** 세션 취소 (T5 6.3.2절 #2) */
  cancel: '세션 취소',
  cancelTitle: '진행 중인 운동을 취소할까요?',
  cancelDescription: (done: number) =>
    done > 0
      ? `이 세션의 기록이 모두 삭제돼요. 완료한 세트 ${done}개도 함께 삭제돼요.`
      : '이 세션의 기록이 모두 삭제돼요.',
  cancelConfirm: '세션 삭제',
  cancelled: '세션을 삭제했어요',
  undoFailed: '되돌리지 못했어요',
  /** 시작 버튼 비활성 사유 (T5 6.3.2절 #3) */
  startBlocked: '진행 중인 운동이 있어요',
  startEmpty: '빈 세션으로 시작',
  startFailed: '운동을 시작하지 못했어요',

  conflictTitle: '진행 중인 운동이 있어요',
  conflictDescription: (name: string, duration: string) =>
    `${name} (${duration} 경과)를 이어서 하거나 취소한 뒤 새로 시작할 수 있어요.`,
  conflictFallback: '진행 중인 운동을 이어서 하거나 취소한 뒤 새로 시작할 수 있어요.',
  close: '닫기',

  cleanupTitle: (count: number) => `정리가 필요한 세션 ${count}개`,
  cleanupDescription:
    '진행 중인 세션이 여러 개 남아 있어요. 완료한 세트가 있으면 기록으로 남기고, 없으면 삭제해요.',
  cleanupItem: (name: string, date: string, done: number) =>
    `${name} · ${date} 시작 · 완료 ${done}세트`,
  cleanupFinish: '종료',
  cleanupDelete: '삭제',
  cleanupFailed: '세션을 정리하지 못했어요',
} as const;
