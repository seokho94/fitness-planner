import {
  completeSet,
  completeToggle,
  enterSet,
  expectScreen,
  finishSession,
  heading,
  prepareRoutine,
  restSheet,
  setInput,
  setRow,
  skipRest,
  startTodayRoutine,
} from './support/app.ts';
import { expect, test } from './support/fixtures.ts';
import { DEFAULT_NOW, startClock } from './support/time.ts';

const ROUTINE = '상체 A';
const BENCH = '바벨 벤치프레스';
/** DEFAULT_NOW(1월 15일 목)의 한 주 전 같은 요일 */
const LAST_WEEK = '2026-01-08T09:00:00+09:00';

test.describe('시나리오 1 운동하기', () => {
  test('이전 기록을 보며 세트를 입력하고 휴식 타이머를 거쳐 세션을 끝낸다', async ({
    page,
    isMobile,
  }) => {
    // 지난주 목요일에 한 번 운동해 이전 기록을 만든다.
    await startClock(page, LAST_WEEK);
    await prepareRoutine(page, isMobile, {
      name: ROUTINE,
      day: '목',
      items: [{ name: BENCH, sets: 2, reps: 10, weight: 60 }],
    });
    await startTodayRoutine(page, ROUTINE);
    await expect(setRow(page, BENCH, 1)).toContainText('–');
    await enterSet(page, BENCH, 1, { weight: 60, reps: 10 });
    await completeSet(page, BENCH, 1);
    await skipRest(page);
    await enterSet(page, BENCH, 2, { weight: 60, reps: 8 });
    await completeSet(page, BENCH, 2);
    await skipRest(page);
    await finishSession(page);
    await page.getByRole('button', { name: '완료', exact: true }).click();
    await expect(page).toHaveURL('/');

    // 한 주 뒤 같은 요일: 홈 → 오늘 루틴 시작
    await page.clock.setSystemTime(new Date(DEFAULT_NOW));
    await page.reload();
    await expect(heading(page)).toHaveText('오늘 1월 15일 (목)');
    await startTodayRoutine(page, ROUTINE);

    // 지난 열에 같은 순번의 지난 기록이 보인다(T6 4.5절). 누르면 입력칸에 복사된다.
    const previous1 = page.getByRole('button', {
      name: `${BENCH} 1세트 지난 기록 60킬로그램 10회`,
    });
    await expect(previous1).toHaveText('60 kg × 10');
    await expect(
      page.getByRole('button', { name: `${BENCH} 2세트 지난 기록 60킬로그램 8회` }),
    ).toHaveText('60 kg × 8');
    await previous1.click();
    await expect(setInput(page, BENCH, 1, '중량')).toHaveValue('60');
    await expect(setInput(page, BENCH, 1, '횟수')).toHaveValue('10');

    // 세트 완료 → 휴식 타이머(기본 90초)가 돌고, 시간이 다 되면 다음 세트로 간다.
    await completeSet(page, BENCH, 1);
    const sheet = restSheet(page);
    await expect(sheet).toContainText('01:30');
    await expect(sheet).toContainText(`다음: ${BENCH} 2세트`);
    await page.clock.fastForward('01:31');
    await expect(sheet).toContainText('휴식이 끝났어요');
    await sheet.getByRole('button', { name: '다음 세트로' }).click();
    await expect(sheet).toBeHidden();

    await enterSet(page, BENCH, 2, { weight: 62.5, reps: 8 });
    await completeSet(page, BENCH, 2);
    await skipRest(page);

    // 세션 종료 → 요약 → 홈
    await finishSession(page);
    const metrics = page.getByRole('list', { name: '요약 지표' }).or(
      page.locator('dl[aria-label="요약 지표"]'),
    );
    // 볼륨 60×10 + 62.5×8 = 1,100 kg, 2세트
    await expect(metrics).toContainText('1,100');
    await expect(metrics).toContainText('2세트');
    await page.getByRole('button', { name: '완료', exact: true }).click();
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('region', { name: '오늘 할 운동' })).toContainText('오늘 완료');
  });
});

test.describe('진행 중 세션 새로고침 복구 (R-5)', () => {
  test('세트를 입력하다 새로고침해도 세션·입력 값·휴식 타이머가 남는다', async ({
    page,
    isMobile,
  }) => {
    await startClock(page);
    await prepareRoutine(page, isMobile, {
      name: ROUTINE,
      day: '목',
      items: [{ name: BENCH, sets: 2, reps: 10, weight: 60 }],
    });
    await startTodayRoutine(page, ROUTINE);
    await enterSet(page, BENCH, 1, { weight: 60, reps: 10 });
    await completeSet(page, BENCH, 1);
    await expect(restSheet(page)).toBeVisible();
    // 다음 세트는 값만 넣고 완료하지 않은 채 새로고침한다.
    await page.keyboard.press('Escape');
    await expect(restSheet(page)).toBeHidden();
    await enterSet(page, BENCH, 2, { weight: 62.5, reps: 8 });

    await page.reload();

    await expect(page).toHaveURL('/workout');
    await expectScreen(page, ROUTINE);
    await expect(completeToggle(page, BENCH, 1)).toHaveAttribute('aria-checked', 'true');
    await expect(setInput(page, BENCH, 1, '중량')).toHaveValue('60');
    await expect(setInput(page, BENCH, 2, '중량')).toHaveValue('62.5');
    await expect(setInput(page, BENCH, 2, '횟수')).toHaveValue('8');
    await expect(completeToggle(page, BENCH, 2)).toHaveAttribute('aria-checked', 'false');
    // 휴식 타이머는 저장된 종료 시각으로 다시 계산해 헤더에 남은 시간을 보인다(시트는 열지 않는다).
    const restIndicator = page.getByRole('button', { name: /^휴식 01:[0-2]\d$/ });
    await expect(restIndicator).toBeVisible();
    await expect(restSheet(page)).toBeHidden();

    // 홈으로 나가면 이어하기 배너가 보이고, 이어하기로 돌아와 세션을 끝낼 수 있다.
    await page.goto('/');
    const banner = page.getByRole('region', { name: '진행 중인 운동' });
    await expect(banner).toContainText(ROUTINE);
    await expect(banner).toContainText('완료 1 / 2세트');
    await banner.getByRole('button', { name: '이어하기' }).or(banner.getByRole('link', { name: '이어하기' })).click();
    await expect(page).toHaveURL('/workout');
    await completeSet(page, BENCH, 2);
    await skipRest(page);
    await finishSession(page);
  });
});
