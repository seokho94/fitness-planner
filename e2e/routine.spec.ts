import { assignRoutine, createRoutine, expectScreen, openTab } from './support/app.ts';
import { expect, test } from './support/fixtures.ts';
import { freezeTime } from './support/time.ts';

const ROUTINE = '하체 A';
const SQUAT = '바벨 백 스쿼트';
const BENCH = '바벨 벤치프레스';

test.beforeEach(async ({ page }) => {
  await freezeTime(page);
});

test.describe('시나리오 2 루틴 만들기', () => {
  test('라이브러리에서 운동을 골라 목표값을 정해 저장하고 주간 계획에 배정한다', async ({
    page,
    isMobile,
  }) => {
    await page.goto('/');
    await openTab(page, isMobile, '루틴');
    await expect(page.getByText('아직 루틴이 없어요')).toBeVisible();

    await createRoutine(page, ROUTINE, [
      { name: SQUAT, sets: 4, reps: 8, weight: 80 },
      { name: BENCH, sets: 3, reps: 10 },
    ]);
    const card = page.getByRole('list', { name: '루틴 목록' }).getByRole('listitem');
    await expect(card).toHaveCount(1);
    await expect(card).toContainText('운동 2개, 7세트');
    await expect(card).toContainText('배정 없음');

    // 저장한 목표값이 편집 화면에 그대로 있다.
    await card.getByRole('link').click();
    await expectScreen(page, '루틴 편집');
    await expect(page.getByRole('spinbutton', { name: `${SQUAT} 세트` })).toHaveValue('4');
    await expect(page.getByRole('spinbutton', { name: `${SQUAT} 횟수` })).toHaveValue('8');
    await expect(page.getByRole('spinbutton', { name: `${SQUAT} 중량` })).toHaveValue('80');
    await expect(page.getByRole('spinbutton', { name: `${BENCH} 세트` })).toHaveValue('3');
    await expect(page.getByRole('spinbutton', { name: `${BENCH} 횟수` })).toHaveValue('10');
    await expect(page.getByRole('spinbutton', { name: `${BENCH} 중량` })).toHaveValue('');
    await page.getByRole('button', { name: '뒤로' }).click();
    await expectScreen(page, '루틴');

    // 주간 계획: 월·목에 배정한다. 오늘(목)은 표시가 붙는다.
    await page.getByRole('link', { name: '주간 계획' }).click();
    await assignRoutine(page, '월', ROUTINE);
    await assignRoutine(page, '목', ROUTINE);
    const today = page.getByRole('list', { name: '요일 목록' }).locator('[aria-current="date"]');
    await expect(today).toContainText('목');
    await expect(today).toContainText(ROUTINE);

    await openTab(page, isMobile, '루틴');
    await expect(card).toContainText('매주 월, 목');

    // 홈의 오늘 루틴에 나온다.
    await openTab(page, isMobile, '홈');
    const todayRegion = page.getByRole('region', { name: '오늘 할 운동' });
    await expect(todayRegion).toContainText(ROUTINE);
    await expect(todayRegion).toContainText(`${SQUAT}, ${BENCH}`);
    await expect(page.getByRole('button', { name: '운동 시작' })).toBeEnabled();
  });
});
