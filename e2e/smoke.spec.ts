import type { Page } from '@playwright/test';
import { expect, test } from './support/fixtures.ts';
import { freezeTime } from './support/time.ts';

/** 하단 탭·사이드 내비 5개 항목 (src/app/layout/navItems.ts, IA 1.1절) */
const TABS = [
  { label: '홈', path: '/', heading: /^오늘 / },
  { label: '루틴', path: '/routines', heading: '루틴' },
  { label: '히스토리', path: '/history', heading: '히스토리' },
  { label: '체성분', path: '/body', heading: '체성분' },
  { label: '설정', path: '/settings', heading: '설정' },
] as const;

/** 모바일·태블릿은 하단 탭, PC(lg 이상)는 사이드 내비가 같은 5개 항목을 보여 준다 (IA 1.3절) */
function mainNav(page: Page, isMobile: boolean) {
  return page.getByRole('navigation', { name: isMobile ? '하단 탭' : '사이드 내비게이션' });
}

test.beforeEach(async ({ page }) => {
  await freezeTime(page);
});

test('앱이 열리고 내비게이션으로 5개 탭을 오갈 수 있다', async ({ page, isMobile }) => {
  await page.goto('/');

  const nav = mainNav(page, isMobile);
  await expect(nav).toBeVisible();
  await expect(nav.getByRole('link')).toHaveCount(TABS.length);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(TABS[0].heading);

  // 홈 → 마지막 탭까지 갔다가 다시 홈으로 돌아온다
  for (const tab of [...TABS.slice(1), TABS[0]]) {
    const link = nav.getByRole('link', { name: tab.label, exact: true });
    await link.click();

    await expect(page).toHaveURL(tab.path);
    await expect(link).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(tab.heading);
  }
});

test('고정 시각 기준으로 홈 제목의 날짜가 정해진다', async ({ page }) => {
  await page.goto('/');

  // DEFAULT_NOW = 2026-01-15(목) KST
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('오늘 1월 15일 (목)');
});

test('Pretendard가 self-host 글꼴로 로드된다', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  const first = await page.evaluate(() =>
    getComputedStyle(document.body).fontFamily.split(',')[0].trim().replace(/['"]/g, ''),
  );
  expect(first).toBe('Pretendard Variable');
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return document.fonts.check("16px 'Pretendard Variable'", '가');
  });
  expect(loaded).toBe(true);
});
