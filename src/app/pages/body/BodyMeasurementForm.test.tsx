import {
  act,
  cleanup,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FitnessDb } from '@/data/dexie/db';
import type { BodyMeasurement, UUID } from '@/domain/types';
import { createTestDb } from '@/test/db';
import { AppToaster, notify } from '@/ui/components/common';
import { createTestRepositories, renderAt } from '../../testUtils';

vi.setConfig({ testTimeout: 30_000 });
configure({ asyncUtilTimeout: 10_000 });

// 오늘은 2026-10-01(목) 로컬 10시. Date만 가짜로 두어 IndexedDB와 RTL 대기는 진짜 타이머로 돈다.
const TODAY = new Date(2026, 9, 1, 10, 0, 0);
const CREATED = '2026-09-01T00:00:00.000Z';
const A: UUID = '01999a3c-3333-7000-8000-00000000000a';
const B: UUID = '01999a3c-3333-7000-8000-00000000000b';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: TODAY });
});

afterEach(() => {
  act(() => notify.dismiss());
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function record(
  id: UUID,
  measuredOn: string,
  values: Partial<BodyMeasurement> = {},
): BodyMeasurement {
  return {
    id,
    createdAt: CREATED,
    updatedAt: CREATED,
    deletedAt: null,
    measuredOn,
    weightKg: 72.8,
    bodyFatPercent: null,
    skeletalMuscleKg: null,
    note: '',
    ...values,
  };
}

async function setup(entries: string[], records: BodyMeasurement[] = []) {
  const db: FitnessDb = createTestDb();
  if (records.length > 0) await db.bodyMeasurements.bulkAdd(records);
  const repositories = createTestRepositories(db);
  render(<AppToaster />);
  const view = renderAt(entries, { repositories });
  return { ...view, db, repo: repositories.bodyMeasurements };
}

const spin = (label: string) => screen.getByRole('spinbutton', { name: label }) as HTMLInputElement;
const formReady = () => screen.findByRole('spinbutton', { name: '체중' });
const saveButton = () => screen.getByRole('button', { name: '저장' });
const dateInput = () => screen.getByLabelText('측정일') as HTMLInputElement;

/** 입력칸에 값을 넣고 벗어난다 */
function type(label: string, value: string) {
  const input = spin(label);
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
}

function pickDate(value: string) {
  fireEvent.change(dateInput(), { target: { value } });
}

async function aliveOn(db: FitnessDb, measuredOn: string) {
  const rows = await db.bodyMeasurements.where('measuredOn').equals(measuredOn).toArray();
  return rows.filter((m) => m.deletedAt === null);
}

describe('S-15 새 측정 (T8 6.1절 F-BM-01)', () => {
  it('AC-BM-01-1 체중만 입력해 저장하면 1건이 생기고 S-14로 간다', async () => {
    const { db, router } = await setup(['/body', '/body/new']);
    await formReady();
    expect(spin('체중')).toHaveFocus();
    expect(dateInput().value).toBe('2026-10-01');

    type('체중', '72.4');
    fireEvent.click(saveButton());

    await waitFor(() => expect(router.state.location.pathname).toBe('/body'));
    const rows = await db.bodyMeasurements.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      measuredOn: '2026-10-01',
      weightKg: 72.4,
      bodyFatPercent: null,
      skeletalMuscleKg: null,
      note: '',
      deletedAt: null,
    });
    expect(screen.queryByRole('alertdialog', { name: '변경 사항을 버릴까요?' })).toBeNull();
  });

  it('AC-BM-01-2 체중을 비우고 저장하면 오류를 보이고 체중 칸으로 포커스한다', async () => {
    const { db, router } = await setup(['/body', '/body/new']);
    await formReady();
    fireEvent.click(screen.getByLabelText(/^메모/));

    fireEvent.click(saveButton());

    expect(await screen.findByText('체중을 입력해 주세요')).toBeInTheDocument();
    await waitFor(() => expect(spin('체중')).toHaveFocus());
    expect(router.state.location.pathname).toBe('/body/new');
    expect(await db.bodyMeasurements.count()).toBe(0);
  });

  it('AC-BM-01-3 범위 밖 체중 7은 자르지 않고 오류로 보이며 저장되지 않는다', async () => {
    const { db } = await setup(['/body', '/body/new']);
    await formReady();

    type('체중', '7');

    expect(spin('체중').value).toBe('7');
    expect(
      await screen.findByText('체중은 20.0~300.0 kg 사이로 입력해 주세요'),
    ).toBeInTheDocument();
    fireEvent.click(saveButton());
    await waitFor(() => expect(spin('체중')).toHaveFocus());
    expect(await db.bodyMeasurements.count()).toBe(0);
  });

  it('AC-BM-01-4 72.46은 72.5로 반올림해 저장한다', async () => {
    const { db, router } = await setup(['/body', '/body/new']);
    await formReady();

    type('체중', '72.46');
    expect(spin('체중').value).toBe('72.5');
    fireEvent.click(saveButton());

    await waitFor(() => expect(router.state.location.pathname).toBe('/body'));
    expect((await db.bodyMeasurements.toArray())[0].weightKg).toBe(72.5);
  });

  it('AC-BM-01-5 측정일은 오늘 이후·2000-01-01 이전을 고를 수 없고, Repository도 미래 날짜를 거부한다', async () => {
    const { db, repo } = await setup(['/body', '/body/new']);
    await formReady();
    expect(dateInput()).toHaveAttribute('max', '2026-10-01');
    expect(dateInput()).toHaveAttribute('min', '2000-01-01');

    pickDate('2026-10-02');
    type('체중', '72.4');
    fireEvent.click(saveButton());
    expect(await screen.findByText('미래 날짜는 선택할 수 없어요')).toBeInTheDocument();

    await expect(
      repo.save({
        measuredOn: '2026-10-02',
        weightKg: 72.4,
        bodyFatPercent: null,
        skeletalMuscleKg: null,
        note: '',
      }),
    ).rejects.toThrow('미래 날짜는 선택할 수 없어요');
    expect(await db.bodyMeasurements.count()).toBe(0);
  });

  it('AC-BM-01-6 홈에서 들어왔는데 오늘 기록이 있으면 안내와 기존 기록 수정하기가 보인다', async () => {
    await setup(['/', '/body/new?from=home'], [record(A, '2026-10-01')]);
    await formReady();

    expect(await screen.findByText('10월 1일 기록이 이미 있어요')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '기존 기록 수정하기' })).toBeInTheDocument();
  });

  it('AC-BM-01-7 같은 날짜로 저장하면 덮어쓰기 확인 뒤 기존 레코드 1건이 바뀌고, 실행 취소로 되돌린다', async () => {
    const existing = record(A, '2026-10-01', {
      weightKg: 72.8,
      bodyFatPercent: 18.9,
      skeletalMuscleKg: 33.0,
    });
    const { db, router } = await setup(['/body', '/body/new'], [existing]);
    await formReady();

    type('체중', '72.4');
    type('체지방률', '18.5');
    fireEvent.click(saveButton());

    const dialog = await screen.findByRole('alertdialog', { name: '10월 1일 기록을 바꿀까요?' });
    expect(within(dialog).getByText('체중 72.8 kg → 72.4 kg')).toBeInTheDocument();
    expect(within(dialog).getByText('체지방률 18.9% → 18.5%')).toBeInTheDocument();
    expect(within(dialog).getByText('골격근량 33.0 kg → 비움')).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: '바꾸기' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/body'));
    const alive = await aliveOn(db, '2026-10-01');
    expect(alive).toHaveLength(1);
    expect(alive[0]).toMatchObject({
      id: A,
      createdAt: CREATED,
      weightKg: 72.4,
      bodyFatPercent: 18.5,
      skeletalMuscleKg: null,
    });
    expect(alive[0].updatedAt).not.toBe(CREATED);
    expect(await db.bodyMeasurements.count()).toBe(1);

    expect(await screen.findByText('10월 1일 기록을 바꿨어요')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '실행 취소' }));
    await waitFor(async () =>
      expect(await db.bodyMeasurements.get(A)).toMatchObject({
        weightKg: 72.8,
        bodyFatPercent: 18.9,
        skeletalMuscleKg: 33.0,
      }),
    );
  });

  it('덮어쓰기 확인에서 취소하면 다이얼로그만 닫히고 입력 값이 남는다', async () => {
    const { db, router } = await setup(['/body', '/body/new'], [record(A, '2026-10-01')]);
    await formReady();
    type('체중', '72.4');
    fireEvent.click(saveButton());

    const dialog = await screen.findByRole('alertdialog', { name: '10월 1일 기록을 바꿀까요?' });
    fireEvent.click(within(dialog).getByRole('button', { name: '취소' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(router.state.location.pathname).toBe('/body/new');
    expect(spin('체중').value).toBe('72.4');
    expect((await db.bodyMeasurements.get(A))?.weightKg).toBe(72.8);
  });

  it('AC-BM-01-8 값을 입력하지 않았으면 기존 기록 수정하기로 바로 수정 화면에 replace 이동한다', async () => {
    const { router } = await setup(
      ['/body', '/body/new'],
      [record(A, '2026-10-01', { weightKg: 72.8, bodyFatPercent: 18.9 })],
    );
    await formReady();

    fireEvent.click(await screen.findByRole('button', { name: '기존 기록 수정하기' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(`/body/${A}/edit`));
    expect(await screen.findByRole('heading', { name: '측정 수정' })).toBeInTheDocument();
    expect(spin('체중').value).toBe('72.8');
    expect(spin('체지방률').value).toBe('18.9');
    // replace라 뒤로 가면 S-14다.
    act(() => void router.navigate(-1));
    await waitFor(() => expect(router.state.location.pathname).toBe('/body'));
  });

  it('입력한 값이 있으면 기존 기록 수정하기 전에 변경 사항을 버릴지 묻는다', async () => {
    const { router } = await setup(['/body', '/body/new'], [record(A, '2026-10-01')]);
    await formReady();
    type('체중', '70');

    fireEvent.click(await screen.findByRole('button', { name: '기존 기록 수정하기' }));
    const dialog = await screen.findByRole('alertdialog', { name: '변경 사항을 버릴까요?' });
    fireEvent.click(within(dialog).getByRole('button', { name: '버리기' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(`/body/${A}/edit`));
  });

  it('홈에서 들어와 저장하면 홈으로 돌아간다', async () => {
    const { db, router } = await setup(['/', '/body/new?from=home']);
    await formReady();

    type('체중', '72.4');
    fireEvent.click(saveButton());

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    expect(await db.bodyMeasurements.count()).toBe(1);
  });

  it('홈에서 들어와 덮어쓰면 홈으로 돌아간다', async () => {
    const { router } = await setup(['/', '/body/new?from=home'], [record(A, '2026-10-01')]);
    await formReady();
    type('체중', '72.4');
    fireEvent.click(saveButton());
    const dialog = await screen.findByRole('alertdialog', { name: '10월 1일 기록을 바꿀까요?' });
    fireEvent.click(within(dialog).getByRole('button', { name: '바꾸기' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });
});

describe('S-15 체성분 (T8 6.2절 F-BM-02)', () => {
  it('AC-BM-02-1 체성분을 함께 저장하고 체지방량 필드는 저장하지 않는다', async () => {
    const { db, router } = await setup(['/body', '/body/new']);
    await formReady();

    type('체중', '72.4');
    type('체지방률', '18.5');
    type('골격근량', '33.1');
    fireEvent.click(saveButton());

    await waitFor(() => expect(router.state.location.pathname).toBe('/body'));
    const [saved] = await db.bodyMeasurements.toArray();
    expect(saved).toMatchObject({ weightKg: 72.4, bodyFatPercent: 18.5, skeletalMuscleKg: 33.1 });
    expect(Object.keys(saved).some((key) => /fatmass/i.test(key))).toBe(false);
  });

  it('AC-BM-02-2 체지방량을 계산해 보이고, 체지방률을 지우면 숨긴다', async () => {
    await setup(['/body', '/body/new']);
    await formReady();

    type('체중', '72.4');
    expect(screen.queryByText('체지방량')).toBeNull();
    type('체지방률', '18.5');
    expect(screen.getByText('13.4 kg')).toBeInTheDocument();
    expect(screen.getByText('(자동 계산)')).toBeInTheDocument();

    type('체지방률', '');
    expect(screen.queryByText('(자동 계산)')).toBeNull();
  });

  it('체중 72.8, 체지방률 19.1이면 체지방량 13.9 kg이 미리 보인다', async () => {
    await setup(['/body', '/body/new']);
    await formReady();

    type('체중', '72.8');
    type('체지방률', '19.1');

    expect(screen.getByText('체지방량')).toBeInTheDocument();
    expect(screen.getByText('13.9 kg')).toBeInTheDocument();
  });

  it('AC-BM-02-4 체지방률·골격근량 범위 밖이면 오류를 보이고 저장되지 않는다', async () => {
    const { db } = await setup(['/body', '/body/new']);
    await formReady();
    type('체중', '72.4');

    type('체지방률', '80');
    expect(
      await screen.findByText('체지방률은 1.0~75.0% 사이로 입력해 주세요'),
    ).toBeInTheDocument();
    type('골격근량', '3');
    expect(
      await screen.findByText('골격근량은 5.0~100.0 kg 사이로 입력해 주세요'),
    ).toBeInTheDocument();

    fireEvent.click(saveButton());
    await waitFor(() => expect(spin('체지방률')).toHaveFocus());
    expect(await db.bodyMeasurements.count()).toBe(0);
  });

  it('AC-BM-02-5 골격근량이 체중보다 크면 골격근량 필드에 오류를 보인다', async () => {
    const { db } = await setup(['/body', '/body/new']);
    await formReady();
    type('체중', '50');

    type('골격근량', '55');

    expect(await screen.findByText('골격근량은 체중보다 클 수 없어요')).toBeInTheDocument();
    expect(spin('골격근량')).toHaveAttribute('aria-invalid', 'true');
    fireEvent.click(saveButton());
    await waitFor(() => expect(spin('골격근량')).toHaveFocus());
    expect(await db.bodyMeasurements.count()).toBe(0);

    // 체중을 고치면 교차 검증 오류가 바로 사라진다.
    type('체중', '60');
    await waitFor(() => expect(screen.queryByText('골격근량은 체중보다 클 수 없어요')).toBeNull());
  });

  it('AC-BM-02-6 체지방량과 골격근량의 합이 체중보다 크면 오류를 보인다', async () => {
    const { db } = await setup(['/body', '/body/new']);
    await formReady();
    type('체중', '60');
    type('체지방률', '50');

    type('골격근량', '35');

    expect(
      await screen.findByText(
        '체지방량(30.0 kg)과 골격근량의 합이 체중보다 커요. 값을 확인해 주세요',
      ),
    ).toBeInTheDocument();
    fireEvent.click(saveButton());
    await waitFor(() => expect(spin('골격근량')).toHaveFocus());
    expect(await db.bodyMeasurements.count()).toBe(0);
  });

  it('AC-BM-02-7 수정 화면에서 체지방률을 지우면 null로 저장하고 골격근량은 유지한다', async () => {
    const { db, router } = await setup(
      ['/body', `/body/${A}/edit`],
      [record(A, '2026-10-01', { weightKg: 72.4, bodyFatPercent: 18.5, skeletalMuscleKg: 33.1 })],
    );
    await formReady();

    type('체지방률', '');
    fireEvent.click(saveButton());

    await waitFor(() => expect(router.state.location.pathname).toBe('/body'));
    expect(await db.bodyMeasurements.get(A)).toMatchObject({
      bodyFatPercent: null,
      skeletalMuscleKg: 33.1,
    });
  });

  it('빈 칸에서 +를 누르면 최근 기록 값에서 시작하고 placeholder로 최근 값을 보인다', async () => {
    await setup(
      ['/body', '/body/new'],
      [record(A, '2026-09-29', { weightKg: 72.8, bodyFatPercent: 18.9 })],
    );
    await formReady();
    await waitFor(() => expect(spin('체중')).toHaveAttribute('placeholder', '72.8'));
    expect(spin('골격근량')).not.toHaveAttribute('placeholder');

    fireEvent.click(screen.getByRole('button', { name: '체지방률 0.1% 늘리기' }));
    fireEvent.click(screen.getByRole('button', { name: '골격근량 0.1 kg 늘리기' }));

    expect(spin('체지방률').value).toBe('19');
    expect(spin('골격근량').value).toBe('30.1');
  });
});

describe('S-15 수정·삭제 (T8 6.4절 F-BM-04)', () => {
  it('AC-BM-04-1 체중을 바꿔 저장하면 같은 레코드를 갱신한다', async () => {
    const { db, router } = await setup(['/body', `/body/${B}/edit`], [record(B, '2026-09-29')]);
    await formReady();
    expect(screen.getByRole('heading', { name: '측정 수정' })).toBeInTheDocument();

    type('체중', '72.6');
    fireEvent.click(saveButton());

    await waitFor(() => expect(router.state.location.pathname).toBe('/body'));
    const rows = await db.bodyMeasurements.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: B, weightKg: 72.6, createdAt: CREATED });
    expect(rows[0].updatedAt).not.toBe(CREATED);
  });

  it('AC-BM-04-2 다른 기록이 있는 날짜로 바꾸면 오류를 보이고, 비어 있는 날짜로 바꾸면 저장된다', async () => {
    const { db, router } = await setup(
      ['/body', `/body/${B}/edit`],
      [record(B, '2026-09-29'), record(A, '2026-10-01')],
    );
    await formReady();

    pickDate('2026-10-01');
    expect(await screen.findByText('10월 1일에는 이미 기록이 있어요')).toBeInTheDocument();
    fireEvent.click(saveButton());
    await waitFor(() => expect(saveButton()).not.toHaveAttribute('aria-busy'));
    expect(router.state.location.pathname).toBe(`/body/${B}/edit`);
    expect((await db.bodyMeasurements.get(B))?.measuredOn).toBe('2026-09-29');

    pickDate('2026-09-30');
    await waitFor(() => expect(screen.queryByText('10월 1일에는 이미 기록이 있어요')).toBeNull());
    fireEvent.click(saveButton());

    await waitFor(() => expect(router.state.location.pathname).toBe('/body'));
    expect((await db.bodyMeasurements.get(B))?.measuredOn).toBe('2026-09-30');
  });

  it('AC-BM-04-3 메모만 바꾸면 건드리지 않은 체중 72.35를 그대로 둔다', async () => {
    const { db, router } = await setup(
      ['/body', `/body/${A}/edit`],
      [record(A, '2026-10-01', { weightKg: 72.35 })],
    );
    await formReady();
    expect(spin('체중').value).toBe('72.4');
    // 체중 칸을 거쳐 가기만 해도 값은 바뀌지 않는다.
    fireEvent.focus(spin('체중'));
    fireEvent.blur(spin('체중'));

    fireEvent.change(screen.getByLabelText(/^메모/), { target: { value: '공복' } });
    fireEvent.click(saveButton());

    await waitFor(() => expect(router.state.location.pathname).toBe('/body'));
    expect(await db.bodyMeasurements.get(A)).toMatchObject({ weightKg: 72.35, note: '공복' });
  });

  it('바꾼 값이 없으면 저장을 눌러도 쓰지 않고 돌아간다', async () => {
    const { db, router } = await setup(['/body', `/body/${A}/edit`], [record(A, '2026-10-01')]);
    await formReady();

    fireEvent.click(saveButton());

    await waitFor(() => expect(router.state.location.pathname).toBe('/body'));
    expect((await db.bodyMeasurements.get(A))?.updatedAt).toBe(CREATED);
  });

  it('AC-BM-04-4 체중을 바꾸고 뒤로 가면 변경 사항을 버릴지 묻고, 버리면 저장 없이 이전 화면으로 간다', async () => {
    const { db, router } = await setup(['/body', `/body/${A}/edit`], [record(A, '2026-10-01')]);
    await formReady();
    type('체중', '70');

    fireEvent.click(screen.getByRole('button', { name: '뒤로' }));
    const dialog = await screen.findByRole('alertdialog', { name: '변경 사항을 버릴까요?' });
    fireEvent.click(within(dialog).getByRole('button', { name: '버리기' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/body'));
    expect((await db.bodyMeasurements.get(A))?.weightKg).toBe(72.8);
  });

  it('AC-BM-04-5 더보기 삭제는 soft delete 후 /body로 replace하고, 실행 취소로 되살린다', async () => {
    const { db, router } = await setup(
      ['/body', `/body/${A}/edit`],
      [record(A, '2026-10-01', { weightKg: 72.4 })],
    );
    await formReady();

    fireEvent.keyDown(screen.getByRole('button', { name: '더보기' }), { key: 'Enter' });
    fireEvent.click(await screen.findByRole('menuitem', { name: '삭제' }));
    const dialog = await screen.findByRole('alertdialog', { name: '측정 기록을 삭제할까요?' });
    expect(
      within(dialog).getByText('10월 1일 체중 72.4 kg 기록이 삭제되고 그래프에서 빠져요.'),
    ).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: '삭제' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/body'));
    expect(router.state.historyAction).toBe('REPLACE');
    expect((await db.bodyMeasurements.get(A))?.deletedAt).not.toBeNull();

    expect(await screen.findByText('측정 기록을 삭제했어요')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '실행 취소' }));
    await waitFor(async () => expect((await db.bodyMeasurements.get(A))?.deletedAt).toBeNull());
  });

  it('AC-BM-04-6 삭제 뒤 같은 날짜에 새 기록이 생기면 실행 취소해도 되살리지 않는다', async () => {
    const { db, router } = await setup(['/body', `/body/${A}/edit`], [record(A, '2026-10-01')]);
    await formReady();
    fireEvent.keyDown(screen.getByRole('button', { name: '더보기' }), { key: 'Enter' });
    fireEvent.click(await screen.findByRole('menuitem', { name: '삭제' }));
    const dialog = await screen.findByRole('alertdialog', { name: '측정 기록을 삭제할까요?' });
    fireEvent.click(within(dialog).getByRole('button', { name: '삭제' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/body'));

    // 같은 날짜로 새 측정: 중복 안내 없이 새 레코드가 생긴다.
    act(() => void router.navigate('/body/new'));
    await formReady();
    expect(screen.queryByText('10월 1일 기록이 이미 있어요')).toBeNull();
    type('체중', '71');
    fireEvent.click(saveButton());
    await waitFor(() => expect(router.state.location.pathname).toBe('/body'));
    const alive = await aliveOn(db, '2026-10-01');
    expect(alive).toHaveLength(1);
    expect(alive[0].id).not.toBe(A);

    fireEvent.click(screen.getAllByRole('button', { name: '실행 취소' })[0]);
    expect(
      await screen.findByText('같은 날짜에 새 기록이 있어 되돌릴 수 없어요'),
    ).toBeInTheDocument();
    expect((await db.bodyMeasurements.get(A))?.deletedAt).not.toBeNull();
  });

  it('AC-BM-04-8 삭제 확인에서 취소하면 레코드가 바뀌지 않는다', async () => {
    const { db } = await setup(['/body', `/body/${A}/edit`], [record(A, '2026-10-01')]);
    await formReady();
    fireEvent.keyDown(screen.getByRole('button', { name: '더보기' }), { key: 'Enter' });
    fireEvent.click(await screen.findByRole('menuitem', { name: '삭제' }));
    const dialog = await screen.findByRole('alertdialog', { name: '측정 기록을 삭제할까요?' });

    fireEvent.click(within(dialog).getByRole('button', { name: '취소' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(await db.bodyMeasurements.get(A)).toMatchObject({ deletedAt: null, updatedAt: CREATED });
  });

  it('삭제된 기록의 수정 화면으로 들어오면 /body로 replace하고 안내한다', async () => {
    const { router } = await setup(
      ['/body', `/body/${A}/edit`],
      [record(A, '2026-10-01', { deletedAt: '2026-09-30T00:00:00.000Z' })],
    );

    await waitFor(() => expect(router.state.location.pathname).toBe('/body'));
    expect(await screen.findByText('삭제된 기록이에요')).toBeInTheDocument();
  });
});
