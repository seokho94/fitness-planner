import type { StoragePersistencePort } from '../types';

/**
 * navigator.storage(StorageManager) 감싸기(PI 4.7절, T9 5.4절).
 * API가 없으면 status는 'unsupported', requestPersist는 false, estimate는 null.
 * "설치당 1회 요청" 규칙은 도메인 함수 requestPersistOnce()가 맡는다.
 */
export function createWebStorage(
  getManager: () => StorageManager | undefined = () => navigator.storage,
): StoragePersistencePort {
  return {
    async status() {
      const manager = getManager();
      if (typeof manager?.persisted !== 'function') return 'unsupported';
      try {
        return (await manager.persisted()) ? 'persisted' : 'not-persisted';
      } catch (error) {
        console.error('[platform] 저장소 보존 상태 확인 실패', error);
        return 'unsupported';
      }
    },

    async requestPersist() {
      const manager = getManager();
      if (typeof manager?.persist !== 'function') return false;
      try {
        return await manager.persist();
      } catch (error) {
        console.error('[platform] 저장소 보존 요청 실패', error);
        return false;
      }
    },

    async estimate() {
      const manager = getManager();
      if (typeof manager?.estimate !== 'function') return null;
      try {
        const { usage, quota } = await manager.estimate();
        return { usageBytes: usage ?? 0, quotaBytes: quota ?? 0 };
      } catch (error) {
        console.error('[platform] 저장소 사용량 확인 실패', error);
        return null;
      }
    },
  };
}
