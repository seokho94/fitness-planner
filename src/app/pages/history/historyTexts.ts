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
} as const;
