import { describe, expect, it } from 'vitest';
import {
  BODY_MEASUREMENT_MESSAGES,
  bodyMeasurementFormSchema,
  checkBodyMeasurementInput,
  type BodyMeasurementFormValues,
} from './bodyMeasurementForm';

const TODAY = '2026-10-07';
const schema = bodyMeasurementFormSchema(TODAY);

const valid: BodyMeasurementFormValues = {
  measuredOn: '2026-10-01',
  weightKg: 72.4,
  bodyFatPercent: 18.5,
  skeletalMuscleKg: 33.1,
  note: '',
};

/** 위반한 [필드, 규칙] 목록 */
function rules(values: Partial<BodyMeasurementFormValues>): Array<[string, string]> {
  return checkBodyMeasurementInput({ ...valid, ...values }, TODAY).map((i) => [i.path, i.rule]);
}

describe('체성분 폼 스키마 (T8 2.3절)', () => {
  it('정상 값은 통과하고 메모 앞뒤 공백을 지운다', () => {
    const result = schema.safeParse({ ...valid, note: '  공복, 아침 ' });

    expect(result.success).toBe(true);
    expect(result.data).toEqual({ ...valid, note: '공복, 아침' });
  });

  it('체지방량 필드는 결과에 없다 (T8 4.2절)', () => {
    const result = schema.parse({ ...valid, bodyFatMassKg: 13.4 });

    expect(result).not.toHaveProperty('bodyFatMassKg');
  });

  it('스키마 이슈에 규칙 번호와 문구를 담는다', () => {
    const result = schema.safeParse({
      ...valid,
      weightKg: 70,
      bodyFatPercent: 30,
      skeletalMuscleKg: 50,
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues).toEqual([
      expect.objectContaining({
        path: ['skeletalMuscleKg'],
        message: '체지방량(21.0 kg)과 골격근량의 합이 체중보다 커요. 값을 확인해 주세요',
        params: { rule: 'V-10' },
      }),
    ]);
  });

  describe('측정일 V-1·V-2·V-3', () => {
    it('비었거나 없는 날짜는 V-1', () => {
      expect(rules({ measuredOn: '' })).toEqual([['measuredOn', 'V-1']]);
      expect(rules({ measuredOn: '2026-02-30' })).toEqual([['measuredOn', 'V-1']]);
    });

    it('2000-01-01은 받고 1999-12-31은 V-3', () => {
      expect(rules({ measuredOn: '2000-01-01' })).toEqual([]);
      expect(rules({ measuredOn: '1999-12-31' })).toEqual([['measuredOn', 'V-3']]);
      expect(rules({ measuredOn: '0226-10-01' })).toEqual([['measuredOn', 'V-3']]);
    });

    it('오늘은 받고 내일은 V-2', () => {
      expect(rules({ measuredOn: TODAY })).toEqual([]);
      expect(rules({ measuredOn: '2026-10-08' })).toEqual([['measuredOn', 'V-2']]);
    });
  });

  describe('범위 V-5~V-8', () => {
    it('체중은 필수이고 20.0~300.0', () => {
      expect(rules({ weightKg: null })).toEqual([['weightKg', 'V-5']]);
      expect(rules({ weightKg: 7, skeletalMuscleKg: null })).toEqual([['weightKg', 'V-6']]);
      expect(rules({ weightKg: 300.1 })).toEqual([['weightKg', 'V-6']]);
      expect(rules({ weightKg: Number.NaN })).toEqual([['weightKg', 'V-6']]);
    });

    it('체지방률·골격근량은 비어 있어도 되고 범위를 검사한다', () => {
      expect(rules({ bodyFatPercent: null, skeletalMuscleKg: null })).toEqual([]);
      expect(rules({ bodyFatPercent: 80 })).toEqual([['bodyFatPercent', 'V-7']]);
      expect(rules({ bodyFatPercent: 0.9 })).toEqual([['bodyFatPercent', 'V-7']]);
      expect(rules({ skeletalMuscleKg: 3 })).toEqual([['skeletalMuscleKg', 'V-8']]);
      expect(rules({ skeletalMuscleKg: 100.1, weightKg: 150 })).toEqual([
        ['skeletalMuscleKg', 'V-8'],
      ]);
    });
  });

  describe('교차 검증 V-9·V-10', () => {
    it('골격근량이 체중보다 크면 V-9만 보고한다', () => {
      expect(rules({ weightKg: 50, bodyFatPercent: null, skeletalMuscleKg: 55 })).toEqual([
        ['skeletalMuscleKg', 'V-9'],
      ]);
      expect(rules({ weightKg: 50, bodyFatPercent: 20, skeletalMuscleKg: 55 })).toEqual([
        ['skeletalMuscleKg', 'V-9'],
      ]);
    });

    it('체중 70, 체지방률 30%, 골격근 50이면 V-10으로 거부한다', () => {
      // 70 × 30 / 100 = 21, 21 + 50 = 71 > 70
      expect(rules({ weightKg: 70, bodyFatPercent: 30, skeletalMuscleKg: 50 })).toEqual([
        ['skeletalMuscleKg', 'V-10'],
      ]);
      expect(
        schema.safeParse({ ...valid, weightKg: 70, bodyFatPercent: 30, skeletalMuscleKg: 50 })
          .success,
      ).toBe(false);
    });

    it('합이 체중과 같으면 통과한다 (계산 중 반올림 없음)', () => {
      // 60 × 50 / 100 = 30, 30 + 30 = 60
      expect(rules({ weightKg: 60, bodyFatPercent: 50, skeletalMuscleKg: 30 })).toEqual([]);
      expect(rules({ weightKg: 60, bodyFatPercent: 50, skeletalMuscleKg: 30.01 })).toEqual([
        ['skeletalMuscleKg', 'V-10'],
      ]);
    });

    it('V-10 문구에 체지방량을 소수 첫째 자리로 넣는다 (AC-BM-02-6)', () => {
      const [issue] = checkBodyMeasurementInput(
        { ...valid, weightKg: 60, bodyFatPercent: 50, skeletalMuscleKg: 35 },
        TODAY,
      );

      expect(issue.message).toBe(BODY_MEASUREMENT_MESSAGES.compositionOverWeight(30));
      expect(issue.message).toBe(
        '체지방량(30.0 kg)과 골격근량의 합이 체중보다 커요. 값을 확인해 주세요',
      );
    });

    it('체지방률이나 골격근량이 없으면 V-10을 검사하지 않는다', () => {
      expect(rules({ weightKg: 70, bodyFatPercent: null, skeletalMuscleKg: 69 })).toEqual([]);
      expect(rules({ weightKg: 70, bodyFatPercent: 75, skeletalMuscleKg: null })).toEqual([]);
    });
  });

  describe('자릿수 V-11a·V-11b', () => {
    it('체중·골격근량은 소수 둘째 자리까지, 셋째 자리는 V-11a', () => {
      expect(rules({ weightKg: 72.35, skeletalMuscleKg: 33.15 })).toEqual([]);
      expect(rules({ weightKg: 72.355 })).toEqual([['weightKg', 'V-11a']]);
      expect(rules({ skeletalMuscleKg: 33.155 })).toEqual([['skeletalMuscleKg', 'V-11a']]);
    });

    it('체지방률 15.25처럼 소수 둘째 자리는 V-11b로 거부한다', () => {
      expect(rules({ bodyFatPercent: 15.2 })).toEqual([]);
      expect(rules({ bodyFatPercent: 15.25 })).toEqual([['bodyFatPercent', 'V-11b']]);
      expect(schema.safeParse({ ...valid, bodyFatPercent: 15.25 }).success).toBe(false);
    });
  });

  it('메모는 공백을 지운 뒤 200자까지 (V-12)', () => {
    expect(rules({ note: `  ${'가'.repeat(200)}  ` })).toEqual([]);
    expect(rules({ note: '가'.repeat(201) })).toEqual([['note', 'V-12']]);
  });
});
