import { describe, expect, it } from 'vitest';
import { MUSCLE_GROUPS } from './enums';
import { MUSCLES, muscleGroupOf } from './muscles';

// docs/2.feature/exercise-detail-guide.md 2장 표
const TABLE: [string, string, string][] = [
  ['CHEST_UPPER', 'CHEST', 'FRONT'],
  ['CHEST_MID', 'CHEST', 'FRONT'],
  ['CHEST_LOWER', 'CHEST', 'FRONT'],
  ['LATS', 'BACK', 'BACK'],
  ['TRAPS_UPPER', 'BACK', 'BACK'],
  ['TRAPS_MID_LOWER', 'BACK', 'BACK'],
  ['RHOMBOIDS', 'BACK', 'BACK'],
  ['ERECTORS', 'BACK', 'BACK'],
  ['DELT_FRONT', 'SHOULDERS', 'FRONT'],
  ['DELT_SIDE', 'SHOULDERS', 'BOTH'],
  ['DELT_REAR', 'SHOULDERS', 'BACK'],
  ['ROTATOR_CUFF', 'SHOULDERS', 'BACK'],
  ['BICEPS_BRACHII', 'BICEPS', 'FRONT'],
  ['BRACHIALIS', 'BICEPS', 'FRONT'],
  ['TRICEPS_LONG', 'TRICEPS', 'BACK'],
  ['TRICEPS_LAT_MED', 'TRICEPS', 'BACK'],
  ['FOREARM_FLEXORS', 'FOREARMS', 'FRONT'],
  ['FOREARM_EXTENSORS', 'FOREARMS', 'BACK'],
  ['RECTUS_ABDOMINIS', 'ABS', 'FRONT'],
  ['OBLIQUES', 'ABS', 'FRONT'],
  ['QUAD_RECTUS_FEMORIS', 'QUADRICEPS', 'FRONT'],
  ['QUAD_VASTUS', 'QUADRICEPS', 'FRONT'],
  ['BICEPS_FEMORIS', 'HAMSTRINGS', 'BACK'],
  ['SEMI_TENDINOSUS_MEMBRANOSUS', 'HAMSTRINGS', 'BACK'],
  ['GLUTEUS_MAXIMUS', 'GLUTES', 'BACK'],
  ['GLUTEUS_MEDIUS_MINIMUS', 'GLUTES', 'BACK'],
  ['GASTROCNEMIUS', 'CALVES', 'BACK'],
  ['SOLEUS', 'CALVES', 'BACK'],
];

describe('세부 근육 체계', () => {
  it('정의서 표의 28개와 id·상위 그룹·면이 같다', () => {
    expect(MUSCLES.map((m) => [m.id, m.group, m.side])).toEqual(TABLE);
  });

  it('id가 겹치지 않고 상위 그룹은 FULL_BODY·CARDIO가 아닌 MUSCLE_GROUPS 값이다', () => {
    expect(new Set(MUSCLES.map((m) => m.id)).size).toBe(28);
    for (const m of MUSCLES) {
      expect(MUSCLE_GROUPS).toContain(m.group);
      expect(['FULL_BODY', 'CARDIO']).not.toContain(m.group);
      expect(m.label.length).toBeGreaterThan(0);
    }
  });

  it('상위 그룹별 개수가 정의서와 같다', () => {
    const count = (g: string) => MUSCLES.filter((m) => m.group === g).length;
    expect(count('CHEST')).toBe(3);
    expect(count('BACK')).toBe(5);
    expect(count('SHOULDERS')).toBe(4);
    for (const g of ['BICEPS', 'TRICEPS', 'FOREARMS', 'ABS', 'QUADRICEPS', 'HAMSTRINGS']) {
      expect(count(g)).toBe(2);
    }
    expect(count('GLUTES')).toBe(2);
    expect(count('CALVES')).toBe(2);
  });

  it('muscleGroupOf는 상위 그룹을 돌려준다', () => {
    expect(muscleGroupOf('LATS')).toBe('BACK');
    expect(muscleGroupOf('NOPE')).toBeUndefined();
  });
});
