import { describe, expect, it } from 'vitest';
import { ExerciseMediaManifestSchema } from '../../domain/schemas';
import manifestJson from './exerciseMedia.v1.json';
import { EXERCISE_SEED } from './exerciseSeed';

const FRAME_LIMIT_BYTES = 60 * 1024;
const TOTAL_LIMIT_BYTES = 15 * 1024 * 1024;

// public/ 아래 파일을 원문으로 읽는다. 키는 '/public/exercise-media/...' 형태다.
const files = import.meta.glob<string>('/public/exercise-media/**/*', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const byUrl = new Map(
  Object.entries(files).map(([path, raw]) => [path.replace('/public', ''), raw]),
);
const bytes = (text: string) => new TextEncoder().encode(text).length;

const manifest = ExerciseMediaManifestSchema.parse(manifestJson);

describe('운동 미디어 manifest v1', () => {
  it('스키마 검증을 통과한다', () => {
    expect(ExerciseMediaManifestSchema.safeParse(manifestJson).success).toBe(true);
  });

  it('시드 141개 code가 모두 있고 시드에 없는 code는 없다', () => {
    const seedCodes = EXERCISE_SEED.exercises.map((e) => e.code).sort();
    expect(seedCodes).toHaveLength(141);
    expect(manifest.entries.map((e) => e.code).sort()).toEqual(seedCodes);
  });

  it('각 항목은 frames가 있거나 fallbackReason이 있다', () => {
    for (const entry of manifest.entries) {
      expect(entry.frames.length > 0 || entry.fallbackReason !== null, entry.code).toBe(true);
    }
  });

  it('fallbackReason이 있는 항목은 frames가 비어 있다', () => {
    for (const entry of manifest.entries.filter((e) => e.fallbackReason)) {
      expect(entry.frames, entry.code).toEqual([]);
    }
  });

  it('참조한 파일이 모두 있다', () => {
    for (const entry of manifest.entries) {
      for (const url of [...entry.frames, ...(entry.thumb ? [entry.thumb] : [])]) {
        expect(byUrl.has(url), url).toBe(true);
      }
    }
  });

  it('프레임당 60KB, 전체 15MB 이하다', () => {
    let total = 0;
    for (const [url, raw] of byUrl) {
      const size = bytes(raw);
      if (url.endsWith('.svg')) expect(size, url).toBeLessThanOrEqual(FRAME_LIMIT_BYTES);
      total += size;
    }
    expect(total).toBeLessThanOrEqual(TOTAL_LIMIT_BYTES);
  });

  it('LICENSE 사본이 함께 있다', () => {
    expect(byUrl.has('/exercise-media/LICENSE')).toBe(true);
  });
});
