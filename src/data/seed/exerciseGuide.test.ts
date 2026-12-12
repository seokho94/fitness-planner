import { describe, expect, it } from 'vitest';
import {
  checkGuideManifest,
  checkGuideRules,
  ExerciseGuideManifestSchema,
  ExerciseGuideSchema,
  type ExerciseGuide,
  type GuideSeedRef,
} from '../../domain/schemas';
import manifestJson from './exerciseGuide.v1.json';
import mediaJson from './exerciseMedia.v1.json';
import { EXERCISE_GUIDES, findExerciseGuide, resolveMuscleHighlight } from './exerciseGuide';
import { EXERCISE_SEED } from './exerciseSeed';

const seeds: GuideSeedRef[] = [
  { code: 'DIP', primaryMuscle: 'TRICEPS', secondaryMuscles: ['CHEST', 'SHOULDERS'] },
  { code: 'RUN', primaryMuscle: 'CARDIO', secondaryMuscles: [] },
];
const seedByCode = new Map(seeds.map((s) => [s.code, s]));
const media = new Map([
  ['DIP', { code: 'DIP', frames: ['/exercise-media/DIP/0.svg', '/exercise-media/DIP/1.svg'] }],
  ['RUN', { code: 'RUN', frames: [] }],
]);

const phase = (frameRef: 0 | 1 | null = null) => ({
  title: '단계',
  description: '설명',
  cues: [],
  breathing: null,
  frameRef,
});
const good = (): ExerciseGuide => ({
  code: 'DIP',
  primaryMuscles: ['TRICEPS_LAT_MED', 'TRICEPS_LONG'],
  secondaryMuscles: ['CHEST_LOWER', 'DELT_FRONT'],
  phases: [phase(0), phase(1)],
  commonMistakes: [],
  tips: [],
  sources: [{ title: 'ExRx', url: 'https://exrx.net', checkedAt: '2026-12-11' }],
});
const ruleOf = (g: ExerciseGuide) => checkGuideRules(g, seedByCode, media).map((v) => v.rule);

describe('운동 설명 매니페스트 v1', () => {
  it('실제 파일이 스키마와 규칙을 통과한다', () => {
    expect(ExerciseGuideManifestSchema.safeParse(manifestJson).success).toBe(true);
    expect(
      checkGuideManifest(
        EXERCISE_GUIDES,
        EXERCISE_SEED.exercises,
        mediaJson.entries as { code: string; frames: string[] }[],
      ),
    ).toEqual([]);
  });
});

describe('스키마', () => {
  it('정상 항목을 받는다', () => {
    expect(ExerciseGuideSchema.safeParse(good()).success).toBe(true);
  });

  it('위반 항목을 거부한다', () => {
    const ok = (patch: object) => ExerciseGuideSchema.safeParse({ ...good(), ...patch }).success;
    const src = (url: string, checkedAt: string) => [{ title: 'a', url, checkedAt }];
    expect(ok({ primaryMuscles: ['NOPE'] })).toBe(false);
    expect(ok({ secondaryMuscles: ['TRICEPS_LONG'] })).toBe(false);
    expect(ok({ phases: [] })).toBe(false);
    expect(ok({ phases: [{ ...phase(), frameRef: 2 }] })).toBe(false);
    expect(ok({ phases: [{ title: 'x', description: 'y', cues: [], frameRef: null }] })).toBe(
      false,
    );
    expect(ok({ sources: [] })).toBe(false);
    expect(ok({ sources: src('http://a', '2026-12-11') })).toBe(false);
    expect(ok({ sources: src('https://a', '2999-01-01') })).toBe(false);
    expect(ok({ sources: src('https://a', '2026-02-30') })).toBe(false);
  });

  it('code가 겹치면 거부한다', () => {
    expect(ExerciseGuideManifestSchema.safeParse([good(), good()]).success).toBe(false);
  });
});

describe('규칙 검사', () => {
  it('정상 항목은 위반이 없다', () => {
    expect(ruleOf(good())).toEqual([]);
  });
  it('주동근이 없으면 실패한다', () => {
    expect(ruleOf({ ...good(), primaryMuscles: [] })).toContain('primary');
  });
  it('국면이 1개면 실패한다', () => {
    expect(ruleOf({ ...good(), phases: [phase(0)] })).toContain('phases');
  });
  it('frameRef가 0·1·null이 아니면 실패한다', () => {
    const g = good();
    g.phases = [phase(0), { ...phase(), frameRef: 2 as never }];
    expect(ruleOf(g)).toContain('frameRef');
  });
  it('시드에 없는 code면 실패한다', () => {
    expect(ruleOf({ ...good(), code: 'NOPE' })).toEqual(['code']);
  });
  it('주동근 상위 그룹에 시드 primaryMuscle이 없으면 실패한다', () => {
    const g = { ...good(), primaryMuscles: ['CHEST_MID'], secondaryMuscles: ['DELT_FRONT'] };
    expect(ruleOf(g)).toContain('primaryGroup');
  });
  it('시드에 없는 그룹의 근육이면 실패한다', () => {
    const g = { ...good(), secondaryMuscles: ['CHEST_LOWER', 'DELT_FRONT', 'LATS'] };
    expect(ruleOf(g)).toContain('group');
  });
  it('시드 보조 그룹이 빠지면 실패한다', () => {
    expect(ruleOf({ ...good(), secondaryMuscles: ['CHEST_LOWER'] })).toContain('secondaryGroup');
  });
  it('프레임 없는 미디어에 frameRef를 쓰면 실패한다', () => {
    const g = { ...good(), code: 'RUN', primaryMuscles: [], secondaryMuscles: [] };
    expect(ruleOf(g)).toContain('media');
    expect(ruleOf({ ...g, phases: [phase(), phase()] })).toEqual([]);
  });
  it('FULL_BODY·CARDIO 운동은 주동근이 비어야 한다', () => {
    expect(ruleOf({ ...good(), code: 'RUN', phases: [phase(), phase()] })).toContain('primary');
  });
});

describe('조회', () => {
  const row = EXERCISE_SEED.exercises[0];

  it('항목이 없는 시드 운동·사용자 정의 운동은 null이다', () => {
    expect(findExerciseGuide({ id: row.id, isCustom: false })).toBeNull();
    expect(findExerciseGuide({ id: 'custom-1', isCustom: true })).toBeNull();
  });

  it('매니페스트가 없는 운동은 상위 그룹 대체 값을 돌려준다', () => {
    const h = resolveMuscleHighlight({
      id: row.id,
      isCustom: false,
      primaryMuscle: row.primaryMuscle,
      secondaryMuscles: row.secondaryMuscles,
    });
    expect(h).toEqual({
      kind: 'group',
      guide: null,
      primaryGroups: [row.primaryMuscle],
      secondaryGroups: row.secondaryMuscles,
    });
  });
});
