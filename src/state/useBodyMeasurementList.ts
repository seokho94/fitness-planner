import { useLiveQuery } from 'dexie-react-hooks';
import { useCallback, useState } from 'react';
import type { BodyMeasurement } from '@/domain/types';
import { useRepositories } from './useRepositories';

export type BodyMeasurementListResult =
  | { status: 'loading' }
  | { status: 'error' }
  /** 살아 있는 기록 전체, `measuredOn` 오름차순 */
  | { status: 'ready'; measurements: BodyMeasurement[] };

const LOADING: BodyMeasurementListResult = { status: 'loading' };

/**
 * S-14 체성분 기록 (T8 5.1절). 기간은 화면이 나눈다: `전체` 시작일과 "다른 기간에는 기록 있음"(변형 C)을
 * 알려면 전체가 필요하다. 하루 1건이라 몇 년치여도 수천 건을 넘지 않는다.
 */
export function useBodyMeasurementList(): { result: BodyMeasurementListResult; retry: () => void } {
  const { bodyMeasurements } = useRepositories();
  const [attempt, setAttempt] = useState(0);
  const result = useLiveQuery(
    async (): Promise<BodyMeasurementListResult> => {
      try {
        return { status: 'ready', measurements: await bodyMeasurements.list() };
      } catch (error) {
        console.error('[body] 측정 기록 조회 실패', error);
        return { status: 'error' };
      }
    },
    [bodyMeasurements, attempt],
    LOADING,
  );
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { result, retry };
}
