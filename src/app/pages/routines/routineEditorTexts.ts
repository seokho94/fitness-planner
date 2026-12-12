/** S-06 화면 문구 (T5 4.1.1·4.7절) */
export const ROUTINE_EDITOR_TEXTS = {
  missingRoutine: '삭제된 루틴이에요',
  deletedOnSave: '삭제된 루틴이라 저장하지 못했어요',
  noItems: '아직 추가한 운동이 없어요',
  missingCopySource: '복제할 루틴이 없어요',
} as const;

/** 루틴 `[...]` 메뉴 (T5 3.1절 #3, 7.1절) */
export const ROUTINE_MENU_TEXTS = {
  trigger: (name: string) => `${name} 더보기`,
  headerTrigger: '더보기',
  edit: '편집',
  copy: '복제',
  delete: '삭제',
} as const;

/** 루틴 삭제 확인·토스트 (T5 7.1절) */
export const ROUTINE_DELETE_TEXTS = {
  title: '루틴을 삭제할까요?',
  /** 배정이 없으면 요일 문장을 뺀다 */
  description: (name: string, days: string) =>
    days
      ? `'${name}'와 ${days} 요일 배정이 삭제돼요. 지난 운동 기록은 남아요.`
      : `'${name}' 루틴이 삭제돼요. 지난 운동 기록은 남아요.`,
  deleted: '루틴을 삭제했어요',
  loadFailed: '배정 정보를 불러오지 못했어요',
  undoFailed: '되돌리지 못했어요',
  undoMissing: '루틴을 찾지 못해 되돌리지 못했어요',
} as const;
