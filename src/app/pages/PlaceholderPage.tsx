import { useCallback, useMemo, type ReactNode } from 'react';
import { Outlet, useOutletContext } from 'react-router-dom';
import { useOverlay } from '../navigation/overlayStack';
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
  onPick: (exerciseIds: string[]) => void;
}

/**
 * 선택 모드 S-02를 자식 라우트로 품는 부모(S-06 루틴 편집, S-08 운동 세션).
 * 부모가 언마운트되지 않으므로 편집 중인 폼 상태가 유지된다.
 */
export function PickerHostPage({ target }: { target: ExercisePickerContext['target'] }) {
  const onPick = useCallback((exerciseIds: string[]) => {
    // 화면 작업(S-06, S-08)에서 폼·세션에 운동을 추가한다.
    void exerciseIds;
  }, []);
  const context = useMemo<ExercisePickerContext>(() => ({ target, onPick }), [target, onPick]);

  return (
    <PlaceholderPage>
      <Outlet context={context} />
    </PlaceholderPage>
  );
}

/** 선택 모드 S-02. 부모 화면 위를 전체 화면 레이어로 덮는다 */
export function ExercisePickerRoute() {
  const { target, onPick } = useOutletContext<ExercisePickerContext>();
  const onBack = useHeaderBack();
  // 오버레이 스택의 맨 아래 층(IA 2.4절). ESC·Android 뒤로로 닫으면 부모 화면으로 돌아간다.
  useOverlay(true, () => onBack?.());

  return (
    <div data-screen="S-02" className="fixed inset-0 z-40 overflow-y-auto bg-background">
      <div className="mx-auto w-full md:max-w-[640px] lg:max-w-[720px]">
        <PageHeader title="운동 선택" onBack={onBack} />
        <section className="px-4 py-6">
          <p className="text-sm text-muted-foreground">
            S-02 선택 모드({target === 'routine' ? '루틴' : '세션'}) 화면 자리
          </p>
          <button
            type="button"
            className="touch-target-lg mt-6 w-full rounded-md bg-primary font-semibold text-primary-foreground"
            onClick={() => {
              onPick([]);
              onBack?.();
            }}
          >
            0개 추가
          </button>
        </section>
      </div>
    </div>
  );
}
