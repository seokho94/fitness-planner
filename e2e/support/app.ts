// 시나리오 E2E에서 함께 쓰는 화면 조작. 화면 문구와 접근성 이름은 src/app/pages/**/*Texts.ts를 따른다.
import type { Locator, Page, TestInfo } from '@playwright/test';
import { expect, RESET_KEY } from './fixtures.ts';

/** 모바일·태블릿은 하단 탭, PC(lg 이상)는 사이드 내비가 같은 5개 항목을 보여 준다 (IA 1.3절) */
export function mainNav(page: Page, isMobile: boolean): Locator {
  return page.getByRole('navigation', { name: isMobile ? '하단 탭' : '사이드 내비게이션' });
}

export async function openTab(page: Page, isMobile: boolean, label: string): Promise<void> {
  await mainNav(page, isMobile).getByRole('link', { name: label, exact: true }).click();
}

export function heading(page: Page): Locator {
  return page.getByRole('heading', { level: 1 });
}

/** 화면 제목(h1)이 보이는지 확인한다. 선택 모드 S-02 같은 겹친 화면은 아래 화면의 제목도 DOM에 남는다 */
export async function expectScreen(page: Page, title: string): Promise<void> {
  await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible();
}

/** 요일 한 글자. 주간 계획 행의 첫 글자다 (weeklyPlanTexts.ts DAY_SHORT_NAMES) */
export type DayShortName = '월' | '화' | '수' | '목' | '금' | '토' | '일';

export interface RoutineItemInput {
  name: string;
  sets: number;
  reps: number;
  weight?: number;
}

/** 스테퍼·세트 입력칸은 blur나 Enter에서 값을 반영한다 */
async function fillNumber(input: Locator, value: number): Promise<void> {
  await input.fill(String(value));
  await input.press('Enter');
  await expect(input).toHaveValue(String(value));
}

/**
 * S-05 루틴 목록에서 새 루틴을 만든다(T5 4장). 선택 모드 S-02에서 운동을 고르고 목표값을 넣어 저장한다.
 * 저장하면 S-05로 돌아온다.
 */
export async function createRoutine(
  page: Page,
  name: string,
  items: readonly RoutineItemInput[],
): Promise<void> {
  await expectScreen(page, '루틴');
  // 루틴이 없으면 빈 상태의 `루틴 만들기`, 있으면 아래 `새 루틴` (T5 3.2절)
  await page
    .getByRole('link', { name: '새 루틴' })
    .or(page.getByRole('button', { name: '루틴 만들기' }))
    .click();
  await expectScreen(page, '새 루틴');
  await page.getByLabel('루틴 이름').fill(name);

  await page.getByRole('link', { name: '운동 추가' }).click();
  await expectScreen(page, '운동 선택');
  const library = page.getByRole('list', { name: '운동 목록' });
  for (const item of items) {
    await library
      .getByRole('listitem')
      .filter({ has: page.getByText(item.name, { exact: true }) })
      .getByRole('checkbox')
      .check();
  }
  await page.getByRole('button', { name: `${items.length}개 추가` }).click();

  const list = page.getByRole('list', { name: '루틴 운동 목록' });
  await expect(list.getByRole('listitem')).toHaveCount(items.length);
  for (const item of items) {
    await fillNumber(
      page.getByRole('spinbutton', { name: `${item.name} 세트`, exact: true }),
      item.sets,
    );
    await fillNumber(
      page.getByRole('spinbutton', { name: `${item.name} 횟수`, exact: true }),
      item.reps,
    );
    if (item.weight !== undefined) {
      await fillNumber(
        page.getByRole('spinbutton', { name: `${item.name} 중량`, exact: true }),
        item.weight,
      );
    }
  }

  await page.getByRole('button', { name: '저장', exact: true }).click();
  await expect(page).toHaveURL('/routines');
  await expect(page.getByRole('list', { name: '루틴 목록' }).getByText(name)).toBeVisible();
}

/** S-07 주간 계획에서 요일에 루틴을 배정한다(T5 5장). S-07에서 부른다 */
export async function assignRoutine(
  page: Page,
  day: DayShortName,
  routineName: string,
): Promise<void> {
  await expectScreen(page, '주간 계획');
  const days = page.getByRole('list', { name: '요일 목록' });
  await days
    .getByRole('button')
    .filter({ hasText: new RegExp(`^${day}`) })
    .click();
  await page
    .getByRole('dialog', { name: `${day}요일 루틴` })
    .getByRole('radio', { name: new RegExp(`^${routineName}`) })
    .click();
  await expect(
    page.getByText(new RegExp(`^${day}요일에 ${routineName}.? 배정했어요$`)),
  ).toBeVisible();
  await expect(days.getByRole('button').filter({ hasText: new RegExp(`^${day}`) })).toContainText(
    routineName,
  );
}

/** 루틴을 만들고 요일에 배정한 뒤 홈으로 간다. 운동하기 시나리오의 준비 단계 */
export async function prepareRoutine(
  page: Page,
  isMobile: boolean,
  { name, day, items }: { name: string; day: DayShortName; items: readonly RoutineItemInput[] },
): Promise<void> {
  await page.goto('/routines');
  await createRoutine(page, name, items);
  await page.getByRole('link', { name: '주간 계획' }).click();
  await assignRoutine(page, day, name);
  await openTab(page, isMobile, '홈');
}

export interface SetInput {
  weight: number;
  reps: number;
}

/** S-08 세트 행. 접근성 이름은 `벤치프레스 1세트` (SetRow.tsx) */
export function setRow(page: Page, exercise: string, setNumber: number): Locator {
  return page.getByRole('listitem', { name: `${exercise} ${setNumber}세트`, exact: true });
}

