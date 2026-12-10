import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FitnessDb } from '@/data/dexie/db';
import { DexieSettingsRepository } from '@/data/dexie/settingsRepository';
import { seedExercises } from '@/data/seed/exerciseSeed';
import { CSV_BOM } from '@/domain/backup/csv';
import notJsonText from '@/domain/backup/__fixtures__/not-json.json?raw';
import recordErrors from '@/domain/backup/__fixtures__/record-errors.json';
import validV1 from '@/domain/backup/__fixtures__/valid-v1.json';
import versionTooNew from '@/domain/backup/__fixtures__/version-too-new.json';
import { ImportError } from '@/domain/backup/importErrors';
import { LAST_BACKUP_AT_KEY } from '@/domain/backup/lastBackup';
import { createMemoryPrefs, type LocalPrefs } from '@/domain/platform/localPrefs';
import { createFakePlatform, type FakePlatformOptions } from '@/platform/fake';
import type { DataManagement } from '@/state/dataManagementContext';
import type { AppRepositories } from '@/state/repositoriesContext';
import { useRestTimerStore } from '@/state/restTimerStore';
import { TEST_NOW } from '@/test/clock';
import { createTestDb } from '@/test/db';
import { AppToaster, notify } from '@/ui/components/common';
import {
  resetThemeControllerForTest,
  startThemeController,
  THEME_STORAGE_KEY,
} from '@/ui/theme/themeController';
import { createTestDataManagement, createTestRepositories, renderAt } from '../../testUtils';
import { REST_SAVE_DEBOUNCE_MS } from './RestTimerSetting';

const DAY_MS = 24 * 60 * 60 * 1000;
const SEED = seedExercises();
const BENCH = '바벨 벤치프레스';
const benchId = SEED.find((e) => e.name === BENCH)!.id;

let systemDark = false;

/** 다크 모드 쿼리는 systemDark를, 폭 쿼리는 모바일(false)을 돌려준다 */
function mockMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string): MediaQueryList => ({
      matches: query.includes('prefers-color-scheme: dark') ? systemDark : false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(TEST_NOW) });
  systemDark = false;
  localStorage.clear();
  document.documentElement.classList.remove('dark');
  resetThemeControllerForTest();
  mockMatchMedia();
});

afterEach(() => {
  act(() => notify.dismiss());
  vi.useRealTimers();
  vi.restoreAllMocks();
  resetThemeControllerForTest();
  Reflect.deleteProperty(window, 'matchMedia');
  localStorage.clear();
  document.documentElement.classList.remove('dark');
  useRestTimerStore.getState().reset();
});

interface SetupOptions {
  platform?: FakePlatformOptions;
  prefs?: Record<string, string>;
  dataManagement?: Partial<DataManagement>;
  before?: (repos: AppRepositories, db: FitnessDb) => Promise<void>;
}

async function setup(options: SetupOptions = {}) {
  const db = createTestDb();
  const repos = createTestRepositories(db);
  const platform = createFakePlatform(options.platform);
  const prefs: LocalPrefs = createMemoryPrefs(options.prefs);
  const dataManagement = createTestDataManagement(db, platform, prefs, options.dataManagement);
  // 부트 2단계처럼 Settings를 먼저 만든다
  await new DexieSettingsRepository(db).ensure();
  await options.before?.(repos, db);
  render(<AppToaster />);
  const view = renderAt(['/settings'], { repositories: repos, platform, dataManagement });
  await screen.findByRole('spinbutton', { name: '휴식 타이머 기본값' });
  await waitFor(() =>
    expect(screen.getByRole('spinbutton', { name: '휴식 타이머 기본값' })).toBeEnabled(),
  );
  return { ...view, db, prefs };
}

const restInput = () => screen.getByRole('spinbutton', { name: '휴식 타이머 기본값' });
const restPlus = () => screen.getByRole('button', { name: '휴식 타이머 기본값 15초 늘리기' });
const restMinus = () => screen.getByRole('button', { name: '휴식 타이머 기본값 15초 줄이기' });
const chip = (name: string) => screen.getByRole('radio', { name });
const savedRest = async (db: FitnessDb) =>
  (await new DexieSettingsRepository(db).get())?.defaultRestSec;

