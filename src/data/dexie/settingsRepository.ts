// Settings 저장소 (T1 2.8절, LC 2.2절 2단계)
import { DEFAULT_SETTINGS, RANGES, SETTINGS_ID } from '../../domain/constants';
import { SettingsValidationError } from '../../domain/errors';
import { SettingsSchema } from '../../domain/schemas';
import type { Settings } from '../../domain/types';
import type { SettingsChanges, SettingsRepository } from '../repositories/settingsRepository';
import type { FitnessDb } from './db';
import { EntityStore, type RepositoryDeps } from './entityStore';

export class DexieSettingsRepository implements SettingsRepository {
  private readonly db: FitnessDb;
  private readonly store: EntityStore<Settings>;

  constructor(db: FitnessDb, deps: RepositoryDeps = {}) {
    this.db = db;
    this.store = new EntityStore(db.settings, deps);
  }

  ensure(): Promise<Settings> {
    // 여러 탭이 동시에 첫 실행돼도 1건만 들어가도록 읽기와 넣기를 한 트랜잭션에서 한다(LC 2.2절).
    return this.db.transaction('rw', this.db.settings, () => this.getOrCreate());
  }

  get(): Promise<Settings | undefined> {
    return this.db.settings.get(SETTINGS_ID);
  }

  async update(changes: SettingsChanges): Promise<Settings> {
    validateChanges(changes);
    return this.db.transaction('rw', this.db.settings, async () => {
      const current = await this.getOrCreate();
      const next = this.store.applyChanges(current, changes);
      if (!SettingsSchema.safeParse(next).success) throw new SettingsValidationError();
      await this.db.settings.put(next);
      return next;
    });
  }

  private async getOrCreate(): Promise<Settings> {
    const existing = await this.db.settings.get(SETTINGS_ID);
    if (existing) return existing;
    return this.store.create({ ...DEFAULT_SETTINGS }, SETTINGS_ID);
  }
}

function validateChanges(changes: SettingsChanges): void {
  const { defaultRestSec } = changes;
  if (defaultRestSec === undefined) return;
  const { min, max } = RANGES.defaultRestSec;
  if (!Number.isInteger(defaultRestSec) || defaultRestSec < min || defaultRestSec > max) {
    throw new SettingsValidationError(`휴식 시간은 ${min}~${max}초 사이로 정해 주세요.`);
  }
}
