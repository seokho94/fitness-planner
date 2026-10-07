import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EmptyState } from './EmptyState';

describe('EmptyState', () => {
  it('제목·설명·다음 행동 버튼을 보이고 버튼을 누르면 onClick을 부른다', () => {
    const onClick = vi.fn();
    render(
      <EmptyState
        title="아직 루틴이 없어요"
        description="루틴을 만들면 오늘 할 운동이 보여요"
        action={{ label: '루틴 만들기', onClick }}
      />,
    );

    expect(screen.getByText('아직 루틴이 없어요')).toBeInTheDocument();
    expect(screen.getByText('루틴을 만들면 오늘 할 운동이 보여요')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '루틴 만들기' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('비활성 action은 버튼을 막고 이유를 버튼 설명으로 연결한다', () => {
    render(
      <EmptyState
        title="아직 운동 기록이 없어요"
        action={{
          label: '운동 시작',
          onClick: vi.fn(),
          disabled: true,
          disabledReason: '진행 중인 운동이 있어 새로 시작할 수 없어요',
        }}
      />,
    );

    const button = screen.getByRole('button', { name: '운동 시작' });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription('진행 중인 운동이 있어 새로 시작할 수 없어요');
  });

  it('error 변형은 role=alert와 기본 제목 "불러오지 못했어요"를 쓴다', () => {
    const onRetry = vi.fn();
    render(<EmptyState variant="error" action={{ label: '다시 시도', onClick: onRetry }} />);

    expect(screen.getByRole('alert')).toHaveTextContent('불러오지 못했어요');
    fireEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('action이 없으면 버튼을 그리지 않는다', () => {
    render(<EmptyState variant="no-results" title="조건에 맞는 운동이 없어요" />);

    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
