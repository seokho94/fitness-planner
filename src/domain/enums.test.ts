import { describe, expect, it } from 'vitest';
import {
  EQUIPMENTS,
  MUSCLE_GROUPS,
  SESSION_STATUSES,
  SET_TYPES,
  TRACKING_TYPES,
  WEIGHT_UNITS,
} from './enums';

describe('열거값 (T1 1.4절)', () => {
  it('MuscleGroup은 13개이고 문서 순서를 따른다', () => {
    expect(MUSCLE_GROUPS).toHaveLength(13);
    expect(MUSCLE_GROUPS).toEqual([
      'CHEST',
      'BACK',
      'SHOULDERS',
      'BICEPS',
      'TRICEPS',
      'FOREARMS',
      'ABS',
      'QUADRICEPS',
      'HAMSTRINGS',
      'GLUTES',
      'CALVES',
      'FULL_BODY',
      'CARDIO',
    ]);
  });

  it('Equipment는 8개이고 문서 순서를 따른다', () => {
    expect(EQUIPMENTS).toHaveLength(8);
    expect(EQUIPMENTS).toEqual([
      'BARBELL',
      'DUMBBELL',
      'MACHINE',
      'CABLE',
      'KETTLEBELL',
      'BODYWEIGHT',
      'BAND',
      'OTHER',
    ]);
  });

  it('TrackingType은 3개이고 문서 순서를 따른다', () => {
    expect(TRACKING_TYPES).toEqual(['WEIGHT_REPS', 'REPS_ONLY', 'DURATION']);
  });

  it('SessionStatus는 2개이고 문서 순서를 따른다', () => {
    expect(SESSION_STATUSES).toEqual(['IN_PROGRESS', 'COMPLETED']);
  });

  it('SetType은 2개이고 문서 순서를 따른다', () => {
    expect(SET_TYPES).toEqual(['NORMAL', 'WARMUP']);
  });

  it('WeightUnit은 KG 하나다', () => {
    expect(WEIGHT_UNITS).toEqual(['KG']);
  });
});
