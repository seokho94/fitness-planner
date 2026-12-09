// S-01 홈 문구 (T5 6장). 진행 중 세션 배너·시작 버튼 문구는 sessionTexts.ts에 있다.

/** 미리보기에 보이는 운동 이름 수 (T5 6.3.1절 #2) */
export const PREVIEW_COUNT = 3;

export const HOME_TEXTS = {
  title: (date: string) => `오늘 ${date}`,
  todayRegion: '오늘 할 운동',
  todayRoutine: '오늘의 루틴',
  /**
   * 루틴 이름 버튼 끝에 화면 읽기 프로그램용으로만 붙이는 안내. 누르면 S-06 편집.
   * 접근성 이름이 보이는 글자(이름·요약·미리보기)를 모두 담아야 해서(WCAG 2.5.3) aria-label 대신 덧붙인다.
   */
  editRoutineHint: '루틴 편집',
  preview: (names: readonly string[]) =>
    names.length > PREVIEW_COUNT
      ? `${names.slice(0, PREVIEW_COUNT).join(', ')} 외 ${names.length - PREVIEW_COUNT}개`
      : names.join(', '),
  completedToday: '오늘 완료',
  start: '운동 시작',
  startAgain: '한 번 더 운동하기',
  noExercises: '루틴에 운동이 없어요',
  editRoutine: '루틴 편집',

  restTitle: '오늘은 휴식일이에요',
  next: (date: string, routineName: string) => `다음 운동: ${date} ${routineName}`,
  unplannedTitle: '오늘 배정된 루틴이 없어요',
  unplannedDescription: '주간 계획에서 요일별 루틴을 정해 보세요',
  noRoutineTitle: '아직 루틴이 없어요',
  noRoutineDescription: '루틴을 만들고 요일에 배정하면 오늘 할 운동을 여기서 보여 줘요',
  createRoutine: '루틴 만들기',
  viewPlan: '주간 계획 보기',

  week: '이번 주',
  weekDays: '이번 주 요일별 완료 현황',

  body: '최근 체중',
  bodyValue: (weight: string, date: string) => `${weight} (${date})`,
  noBody: '측정 기록이 없어요',
  addBody: '체중 입력',
} as const;
