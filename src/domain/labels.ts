// 코드값의 화면 표시 이름 (T3 2.1절). 화면은 이 표를 거쳐서만 표시 이름을 쓴다.
import type { Equipment, MuscleGroup, TrackingType } from './enums';

export const MUSCLE_LABELS: Record<MuscleGroup, string> = {
  CHEST: '가슴',
  BACK: '등',
  SHOULDERS: '어깨',
  BICEPS: '이두',
  TRICEPS: '삼두',
  FOREARMS: '전완',
  ABS: '복근',
  QUADRICEPS: '대퇴사두',
  HAMSTRINGS: '햄스트링',
  GLUTES: '둔근',
  CALVES: '종아리',
  FULL_BODY: '전신',
  CARDIO: '유산소',
};

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  BARBELL: '바벨',
  DUMBBELL: '덤벨',
  MACHINE: '머신',
  CABLE: '케이블',
  KETTLEBELL: '케틀벨',
  BODYWEIGHT: '맨몸',
  BAND: '밴드',
  OTHER: '기타',
};

export const TRACKING_TYPE_LABELS: Record<TrackingType, string> = {
  WEIGHT_REPS: '중량 × 횟수',
  REPS_ONLY: '횟수만',
  DURATION: '시간',
};

/** 목록 보조 줄에 붙이는 짧은 표시. 기본값 `WEIGHT_REPS`는 표시하지 않는다 */
export const TRACKING_TYPE_SHORT_LABELS: Record<TrackingType, string | null> = {
  WEIGHT_REPS: null,
  REPS_ONLY: '횟수만',
  DURATION: '시간',
};
