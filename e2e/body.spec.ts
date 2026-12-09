import { addMeasurement, openTab } from './support/app.ts';
import { expect, test } from './support/fixtures.ts';
import { freezeTime } from './support/time.ts';

test.beforeEach(async ({ page }) => {
  await freezeTime(page);
});

test.describe('시나리오 3 체성분 기록', () => {
  test('측정을 추가하면 추이 그래프와 기록 목록에 나온다', async ({ page, isMobile }) => {
    await page.goto('/');
    await openTab(page, isMobile, '체성분');
    await expect(page.getByText('측정 기록이 없어요')).toBeVisible();

    await addMeasurement(page, {
      date: '2026-01-01',
      weight: 75.2,
      bodyFatPercent: 20.1,
      skeletalMuscle: 33,
    });
    await addMeasurement(page, {
      date: '2026-01-15',
      weight: 74.4,
      bodyFatPercent: 19.5,
      skeletalMuscle: 33.4,
    });

    const records = page.getByRole('list', { name: '측정 기록 목록' }).getByRole('listitem');
    await expect(records).toHaveCount(2);
    await expect(records.first()).toContainText('74.4');
    await expect(page.getByRole('heading', { name: '측정 기록 2건' })).toBeVisible();

    // 체중 그래프: 기간 처음과 마지막 값을 읽는 요약 문구(role="img")와 선 하나
    const chart = page.getByRole('img', { name: /체중/ });
    await expect(chart).toHaveAttribute(
      'aria-label',
      '3개월 체중 75.2 kg에서 74.4 kg, 0.8 kg 감소, 측정 2회',
    );
    await expect(chart.locator('.recharts-line-curve')).toHaveCount(1);

    // 지표 탭을 바꾸면 그 지표의 그래프가 그려진다.
    await page.getByRole('tab', { name: '체지방률' }).click();
    const fatChart = page.getByRole('img', { name: /체지방률/ });
    await expect(fatChart).toHaveAttribute(
      'aria-label',
      '3개월 체지방률 20.1%에서 19.5%, 0.6% 감소, 측정 2회',
    );
    await expect(fatChart.locator('.recharts-line-curve')).toHaveCount(1);

    // 홈의 최근 체중에도 나온다.
    await openTab(page, isMobile, '홈');
    await expect(page.getByRole('region', { name: '최근 체중' })).toContainText(
      '74.4 kg (1월 15일)',
    );
  });
});
