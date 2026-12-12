// 세부 근육 체계 (docs/2.feature/exercise-detail-guide.md 2장). 상위 그룹은 MUSCLE_GROUPS 값이다.
// 세부 근육은 DB·내보내기·통계에 쓰지 않고 운동 설명(매니페스트)과 근육 지도에만 쓴다.
import type { MuscleGroup } from './enums';

export type MuscleSide = 'FRONT' | 'BACK' | 'BOTH';

export interface MuscleInfo {
  id: string;
  label: string;
  labelEn: string;
  group: MuscleGroup;
  side: MuscleSide;
}

const m = (
  id: string,
  label: string,
  labelEn: string,
  group: MuscleGroup,
  side: MuscleSide,
): MuscleInfo => ({ id, label, labelEn, group, side });

export const MUSCLES: readonly MuscleInfo[] = [
  m('CHEST_UPPER', '대흉근 상부(쇄골부)', 'Pectoralis major, clavicular head', 'CHEST', 'FRONT'),
  m('CHEST_MID', '대흉근 중부(흉골부)', 'Pectoralis major, sternal head', 'CHEST', 'FRONT'),
  m(
    'CHEST_LOWER',
    '대흉근 하부(복부)',
    'Pectoralis major, costal/abdominal head',
    'CHEST',
    'FRONT',
  ),
  m('LATS', '광배근', 'Latissimus dorsi', 'BACK', 'BACK'),
  m('TRAPS_UPPER', '상부 승모근', 'Upper trapezius', 'BACK', 'BACK'),
  m('TRAPS_MID_LOWER', '중·하부 승모근', 'Middle and lower trapezius', 'BACK', 'BACK'),
  m('RHOMBOIDS', '능형근', 'Rhomboids', 'BACK', 'BACK'),
  m('ERECTORS', '척추기립근', 'Erector spinae', 'BACK', 'BACK'),
  m('DELT_FRONT', '삼각근 전면', 'Anterior deltoid', 'SHOULDERS', 'FRONT'),
  m('DELT_SIDE', '삼각근 측면', 'Lateral deltoid', 'SHOULDERS', 'BOTH'),
  m('DELT_REAR', '삼각근 후면', 'Posterior deltoid', 'SHOULDERS', 'BACK'),
  m('ROTATOR_CUFF', '회전근개', 'Rotator cuff', 'SHOULDERS', 'BACK'),
  m('BICEPS_BRACHII', '상완이두근', 'Biceps brachii', 'BICEPS', 'FRONT'),
  m('BRACHIALIS', '상완근', 'Brachialis', 'BICEPS', 'FRONT'),
  m('TRICEPS_LONG', '상완삼두근 장두', 'Triceps brachii, long head', 'TRICEPS', 'BACK'),
  m(
    'TRICEPS_LAT_MED',
    '상완삼두근 외측·내측두',
    'Triceps brachii, lateral and medial heads',
    'TRICEPS',
    'BACK',
  ),
  m('FOREARM_FLEXORS', '전완 굴근', 'Forearm flexors', 'FOREARMS', 'FRONT'),
  m(
    'FOREARM_EXTENSORS',
    '전완 신근(완요골근 포함)',
    'Forearm extensors, brachioradialis',
    'FOREARMS',
    'BACK',
  ),
  m('RECTUS_ABDOMINIS', '복직근', 'Rectus abdominis', 'ABS', 'FRONT'),
  m('OBLIQUES', '복사근', 'Obliques', 'ABS', 'FRONT'),
  m('QUAD_RECTUS_FEMORIS', '대퇴직근', 'Rectus femoris', 'QUADRICEPS', 'FRONT'),
  m(
    'QUAD_VASTUS',
    '광근군(외측·내측·중간)',
    'Vastus lateralis, medialis, intermedius',
    'QUADRICEPS',
    'FRONT',
  ),
  m('BICEPS_FEMORIS', '대퇴이두근', 'Biceps femoris', 'HAMSTRINGS', 'BACK'),
  m(
    'SEMI_TENDINOSUS_MEMBRANOSUS',
    '반건양근·반막양근',
    'Semitendinosus, semimembranosus',
    'HAMSTRINGS',
    'BACK',
  ),
  m('GLUTEUS_MAXIMUS', '대둔근', 'Gluteus maximus', 'GLUTES', 'BACK'),
  m('GLUTEUS_MEDIUS_MINIMUS', '중둔근·소둔근', 'Gluteus medius, minimus', 'GLUTES', 'BACK'),
  m('GASTROCNEMIUS', '비복근', 'Gastrocnemius', 'CALVES', 'BACK'),
  m('SOLEUS', '가자미근', 'Soleus', 'CALVES', 'BACK'),
];

export type MuscleId = string;

export const MUSCLE_IDS: readonly MuscleId[] = MUSCLES.map((x) => x.id);

const byId = new Map<string, MuscleInfo>(MUSCLES.map((x) => [x.id, x]));

export function isMuscleId(value: string): boolean {
  return byId.has(value);
}

export function getMuscle(id: MuscleId): MuscleInfo | undefined {
  return byId.get(id);
}

/** 근육 ID의 상위 그룹. 알 수 없는 ID면 undefined */
export function muscleGroupOf(id: MuscleId): MuscleGroup | undefined {
  return byId.get(id)?.group;
}
