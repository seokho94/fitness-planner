// 차트 팔레트 (S2 8장). 색은 CSS 변수로만 넘겨 라이트/다크 전환을 globals.css가 맡게 한다.
// v4 OKLCH 토큰이므로 `hsl(var(--chart-1))`가 아니라 `var(--chart-1)`로 쓴다(S2 2장).
import type { MuscleGroup } from '@/domain/enums';

export const CHART_COLORS = {
  /** 단일 계열(볼륨·1RM, S2 8.3절) */
  series1: 'var(--chart-1)',
  series2: 'var(--chart-2)',
  series3: 'var(--chart-3)',
  series4: 'var(--chart-4)',
  series5: 'var(--chart-5)',
  /** 체성분 3계열 (S2 8.2절) */
  weight: 'var(--chart-weight)',
  muscle: 'var(--chart-muscle)',
  fat: 'var(--chart-fat)',
  /** 격자는 border, 축 글자는 muted-foreground (S2 8.1절) */
  grid: 'var(--border)',
  axis: 'var(--muted-foreground)',
  /** 막대 커서 배경 띠 (T7 7.2절) */
  cursor: 'var(--muted)',
  /** 선택된 점 외곽선 (S2 8.1절) */
  dotOutline: 'var(--card)',
} as const;

/** 부위 색 13개 (S2 3.5절). 부위별 세트 수 막대(C-2)에 쓰고, 막대마다 축에 부위 이름이 붙는다 */
export const MUSCLE_COLORS: Record<MuscleGroup, string> = {
  CHEST: 'var(--muscle-chest)',
  BACK: 'var(--muscle-back)',
  SHOULDERS: 'var(--muscle-shoulders)',
  BICEPS: 'var(--muscle-biceps)',
  TRICEPS: 'var(--muscle-triceps)',
  FOREARMS: 'var(--muscle-forearms)',
  ABS: 'var(--muscle-abs)',
  QUADRICEPS: 'var(--muscle-quadriceps)',
  HAMSTRINGS: 'var(--muscle-hamstrings)',
  GLUTES: 'var(--muscle-glutes)',
  CALVES: 'var(--muscle-calves)',
  FULL_BODY: 'var(--muscle-full-body)',
  CARDIO: 'var(--muscle-cardio)',
};

export type ChartColor = (typeof CHART_COLORS)[keyof typeof CHART_COLORS];

/** 축 눈금 글자 (T7 7.2절: 12px) */
export const AXIS_TICK = { fontSize: 12, fill: CHART_COLORS.axis } as const;

/** 공통 여백 (T7 7.2절) */
export const CHART_MARGIN = { top: 8, right: 8, bottom: 0, left: 0 } as const;

/** 점 반지름 3px, 선택된 점 5px + card 2px 외곽선 (S2 8.1절) */
export const DOT_RADIUS = 3;
export const ACTIVE_DOT_RADIUS = 5;
