import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import {
  addMeasurement,
  completeSet,
  enterSet,
  exportBackup,
  finishSession,
  importBackupOverwrite,
  openTab,
  prepareRoutine,
  resetAppData,
  skipRest,
  startTodayRoutine,
} from './support/app.ts';
import { expect, test } from './support/fixtures.ts';
import { startClock } from './support/time.ts';

const ROUTINE = '상체 A';
const BENCH = '바벨 벤치프레스';
const ROW = '바벨 로우';

// 그래프 선 모양(path d)까지 비교하려면 그리기 애니메이션이 없어야 한다(T7 7.2절 reduced motion).
test.use({ contextOptions: { reducedMotion: 'reduce' } });

interface ScreenState {
  history: string;
  body: string;
  bodyLines: (string | null)[];
}

/** S-11 히스토리 목록과 S-14 체성분 화면(그래프 요약·선 모양·기록 목록)을 읽는다 */
async function readScreens(page: Page, isMobile: boolean): Promise<ScreenState> {
  await openTab(page, isMobile, '히스토리');
  const historyScreen = page.locator('[data-screen="S-11"]');
  await expect(historyScreen.getByRole('tab', { name: '목록', selected: true })).toBeVisible();
  await expect(historyScreen.getByText(ROUTINE).first()).toBeVisible();
  const history = await historyScreen.ariaSnapshot();

  await openTab(page, isMobile, '체성분');
  const bodyScreen = page.locator('[data-screen="S-14"]');
  const lines = bodyScreen.locator('.recharts-line-curve');
  await expect(lines).toHaveCount(1);
  return {
    history,
    body: await bodyScreen.ariaSnapshot(),
    bodyLines: await lines.evaluateAll((paths) => paths.map((path) => path.getAttribute('d'))),
  };
}

test.describe('시나리오 4 백업', () => {
  test('JSON으로 내보낸 파일을 데이터 초기화 뒤 덮어쓰기로 가져오면 히스토리와 그래프가 같다', async ({
    page,
    isMobile,
  }, testInfo) => {
    // 데이터 준비: 완료한 세션 1개, 체성분 측정 2건
    await startClock(page);
    await prepareRoutine(page, isMobile, {
      name: ROUTINE,
      day: '목',
      items: [
        { name: BENCH, sets: 1, reps: 10, weight: 60 },
        { name: ROW, sets: 1, reps: 12, weight: 50 },
      ],
    });
    await startTodayRoutine(page, ROUTINE);
    await enterSet(page, BENCH, 1, { weight: 60, reps: 10 });
    await completeSet(page, BENCH, 1);
    await skipRest(page);
    await enterSet(page, ROW, 1, { weight: 50, reps: 12 });
    await completeSet(page, ROW, 1);
    await skipRest(page);
    await finishSession(page);
    await page.getByRole('button', { name: '완료', exact: true }).click();

    await openTab(page, isMobile, '체성분');
    await addMeasurement(page, { date: '2026-01-01', weight: 75.2, bodyFatPercent: 20.1 });
    await addMeasurement(page, { date: '2026-01-15', weight: 74.4, bodyFatPercent: 19.5 });

    const before = await readScreens(page, isMobile);
    // 비교가 빈 화면끼리 같아지지 않도록 내보내기 전 화면에 기록이 있는지 확인한다.
    expect(before.history).toContain('볼륨 1,200 kg');
    expect(before.body).toContain('측정 기록 2건');
    expect(before.bodyLines[0]).toMatch(/^M/);

    // 설정 → JSON 내보내기: 다운로드된 파일에 세션과 측정이 들어 있다.
    await openTab(page, isMobile, '설정');
    const file = await exportBackup(page, testInfo);
    const backup = JSON.parse(await readFile(file, 'utf8')) as {
      data: Record<string, unknown[]>;
    };
    expect(backup.data.workoutSessions).toHaveLength(1);
    expect(backup.data.bodyMeasurements).toHaveLength(2);

    // 새 기기처럼 데이터를 모두 지운다.
    await resetAppData(page);
    await openTab(page, isMobile, '히스토리');
    await expect(page.getByText('아직 운동 기록이 없어요')).toBeVisible();
    await openTab(page, isMobile, '체성분');
    await expect(page.getByText('측정 기록이 없어요')).toBeVisible();

    // 설정 → 가져오기(덮어쓰기). 끝나면 홈으로 간다.
    await openTab(page, isMobile, '설정');
    await importBackupOverwrite(page, file);
    await expect(page).toHaveURL('/');

    const after = await readScreens(page, isMobile);
    expect(after).toEqual(before);
  });
});
