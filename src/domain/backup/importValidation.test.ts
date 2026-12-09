import { describe, expect, it, vi } from 'vitest';
import brokenReference from './__fixtures__/broken-reference.json';
import notJsonText from './__fixtures__/not-json.json?raw';
import recordErrors from './__fixtures__/record-errors.json';
import twoInProgress from './__fixtures__/two-in-progress.json';
import validV1 from './__fixtures__/valid-v1.json';
import versionTooNew from './__fixtures__/version-too-new.json';
import wrongFormat from './__fixtures__/wrong-format.json';
import {
  ImportError,
  importErrorCopyText,
  importErrorMessage,
  importErrorView,
  type ImportIssue,
} from './importErrors';
import {
  checkImportFileSize,
  validateBackupText,
  validateBackupValue,
  type BackupValidationOptions,
} from './importValidation';
import { BACKUP_TABLE_NAMES, type BackupTableName } from './schema';

const BENCH_ID = '0192a000-0000-7000-8000-000000000001';

const OPTIONS: BackupValidationOptions = {
  currentVersion: 1,
  seedExercises: [{ id: BENCH_ID, trackingType: 'WEIGHT_REPS' }],
};

type Row = Record<string, unknown>;
/** 테스트에서 레코드 필드를 자유롭게 고치도록 data 레코드를 느슨하게 둔다 */
type Backup = Omit<typeof validV1, 'data'> & { data: Record<BackupTableName, Row[]> };

function clone<T>(value: T): T {
  return structuredClone(value);
}

/** 예시 파일을 고친 사본. counts는 배열 길이에 맞춘다 */
function edited(edit: (file: Backup) => void): Backup {
  const file = clone(validV1) as Backup;
  edit(file);
  for (const name of BACKUP_TABLE_NAMES) file.counts[name] = file.data[name].length;
  return file;
}

function errorOf(run: () => unknown): ImportError {
  try {
    run();
  } catch (error) {
    if (error instanceof ImportError) return error;
    throw error;
  }
  throw new Error('ImportError가 나지 않았어요');
}

const validate = (value: unknown, options = OPTIONS) => validateBackupValue(value, options);
const messages = (issues: readonly ImportIssue[]) => issues.map((issue) => issue.message);

describe('validateBackupValue — 통과', () => {
  it('T9 2.3절 예시 파일은 통과하고 counts·미리보기를 돌려준다', () => {
    const result = validate(clone(validV1));

    expect(result.schemaVersion).toBe(1);
    expect(result.exportedAt).toBe('2026-09-24T12:10:00.000Z');
    expect(result.counts).toEqual(validV1.counts);
    expect(result.data).toEqual(validV1.data);
    expect(result.preview).toEqual({
      completedSessions: 1,
      completedSets: 2,
      routines: 1,
      bodyMeasurements: 1,
    });
  });

  it('레코드의 알 수 없는 필드와 알 수 없는 최상위 키는 무시한다', () => {
    const file = { ...clone(validV1), extra: true } as Record<string, unknown>;
    (file.data as Backup['data']).routines[0] = {
      ...validV1.data.routines[0]!,
      color: 'red',
    } as never;

    const result = validate(file);

    expect(result.data.routines[0]).not.toHaveProperty('color');
  });

  it('세트의 운동이 파일에 없어도 앱 시드에 있으면 통과한다', () => {
    const file = edited((f) => {
      f.data.exercises = f.data.exercises.filter((e) => e.id !== BENCH_ID);
    });

    expect(() => validate(file)).not.toThrow();
  });

  it('settings가 빈 배열이어도 통과한다(쓰기 때 기본값을 만든다)', () => {
    const file = edited((f) => {
      f.data.settings = [];
    });

    expect(validate(file).data.settings).toEqual([]);
  });
});

