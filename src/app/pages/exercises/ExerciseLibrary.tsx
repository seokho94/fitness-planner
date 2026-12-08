import { ChevronRightIcon, UserRoundIcon } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { EQUIPMENTS, MUSCLE_GROUPS } from '@/domain/enums';
import { EQUIPMENT_LABELS, MUSCLE_LABELS, TRACKING_TYPE_SHORT_LABELS } from '@/domain/labels';
import type { Exercise, UUID } from '@/domain/types';
import { useExerciseList } from '@/state/useExerciseList';
import { useRepositories } from '@/state/useRepositories';
import { EmptyState, FilterChipGroup, LoadingRegion } from '@/ui/components/common';
import { Button } from '@/ui/components/ui/button';
import { Skeleton } from '@/ui/components/ui/skeleton';
import {
  filterExercises,
  hasFilter,
  noResultsDescription,
  normalizedParams,
  readFilter,
  toSearch,
  withEquipments,
  withMuscles,
  withoutFilter,
} from './exerciseFilter';

export type ExerciseLibraryProps =
  | { mode: 'browse' }
  | {
      mode: 'select';
      /** 이미 부모에 들어 있어 고를 수 없는 운동(T3 3.2.2절 #3) */
      excludedIds?: readonly UUID[];
      /** `N개 추가`. 선택한 순서대로 살아 있는 운동 id만 넘긴다 */
      onConfirm: (exerciseIds: UUID[]) => void;
    };

const MUSCLE_OPTIONS = MUSCLE_GROUPS.map((value) => ({ value, label: MUSCLE_LABELS[value] }));
const EQUIPMENT_OPTIONS = EQUIPMENTS.map((value) => ({ value, label: EQUIPMENT_LABELS[value] }));
const NO_IDS: readonly UUID[] = [];
const SKELETON_ROWS = 6;

/**
 * S-02 운동 라이브러리 (T3 3~5장). 둘러보기는 운동을 눌러 S-03으로 가고,
 * 선택 모드는 여러 운동을 체크해 부모 화면에 넘긴다(IA 2.2절). 필터는 URL 검색 파라미터에 둔다(IA 2.5절).
 */
export function ExerciseLibrary(props: ExerciseLibraryProps) {
  const { mode } = props;
  const excludedIds = props.mode === 'select' ? (props.excludedIds ?? NO_IDS) : NO_IDS;
  const { ensureSeed } = useRepositories();
  const { result, retry } = useExerciseList();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const filter = useMemo(() => readFilter(searchParams), [searchParams]);
  const [selected, setSelected] = useState<UUID[]>([]);
  const [retrying, setRetrying] = useState(false);

  // 필터 변경은 replace로 기록해 뒤로 가기가 필터를 하나씩 되돌리지 않게 한다(T3 2.4절).
  const replaceParams = useCallback(
    (next: URLSearchParams) => {
      void navigate({ search: toSearch(next) }, { replace: true });
    },
    [navigate],
  );

  // 잘못된 muscle·equipment 값은 조용히 버리고 URL을 고친다(T3 4.4·5.4절).
  useEffect(() => {
    const next = normalizedParams(searchParams);
    if (next) replaceParams(next);
  }, [searchParams, replaceParams]);

  const all = result.status === 'ready' ? result.exercises : undefined;
  // 기본 운동이 하나도 없으면 시드 넣기가 실패한 것으로 본다(T3 3.5절).
  const failed = result.status === 'error' || (all !== undefined && !all.some((e) => !e.isCustom));
  const visible = useMemo(() => (all ? filterExercises(all, filter) : []), [all, filter]);
  const excluded = useMemo(() => new Set(excludedIds), [excludedIds]);
  // 확정 전에 삭제된 운동은 선택에서 뺀다(T3 3.5절).
  const pickedIds = useMemo(() => {
    const alive = new Set(all?.map((e) => e.id));
    return selected.filter((id) => alive.has(id) && !excluded.has(id));
  }, [all, selected, excluded]);

  const ready = all !== undefined && !failed;
  const filtered = hasFilter(filter);
  const countText = ready ? `운동 ${visible.length}개` : '운동 –개';

  const resetFilter = () => replaceParams(withoutFilter(searchParams));

  const toggle = (id: UUID) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]));
  };

  const retryLoad = async () => {
    setRetrying(true);
    try {
      await ensureSeed();
    } catch (error) {
      console.error('[exercises] 시드 다시 넣기 실패', error);
    } finally {
      setRetrying(false);
      retry();
    }
  };

  let body: ReactNode;
  if (failed) {
    body = (
      <EmptyState
        variant="error"
        action={{ label: '다시 시도', onClick: () => void retryLoad(), disabled: retrying }}
      />
    );
  } else if (visible.length === 0) {
    body = (
      <EmptyState
        variant="no-results"
        title="조건에 맞는 운동이 없어요"
        description={noResultsDescription(filter)}
        action={{ label: '필터 초기화', onClick: resetFilter }}
      />
    );
  } else {
    body = (
      <ul aria-label="운동 목록" className="divide-y">
        {visible.map((exercise) =>
          mode === 'browse' ? (
            <BrowseRow key={exercise.id} exercise={exercise} />
          ) : (
            <SelectRow
              key={exercise.id}
              exercise={exercise}
              checked={pickedIds.includes(exercise.id)}
              excluded={excluded.has(exercise.id)}
              onToggle={() => toggle(exercise.id)}
            />
          ),
        )}
      </ul>
    );
  }

  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="flex min-w-0 flex-col gap-1 border-b px-4 py-2">
        <FilterRow label="부위" count={filter.muscles.length}>
          <FilterChipGroup
            label="부위 필터"
            allLabel="전체"
            options={MUSCLE_OPTIONS}
            value={filter.muscles}
            onChange={(values) => replaceParams(withMuscles(searchParams, values))}
            description="주 부위 기준으로 걸러요"
          />
        </FilterRow>
        <FilterRow label="장비" count={filter.equipments.length}>
          <FilterChipGroup
            label="장비 필터"
            allLabel="전체"
            options={EQUIPMENT_OPTIONS}
            value={filter.equipments}
            onChange={(values) => replaceParams(withEquipments(searchParams, values))}
            description="유산소 기구는 머신에 있어요"
          />
        </FilterRow>
      </div>

      <div className="flex min-h-12 items-center justify-between gap-2 px-4">
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {mode === 'select' ? `${countText} / ${pickedIds.length}개 선택됨` : countText}
        </p>
        {ready && filtered && visible.length > 0 && (
          <Button type="button" variant="outline" size="sm" onClick={resetFilter}>
            필터 초기화
          </Button>
        )}
      </div>

      <LoadingRegion loading={result.status === 'loading'} skeleton={<ListSkeleton />}>
        {body}
      </LoadingRegion>

      {props.mode === 'select' && (
        <div className="sticky bottom-0 mt-auto border-t bg-background px-4 pt-3 pb-[calc(var(--fp-safe-bottom)+0.75rem)]">
          <Button
            type="button"
            className="touch-target-lg w-full font-semibold"
            disabled={pickedIds.length === 0}
            onClick={() => props.onConfirm(pickedIds)}
          >
            {pickedIds.length === 0 ? '운동을 선택하세요' : `${pickedIds.length}개 추가`}
          </Button>
        </div>
      )}
    </div>
  );
}

