import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { FilterChipGroup } from './FilterChipGroup';

const MUSCLES = [
  { value: 'CHEST', label: '가슴' },
  { value: 'BACK', label: '등' },
  { value: 'LEGS', label: '하체', disabled: true },
];

function MultipleHarness({ onChange }: { onChange: (value: string[]) => void }) {
  const [value, setValue] = useState<string[]>([]);
  return (
    <FilterChipGroup
      label="부위 필터"
      allLabel="전체"
      options={MUSCLES}
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
    />
  );
}

const chip = (name: string) => screen.getByRole('button', { name });

describe('FilterChipGroup', () => {
  it('복수 선택: 칩을 누르면 aria-pressed가 바뀌고, "전체"를 누르면 빈 배열이 된다', () => {
    const onChange = vi.fn();
    render(<MultipleHarness onChange={onChange} />);

    // Radix ToggleGroup은 복수 선택을 화살표 키로 이동하는 toolbar로 그린다.
    expect(screen.getByRole('toolbar', { name: '부위 필터' })).toBeInTheDocument();
    expect(chip('전체')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('가슴')).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(chip('가슴'));
    expect(onChange).toHaveBeenLastCalledWith(['CHEST']);
    expect(chip('가슴')).toHaveAttribute('aria-pressed', 'true');
    expect(chip('전체')).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(chip('등'));
    expect(onChange).toHaveBeenLastCalledWith(['CHEST', 'BACK']);

    fireEvent.click(chip('전체'));
    expect(onChange).toHaveBeenLastCalledWith([]);
    expect(chip('전체')).toHaveAttribute('aria-pressed', 'true');
  });

  it('마지막 칩을 해제하면 빈 배열(= 전체)', () => {
    const onChange = vi.fn();
    render(<MultipleHarness onChange={onChange} />);

    fireEvent.click(chip('가슴'));
    fireEvent.click(chip('가슴'));

    expect(onChange).toHaveBeenLastCalledWith([]);
  });

  it('옵션별 disabled와 그룹 disabled를 지킨다', () => {
    const onChange = vi.fn();
    const { rerender } = render(<MultipleHarness onChange={onChange} />);
    expect(chip('하체')).toBeDisabled();

    rerender(
      <FilterChipGroup
        label="부위 필터"
        options={MUSCLES}
        value={[]}
        onChange={onChange}
        disabled
      />,
    );
    expect(chip('가슴')).toBeDisabled();
    expect(chip('등')).toBeDisabled();
  });

  it('단일 선택: 다른 칩을 고르면 바뀌고, 선택된 칩을 다시 눌러도 비우지 않는다', () => {
    const onChange = vi.fn();
    render(
      <FilterChipGroup
        type="single"
        label="기간"
        options={[
          { value: '4W', label: '4주' },
          { value: '12W', label: '12주' },
        ]}
        value="4W"
        onChange={onChange}
      />,
    );

    fireEvent.click(screen.getByText('12주'));
    expect(onChange).toHaveBeenLastCalledWith('12W');

    onChange.mockClear();
    fireEvent.click(screen.getByText('4주'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('도움말을 그룹 아래에 보이고 aria-describedby로 연결한다', () => {
    render(
      <FilterChipGroup
        label="부위 필터"
        options={MUSCLES}
        value={[]}
        onChange={vi.fn()}
        description="주 부위 기준으로 걸러요"
      />,
    );

    expect(screen.getByRole('toolbar', { name: '부위 필터' })).toHaveAccessibleDescription(
      '주 부위 기준으로 걸러요',
    );
  });

  it('오류가 있으면 그룹에 aria-invalid와 문구를 연결한다', () => {
    render(
      <FilterChipGroup
        label="주 부위"
        options={MUSCLES}
        value={[]}
        onChange={vi.fn()}
        error="주 부위를 하나 선택해 주세요"
      />,
    );

    const group = screen.getByRole('toolbar', { name: '주 부위' });
    expect(group).toHaveAttribute('aria-invalid', 'true');
    expect(group).toHaveAccessibleDescription('주 부위를 하나 선택해 주세요');
    expect(screen.getByRole('alert')).toHaveTextContent('주 부위를 하나 선택해 주세요');
  });
});
