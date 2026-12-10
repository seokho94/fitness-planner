import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import {
  addMeasurement,
  completeSet,
  enterSet,
  expectScreen,
  heading,
  openTab,
  prepareRoutine,
  restSheet,
  startTodayRoutine,
} from './support/app.ts';
import { expect, test } from './support/fixtures.ts';
import { freezeTime } from './support/time.ts';

/** 하단 탭·사이드 내비의 탭 루트 5개 (IA 1.1절) */
const TAB_ROOTS = [
  { label: '홈', path: '/' },
  { label: '루틴', path: '/routines' },
  { label: '히스토리', path: '/history' },
  { label: '체성분', path: '/body' },
  { label: '설정', path: '/settings' },
] as const;

const ROUTINE = '상체 A';
const BENCH = '바벨 벤치프레스';

/** 끝나는 애니메이션·전환 중 아직 돌고 있는 것의 수. 무한 반복(로딩 표시 등)은 세지 않는다 */
function runningAnimations(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      document
        .getAnimations()
        .filter((a) => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity)
        .length,
  );
}

async function seriousA11yViolations(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .flatMap((v) =>
      v.nodes.map((n) => {
        // 대비 위반은 읽은 색과 대비값을 함께 남긴다
        const data = n.any.find((check) => check.id === 'color-contrast')?.data as
          { fgColor: string; bgColor: string; contrastRatio: number } | undefined;
        const colors = data ? ` ${data.fgColor}/${data.bgColor} ${data.contrastRatio}:1` : '';
        return `${v.id} (${v.impact}): ${n.target.join(' ')}${colors} ${n.html.slice(0, 160)}`;
      }),
    );
}

/**
 * axe로 WCAG 2.x A·AA 규칙을 점검하고 serious·critical 위반이 없는지 확인한다.
 * 실패 메시지에는 규칙 ID와 걸린 요소를 남겨 원인을 바로 찾을 수 있게 한다.
 *
 * 칩 색 전환이나 토스트 페이드처럼 점검 도중에 시작한 전환(움직임 줄이기에서도 100ms, globals.css)은
 * 중간 색으로 대비를 계산해 한순간만 위반이 된다. 그래서 전환이 멈출 때까지 기다린 뒤 점검하고,
 * 위반이 나오면 잠시 뒤 다시 점검해 계속 남는 위반만 실패로 본다.
 */
async function expectNoSeriousA11yViolations(page: Page, screen: string): Promise<void> {
  await expect.poll(() => runningAnimations(page)).toBe(0);
  await expect
    .poll(() => seriousA11yViolations(page), {
      message: `${screen} 접근성 위반`,
      intervals: [500, 1_000],
      timeout: 5_000,
    })
    .toEqual([]);
}

/** 문서 전체에 가로 스크롤이 생기지 않는지 확인한다 */
async function expectNoHorizontalScroll(page: Page, screen: string): Promise<void> {
  const overflow = await page.evaluate(() => {
    const root = document.documentElement;
    return root.scrollWidth - root.clientWidth;
  });
  expect(overflow, `${screen} 가로 넘침(px)`).toBeLessThanOrEqual(0);
}

/**
 * 채운 Primary 버튼이 화면(오버레이가 열려 있으면 그 오버레이) 안에 1개 이하인지 확인한다(시안 검수 D-01).
 * 비활성 Primary는 Primary 모양으로 치지 않는다(D-02). Primary는 Button의 default variant(`bg-primary`)다.
 */
async function expectAtMostOnePrimary(page: Page, screen: string): Promise<void> {
  const primaries = await page.evaluate(() => {
    const overlays = [...document.querySelectorAll('[role="dialog"], [role="alertdialog"]')];
    const scope = overlays.at(-1) ?? document.body;
    return [...scope.querySelectorAll<HTMLButtonElement>('[data-slot="button"].bg-primary')]
      .filter((b) => !b.disabled && b.checkVisibility())
      .map((b) => b.textContent?.trim() ?? '');
  });
  expect(primaries.length, `${screen} Primary 버튼: ${primaries.join(', ')}`).toBeLessThanOrEqual(
    1,
  );
}

/** 한 화면의 반응형·접근성 점검을 모두 한다. axe 점검이 전환이 멈추기를 기다리므로 먼저 한다 */
async function checkScreen(page: Page, screen: string): Promise<void> {
  await expectNoSeriousA11yViolations(page, screen);
  await expectNoHorizontalScroll(page, screen);
  await expectAtMostOnePrimary(page, screen);
}