export function setInput(
  page: Page,
  exercise: string,
  setNumber: number,
  field: '중량' | '횟수',
): Locator {
  return page.getByRole('spinbutton', {
    name: `${exercise} ${setNumber}세트 ${field}`,
    exact: true,
  });
}

export function completeToggle(page: Page, exercise: string, setNumber: number): Locator {
  return page.getByRole('checkbox', { name: `${exercise} ${setNumber}세트 완료`, exact: true });
}

/** 세트 값을 직접 입력한다. 완료는 하지 않는다 */
export async function enterSet(
  page: Page,
  exercise: string,
  setNumber: number,
  { weight, reps }: SetInput,
): Promise<void> {
  await fillNumber(setInput(page, exercise, setNumber, '중량'), weight);
  await fillNumber(setInput(page, exercise, setNumber, '횟수'), reps);
}

/** 세트 완료를 누른다. 휴식 타이머 시트(S-09)가 열린다 */
export async function completeSet(page: Page, exercise: string, setNumber: number): Promise<void> {
  await completeToggle(page, exercise, setNumber).click();
  await expect(restSheet(page)).toBeVisible();
  // 시트가 모달이라 뒤 화면은 접근성 트리에서 숨겨진다.
  await expect(
    page.getByRole('checkbox', {
      name: `${exercise} ${setNumber}세트 완료`,
      exact: true,
      includeHidden: true,
    }),
  ).toHaveAttribute('aria-checked', 'true');
}

export function restSheet(page: Page): Locator {
  return page.getByRole('dialog', { name: '휴식' });
}

export async function skipRest(page: Page): Promise<void> {
  const sheet = restSheet(page);
  await expect(sheet).toBeVisible();
  await sheet.getByRole('button', { name: '건너뛰기' }).click();
  await expect(sheet).toBeHidden();
}

/** 홈의 오늘 루틴에서 `운동 시작`을 눌러 S-08로 간다 */
export async function startTodayRoutine(page: Page, routineName: string): Promise<void> {
  await expect(page.getByRole('region', { name: '오늘 할 운동' })).toContainText(routineName);
  await page.getByRole('button', { name: '운동 시작' }).click();
  await expect(page).toHaveURL('/workout');
  await expectScreen(page, routineName);
}

/** 미완료 세트가 없을 때 `종료`를 누르면 확인 없이 S-10 요약으로 간다(T6 4.6.6절) */
export async function finishSession(page: Page): Promise<void> {
  await page.getByRole('button', { name: '종료', exact: true }).click();
  await expect(page).toHaveURL(/\/workout\/summary\//);
  await expectScreen(page, '세션 요약');
}

export interface MeasurementInput {
  date: string;
  weight: number;
  bodyFatPercent?: number;
  skeletalMuscle?: number;
}

/** S-14에서 측정 추가(S-15)를 열어 저장한다. 저장하면 S-14로 돌아온다 */
export async function addMeasurement(page: Page, input: MeasurementInput): Promise<void> {
  await expectScreen(page, '체성분');
  // 헤더 `[+]`. 빈 상태에는 같은 이름의 버튼도 있다.
  await page.getByRole('link', { name: '측정 추가' }).click();
  await expectScreen(page, '측정 추가');
  await page.getByLabel('측정일').fill(input.date);
  await fillNumber(page.getByRole('spinbutton', { name: '체중', exact: true }), input.weight);
  if (input.bodyFatPercent !== undefined) {
    await fillNumber(
      page.getByRole('spinbutton', { name: '체지방률', exact: true }),
      input.bodyFatPercent,
    );
  }
  if (input.skeletalMuscle !== undefined) {
    await fillNumber(
      page.getByRole('spinbutton', { name: '골격근량', exact: true }),
      input.skeletalMuscle,
    );
  }
  await page.getByRole('button', { name: '저장', exact: true }).click();
  await expect(page).toHaveURL('/body');
}

/** S-16 `JSON으로 내보내기`로 받은 파일을 테스트 출력 폴더에 저장하고 경로를 돌려준다 */
export async function exportBackup(page: Page, testInfo: TestInfo): Promise<string> {
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'JSON으로 내보내기' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.json$/);
  const path = testInfo.outputPath(file.suggestedFilename());
  await file.saveAs(path);
  return path;
}

/** S-16 `백업 파일 가져오기` → 미리보기에서 덮어쓰기 선택 → 덮어쓰기 확인 (T9 3.10절) */
export async function importBackupOverwrite(page: Page, path: string): Promise<void> {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: '백업 파일 가져오기' }).click();
  await (await chooser).setFiles(path);

  const preview = page.getByRole('dialog', { name: '백업 파일 가져오기' });
  // 방식 기본값은 병합이다
  await preview.getByRole('radio', { name: '덮어쓰기' }).click();
  await preview.getByRole('button', { name: '가져오기', exact: true }).click();
  const confirm = page.getByRole('alertdialog', { name: '현재 데이터를 모두 바꿀까요?' });
  await confirm.getByRole('button', { name: '덮어쓰기' }).click();
  await expect(confirm).toBeHidden();
}

/**
 * 앱 데이터를 모두 지운 새 기기 상태로 만든다. 초기화 토큰을 바꾸고 새로고침하면
 * fixture의 초기화 스크립트가 앱보다 먼저 IndexedDB를 지운다(fixtures.ts).
 */
export async function resetAppData(page: Page): Promise<void> {
  await page.evaluate((key) => localStorage.setItem(key, 'reset-by-test'), RESET_KEY);
  await page.reload();
  await expect(heading(page)).toBeVisible();
}
