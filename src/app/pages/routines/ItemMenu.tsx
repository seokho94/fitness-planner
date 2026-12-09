import { EllipsisIcon } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/ui/components/ui/button';
import { cn } from '@/ui/lib/utils';
import { useOverlay } from '../../navigation/overlayStack';

export interface ItemMenuAction {
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  destructive?: boolean;
}

/**
 * 운동 항목 `[...]` 메뉴 (T5 4.1절 #4). 바깥을 누르거나 ESC로 닫는다.
 * 열면 첫 활성 항목에 포커스하고 ↑/↓로 항목 사이를 옮긴다.
 */
export function ItemMenu({
  label,
  actions,
  trigger,
  triggerLabel = `${label} 메뉴`,
}: {
  label: string;
  actions: ItemMenuAction[];
  /** 메뉴 버튼 안 내용. 없으면 `...` 아이콘 */
  trigger?: ReactNode;
  /** 메뉴 버튼의 접근성 이름. `trigger`에 글자가 있으면 그 글자를 한 단어로 담아야 한다(WCAG 2.5.3) */
  triggerLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const close = (restoreFocus: boolean) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  };
  useOverlay(open, () => close(true));

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus();
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  const moveFocus = (direction: 1 | -1) => {
    const items = [
      ...(menuRef.current?.querySelectorAll<HTMLButtonElement>(
        '[role="menuitem"]:not(:disabled)',
      ) ?? []),
    ];
    if (items.length === 0) return;
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    items[(current + direction + items.length) % items.length]?.focus();
  };

  return (
    <div ref={rootRef} className="relative">
      <Button
        ref={triggerRef}
        type="button"
        variant="ghost"
        size="icon"
        aria-label={triggerLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        {trigger ?? <EllipsisIcon aria-hidden="true" />}
      </Button>
      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={`${label} 메뉴`}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              moveFocus(event.key === 'ArrowDown' ? 1 : -1);
            } else if (event.key === 'Tab') {
              close(false);
            }
          }}
          className="absolute top-full right-0 z-30 mt-1 flex min-w-36 flex-col rounded-md border bg-popover p-1 text-popover-foreground shadow-md"
        >
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              role="menuitem"
              disabled={action.disabled}
              onClick={() => {
                close(true);
                action.onSelect();
              }}
              className={cn(
                'touch-target rounded-sm px-3 text-left text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50',
                action.destructive && 'text-destructive',
              )}
            >
              {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
