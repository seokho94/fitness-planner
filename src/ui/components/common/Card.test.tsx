import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Card } from './Card';
import { ListRow } from './ListRow';

describe('Card', () => {
  it('내용을 그리고 테두리 없이 면 클래스를 쓴다', () => {
    render(<Card data-testid="card">내용</Card>);
    const card = screen.getByTestId('card');
    expect(card).toHaveTextContent('내용');
    expect(card.className).toContain('bg-card');
    expect(card.className).not.toContain('border');
  });

  it('accent·primary 변형은 해당 면 색을 쓴다', () => {
    render(
      <>
        <Card variant="accent" data-testid="a" />
        <Card variant="primary" data-testid="p" />
      </>,
    );
    expect(screen.getByTestId('a').className).toContain('bg-accent');
    expect(screen.getByTestId('p').className).toContain('bg-primary');
  });
});

describe('ListRow', () => {
  it('제목·보조·오른쪽 값을 그린다', () => {
    render(<ListRow leading={<i>●</i>} title="벤치프레스" subtitle="가슴" trailing="60kg" />);
    expect(screen.getByText('벤치프레스')).toBeInTheDocument();
    expect(screen.getByText('가슴')).toBeInTheDocument();
    expect(screen.getByText('60kg')).toBeInTheDocument();
  });
});
