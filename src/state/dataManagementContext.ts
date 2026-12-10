import { createContext } from 'react';
import type { BackupExportOutcome } from '@/data/backupService';
import type { CsvExportOutcome } from '@/data/csvExportService';
import type { DeviceDataSummary } from '@/data/deviceDataSummary';
import type { ImportMode, ImportResult } from '@/data/importService';
import type { SettingsRepository } from '@/data/repositories/settingsRepository';
import type { CsvTarget } from '@/domain/backup/csv';
import type { ValidatedBackup } from '@/domain/backup/importValidation';
import type { IsoDateTime } from '@/domain/types';

/** S-16 설정·데이터 관리 화면이 쓰는 기능 (T9 2·3·5장). 앱은 runtime에서, 테스트는 테스트 DB로 만든다 */
export interface DataManagement {
  settings: SettingsRepository;
  /** JSON 내보내기 (T9 2장). 성공하면 `fp.lastBackupAt`을 기록한다 */
  exportBackup: () => Promise<BackupExportOutcome>;
  /** CSV 내보내기 (T9 6.1절). `fp.lastBackupAt`은 바꾸지 않는다 */
  exportCsv: (target: CsvTarget) => Promise<CsvExportOutcome>;
  /** 가져오기 2~6단계. DB를 바꾸지 않고, 실패하면 ImportError를 던진다 */
  prepareImport: (file: Pick<Blob, 'size' | 'text'>) => Promise<ValidatedBackup>;
  /** 가져오기 8단계와 데이터 쪽 마무리. 실패하면 ImportError를 던진다 */
  applyImport: (backup: ValidatedBackup, mode: ImportMode) => Promise<ImportResult>;
  /** `fp.lastBackupAt`. 없거나 형식이 틀리면 null */
  readLastBackupAt: () => IsoDateTime | null;
  readDeviceSummary: () => Promise<DeviceDataSummary>;
}

export const DataManagementContext = createContext<DataManagement | null>(null);
