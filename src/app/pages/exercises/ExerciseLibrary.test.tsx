import { configure, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Outlet, type RouteObject } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ensureSeed } from '@/data/dexie/ensureSeed';
import { DexieExerciseRepository } from '@/data/dexie/exerciseRepository';
import { seedExercises } from '@/data/seed/exerciseSeed';
import { normalizeName } from '@/domain/exerciseName';
import type { Exercise } from '@/domain/types';
import { createTestDb } from '@/test/db';
import type { ScreenHandle } from '../../navigation/screenHandle';
import { createTestRepositories, renderAt, resetViewport, setViewportWidth } from '../../testUtils';
import type { ExercisePickerContext } from '../PlaceholderPage';
import { readFilter } from './exerciseFilter';
import { ExercisePickerRoute } from './ExerciseLibraryPage';

// 시드 141개를 fake-indexeddb에 넣고 전부 그리는 시험이라 기본 5초로는 부족하다.
vi.setConfig({ testTimeout: 20_000 });
/** 다른 경로의 DB 변경이 useLiveQuery를 거쳐 화면에 반영되기를 기다리는 시간 */
const LIVE_TIMEOUT = 10_000;
// 여러 시험 파일이 함께 돌면 화면을 다시 그리는 데 1초(findBy·waitFor 기본값)를 넘길 때가 있다.
// 이 파일의 비동기 대기만 늘린다(vitest는 파일마다 모듈을 따로 읽는다).
configure({ asyncUtilTimeout: LIVE_TIMEOUT });

const SEED = seedExercises();
const SHOULDER_SEEDS = SEED.filter((e) => e.primaryMuscle === 'SHOULDERS');
const collator = new Intl.Collator('ko', { sensitivity: 'base', numeric: true });
const sortedNames = (exercises: readonly Exercise[]) =>
  exercises.map((e) => e.name).sort(collator.compare);
const seedId = (name: string) => {
  const found = SEED.find((e) => e.name === name);
  if (!found) throw new Error(`시드에 없는 운동: ${name}`);
  return found.id;
};

afterEach(() => {
  resetViewport();
});

interface SetupOptions {
  /** 기본 운동 시드를 넣는다. 기본값 true */
  seed?: boolean;
  routes?: RouteObject[];
  /** 그리기 전에 데이터를 준비한다 */
  before?: (repo: DexieExerciseRepository) => Promise<void>;
}

async function setup(entries: string[], options: SetupOptions = {}) {
  const db = createTestDb();
  if (options.seed ?? true) await ensureSeed(db);
  const exercises = new DexieExerciseRepository(db);
  await options.before?.(exercises);
  const seedAgain = vi.fn(() => ensureSeed(db));
  const view = renderAt(entries, {
    routes: options.routes,
    repositories: createTestRepositories(db, { exercises, ensureSeed: seedAgain }),
  });
  return { ...view, db, exercises, seedAgain };
}

// 행이 140개가 넘어 문서 전체에 getByRole을 쓰면 접근성 계산 때문에 시험이 시간 초과된다.
// 목록·행은 aria-label과 텍스트로 찾고, getByRole은 칩 그룹처럼 작은 범위 안에서만 쓴다.
// 하단 탭 바도 목록(ul)이라 이름으로 찾는다.
const list = () => screen.getByLabelText('운동 목록');
const rowNames = () =>
  [...list().querySelectorAll(':scope > li')].map((li) => li.querySelector('p')?.textContent);
/** 운동 행(둘러보기는 링크, 선택 모드는 라벨) */
const row = (name: string): HTMLElement => {
  const found = within(list()).getByText(name, { selector: 'p' }).closest<HTMLElement>('a, label');
  if (!found) throw new Error(`행을 찾지 못함: ${name}`);
  return found;
};
const metaOf = (name: string) =>
  row(name).querySelector('[data-slot="exercise-meta"]')?.textContent;
const toolbar = (group: '부위 필터' | '장비 필터') => screen.getByLabelText(group);
const chip = (group: '부위 필터' | '장비 필터', name: string) =>
  within(toolbar(group)).getByRole('button', { name });
/**
 * 결과 머리줄("운동 N개")이 text가 될 때까지 기다린다.
 * findByText는 실패할 때마다 문서 전체를 문자열로 찍어 오류를 만드는데, 행이 140개가 넘으면 이 비용 때문에
 * 이벤트 루프가 막혀 useLiveQuery 갱신이 화면에 닿지 못한다. 여기서는 머리줄 텍스트만 비교한다.
 */
