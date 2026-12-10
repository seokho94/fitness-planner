import { PauseIcon, PlayIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useExerciseMedia } from '@/ui/lib/useExerciseMedia';
import { useMediaQuery } from '@/ui/lib/useMediaQuery';
import { muscleTint } from '@/ui/lib/muscleTint';
import { cn } from '@/ui/lib/utils';
import { ExerciseMediaFallback, type ExerciseMediaSubject } from './ExerciseMediaFallback';

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
/** 프레임 전환 간격 (exercise-media.md 5.3절) */
export const MOTION_INTERVAL_MS = 900;

export interface ExerciseMotionProps {
  exercise: ExerciseMediaSubject;
  intervalMs?: number;
  className?: string;
}

const FRAME_LABELS = ['동작 시작 자세', '동작 끝 자세'] as const;

/**
 * 상세용 동작 시연. 시작·끝 프레임을 일정 간격으로 교차 전환한다.
 * 움직임 줄이기 설정이면 첫 프레임에서 멈추고, 화면 밖이거나 탭이 숨겨지면 전환을 멈춘다.
 */
export function ExerciseMotion({
  exercise,
  intervalMs = MOTION_INTERVAL_MS,
  className,
}: ExerciseMotionProps) {
  const media = useExerciseMedia(exercise);
  const reduced = useMediaQuery(REDUCED_MOTION_QUERY);
  const rootRef = useRef<HTMLDivElement>(null);
  const [userPlaying, setUserPlaying] = useState<boolean | null>(null);
  const [frame, setFrame] = useState(0);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(
    () => typeof document === 'undefined' || document.visibilityState !== 'hidden',
  );
  const [failed, setFailed] = useState(false);

  const frames = media?.frames ?? [];
  const showFrames = frames.length === 2 && !failed;
  const playing = userPlaying ?? !reduced;
  const active = playing && inView && tabVisible && showFrames;

  useEffect(() => {
    const onChange = () => setTabVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      const last = entries[entries.length - 1];
      if (last) setInView(last.isIntersecting);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [showFrames]);

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setFrame((f) => (f === 0 ? 1 : 0)), intervalMs);
    return () => window.clearInterval(id);
  }, [active, intervalMs]);

  const box = cn('relative aspect-[4/3] w-full max-w-120 overflow-hidden rounded-lg', className);

  if (!showFrames) {
    return (
      <div className={box}>
        <ExerciseMediaFallback exercise={exercise} />
      </div>
    );
  }

  return (
    <div
      ref={rootRef}
      className={box}
      style={{ backgroundColor: muscleTint(exercise.primaryMuscle) }}
    >
      {frames.map((src, i) => (
        <img
          key={src}
          src={src}
          alt={`${exercise.name} ${FRAME_LABELS[i]}`}
          decoding="async"
          draggable={false}
          data-frame={i}
          data-active={frame === i}
          className={cn(
            'absolute inset-0 size-full object-contain p-3 dark:invert',
            reduced ? '' : 'transition-opacity duration-300',
            frame === i ? 'opacity-100' : 'opacity-0',
          )}
          onError={() => {
            console.error(`운동 이미지를 불러오지 못했어요: ${src}`);
            setFailed(true);
          }}
        />
      ))}
      <button
        type="button"
        aria-pressed={playing}
        aria-label="동작 시연 재생"
        onClick={() => setUserPlaying(!playing)}
        className="absolute right-2 bottom-2 flex size-11 items-center justify-center rounded-full bg-background/80 text-foreground shadow-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        {playing ? (
          <PauseIcon aria-hidden="true" className="size-5" />
        ) : (
          <PlayIcon aria-hidden="true" className="size-5" />
        )}
      </button>
    </div>
  );
}
