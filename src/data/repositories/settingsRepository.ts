import type { Settings } from '../../domain/types';

/** 바꿀 수 있는 Settings 필드 (T1 2.8절) */
export type SettingsChanges = Partial<
  Pick<Settings, 'defaultRestSec' | 'weightUnit' | 'weekStartsOn'>
>;

/** 레코드가 하나뿐인 Settings 저장소. id는 `SETTINGS_ID` 고정이다(T1 2.8절). */
export interface SettingsRepository {
  /** 하나의 rw 트랜잭션에서 읽고 없으면 기본값으로 만든다 (LC 2.2절 2단계) */
  ensure(): Promise<Settings>;
  /** 없으면 `undefined` */
  get(): Promise<Settings | undefined>;
  /** 바꾼 뒤의 Settings를 돌려준다. 범위 밖이면 `SettingsValidationError` */
  update(changes: SettingsChanges): Promise<Settings>;
}