describe('2~5단계: 크기·파싱·봉투·버전', () => {
  it('AC-IO02-17: 50 MB를 넘으면 FILE_TOO_LARGE', () => {
    expect(() => checkImportFileSize(50 * 1024 * 1024)).not.toThrow();
    const error = errorOf(() => checkImportFileSize(51 * 1024 * 1024));
    expect(error.code).toBe('FILE_TOO_LARGE');
    expect(importErrorMessage(error)).toBe('파일이 너무 커요(최대 50 MB).');
  });

  it('AC-IO02-2: JSON이 아니면 NOT_JSON이고 "이 앱의 백업 파일이 아니에요"', () => {
    const error = errorOf(() => validateBackupText(notJsonText, OPTIONS));

    expect(error.code).toBe('NOT_JSON');
    const view = importErrorView(error);
    expect(view.message).toContain('이 앱의 백업 파일이 아니에요');
    expect(view.unchangedText).toBe('기존 데이터는 바뀌지 않았어요.');
    expect(view.actions).toEqual(['pickAnother', 'close']);
  });

  it.each([
    ['format이 다름', wrongFormat],
    ['format이 없음', { ...clone(validV1), format: undefined }],
    ['객체가 아님', [1, 2, 3]],
    ['data가 없음', { ...clone(validV1), data: undefined }],
  ])('AC-IO02-3: %s → NOT_BACKUP, AC-IO02-2와 같은 문구', (_, value) => {
    const error = errorOf(() => validate(clone(value)));

    expect(error.code).toBe('NOT_BACKUP');
    expect(importErrorMessage(error)).toBe(importErrorMessage(new ImportError('NOT_JSON')));
  });

  it('AC-IO02-4: schemaVersion 2 → VERSION_TOO_NEW, 파일 버전 2 / 이 앱 버전 1, 레코드 검증을 하지 않는다', () => {
    // 레코드 오류가 있어도 버전에서 먼저 멈춘다
    const file = { ...clone(versionTooNew), data: { exercises: 'broken' } };

    const error = errorOf(() => validate(file));

    expect(error.code).toBe('VERSION_TOO_NEW');
    expect(error.issues).toEqual([]);
    expect(error.fileVersion).toBe(2);
    expect(error.appVersion).toBe(1);
    const view = importErrorView(error);
    expect(view.message).toContain('더 새로운 앱에서 만든 파일이에요');
    expect(view.message).toContain('파일 버전 2 / 이 앱 버전 1');
    expect(view.actions).toEqual(['close']);
  });

  it.each([
    ['"1"(문자열)', '1'],
    ['0', 0],
    ['1.5', 1.5],
    ['없음', undefined],
  ])('AC-IO02-5: schemaVersion %s → VERSION_INVALID', (_, schemaVersion) => {
    const error = errorOf(() => validate({ ...clone(validV1), schemaVersion }));

    expect(error.code).toBe('VERSION_INVALID');
    expect(importErrorMessage(error)).toBe('파일의 버전 정보가 올바르지 않아요.');
  });

  it('낮은 버전 파일은 마이그레이션을 차례로 적용한 뒤 검증한다', () => {
    const v2Options = {
      ...OPTIONS,
      currentVersion: 3,
      migrations: {
        1: (data: Record<string, unknown>) => ({ ...data, step1: true }),
        2: (data: Record<string, unknown>) => {
          expect(data.step1).toBe(true);
          return data;
        },
      },
    };

    const result = validate({ ...clone(validV1), schemaVersion: 1 }, v2Options);

    expect(result.schemaVersion).toBe(1);
  });

  it.each([
    ['변환이 없음', {}],
    [
      '변환이 예외를 던짐',
      {
        1: () => {
          throw new Error('boom');
        },
      },
    ],
  ])('마이그레이션 실패(%s) → MIGRATION_FAILED', (_, migrations) => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const error = errorOf(() =>
      validate(clone(validV1), { ...OPTIONS, currentVersion: 2, migrations }),
    );

    expect(error.code).toBe('MIGRATION_FAILED');
    expect(importErrorView(error).actions).toEqual(['copy', 'close']);
    vi.restoreAllMocks();
  });
});

