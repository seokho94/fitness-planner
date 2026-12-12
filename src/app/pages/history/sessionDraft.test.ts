import { describe, expect, it } from 'vitest';
import type { SessionDetail } from '@/data/repositories/sessionRepository';
import { EX, SES, STATS_EXERCISES, statsSession, statsSet } from '@/test/statsFixture';
import {
  addDraftSet,
  draftFromDetail,
  draftTime,
  removeDraftSet,
  restoreDraftSet,
  sameDraft,
  toCompletedSessionDraft,
  validateDraft,
} from './sessionDraft';

const STARTED = '2026-09-28T10:30:15.000Z';
const ENDED = '2026-09-28T11:32:30.000Z';
const original = { startedAt: STARTED, endedAt: ENDED };
const NOW = new Date('2026-10-01T03:00:00.000Z');

function detail(): SessionDetail {
  const session = statsSession(SES.A, { startedAt: STARTED, endedAt: ENDED });
  return {
    session,
    sets: [
      statsSet(SES.A, EX.bench, 0, { weight: 60, reps: 10 }),
      statsSet(SES.A, EX.bench, 1, { weight: 60, reps: 8 }),
      statsSet(SES.A, EX.pullup, 0, { reps: 10, exerciseOrder: 1 }),
    ],
    exercises: STATS_EXERCISES.filter((e) => e.id === EX.bench || e.id === EX.pullup),
  };
}

describe('S-12 수정 모드 초안 (T6 5.3.2·5.3.3절)', () => {
  it('바꾸지 않은 시각은 원래 값(초 포함)을, 바꾼 시각은 초 0으로 저장한다', () => {
    const draft = draftFromDetail(detail());
    // 시험 시간대 Asia/Seoul
    expect([draft.startDate, draft.startTime, draft.endTime]).toEqual([
      '2026-09-28',
      '19:30',
      '20:32',
    ]);

    expect(draftTime(draft.startDate, draft.startTime, STARTED)).toBe(STARTED);
    expect(draftTime(draft.startDate, '19:00', STARTED)).toBe('2026-09-28T10:00:00.000Z');
    expect(draftTime('', '19:00', STARTED)).toBeNull();
  });

  it('시각 검증: 미래 시각, 종료가 시작보다 이름', () => {
    const draft = draftFromDetail(detail());

    expect(validateDraft(draft, original, NOW)).toBeNull();
    expect(validateDraft({ ...draft, endTime: '19:00' }, original, NOW)?.end).toBe(
      '종료는 시작 이후여야 해요',
    );
    expect(
      validateDraft({ ...draft, startDate: '2026-10-02', endDate: '2026-10-02' }, original, NOW),
    ).toMatchObject({
      start: '지금보다 늦은 시각은 입력할 수 없어요',
      end: '지금보다 늦은 시각은 입력할 수 없어요',
    });
  });

  it('세트를 지우면 기존 세트 id를 기록하고, 실행 취소하면 원래 자리로 되돌린다', () => {
    const draft = draftFromDetail(detail());
    const first = draft.blocks[0]!.sets[0]!;

    const { draft: removed, removed: info } = removeDraftSet(draft, EX.bench, first.key);
    expect(removed.blocks[0]!.sets).toHaveLength(1);
    expect(removed.removedSetIds).toEqual([first.id]);

    const restored = restoreDraftSet(removed, info!);
    expect(restored.blocks[0]!.sets.map((s) => s.key)).toEqual(
      draft.blocks[0]!.sets.map((s) => s.key),
    );
    expect(restored.removedSetIds).toEqual([]);
    expect(sameDraft(restored, draft)).toBe(true);
  });

  it('세트 추가는 마지막 세트 값을 복사하고 Repository 초안에서는 id가 null이다', () => {
    const draft = addDraftSet(draftFromDetail(detail()), EX.bench);

    const added = draft.blocks[0]!.sets[2]!;
    expect(added).toMatchObject({ id: null, weight: 60, reps: 8, setType: 'NORMAL' });
    const repoDraft = toCompletedSessionDraft(draft, original);
    expect(repoDraft.startedAt).toBe(STARTED);
    expect(repoDraft.sets.map((s) => [s.exerciseId, s.id === null])).toEqual([
      [EX.bench, false],
      [EX.bench, false],
      [EX.bench, true],
      [EX.pullup, false],
    ]);
  });
});
