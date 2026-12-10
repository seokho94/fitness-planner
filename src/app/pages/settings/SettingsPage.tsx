import { TriangleAlertIcon } from 'lucide-react';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { backupReminder } from '@/domain/backup/lastBackup';
import { formatDate, formatTime } from '@/domain/format';
import type { IsoDateTime } from '@/domain/types';
import { useDataManagement } from '@/state/useDataManagement';
import { BusyButton, Card } from '@/ui/components/common';
import { PageHeader } from '../../layout/PageHeader';
import { AppInfoRow } from './AppInfoRow';
import { CsvExport } from './CsvExport';
import { ImportBackup } from './ImportBackup';
import { RestTimerSetting } from './RestTimerSetting';
import { reminderStaleText, SETTINGS_TEXTS as T } from './settingsTexts';
import { StorageSection } from './StorageSection';
import { ThemeSetting } from './ThemeSetting';
import { useBackupExport } from './useBackupExport';

/**
 * S-16 설정·데이터 관리 `/settings` (T9 5장). 탭 루트라 뒤로 버튼이 없다.
 * 운동 기록(휴식 기본값·읽기 전용 항목) → 화면(테마) → 데이터(백업·가져오기) → 저장소 → 앱 정보 순서로 쌓는다.
 */
export function SettingsPage() {
  const data = useDataManagement();
  const [lastBackupAt, setLastBackupAt] = useState<IsoDateTime | null>(() =>
    data.readLastBackupAt(),
  );
  const [hasRecords, setHasRecords] = useState(false);

  useEffect(() => {
    let active = true;
    data
      .readDeviceSummary()
      .then((summary) => {
        if (active) setHasRecords(summary.completedSessions + summary.bodyMeasurements > 0);
      })
      .catch((error: unknown) => console.error('[settings] 기기 데이터 건수 확인 실패', error));
    return () => {
      active = false;
    };
  }, [data]);

  const refreshLastBackup = useCallback(() => setLastBackupAt(data.readLastBackupAt()), [data]);
  const exporter = useBackupExport(refreshLastBackup);
  const reminder = backupReminder({ lastBackupAt, hasRecords, now: new Date() });

  return (
    <>
      <PageHeader title="설정" />
      <div data-screen="S-16" className="mx-auto flex w-full max-w-[720px] flex-col gap-4 px-4 pb-4">
        <Section title={T.workoutSection}>
          <RestTimerSetting settings={data.settings} />
          <ReadOnlyRow label={T.weightUnit} value={T.weightUnitValue} />
          <ReadOnlyRow label={T.weekStart} value={T.weekStartValue} />
        </Section>

        <Section title={T.displaySection}>
          <ThemeSetting />
        </Section>

        <Section title={T.dataSection}>
          <ReadOnlyRow
            label={T.lastBackup}
            value={
              lastBackupAt
                ? `${formatDate(lastBackupAt)} ${formatTime(lastBackupAt)}`
                : T.neverBackedUp
            }
          />
          {reminder && (
            <p
              role="status"
              className="flex items-start gap-2 rounded-md bg-warning-soft px-3 py-2 text-sm text-warning-soft-foreground"
            >
              <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              {reminder.kind === 'never' ? T.reminderNever : reminderStaleText(reminder.days)}
            </p>
          )}
          <BusyButton
            type="button"
            variant="secondary"
            className="w-full"
            busy={exporter.busy}
            onClick={() => void exporter.run()}
          >
            {T.exportJson}
          </BusyButton>
          <CsvExport />
          <ImportBackup onExported={refreshLastBackup} />
        </Section>

        <Section title={T.storageSection}>
          <StorageSection onExported={refreshLastBackup} />
        </Section>

        <div className="px-1 py-2">
          <AppInfoRow />
        </div>
      </div>
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="flex flex-col gap-3" aria-label={title} role="region">
      <h2 className="text-xs font-semibold tracking-wide text-muted-foreground">{title}</h2>
      {children}
    </Card>
  );
}

function ReadOnlyRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <span>{label}</span>
      <span className="text-muted-foreground">{value}</span>
    </div>
  );
}