async function addCompletedSession(repos: AppRepositories, db: FitnessDb) {
  await db.exercises.bulkPut(SEED.filter((e) => e.name === BENCH));
  const session = await repos.sessions.start({ routineId: null });
  await repos.sessions.addExercises(session.id, [benchId]);
  const { sets } = (await repos.sessions.getDetail(session.id))!;
  await repos.sets.update(sets[0]!.id, { weight: 60, reps: 10 });
  await repos.sets.complete(sets[0]!.id);
  await repos.sessions.finish(session.id);
}

function jsonFile(value: unknown, name = 'fitness-planner-backup-20260924-211000.json'): File {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  return new File([text], name, { type: 'application/json' });
}

describe('S-16 설정 항목 (T9 5.1·5.2절, 7.3절)', () => {
  it('AC-ST-1: 첫 실행이면 01:30, 90초 칩, kg, 월요일, 아직 백업하지 않았어요가 보인다', async () => {
    await setup();

    expect(restInput()).toHaveValue('01:30');
    expect(chip('90초')).toHaveAttribute('aria-checked', 'true');
    expect(chip('60초')).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('kg')).toBeInTheDocument();
    expect(screen.getByText('월요일')).toBeInTheDocument();
    expect(screen.getByText('아직 백업하지 않았어요')).toBeInTheDocument();
    // 탭 루트라 뒤로 버튼이 없다
    expect(screen.queryByRole('button', { name: '뒤로' })).not.toBeInTheDocument();
  });

  it('AC-ST-2: +를 누르면 01:45가 되고 1초 뒤 저장되며 토스트가 뜬다', async () => {
    const { db } = await setup();

    fireEvent.click(restPlus());
    expect(restInput()).toHaveValue('01:45');
    expect(chip('90초')).toHaveAttribute('aria-checked', 'false');
    // 디바운스 전에는 저장하지 않는다
    expect(await savedRest(db)).toBe(90);

    expect(await screen.findByText('휴식 시간을 01:45로 바꿨어요')).toBeInTheDocument();
    expect(await savedRest(db)).toBe(105);
  });

  it('여러 번 바꾸면 마지막 값 한 번만 저장한다', async () => {
    const { db } = await setup();
    const update = vi.spyOn(DexieSettingsRepository.prototype, 'update');

    fireEvent.click(restPlus());
    fireEvent.click(restPlus());
    fireEvent.click(chip('3분'));

    expect(await screen.findByText('휴식 시간을 03:00으로 바꿨어요')).toBeInTheDocument();
    expect(update).toHaveBeenCalledTimes(1);
    expect(await savedRest(db)).toBe(180);
  });

  it('AC-ST-3: 10초에서는 -가 비활성이고, +를 누르면 15초가 된다', async () => {
    await setup({
      before: (_, db) =>
        new DexieSettingsRepository(db).update({ defaultRestSec: 10 }).then(() => undefined),
    });

    expect(restInput()).toHaveValue('00:10');
    expect(restMinus()).toBeDisabled();
    fireEvent.click(restPlus());
    expect(restInput()).toHaveValue('00:15');
  });

  it('AC-ST-4: 600초에서 700을 직접 입력하면 10:00으로 잘리고 +가 비활성이다', async () => {
    await setup({
      before: (_, db) =>
        new DexieSettingsRepository(db).update({ defaultRestSec: 600 }).then(() => undefined),
    });

    fireEvent.change(restInput(), { target: { value: '700' } });
    fireEvent.blur(restInput());

    expect(restInput()).toHaveValue('10:00');
    expect(restPlus()).toBeDisabled();
  });

  it('저장에 실패하면 이전 값으로 되돌리고 [다시 시도] 토스트를 띄운다 (IA 5.5절)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { db } = await setup();
    vi.spyOn(DexieSettingsRepository.prototype, 'update').mockRejectedValueOnce(new Error('boom'));

    fireEvent.click(chip('2분'));
    expect(restInput()).toHaveValue('02:00');

    expect(await screen.findByText('저장하지 못했어요')).toBeInTheDocument();
    await waitFor(() => expect(restInput()).toHaveValue('01:30'));
    expect(await savedRest(db)).toBe(90);

    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(await screen.findByText('휴식 시간을 02:00으로 바꿨어요')).toBeInTheDocument();
    expect(restInput()).toHaveValue('02:00');
    expect(await savedRest(db)).toBe(120);
  });

  it('Settings를 읽지 못하면 메모리 기본값 01:30을 보이고, 저장도 실패하면 01:30으로 되돌린다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(DexieSettingsRepository.prototype, 'get').mockRejectedValue(new Error('read failed'));
    vi.spyOn(DexieSettingsRepository.prototype, 'update').mockRejectedValue(
      new Error('write failed'),
    );
    await setup();

    expect(restInput()).toHaveValue('01:30');
    fireEvent.click(restPlus());

    expect(await screen.findByText('저장하지 못했어요')).toBeInTheDocument();
    await waitFor(() => expect(restInput()).toHaveValue('01:30'));
  });

  it('화면을 떠나면 기다리던 값을 바로 저장한다', async () => {
    const { db, router } = await setup();

    fireEvent.click(chip('60초'));
    await act(() => router.navigate('/'));

    await waitFor(async () => expect(await savedRest(db)).toBe(60));
  });

  it(
    'AC-ST-5: 기본값을 120초로 바꾸면 돌던 타이머는 그대로이고, 다음 세트 완료 때 02:00 타이머가 시작된다',
    async () => {
      let sessionId = '';
      const { db, router } = await setup({
        before: async (repos, db) => {
          await db.exercises.bulkPut(SEED.filter((e) => e.name === BENCH));
          const session = await repos.sessions.start({ routineId: null });
          sessionId = session.id;
          await repos.sessions.addExercises(session.id, [benchId]);
          await repos.sets.addSet(session.id, benchId);
          const { sets } = (await repos.sessions.getDetail(session.id))!;
          for (const set of sets) await repos.sets.update(set.id, { weight: 60, reps: 10 });
          await repos.sessions.setRestTimer(
            session.id,
            new Date(Date.now() + 60_000).toISOString(),
          );
        },
      });
      const running = (await db.workoutSessions.get(sessionId))!.restTimerEndsAt;

      fireEvent.click(chip('2분'));
      expect(await screen.findByText('휴식 시간을 02:00으로 바꿨어요')).toBeInTheDocument();
      expect((await db.workoutSessions.get(sessionId))!.restTimerEndsAt).toBe(running);

      await act(() => router.navigate('/workout'));
      fireEvent.click(await screen.findByRole('checkbox', { name: `${BENCH} 1세트 완료` }));

      await waitFor(async () =>
        expect((await db.workoutSessions.get(sessionId))!.restTimerEndsAt).toBe(
          new Date(Date.now() + 120_000).toISOString(),
        ),
      );
      const sheet = await screen.findByRole('dialog', { name: '휴식' });
      await waitFor(() => expect(within(sheet).getByText('02:00')).toBeInTheDocument());
    },
    REST_SAVE_DEBOUNCE_MS + 30_000,
  );
});

