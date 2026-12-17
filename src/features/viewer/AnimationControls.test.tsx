import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AnimationControls } from './AnimationControls';
import { clipLabel, defaultClip } from './animation';

const setup = (clips: string[], clip: string | null, playing = false) => {
  const onChooseClip = vi.fn();
  const onTogglePlay = vi.fn();
  const view = render(
    <AnimationControls
      clips={clips}
      clip={clip}
      playing={playing}
      onChooseClip={onChooseClip}
      onTogglePlay={onTogglePlay}
    />,
  );
  return { ...view, onChooseClip, onTogglePlay };
};

describe('AnimationControls', () => {
  it('renders nothing without clips', () => {
    const { container } = setup([], null);
    expect(container).toBeEmptyDOMElement();
  });

  it('names a single clip and offers Play', async () => {
    const { onTogglePlay } = setup(['walk_cycle'], 'walk_cycle');
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    expect(screen.getByText('Walk cycle')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(onTogglePlay).toHaveBeenCalledOnce();
  });

  it('lets the child choose between several clips, and shows Pause while playing', async () => {
    const { onChooseClip } = setup(['Idle', 'Walk', 'Roar'], 'Idle', true);
    const select = screen.getByRole('combobox', { name: 'Move' });
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Idle',
      'Walk',
      'Roar',
    ]);
    await userEvent.selectOptions(select, 'Roar');
    expect(onChooseClip).toHaveBeenCalledWith('Roar');
    expect(screen.getByRole('button', { name: 'Pause' })).toBeInTheDocument();
  });

  it('picks an idle clip first, otherwise the first clip', () => {
    expect(defaultClip(['Walk', 'Idle_Loop'])).toBe('Idle_Loop');
    expect(defaultClip(['Walk', 'Run'])).toBe('Walk');
    expect(defaultClip([])).toBeNull();
    expect(clipLabel('tail-swish')).toBe('Tail swish');
    expect(clipLabel('')).toBe('Move');
  });
});
