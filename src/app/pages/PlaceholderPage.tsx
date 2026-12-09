import type { ReactNode } from 'react';
import { useOwnScreen } from '../navigation/screenHandle';
import { useHeaderBack } from '../navigation/useBackNavigation';
import { PageHeader } from '../layout/PageHeader';

/** 화면 S-01~S-16 자리 표시. 각 화면 작업에서 실제 페이지로 바꾼다 */
export function PlaceholderPage({ children }: { children?: ReactNode }) {
  const own = useOwnScreen();
  const onBack = useHeaderBack();
  const screen = own?.handle.screen ?? '';
  const title = own?.handle.title ?? '';

  return (
    <>
      <PageHeader title={title} onBack={onBack} />
      <section data-screen={screen} className="px-4 py-6">
        <p className="text-sm text-muted-foreground">{screen} 화면 자리</p>
      </section>
      {children}
    </>
  );
}

/** 선택 모드 S-02가 부모 화면에 결과를 넘기는 통로 (IA 2.2절) */
export interface ExercisePickerContext {
  target: 'routine' | 'session';
  /** 선택한 순서대로 받은 운동 id. `false`로 끝나면(저장 실패) 선택 화면에 머문다 */
  onPick: (exerciseIds: string[]) => void | Promise<boolean>;
  /** 이미 들어 있어 고를 수 없는 운동 id (T3 3.2.2절 #3) */
  excludedIds?: readonly string[];
}
