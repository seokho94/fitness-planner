import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { DurationInput, type DurationInputProps } from './DurationInput';
import { DURATION_PRESETS } from './stepper';

function Controlled({
  initial,
  onChange,
  ...props
}: Omit<DurationInputProps, 'value' | 'onChange'> & {
  initial: number | null;
  onChange?: (value: number | null) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <DurationInput
      {...props}
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

const restProps = { ...DURATION_PRESETS.rest, label: '휴식 시간' };

describe('DurationInput', () => {
  it('휴식 시간 설정에서 10 → + 를 누르면 15가 된다', () => {
    const onChange = vi.fn();
    render(<Controlled {...restProps} initial={10} onChange={onChange} />);
    const input = screen.getByRole('spinbutton', { name: '휴식 시간' });
    expect(input).toHaveValue('00:10');

    fireEvent.click(screen.getByRole('button', { name: '휴식 시간 15초 늘리기' }));

    expect(onChange).toHaveBeenLastCalledWith(15);
    expect(input).toHaveValue('00:15');
    expect(input).toHaveAttribute('aria-valuetext', '15초');

    fireEvent.click(screen.getByRole('button', { name: '휴식 시간 15초 줄이기' }));
    expect(onChange).toHaveBeenLastCalledWith(10);
  });

  it('직접 입력 0:90은 01:30이 된다', () => {
    const onChange = vi.fn();
    render(<Controlled {...restProps} initial={60} onChange={onChange} />);
    const input = screen.getByRole('spinbutton', { name: '휴식 시간' });

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '0:90' } });
    fireEvent.blur(input);

    expect(onChange).toHaveBeenLastCalledWith(90);
    expect(input).toHaveValue('01:30');
  });

  it('초 정수 입력을 받고 범위 밖이면 min/max로 자른다', () => {
    const onChange = vi.fn();
    render(<Controlled {...restProps} initial={60} onChange={onChange} />);
    const input = screen.getByRole('spinbutton', { name: '휴식 시간' });

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '1000' } });
    fireEvent.blur(input);
    expect(onChange).toHaveBeenLastCalledWith(600);
    expect(input).toHaveValue('10:00');

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '3' } });
    fireEvent.blur(input);
    expect(onChange).toHaveBeenLastCalledWith(10);
  });

  it('형식이 틀리면 이전 값으로 되돌린다', () => {
    const onChange = vi.fn();
    render(<Controlled {...restProps} initial={90} onChange={onChange} />);
    const input = screen.getByRole('spinbutton', { name: '휴식 시간' });

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '1분' } });
    fireEvent.blur(input);

    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveValue('01:30');
  });

  it('60분 이상은 h:mm:ss로 표시하고 빈 칸을 허용할 수 있다', () => {
    const onChange = vi.fn();
    render(
      <Controlled
        {...DURATION_PRESETS.setDuration}
        label="세트 시간"
        allowEmpty
        initial={3912}
        onChange={onChange}
      />,
    );
    const input = screen.getByRole('spinbutton', { name: '세트 시간' });
    expect(input).toHaveValue('1:05:12');

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.blur(input);
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(input).toHaveValue('');
  });

  it('비활성이면 버튼과 입력칸이 비활성', () => {
    render(<DurationInput {...restProps} value={90} onChange={vi.fn()} disabled />);

    expect(screen.getByRole('spinbutton', { name: '휴식 시간' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '휴식 시간 15초 늘리기' })).toBeDisabled();
  });
});
