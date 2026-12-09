// S-11 히스토리·S-12 세션 상세 문구 (T7 4.1·5.1절, T6 3.4절, IA 3.4절)

export const HISTORY_TEXTS = {
  title: '히스토리',
  stats: '통계',
  viewTabs: '보기 방식',
  viewList: '목록',
  viewCalendar: '캘린더',

  prevMonth: '이전 달',
  nextMonth: '다음 달',
  weekdays: ['월', '화', '수', '목', '금', '토', '일'],
  monthSummary: (month: number, sessions: number, volume: string) =>
    `${month}월  운동 ${sessions}회  볼륨 ${volume}`,
  noSessionsThisMonth: '이번 달에는 운동 기록이 없어요',
  noSessionsInMonth: (month: number) => `${month}월에는 운동 기록이 없어요`,
  dayLabel: (date: string, sessions: number) =>
    sessions > 0 ? `${date}, 운동 ${sessions}회` : date,
  daySessions: (date: string) => `${date} 운동`,

  thisWeek: '이번 주',
  lastWeek: '지난주',
  weekSummary: (sessions: number, volume: string) => `세션 ${sessions}회  볼륨 ${volume}`,
  exerciseCount: (count: number) => `운동 ${count}개`,
  emptySession: '빈 세션',

  emptyTitle: '아직 운동 기록이 없어요',
  emptyDescription: '운동을 마치면 여기에 쌓여요',
  startWorkout: '운동 시작',
  moreFailed: '더 불러오지 못했어요',

  detailTitle: '세션 상세',
  notFound: '삭제되었거나 없는 세션이에요',
  summaryRegion: '세션 요약',
  sessionDuration: '세션 시간',
  volume: '볼륨',
  totalReps: '총 횟수',
  totalDuration: '총 운동 시간',
  setCount: '세트 수',
  deletedExercise: '삭제된 운동',
  unknownExercise: '알 수 없는 운동',
  warmupMark: 'W',
  warmupExcluded: '집계 제외',
  /** 운동 블록 헤더 버튼 끝에 화면 읽기 프로그램용으로만 붙이는 안내. 보이는 글자를 이름에 모두 담으려고 aria-label 대신 쓴다(WCAG 2.5.3) */
  exerciseHint: '운동 상세',
  more: '더보기',
  edit: '수정',
  deleteSession: '세션 삭제',
} as const;

/** S-12 수정 모드·삭제 문구 (T6 3.4절, 5.3절) */
export const SESSION_EDIT_TEXTS = {
  title: '세션 수정',
  cancel: '취소',
  save: '저장',
  start: '시작',
  end: '종료',
  dateLabel: (which: string) => `${which} 날짜`,
  timeLabel: (which: string) => `${which} 시각`,
  setHeader: '세트',
  deleteHeader: '삭제',
  removeSet: (n: number | string) => `${n}세트 삭제`,
  addSet: '세트 추가',
  readOnlyBlock: '기록 유형을 알 수 없어 고칠 수 없어요',

  timeRequired: '날짜와 시각을 입력해 주세요',
  futureTime: '지금보다 늦은 시각은 입력할 수 없어요',
  endBeforeStart: '종료는 시작 이후여야 해요',
  invalidValue: '입력 범위를 확인해 주세요',

  saved: '저장했어요',
  setRemoved: '세트를 삭제했어요',
  deletedWhileEditing: '세션이 삭제되어 변경 사항을 저장하지 못했어요',

  deleteTitle: '세션을 삭제할까요?',
  deleteDescription: (date: string, name: string, setCount: number) =>
    `${date} ${name} 세션과 세트 ${setCount}개가 삭제됩니다. 통계에서도 빠집니다.`,
  deleteConfirm: '삭제',
  emptyTitle: '기록된 세트가 없어요',
  emptyDescription: '남은 세트가 없어 이 세션을 삭제해요. 통계에서도 빠져요.',
  emptyConfirm: '세션 삭제',
  deleted: '세션을 삭제했어요',
  restored: '세션을 되살렸어요',
  restoreFailed: '세션을 되살리지 못했어요',
} as const;
