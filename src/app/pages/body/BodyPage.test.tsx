// S-14 체성분 (T8 5.1절, 6.3절 F-BM-03, S-14가 필요한 6.1·6.2·6.4절 항목). 오늘은 2026-10-01(목).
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

const TODAY = new Date(2026, 9, 1, 10, 0, 0);
const CREATED = '2026-09-01T00:00:00.000Z';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: TODAY });
});

afterEach(() => {
  act(() => notify.dismiss());
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

let seq = 0;
const nextId = (): UUID => `01999a3c-5555-7000-8000-${String(++seq).padStart(12, '0')}`;

/** 측정 기록. 값은 `[체중, 체지방률, 골격근량]` */
function record(
  measuredOn: string,
  [weightKg, bodyFatPercent = null, skeletalMuscleKg = null]: [
    number,
    (number | null)?,
    (number | null)?,
  ],
  id: UUID = nextId(),
): BodyMeasurement {
  return {
    id,
    createdAt: CREATED,
    updatedAt: CREATED,
    deletedAt: null,
    measuredOn,
    weightKg,
    bodyFatPercent,
    skeletalMuscleKg,
    note: '',
  };
}

async function setup(entries: string[], records: BodyMeasurement[] = []) {
  const db: FitnessDb = createTestDb();
  if (records.length > 0) await db.bodyMeasurements.bulkAdd(records);
  render(<AppToaster />);
  const view = renderAt(entries, { repositories: createTestRepositories(db) });
  return { ...view, db };
}

const chip = (name: string) => screen.getByRole('radio', { name });
const tab = (name: string) => screen.getByRole('tab', { name });
const chart = () => screen.getByRole('img', { name: /측정 \d+회$/ });

/** 목록 행 텍스트(공백 정리) */
async function rows(): Promise<string[]> {
  const list = await screen.findByRole('list', { name: '측정 기록 목록' });
  return within(list)
    .getAllByRole('listitem')
    .map((li) => li.textContent?.replace(/\s+/g, ' ').trim() ?? '');
}

const summary = () =>
  document.querySelector('[data-slot="body-summary"]')?.textContent?.replace(/\s+/g, ' ').trim();

describe('S-14 추이 그래프 (T8 6.3절 F-BM-03)', () => {
  it('AC-BM-03-1 기간 필터: URL range가 바뀌고 그래프·목록이 기간 안 기록만 보인다', async () => {
    const { router } = await setup(
      ['/body?range=1y'],
      [
        record('2026-06-30', [74.0]),
        record('2026-07-01', [73.6]),
        record('2026-09-01', [73.0]),
        record('2026-10-01', [72.4]),
      ],
    );
    expect(await rows()).toHaveLength(4);

    fireEvent.click(chip('3개월'));
    await waitFor(() => expect(router.state.location.search).toBe('?range=3m'));
    expect(chip('3개월')).toHaveAttribute('aria-checked', 'true');
    await waitFor(async () => expect(await rows()).toHaveLength(3));
    expect((await rows()).join('|')).not.toContain('6월 30일');
    expect(chart()).toHaveAccessibleName('3개월 체중 73.6 kg에서 72.4 kg, 1.2 kg 감소, 측정 3회');
    expect(screen.getByRole('heading', { name: '측정 기록 3건' })).toBeInTheDocument();

    fireEvent.click(chip('1개월'));
    await waitFor(() => expect(router.state.location.search).toBe('?range=1m'));
    await waitFor(async () => expect(await rows()).toHaveLength(2));
    expect(chart()).toHaveAccessibleName(/측정 2회$/);

    fireEvent.click(chip('전체'));
    await waitFor(() => expect(router.state.location.search).toBe('?range=all'));
    await waitFor(async () => expect(await rows()).toHaveLength(4));
    expect(chart()).toHaveAccessibleName('전체 체중 74.0 kg에서 72.4 kg, 1.6 kg 감소, 측정 4회');
  });

  it('URL의 기간·지표는 새로 열어도 유지되고, 알 수 없는 값은 기본값으로 바꾼다', async () => {
    await setup(['/body?range=1m&metric=composition'], [record('2026-09-20', [72.0, 20.0, 32.0])]);
    expect(await screen.findByRole('tab', { name: '골격근/지방' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(chip('1개월')).toHaveAttribute('aria-checked', 'true');
    cleanup();

    const { router } = await setup(['/body?range=2w&metric=bmi'], [record('2026-09-20', [72.0])]);
    await waitFor(() => expect(router.state.location.search).toBe('?range=3m&metric=weight'));
    expect(await screen.findByRole('tab', { name: '체중' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(chip('3개월')).toHaveAttribute('aria-checked', 'true');
  });

  it('기본은 3개월·체중이고, 지표 탭을 바꾸면 URL metric이 바뀐다', async () => {
    const { router } = await setup(['/body'], [record('2026-09-20', [72.0, 20.0, 32.0])]);
    expect(await screen.findByRole('tab', { name: '체중' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(chip('3개월')).toHaveAttribute('aria-checked', 'true');

    fireEvent.click(tab('골격근/지방'));
    await waitFor(() => expect(router.state.location.search).toBe('?metric=composition'));
    expect(tab('골격근/지방')).toHaveAttribute('aria-selected', 'true');
  });

  it('AC-BM-03-2 측정하지 않은 날은 점을 만들지 않는다(그래프 측정 2회)', async () => {
    await setup(['/body?range=1m'], [record('2026-09-01', [74.0]), record('2026-09-15', [73.0])]);
    await rows();
    expect(chart()).toHaveAccessibleName('1개월 체중 74.0 kg에서 73.0 kg, 1.0 kg 감소, 측정 2회');
  });

  it('AC-BM-03-3 골격근/지방 보기: 세 계열 요약·범례, 빠진 항목은 목록에서 –', async () => {
    await setup(
      ['/body?metric=composition'],
      [
        record('2026-09-01', [72.0, 20.0, 32.0]),
        record('2026-09-08', [71.5]),
        record('2026-09-15', [71.0, 19.0, 32.5]),
      ],
    );
    const list = await rows();
    expect(list[1]).toBe('9월 8일 (화) 체중 71.5 kg 체지방률 – 골격근량 – 체지방량 –');
    expect(summary()).toBe('체중 71.0 kg 골격근량 32.5 kg 체지방량 13.5 kg 9월 15일 (화)');
    expect(screen.queryByText(/변화/)).not.toBeInTheDocument();
    expect(chart()).toHaveAccessibleName(
      '3개월 골격근/지방, 체중 71.0 kg, 골격근량 32.5 kg, 체지방량 13.5 kg, 측정 3회',
    );

    const legend = screen.getByRole('list', { name: '계열 보이기' });
    const muscle = within(legend).getByRole('button', { name: '골격근량' });
    expect(muscle).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(muscle);
    expect(muscle).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(muscle);
    expect(muscle).toHaveAttribute('aria-pressed', 'true');
  });

  it('골격근/지방 보기에서 값이 없는 계열은 범례에 (기록 없음)을 붙인다', async () => {
    await setup(
      ['/body?metric=composition'],
      [record('2026-09-01', [72.0, 20.0]), record('2026-09-10', [71.8])],
    );
    await rows();
    const legend = screen.getByRole('list', { name: '계열 보이기' });
    expect(within(legend).getByRole('button', { name: '골격근량 (기록 없음)' })).toBeDisabled();
    expect(within(legend).getByRole('button', { name: '체지방량' })).toBeEnabled();
    // 체지방량은 체지방률이 있던 9월 1일 값이라 날짜를 붙인다
    expect(summary()).toBe('체중 71.8 kg 골격근량 – 체지방량 14.4 kg (9월 1일) 9월 10일 (목)');
  });

  it('AC-BM-03-4 체지방률 값이 없으면 그래프 자리에 안내, 목록은 그대로', async () => {
    await setup(
      ['/body'],
      ['2026-07-10', '2026-08-01', '2026-08-20', '2026-09-10', '2026-09-30'].map((d) =>
        record(d, [72.0]),
      ),
    );
    await rows();
    fireEvent.click(tab('체지방률'));

    expect(await screen.findByText('이 기간에 체지방률 기록이 없어요')).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /측정/ })).not.toBeInTheDocument();
    expect(await rows()).toHaveLength(5);
  });

  it('AC-BM-03-5 기간 안 기록이 없으면 안내와 전체 기간 보기, 누르면 range=all', async () => {
    const { router } = await setup(['/body?range=1m'], [record('2026-05-01', [73.0])]);

    expect(await screen.findByText('이 기간에 측정 기록이 없어요')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: '측정 기록 목록' })).not.toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /측정/ })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '전체 기간 보기' }));
    await waitFor(() => expect(router.state.location.search).toBe('?range=all'));
    expect(await rows()).toHaveLength(1);
  });

  it('AC-BM-03-5 기록이 0건이면 EmptyState와 측정 추가만 보인다', async () => {
    const { router } = await setup(['/body']);

    expect(await screen.findByText('측정 기록이 없어요')).toBeInTheDocument();
    expect(screen.getByText('체중만 입력해도 그래프가 그려져요')).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: '3개월' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.queryByRole('list', { name: '측정 기록 목록' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '측정 추가' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/body/new'));
  });

  it('AC-BM-03-6 기간 변화량: 반올림 전 값으로 빼고 감소 화살표와 함께 보인다', async () => {
    await setup(
      ['/body'],
      [record('2026-07-05', [73.95]), record('2026-08-20', [73.0]), record('2026-10-01', [72.4])],
    );
    await rows();
    expect(summary()).toBe('72.4 kg 10월 1일 (목) 3개월 변화 -1.6 kg');
    expect(screen.getByRole('img', { name: '감소' })).toBeInTheDocument();
  });

  it('AC-BM-03-6 기간 안 값이 1개면 변화량은 –', async () => {
    await setup(['/body'], [record('2026-09-20', [72.4])]);
    await rows();
    expect(summary()).toBe('72.4 kg 9월 20일 (일) 3개월 변화 –');
    expect(screen.queryByRole('img', { name: /감소|증가/ })).not.toBeInTheDocument();
  });

  it('체지방률 보기의 변화량은 % 형식, 증가 화살표', async () => {
    await setup(
      ['/body?metric=fatPercent'],
      [
        record('2026-08-01', [72.0, 18.5]),
        record('2026-08-20', [72.0]),
        record('2026-09-01', [72.0, 19.0]),
      ],
    );
    await rows();
    expect(summary()).toBe('19.0% 9월 1일 (화) 3개월 변화 +0.5%');
    expect(screen.getByRole('img', { name: '증가' })).toBeInTheDocument();
    expect(chart()).toHaveAccessibleName('3개월 체지방률 18.5%에서 19.0%, 0.5% 증가, 측정 3회');
  });

  it('AC-BM-03-7 기록을 눌러 수정하고 저장하면 range·metric이 유지된 S-14로 돌아온다', async () => {
    const id = nextId();
    const { router, db } = await setup(
      ['/body?range=1y&metric=composition'],
      [record('2026-09-29', [72.8], id)],
    );
    const list = await screen.findByRole('list', { name: '측정 기록 목록' });
    fireEvent.click(within(list).getByRole('link'));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/body/${id}/edit`));

    const weight = await screen.findByRole('spinbutton', { name: '체중' });
    fireEvent.focus(weight);
    fireEvent.change(weight, { target: { value: '72.6' } });
    fireEvent.blur(weight);
    fireEvent.click(screen.getByRole('button', { name: '저장' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/body'));
    expect(router.state.location.search).toBe('?range=1y&metric=composition');
    expect((await db.bodyMeasurements.get(id))?.weightKg).toBe(72.6);
    // AC-BM-04-1 목록에 바뀐 값이 반영된다
    await waitFor(async () => expect((await rows())[0]).toContain('체중 72.6 kg'));
  });
});

describe('S-14 기록 목록 (T8 5.1절 #6·#7)', () => {
  it('최신순, 오늘·어제 상대 표기, 체지방량 계산값', async () => {
    await setup(
      ['/body'],
      [
        record('2026-09-29', [72.8]),
        record('2026-10-01', [72.4, 18.5, 33.1]),
        record('2026-09-30', [72.6]),
      ],
    );
    expect(await rows()).toEqual([
      '오늘 체중 72.4 kg 체지방률 18.5% 골격근량 33.1 kg 체지방량 13.4 kg',
      '어제 체중 72.6 kg 체지방률 – 골격근량 – 체지방량 –',
      '9월 29일 (화) 체중 72.8 kg 체지방률 – 골격근량 – 체지방량 –',
    ]);
    expect(screen.getByRole('heading', { name: '측정 기록 3건' })).toBeInTheDocument();
  });

  it('헤더 + 는 S-15 새 측정으로 간다', async () => {
    const { router } = await setup(['/body'], [record('2026-09-29', [72.8])]);
    await rows();
    fireEvent.click(screen.getByRole('link', { name: '측정 추가' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/body/new'));
  });

  it('행 메뉴 수정은 S-15 수정으로 간다', async () => {
    const id = nextId();
    const { router } = await setup(['/body'], [record('2026-09-29', [72.8], id)]);
    await rows();
    fireEvent.keyDown(screen.getByRole('button', { name: '9월 29일 기록 메뉴' }), { key: 'Enter' });
    fireEvent.click(await screen.findByRole('menuitem', { name: '수정' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/body/${id}/edit`));
  });

  it('AC-BM-04-7 행 메뉴 삭제: S-14에 머문 채 행과 그래프 점이 빠지고, 실행 취소로 돌아온다', async () => {
    const id = nextId();
    const { router, db } = await setup(
      ['/body'],
      [record('2026-09-29', [72.8]), record('2026-10-01', [72.4], id)],
    );
    expect(await rows()).toHaveLength(2);

    fireEvent.keyDown(screen.getByRole('button', { name: '10월 1일 기록 메뉴' }), { key: 'Enter' });
    fireEvent.click(await screen.findByRole('menuitem', { name: '삭제' }));
    const dialog = await screen.findByRole('alertdialog', { name: '측정 기록을 삭제할까요?' });
    fireEvent.click(within(dialog).getByRole('button', { name: '삭제' }));

    await waitFor(async () => expect(await rows()).toHaveLength(1));
    expect(router.state.location.pathname).toBe('/body');
    expect(chart()).toHaveAccessibleName(/측정 1회$/);
    expect((await db.bodyMeasurements.get(id))?.deletedAt).not.toBeNull();

    fireEvent.click(await screen.findByRole('button', { name: '실행 취소' }));
    await waitFor(async () => expect(await rows()).toHaveLength(2));
  });

  it('AC-BM-02-3 체지방량은 저장된 체중·체지방률로 그때그때 계산한다', async () => {
    const id = nextId();
    const { db } = await setup(['/body'], [record('2026-10-01', [75.0, 18.5], id)]);
    expect((await rows())[0]).toContain('체지방량 13.9 kg');

    await db.bodyMeasurements.update(id, { weightKg: 80.0 });
    await waitFor(async () => expect((await rows())[0]).toContain('체지방량 14.8 kg'));
  });

  it('AC-BM-01-1 S-15에서 체중만 저장하면 목록 맨 위에 오늘 기록이 보인다', async () => {
    const { router } = await setup(['/body', '/body/new'], [record('2026-09-29', [72.8])]);
    const weight = await screen.findByRole('spinbutton', { name: '체중' });
    fireEvent.focus(weight);
    fireEvent.change(weight, { target: { value: '72.4' } });
    fireEvent.blur(weight);
    fireEvent.click(screen.getByRole('button', { name: '저장' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/body'));
    await waitFor(async () =>
      expect((await rows())[0]).toBe('오늘 체중 72.4 kg 체지방률 – 골격근량 – 체지방량 –'),
    );
  });
});