/** 두 테마 모두 점검한다. 테마는 시스템 설정을 따르는 기본값(T9 5.5절)이라 colorScheme으로 바꾼다 */
for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`접근성·반응형 (${colorScheme})`, () => {
    test.use({ colorScheme, reducedMotion: 'reduce' });

    test.beforeEach(async ({ page }) => {
      await freezeTime(page);
    });

    test('빈 상태의 탭 루트 화면', async ({ page, isMobile }) => {
      await page.goto('/');
      for (const tab of TAB_ROOTS) {
        await openTab(page, isMobile, tab.label);
        await expect(page).toHaveURL(tab.path);
        await expect(heading(page)).toBeVisible();
        await checkScreen(page, tab.path);
      }
    });

    test('데이터가 있는 주요 화면', async ({ page, isMobile }) => {
      test.slow();
      await prepareRoutine(page, isMobile, {
        name: ROUTINE,
        day: '목',
        items: [{ name: BENCH, sets: 2, reps: 10, weight: 60 }],
      });
      await openTab(page, isMobile, '체성분');
      await addMeasurement(page, {
        date: '2026-01-01',
        weight: 75.2,
        bodyFatPercent: 20.1,
        skeletalMuscle: 33.5,
      });
      await addMeasurement(page, {
        date: '2026-01-15',
        weight: 74.4,
        bodyFatPercent: 19.6,
        skeletalMuscle: 33.8,
      });

      // S-01 홈 (오늘 루틴, 최근 체중)
      await openTab(page, isMobile, '홈');
      await checkScreen(page, 'S-01 홈');

      // S-08 운동 세션과 S-09 휴식 타이머
      await startTodayRoutine(page, ROUTINE);
      await checkScreen(page, 'S-08 운동 세션');
      await enterSet(page, BENCH, 1, { weight: 60, reps: 10 });
      await completeSet(page, BENCH, 1);
      await checkScreen(page, 'S-09 휴식 타이머');
      await restSheet(page).getByRole('button', { name: '건너뛰기' }).click();
      await expect(restSheet(page)).toBeHidden();

      // 홈 진행 중 배너
      await page.goto('/');
      await expect(page.getByRole('button', { name: '이어하기' })).toBeVisible();
      await checkScreen(page, 'S-01 홈 진행 중');
      await page.getByRole('button', { name: '이어하기' }).click();
      await expect(page).toHaveURL('/workout');

      // S-10 세션 요약. 남은 세트는 기록에서 빠진다는 확인을 거친다
      await page.getByRole('button', { name: '종료', exact: true }).click();
      const confirm = page.getByRole('alertdialog');
      await checkScreen(page, 'S-08 종료 확인');
      await confirm.getByRole('button', { name: '종료', exact: true }).click();
      await expect(page).toHaveURL(/\/workout\/summary\//);
      await expectScreen(page, '세션 요약');
      await checkScreen(page, 'S-10 세션 요약');
      await page.getByRole('button', { name: '완료', exact: true }).click();

      const screens: Array<{ name: string; path: string; title: string }> = [
        { name: 'S-01 홈', path: '/', title: '오늘 1월 15일 (목)' },
        { name: 'S-02 운동 라이브러리', path: '/exercises', title: '운동 라이브러리' },
        { name: 'S-04 운동 추가', path: '/exercises/new', title: '운동 추가' },
        { name: 'S-05 루틴 목록', path: '/routines', title: '루틴' },
        { name: 'S-06 루틴 추가', path: '/routines/new', title: '새 루틴' },
        { name: 'S-07 주간 계획', path: '/routines/plan', title: '주간 계획' },
        { name: 'S-11 히스토리', path: '/history', title: '히스토리' },
        { name: 'S-13 통계', path: '/history/stats', title: '통계' },
        { name: 'S-14 체성분', path: '/body', title: '체성분' },
        { name: 'S-15 측정 추가', path: '/body/new', title: '측정 추가' },
        { name: 'S-16 설정', path: '/settings', title: '설정' },
      ];
      for (const screen of screens) {
        await page.goto(screen.path);
        await expectScreen(page, screen.title);
        await checkScreen(page, screen.name);
      }

      // S-12 세션 상세, S-03 운동 상세는 목록에서 연다
      await page.goto('/history');
      await page
        .getByRole('link', { name: new RegExp(ROUTINE) })
        .first()
        .click();
      await expect(page).toHaveURL(/\/history\/sessions\//);
      await expect(heading(page)).toBeVisible();
      await checkScreen(page, 'S-12 세션 상세');

      await page.goto('/exercises');
      await page
        .getByRole('link', { name: new RegExp(`^${BENCH}`) })
        .first()
        .click();
      await expect(page).toHaveURL(/\/exercises\/[^/]+$/);
      await expectScreen(page, '운동 상세');
      await checkScreen(page, 'S-03 운동 상세');
    });
  });
}