async function findCount(text: string, timeout = LIVE_TIMEOUT): Promise<HTMLElement> {
  // 선택 모드는 부모 화면(S-06)의 알림 영역도 함께 있어 S-02 안에서 찾는다.
  const header = () =>
    document.querySelector<HTMLElement>('[data-screen="S-02"] [aria-live="polite"]');
  await waitFor(() => expect(header()?.textContent).toBe(text), { timeout });
  // 머리줄은 로딩 영역 밖이라 먼저 바뀐다. 읽기가 200ms를 넘겨 스켈레톤이 떴으면 최소 300ms 유지되므로
  // 목록이 그려질 때(aria-busy 해제)까지 함께 기다린다.
  await waitFor(
    () => expect(document.querySelector('[data-screen="S-02"] [aria-busy]')).toBeNull(),
    { timeout },
  );
  const found = header();
  if (!found) throw new Error('결과 머리줄이 없음');
  return found;
}
/** 행이 많을 때 버튼은 텍스트로 찾는다 */
const button = (label: string) => {
  const found = screen.getByText(label).closest('button');
  if (!found) throw new Error(`버튼을 찾지 못함: ${label}`);
  return found;
};
const search = (router: { state: { location: { search: string } } }) =>
  router.state.location.search;

describe('S-02 기본 운동 목록 (T3 3.6절)', () => {
  it('AC-EX01-01 시드 개수와 이름 가나다순 목록을 보여 준다', async () => {
    await setup(['/exercises']);

    expect(await findCount(`운동 ${SEED.length}개`)).toBeInTheDocument();
    expect(rowNames()).toEqual(sortedNames(SEED));
  });

  it('AC-EX01-04 보조 줄에 부위 / 장비 / 기록 유형 / 내 운동을 보이고 내 운동도 가나다순에 섞는다', async () => {
    await setup(['/exercises'], {
      before: async (repo) => {
        await repo.save({
          name: '케이블 Y 레이즈',
          primaryMuscle: 'SHOULDERS',
          secondaryMuscles: ['BACK'],
          equipment: 'CABLE',
          trackingType: 'WEIGHT_REPS',
        });
      },
    });

    expect(await findCount(`운동 ${SEED.length + 1}개`)).toBeInTheDocument();
    expect(metaOf('풀업')).toBe('등 / 맨몸 / 횟수만');
    expect(metaOf('플랭크')).toBe('복근 / 맨몸 / 시간');
    expect(metaOf('바벨 벤치프레스')).toBe('가슴 / 바벨');
    expect(metaOf('케이블 Y 레이즈')).toBe('어깨 / 케이블 / 내 운동');
    expect(rowNames()).toEqual(
      [...SEED.map((e) => e.name), '케이블 Y 레이즈'].sort(collator.compare),
    );
  });

  it('AC-EX01-05 삭제된 운동은 목록과 개수에 없다', async () => {
    await setup(['/exercises'], {
      before: async (repo) => {
        const created = await repo.save({
          name: '싱글 레그 힙 쓰러스트',
          primaryMuscle: 'GLUTES',
          secondaryMuscles: [],
          equipment: 'BODYWEIGHT',
          trackingType: 'REPS_ONLY',
        });
        await repo.remove(created.id);
      },
    });

    expect(await findCount(`운동 ${SEED.length}개`)).toBeInTheDocument();
    expect(screen.queryByText('싱글 레그 힙 쓰러스트')).not.toBeInTheDocument();
  });

  it('다른 화면에서 운동을 추가하면 useLiveQuery로 목록이 바로 바뀐다', async () => {
    // 다시 그리는 비용을 줄이려고 결과가 작은 어깨 필터로 들어간다.
    const { exercises } = await setup(['/exercises?muscle=SHOULDERS']);
    await findCount(`운동 ${SHOULDER_SEEDS.length}개`);

    await exercises.save({
      name: '케이블 Y 레이즈',
      primaryMuscle: 'SHOULDERS',
      secondaryMuscles: [],
      equipment: 'CABLE',
      trackingType: 'WEIGHT_REPS',
    });

    expect(await findCount(`운동 ${SHOULDER_SEEDS.length + 1}개`)).toBeInTheDocument();
    expect(within(list()).getByText('케이블 Y 레이즈')).toBeInTheDocument();
  });

  it('운동을 누르면 S-03으로, [+]를 누르면 S-04로 간다', async () => {
    const { router } = await setup(['/exercises']);
    await findCount(`운동 ${SEED.length}개`);

    fireEvent.click(screen.getByLabelText('운동 추가'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/exercises/new'));

    await router.navigate(-1);
    await findCount(`운동 ${SEED.length}개`);
    fireEvent.click(row('풀업'));
    await waitFor(() =>
      expect(router.state.location.pathname).toBe(`/exercises/${seedId('풀업')}`),
    );
  });

  it('T3 3.5절 기본 운동이 하나도 없으면 오류 상태와 다시 시도를 보이고, 다시 시도는 시드를 다시 넣는다', async () => {
    const { seedAgain } = await setup(['/exercises'], { seed: false });

    expect(await screen.findByText('불러오지 못했어요')).toBeInTheDocument();
    expect(screen.getByText('운동 –개')).toBeInTheDocument();
    // 오류 상태에서도 필터 칩은 그대로 보인다(3.2.3절).
    expect(toolbar('부위 필터')).toBeInTheDocument();

    fireEvent.click(button('다시 시도'));

    expect(await findCount(`운동 ${SEED.length}개`)).toBeInTheDocument();
    expect(seedAgain).toHaveBeenCalledTimes(1);
  });

  it('목록 조회가 실패하면 오류 상태를 보이고 다시 시도로 다시 조회한다', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    await setup(['/exercises'], {
      before: async (repo) => {
        vi.spyOn(repo, 'list').mockRejectedValueOnce(new Error('boom'));
      },
    });

    expect(await screen.findByText('불러오지 못했어요')).toBeInTheDocument();
    fireEvent.click(button('다시 시도'));

    expect(await findCount(`운동 ${SEED.length}개`)).toBeInTheDocument();
    consoleError.mockRestore();
  });
});

describe('S-02 부위 필터 (T3 4.6절)', () => {
  it('AC-EX02-01 가슴과 등을 고르면 주 부위가 가슴 또는 등인 운동만 보이고 URL이 replace된다', async () => {
    const { router } = await setup(['/routines', '/exercises']);
    await findCount(`운동 ${SEED.length}개`);

    fireEvent.click(chip('부위 필터', '가슴'));
    await waitFor(() => expect(search(router)).toBe('?muscle=CHEST'));
    fireEvent.click(chip('부위 필터', '등'));
    await waitFor(() => expect(search(router)).toBe('?muscle=CHEST,BACK'));

    const expected = SEED.filter((e) => e.primaryMuscle === 'CHEST' || e.primaryMuscle === 'BACK');
    expect(screen.getByText(`운동 ${expected.length}개`)).toBeInTheDocument();
    expect(rowNames()).toEqual(sortedNames(expected));
    expect(chip('부위 필터', '전체')).toHaveAttribute('aria-pressed', 'false');
    expect(router.state.historyAction).toBe('REPLACE');

    // replace라서 뒤로 가면 필터 변경을 되돌리지 않고 이전 화면으로 간다.
    await router.navigate(-1);
    await waitFor(() => expect(router.state.location.pathname).toBe('/routines'));
  });

  it('?muscle=CHEST,BACK으로 들어와도(새로고침) 같은 필터가 적용된다', async () => {
    await setup(['/exercises?muscle=CHEST,BACK']);

    const expected = SEED.filter((e) => e.primaryMuscle === 'CHEST' || e.primaryMuscle === 'BACK');
    expect(await findCount(`운동 ${expected.length}개`)).toBeInTheDocument();
    expect(rowNames()).toEqual(sortedNames(expected));
    expect(chip('부위 필터', '가슴')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('부위 필터', '등')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('부위 2')).toBeInTheDocument();
  });

  it('AC-EX02-02 보조 부위는 보지 않는다', async () => {
    await setup(['/exercises?muscle=TRICEPS']);

    await findCount(`운동 ${SEED.filter((e) => e.primaryMuscle === 'TRICEPS').length}개`);
    expect(within(list()).queryByText('바벨 벤치프레스')).not.toBeInTheDocument();
  });

  it('AC-EX02-03 마지막 칩을 해제하면 전체가 되고 URL에서 muscle이 빠진다', async () => {
    const { router } = await setup(['/exercises?muscle=CHEST']);
    await findCount(`운동 ${SEED.filter((e) => e.primaryMuscle === 'CHEST').length}개`);

    fireEvent.click(chip('부위 필터', '가슴'));

    await waitFor(() => expect(search(router)).toBe(''));
    expect(chip('부위 필터', '전체')).toHaveAttribute('aria-pressed', 'true');
    expect(await findCount(`운동 ${SEED.length}개`)).toBeInTheDocument();
  });

  it('AC-EX02-04 12개가 선택된 상태에서 남은 1개를 고르면 전체로 정규화한다', async () => {
    const twelve =
      'CHEST,BACK,SHOULDERS,BICEPS,TRICEPS,FOREARMS,ABS,QUADRICEPS,HAMSTRINGS,GLUTES,CALVES,FULL_BODY';
    const { router } = await setup([`/exercises?muscle=${twelve}`]);
    await screen.findByText('부위 12');

    fireEvent.click(chip('부위 필터', '유산소'));

    await waitFor(() => expect(search(router)).toBe(''));
    expect(chip('부위 필터', '전체')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('부위 필터', '유산소')).toHaveAttribute('aria-pressed', 'false');
  });

  it('AC-EX02-05 모르는 값과 중복을 지우고 순서를 맞춰 URL을 replace한다', async () => {
    const { router } = await setup(['/exercises?muscle=BACK,LEGS,CHEST,BACK']);

    await waitFor(() => expect(search(router)).toBe('?muscle=CHEST,BACK'));
    expect(router.state.historyAction).toBe('REPLACE');
    expect(document.querySelector('[role="alert"]')).toBeNull();
  });

  it('잘못된 muscle 값(?muscle=FOO)은 무시하고 전체 목록을 보인다', async () => {
    const { router } = await setup(['/exercises?muscle=FOO']);

    expect(await findCount(`운동 ${SEED.length}개`)).toBeInTheDocument();
    expect(chip('부위 필터', '전체')).toHaveAttribute('aria-pressed', 'true');
    await waitFor(() => expect(search(router)).toBe(''));
  });

  it('AC-EX02-06 S-03에 갔다가 뒤로 오면 필터가 그대로다', async () => {
    const { router } = await setup(['/exercises?muscle=CHEST']);
    await findCount(`운동 ${SEED.filter((e) => e.primaryMuscle === 'CHEST').length}개`);
    fireEvent.click(row('바벨 벤치프레스'));
    await screen.findByRole('heading', { level: 1, name: '운동 상세' });

    fireEvent.click(screen.getByRole('button', { name: '뒤로' }));

    await waitFor(() => expect(search(router)).toBe('?muscle=CHEST'));
    expect(
      await findCount(`운동 ${SEED.filter((e) => e.primaryMuscle === 'CHEST').length}개`),
    ).toBeInTheDocument();
    expect(chip('부위 필터', '가슴')).toHaveAttribute('aria-pressed', 'true');
  });

  it('부위 칩 그룹에 "주 부위 기준으로 걸러요" 도움말을 연결한다', async () => {
    await setup(['/exercises']);
    expect(toolbar('부위 필터')).toHaveAccessibleDescription('주 부위 기준으로 걸러요');
    expect(toolbar('장비 필터')).toHaveAccessibleDescription('유산소 기구는 머신에 있어요');
  });
});

describe('S-02 장비 필터 (T3 5.6절)', () => {
  it('AC-EX03-01 덤벨을 고르면 덤벨 운동만 보이고 URL이 ?equipment=DUMBBELL이 된다', async () => {
    const { router } = await setup(['/exercises']);
    await findCount(`운동 ${SEED.length}개`);

    fireEvent.click(chip('장비 필터', '덤벨'));

    await waitFor(() => expect(search(router)).toBe('?equipment=DUMBBELL'));
    const expected = SEED.filter((e) => e.equipment === 'DUMBBELL');
    expect(rowNames()).toEqual(sortedNames(expected));
  });

  it('AC-EX03-02 부위와 장비는 AND, 장비끼리는 OR', async () => {
    const { router } = await setup(['/exercises?muscle=CHEST']);
    await findCount(`운동 ${SEED.filter((e) => e.primaryMuscle === 'CHEST').length}개`);

    fireEvent.click(chip('장비 필터', '바벨'));
    await waitFor(() => expect(search(router)).toBe('?muscle=CHEST&equipment=BARBELL'));
    fireEvent.click(chip('장비 필터', '덤벨'));
    await waitFor(() => expect(search(router)).toBe('?muscle=CHEST&equipment=BARBELL,DUMBBELL'));

    const expected = SEED.filter(
      (e) =>
        e.primaryMuscle === 'CHEST' && (e.equipment === 'BARBELL' || e.equipment === 'DUMBBELL'),
    );
    expect(rowNames()).toEqual(sortedNames(expected));
  });

  it('AC-EX03-03 결과가 없으면 빈 상태를 보이고 필터 초기화로 muscle·equipment·q를 모두 지운다', async () => {
    const { router } = await setup(['/exercises?muscle=CHEST&equipment=KETTLEBELL&q=abc']);

    expect(await screen.findByText('조건에 맞는 운동이 없어요')).toBeInTheDocument();
    expect(screen.getByText("가슴 / 케틀벨 / 'abc' 조건을 바꿔 보세요")).toBeInTheDocument();
    expect(screen.getByText('운동 0개')).toBeInTheDocument();
    // 결과 머리줄의 버튼은 빈 상태에서 숨긴다(버튼 중복 방지).
    expect(screen.getAllByText('필터 초기화')).toHaveLength(1);

    fireEvent.click(button('필터 초기화'));

    await waitFor(() => expect(search(router)).toBe(''));
    expect(await findCount(`운동 ${SEED.length}개`)).toBeInTheDocument();
  });

  it('AC-EX03-04 유산소 기구는 머신에 든다', async () => {
    await setup(['/exercises?equipment=MACHINE']);

    await findCount(`운동 ${SEED.filter((e) => e.equipment === 'MACHINE').length}개`);
    expect(within(list()).getByText('트레드밀 러닝')).toBeInTheDocument();
  });

  it('AC-EX03-05 조건이 없으면 필터 초기화 버튼이 없고, 조건이 있으면 보인다', async () => {
    await setup(['/exercises']);
    await findCount(`운동 ${SEED.length}개`);
    expect(screen.queryByText('필터 초기화')).not.toBeInTheDocument();

    fireEvent.click(chip('장비 필터', '바벨'));
    expect(await screen.findByText('필터 초기화')).toBeInTheDocument();
  });

  it('잘못된 equipment 값은 버리고 유효한 값만 남긴다', async () => {
    const { router } = await setup(['/exercises?equipment=CARDIO_MACHINE,dumbbell,CABLE']);

    await waitFor(() => expect(search(router)).toBe('?equipment=CABLE'));
    expect(chip('장비 필터', '케이블')).toHaveAttribute('aria-pressed', 'true');
  });
});

/** 선택 모드를 품는 부모 화면. 부모가 넘기는 콜백과 excludedIds를 시험에서 정한다 */
function pickerRoutes(context: ExercisePickerContext): RouteObject[] {
  const parentHandle: ScreenHandle = {
    screen: 'S-06',
    title: '새 루틴',
    tabBar: false,
    parent: () => '/routines',
  };
  const pickerHandle: ScreenHandle = {
    screen: 'S-02',
    title: '운동 선택',
    tabBar: false,
    parent: () => '/routines/new',
  };
  return [
    {
      path: '/routines/new',
      element: (
        <>
          <p>부모 화면</p>
          <Outlet context={context} />
        </>
      ),
      handle: parentHandle,
      children: [{ path: 'exercises', element: <ExercisePickerRoute />, handle: pickerHandle }],
    },
  ];
}

describe('S-02 선택 모드 (T3 3.2.2절)', () => {
  const checkbox = (name: string): HTMLInputElement => {
    const input = row(name).querySelector<HTMLInputElement>('input[type="checkbox"]');
    if (!input) throw new Error(`체크박스를 찾지 못함: ${name}`);
    return input;
  };

  it('3개를 고르면 "3개 추가"가 되고, 누르면 콜백이 고른 순서대로 id 3개를 받고 부모로 돌아간다', async () => {
    const onPick = vi.fn();
    const { router } = await setup(['/routines/new', '/routines/new/exercises'], {
      routes: pickerRoutes({ target: 'routine', onPick }),
    });
    await findCount(`운동 ${SEED.length}개 / 0개 선택됨`);
    expect(button('운동을 선택하세요')).toBeDisabled();

    fireEvent.click(checkbox('풀업'));
    fireEvent.click(checkbox('컨벤셔널 데드리프트'));
    fireEvent.click(checkbox('바벨 벤치프레스'));

    expect(screen.getByText(`운동 ${SEED.length}개 / 3개 선택됨`)).toBeInTheDocument();
    fireEvent.click(button('3개 추가'));

    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledWith([
      seedId('풀업'),
      seedId('컨벤셔널 데드리프트'),
      seedId('바벨 벤치프레스'),
    ]);
    await waitFor(() => expect(router.state.location.pathname).toBe('/routines/new'));
  });

  it('AC-EX01-06 excludedIds 운동은 비활성 + "추가됨"이고, 다시 누르면 체크가 풀린다', async () => {
    const onPick = vi.fn();
    await setup(['/routines/new', '/routines/new/exercises'], {
      routes: pickerRoutes({ target: 'routine', onPick, excludedIds: [seedId('랫풀다운')] }),
    });
    await findCount(`운동 ${SEED.length}개 / 0개 선택됨`);

    const excluded = checkbox('랫풀다운');
    expect(excluded).toBeDisabled();
    expect(excluded.closest('label')).toHaveTextContent('추가됨');

    fireEvent.click(checkbox('풀업'));
    fireEvent.click(checkbox('컨벤셔널 데드리프트'));
    fireEvent.click(checkbox('바벨 로우'));
    fireEvent.click(checkbox('바벨 로우'));

    fireEvent.click(button('2개 추가'));
    expect(onPick).toHaveBeenCalledWith([seedId('풀업'), seedId('컨벤셔널 데드리프트')]);
  });

  it('필터를 바꿔도 선택은 유지되고 안 보이는 선택도 센다', async () => {
    const { router } = await setup(['/routines/new', '/routines/new/exercises'], {
      routes: pickerRoutes({ target: 'routine', onPick: vi.fn() }),
    });
    await findCount(`운동 ${SEED.length}개 / 0개 선택됨`);

    fireEvent.click(checkbox('풀업'));
    fireEvent.click(chip('부위 필터', '가슴'));
    await waitFor(() => expect(search(router)).toBe('?muscle=CHEST'));

    const chest = SEED.filter((e) => e.primaryMuscle === 'CHEST').length;
    expect(screen.getByText(`운동 ${chest}개 / 1개 선택됨`)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/routines/new/exercises');
  });

  it('확정 전에 삭제된 운동은 선택에서 빠진다', async () => {
    const onPick = vi.fn();
    let customId = '';
    const shoulder = SHOULDER_SEEDS[0];
    // 다시 그리는 비용을 줄이려고 결과가 작은 어깨 필터로 들어간다.
    const { exercises } = await setup(
      ['/routines/new', '/routines/new/exercises?muscle=SHOULDERS'],
      {
        routes: pickerRoutes({ target: 'routine', onPick }),
        before: async (repo) => {
          customId = (
            await repo.save({
              name: '케이블 Y 레이즈',
              primaryMuscle: 'SHOULDERS',
              secondaryMuscles: [],
              equipment: 'CABLE',
              trackingType: 'WEIGHT_REPS',
            })
          ).id;
        },
      },
    );
    await findCount(`운동 ${SHOULDER_SEEDS.length + 1}개 / 0개 선택됨`);

    fireEvent.click(checkbox('케이블 Y 레이즈'));
    fireEvent.click(checkbox(shoulder.name));
    await exercises.remove(customId);

    expect(await findCount(`운동 ${SHOULDER_SEEDS.length}개 / 1개 선택됨`)).toBeInTheDocument();
    fireEvent.click(button('1개 추가'));
    expect(onPick).toHaveBeenCalledWith([shoulder.id]);
  });

  it('앱 라우트의 선택 모드(루틴·세션)도 같은 목록을 그린다', async () => {
    await setup(['/routines/new', '/routines/new/exercises']);
    expect(await findCount(`운동 ${SEED.length}개 / 0개 선택됨`)).toBeInTheDocument();
  });
});

describe('S-02 운동 이름 검색 (T3 9장)', () => {
  const input = () => screen.getByLabelText<HTMLInputElement>('운동 이름 검색');
  const type = (text: string) => fireEvent.change(input(), { target: { value: text } });
  const matching = (q: string, exercises: readonly Exercise[] = SEED) =>
    exercises.filter((e) => normalizeName(e.name).includes(normalizeName(q)));
  const queryOf = (router: { state: { location: { search: string } } }) =>
    readFilter(new URLSearchParams(search(router))).q;

  it("AC-EX04-01 '벤치'를 검색하면 이름에 '벤치'가 들어간 운동만 보이고 URL에 q가 남는다", async () => {
    const { router } = await setup(['/exercises']);
    await findCount(`운동 ${SEED.length}개`);

    type('벤치');

    const expected = SEED.filter((e) => e.name.includes('벤치'));
    expect(expected.length).toBeGreaterThan(0);
    await waitFor(() => expect(queryOf(router)).toBe('벤치'));
    expect(await findCount(`운동 ${expected.length}개`)).toBeInTheDocument();
    expect(rowNames()).toEqual(sortedNames(expected));
    // 검색어도 조건이라 필터 초기화가 보인다(T3 2.4절).
    expect(screen.getByText('필터 초기화')).toBeInTheDocument();
  });

  it('입력은 200ms 디바운스 뒤 URL에 replace로 쓴다', async () => {
    const { router } = await setup(['/exercises', '/exercises?muscle=CHEST']);
    await findCount(`운동 ${SEED.filter((e) => e.primaryMuscle === 'CHEST').length}개`);

    type('벤');
    type('벤치');
    expect(queryOf(router)).toBe('');

    await waitFor(() =>
      expect(search(router)).toBe(`?muscle=CHEST&q=${encodeURIComponent('벤치')}`),
    );
    // replace라 뒤로 가면 검색 전 상태가 아니라 이전 기록(/exercises)으로 간다.
    void router.navigate(-1);
    await waitFor(() => expect(search(router)).toBe(''));
  });

  it('AC-EX04-02 공백·대소문자를 무시하고 이름 일부로 찾는다(T3 2.2절)', async () => {
    await setup(['/exercises'], {
      before: async (repo) => {
        await repo.save({
          name: 'Lat Pulldown',
          primaryMuscle: 'BACK',
          secondaryMuscles: [],
          equipment: 'CABLE',
          trackingType: 'WEIGHT_REPS',
        });
      },
    });
    await findCount(`운동 ${SEED.length + 1}개`);

    type('벤치 프레스');
    expect(await findCount(`운동 ${matching('벤치프레스').length}개`)).toBeInTheDocument();
    expect(within(list()).getByText('바벨 벤치프레스')).toBeInTheDocument();

    type('lat PULL');
    expect(await findCount('운동 1개')).toBeInTheDocument();
    expect(rowNames()).toEqual(['Lat Pulldown']);
  });

  it('AC-EX04-03 검색어와 부위 필터를 함께 쓰면 두 조건을 모두 만족하는 운동만 보인다', async () => {
    const { router } = await setup(['/exercises?muscle=SHOULDERS']);
    await findCount(`운동 ${SHOULDER_SEEDS.length}개`);

    type('프레스');

    const expected = matching('프레스', SHOULDER_SEEDS);
    expect(expected.length).toBeGreaterThan(0);
    expect(expected.length).toBeLessThan(matching('프레스').length);
    await waitFor(() => expect(queryOf(router)).toBe('프레스'));
    expect(await findCount(`운동 ${expected.length}개`)).toBeInTheDocument();
    expect(rowNames()).toEqual(sortedNames(expected));

    // 부위 칩을 바꿔도 검색어는 남는다.
    fireEvent.click(chip('부위 필터', '가슴'));
    await waitFor(() =>
      expect(readFilter(new URLSearchParams(search(router))).muscles).toEqual([
        'CHEST',
        'SHOULDERS',
      ]),
    );
    expect(queryOf(router)).toBe('프레스');
  });

  it('검색어와 장비 필터도 AND', async () => {
    await setup([`/exercises?equipment=DUMBBELL&q=${encodeURIComponent('프레스')}`]);

    const expected = matching('프레스').filter((e) => e.equipment === 'DUMBBELL');
    expect(await findCount(`운동 ${expected.length}개`)).toBeInTheDocument();
    expect(rowNames()).toEqual(sortedNames(expected));
  });

  it('?q=로 들어오면(새로고침) 입력칸에 검색어가 있고 같은 결과를 보인다', async () => {
    await setup([`/exercises?q=${encodeURIComponent('벤치')}`]);

    expect(await findCount(`운동 ${matching('벤치').length}개`)).toBeInTheDocument();
    expect(input()).toHaveValue('벤치');
  });

  it('AC-EX04-04 결과가 없으면 빈 상태와 새 운동 만들기 안내를 보이고, 필터 초기화로 검색어도 지운다', async () => {
    const { router } = await setup(['/exercises']);
    await findCount(`운동 ${SEED.length}개`);

    type('없는운동이름');

    expect(await findCount('운동 0개')).toBeInTheDocument();
    expect(screen.getByText('조건에 맞는 운동이 없어요')).toBeInTheDocument();
    expect(screen.getByText("'없는운동이름' 조건을 바꿔 보세요")).toBeInTheDocument();
    expect(screen.getByText('새 운동 만들기').closest('a')).toHaveAttribute(
      'href',
      '/exercises/new',
    );

    fireEvent.click(button('필터 초기화'));

    await waitFor(() => expect(search(router)).toBe(''));
    expect(await findCount(`운동 ${SEED.length}개`)).toBeInTheDocument();
    expect(input()).toHaveValue('');
  });

  it('AC-EX04-05 초성 검색은 하지 않는다(E-11)', async () => {
    await setup([`/exercises?q=${encodeURIComponent('ㄹㅍ')}`]);

    expect(await findCount('운동 0개')).toBeInTheDocument();
    expect(screen.getByText('조건에 맞는 운동이 없어요')).toBeInTheDocument();
  });

  it('X 버튼은 검색어를 지우고 입력칸에 초점을 둔다. 입력이 없으면 X가 없다', async () => {
    const { router } = await setup([`/exercises?muscle=CHEST&q=${encodeURIComponent('벤치')}`]);
    const chestBench = matching('벤치').filter((e) => e.primaryMuscle === 'CHEST');
    await findCount(`운동 ${chestBench.length}개`);

    fireEvent.click(screen.getByLabelText('검색어 지우기'));

    expect(input()).toHaveValue('');
    expect(input()).toHaveFocus();
    await waitFor(() => expect(search(router)).toBe('?muscle=CHEST'));
    expect(screen.queryByLabelText('검색어 지우기')).not.toBeInTheDocument();
  });

  it('50자를 넘는 입력은 받지 않는다', async () => {
    await setup(['/exercises?muscle=SHOULDERS']);
    await findCount(`운동 ${SHOULDER_SEEDS.length}개`);

    type('가'.repeat(55));

    expect([...input().value]).toHaveLength(50);
  });

  it('AC-EX04-06 선택 모드에서도 검색하고, 검색을 바꿔도 선택은 유지된다', async () => {
    const onPick = vi.fn();
    const { router } = await setup(['/routines/new', '/routines/new/exercises'], {
      routes: pickerRoutes({ target: 'routine', onPick }),
    });
    await findCount(`운동 ${SEED.length}개 / 0개 선택됨`);

    type('벤치');
    expect(await findCount(`운동 ${matching('벤치').length}개 / 0개 선택됨`)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/routines/new/exercises');
    expect(queryOf(router)).toBe('벤치');
    const benchPress = row('바벨 벤치프레스').querySelector('input');
    if (!benchPress) throw new Error('체크박스를 찾지 못함');
    fireEvent.click(benchPress);

    type('없는운동이름');
    expect(await findCount('운동 0개 / 1개 선택됨')).toBeInTheDocument();
    // 선택 모드 헤더에는 [+]가 없어 빈 결과에서도 새 운동 만들기를 두지 않는다.
    expect(screen.queryByText('새 운동 만들기')).not.toBeInTheDocument();

    fireEvent.click(button('1개 추가'));
    expect(onPick).toHaveBeenCalledWith([seedId('바벨 벤치프레스')]);
  });
});

describe('S-02 360px 레이아웃', () => {
  it('목록과 필터가 화면 폭을 넘지 않게 줄어들고, 넘치는 칩과 이름은 가로 스크롤 없이 처리한다', async () => {
    setViewportWidth(360);
    const { container } = await setup(['/exercises']);
    await findCount(`운동 ${SEED.length}개`);

    // 칩은 그룹 안에서만 가로 스크롤하고, 그룹은 남은 폭(minmax(0, 1fr))만 쓴다.
    for (const name of ['부위 필터', '장비 필터'] as const) {
      const group = toolbar(name);
      expect(group).toHaveAttribute('role', 'toolbar');
      expect(group).toHaveClass('overflow-x-auto');
      expect(group.closest('.grid')).toHaveClass('grid-cols-[2.75rem_minmax(0,1fr)]');
    }
    // 긴 이름·보조 줄은 말줄임하고 행은 min-w-0으로 줄어든다.
    const link = row('바벨 벤치프레스');
    expect(link.tagName).toBe('A');
    expect(link).toHaveClass('min-w-0');
    expect(within(link).getByText('바벨 벤치프레스')).toHaveClass('truncate');
    expect(link.querySelector('[data-slot="exercise-meta"]')).toHaveClass('truncate');
    // 고정 폭을 주는 인라인 스타일이 없다.
    const fixedWidth = [
      ...container.querySelectorAll<HTMLElement>('[data-screen="S-02"] *'),
    ].filter((el) => el.style.width !== '' || el.style.minWidth !== '');
    expect(fixedWidth).toEqual([]);
  });
});
