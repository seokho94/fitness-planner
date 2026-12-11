import { useState } from 'react';
import { MUSCLE_GROUPS, type MuscleGroup } from '@/domain/enums';
import { MUSCLES, getMuscle, type MuscleInfo } from '@/domain/muscles';
import { muscleColorVar } from '@/ui/lib/muscleTint';
import { cn } from '@/ui/lib/utils';

export type MuscleRole = 'primary' | 'secondary' | 'none';
type View = 'FRONT' | 'BACK';

export interface MuscleMapProps {
  /** 세부 근육 ID 또는 상위 MUSCLE_GROUP. 상위 그룹이면 소속 세부 근육 전체를 칠한다. */
  primary: readonly string[];
  secondary?: readonly string[];
  className?: string;
}

// 몸 왼쪽 절반(viewBox 100x210)만 그리고 오른쪽은 좌우 반전해 같은 모양을 쓴다.
const MIRROR = 'matrix(-1 0 0 1 100 0)';

const SILHOUETTE = [
  'M50 28 L33 30 L32 50 L34 100 L30 108 L50 110Z',
  'M31 31 Q20 32 18 44 L17 80 L14 112 L19 114 L24 82 L31 60Z',
  'M28 108 L50 106 L49 152 L46 200 L33 200 L31 152Z',
];

const DELT = 'M31 32 Q25 32 22 38 L26 46 L31 46 Q29 40 31 32Z';
const DELT_SIDE = 'M22 38 Q18 42 19 50 L24 50 L26 46Z';
const FOREARM = 'M20 80 L29 80 L26 112 L18 112Z';

/** 면별 세부 근육 모양. 뒤에 있는 항목이 위에 그려진다. */
const SHAPES: Record<View, Record<string, string>> = {
  FRONT: {
    CHEST_UPPER: 'M49 31 L33 32 Q30 36 30 39 L49 41Z',
    CHEST_MID: 'M49 41 L30 39 Q29 46 31 50 L49 50Z',
    CHEST_LOWER: 'M49 50 L31 50 Q33 56 40 58 L49 58Z',
    DELT_FRONT: DELT,
    DELT_SIDE,
    BICEPS_BRACHII: 'M24 50 L30 49 L29 66 L23 66Z',
    BRACHIALIS: 'M23 66 L29 66 L28 78 L22 78Z',
    FOREARM_FLEXORS: FOREARM,
    RECTUS_ABDOMINIS: 'M49 60 L43 60 L43 100 L49 100Z',
    OBLIQUES: 'M42 60 L34 60 Q33 80 36 100 L42 100Z',
    QUAD_VASTUS: 'M29 110 L42 110 L42 148 L31 148Z',
    QUAD_RECTUS_FEMORIS: 'M43 110 L49 110 L48 148 L43 148Z',
  },
  BACK: {
    TRAPS_UPPER: 'M49 24 L40 28 L31 32 L49 42Z',
    TRAPS_MID_LOWER: 'M49 42 L33 36 L35 52 L49 70Z',
    RHOMBOIDS: 'M48 44 L40 44 L40 58 L48 60Z',
    LATS: 'M33 52 L40 58 L45 85 L36 82 Q32 68 33 52Z',
    ERECTORS: 'M49 72 L44 72 L44 100 L49 100Z',
    DELT_REAR: DELT,
    DELT_SIDE,
    ROTATOR_CUFF: 'M32 38 L38 40 L37 48 L32 47Z',
    TRICEPS_LONG: 'M24 50 L30 48 L29 70 L24 70Z',
    TRICEPS_LAT_MED: 'M19 50 L24 50 L24 76 L21 76Z',
    FOREARM_EXTENSORS: FOREARM,
    GLUTEUS_MAXIMUS: 'M49 100 L32 102 Q30 116 38 122 L49 122Z',
    GLUTEUS_MEDIUS_MINIMUS: 'M30 96 L42 97 L36 103 L31 103Z',
    BICEPS_FEMORIS: 'M30 124 L40 124 L40 150 L32 150Z',
    SEMI_TENDINOSUS_MEMBRANOSUS: 'M41 124 L49 124 L48 150 L41 150Z',
    GASTROCNEMIUS: 'M32 156 L44 156 L42 178 L34 178Z',
    SOLEUS: 'M34 178 L42 178 L41 198 L35 198Z',
  },
};

const VIEW_LABEL: Record<View, string> = { FRONT: '앞면', BACK: '뒷면' };
const NEUTRAL_FILL = 'color-mix(in oklch, var(--foreground) 10%, var(--background))';

function isGroup(value: string): value is MuscleGroup {
  return (MUSCLE_GROUPS as readonly string[]).includes(value);
}

/** 세부 근육 ID와 상위 그룹을 세부 근육 집합으로 푼다. 알 수 없는 값은 무시한다. */
function expand(values: readonly string[]): Set<string> {
  const ids = new Set<string>();
  for (const v of values) {
    if (isGroup(v)) {
      for (const m of MUSCLES) if (m.group === v) ids.add(m.id);
    } else if (getMuscle(v)) {
      ids.add(v);
    }
  }
  return ids;
}

