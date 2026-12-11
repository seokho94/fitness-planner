import { afterEach, describe, expect, it, vi } from 'vitest';
import { newId } from './id';

const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('newId (UUID v7)', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('소문자 UUID v7 형식이다', () => {
    expect(newId()).toMatch(UUID_V7);
  });

  // uuid v7은 시계가 뒤로 가면 직전 시각을 이어 쓰므로(단조 증가) 실제 시각보다 미래 시각을 쓴다.
  it('시각이 흐르면 생성 결과가 시간순으로 정렬된다', () => {
    vi.useFakeTimers();
    const times = [
      '2099-01-01T00:00:00.000Z',
      '2099-06-15T12:00:00.000Z',
      '2099-12-31T23:59:59.999Z',
    ];
    const ids = times.map((at) => {
      vi.setSystemTime(new Date(at));
      return newId();
    });

    expect([...ids].sort()).toEqual(ids);
    // 앞 48비트가 생성 시각(ms)이다
    expect(ids.map((id) => parseInt(id.replace(/-/g, '').slice(0, 12), 16))).toEqual(
      times.map((at) => Date.parse(at)),
    );
  });

  it('같은 ms 안에서 연속 생성해도 생성 순서대로 정렬되고 중복이 없다', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2100-01-01T00:00:00.000Z'));
    const ids = Array.from({ length: 1000 }, () => newId());

    expect([...ids].sort()).toEqual(ids);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
