// S-06 복제 진입 `?copyFrom=` (T5 7.1절)
import type { UUID } from '@/domain/types';

export const COPY_FROM_PARAM = 'copyFrom';

/** 루틴을 복제하는 S-06 경로. 저장하기 전까지는 아무것도 만들지 않는다 */
export function copyPath(routineId: UUID): string {
  return `/routines/new?${COPY_FROM_PARAM}=${encodeURIComponent(routineId)}`;
}
