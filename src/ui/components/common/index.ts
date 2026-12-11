// 공통 컴포넌트 (IA 3장)와 공통 UX 도구 (IA 5.4·5.5·5.8절)
export { AppToaster } from './AppToaster';
export { BottomSheet, type BottomSheetProps } from './BottomSheet';
export { ConfirmDialog, type ConfirmDialogProps } from './ConfirmDialog';
export { DurationInput, type DurationInputProps } from './DurationInput';
export {
  EMPTY_STATE_ERROR_TITLE,
  EmptyState,
  type EmptyStateAction,
  type EmptyStateProps,
  type EmptyStateVariant,
} from './EmptyState';
export {
  FilterChipGroup,
  type FilterChipGroupProps,
  type FilterChipOption,
} from './FilterChipGroup';
export { BusyButton, LoadingRegion, type LoadingRegionProps } from './Loading';
export {
  MAX_TOASTS,
  RETRY_LABEL,
  TOAST_DURATION_MS,
  UNDO_LABEL,
  notify,
  type NotifyOptions,
  type ToastAction,
} from './notify';
export { NumberStepper, type NumberStepperProps } from './NumberStepper';
export {
  OPEN_SETTINGS_LABEL,
  SAVE_FAILURE_MESSAGES,
  classifySaveError,
  isQuotaExceededError,
  notifySaveFailure,
  runSave,
  type SaveFailureKind,
  type SaveFailureOptions,
  type SaveResult,
} from './saveFailure';
export { DURATION_PRESETS, NUMBER_STEPPER_PRESETS } from './stepper';
export { LOADING_DELAY_MS, LOADING_MIN_VISIBLE_MS, useDelayedFlag } from './useDelayedFlag';
export { Card, type CardProps } from './Card';
export { ListRow, type ListRowProps } from './ListRow';
export { ExerciseThumb, type ExerciseThumbProps } from './ExerciseThumb';
export {
  ExerciseMotion,
  MOTION_INTERVAL_MS,
  REDUCED_MOTION_QUERY,
  type ExerciseMotionProps,
} from './ExerciseMotion';
export { ExerciseMediaFallback, type ExerciseMediaSubject } from './ExerciseMediaFallback';
export { ProgressRing, type ProgressRingProps } from './ProgressRing';
export { MuscleMap, type MuscleMapProps, type MuscleRole } from './MuscleMap';
