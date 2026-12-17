import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { regions } from '../../data';
import { RegionList } from './RegionList';
import { WorldMap } from './WorldMap';
import { COUNTRIES } from './world-shapes';

const countryPath = (container: HTMLElement, name: string, continent: string) => {
  const index = COUNTRIES.findIndex((c) => c.name === name && c.continent === continent);
  const path = container.querySelector<SVGPathElement>(`[data-country="${index}"]`);
  if (!path) throw new Error(`${name} is not on the map`);
  return path;
};

const tooltip = () => screen.queryByTestId('country-tooltip');

describe('WorldMap country tooltip', () => {
  it('draws every country', () => {
    const { container } = render(<WorldMap />);
    expect(container.querySelectorAll('[data-country]')).toHaveLength(COUNTRIES.length);
  });

  it('names the country and its continent under a mouse pointer', async () => {
    const user = userEvent.setup();
    const { container } = render(<WorldMap />);
    expect(tooltip()).toBeNull();

    await user.hover(countryPath(container, 'France', 'europe'));
    expect(tooltip()).toHaveAttribute('data-open', 'true');
    expect(tooltip()).toHaveTextContent('France');
    expect(tooltip()).toHaveTextContent('Europe');
    expect(tooltip()).toHaveAttribute('aria-hidden', 'true');

    await user.hover(countryPath(container, 'Brazil', 'south-america'));
    expect(tooltip()).toHaveTextContent('BrazilSouth America');
  });

  it('names both parts of Russia', async () => {
    const user = userEvent.setup();
    const { container } = render(<WorldMap />);
    await user.hover(countryPath(container, 'Russia', 'europe'));
    expect(tooltip()).toHaveTextContent('RussiaEurope');
    await user.hover(countryPath(container, 'Russia', 'asia'));
    expect(tooltip()).toHaveTextContent('RussiaAsia');
  });

  it('hides when the pointer leaves the map', async () => {
    const user = userEvent.setup();
    const { container } = render(<WorldMap />);
    await user.hover(countryPath(container, 'Japan', 'asia'));
    expect(tooltip()).toHaveAttribute('data-open', 'true');
    await user.unhover(container.querySelector('svg')!);
    expect(tooltip()).toHaveAttribute('data-open', 'false');
  });

  it('is dismissed with Escape until the pointer moves to another country', async () => {
    const user = userEvent.setup();
    const { container } = render(<WorldMap />);
    const kenya = countryPath(container, 'Kenya', 'africa');
    await user.hover(kenya);
    await user.keyboard('{Escape}');
    expect(tooltip()).toHaveAttribute('data-open', 'false');

    await user.pointer({ target: kenya, coords: { clientX: 5, clientY: 5 } });
    expect(tooltip()).toHaveAttribute('data-open', 'false');

    await user.hover(countryPath(container, 'Egypt', 'africa'));
    expect(tooltip()).toHaveAttribute('data-open', 'true');
    expect(tooltip()).toHaveTextContent('Egypt');
  });

  it('shows nothing for touch, where a tap chooses the continent', async () => {
    const user = userEvent.setup();
    const onShapeClick = vi.fn();
    const { container } = render(<WorldMap onShapeClick={onShapeClick} />);
    await user.pointer({
      keys: '[TouchA]',
      target: countryPath(container, 'Brazil', 'south-america'),
    });
    expect(tooltip()).toBeNull();
    expect(onShapeClick).toHaveBeenCalledWith('south-america');
  });

  it('chooses the continent when any of its countries is clicked', async () => {
    const user = userEvent.setup();
    const onShapeClick = vi.fn();
    const { container } = render(<WorldMap onShapeClick={onShapeClick} />);
    await user.click(countryPath(container, 'Germany', 'europe'));
    expect(onShapeClick).toHaveBeenCalledWith('europe');
    await user.click(countryPath(container, 'Russia', 'asia'));
    expect(onShapeClick).toHaveBeenLastCalledWith('asia');
  });

  it('highlights the hovered country', async () => {
    const user = userEvent.setup();
    const { container } = render(<WorldMap />);
    const peru = countryPath(container, 'Peru', 'south-america');
    await user.hover(peru);
    expect(peru.getAttribute('class')).toContain('hovered');
    await user.unhover(container.querySelector('svg')!);
    expect(peru.getAttribute('class')).not.toContain('hovered');
  });
});

describe('WorldMap continent list', () => {
  const renderWithList = () =>
    render(
      <WorldMap
        legend={(highlighted) => (
          <RegionList
            label="Regions"
            items={regions.map((region) => ({ region, count: 1 }))}
            highlighted={highlighted}
            onSelect={() => {}}
          />
        )}
      />,
    );

  const listButton = (name: string) =>
    screen.getByRole('button', { name: new RegExp(`^${name},`) });
  const continent = (container: HTMLElement, id: string) =>
    container.querySelector(`svg [data-region="${id}"]`)!;

  it('lists every continent beside the map, not over it', () => {
    const { container } = renderWithList();
    const list = screen.getByRole('list', { name: 'Regions' });
    expect(list.closest('svg')).toBeNull();
    expect(container.querySelector('svg')?.parentElement?.contains(list)).toBe(false);
    expect(screen.getAllByRole('button')).toHaveLength(regions.length);
  });

  it('highlights a continent’s name when one of its countries is pointed at', async () => {
    const user = userEvent.setup();
    const { container } = renderWithList();
    await user.hover(countryPath(container, 'Kenya', 'africa'));
    expect(listButton('Africa')).toHaveAttribute('data-highlighted', 'true');
    expect(listButton('Asia')).not.toHaveAttribute('data-highlighted');

    await user.hover(countryPath(container, 'Russia', 'asia'));
    expect(listButton('Asia')).toHaveAttribute('data-highlighted', 'true');
    expect(listButton('Africa')).not.toHaveAttribute('data-highlighted');

    await user.unhover(container.querySelector('svg')!);
    expect(listButton('Asia')).not.toHaveAttribute('data-highlighted');
  });

  it('lights up the continent on the map when its name is pointed at or focused', async () => {
    const user = userEvent.setup();
    const { container } = renderWithList();
    await user.hover(listButton('Europe'));
    expect(continent(container, 'europe')).toHaveAttribute('data-highlighted', 'true');
    expect(listButton('Europe')).toHaveAttribute('data-highlighted', 'true');
    await user.unhover(listButton('Europe'));
    expect(continent(container, 'europe')).not.toHaveAttribute('data-highlighted');

    act(() => listButton('Australia').focus());
    expect(continent(container, 'australia')).toHaveAttribute('data-highlighted', 'true');
    act(() => listButton('Australia').blur());
    expect(continent(container, 'australia')).not.toHaveAttribute('data-highlighted');
  });
});
