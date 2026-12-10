import { ChevronRightIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AppInfo } from '@/platform/types';
import { usePlatform } from '@/platform/usePlatform';
import { BottomSheet } from '@/ui/components/common';
import { OPEN_SOURCE_LICENSES, SETTINGS_TEXTS as T } from './settingsTexts';

/** 앱 정보 (T9 5.1절 #12). 버전은 appInfo 포트, 라이선스·기본 운동 데이터 출처(R-3)는 시트 하나로 보인다 */
export function AppInfoRow() {
  const { appInfo } = usePlatform();
  const [info, setInfo] = useState<AppInfo | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let active = true;
    appInfo
      .get()
      .then((next) => active && setInfo(next))
      .catch((error: unknown) => console.error('[settings] 앱 정보 읽기 실패', error));
    return () => {
      active = false;
    };
  }, [appInfo]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-11 items-center justify-between gap-2 text-left text-sm"
      >
        <span className="font-medium">{T.appInfo}</span>
        <span className="flex items-center gap-1 text-muted-foreground">
          {info && `v${info.version}`}
          <ChevronRightIcon aria-hidden="true" className="size-4" />
        </span>
      </button>
      <BottomSheet open={open} onOpenChange={setOpen} title={T.appInfo}>
        <div className="flex flex-col gap-4 pb-4 text-sm">
          {info && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              <dt className="text-muted-foreground">{T.appInfoVersion}</dt>
              <dd>{info.version}</dd>
              <dt className="text-muted-foreground">{T.appInfoBuild}</dt>
              <dd>{info.build}</dd>
            </dl>
          )}
          <section className="flex flex-col gap-1">
            <h3 className="font-medium">{T.licensesTitle}</h3>
            <ul className="flex flex-col gap-0.5">
              {OPEN_SOURCE_LICENSES.map((item) => (
                <li key={item.name} className="flex justify-between gap-2">
                  <span>{item.name}</span>
                  <span className="text-right text-muted-foreground">
                    {item.license}
                    {item.url && (
                      <>
                        <br />
                        {item.url}
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          </section>
          <section className="flex flex-col gap-1">
            <h3 className="font-medium">{T.dataSourceTitle}</h3>
            <p className="text-muted-foreground">{T.dataSourceBody}</p>
          </section>
        </div>
      </BottomSheet>
    </>
  );
}
