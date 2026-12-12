type ConflictHandler = (error: unknown) => boolean;

/** 지금 그려진 `SessionConflictHost`의 처리기 */
let hostHandler: ConflictHandler | null = null;

/** `SessionConflictHost`가 자기 처리기를 등록한다. 돌려준 함수로 해제한다 */
export function registerConflictHandler(handler: ConflictHandler): () => void {
  hostHandler = handler;
  return () => {
    if (hostHandler === handler) hostHandler = null;
  };
}

/**
 * `SessionConflictHost`로 IA 5.7절 처리. 충돌 오류가 아니거나 자리가 없으면 false.
 * 호출한 화면이 이미 사라진 경우(S-08에서 세션을 취소하고 홈에서 누른 `실행 취소`)에 쓴다.
 */
export function handleSessionConflict(error: unknown): boolean {
  return hostHandler?.(error) ?? false;
}
