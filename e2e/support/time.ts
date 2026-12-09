import type { Page } from '@playwright/test';

/** E2E 기본 고정 시각. 목요일 오전 9시(KST) */
export const DEFAULT_NOW = '2026-01-15T09:00:00+09:00';

/**
 * 페이지의 Date.now()·new Date()가 늘 `at`을 돌려주도록 고정한다. 타이머는 그대로 흐른다.
 * 첫 page.goto() 전에 불러야 앱이 처음부터 고정 시각으로 뜬다.
 */
export async function freezeTime(page: Page, at: string | Date = DEFAULT_NOW): Promise<void> {
  await page.clock.setFixedTime(new Date(at));
}
