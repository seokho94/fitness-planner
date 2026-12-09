import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderAt, resetViewport, setViewportWidth } from './testUtils';

afterEach(() => {
  resetViewport();
});

// 홈 헤더는 오늘 날짜다(T5 6.1절)
const HOME_TITLE = /^오늘 /;

/** IA 2.1절 경로 표: [경로, 화면 ID, 헤더 제목] */
const ROUTE_TABLE: Array<[string, string, string | RegExp]> = [
  ['/', 'S-01', HOME_TITLE],
  ['/exercises', 'S-02', '운동 라이브러리'],
  ['/workout/exercises', 'S-02', '운동 선택'],
  ['/routines/new/exercises', 'S-02', '운동 선택'],
  ['/routines/r-1/edit/exercises', 'S-02', '운동 선택'],
  ['/exercises/e-1', 'S-03', '운동 상세'],
  ['/exercises/new', 'S-04', '운동 추가'],
  ['/exercises/e-1/edit', 'S-04', '운동 편집'],
  ['/routines', 'S-05', '루틴'],
  ['/routines/new', 'S-06', '새 루틴'],
  ['/routines/r-1/edit', 'S-06', '루틴 편집'],
  ['/routines/plan', 'S-07', '주간 계획'],
  ['/workout', 'S-08', '운동 세션'],
  ['/workout/summary/s-1', 'S-10', '세션 요약'],
  ['/history', 'S-11', '히스토리'],
  ['/history/sessions/s-1', 'S-12', '세션 상세'],
  ['/history/stats', 'S-13', '통계'],
  ['/body', 'S-14', '체성분'],
  ['/body/new', 'S-15', '체성분 입력'],
  ['/body/m-1/edit', 'S-15', '체성분 수정'],
  ['/settings', 'S-16', '설정'],
];

const TAB_BAR_SHOWN = [
  '/',
  '/exercises',
  '/exercises/e-1',
  '/routines',
  '/routines/plan',
  '/history',
  '/history/sessions/s-1',
  '/history/stats',
  '/body',
  '/settings',
];

const TAB_BAR_HIDDEN = [
  '/exercises/new',
  '/exercises/e-1/edit',
  '/routines/new',
  '/routines/r-1/edit',
  '/routines/new/exercises',
  '/workout',
  '/workout/exercises',
  '/workout/summary/s-1',
  '/body/new',
  '/body/m-1/edit',
];

const bottomTabBar = () => screen.queryByRole('navigation', { name: '하단 탭' });
const sideNav = () => screen.queryByRole('navigation', { name: '사이드 내비게이션' });

