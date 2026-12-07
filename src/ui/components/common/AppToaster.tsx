import { Toaster } from '@/ui/components/ui/sonner';
import { useTheme } from '@/ui/theme/useTheme';
import { MAX_TOASTS } from './notify';

/** 앱에 한 번 둔다. notify.*로 띄운 토스트가 여기에 그려진다 (IA 3.5절). */
export function AppToaster() {
  const { applied } = useTheme();
  return (
    <Toaster theme={applied} position="bottom-center" visibleToasts={MAX_TOASTS} />
  );
}
