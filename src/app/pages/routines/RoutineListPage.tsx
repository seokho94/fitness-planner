import { CalendarDaysIcon, ChevronRightIcon, DumbbellIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { formatAssignedDays, formatRoutineSummary } from '@/domain/routineFormat';
import { useRoutineList, type RoutineSummary } from '@/state/useRoutineList';
import { EmptyState, LoadingRegion } from '@/ui/components/common';
import { Button } from '@/ui/components/ui/button';
import { Skeleton } from '@/ui/components/ui/skeleton';
import { PageHeader } from '../../layout/PageHeader';
import { copyPath } from './copyParam';
import { RoutineMoreMenu } from './RoutineMoreMenu';
import { ROUTINE_MENU_TEXTS } from './routineEditorTexts';
import { useRoutineDelete } from './useRoutineDelete';

const SKELETON_CARDS = 3;

/** S-05 루틴 목록 `/routines` (T5 3장). 카드 `[...]`에 편집·복제·삭제(F-RT-03, T5 7.1절) */
export function RoutineListPage() {
  const navigate = useNavigate();
  const { result, retry } = useRoutineList();
  const { requestDelete, dialog } = useRoutineDelete();
  const routines = result.status === 'ready' ? result.routines : undefined;
  const empty = routines?.length === 0;

  let body: ReactNode = null;
  if (result.status === 'error') {
    body = <EmptyState variant="error" action={{ label: '다시 시도', onClick: retry }} />;
  } else if (empty) {
    body = (
      <EmptyState
        title="아직 루틴이 없어요"
        description="자주 하는 운동을 루틴으로 묶어 두면 바로 시작할 수 있어요"
        action={{ label: '루틴 만들기', onClick: () => void navigate('/routines/new') }}
      />
    );
  } else if (routines) {
    body = (
      <ul aria-label="루틴 목록" className="flex flex-col gap-3 px-4">
        {routines.map((summary) => (
          <RoutineCard
            key={summary.routine.id}
            summary={summary}
            onDelete={() => void requestDelete(summary.routine)}
          />
        ))}
      </ul>
    );
  }

  return (
    <section data-screen="S-05" className="flex min-h-[calc(100svh-3.5rem)] flex-col">
      <PageHeader title="루틴" />
      <nav aria-label="바로가기" className="flex gap-2 px-4 py-3">
        <Shortcut to="/routines/plan" icon={<CalendarDaysIcon aria-hidden="true" />}>
          주간 계획
        </Shortcut>
        <Shortcut to="/exercises" icon={<DumbbellIcon aria-hidden="true" />}>
          라이브러리
        </Shortcut>
      </nav>

      <LoadingRegion
        loading={result.status === 'loading'}
        skeleton={<CardSkeleton />}
        className="flex-1 pb-4"
      >
        {body}
      </LoadingRegion>

      {/* 0개일 때는 빈 상태의 `루틴 만들기`가 Primary라 숨긴다(T5 3.2절). */}
      {routines && !empty && (
        <div className="sticky bottom-[calc(3.5rem+var(--fp-safe-bottom))] border-t bg-background px-4 py-3 lg:bottom-0">
          <Button asChild className="touch-target-lg w-full font-semibold">
            <Link to="/routines/new">새 루틴</Link>
          </Button>
        </div>
      )}
      {dialog}
    </section>
  );
}

function Shortcut({ to, icon, children }: { to: string; icon: ReactNode; children: string }) {
  return (
    <Button asChild variant="secondary" className="flex-1">
      <Link to={to}>
        {icon}
        {children}
        <ChevronRightIcon aria-hidden="true" className="ml-auto text-muted-foreground" />
      </Link>
    </Button>
  );
}

/** 카드 탭 → S-06 편집. 이름, `운동 N개, M세트`, 배정 요일, `[...]` 메뉴 (T5 3.1절 #3·#4) */
function RoutineCard({ summary, onDelete }: { summary: RoutineSummary; onDelete: () => void }) {
  const navigate = useNavigate();
  const { routine, exerciseCount, setCount, days } = summary;
  const editPath = `/routines/${routine.id}/edit`;
  return (
    <li className="flex min-w-0 items-center gap-1 rounded-2xl bg-card pr-1">
      <Link to={editPath} className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl p-4">
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-semibold">{routine.name}</p>
          <p className="mt-1 text-base font-medium tabular-nums">
            {formatRoutineSummary(exerciseCount, setCount)}
          </p>
          <p className="text-sm text-muted-foreground">{formatAssignedDays(days)}</p>
        </div>
      </Link>
      <RoutineMoreMenu
        label={ROUTINE_MENU_TEXTS.trigger(routine.name)}
        onEdit={() => void navigate(editPath)}
        onCopy={() => void navigate(copyPath(routine.id))}
        onDelete={onDelete}
      />
    </li>
  );
}

function CardSkeleton() {
  return (
    <ul className="flex flex-col gap-3 px-4">
      {Array.from({ length: SKELETON_CARDS }, (_, i) => (
        <li key={i} className="flex flex-col gap-2 rounded-2xl bg-card p-4">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-3 w-1/4" />
          <Skeleton className="h-3 w-1/5" />
        </li>
      ))}
    </ul>
  );
}
