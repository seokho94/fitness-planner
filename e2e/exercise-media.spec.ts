import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expectScreen } from './support/app.ts';
import { expect, test } from './support/fixtures.ts';
import { freezeTime } from './support/time.ts';

const BENCH = '바벨 벤치프레스';
const CUSTOM = '케이블 Y 레이즈';

test.beforeEach(async ({ page }) => {
  await freezeTime(page);
});

async function expectNoSeriousViolations(page: Page): Promise<void> {
  // 칩 색 전환 같은 유한 전환 중에는 대비가 중간 색으로 계산되므로 멈춘 뒤 점검한다
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            document
              .getAnimations()
              .filter(
                (a) => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity,
              ).length,
        ),
      { timeout: 10_000 },
    )
    .toBe(0);
  await expect
    .poll(
      async () => {
        const { violations } = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();
        return violations
          .filter((v) => v.impact === 'serious' || v.impact === 'critical')
          .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
      },
      { intervals: [500, 1_000], timeout: 5_000 },
    )
    .toEqual([]);
}

async function createCustomExercise(page: Page): Promise<void> {
  await page.goto('/exercises/new');
  await expectScreen(page, '운동 추가');
  await page.getByLabel('운동 이름').fill(CUSTOM);
  await page
    .getByRole('radiogroup', { name: '주 부위' })
    .getByRole('radio', { name: '어깨' })
    .click();
  await page
    .getByRole('radiogroup', { name: '장비' })
    .getByRole('radio', { name: '케이블' })
    .click();
  await page.getByRole('button', { name: '저장', exact: true }).click();
  await expectScreen(page, '운동 라이브러리');
}

test('목록 첫 화면 시드 운동 썸네일이 로드된다', async ({ page }) => {
  await page.goto('/exercises');
  await expectScreen(page, '운동 라이브러리');
  const row = page.getByRole('listitem').filter({ hasText: BENCH }).first();
  const thumb = row.getByRole('img', { name: `${BENCH} 동작 시작 자세` });
  await expect(thumb).toBeVisible();
  await expect
    .poll(() => thumb.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
    .toBe(true);
  await expectNoSeriousViolations(page);
});

test('상세 애니메이션이 자동 재생되고 일시정지 버튼으로 멈춘다', async ({ page }) => {
  await page.goto('/exercises');
  await page
    .getByRole('link', { name: new RegExp(BENCH) })
    .first()
    .click();
  await expectScreen(page, '운동 상세');

  const frame0 = page.locator('img[data-frame="0"]');
  const frame1 = page.locator('img[data-frame="1"]');
  await expect(frame0).toBeVisible();
  const toggle = page.getByRole('button', { name: '동작 시연 재생' });
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  // 프레임이 번갈아 바뀐다
  await expect(frame1).toHaveAttribute('data-active', 'true');
  await expectNoSeriousViolations(page);

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  const stopped = await page.locator('img[data-active="true"]').getAttribute('data-frame');
  await page.waitForTimeout(2_000);
  await expect(page.locator('img[data-active="true"]')).toHaveAttribute(
    'data-frame',
    stopped ?? '0',
  );
});

test('움직임 줄이기에서는 정지 상태로 시작한다', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/exercises');
  await page
    .getByRole('link', { name: new RegExp(BENCH) })
    .first()
    .click();
  await expectScreen(page, '운동 상세');
  const toggle = page.getByRole('button', { name: '동작 시연 재생' });
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await page.waitForTimeout(2_000);
  await expect(page.locator('img[data-frame="0"]')).toHaveAttribute('data-active', 'true');
});

test('커스텀 운동은 대체 이미지를 쓴다', async ({ page }) => {
  await createCustomExercise(page);
  const row = page.getByRole('listitem').filter({ hasText: CUSTOM });
  await expect(row.getByTestId('exercise-media-fallback')).toBeVisible();
  await expect(row.getByRole('img')).toHaveCount(0);

  await row.getByRole('link').click();
  await expectScreen(page, '운동 상세');
  await expect(page.getByTestId('exercise-media-fallback')).toBeVisible();
  await expect(page.getByRole('button', { name: '동작 시연 재생' })).toHaveCount(0);
  await expectNoSeriousViolations(page);
});

test('루틴 편집의 운동 추가 피커에도 썸네일이 보인다', async ({ page }) => {
  await page.goto('/routines/new');
  await expectScreen(page, '새 루틴');
  await page.getByLabel('루틴 이름').fill('피커 확인');
  await page.getByRole('link', { name: '운동 추가' }).click();
  await expectScreen(page, '운동 선택');
  const row = page
    .getByRole('list', { name: '운동 목록' })
    .getByRole('listitem')
    .filter({ has: page.getByText(BENCH, { exact: true }) });
  const thumb = row.getByRole('img', { name: `${BENCH} 동작 시작 자세` });
  // lazy 로딩이라 첫 화면 밖 행은 스크롤해야 불러온다
  await thumb.scrollIntoViewIfNeeded();
  await expect(thumb).toBeVisible();
  await expect
    .poll(() => thumb.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
    .toBe(true);
  await expect(row.getByRole('checkbox')).toBeVisible();
});

test('설정 > 앱 정보에 운동 그림 출처가 표시된다', async ({ page }) => {
  await page.goto('/settings');
  await page.getByRole('button', { name: /앱 정보/ }).click();
  await expect(page.getByText('운동 그림(자체 제작 SVG)')).toBeVisible();
  await expect(page.getByText('/exercise-media/')).toBeVisible();
});
