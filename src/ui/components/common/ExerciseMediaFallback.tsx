import { ActivityIcon, DumbbellIcon, PersonStandingIcon, TimerIcon } from 'lucide-react';
import type { Exercise } from '@/domain/types';
import { muscleTint } from '@/ui/lib/muscleTint';
import { cn } from '@/ui/lib/utils';

export type ExerciseMediaSubject = Pick<Exercise, 'id' | 'name' | 'primaryMuscle' | 'isCustom'> &
  Partial<Pick<Exercise, 'trackingType'>>;

const ICON_PROPS = { strokeWidth: 1.75, className: 'size-1/2 text-foreground/70' } as const;

/** 기록 유형·부위로 아이콘을 고른다 (exercise-media.md 6장) */
function renderIcon(exercise: ExerciseMediaSubject) {
  if (exercise.trackingType === 'DURATION') return <TimerIcon {...ICON_PROPS} />;
  if (exercise.primaryMuscle === 'CARDIO') return <ActivityIcon {...ICON_PROPS} />;
  if (exercise.primaryMuscle === 'FULL_BODY') return <PersonStandingIcon {...ICON_PROPS} />;
  return <DumbbellIcon {...ICON_PROPS} />;
}

/** 대체 이미지. 정상 상태라 문구를 보이지 않고, 장식이므로 스크린 리더에서 숨긴다 */
export function ExerciseMediaFallback({
  exercise,
  className,
}: {
  exercise: ExerciseMediaSubject;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      data-testid="exercise-media-fallback"
      className={cn('flex size-full items-center justify-center', className)}
      style={{ backgroundColor: muscleTint(exercise.primaryMuscle) }}
    >
      {renderIcon(exercise)}
    </div>
  );
}
