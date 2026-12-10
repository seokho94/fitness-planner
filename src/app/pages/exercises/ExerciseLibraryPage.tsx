import { PlusIcon } from 'lucide-react';
import { Link, useOutletContext } from 'react-router-dom';
import { PageHeader } from '../../layout/PageHeader';
import { useOverlay } from '../../navigation/overlayStack';
import { useHeaderBack } from '../../navigation/useBackNavigation';
import type { ExercisePickerContext } from '../PlaceholderPage';
import { ExerciseLibrary } from './ExerciseLibrary';

/** S-02 둘러보기 `/exercises`. 헤더 `[+]`로 S-04 운동 추가에 간다(T3 3.2.1절 #1) */
export function ExerciseLibraryPage() {
  const onBack = useHeaderBack();
  return (
    <section data-screen="S-02">
      <PageHeader
        title="운동 라이브러리"
        onBack={onBack}
        actions={
          <Link
            to="/exercises/new"
            aria-label="운동 추가"
            className="touch-target flex items-center justify-center rounded-md"
          >
            <PlusIcon aria-hidden="true" className="size-6" />
          </Link>
        }
      />
      <ExerciseLibrary mode="browse" />
    </section>
  );
}

/** 선택 모드 S-02. 부모 화면(S-06, S-08) 위를 전체 화면 레이어로 덮는다(IA 2.2절) */
export function ExercisePickerRoute() {
  const { onPick, excludedIds } = useOutletContext<ExercisePickerContext>();
  const onBack = useHeaderBack();
  // 오버레이 스택의 맨 아래 층(IA 2.4절). ESC·Android 뒤로로 닫으면 선택을 버리고 부모 화면으로 돌아간다.
  useOverlay(true, () => onBack?.());

  return (
    <div data-screen="S-02" className="fixed inset-0 z-40 overflow-y-auto bg-background">
      <div className="mx-auto flex min-h-full w-full flex-col md:max-w-[640px] lg:max-w-[720px]">
        <PageHeader title="운동 선택" onBack={onBack} />
        <ExerciseLibrary
          mode="select"
          excludedIds={excludedIds}
          onConfirm={async (exerciseIds) => {
            if ((await onPick(exerciseIds)) === false) return;
            onBack?.();
          }}
        />
      </div>
    </div>
  );
}
