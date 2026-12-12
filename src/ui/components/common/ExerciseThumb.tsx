import { useState } from 'react';
import { useExerciseMedia } from '@/ui/lib/useExerciseMedia';
import { muscleTint } from '@/ui/lib/muscleTint';
import { cn } from '@/ui/lib/utils';
import { ExerciseMediaFallback, type ExerciseMediaSubject } from './ExerciseMediaFallback';

export interface ExerciseThumbProps {
  exercise: ExerciseMediaSubject;
  /** 크기 클래스. 기본 56px 정사각 */
  className?: string;
}

/** 목록·피커용 정사각 썸네일. 첫 프레임 정지. 매칭이 없거나 불러오기에 실패하면 대체 이미지 */
export function ExerciseThumb({ exercise, className }: ExerciseThumbProps) {
  const media = useExerciseMedia(exercise);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = media?.thumb ?? media?.frames[0] ?? null;
  const showImage = src !== null && failedSrc !== src;

  return (
    <div
      className={cn('size-14 shrink-0 overflow-hidden rounded-md', className)}
      style={{ backgroundColor: muscleTint(exercise.primaryMuscle) }}
    >
      {showImage ? (
        <img
          src={src}
          alt={`${exercise.name} 동작 시작 자세`}
          loading="lazy"
          decoding="async"
          draggable={false}
          className="size-full object-contain p-1 dark:invert"
          onError={() => {
            console.error(`운동 이미지를 불러오지 못했어요: ${src}`);
            setFailedSrc(src);
          }}
        />
      ) : (
        <ExerciseMediaFallback exercise={exercise} />
      )}
    </div>
  );
}
