// 테스트용 DB 하네스. 테스트마다 새 IDBFactory와 새 DB 이름을 써서 서로 영향이 없게 한다(LC 5.5절).
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import { FitnessDb, type FitnessDbOptions } from '../data/dexie/db';

export type TestDbOptions = Omit<FitnessDbOptions, 'name' | 'indexedDB' | 'IDBKeyRange'>;

export interface TestDbEnv {
  /** 이 환경의 DB 이름 */
  readonly name: string;
  /** 이 환경 전용 IndexedDB. 원시 연결이 필요할 때 쓴다. */
  readonly indexedDB: IDBFactory;
  /** 같은 이름·같은 IndexedDB로 DB를 연다. 버전·버전 선언을 바꿔 여러 번 열 수 있다(마이그레이션 테스트). */
  open(options?: TestDbOptions): FitnessDb;
  /** 이 환경에서 연 DB를 모두 닫는다. */
  close(): void;
}

let sequence = 0;

export function createTestDbEnv(): TestDbEnv {
  const indexedDB = new IDBFactory();
  const name = `fp-test-${++sequence}`;
  const opened: FitnessDb[] = [];

  return {
    name,
    indexedDB,
    open(options = {}) {
      const db = new FitnessDb({ ...options, name, indexedDB, IDBKeyRange });
      opened.push(db);
      return db;
    },
    close() {
      for (const db of opened) db.close();
    },
  };
}

/** 새 환경에서 현재 스키마로 DB 하나를 만든다. */
export function createTestDb(options?: TestDbOptions): FitnessDb {
  return createTestDbEnv().open(options);
}
