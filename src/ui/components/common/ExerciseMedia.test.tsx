import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EXERCISE_SEED } from '@/data/seed/exerciseSeed';
import { ExerciseMotion } from './ExerciseMotion';
import { ExerciseThumb } from './ExerciseThumb';

const bench = EXERCISE_SEED.exercises.find((e) => e.code === 'BARBELL_BENCH_PRESS')!;
const treadmill = EXERCISE_SEED.exercises.find((e) => e.code === 'TREADMILL_RUN')!;

const seedSubject = (row: typeof bench) => ({
  id: row.id,
  name: row.name,
  primaryMuscle: row.primaryMuscle,
  trackingType: row.trackingType,
  isCustom: false,
});
const benchSubject = seedSubject(bench);
const customSubject = { ...benchSubject, id: 'custom-1', name: '내 운동', isCustom: true };

function mockReducedMotion(reduce: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: reduce && query.includes('prefers-reduced-motion'),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

const activeFrame = (container: HTMLElement) =>
  container.querySelector('img[data-active="true"]')?.getAttribute('data-frame');

beforeEach(() => {
  vi.useFakeTimers();
  mockReducedMotion(false);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('ExerciseMotion', () => {
  it('간격마다 프레임을 바꾸고 일시정지 버튼으로 멈춘다', () => {
    const { container } = render(<ExerciseMotion exercise={benchSubject} intervalMs={900} />);
    expect(activeFrame(container)).toBe('0');

    advance(900);
    expect(activeFrame(container)).toBe('1');
    advance(900);
    expect(activeFrame(container)).toBe('0');

    const button = screen.getByRole('button', { name: '동작 시연 재생' });
    expect(button).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'false');

    advance(5000);
    expect(activeFrame(container)).toBe('0');

    fireEvent.click(button);
    advance(900);
    expect(activeFrame(container)).toBe('1');
  });

  it('움직임 줄이기가 켜져 있으면 자동 재생하지 않고, 버튼을 누르면 재생한다', () => {
    mockReducedMotion(true);
    const { container } = render(<ExerciseMotion exercise={benchSubject} />);
    const button = screen.getByRole('button', { name: '동작 시연 재생' });
    expect(button).toHaveAttribute('aria-pressed', 'false');

    advance(5000);
    expect(activeFrame(container)).toBe('0');

    fireEvent.click(button);
    advance(900);
    expect(activeFrame(container)).toBe('1');
  });

  it('탭이 숨겨지면 멈추고 돌아오면 이어서 재생한다', () => {
    const { container } = render(<ExerciseMotion exercise={benchSubject} />);
    const setVisibility = (state: 'hidden' | 'visible') => {
      vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
      act(() => {
        document.dispatchEvent(new Event('visibilitychange'));
      });
    };

    setVisibility('hidden');
    advance(5000);
    expect(activeFrame(container)).toBe('0');

    setVisibility('visible');
    advance(900);
    expect(activeFrame(container)).toBe('1');
  });

  it('화면 밖이면 멈춘다', () => {
    let notify: (visible: boolean) => void = () => {};
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(cb: (entries: { isIntersecting: boolean }[]) => void) {
          notify = (visible) => cb([{ isIntersecting: visible }]);
        }
        observe() {}
        disconnect() {}
      },
    );
    const { container } = render(<ExerciseMotion exercise={benchSubject} />);

    act(() => notify(false));
    advance(5000);
    expect(activeFrame(container)).toBe('0');

    act(() => notify(true));
    advance(900);
    expect(activeFrame(container)).toBe('1');
  });

  it('모든 img에 한국어 alt가 있다', () => {
    render(<ExerciseMotion exercise={benchSubject} />);
    expect(screen.getByAltText(`${bench.name} 동작 시작 자세`)).toBeInTheDocument();
    expect(screen.getByAltText(`${bench.name} 동작 끝 자세`)).toBeInTheDocument();
  });

  it('이미지 로드 오류가 나면 대체 이미지를 보이고 컨트롤을 숨긴다', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<ExerciseMotion exercise={benchSubject} />);
    fireEvent.error(screen.getByAltText(`${bench.name} 동작 시작 자세`));

    expect(screen.getByTestId('exercise-media-fallback')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('사용자 정의 운동과 매칭이 없는 운동은 대체 이미지다', () => {
    const { unmount } = render(<ExerciseMotion exercise={customSubject} />);
    expect(screen.getByTestId('exercise-media-fallback')).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
    unmount();

    render(<ExerciseMotion exercise={seedSubject(treadmill)} />);
    expect(screen.getByTestId('exercise-media-fallback')).toBeInTheDocument();
  });
});

describe('ExerciseThumb', () => {
  it('lazy 로딩과 한국어 alt를 가진 이미지를 보인다', () => {
    render(<ExerciseThumb exercise={benchSubject} />);
    const img = screen.getByAltText(`${bench.name} 동작 시작 자세`);
    expect(img).toHaveAttribute('loading', 'lazy');
    expect(img).toHaveAttribute('src', '/exercise-media/BARBELL_BENCH_PRESS/0.svg');
  });

  it('사용자 정의 운동이면 대체 이미지를 보인다', () => {
    render(<ExerciseThumb exercise={customSubject} />);
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByTestId('exercise-media-fallback')).toHaveAttribute('aria-hidden', 'true');
  });

  it('이미지 로드 오류가 나면 대체 이미지로 바뀐다', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<ExerciseThumb exercise={benchSubject} />);
    fireEvent.error(screen.getByAltText(`${bench.name} 동작 시작 자세`));
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByTestId('exercise-media-fallback')).toBeInTheDocument();
  });
});
