/**
 * 기기 로컬 키-값 저장소(localStorage, 백업 제외).
 * fp.persistRequestedAt, fp.notiPermissionAskedAt 같은 "1회 제한" 기록에 쓴다.
 * 테스트에서는 createMemoryPrefs()로 바꾼다.
 */
export interface LocalPrefs {
  get(key: string): string | null;
  set(key: string, value: string): void;
}

/** localStorage를 쓸 수 없는 환경(사생활 보호 모드 등)에서는 읽기 null, 쓰기 무시. */
export function createLocalStoragePrefs(): LocalPrefs {
  return {
    get(key) {
      try {
        return globalThis.localStorage?.getItem(key) ?? null;
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        globalThis.localStorage?.setItem(key, value);
      } catch (error) {
        console.error('[prefs] 저장 실패', key, error);
      }
    },
  };
}

export function createMemoryPrefs(initial: Record<string, string> = {}): LocalPrefs {
  const store = new Map(Object.entries(initial));
  return {
    get: (key) => store.get(key) ?? null,
    set: (key, value) => {
      store.set(key, value);
    },
  };
}
