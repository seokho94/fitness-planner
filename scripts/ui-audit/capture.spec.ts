// UI 진단 스크린샷(FP-95). 기록이 있는 상태를 화면 조작으로 만든 뒤 주요 화면 11개를 찍는다.
// 데이터 준비는 e2e/support의 시나리오 조작을 그대로 쓴다.
import { fileURLToPath } from 'node:url';
import type { Page, TestInfo } from '@playwright/test';
import {
  addMeasurement,
  completeSet,
  enterSet,
  expectScreen,
  finishSession,
  heading,
  openTab,
  prepareRoutine,
  restSheet,
  skipRest,
  startTodayRoutine,
} from '../../e2e/support/app.ts';
import { expect, test } from '../../e2e/support/fixtures.ts';
import { DEFAULT_NOW, startClock } from '../../e2e/support/time.ts';

// UI_AUDIT_OUT에 폴더 이름을 주면 docs/5.improvements/{이름}/에 저장한다(전후 비교용). 기본은 ui-audit
const OUT_DIR = fileURLToPath(
  new URL(`../../docs/5.improvements/${process.env.UI_AUDIT_OUT ?? 'ui-audit'}/`, import.meta.url),
);

const ROUTINE = '상체 A';
const BENCH = '바벨 벤치프레스';
const ROW = '바벨 로우';
/** DEFAULT_NOW(1월 15일 목)의 한 주 전 같은 요일 */
const LAST_WEEK = '2026-01-08T09:00:00+09:00';

type Theme = 'light' | 'dark';

/** 용량을 줄이려 모바일은 라이트·다크, PC는 라이트만 저장한다 */
function themesFor(isMobile: boolean): Theme[] {
  return isMobile ? ['light', 'dark'] : ['light'];
}

async function capture(page: Page, testInfo: TestInfo, screen: string, isMobile: boolean) {
  const width = testInfo.project.use.viewport?.width ?? 0;
  for (const theme of themesFor(isMobile)) {
    // 테마 설정 기본값은 system이다. 시스템 테마를 바꾸면 앱이 matchMedia change로 따라간다.
    await page.emulateMedia({ colorScheme: theme });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.classList.contains('dark')))
      .toBe(theme === 'dark');
    // 차트·시트 애니메이션이 끝난 뒤 찍는다.
    await page.waitForTimeout(600);
    await page.screenshot({
      path: `${OUT_DIR}${screen}_${width}_${theme}.png`,
      fullPage: true,
      animations: 'disabled',
    });
  }
  await page.emulateMedia({ colorScheme: 'light' });
}

test('주요 화면 캡처', async ({ page, isMobile }, testInfo) => {
  // 지난주 목요일에 한 번 운동하고 체성분을 두 번 기록해 히스토리·통계·체성분 화면에 내용이 있게 한다.
  await startClock(page, LAST_WEEK);
  await prepareRoutine(page, isMobile, {
    name: ROUTINE,
    day: '목',
    items: [
      { name: BENCH, sets: 2, reps: 10, weight: 60 },
      { name: ROW, sets: 2, reps: 10, weight: 50 },
    ],
  });
  await startTodayRoutine(page, ROUTINE);
  for (const [name, weight] of [
    [BENCH, 60],
    [ROW, 50],
  ] as const) {
    for (const setNumber of [1, 2]) {
      await enterSet(page, name, setNumber, { weight, reps: 10 });
      await completeSet(page, name, setNumber);
      await skipRest(page);
    }
  }
  await finishSession(page);
  await page.getByRole('button', { name: '완료', exact: true }).click();
  await expect(page).toHaveURL('/');

  await openTab(page, isMobile, '체성분');
  await addMeasurement(page, {
    date: '2025-12-20',
    weight: 75.2,
    bodyFatPercent: 20.1,
    skeletalMuscle: 33,
  });
  await addMeasurement(page, {
    date: '2026-01-08',
    weight: 74.4,
    bodyFatPercent: 19.5,
    skeletalMuscle: 33.4,
  });

  // 한 주 뒤 같은 요일로 옮겨 홈에 오늘 루틴이 보이게 한다.
  await page.clock.setSystemTime(new Date(DEFAULT_NOW));
  await page.goto('/');
  await expect(heading(page)).toHaveText('오늘 1월 15일 (목)');
  await capture(page, testInfo, 'S-01', isMobile);

  await page.goto('/exercises');
  await expectScreen(page, '운동 라이브러리');
  await capture(page, testInfo, 'S-02', isMobile);

  await page.getByRole('list', { name: '운동 목록' }).getByText(BENCH, { exact: true }).click();
  await expect(page).toHaveURL(/\/exercises\/[^/]+$/);
  await expect(heading(page)).toBeVisible();
  await capture(page, testInfo, 'S-03', isMobile);

  await page.goto('/routines');
  await page
    .getByRole('list', { name: '루틴 목록' })
    .getByRole('link', { name: new RegExp(ROUTINE) })
    .click();
  await expectScreen(page, '루틴 편집');
  await capture(page, testInfo, 'S-06', isMobile);

  await page.goto('/history');
  await expectScreen(page, '히스토리');
  await capture(page, testInfo, 'S-11', isMobile);

  await page.goto('/history/stats');
  await expectScreen(page, '통계');
  await capture(page, testInfo, 'S-13', isMobile);

  await page.goto('/body');
  await expectScreen(page, '체성분');
  await capture(page, testInfo, 'S-14', isMobile);

  await page.goto('/settings');
  await expectScreen(page, '설정');
  await capture(page, testInfo, 'S-16', isMobile);

  // 세션 흐름: 첫 세트를 입력한 S-08 → 세트 완료 후 S-09 → 남은 세트를 끝낸 뒤 S-10
  await page.goto('/');
  await startTodayRoutine(page, ROUTINE);
  await enterSet(page, BENCH, 1, { weight: 62.5, reps: 10 });
  await capture(page, testInfo, 'S-08', isMobile);

  await completeSet(page, BENCH, 1);
  await expect(restSheet(page)).toBeVisible();
  await capture(page, testInfo, 'S-09', isMobile);
  await skipRest(page);

  for (const [name, setNumber] of [
    [BENCH, 2],
    [ROW, 1],
    [ROW, 2],
  ] as const) {
    await enterSet(page, name, setNumber, { weight: name === BENCH ? 62.5 : 52.5, reps: 10 });
    await completeSet(page, name, setNumber);
    await skipRest(page);
  }
  await finishSession(page);
  await capture(page, testInfo, 'S-10', isMobile);
});