describe('6-1단계: 레코드 검증 (RECORD_INVALID)', () => {
  /** 레코드 4,210개: 운동 2, 루틴 1, 루틴 운동 2, 주간 계획 1, 세션 1, 체성분 20, 설정 1, 세트 4,182 */
  function bigFile(): Backup {
    return edited((f) => {
      const [bench] = f.data.workoutSets;
      f.data.workoutSets = Array.from({ length: 4182 }, (_, i) => ({
        ...bench!,
        id: `01997a20-0000-7000-8000-${i.toString(16).padStart(12, '0')}`,
        setOrder: i,
      }));
      const [measurement] = f.data.bodyMeasurements;
      f.data.bodyMeasurements = Array.from({ length: 20 }, (_, i) => ({
        ...measurement!,
        id: `01997f31-0000-7000-8000-${i.toString(16).padStart(12, '0')}`,
        measuredOn: `2026-08-${String(i + 1).padStart(2, '0')}`,
      }));
      f.data.workoutSets[811]!.weight = 1500;
      delete (f.data.workoutSets[1032] as Partial<(typeof f.data.workoutSets)[number]>).reps;
      f.data.bodyMeasurements[11]!.measuredOn = '2026/09/23';
    });
  }

  it('AC-IO02-6: 레코드 4,210개 중 3개 오류 → 테이블별 3줄, 결과를 돌려주지 않는다', () => {
    const error = errorOf(() => validate(bigFile()));

    expect(error.code).toBe('RECORD_INVALID');
    expect(error.totalRecords).toBe(4210);
    expect(error.invalidRecords).toBe(3);
    const view = importErrorView(error);
    expect(view.message).toBe('레코드 4,210개 중 3개에 오류가 있어요.');
    expect(view.groups).toEqual([
      {
        table: 'workoutSets',
        title: '세트 (workoutSets)',
        lines: ['- 812번째: 중량은 1000 이하여야 해요', '- 1,033번째: 횟수 값이 필요해요'],
      },
      {
        table: 'bodyMeasurements',
        title: '체성분 (bodyMeasurements)',
        lines: ['- 12번째: 측정일 형식이 올바르지 않아요'],
      },
    ]);
    expect(view.hiddenCount).toBe(0);
    expect(view.actions).toEqual(['copy', 'close']);
  });

  it('AC-IO02-7: 오류 내용 복사 텍스트는 머리말과 3줄(테이블·인덱스·id·필드)이다', () => {
    const error = errorOf(() => validate(bigFile()));

    const lines = importErrorCopyText(error).split('\n');

    expect(lines[0]).toBe(
      '[가져오기 오류] RECORD_INVALID  schemaVersion=1  exportedAt=2026-09-24T12:10:00.000Z',
    );
    expect(lines).toHaveLength(4);
    expect(lines[1]).toMatch(
      /^workoutSets\[811\] id=01997a20-0000-7000-8000-00000000032b weight: /,
    );
    expect(lines[2]).toMatch(/^workoutSets\[1032\] id=01997a20-0000-7000-8000-000000000408 reps: /);
    expect(lines[3]).toMatch(
      /^bodyMeasurements\[11\] id=01997f31-0000-7000-8000-00000000000b measuredOn: /,
    );
  });

  it('범위 오류 고정 파일(record-errors.json)은 RECORD_INVALID', () => {
    const error = errorOf(() => validate(clone(recordErrors)));

    expect(error.code).toBe('RECORD_INVALID');
    expect(messages(error.issues)).toEqual(['중량은 1000 이하여야 해요']);
  });

  it('AC-IO02-19: 체지방량 + 골격근량 > 체중이면 refine 문구', () => {
    const file = edited((f) => {
      Object.assign(f.data.bodyMeasurements[0]!, {
        weightKg: 60,
        bodyFatPercent: 50,
        skeletalMuscleKg: 35,
      });
    });

    const error = errorOf(() => validate(file));

    expect(error.code).toBe('RECORD_INVALID');
    expect(importErrorView(error).groups[0]!.lines).toEqual([
      '- 1번째: 체지방량과 골격근량의 합이 체중보다 커요',
    ]);
  });

  it('AC-IO02-21: 미완료 세트의 reps 0 → 횟수 too_small 문구', () => {
    const file = edited((f) => {
      Object.assign(f.data.workoutSets[2]!, { durationSec: null, reps: 0 });
    });

    const error = errorOf(() => validate(file));

    expect(error.code).toBe('RECORD_INVALID');
    expect(error.issues[0]).toMatchObject({ table: 'workoutSets', index: 2, path: 'reps' });
    expect(error.issues[0]!.message).toBe('횟수는 1 이상이어야 해요');
  });

  it('열거값 오류는 값을 함께 보인다', () => {
    const file = edited((f) => {
      f.data.exercises[1]!.primaryMuscle = 'LEGS';
    });

    const error = errorOf(() => validate(file));

    expect(messages(error.issues)).toEqual(['주 부위 값(LEGS)을 알 수 없어요']);
  });

  it('테이블 목록이 없으면 "{테이블} 목록이 없어요"', () => {
    const file = clone(validV1) as { data: Partial<Backup['data']> };
    delete file.data.weeklyPlans;

    const error = errorOf(() => validate(file));

    expect(error.code).toBe('RECORD_INVALID');
    expect(importErrorView(error).groups).toEqual([
      {
        table: 'weeklyPlans',
        title: '주간 계획 (weeklyPlans)',
        lines: ['- 주간 계획 목록이 없어요'],
      },
    ]);
  });

  it('오류는 최대 1,000건까지 모으고 화면에는 20건과 나머지 수를 보인다', () => {
    const file = edited((f) => {
      const [bench] = f.data.workoutSets;
      f.data.workoutSets = Array.from({ length: 1200 }, (_, i) => ({
        ...bench!,
        id: `01997a20-0000-7000-8000-${i.toString(16).padStart(12, '0')}`,
        weight: 2000,
      }));
    });

    const error = errorOf(() => validate(file));

    expect(error.invalidRecords).toBe(1200);
    expect(error.issues).toHaveLength(1000);
    const view = importErrorView(error);
    expect(view.groups[0]!.lines).toHaveLength(20);
    expect(view.hiddenCount).toBe(980);
  });
});

