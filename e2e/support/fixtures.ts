import { test as base, expect, type Page } from '@playwright/test';

/** 앱 DB 이름. src/data/dexie/db.ts의 DB_NAME과 같아야 한다 */
export const APP_DB_NAME = 'my-fitness-planner';

/** 이번 테스트에서 이미 지웠는지 표시하는 localStorage 키 */
export const RESET_KEY = 'fp.e2e.idbReset';

/**
 * 테스트마다 한 번, 앱 스크립트보다 먼저 IndexedDB를 모두 지운다.
 *
 * Playwright는 테스트마다 새 브라우저 컨텍스트를 쓰지만, storageState 재사용 같은 설정이 생겨도
 * 데이터가 다음 테스트로 넘어가지 않도록 명시적으로 지운다. 앱 DB 삭제 요청은 동기로 먼저 넣으므로
 * 앱의 open 요청은 삭제가 끝난 뒤에 처리된다. 같은 테스트 안의 새로고침에서는 지우지 않도록
 * 테스트별 토큰을 localStorage에 남긴다.
 */
function resetIndexedDBOnce({
  token,
  appDbName,
  key,
}: {
  token: string;
  appDbName: string;
  key: string;
}) {
  if (localStorage.getItem(key) === token) return;
  localStorage.setItem(key, token);
  indexedDB.deleteDatabase(appDbName);
  void indexedDB.databases().then((databases) => {
    for (const { name } of databases) {
      if (name && name !== appDbName) indexedDB.deleteDatabase(name);
    }
  });
}

/** 페이지 출처에 있는 IndexedDB 이름 목록 */
export function listDatabases(page: Page): Promise<string[]> {
  return page.evaluate(async () =>
    (await indexedDB.databases()).flatMap(({ name }) => (name ? [name] : [])),
  );
}

export const test = base.extend({
  page: async ({ page }, use, testInfo) => {
    await page.addInitScript(resetIndexedDBOnce, {
      token: `${testInfo.testId}#${testInfo.retry}#${testInfo.repeatEachIndex}`,
      appDbName: APP_DB_NAME,
      key: RESET_KEY,
    });
    await use(page);
  },
});

export { expect };
