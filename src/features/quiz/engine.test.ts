import { describe, expect, it } from 'vitest';
import { creatures, questions, regions } from '../../data';
import {
  BIG_QUIZ_SIZE,
  atLevel,
  bigQuiz,
  celebration,
  initialQuizState,
  levelSuggestion,
  miniQuizFor,
  quizReducer,
  spokenQuestion,
} from './engine';
import { seededRandom } from './generate';

const question = { id: 'q', text: 'Q?', options: ['A', 'B', 'C'], answer: 'B', hint: 'Not A.' };

describe('quiz engine', () => {
  it('builds the Mini quiz from the Creature’s question ids', () => {
    const quiz = miniQuizFor(['q-trex-001', 'missing', 'q-trex-003'], questions);
    expect(quiz.map((q) => q.id)).toEqual(['q-trex-001', 'q-trex-003']);
  });

  it('uses the current Level’s wording', () => {
    const bank = miniQuizFor(['q-trex-001'], questions);
    expect(atLevel(bank[0]!, 'easy').text).toBe('What did T. rex eat?');
    expect(atLevel(bank[0]!, 'expert').text).toMatch(/carnivore/);
  });

  it('says "try again" after one wrong answer, then reveals the answer after two', () => {
    let state = quizReducer(initialQuizState, { type: 'answer', option: 'A', question });
    expect(state.feedback).toBe('try-again');
    expect(state.wrong).toEqual(['A']);
    state = quizReducer(state, { type: 'answer', option: 'A', question });
    expect(state.feedback).toBe('try-again');
    state = quizReducer(state, { type: 'answer', option: 'C', question });
    expect(state.feedback).toBe('revealed');
    expect(state.score).toBe(0);
  });

  it('scores a right answer on the first or second try', () => {
    let state = quizReducer(initialQuizState, { type: 'answer', option: 'A', question });
    state = quizReducer(state, { type: 'answer', option: 'B', question });
    expect(state.feedback).toBe('correct');
    expect(state.score).toBe(1);
    state = quizReducer(state, { type: 'next', total: 2 });
    expect(state).toMatchObject({ index: 1, feedback: 'none', wrong: [] });
    state = quizReducer(state, { type: 'answer', option: 'B', question });
    state = quizReducer(state, { type: 'next', total: 2 });
    expect(state).toMatchObject({ finished: true, score: 2 });
  });

  it('is always kind at the end', () => {
    expect(celebration(3, 3)).toMatch(/every one/);
    expect(celebration(0, 3)).not.toMatch(/wrong|fail/i);
  });
});

describe('Big quiz (Q1, Q5)', () => {
  const regionNames = regions.map((region) => region.name);

  it('draws a mixed set of up to 10 questions with no repeats', () => {
    for (let seed = 0; seed < 50; seed++) {
      const quiz = bigQuiz(questions, creatures, regionNames, { random: seededRandom(seed) });
      const ids = quiz.map((q) => q.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(quiz.length).toBe(Math.min(BIG_QUIZ_SIZE, quiz.length));
      expect(quiz.length).toBeGreaterThanOrEqual(Math.min(BIG_QUIZ_SIZE, questions.length));
    }
  });

  it('mixes hand-written and generated questions across Creatures', () => {
    // Any one seed may happen to deal a single kind, so look across several quizzes.
    const quiz = Array.from({ length: 20 }, (_, seed) => seed).flatMap((seed) =>
      bigQuiz(questions, creatures, regionNames, { random: seededRandom(seed) }),
    );
    expect(quiz.some((q) => q.id.startsWith('gen-'))).toBe(true);
    expect(quiz.some((q) => !q.id.startsWith('gen-'))).toBe(true);
    if (creatures.length > 1) {
      expect(new Set(quiz.flatMap((q) => q.creatures)).size).toBeGreaterThan(1);
    }
  });

  it('prefers questions not yet asked this session', () => {
    const first = bigQuiz(questions, creatures, regionNames, { random: seededRandom(7) });
    const avoid = new Set(first.map((q) => q.id));
    const second = bigQuiz(questions, creatures, regionNames, {
      random: seededRandom(8),
      avoid,
    });
    const fresh = second.filter((q) => !avoid.has(q.id));
    const repeated = second.filter((q) => avoid.has(q.id));
    // Repeats only fill the end once fresh questions run out.
    expect(second.slice(0, fresh.length)).toEqual(fresh);
    expect(second.slice(fresh.length)).toEqual(repeated);
  });
});

describe('adaptive Level suggestion (Q3)', () => {
  it('only suggests when adaptive mode is on', () => {
    expect(levelSuggestion('easy', 10, 10, false)).toBeNull();
    expect(levelSuggestion('expert', 0, 10, false)).toBeNull();
  });

  it('suggests Expert after a strong Easy run and Easy after a weak Expert run', () => {
    expect(levelSuggestion('easy', 3, 3, true)).toBe('expert');
    expect(levelSuggestion('easy', 9, 10, true)).toBe('expert');
    expect(levelSuggestion('expert', 1, 3, true)).toBe('easy');
    expect(levelSuggestion('expert', 0, 10, true)).toBe('easy');
  });

  it('stays quiet after a middling run, an already-matching Level or a tiny quiz', () => {
    expect(levelSuggestion('easy', 2, 3, true)).toBeNull();
    expect(levelSuggestion('expert', 3, 3, true)).toBeNull();
    expect(levelSuggestion('easy', 0, 3, true)).toBeNull();
    expect(levelSuggestion('easy', 2, 2, true)).toBeNull();
  });
});

describe('picture questions (Q2)', () => {
  it('reads the task aloud, then describes the picture', () => {
    const picture = { file: 'images/x.svg', alt: 'A footprint with three toes', credit: 'c' };
    expect(
      spokenQuestion({ ...question, text: 'Which dinosaur has this footprint?', picture }),
    ).toBe('Which dinosaur has this footprint? The picture shows: A footprint with three toes');
    expect(spokenQuestion(question)).toBe('Q?');
  });
});
