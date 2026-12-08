import { describe, expect, it } from 'vitest';
import { MUSCLE_GROUPS } from '@/domain/enums';
import type { Exercise } from '@/domain/types';
import {
  filterExercises,
  noResultsDescription,
  normalizedParams,
  readFilter,
  toSearch,
  withEquipments,
  withMuscles,
  withoutFilter,
} from './exerciseFilter';

const params = (search: string) => new URLSearchParams(search);

function exercise(overrides: Partial<Exercise>): Exercise {
  return {
    id: 'id',
    name: '운동',
    primaryMuscle: 'CHEST',
    secondaryMuscles: [],
    equipment: 'BARBELL',
    trackingType: 'WEIGHT_REPS',
    isCustom: false,
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    deletedAt: null,
    ...overrides,
  };
}

describe('readFilter (T3 4.4·5.4절)', () => {
  it('모르는 값·소문자를 버리고 중복을 지워 표 순서로 정렬한다', () => {
    expect(readFilter(params('muscle=BACK,LEGS,chest,CHEST,BACK')).muscles).toEqual([
      'CHEST',
      'BACK',
    ]);
    expect(readFilter(params('equipment=CARDIO_MACHINE,CABLE,BARBELL')).equipments).toEqual([
      'BARBELL',
      'CABLE',
    ]);
  });

  it('빈 값·파라미터 없음·전체 선택은 빈 배열(전체)', () => {
    expect(readFilter(params('muscle=')).muscles).toEqual([]);
    expect(readFilter(params('')).equipments).toEqual([]);
    expect(readFilter(params(`muscle=${MUSCLE_GROUPS.join(',')}`)).muscles).toEqual([]);
  });
});

describe('normalizedParams', () => {
  it('고칠 것이 없으면 null', () => {
    expect(normalizedParams(params('muscle=CHEST,BACK&equipment=DUMBBELL'))).toBeNull();
    expect(normalizedParams(params('q=abc'))).toBeNull();
  });

  it('잘못된 값을 고치고 다른 파라미터는 둔다', () => {
    const next = normalizedParams(params('muscle=BACK,LEGS,CHEST&q=프레스&equipment=FOO'));
    expect(next && toSearch(next)).toBe(`?muscle=CHEST,BACK&q=${encodeURIComponent('프레스')}`);
  });

  it('muscle= 처럼 빈 값은 파라미터를 지운다', () => {
    const next = normalizedParams(params('muscle='));
    expect(next && toSearch(next)).toBe('');
  });
});

describe('파라미터 쓰기', () => {
  it('쉼표를 그대로 둔 검색 문자열을 만든다', () => {
    expect(toSearch(withMuscles(params(''), ['BACK', 'CHEST']))).toBe('?muscle=CHEST,BACK');
  });

  it('모두 고르면 파라미터를 지운다', () => {
    expect(toSearch(withMuscles(params('muscle=CHEST'), [...MUSCLE_GROUPS]))).toBe('');
  });

  it('장비를 바꿔도 부위는 그대로 둔다', () => {
    expect(toSearch(withEquipments(params('muscle=CHEST'), ['DUMBBELL']))).toBe(
      '?muscle=CHEST&equipment=DUMBBELL',
    );
  });

  it('필터 초기화는 muscle·equipment·q를 모두 지운다', () => {
    expect(toSearch(withoutFilter(params('muscle=CHEST&equipment=BARBELL&q=a')))).toBe('');
  });
});

describe('filterExercises (T3 2.3절)', () => {
  const list = [
    exercise({ id: '1', name: '바벨 벤치프레스', primaryMuscle: 'CHEST', secondaryMuscles: ['TRICEPS'] }),
    exercise({ id: '2', name: '덤벨 플라이', primaryMuscle: 'CHEST', equipment: 'DUMBBELL' }),
    exercise({ id: '3', name: '랫풀다운', primaryMuscle: 'BACK', equipment: 'CABLE' }),
    exercise({ id: '4', name: '케이블 푸시다운', primaryMuscle: 'TRICEPS', equipment: 'CABLE' }),
  ];
  const ids = (result: Exercise[]) => result.map((e) => e.id);

  it('부위끼리 OR, 주 부위만 본다', () => {
    expect(ids(filterExercises(list, { muscles: ['CHEST', 'BACK'], equipments: [], q: '' }))).toEqual(
      ['1', '2', '3'],
    );
    expect(ids(filterExercises(list, { muscles: ['TRICEPS'], equipments: [], q: '' }))).toEqual([
      '4',
    ]);
  });

  it('부위와 장비는 AND, 검색어는 공백·대소문자를 무시한다', () => {
    expect(
      ids(filterExercises(list, { muscles: ['CHEST'], equipments: ['DUMBBELL'], q: '' })),
    ).toEqual(['2']);
    expect(ids(filterExercises(list, { muscles: [], equipments: [], q: '벤치 프레스' }))).toEqual([
      '1',
    ]);
  });
});

describe('noResultsDescription (T3 5.3.2절)', () => {
  it('부위 / 장비 / 검색어 순서로 적는다', () => {
    expect(noResultsDescription({ muscles: ['CHEST'], equipments: ['KETTLEBELL'], q: '' })).toBe(
      '가슴 / 케틀벨 조건을 바꿔 보세요',
    );
    expect(noResultsDescription({ muscles: ['CHEST', 'BACK'], equipments: [], q: '로우' })).toBe(
      "가슴, 등 / '로우' 조건을 바꿔 보세요",
    );
  });

  it('조건 표기가 30자를 넘으면 줄인다', () => {
    expect(
      noResultsDescription({
        muscles: ['QUADRICEPS', 'HAMSTRINGS', 'GLUTES', 'CALVES'],
        equipments: ['BARBELL', 'DUMBBELL', 'MACHINE'],
        q: '',
      }),
    ).toBe('선택한 조건을 바꿔 보세요');
  });
});
