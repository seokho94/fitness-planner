import { ChevronRightIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  formatDuration,
  formatRecentDate,
  formatSetCount,
  formatTime,
  formatVolume,
} from '@/domain/format';
import type { SessionListItem } from '@/domain/stats';
import type { UUID } from '@/domain/types';
import { HISTORY_TEXTS as T } from './historyTexts';

export interface SessionCardProps {
  item: SessionListItem;
  now: Date;
  routineNames: ReadonlyMap<UUID, string>;
}

/** 세션 항목. 누르면 S-12 (T7 4.1.1절 #4). S-11 목록과 캘린더의 그날 세션 시트가 같이 쓴다 */
export function SessionCard({ item, now, routineNames }: SessionCardProps) {
  const { session } = item;
  const name = (session.routineId && routineNames.get(session.routineId)) || T.emptySession;
  return (
    <Link
      to={`/history/sessions/${session.id}`}
      className="flex items-center gap-2 border-b px-4 py-3 hover:bg-accent/60"
    >
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm text-muted-foreground tabular-nums">
          {formatRecentDate(item.localDate, now)} {formatTime(session.startedAt)}
        </span>
        <span className="flex items-baseline justify-between gap-2">
          <span className="truncate text-base font-semibold">{name}</span>
          <span className="shrink-0 text-lg font-bold tabular-nums">{formatVolume(item.volumeKg)}</span>
        </span>
        <span className="text-sm text-muted-foreground tabular-nums">
          {[
            formatDuration(item.durationSec),
            T.exerciseCount(item.exerciseCount),
            formatSetCount(item.setCount),
          ].join('  ')}
        </span>
      </span>
      <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />
    </Link>
  );
}
