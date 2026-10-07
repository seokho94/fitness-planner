import { CircleAlertIcon } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/ui/components/ui/alert-dialog';
import { Button } from '@/ui/components/ui/button';
import { BusyButton } from './Loading';

export interface ConfirmDialogProps {
  open: boolean;
  /** 취소 버튼, ESC, Android 뒤로, onConfirm 성공 시 false. 배경 탭으로는 닫히지 않는다 */
  onOpenChange: (open: boolean) => void;
  /** 질문형 제목. 예: "세션을 삭제할까요?" */
  title: string;
  /** 결과 설명. 무엇이 얼마나 사라지는지 구체적으로 */
  description?: string;
  /** 동작 이름(동사). 예: "삭제", "버리기" */
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'default' | 'destructive';
  /** 확인 시 실행할 작업. 성공하면 닫고, 실패하면 오류를 보이고 다이얼로그를 유지한다 */
  onConfirm: () => Promise<void> | void;
  /** onConfirm 실패 시 문구 */
  errorMessage?: string;
  /** 설명 아래 보조 영역. 예: 가져오기 덮어쓰기의 "먼저 현재 데이터 내보내기" (IA 5.4절) */
  children?: ReactNode;
}

const DEFAULT_ERROR = '작업을 완료하지 못했어요. 다시 시도해 주세요.';

/**
 * 확인 다이얼로그 (IA 3.3절). 언제 쓰는지는 5.4절.
 * 열리면 tone='destructive'는 취소 버튼, 아니면 확인 버튼에 포커스한다.
 */
export function ConfirmDialog(props: ConfirmDialogProps) {
  const [pending, setPending] = useState(false);
  const handleOpenChange = (next: boolean) => {
    // 실행 중에는 ESC·뒤로로 닫히지 않는다(이중 실행 방지).
    if (!next && pending) return;
    props.onOpenChange(next);
  };
  return (
    <AlertDialog open={props.open} onOpenChange={handleOpenChange}>
      {props.open && (
        // 닫힐 때 내용이 사라지므로, 다시 열면 오류 상태가 초기화된다.
        <ConfirmDialogBody {...props} pending={pending} setPending={setPending} />
      )}
    </AlertDialog>
  );
}

function ConfirmDialogBody({
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = '취소',
  tone = 'default',
  onConfirm,
  errorMessage = DEFAULT_ERROR,
  children,
  pending,
  setPending,
}: ConfirmDialogProps & { pending: boolean; setPending: (pending: boolean) => void }) {
  const [failed, setFailed] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);

  const confirm = async () => {
    if (pending) return;
    setPending(true);
    try {
      await onConfirm();
      setPending(false);
      onOpenChange(false);
    } catch (error) {
      // 기술 정보는 화면에 보이지 않고 콘솔에 남긴다(IA 5.5절).
      console.error(error);
      setPending(false);
      setFailed(true);
    }
  };

  return (
    <AlertDialogContent
      aria-busy={pending || undefined}
      {...(description ? {} : { 'aria-describedby': undefined })}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        (tone === 'destructive' ? cancelRef : confirmRef).current?.focus();
      }}
      onEscapeKeyDown={(event) => {
        if (pending) event.preventDefault();
      }}
    >
      <AlertDialogHeader>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        {description && <AlertDialogDescription>{description}</AlertDialogDescription>}
      </AlertDialogHeader>
      {failed && (
        <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
          <CircleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {errorMessage}
        </p>
      )}
      {children}
      <AlertDialogFooter>
        <Button
          ref={cancelRef}
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => onOpenChange(false)}
        >
          {cancelLabel}
        </Button>
        <BusyButton
          ref={confirmRef}
          type="button"
          variant={tone === 'destructive' ? 'destructive' : 'default'}
          busy={pending}
          onClick={confirm}
        >
          {failed ? '다시 시도' : confirmLabel}
        </BusyButton>
      </AlertDialogFooter>
    </AlertDialogContent>
  );
}