/** 그룹 라벨. 선택이 있으면 "부위 2"처럼 개수를 붙인다(T3 4.2절) */
function FilterRow({
  label,
  count,
  children,
}: {
  label: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <div className="grid min-w-0 grid-cols-[2.75rem_minmax(0,1fr)] items-start gap-2">
      <span aria-hidden="true" className="pt-3 text-sm font-medium">
        {count > 0 ? `${label} ${count}` : label}
      </span>
      {children}
    </div>
  );
}

/** 보조 줄: `주 부위 / 장비 [/ 기록 유형] [/ 내 운동]` (T3 3.2.1절 #6~#8) */
function ExerciseMeta({ exercise }: { exercise: Exercise }) {
  const parts = [MUSCLE_LABELS[exercise.primaryMuscle], EQUIPMENT_LABELS[exercise.equipment]];
  const tracking = TRACKING_TYPE_SHORT_LABELS[exercise.trackingType];
  if (tracking) parts.push(tracking);
  return (
    <p data-slot="exercise-meta" className="truncate text-sm text-muted-foreground">
      {parts.join(' / ')}
      {exercise.isCustom && (
        <>
          {' / '}
          <span className="inline-flex items-center gap-0.5 align-bottom">
            <UserRoundIcon aria-hidden="true" className="size-3.5" />내 운동
          </span>
        </>
      )}
    </p>
  );
}

function BrowseRow({ exercise }: { exercise: Exercise }) {
  return (
    <li>
      <Link
        to={`/exercises/${exercise.id}`}
        className="flex min-h-14 min-w-0 items-center gap-2 px-4 py-2 hover:bg-accent"
      >
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{exercise.name}</p>
          <ExerciseMeta exercise={exercise} />
        </div>
        <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}

function SelectRow({
  exercise,
  checked,
  excluded,
  onToggle,
}: {
  exercise: Exercise;
  checked: boolean;
  excluded: boolean;
  onToggle: () => void;
}) {
  return (
    <li>
      <label
        className={
          excluded
            ? 'flex min-h-14 min-w-0 items-center gap-3 px-4 py-2 opacity-60'
            : 'flex min-h-14 min-w-0 cursor-pointer items-center gap-3 px-4 py-2 hover:bg-accent'
        }
      >
        <input
          type="checkbox"
          className="size-5 shrink-0 accent-primary"
          checked={checked}
          disabled={excluded}
          onChange={onToggle}
        />
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">{exercise.name}</p>
          <ExerciseMeta exercise={exercise} />
        </div>
        {excluded && <span className="shrink-0 text-sm text-muted-foreground">추가됨</span>}
      </label>
    </li>
  );
}

function ListSkeleton() {
  return (
    <ul>
      {Array.from({ length: SKELETON_ROWS }, (_, i) => (
        <li key={i} className="flex min-h-14 flex-col justify-center gap-1.5 px-4 py-2">
          <Skeleton className="h-4 w-2/5" />
          <Skeleton className="h-3 w-1/4" />
        </li>
      ))}
    </ul>
  );
}
