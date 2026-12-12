import { CircleAlertIcon, XIcon } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import { Button } from '@/ui/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/ui/components/ui/dialog';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@/ui/components/ui/drawer';
import { cn } from '@/ui/lib/utils';
import { MD_UP_QUERY, useMediaQuery } from '@/ui/lib/useMediaQuery';

export interface BottomSheetProps {
  /** 열림 여부(제어 컴포넌트) */
  open: boolean;
  /** 드래그·배경 탭·ESC·뒤로·닫기(X)로 닫을 때 false */
  onOpenChange: (open: boolean) => void;
  /** 시트 제목. 스크린리더 이름 */
  title: string;
  description?: string;
  children?: ReactNode;
  /** 하단 버튼 영역. busy 동안 안의 버튼은 모두 비활성(fieldset disabled) */
  footer?: ReactNode;
  /** 드래그·배경 탭·ESC·뒤로 버튼으로 닫을 수 있는지 */
  dismissible?: boolean;
  /** 처리 중. 닫기 수단과 footer 버튼을 막는다 */
  busy?: boolean;
  /** 본문 위 인라인 오류 문구. 시트는 닫지 않는다 */
  error?: string;
  className?: string;
  /** 닫힌 뒤 포커스를 돌려줄 때. `preventDefault()`하면 연 요소로 돌려주지 않는다 */
  onCloseAutoFocus?: (event: Event) => void;
}

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * 바텀시트 (IA 3.2절). md 미만은 Drawer(vaul, 아래에서 올라옴), md 이상은 Dialog(가운데).
 * 열리면 포커스를 안으로 옮겨 가두고, 닫히면 연 요소로 돌려준다(Radix).
 */
export function BottomSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  dismissible = true,
  busy = false,
  error,
  className,
  onCloseAutoFocus,
}: BottomSheetProps) {
  const isDesktop = useMediaQuery(MD_UP_QUERY);
  const canClose = dismissible && !busy;
  const contentRef = useRef<HTMLDivElement>(null);

  const handleOpenChange = (next: boolean) => {
    if (!next && !canClose) return;
    onOpenChange(next);
  };
  const blockIfLocked = (event: Event) => {
    if (!canClose) event.preventDefault();
  };
  // 설명이 없으면 Radix 경고를 끄려고 aria-describedby를 비운다.
  const describedBy = description ? {} : { 'aria-describedby': undefined };

  const body = (
    <>
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md bg-destructive-soft px-3 py-2 text-sm text-destructive-soft-foreground"
        >
          <CircleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {children}
    </>
  );
  const footerContent = footer && (
    <fieldset disabled={busy} className="contents">
      {footer}
    </fieldset>
  );

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          {...describedBy}
          aria-busy={busy || undefined}
          showCloseButton={dismissible}
          closeDisabled={busy}
          onEscapeKeyDown={blockIfLocked}
          onInteractOutside={blockIfLocked}
          onCloseAutoFocus={onCloseAutoFocus}
          className={cn('max-h-[85svh] grid-rows-[auto_1fr_auto]', className)}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          <div className="flex min-h-0 flex-col gap-3 overflow-y-auto">{body}</div>
          {footerContent && <DialogFooter>{footerContent}</DialogFooter>}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Drawer open={open} onOpenChange={handleOpenChange} dismissible={canClose}>
      <DrawerContent
        ref={contentRef}
        {...describedBy}
        aria-busy={busy || undefined}
        onEscapeKeyDown={blockIfLocked}
        onCloseAutoFocus={onCloseAutoFocus}
        onOpenAutoFocus={(event) => {
          // 포커스를 시트 안 첫 조작 요소로 옮긴다(IA 5.6절). vaul 설정과 무관하게 직접 옮긴다.
          event.preventDefault();
          const target = contentRef.current?.querySelector<HTMLElement>(FOCUSABLE);
          (target ?? contentRef.current)?.focus();
        }}
        className={className}
      >
        <DrawerHeader className="relative pr-14">
          <DrawerTitle>{title}</DrawerTitle>
          {description && <DrawerDescription>{description}</DrawerDescription>}
          {dismissible && (
            <DrawerClose asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={busy}
                className="absolute top-2 right-2"
              >
                <XIcon />
                <span className="sr-only">닫기</span>
              </Button>
            </DrawerClose>
          )}
        </DrawerHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4">{body}</div>
        {footerContent && <DrawerFooter>{footerContent}</DrawerFooter>}
      </DrawerContent>
    </Drawer>
  );
}
