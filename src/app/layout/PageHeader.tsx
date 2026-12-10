import { useEffect, useState, type ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import { cn } from '@/ui/lib/utils';

interface PageHeaderProps {
  title: string;
  /** 없으면 뒤로 버튼을 그리지 않는다(탭 루트). 보통 useHeaderBack() 결과를 넘긴다 */
  onBack?: () => void;
  /** 왼쪽 자리를 뒤로 버튼 대신 채운다. 예: 수정 모드의 `취소` */
  leading?: ReactNode;
  /** 오른쪽 아이콘 액션. 최대 2개, 넘치면 더보기 메뉴로 묶는다 (IA 1.4절) */
  actions?: ReactNode;
}

/** 스크롤이 내려가면 true. 헤더 아래 구분선을 그때만 보인다 */
function useScrolled() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 0);
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  return scrolled;
}

/**
 * 화면 맨 위 고정 헤더 (IA 1.4절). 상단 안전 영역만큼 내려 그린다.
 * 뒤로 버튼·leading이 없는 탭 루트는 왼쪽 정렬 큰 제목, 하위 화면은 가운데 제목이다.
 */
export function PageHeader({ title, onBack, leading, actions }: PageHeaderProps) {
  const scrolled = useScrolled();
  const isRoot = !onBack && !leading;

  return (
    <header
      className={cn(
        'sticky top-0 z-20 border-b bg-background pt-(--fp-safe-top)',
        scrolled ? 'border-border' : 'border-transparent',
      )}
    >
      <div
        className={cn(
          'grid h-14 items-center px-1',
          isRoot ? 'grid-cols-[1fr_auto] pl-5' : 'grid-cols-[3rem_1fr_auto]',
        )}
      >
        {!isRoot && (
          <div>
            {leading}
            {!leading && onBack && (
              <button
                type="button"
                aria-label="뒤로"
                onClick={onBack}
                className="flex touch-target items-center justify-center rounded-xl"
              >
                <ChevronLeft aria-hidden="true" className="size-6" />
              </button>
            )}
          </div>
        )}
        <h1
          className={cn(
            'truncate',
            isRoot ? 'text-xl font-bold' : 'text-center text-lg font-semibold',
          )}
        >
          {title}
        </h1>
        <div className="flex min-w-12 justify-end gap-1">{actions}</div>
      </div>
    </header>
  );
}
