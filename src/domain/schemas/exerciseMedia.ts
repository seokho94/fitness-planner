// 운동 미디어 manifest 검증 (docs/1.architectur/mvp-design/exercise-media.md 2장)
import { z } from 'zod';

/** frames가 비는 이유 */
export const MEDIA_FALLBACK_REASONS = ['CARDIO_MACHINE', 'NOT_YET'] as const;

export const ExerciseMediaEntrySchema = z
  .object({
    code: z.string().min(1),
    frames: z.array(z.string().startsWith('/exercise-media/')).max(2),
    thumb: z.string().startsWith('/exercise-media/').nullable(),
    source: z.string().min(1).nullable(),
    license: z.string().min(1).nullable(),
    matchedFrom: z.string().nullable(),
    fallbackReason: z.enum(MEDIA_FALLBACK_REASONS).nullable(),
  })
  .superRefine((entry, ctx) => {
    const empty = entry.frames.length === 0;
    if (empty && !entry.fallbackReason) {
      ctx.addIssue({
        code: 'custom',
        path: ['fallbackReason'],
        message: 'frames가 비면 fallbackReason이 필요해요',
      });
    }
    if (!empty && entry.fallbackReason) {
      ctx.addIssue({
        code: 'custom',
        path: ['fallbackReason'],
        message: 'frames가 있으면 fallbackReason을 쓰지 않아요',
      });
    }
    if (!empty && entry.frames.length !== 2) {
      ctx.addIssue({ code: 'custom', path: ['frames'], message: 'frames는 시작·끝 2장이에요' });
    }
    if (empty && entry.thumb !== null) {
      ctx.addIssue({
        code: 'custom',
        path: ['thumb'],
        message: 'frames가 비면 thumb도 null이에요',
      });
    }
  });

export const ExerciseMediaManifestSchema = z
  .object({
    version: z.literal(1),
    entries: z.array(ExerciseMediaEntrySchema),
  })
  .superRefine((manifest, ctx) => {
    const seen = new Set<string>();
    manifest.entries.forEach((entry, index) => {
      if (seen.has(entry.code)) {
        ctx.addIssue({
          code: 'custom',
          path: ['entries', index, 'code'],
          message: `code가 겹쳐요: ${entry.code}`,
        });
      }
      seen.add(entry.code);
    });
  });

export type ExerciseMediaEntry = z.infer<typeof ExerciseMediaEntrySchema>;
export type ExerciseMediaManifest = z.infer<typeof ExerciseMediaManifestSchema>;
