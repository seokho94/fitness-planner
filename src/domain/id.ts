import { v7 } from 'uuid';
import type { UUID } from './types';

/** 새 엔티티 id. RFC 9562 UUID v7, 소문자 (T1 1.1절). 같은 ms 안에서도 생성 순서대로 정렬된다. */
export function newId(): UUID {
  return v7();
}