describe('6-2단계: 파일 내부 규칙 (INTEGRITY)', () => {
  it('AC-IO02-8: 세트의 exerciseId가 파일과 시드 어디에도 없으면 "연결된 운동을 찾을 수 없어요"', () => {
    const error = errorOf(() => validate(clone(brokenReference)));

    expect(error.code).toBe('INTEGRITY');
    expect(importErrorMessage(error)).toBe('파일 안 데이터가 서로 맞지 않아요.');
    expect(error.issues).toHaveLength(1);
    expect(error.issues[0]).toMatchObject({ table: 'workoutSets', index: 0, path: 'exerciseId' });
    expect(error.issues[0]!.message).toContain('연결된 운동을 찾을 수 없어요');
  });

  it('AC-IO02-9: 살아 있는 IN_PROGRESS 세션이 2개면 "진행 중 세션이 2개 이상이에요"', () => {
    const error = errorOf(() => validate(clone(twoInProgress)));

    expect(error.code).toBe('INTEGRITY');
    expect(messages(error.issues)).toEqual(['진행 중 세션이 2개 이상이에요']);
  });

  it('soft delete된 IN_PROGRESS 세션은 세지 않는다', () => {
    const file = clone(twoInProgress);
    file.data.workoutSessions[2]!.deletedAt = '2026-09-22T11:00:00.000Z' as never;
    file.data.workoutSessions[2]!.updatedAt = '2026-09-22T11:00:00.000Z';

    expect(() => validate(file)).not.toThrow();
  });

  it('AC-IO02-10: DURATION 운동 세트에 weight 20 → "시간 기록 운동에는 중량을 넣을 수 없어요"', () => {
    const file = edited((f) => {
      f.data.workoutSets[1]!.weight = 20 as never;
    });

    const error = errorOf(() => validate(file));

    expect(error.code).toBe('INTEGRITY');
    expect(messages(error.issues)).toEqual(['시간 기록 운동에는 중량을 넣을 수 없어요']);
  });

  it('AC-IO02-20: 같은 루틴에 같은 exerciseId가 살아 있는 항목 2개 → "같은 루틴에 같은 운동이 2번 들어 있어요"', () => {
    const file = edited((f) => {
      f.data.routineExercises.push({
        ...f.data.routineExercises[0]!,
        id: '01990a1d-1a30-7e66-a043-7d8e9fab0005',
        orderIndex: 2,
      });
    });

    const error = errorOf(() => validate(file));

    expect(error.code).toBe('INTEGRITY');
    expect(error.issues).toEqual([
      expect.objectContaining({
        table: 'routineExercises',
        index: 2,
        message: '같은 루틴에 같은 운동이 2번 들어 있어요',
      }),
    ]);
  });

  it('soft delete된 루틴 항목과는 중복으로 보지 않는다', () => {
    const file = edited((f) => {
      f.data.routineExercises.push({
        ...f.data.routineExercises[0]!,
        id: '01990a1d-1a30-7e66-a043-7d8e9fab0005',
        deletedAt: '2026-09-01T11:00:00.000Z' as never,
      });
    });

    expect(() => validate(file)).not.toThrow();
  });

  it.each<[string, (f: Backup) => void, string]>([
    ['id 중복', (f) => f.data.routines.push(clone(f.data.routines[0]!)), 'id가 중복돼요'],
    [
      '루틴 참조',
      (f) => {
        f.data.weeklyPlans[0]!.routineId = '01990000-0000-7000-8000-000000000999';
      },
      '연결된 루틴을 찾을 수 없어요 (01990000-0000-7000-8000-000000000999)',
    ],
    [
      '세션 참조',
      (f) => {
        f.data.workoutSets[0]!.sessionId = '01990000-0000-7000-8000-000000000999';
      },
      '연결된 세션을 찾을 수 없어요 (01990000-0000-7000-8000-000000000999)',
    ],
    [
      '루틴 항목 목표 필드',
      (f) => {
        f.data.routineExercises[1]!.targetWeight = 10 as never;
      },
      '시간 기록 운동에는 목표 중량을 넣을 수 없어요',
    ],
    [
      '요일 중복',
      (f) =>
        f.data.weeklyPlans.push({
          ...f.data.weeklyPlans[0]!,
          id: '01990a1e-0000-7f77-b154-8e9fabc10006',
        }),
      '같은 요일에 루틴이 2개 배정돼 있어요',
    ],
    [
      '측정일 중복',
      (f) =>
        f.data.bodyMeasurements.push({
          ...f.data.bodyMeasurements[0]!,
          id: '01997f31-0000-7ecc-86a9-def016540011',
        }),
      '같은 날짜 측정 기록이 2개예요',
    ],
    [
      '운동 이름 중복(대소문자·공백 무시)',
      (f) => {
        f.data.exercises[1]!.name = '바벨벤치 프레스';
      },
      '같은 이름의 운동이 2개예요',
    ],
    [
      '설정 2개',
      (f) =>
        f.data.settings.push({
          ...f.data.settings[0]!,
          id: '0192a000-0000-7000-8000-0000000000ff',
        }),
      '설정이 2개 이상이에요',
    ],
    [
      '설정 id가 SETTINGS_ID가 아님',
      (f) => {
        f.data.settings[0]!.id = '0192a000-0000-7000-8000-0000000000ff';
      },
      '설정 id가 앱과 달라요',
    ],
  ])('%s', (_, edit, message) => {
    const error = errorOf(() => validate(edited(edit)));

    expect(error.code).toBe('INTEGRITY');
    expect(messages(error.issues)).toEqual([message]);
  });

  it('counts가 배열 길이와 다르면 "파일이 잘렸거나 손상됐어요"', () => {
    const file = clone(validV1);
    file.counts.workoutSets = 4;

    const error = errorOf(() => validate(file));

    expect(error.code).toBe('INTEGRITY');
    expect(importErrorView(error).groups).toEqual([
      {
        table: 'workoutSets',
        title: '세트 (workoutSets)',
        lines: ['- 파일이 잘렸거나 손상됐어요'],
      },
    ]);
  });

  it('세트가 참조하는 운동이 없으면 trackingType 규칙은 건너뛴다', () => {
    const file = edited((f) => {
      f.data.workoutSets[1]!.exerciseId = '01990000-0000-7000-8000-000000000999';
      f.data.workoutSets[1]!.weight = 20 as never;
    });

    const error = errorOf(() => validate(file));

    expect(messages(error.issues)).toEqual([
      '연결된 운동을 찾을 수 없어요 (01990000-0000-7000-8000-000000000999)',
    ]);
  });
});
