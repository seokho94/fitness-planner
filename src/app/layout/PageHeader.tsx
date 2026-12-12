import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';

interface PageHeaderProps {
  title: string;
  /** 없으면 뒤로 버튼을 그리지 않는다(탭 루트). 보통 useHeaderBack() 결과를 넘긴다 */
  onBack?: () => void;
  /** 왼쪽 자리를 뒤로 버튼 대신 채운다. 예: 수정 모드의 `취소` */
  leading?: ReactNode;
  /** 오른쪽 아이콘 액션. 최대 2개, 넘치면 더보기 메뉴로 묶는다 (IA 1.4절) */
  actions?: ReactNode;
}

/** 화면 맨 위 고정 헤더 (IA 1.4절). 상단 안전 영역만큼 내려 그린다 */
export function PageHeader({ title, onBack, leading, actions }: PageHeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b bg-background pt-(--fp-safe-top)">
      <div className="grid h-14 grid-cols-[3rem_1fr_auto] items-center px-1">
        <div>
          {leading}
          {!leading && onBack && (
            <button
              type="button"
              aria-label="뒤로"
              onClick={onBack}
              className="touch-target flex items-center justify-center rounded-md"
            >
              <ChevronLeft aria-hidden="true" className="size-6" />
            </button>
          )}
        </div>
        <h1 className="truncate text-center text-lg font-semibold">{title}</h1>
        <div className="flex min-w-12 justify-end gap-1">{actions}</div>
      </div>
    </header>
  );
}