function roleFill(role: MuscleRole, group: MuscleGroup): string {
  if (role === 'none') return NEUTRAL_FILL;
  const color = muscleColorVar(group);
  return role === 'primary' ? color : `color-mix(in oklch, ${color} 40%, var(--background))`;
}

function initialView(highlighted: readonly MuscleInfo[]): View {
  const front = highlighted.some((m) => m.side === 'FRONT');
  const back = highlighted.some((m) => m.side === 'BACK');
  return back && !front ? 'BACK' : 'FRONT';
}

/** 앞·뒷면 근육 지도. 주동근은 진한 색, 보조근은 연한 색, 나머지는 중립색으로 칠한다. */
export function MuscleMap({ primary, secondary = [], className }: MuscleMapProps) {
  const primaryIds = expand(primary);
  const secondaryIds = new Set([...expand(secondary)].filter((id) => !primaryIds.has(id)));
  const roleOf = (id: string): MuscleRole =>
    primaryIds.has(id) ? 'primary' : secondaryIds.has(id) ? 'secondary' : 'none';

  const primaryList = MUSCLES.filter((m) => primaryIds.has(m.id));
  const secondaryList = MUSCLES.filter((m) => secondaryIds.has(m.id));
  const [view, setView] = useState<View>(() => initialView([...primaryList, ...secondaryList]));

  const describe = (label: string, list: readonly MuscleInfo[]) =>
    list.length > 0 ? `${label}: ${list.map((m) => m.label).join(', ')}` : '';
  const summary =
    [describe('주동근', primaryList), describe('보조근', secondaryList)]
      .filter(Boolean)
      .join('. ') || '강조된 근육 없음';

  return (
    <div className={cn('flex flex-col gap-3', className)} data-testid="muscle-map">
      <div role="tablist" aria-label="근육 지도 면 선택" className="flex gap-1 sm:hidden">
        {(['FRONT', 'BACK'] as const).map((v) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={view === v}
            onClick={() => setView(v)}
            className={cn(
              'min-h-9 flex-1 rounded-md border px-3 text-sm',
              view === v ? 'bg-secondary font-medium' : 'text-muted-foreground',
            )}
          >
            {VIEW_LABEL[v]}
          </button>
        ))}
      </div>

      <div className="flex justify-center gap-4">
        {(['FRONT', 'BACK'] as const).map((v) => (
          <svg
            key={v}
            role="img"
            aria-label={`${VIEW_LABEL[v]} 근육 지도. ${summary}`}
            viewBox="0 0 100 210"
            data-view={v}
            className={cn('h-72 w-auto', view === v ? 'block' : 'hidden sm:block')}
          >
            <g fill={NEUTRAL_FILL} opacity={0.6}>
              <circle cx="50" cy="12" r="9" />
              <rect x="45" y="20" width="10" height="10" />
              {SILHOUETTE.map((d) => (
                <g key={d}>
                  <path d={d} />
                  <path d={d} transform={MIRROR} />
                </g>
              ))}
            </g>
            {Object.entries(SHAPES[v]).map(([id, d]) => {
              const info = getMuscle(id);
              if (!info) return null;
              const role = roleOf(id);
              return (
                <g
                  key={id}
                  data-muscle={id}
                  data-role={role}
                  fill={roleFill(role, info.group)}
                  stroke="var(--background)"
                  strokeWidth={0.6}
                >
                  <path d={d} />
                  <path d={d} transform={MIRROR} />
                </g>
              );
            })}
          </svg>
        ))}
      </div>

      <ul className="text-muted-foreground flex justify-center gap-4 text-xs" aria-label="범례">
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="size-3 rounded-sm"
            style={{ background: roleFill('primary', 'CHEST') }}
          />
          주동근
        </li>
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="size-3 rounded-sm"
            style={{ background: roleFill('secondary', 'CHEST') }}
          />
          보조근
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="size-3 rounded-sm" style={{ background: NEUTRAL_FILL }} />
          사용 안 함
        </li>
      </ul>

      <div className="flex flex-col gap-2 text-sm">
        <MuscleChips title="주동근" list={primaryList} role="primary" />
        <MuscleChips title="보조근" list={secondaryList} role="secondary" />
      </div>
    </div>
  );
}

function MuscleChips({
  title,
  list,
  role,
}: {
  title: string;
  list: readonly MuscleInfo[];
  role: MuscleRole;
}) {
  if (list.length === 0) return null;
  return (
    <div>
      <h4 className="text-muted-foreground mb-1 text-xs">{title}</h4>
      <ul className="flex flex-wrap gap-1.5" aria-label={`${title} 목록`}>
        {list.map((m) => (
          <li
            key={m.id}
            data-chip={m.id}
            className="flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs"
          >
            <span
              aria-hidden
              className="size-2 rounded-full"
              style={{ background: roleFill(role, m.group) }}
            />
            {m.label}
          </li>
        ))}
      </ul>
    </div>
  );
}
