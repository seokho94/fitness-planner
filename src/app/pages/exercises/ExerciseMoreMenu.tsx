import { EllipsisVerticalIcon, PencilIcon, Trash2Icon } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/ui/components/ui/dropdown-menu';

/** 사용자 정의 운동 헤더 `[...]` 메뉴 (T3 7.1절, 7.4.1절 #1). `onEdit`이 없으면 `삭제`만 둔다 */
export function ExerciseMoreMenu({
  onEdit,
  onDelete,
}: {
  onEdit?: () => void;
  onDelete: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label="더보기"
        className="flex touch-target items-center justify-center rounded-md"
      >
        <EllipsisVerticalIcon aria-hidden="true" className="size-6" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {onEdit && (
          <DropdownMenuItem onSelect={onEdit}>
            <PencilIcon aria-hidden="true" />
            편집
          </DropdownMenuItem>
        )}
        <DropdownMenuItem variant="destructive" onSelect={onDelete}>
          <Trash2Icon aria-hidden="true" />
          삭제
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
