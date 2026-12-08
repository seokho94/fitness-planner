import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { NumberStepper, type NumberStepperProps } from './NumberStepper';
import { NUMBER_STEPPER_PRESETS } from './stepper';

/** 제어 컴포넌트를 상태와 함께 그린다 */
function Controlled({
  initial,
  onChange,
  ...props
}: Omit<NumberStepperProps, 'value' | 'onChange'> & {
  initial: number | null;
  onChange?: (value: number | null) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <NumberStepper
      {...props}
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

const weightProps = { ...NUMBER_STEPPER_PRESETS.weight, label: '중량' };

describe('NumberStepper', () => {
  it('중량 999.5에서 + 2.5를 누르면 1000에서 멈추고 + 버튼이 비활성이 된다', () => {
    const onChange = vi.fn();
    render(<Controlled {...weightProps} initial={999.5} onChange={onChange} />);

    const plus = screen.getByRole('button', { name: '중량 2.5 kg 늘리기' });
    fireEvent.click(plus);

    expect(onChange).toHaveBeenLastCalledWith(1000);
    expect(screen.getByRole('spinbutton', { name: '중량' })).toHaveValue('1000');
    expect(plus).toBeDisabled();
    expect(screen.getByRole('button', { name: '중량 2.5 kg 줄이기' })).toBeEnabled();
  });

  it('- 버튼은 현재 값에서 step을 뺀다', () => {
    const onChange = vi.fn();
    render(<Controlled {...weightProps} initial={60} onChange={onChange} />);

    fireEvent.click(screen.getByRole('button', { name: '중량 2.5 kg 줄이기' }));

    expect(onChange).toHaveBeenLastCalledWith(57.5);
    expect(screen.getByRole('spinbutton', { name: '중량' })).toHaveValue('57.5');
  });

  it('직접 입력은 blur 때 쉼표를 소수점으로 바꾸고 범위로 잘라 onChange를 부른다', () => {
    const onChange = vi.fn();
    render(<Controlled {...weightProps} initial={60} onChange={onChange} />);
    const input = screen.getByRole('spinbutton', { name: '중량' });

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '62,5' } });
    fireEvent.blur(input);
    expect(onChange).toHaveBeenLastCalledWith(62.5);

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '2000' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenLastCalledWith(1000);
    expect(input).toHaveValue('1000');
  });

  it('위·아래 화살표 키로 증감한다', () => {
    const onChange = vi.fn();
    render(
      <Controlled {...NUMBER_STEPPER_PRESETS.reps} label="횟수" initial={8} onChange={onChange} />,
    );
    const input = screen.getByRole('spinbutton', { name: '횟수' });

    fireEvent.keyDown(input, { key: 'ArrowUp' });
    expect(onChange).toHaveBeenLastCalledWith(9);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(onChange).toHaveBeenLastCalledWith(8);
    expect(screen.getByRole('button', { name: '횟수 1회 늘리기' })).toBeInTheDocument();
  });

  it('allowEmpty=false인데 빈 칸으로 blur하면 오류 상태가 되고, 값을 고치면 해제된다', () => {
    const onChange = vi.fn();
    render(<Controlled {...weightProps} initial={60} onChange={onChange} />);
    const input = screen.getByRole('spinbutton', { name: '중량' });

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.blur(input);

    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('값을 입력해 주세요');
    expect(input).toHaveAccessibleDescription('값을 입력해 주세요');

    fireEvent.change(input, { target: { value: '70' } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    fireEvent.blur(input);
    expect(onChange).toHaveBeenLastCalledWith(70);
  });

  it('allowEmpty=true면 빈 칸을 null로 보낸다', () => {
    const onChange = vi.fn();
    render(
      <Controlled
        {...NUMBER_STEPPER_PRESETS.rpe}
        label="RPE"
        allowEmpty
        initial={8}
        onChange={onChange}
      />,
    );
    const input = screen.getByRole('spinbutton', { name: 'RPE' });

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.blur(input);

    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(input).not.toHaveAttribute('aria-invalid');
  });

  it('clamp=false면 범위 밖 값을 자르지 않고 오류로 둔다', () => {
    const onChange = vi.fn();
    render(
      <Controlled
        {...NUMBER_STEPPER_PRESETS.bodyWeight}
        label="체중"
        clamp={false}
        initial={70}
        onChange={onChange}
      />,
    );
    const input = screen.getByRole('spinbutton', { name: '체중' });

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '400' } });
    fireEvent.blur(input);

    expect(onChange).toHaveBeenLastCalledWith(400);
    expect(screen.getByRole('alert')).toHaveTextContent('20~300 사이로 입력해 주세요');
  });

  it('비활성이면 입력칸과 두 버튼 모두 비활성', () => {
    render(<NumberStepper {...weightProps} value={60} onChange={vi.fn()} disabled />);

    expect(screen.getByRole('spinbutton', { name: '중량' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '중량 2.5 kg 늘리기' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '중량 2.5 kg 줄이기' })).toBeDisabled();
  });

  it('error prop이 있으면 aria-invalid와 aria-describedby로 문구를 연결한다', () => {
    render(
      <NumberStepper {...weightProps} value={60} onChange={vi.fn()} error="중량을 확인해 주세요" />,
    );
    const input = screen.getByRole('spinbutton', { name: '중량' });

    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('중량을 확인해 주세요');
  });

  it('버튼은 44px 이상 터치 대상 클래스를 쓴다', () => {
    render(<NumberStepper {...weightProps} value={60} onChange={vi.fn()} />);

    expect(screen.getByRole('button', { name: '중량 2.5 kg 늘리기' })).toHaveClass('size-11');
  });
});