describe('화면 테마 (T9 5.5절, F-SE-01)', () => {
  it('AC-ST-11: 첫 실행, 시스템 다크면 시스템이 선택되고 지금: 다크, fp.theme 키는 없다', async () => {
    systemDark = true;
    await setup();

    expect(chip('시스템')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('기기 설정을 따라요 (지금: 다크)')).toBeInTheDocument();
    expect(document.documentElement).toHaveClass('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });

  it('AC-ST-12: 다크를 누르면 바로 다크로 바뀌고 저장되며 입력 중 값이 유지되고 토스트는 없다', async () => {
    await setup();
    fireEvent.change(restInput(), { target: { value: '2:3' } });

    fireEvent.click(chip('다크'));

    expect(document.documentElement).toHaveClass('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(chip('다크')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('항상 어두운 화면으로 보여요')).toBeInTheDocument();
    expect(restInput()).toHaveValue('2:3');
    expect(screen.queryByRole('status', { name: /테마/ })).not.toBeInTheDocument();
    expect(document.querySelectorAll('[data-sonner-toast]')).toHaveLength(0);
  });

  it('테마를 다크로 고르면 새로고침해도 다크로 유지된다', async () => {
    const view = await setup();
    fireEvent.click(chip('다크'));
    view.unmount();

    // 새로고침: 문서 상태와 컨트롤러를 버리고 저장된 값으로 다시 시작한다
    resetThemeControllerForTest();
    document.documentElement.classList.remove('dark');
    startThemeController();
    expect(document.documentElement).toHaveClass('dark');

    renderAt(['/settings']);
    expect(await screen.findByRole('radio', { name: '다크' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it('라이트를 고르면 시스템이 다크여도 라이트로 보인다', async () => {
    systemDark = true;
    await setup();

    fireEvent.click(chip('라이트'));

    expect(document.documentElement).not.toHaveClass('dark');
    expect(screen.getByText('항상 밝은 화면으로 보여요')).toBeInTheDocument();
  });

  it('AC-ST-18: fp.theme이 허용하지 않는 값이면 시스템으로 동작한다', async () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'blue');
    await setup();

    expect(chip('시스템')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('기기 설정을 따라요 (지금: 라이트)')).toBeInTheDocument();
  });

  it('저장에 실패하면 이번 실행에는 적용하고 오류 토스트를 띄운다', async () => {
    await setup();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    fireEvent.click(chip('다크'));

    expect(document.documentElement).toHaveClass('dark');
    expect(
      await screen.findByText('화면 테마를 저장하지 못했어요. 앱을 다시 열면 이전 테마로 보여요'),
    ).toBeInTheDocument();
  });
});

describe('마지막 백업과 백업 권장 경고 (T9 5.3절)', () => {
  it('AC-ST-6: 완료 세션이 있고 마지막 백업이 8일 전이면 경고가 보인다', async () => {
    const at = new Date(Date.parse(TEST_NOW) - 8 * DAY_MS).toISOString();
    await setup({ prefs: { [LAST_BACKUP_AT_KEY]: at }, before: addCompletedSession });

    expect(await screen.findByText('마지막 백업 후 8일이 지났어요')).toBeInTheDocument();
    expect(screen.queryByText('아직 백업하지 않았어요')).not.toBeInTheDocument();
  });

  it('기록이 있고 백업한 적이 없으면 백업 기록 없음 경고가 보인다', async () => {
    await setup({
      before: (repos) =>
        repos.bodyMeasurements
          .save({
            measuredOn: '2026-10-06',
            weightKg: 70,
            bodyFatPercent: null,
            skeletalMuscleKg: null,
            note: '',
          })
          .then(() => undefined),
    });

    expect(
      await screen.findByText(
        '아직 백업하지 않았어요. 기기를 바꾸거나 앱을 지우면 기록이 사라져요',
      ),
    ).toBeInTheDocument();
  });

  it('마지막 백업이 6일 전이면 경고가 보이지 않는다', async () => {
    const at = new Date(Date.parse(TEST_NOW) - 6 * DAY_MS).toISOString();
    await setup({ prefs: { [LAST_BACKUP_AT_KEY]: at }, before: addCompletedSession });

    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(screen.queryByText(/마지막 백업 후/)).not.toBeInTheDocument();
  });

  it('AC-ST-7: 완료 세션·체성분 기록이 없으면 경고가 보이지 않는다', async () => {
    await setup();

    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(screen.queryByText(/아직 백업하지 않았어요\./)).not.toBeInTheDocument();
    expect(screen.queryByText(/마지막 백업 후/)).not.toBeInTheDocument();
  });
});

describe('JSON 내보내기 (T9 2.1절)', () => {
  it('누르면 파일을 저장하고 토스트를 띄우며 마지막 백업 시각과 경고를 갱신한다', async () => {
    const { platform } = await setup({ before: addCompletedSession });
    expect(await screen.findByText(/아직 백업하지 않았어요\./)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'JSON으로 내보내기' }));

    expect(await screen.findByText('백업 파일을 저장했어요')).toBeInTheDocument();
    expect(platform.files.exported).toHaveLength(1);
    expect(screen.getByText('10월 7일 (수) 18:00')).toBeInTheDocument();
    expect(screen.queryByText(/아직 백업하지 않았어요\./)).not.toBeInTheDocument();
  });

  it('실패하면 [다시 시도] 토스트를 띄우고 마지막 백업 시각은 그대로다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await setup({ platform: { failOn: ['files.exportFile'] } });

    fireEvent.click(screen.getByRole('button', { name: 'JSON으로 내보내기' }));

    expect(await screen.findByText('내보내지 못했어요')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
    expect(screen.getByText('아직 백업하지 않았어요')).toBeInTheDocument();
  });
});

describe('CSV로 내보내기 (T9 5.1절 #8, 6.1절)', () => {
  it('시트에서 기본값 운동 기록으로 내보내면 BOM이 붙은 CSV를 저장하고 마지막 백업 시각은 그대로다', async () => {
    const { platform } = await setup({ before: addCompletedSession });

    fireEvent.click(screen.getByRole('button', { name: 'CSV로 내보내기' }));
    const sheet = await screen.findByRole('dialog', { name: 'CSV로 내보내기' });
    expect(within(sheet).getByRole('radio', { name: '운동 기록' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(within(sheet).getByText(/백업·복원에는 JSON 파일을 쓰세요/)).toBeInTheDocument();
    fireEvent.click(within(sheet).getByRole('button', { name: '내보내기' }));

    expect(await screen.findByText('CSV 파일을 저장했어요')).toBeInTheDocument();
    const [file] = platform.files.exported;
    expect(file!.fileName).toMatch(/^fitness-planner-sets-\d{8}-\d{6}\.csv$/);
    expect(file!.content.startsWith(CSV_BOM)).toBe(true);
    expect(file!.content).toContain(
      ',바벨 벤치프레스,CHEST,WEIGHT_REPS,1,1,NORMAL,60,10,,,600\r\n',
    );
    expect(screen.getByText('아직 백업하지 않았어요')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'CSV로 내보내기' })).not.toBeInTheDocument(),
    );
  });

  it('체성분을 고르면 체성분 CSV를 내보낸다', async () => {
    const { platform } = await setup();

    fireEvent.click(screen.getByRole('button', { name: 'CSV로 내보내기' }));
    const sheet = await screen.findByRole('dialog', { name: 'CSV로 내보내기' });
    fireEvent.click(within(sheet).getByRole('radio', { name: '체성분' }));
    fireEvent.click(within(sheet).getByRole('button', { name: '내보내기' }));

    expect(await screen.findByText('CSV 파일을 저장했어요')).toBeInTheDocument();
    expect(platform.files.exported[0]!.fileName).toMatch(/^fitness-planner-body-/);
  });

  it('실패하면 [다시 시도] 토스트를 띄운다', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await setup({ platform: { failOn: ['files.exportFile'] } });

    fireEvent.click(screen.getByRole('button', { name: 'CSV로 내보내기' }));
    const sheet = await screen.findByRole('dialog', { name: 'CSV로 내보내기' });
    fireEvent.click(within(sheet).getByRole('button', { name: '내보내기' }));

    expect(await screen.findByText('내보내지 못했어요')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다시 시도' })).toBeInTheDocument();
  });
});

describe('저장소 보존 안내와 앱 정보 (T9 5.1절 #10~#12, 5.4절)', () => {
  it('AC-ST-8: 보존 안 됨이면 시트에 보존 요청이 있고, 누르면 persist를 호출해 결과 토스트를 띄운다', async () => {
    const { platform } = await setup();
    expect(screen.getByText('0.0 MB / 약 1.0 GB')).toBeInTheDocument();

    fireEvent.click(await screen.findByRole('button', { name: /데이터 보존\s*보존 안 됨/ }));
    const sheet = await screen.findByRole('dialog', { name: '데이터 보존' });
    expect(
      within(sheet).getByText(/브라우저가 이 앱의 데이터를 지울 수 있어요/),
    ).toBeInTheDocument();

    fireEvent.click(within(sheet).getByRole('button', { name: '보존 요청' }));

    expect(await screen.findByText('데이터 보존이 켜졌어요')).toBeInTheDocument();
    expect(platform.storage.persistRequests).toBe(1);
    await waitFor(() =>
      expect(within(sheet).queryByRole('button', { name: '보존 요청' })).not.toBeInTheDocument(),
    );
  });

  it('보존 요청이 거부되면 백업 안내 토스트를 띄운다', async () => {
    await setup({ platform: { persistResult: false } });

    fireEvent.click(await screen.findByRole('button', { name: /데이터 보존\s*보존 안 됨/ }));
    const sheet = await screen.findByRole('dialog', { name: '데이터 보존' });
    fireEvent.click(within(sheet).getByRole('button', { name: '보존 요청' }));

    expect(
      await screen.findByText('브라우저가 보존 요청을 받아들이지 않았어요. 백업을 꼭 해 주세요'),
    ).toBeInTheDocument();
  });

  it('AC-ST-10: Android 앱이면 앱 저장 공간 안내와 JSON으로 내보내기 버튼이 보인다', async () => {
    await setup({ platform: { kind: 'android', persistence: 'app-storage', estimate: null } });
    expect(screen.queryByText(/사용량/)).not.toBeInTheDocument();

    fireEvent.click(await screen.findByRole('button', { name: /데이터 보존\s*앱 저장 공간/ }));
    const sheet = await screen.findByRole('dialog', { name: '데이터 보존' });

    expect(
      within(sheet).getByText(/앱을 삭제하거나 설정에서 '데이터 삭제'를 하면 사라져요/),
    ).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: 'JSON으로 내보내기' })).toBeInTheDocument();
    expect(within(sheet).queryByRole('button', { name: '보존 요청' })).not.toBeInTheDocument();
  });

  it('앱 정보에 appInfo 버전과 라이선스·기본 운동 데이터 출처가 보인다', async () => {
    await setup({ platform: { appInfo: { version: '0.1.0', build: 'abc1234' } } });

    fireEvent.click(await screen.findByRole('button', { name: /앱 정보\s*v0\.1\.0/ }));
    const sheet = await screen.findByRole('dialog', { name: '앱 정보' });

    expect(within(sheet).getByText('abc1234')).toBeInTheDocument();
    expect(within(sheet).getByText('오픈소스 라이선스')).toBeInTheDocument();
    expect(within(sheet).getByText('기본 운동 데이터 출처')).toBeInTheDocument();
  });
});

describe('백업 파일 가져오기 (T9 3.8~3.10절)', () => {
  it('파일 선택을 취소하면 아무 일도 없다', async () => {
    const { platform } = await setup();

    fireEvent.click(screen.getByRole('button', { name: '백업 파일 가져오기' }));

    await waitFor(() => expect(platform.calls).toContain('files.pickImportFile'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('덮어쓰기를 확인하면 데이터를 바꾸고 홈으로 replace 이동하며 완료 토스트를 띄운다', async () => {
    const { router, db } = await setup({
      platform: { importFile: jsonFile(validV1) },
      before: addCompletedSession,
    });

    fireEvent.click(screen.getByRole('button', { name: '백업 파일 가져오기' }));
    const preview = await screen.findByRole('dialog', { name: '백업 파일 가져오기' });
    expect(within(preview).getByText(/운동 기록 1회, 세트 2개/)).toBeInTheDocument();
    expect(within(preview).getByText(/루틴 1개, 체성분 1건/)).toBeInTheDocument();
    expect(within(preview).getByText('9월 24일 (목) 21:10')).toBeInTheDocument();

    fireEvent.click(within(preview).getByRole('radio', { name: '덮어쓰기' }));
    fireEvent.click(within(preview).getByRole('button', { name: '가져오기' }));
    const confirm = await screen.findByRole('alertdialog', {
      name: '현재 데이터를 모두 바꿀까요?',
    });
    expect(
      within(confirm).getByText(
        '지금 기기의 운동 기록 1회와 체성분 0건이 파일 내용으로 바뀝니다. 되돌릴 수 없어요.',
      ),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(within(confirm).getByRole('button', { name: '취소' })).toHaveFocus(),
    );

    fireEvent.click(within(confirm).getByRole('button', { name: '덮어쓰기' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(await screen.findByText('백업 파일로 데이터를 바꿨어요')).toBeInTheDocument();
    expect(await db.routines.get(validV1.data.routines[0]!.id)).toBeDefined();
    expect(await db.workoutSessions.count()).toBe(1);
  });

  it('AC-IO02-13: 확인 다이얼로그에서 취소하면 DB는 그대로이고 미리보기로 돌아간다', async () => {
    const { db } = await setup({
      platform: { importFile: jsonFile(validV1) },
      before: addCompletedSession,
    });
    const before = await db.workoutSessions.toArray();

    fireEvent.click(screen.getByRole('button', { name: '백업 파일 가져오기' }));
    const preview = await screen.findByRole('dialog', { name: '백업 파일 가져오기' });
    fireEvent.click(within(preview).getByRole('radio', { name: '덮어쓰기' }));
    fireEvent.click(within(preview).getByRole('button', { name: '가져오기' }));
    const confirm = await screen.findByRole('alertdialog');
    fireEvent.click(within(confirm).getByRole('button', { name: '취소' }));

    expect(await screen.findByRole('dialog', { name: '백업 파일 가져오기' })).toBeInTheDocument();
    expect(await db.workoutSessions.toArray()).toEqual(before);
  });

  it('진행 중 세션이 있으면 확인 설명에 진행 중인 세션도 사라져요를 덧붙인다', async () => {
    await setup({
      platform: { importFile: jsonFile(validV1) },
      before: (repos) => repos.sessions.start({ routineId: null }).then(() => undefined),
    });

    fireEvent.click(screen.getByRole('button', { name: '백업 파일 가져오기' }));
    const preview = await screen.findByRole('dialog', { name: '백업 파일 가져오기' });
    fireEvent.click(within(preview).getByRole('radio', { name: '덮어쓰기' }));
    fireEvent.click(within(preview).getByRole('button', { name: '가져오기' }));

    const confirm = await screen.findByRole('alertdialog');
    expect(within(confirm).getByText(/진행 중인 세션도 사라져요\./)).toBeInTheDocument();
  });

  it('AC-IO02-14: 현재 데이터 먼저 내보내기는 다이얼로그를 닫지 않고 내보낸 뒤 내보냄을 표시한다', async () => {
    const { platform } = await setup({ platform: { importFile: jsonFile(validV1) } });

    fireEvent.click(screen.getByRole('button', { name: '백업 파일 가져오기' }));
    const preview = await screen.findByRole('dialog', { name: '백업 파일 가져오기' });
    fireEvent.click(within(preview).getByRole('radio', { name: '덮어쓰기' }));
    fireEvent.click(within(preview).getByRole('button', { name: '가져오기' }));
    const confirm = await screen.findByRole('alertdialog');

    fireEvent.click(within(confirm).getByRole('button', { name: '현재 데이터 먼저 내보내기' }));

    expect(await within(confirm).findByText('내보냄')).toBeInTheDocument();
    expect(platform.files.exported).toHaveLength(1);
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('잘못된 파일이면 3.8절 메시지와 다른 파일 선택 버튼이 있는 오류 시트가 보인다', async () => {
    const { db } = await setup({ platform: { importFile: jsonFile(notJsonText) } });
    const before = await db.settings.toArray();

    fireEvent.click(screen.getByRole('button', { name: '백업 파일 가져오기' }));

    const sheet = await screen.findByRole('dialog', { name: '가져오지 못했어요' });
    expect(
      within(sheet).getByText(
        '이 앱의 백업 파일이 아니에요. JSON으로 내보내기로 만든 파일을 선택해 주세요.',
      ),
    ).toBeInTheDocument();
    expect(within(sheet).getByText('기존 데이터는 바뀌지 않았어요.')).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: '다른 파일 선택' })).toBeInTheDocument();
    expect(await db.settings.toArray()).toEqual(before);
  });

  it('다른 파일 선택을 누르면 파일 선택기를 다시 연다', async () => {
    const { platform } = await setup({ platform: { importFile: jsonFile(notJsonText) } });
    fireEvent.click(screen.getByRole('button', { name: '백업 파일 가져오기' }));
    const sheet = await screen.findByRole('dialog', { name: '가져오지 못했어요' });

    platform.files.importFile = jsonFile(validV1);
    fireEvent.click(within(sheet).getByRole('button', { name: '다른 파일 선택' }));

    expect(await screen.findByRole('dialog', { name: '백업 파일 가져오기' })).toBeInTheDocument();
    expect(platform.calls.filter((c) => c === 'files.pickImportFile')).toHaveLength(2);
  });

  it('상위 버전 파일이면 파일 버전 2 / 이 앱 버전 1과 닫기만 보인다', async () => {
    await setup({ platform: { importFile: jsonFile(versionTooNew) } });

    fireEvent.click(screen.getByRole('button', { name: '백업 파일 가져오기' }));

    const sheet = await screen.findByRole('dialog', { name: '가져오지 못했어요' });
    expect(within(sheet).getByText(/파일 버전 2 \/ 이 앱 버전 1/)).toBeInTheDocument();
    expect(within(sheet).queryByRole('button', { name: '다른 파일 선택' })).not.toBeInTheDocument();
    expect(within(sheet).getAllByRole('button', { name: '닫기' }).length).toBeGreaterThan(0);
  });

  it('레코드 오류면 테이블별 목록을 보이고 오류 내용 복사로 클립보드에 넣는다', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    await setup({ platform: { importFile: jsonFile(recordErrors) } });

    fireEvent.click(screen.getByRole('button', { name: '백업 파일 가져오기' }));

    const sheet = await screen.findByRole('dialog', { name: '가져오지 못했어요' });
    expect(within(sheet).getByText(/개에 오류가 있어요\./)).toBeInTheDocument();
    expect(within(sheet).getAllByRole('listitem').length).toBeGreaterThan(0);

    fireEvent.click(within(sheet).getByRole('button', { name: '오류 내용 복사' }));

    expect(await screen.findByText('오류 내용을 복사했어요')).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(
      expect.stringMatching(/^\[가져오기 오류\] RECORD_INVALID/),
    );
    Reflect.deleteProperty(navigator, 'clipboard');
  });

  it('쓰기에 실패하면 오류 시트를 보이고 다시 시도로 다시 쓴다', async () => {
    const applyImport = vi
      .fn<DataManagement['applyImport']>()
      .mockRejectedValueOnce(new ImportError('WRITE_FAILED'))
      .mockResolvedValueOnce({ mode: 'overwrite' });
    const { router } = await setup({
      platform: { importFile: jsonFile(validV1) },
      dataManagement: { applyImport },
    });

    fireEvent.click(screen.getByRole('button', { name: '백업 파일 가져오기' }));
    const preview = await screen.findByRole('dialog', { name: '백업 파일 가져오기' });
    fireEvent.click(within(preview).getByRole('radio', { name: '덮어쓰기' }));
    fireEvent.click(within(preview).getByRole('button', { name: '가져오기' }));
    fireEvent.click(await screen.findByRole('button', { name: '덮어쓰기' }));

    const sheet = await screen.findByRole('dialog', { name: '가져오지 못했어요' });
    expect(
      within(sheet).getByText('가져오는 중 문제가 생겼어요. 다시 시도해 주세요.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();

    fireEvent.click(within(sheet).getByRole('button', { name: '다시 시도' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(applyImport).toHaveBeenCalledTimes(2);
  });
});

describe('백업 파일 가져오기 — 병합 (T9 3.10절 A, 6.2절)', () => {
  it('방식 선택 기본값은 병합이고, 덮어쓰기를 고르면 설명이 바뀐다', async () => {
    await setup({ platform: { importFile: jsonFile(validV1) } });

    fireEvent.click(screen.getByRole('button', { name: '백업 파일 가져오기' }));
    const preview = await screen.findByRole('dialog', { name: '백업 파일 가져오기' });

    expect(within(preview).getByRole('radio', { name: '병합' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(
      within(preview).getByText('기존 기록은 두고, 같은 항목은 최근에 수정된 쪽을 남겨요.'),
    ).toBeInTheDocument();

    fireEvent.click(within(preview).getByRole('radio', { name: '덮어쓰기' }));

    expect(
      within(preview).getByText('기기의 데이터를 모두 지우고 파일 내용으로 바꿔요.'),
    ).toBeInTheDocument();
  });

  it('병합은 확인 다이얼로그 없이 쓰고 홈으로 replace 이동하며 추가·갱신 건수 토스트를 띄운다', async () => {
    const { router, db } = await setup({
      platform: { importFile: jsonFile(validV1) },
      before: addCompletedSession,
    });
    const deviceSessions = await db.workoutSessions.count();

    fireEvent.click(screen.getByRole('button', { name: '백업 파일 가져오기' }));
    const preview = await screen.findByRole('dialog', { name: '백업 파일 가져오기' });
    fireEvent.click(within(preview).getByRole('button', { name: '가져오기' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(
      await screen.findByText(/^가져오기를 마쳤어요\. 추가 \d+건, 갱신 \d+건$/),
    ).toBeInTheDocument();
    // 기기 기록은 두고 파일 기록을 더한다
    expect(await db.workoutSessions.count()).toBe(deviceSessions + 1);
  });

  it('AC-IO05-4: 기기에 진행 중 세션이 있으면 SESSION_IN_PROGRESS 시트가 뜨고 세션으로 이동하면 S-08로 간다', async () => {
    const { router, db } = await setup({
      platform: { importFile: jsonFile(validV1) },
      before: (repos) => repos.sessions.start({ routineId: null }).then(() => undefined),
    });
    const before = await db.routines.toArray();

    fireEvent.click(screen.getByRole('button', { name: '백업 파일 가져오기' }));
    const preview = await screen.findByRole('dialog', { name: '백업 파일 가져오기' });
    fireEvent.click(within(preview).getByRole('button', { name: '가져오기' }));

    const sheet = await screen.findByRole('dialog', { name: '가져오지 못했어요' });
    expect(
      within(sheet).getByText(
        '진행 중인 운동 세션이 있어요. 세션을 끝내거나 취소한 뒤 다시 가져와 주세요.',
      ),
    ).toBeInTheDocument();
    expect(await db.routines.toArray()).toEqual(before);

    fireEvent.click(within(sheet).getByRole('button', { name: '세션으로 이동' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/workout'));
  });
});
