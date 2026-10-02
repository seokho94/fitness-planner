import type { Platform } from '@/platform/types';
import type { LocalPrefs } from './localPrefs';

/** 자동 보존 요청 기록(T9 5.2절 표, UTC ISO 문자열) */
export const PERSIST_REQUESTED_AT_KEY = 'fp.persistRequestedAt';

/**
 * 저장소 보존 자동 요청. 설치당 1회(T9 5.4절, LC 2장 5단계).
 *
 * 1. 보존 API가 없으면('unsupported') 아무것도 하지 않는다.
 * 2. 이미 보존 중이면 끝.
 * 3. fp.persistRequestedAt이 없으면 시각을 기록하고 requestPersist()를 한 번 부른다.
 *
 * 부트는 결과를 기다리지 않는다. 어떤 경우에도 reject하지 않는다(PI P-3).
 */
export async function requestPersistOnce(
  platform: Platform,
  prefs: LocalPrefs,
  now: () => Date = () => new Date(),
): Promise<void> {
  try {
    if (prefs.get(PERSIST_REQUESTED_AT_KEY)) return;

    const status = await platform.storage.status();
    if (status === 'unsupported' || status === 'persisted') return;

    // 결과를 기다리는 사이 다시 불려도 중복 요청하지 않도록 먼저 기록한다.
    if (prefs.get(PERSIST_REQUESTED_AT_KEY)) return;
    prefs.set(PERSIST_REQUESTED_AT_KEY, now().toISOString());
    await platform.storage.requestPersist();
  } catch (error) {
    console.error('[persist] 저장소 보존 요청 실패', error);
  }
}
