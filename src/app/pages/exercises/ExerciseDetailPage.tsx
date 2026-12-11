import { ArchiveIcon, UserRoundIcon } from 'lucide-react';
import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { EQUIPMENT_LABELS, MUSCLE_LABELS, TRACKING_TYPE_LABELS } from '@/domain/labels';
import type { Exercise } from '@/domain/types';
import { useExercise } from '@/state/useExercise';
import { EmptyState, ExerciseMotion, LoadingRegion, notify } from '@/ui/components/common';
import { Skeleton } from '@/ui/components/ui/skeleton';
import { PageHeader } from '../../layout/PageHeader';
import { useHeaderBack } from '../../navigation/useBackNavigation';
import { ExerciseHistorySection } from './ExerciseHistorySection';
import { ExerciseMoreMenu } from './ExerciseMoreMenu';
import { EXERCISE_TEXTS as T } from './exerciseTexts';
import { useExerciseDelete } from './useExerciseDelete';

const TITLE = '운동 상세';

/**
 * S-03 운동 상세 (T3 7.1절, IA 2.1절). 정보 영역 아래에 추이·기록 영역(T7 4.2절)을 둔다.
 * 사용자 정의 운동이면 헤더 `[...]`에 편집·삭제를 둔다. 기본 운동·삭제된 운동은 메뉴가 없다.
 */
export function ExerciseDetailPage() {
  const { exerciseId = '' } = useParams();
  const result = useExercise(exerciseId);
  const onBack = useHeaderBack();
  const navigate = useNavigate();
  const missing = result.status === 'ready' && !result.exercise;

  useEffect(() => {
    if (!missing) return;
    notify.info(T.notFound);
    void navigate('/exercises', { replace: true });
  }, [missing, navigate]);

  if (result.status === 'ready' && result.exercise) {
    return <ExerciseDetail key={result.exercise.id} exercise={result.exercise} onBack={onBack} />;
  }
  return (
    <section data-screen="S-03">
      <PageHeader title={TITLE} onBack={onBack} />
      <LoadingRegion loading={result.status === 'loading'} skeleton={<DetailSkeleton />}>
        {result.status === 'error' && <EmptyState variant="error" />}
      </LoadingRegion>
    </section>
  );
}

function ExerciseDetail({ exercise, onBack }: { exercise: Exercise; onBack?: () => void }) {
  const navigate = useNavigate();
  const deleted = exercise.deletedAt !== null;
  const { requestDelete, dialog } = useExerciseDelete(exercise, () => {
    void navigate('/exercises', { replace: true });
  });
  const editable = exercise.isCustom && !deleted;

  return (
    <section data-screen="S-03">
      <PageHeader
        title={TITLE}
        onBack={onBack}
        actions={
          editable && (
            <ExerciseMoreMenu
              onEdit={() => void navigate(`/exercises/${exercise.id}/edit`)}
              onDelete={() => void requestDelete()}
            />
          )
        }
      />
      <div className="flex flex-col gap-4 px-4 py-4">
        <ExerciseMotion exercise={exercise} />
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-xl font-semibold break-words">{exercise.name}</h2>
          {(exercise.isCustom || deleted) && (
            <p className="flex flex-wrap gap-2 text-sm text-muted-foreground">
              {exercise.isCustom && (
                <span className="inline-flex items-center gap-1">
                  <UserRoundIcon aria-hidden="true" className="size-4" />내 운동
                </span>
              )}
              {deleted && (
                <span className="inline-flex items-center gap-1">
                  <ArchiveIcon aria-hidden="true" className="size-4" />
                  삭제된 운동
                </span>
              )}
            </p>
          )}
        </div>
        <dl
          aria-label="운동 정보"
          className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm"
        >
          <dt className="text-muted-foreground">주 부위</dt>
          <dd>{MUSCLE_LABELS[exercise.primaryMuscle]}</dd>
          <dt className="text-muted-foreground">보조 부위</dt>
          <dd>
            {exercise.secondaryMuscles.length > 0
              ? exercise.secondaryMuscles.map((m) => MUSCLE_LABELS[m]).join(', ')
              : '없음'}
          </dd>
          <dt className="text-muted-foreground">장비</dt>
          <dd>{EQUIPMENT_LABELS[exercise.equipment]}</dd>
          <dt className="text-muted-foreground">기록 유형</dt>
          <dd>{TRACKING_TYPE_LABELS[exercise.trackingType]}</dd>
        </dl>
      </div>
      <ExerciseHistorySection exercise={exercise} />
      {dialog}
    </section>
  );
}

function DetailSkeleton() {
  return (
    <div className="flex flex-col gap-3 px-4 py-4">
      <Skeleton className="h-6 w-1/2" />
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="h-4 w-2/5" />
    </div>
  );
}
