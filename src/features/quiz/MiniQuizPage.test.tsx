import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { routes } from '../../app/routes';
import { questions } from '../../data';
import { useSavedState } from '../../lib/storage/store';
import { QuizRunner } from './QuizRunner';
import { mockSpeech } from '../../test/fixtures';

const renderQuiz = () =>
  render(
    <RouterProvider
      router={createMemoryRouter(routes, {
        initialEntries: ['/creatures/tyrannosaurus-rex/quiz'],
      })}
    />,
  );

describe('Mini quiz (Q4–Q6)', () => {
  let speech: ReturnType<typeof mockSpeech>;
  afterEach(() => {
    speech?.restore();
    useSavedState.getState().resetAll();
  });

  it('is started from the Creature page', async () => {
    render(
      <RouterProvider
        router={createMemoryRouter(routes, { initialEntries: ['/creatures/tyrannosaurus-rex'] })}
      />,
    );
    expect(screen.getByRole('link', { name: /Quiz/ })).toHaveAttribute(
      'href',
      '/creatures/tyrannosaurus-rex/quiz',
    );
  });

  it('runs three questions with gentle feedback and a celebration', async () => {
    speech = mockSpeech([{}]);
    renderQuiz();
    expect(screen.getByText(/Question 1 of 3/)).toBeInTheDocument();
    // Expert wording by default.
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/carnivore/);
    // Every question and option can be read aloud.
    expect(screen.getByRole('button', { name: 'Read the question aloud' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Read aloud: It ate meat' })).toBeEnabled();

    // Q1: wrong, then wrong again: the answer is shown kindly.
    await userEvent.click(screen.getByRole('button', { name: 'It ate plants' }));
    expect(screen.getByText('Not quite, have another go.')).toBeInTheDocument();
    expect(screen.getByText(/Look at its big, sharp teeth!/)).toBeInTheDocument();
    expect(screen.queryByText(/wrong/i)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'It ate both plants and meat' }));
    expect(screen.getByText(/The answer is/)).toHaveTextContent('It ate meat');
    await userEvent.click(screen.getByRole('button', { name: 'Next question' }));

    // Q2 and Q3 right first time.
    await userEvent.click(screen.getByRole('button', { name: 'Two' }));
    expect(screen.getByText(/Yes! Well done!/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Next question' }));
    await userEvent.click(screen.getByRole('button', { name: 'Late Cretaceous' }));
    await userEvent.click(screen.getByRole('button', { name: 'See how I did' }));

    expect(
      screen.getByRole('heading', { level: 1, name: 'You got 2 out of 3 right!' }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Play again' }));
    expect(screen.getByText(/Question 1 of 3/)).toBeInTheDocument();
  });

  it('uses the Easy wording when the Level is Easy', () => {
    useSavedState.getState().updateSettings({ level: 'easy' });
    renderQuiz();
    expect(
      screen.getByRole('heading', { level: 1, name: 'What did T. rex eat?' }),
    ).toBeInTheDocument();
  });
});

/** Answers every question in the current quiz correctly, first time. */
async function answerAllRight() {
  for (;;) {
    const heading = screen.getByRole('heading', { level: 1 });
    const question = questions.find((q) =>
      [q.easy.text, q.expert.text].includes(heading.textContent ?? ''),
    );
    const generated = !question;
    if (generated) return false;
    const level = useSavedState.getState().settings.level;
    await userEvent.click(
      screen.getByRole('button', { name: new RegExp(`^(✅ )?${escape(question[level].answer)}`) }),
    );
    const next = screen.getByRole('button', { name: /Next question|See how I did/ });
    const last = next.textContent === 'See how I did';
    await userEvent.click(next);
    if (last) return true;
  }
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

describe('quiz scores and rewards (Q7, Q8)', () => {
  afterEach(() => useSavedState.getState().resetAll());

  it('shows 3 stars, earns the Sticker after visiting the Creature, and saves a personal best', async () => {
    useSavedState.getState().markCreatureMet('tyrannosaurus-rex');
    renderQuiz();
    expect(await answerAllRight()).toBe(true);
    expect(screen.getByRole('img', { name: '3 out of 3 stars' })).toBeInTheDocument();
    const rewards = screen.getByRole('status', { name: 'New rewards' });
    expect(rewards).toHaveTextContent('You earned the T. rex Sticker!');
    expect(rewards).toHaveTextContent('New Badge: Quiz Starter!');
    // Two Badges at once reach the second Rank (R2).
    expect(rewards).toHaveTextContent('Hooray! You are now a Fossil Hunter!');
    expect(useSavedState.getState().progress.quizBests['mini:tyrannosaurus-rex']).toEqual({
      score: 3,
      total: 3,
      stars: 3,
    });

    // Playing again does not earn the Sticker twice.
    await userEvent.click(screen.getByRole('button', { name: 'Play again' }));
    await answerAllRight();
    expect(screen.queryByRole('status', { name: 'New rewards' })).not.toBeInTheDocument();
    expect(screen.getByText('Your best is 3 out of 3.')).toBeInTheDocument();
    expect(useSavedState.getState().progress.stickers).toHaveLength(1);
  });

  it('does not give the Sticker before the Creature’s page has been visited', async () => {
    renderQuiz();
    await answerAllRight();
    expect(screen.getByRole('status', { name: 'New rewards' })).not.toHaveTextContent(/Sticker!/);
    expect(useSavedState.getState().progress.stickers).toEqual([]);
  });

  it('celebrates beating a personal best', async () => {
    useSavedState.setState((state) => ({
      progress: {
        ...state.progress,
        quizBests: { 'mini:tyrannosaurus-rex': { score: 1, total: 3, stars: 1 } },
      },
    }));
    renderQuiz();
    await answerAllRight();
    expect(screen.getByText(/New personal best!/)).toBeInTheDocument();
  });
});

describe('adaptive Level suggestion (Q3)', () => {
  afterEach(() => useSavedState.getState().resetAll());

  it('suggests Expert after a strong Easy run, and only switches when accepted', async () => {
    useSavedState.getState().updateSettings({ level: 'easy', adaptive: true });
    renderQuiz();
    await answerAllRight();
    const mascot = screen.getByRole('complementary', { name: /suggestion from Dino/ });
    expect(mascot).toHaveTextContent(/trickier Expert questions/);
    expect(useSavedState.getState().settings.level).toBe('easy');
    await userEvent.click(screen.getByRole('button', { name: 'Yes, switch to Expert' }));
    expect(useSavedState.getState().settings.level).toBe('expert');
  });

  it('can be turned down, and is never shown with adaptive mode off', async () => {
    useSavedState.getState().updateSettings({ level: 'easy', adaptive: true });
    renderQuiz();
    await answerAllRight();
    await userEvent.click(screen.getByRole('button', { name: 'No thanks' }));
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(useSavedState.getState().settings.level).toBe('easy');

    useSavedState.getState().updateSettings({ adaptive: false });
    await userEvent.click(screen.getByRole('button', { name: 'Play again' }));
    await answerAllRight();
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  });
});

describe('Big quiz (Q1, Q5)', () => {
  afterEach(() => useSavedState.getState().resetAll());

  it('runs a mixed set of questions and saves its best under "big"', async () => {
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/quiz'] })} />);
    const progress = screen.getByText(/Big quiz · Question 1 of (\d+)/);
    const total = Number(/of (\d+)/.exec(progress.textContent!)![1]);
    expect(total).toBe(Math.min(10, total));
    // Answer each question, wrong twice where possible so the answer is revealed.
    for (let i = 0; i < total; i++) {
      const options = within(screen.getByRole('list', { name: 'Answers' })).getAllByRole('button');
      for (const option of options) {
        if (screen.queryByRole('button', { name: /Next question|See how I did/ })) break;
        if (!(option as HTMLButtonElement).disabled) await userEvent.click(option);
      }
      await userEvent.click(screen.getByRole('button', { name: /Next question|See how I did/ }));
    }
    expect(
      screen.getByRole('heading', { level: 1, name: /out of \d+ right!/ }),
    ).toBeInTheDocument();
    expect(useSavedState.getState().progress.quizBests.big).toBeDefined();
    expect(useSavedState.getState().progress.quizzesCompleted).toBe(1);
  });
});

describe('picture questions (Q2)', () => {
  let speech: ReturnType<typeof mockSpeech> | undefined;
  afterEach(() => {
    speech?.restore();
    useSavedState.getState().resetAll();
  });

  const renderBank = (ids: string[]) => {
    const bank = ids.map((id) => questions.find((q) => q.id === id)!);
    render(
      <MemoryRouter>
        <QuizRunner title="Test" questions={bank} quizId="test" back={null} />
      </MemoryRouter>,
    );
  };

  it('shows a picture prompt with alt text and reads the task aloud with it', async () => {
    speech = mockSpeech([{}]);
    renderBank(['q-trex-004']);
    expect(screen.getByRole('img', { name: /three long, narrow toes/ })).toHaveAttribute(
      'src',
      expect.stringContaining('images/quiz/footprint-theropod.svg'),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Read the question aloud' }));
    expect(speech.spoken.at(-1)?.text).toMatch(
      /^Which dinosaur left this three-toed, clawed footprint\? The picture shows: A footprint/,
    );
  });

  it('shows pictures as the options', async () => {
    renderBank(['q-trex-005']);
    const answers = within(screen.getByRole('list', { name: 'Answers' }));
    expect(answers.getAllByRole('img')).toHaveLength(3);
    await userEvent.click(
      answers.getByRole('button', { name: /^A footprint.*Narrow three-toed print/ }),
    );
    expect(screen.getByText(/Yes! Well done!/)).toBeInTheDocument();
  });
});
