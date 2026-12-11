// 운동 설명 매니페스트 검증 (docs/2.feature/exercise-detail-guide.md 3·4장)
import { z } from 'zod';
import type { MuscleGroup } from '../enums';
import { isMuscleId, muscleGroupOf } from '../muscles';

const MuscleIdSchema = z.string().refine(isMuscleId, { message: '알 수 없는 근육 ID예요' });

const isRealDate = (s: string) => {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

export const GuidePhaseSchema = z.object({
  title: z.string().min(1).max(20),
  description: z.string().min(1).max(200),
  cues: z.array(z.string().min(1).max(60)).max(4),
  breathing: z.string().min(1).max(40).nullable(),
  frameRef: z.union([z.literal(0), z.literal(1)]).nullable(),
});

export const GuideSourceSchema = z.object({
  title: z.string().min(1),
  url: z.string().startsWith('https://'),
  checkedAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine(isRealDate, { message: '유효한 날짜가 아니에요' })
    .refine((s) => s <= new Date().toISOString().slice(0, 10), {
      message: '미래 날짜는 쓸 수 없어요',
    }),
});

const hasDuplicates = (list: readonly string[]) => new Set(list).size !== list.length;

export const ExerciseGuideSchema = z
  .object({
    code: z.string().min(1),
    primaryMuscles: z.array(MuscleIdSchema).max(4),
    secondaryMuscles: z.array(MuscleIdSchema).max(8),
    phases: z.array(GuidePhaseSchema).min(1).max(6),
    commonMistakes: z.array(z.string().min(1).max(120)).max(5),
    tips: z.array(z.string().min(1).max(120)).max(5),
    sources: z.array(GuideSourceSchema).min(1),
  })
  .superRefine((g, ctx) => {
    if (hasDuplicates(g.primaryMuscles)) {
      ctx.addIssue({ code: 'custom', path: ['primaryMuscles'], message: '근육이 겹쳐요' });
    }
    if (hasDuplicates(g.secondaryMuscles)) {
      ctx.addIssue({ code: 'custom', path: ['secondaryMuscles'], message: '근육이 겹쳐요' });
    }
    if (g.secondaryMuscles.some((id) => g.primaryMuscles.includes(id))) {
      ctx.addIssue({
        code: 'custom',
        path: ['secondaryMuscles'],
        message: '주동근과 보조근이 겹쳐요',
      });
    }
  });

export const ExerciseGuideManifestSchema = z.array(ExerciseGuideSchema).superRefine((list, ctx) => {
  const seen = new Set<string>();
  list.forEach((g, index) => {
    if (seen.has(g.code)) {
      ctx.addIssue({ code: 'custom', path: [index, 'code'], message: `code가 겹쳐요: ${g.code}` });
    }
    seen.add(g.code);
  });
});

export type GuidePhase = z.infer<typeof GuidePhaseSchema>;
export type GuideSource = z.infer<typeof GuideSourceSchema>;
export type ExerciseGuide = z.infer<typeof ExerciseGuideSchema>;
export type ExerciseGuideManifest = z.infer<typeof ExerciseGuideManifestSchema>;

// ---- 규칙 검사 (스키마로 못 잡는 시드·미디어와의 교차 규칙) ----

export interface GuideSeedRef {
  code: string;
  primaryMuscle: MuscleGroup;
  secondaryMuscles: readonly MuscleGroup[];
}
export interface GuideMediaRef {
  code: string;
  frames: readonly string[];
}
export interface GuideViolation {
  code: string;
  rule: string;
  message: string;
}

const NO_DETAIL_GROUPS: readonly MuscleGroup[] = ['FULL_BODY', 'CARDIO'];

const groupsOf = (ids: readonly string[]): MuscleGroup[] =>
  ids.flatMap((id) => muscleGroupOf(id) ?? []);

/** 한 항목의 규칙 위반을 모은다. 비면 통과 */
export function checkGuideRules(
  guide: ExerciseGuide,
  seedByCode: ReadonlyMap<string, GuideSeedRef>,
  mediaByCode?: ReadonlyMap<string, GuideMediaRef>,
): GuideViolation[] {
  const out: GuideViolation[] = [];
  const fail = (rule: string, message: string) => out.push({ code: guide.code, rule, message });

  if (guide.phases.length < 2) fail('phases', '국면은 2개 이상이어야 해요');
  if (guide.phases.some((p) => p.frameRef !== null && p.frameRef !== 0 && p.frameRef !== 1)) {
    fail('frameRef', 'frameRef는 0, 1, null 중 하나예요');
  }

  const seed = seedByCode.get(guide.code);
  if (!seed) {
    fail('code', '시드에 없는 code예요');
    return out;
  }

  if (NO_DETAIL_GROUPS.includes(seed.primaryMuscle)) {
    if (guide.primaryMuscles.length > 0) {
      fail('primary', 'FULL_BODY·CARDIO 운동의 주동근은 비어야 해요');
    }
  } else {
    if (guide.primaryMuscles.length < 1) fail('primary', '주동근이 1개 이상이어야 해요');
    if (!groupsOf(guide.primaryMuscles).includes(seed.primaryMuscle)) {
      fail('primaryGroup', `주동근의 상위 그룹에 ${seed.primaryMuscle}이 있어야 해요`);
    }
    const allowed = new Set<MuscleGroup>([seed.primaryMuscle, ...seed.secondaryMuscles]);
    for (const id of [...guide.primaryMuscles, ...guide.secondaryMuscles]) {
      const group = muscleGroupOf(id);
      if (!group || !allowed.has(group)) {
        fail('group', `${id}의 상위 그룹이 시드의 주동·보조 그룹에 없어요`);
      }
    }
    const covered = new Set<MuscleGroup>(
      groupsOf([...guide.primaryMuscles, ...guide.secondaryMuscles]),
    );
    for (const g of seed.secondaryMuscles) {
      if (!covered.has(g)) fail('secondaryGroup', `시드 보조 그룹 ${g}이 빠졌어요`);
    }
  }

  if (mediaByCode && guide.phases.some((p) => p.frameRef !== null)) {
    if (mediaByCode.get(guide.code)?.frames.length !== 2) {
      fail('media', 'frameRef를 쓰려면 미디어 프레임이 2개여야 해요');
    }
  }
  return out;
}

/** 매니페스트 전체의 규칙 위반 */
export function checkGuideManifest(
  guides: readonly ExerciseGuide[],
  seeds: readonly GuideSeedRef[],
  media?: readonly GuideMediaRef[],
): GuideViolation[] {
  const seedByCode = new Map(seeds.map((s) => [s.code, s]));
  const mediaByCode = media ? new Map(media.map((x) => [x.code, x])) : undefined;
  return guides.flatMap((g) => checkGuideRules(g, seedByCode, mediaByCode));
}
