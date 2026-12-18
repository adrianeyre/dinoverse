import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { routes } from '../../app/routes';
import { questions } from '../../data';
import { useParentGate } from './parent-gate';
import { QUESTIONS_FILE, QUESTIONS_FILE_URL } from './QuestionBankPage';

const renderAt = (path: string) =>
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);

async function passGate() {
  const label = screen.getByText(/What is \d+ × \d+\?/).textContent!;
  const [, a, b] = /What is (\d+) × (\d+)/.exec(label)!;
  await userEvent.type(screen.getByLabelText(/What is/), String(Number(a) * Number(b)));
  await userEvent.click(screen.getByRole('button', { name: 'Unlock' }));
}

describe('Parent view of the question bank (Q9)', () => {
  afterEach(() => useParentGate.getState().lock());

  it('sits behind the Parent gate', () => {
    renderAt('/settings/questions');
    expect(screen.getByRole('heading', { level: 1, name: 'Question bank' })).toBeInTheDocument();
    expect(screen.getByText(/What is \d+ × \d+\?/)).toBeInTheDocument();
    expect(screen.queryByText(questions[0]!.hint)).not.toBeInTheDocument();
  });

  it('lists every question with its Creature, both Levels, the answer and the hint', async () => {
    renderAt('/settings/questions');
    await passGate();
    expect(
      screen.getByRole('heading', { name: `All ${questions.length} questions` }),
    ).toBeInTheDocument();
    const first = questions[0]!;
    const card = screen.getByText(first.id).closest('li')!;
    expect(within(card).getByRole('heading', { level: 3 })).toHaveTextContent('T. rex');
    expect(within(card).getByText(first.easy.text)).toBeInTheDocument();
    expect(within(card).getByText(first.expert.text)).toBeInTheDocument();
    expect(within(card).getByText(first.hint)).toBeInTheDocument();
    expect(
      within(within(card).getByRole('list', { name: 'Easy answers' })).getByText(first.easy.answer),
    ).toHaveTextContent(first.easy.answer);
    expect(within(card).getAllByText('(the answer)')).toHaveLength(2);
  });

  it('explains how to edit questions.json, with no in-browser editing', async () => {
    renderAt('/settings/questions');
    await passGate();
    expect(screen.getAllByText(QUESTIONS_FILE).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: /questions\.json on GitHub/ })).toHaveAttribute(
      'href',
      QUESTIONS_FILE_URL,
    );
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('filters by Creature', async () => {
    renderAt('/settings/questions');
    await passGate();
    await userEvent.selectOptions(screen.getByLabelText('Show questions about'), 'Stegosaurus');
    const shown = questions.filter((question) => question.creatures.includes('stegosaurus'));
    expect(screen.getByRole('status')).toHaveTextContent(
      `Showing ${shown.length} of ${questions.length} questions.`,
    );
  });

  it('is linked from Settings', async () => {
    renderAt('/settings');
    await passGate();
    expect(screen.getByRole('link', { name: 'Question bank' })).toHaveAttribute(
      'href',
      '/settings/questions',
    );
  });
});