describe('라우팅 (IA 2.1절)', () => {
  it.each(ROUTE_TABLE)('%s → %s 자리 표시 페이지', (path, screenId, title) => {
    const { container } = renderAt([path]);

    expect(screen.getByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(container.querySelector(`[data-screen="${screenId}"]`)).not.toBeNull();
  });

  it('선택 모드 S-02는 부모 화면을 유지한 채 위에 그린다', () => {
    const { container } = renderAt(['/routines/r-1/edit/exercises']);

    expect(screen.getByRole('heading', { level: 1, name: '루틴 편집' })).toBeInTheDocument();
    expect(container.querySelector('[data-screen="S-06"]')).not.toBeNull();
    expect(screen.getByRole('heading', { level: 1, name: '운동 선택' })).toBeInTheDocument();
  });

  it('없는 경로는 /로 보낸다', async () => {
    const { router } = renderAt(['/no-such-page']);

    expect(await screen.findByRole('heading', { level: 1, name: HOME_TITLE })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });
});

describe('탭 바 표시 규칙 (IA 1.2절)', () => {
  it.each(TAB_BAR_SHOWN)('%s 에서는 탭 바가 보인다', (path) => {
    renderAt([path]);
    expect(bottomTabBar()).toBeInTheDocument();
  });

  it.each(TAB_BAR_HIDDEN)('%s 에서는 탭 바가 보이지 않는다', (path) => {
    renderAt([path]);
    expect(bottomTabBar()).not.toBeInTheDocument();
  });

  it('활성 탭은 URL 접두어로 정한다', () => {
    renderAt(['/exercises/e-1']);
    expect(screen.getByRole('link', { name: '루틴' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: '홈' })).not.toHaveAttribute('aria-current');
  });

  it('탭을 누르면 탭 루트로 이동한다', async () => {
    const { router } = renderAt(['/history/stats']);
    fireEvent.click(screen.getByRole('link', { name: '체성분' }));

    expect(await screen.findByRole('heading', { level: 1, name: '체성분' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/body');
  });
});

describe('반응형 내비게이션 (IA 1.3절)', () => {
  it('360px 폭에서는 하단 탭이 보이고 사이드 내비는 없다', () => {
    setViewportWidth(360);
    renderAt(['/']);

    expect(bottomTabBar()).toBeInTheDocument();
    expect(sideNav()).not.toBeInTheDocument();
  });

  it('1024px 이상에서는 사이드 내비가 보이고 하단 탭은 없다', () => {
    setViewportWidth(1024);
    renderAt(['/']);

    expect(sideNav()).toBeInTheDocument();
    expect(bottomTabBar()).not.toBeInTheDocument();
  });

  it('탭 바를 숨기는 화면도 PC 폭에서는 사이드 내비를 보여 준다', () => {
    setViewportWidth(1280);
    renderAt(['/exercises/new']);

    expect(sideNav()).toBeInTheDocument();
  });

  it('S-08 운동 세션은 모든 폭에서 내비게이션을 숨긴다', () => {
    setViewportWidth(1280);
    renderAt(['/workout']);

    expect(sideNav()).not.toBeInTheDocument();
    expect(bottomTabBar()).not.toBeInTheDocument();
  });
});

describe('헤더 뒤로 (IA 2.4절)', () => {
  it('/history/sessions/:id에 바로 들어가 뒤로를 누르면 /history로 간다', async () => {
    const { router } = renderAt(['/history/sessions/s-1']);
    fireEvent.click(screen.getByRole('button', { name: '뒤로' }));

    expect(await screen.findByRole('heading', { level: 1, name: '히스토리' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/history');
  });

  it('앱 안 이동 기록이 있으면 직전 화면으로 돌아간다', async () => {
    const { router } = renderAt(['/history/stats', '/history/sessions/s-1']);
    fireEvent.click(screen.getByRole('button', { name: '뒤로' }));

    expect(await screen.findByRole('heading', { level: 1, name: '통계' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/history/stats');
  });

  it('S-10 세션 요약에서 뒤로는 기록과 상관없이 홈으로 간다', async () => {
    const { router } = renderAt(['/history', '/workout/summary/s-1']);
    fireEvent.click(screen.getByRole('button', { name: '뒤로' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('탭 루트에는 뒤로 버튼이 없다', () => {
    renderAt(['/history']);
    expect(screen.queryByRole('button', { name: '뒤로' })).not.toBeInTheDocument();
  });
});

describe('오버레이 스택과 Android 뒤로 (IA 2.4절)', () => {
  it('ESC는 선택 모드 S-02를 닫고 부모 화면에 남는다', async () => {
    const { router } = renderAt(['/routines/new', '/routines/new/exercises']);
    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => expect(router.state.location.pathname).toBe('/routines/new'));
    expect(screen.queryByRole('heading', { level: 1, name: '운동 선택' })).not.toBeInTheDocument();
  });

  it('ESC는 오버레이가 없으면 화면을 옮기지 않는다', () => {
    const { router } = renderAt(['/history', '/history/stats']);
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(router.state.location.pathname).toBe('/history/stats');
  });

  it('Android 뒤로: 홈이 아닌 탭 루트는 홈으로, 홈에서는 앱을 종료한다', async () => {
    const { router, platform } = renderAt(['/history']);

    platform.backButton.press();
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    // 라우터 상태는 바로 바뀌지만 뒤로 핸들러는 홈을 다시 그린 뒤에야 새 경로로 다시 등록된다.
    expect(await screen.findByRole('heading', { level: 1, name: HOME_TITLE })).toBeInTheDocument();

    platform.backButton.press();
    await waitFor(() => expect(platform.backButton.exited).toBe(true));
  });

  it('Android 뒤로: 하위 화면은 헤더 뒤로와 같이 동작한다', async () => {
    const { router, platform } = renderAt(['/history/sessions/s-1']);

    platform.backButton.press();
    await waitFor(() => expect(router.state.location.pathname).toBe('/history'));
  });
});
