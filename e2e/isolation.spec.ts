import type { Page } from '@playwright/test';
import { APP_DB_NAME, expect, listDatabases, RESET_KEY, test } from './support/fixtures.ts';

const MARKER_DB = 'fp-e2e-leak-marker';

/** 출처에 표시용 DB를 하나 만든다 */
function createMarkerDatabase(page: Page): Promise<void> {
  return page.evaluate(
    (name) =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open(name, 1);
        request.onupgradeneeded = () => request.result.createObjectStore('marker');
        request.onsuccess = () => {
          request.result.close();
          resolve();
        };
        request.onerror = () => reject(request.error);
      }),
    MARKER_DB,
  );
}

// 앞 테스트가 남긴 데이터가 뒤 테스트에 보이지 않는지 순서대로 확인한다.
test.describe.configure({ mode: 'serial' });

test.describe('테스트 사이 IndexedDB 초기화', () => {
  test('데이터를 만들면 같은 테스트 안에서는 새로고침해도 남는다', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await createMarkerDatabase(page);

    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(await listDatabases(page)).toContain(MARKER_DB);
  });

  test('다음 테스트에서는 앞 테스트의 데이터가 없다', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    await expect.poll(() => listDatabases(page)).toEqual([APP_DB_NAME]);
  });

  test('저장소를 이어받은 새 테스트처럼 토큰이 다르면 fixture가 DB를 지운다', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await createMarkerDatabase(page);

    // 컨텍스트 저장소를 다음 테스트가 이어받은 상황: 남은 토큰이 이번 테스트 것과 다르다
    await page.evaluate((key) => localStorage.setItem(key, 'previous-test'), RESET_KEY);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    await expect.poll(() => listDatabases(page)).toEqual([APP_DB_NAME]);
  });
});
