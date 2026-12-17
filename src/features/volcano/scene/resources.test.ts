import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { disposeValue, useDisposable } from './resources';

const resource = () => ({ dispose: vi.fn() });

describe('GPU resource lifetimes (PRD §12.4)', () => {
  it('frees a resource, an array of them, or the values of an object', () => {
    const one = resource();
    const list = [resource(), resource()];
    const record = { geometry: resource(), material: resource(), count: 3 };
    disposeValue(one);
    disposeValue(list);
    disposeValue(record);
    disposeValue(null);
    expect(one.dispose).toHaveBeenCalledOnce();
    list.forEach((item) => expect(item.dispose).toHaveBeenCalledOnce());
    expect(record.geometry.dispose).toHaveBeenCalledOnce();
    expect(record.material.dispose).toHaveBeenCalledOnce();
  });

  it('frees what it made when the dependencies change and when it unmounts', () => {
    const made: ReturnType<typeof resource>[] = [];
    const { result, rerender, unmount } = renderHook(
      ({ size }: { size: number }) =>
        useDisposable(() => {
          const value = { ...resource(), size };
          made.push(value);
          return value;
        }, [size]),
      { initialProps: { size: 1 } },
    );
    const first = result.current;
    rerender({ size: 1 });
    expect(result.current).toBe(first);
    expect(first.dispose).not.toHaveBeenCalled();

    rerender({ size: 2 });
    expect(first.dispose).toHaveBeenCalledOnce();
    const second = result.current;
    expect(second).not.toBe(first);

    unmount();
    expect(second.dispose).toHaveBeenCalledOnce();
    expect(made).toHaveLength(2);
  });
});
