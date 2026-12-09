import { CopyIcon, EllipsisVerticalIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/ui/components/ui/dropdown-menu';
import { ROUTINE_MENU_TEXTS as T } from './routineEditorTexts';

/**
 * 루틴 `[...]` 메뉴 (T5 3.1절 #3, 7.1절). S-05 카드는 편집·복제·삭제, S-06 헤더는 복제·삭제(`onEdit` 없음).
 */
export function RoutineMoreMenu({
  label,
  onEdit,
  onCopy,
  onDelete,
}: {
  /** 트리거 접근성 이름 */
  label: string;
  onEdit?: () => void;
  onCopy: () => void;
  onDelete: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={label}
        className="flex touch-target shrink-0 items-center justify-center rounded-md"
      >
        <EllipsisVerticalIcon aria-hidden="true" className="size-6" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {onEdit && (
          <DropdownMenuItem onSelect={onEdit}>
            <PencilIcon aria-hidden="true" />
            {T.edit}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={onCopy}>
          <CopyIcon aria-hidden="true" />
          {T.copy}
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={onDelete}>
          <Trash2Icon aria-hidden="true" />
          {T.delete}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
