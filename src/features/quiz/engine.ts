/**
 * The quiz engine (PRD §8.5): a pure reducer, so the gentle-feedback rules are easy to test.
 * A wrong answer gets "Not quite, have another go" and a hint; after the second wrong try the
 * correct answer is shown kindly. Phase 3 builds the Big quiz on the same engine.
 */
import type { Level } from '../../lib/storage/state';
import type { Creature, Question, QuestionPicture } from '../../data/schema';
import { generators, shuffle, type Random } from './generate';

export const MAX_TRIES = 2;

export interface QuizQuestion {
  id: string;
  text: string;
  options: string[];
  answer: string;
  hint: string;
  picture?: QuestionPicture;
  optionPictures?: QuestionPicture[];
}

/** The question in the current Level's wording (Q3). */
export const atLevel = (question: Question, level: Level): QuizQuestion => ({
  id: question.id,
  ...question[level],
  hint: question.hint,
  ...(question.picture && { picture: question.picture }),
  ...(question.optionPictures && { optionPictures: question.optionPictures }),
});

/** What read-aloud says for a question: the task, then what the picture shows (Q2, Q6). */
export const spokenQuestion = (question: QuizQuestion) =>
  question.picture ? `${question.text} The picture shows: ${question.picture.alt}` : question.text;

export const BIG_QUIZ_SIZE = 10;
/** No more than this many questions from one generator, so a Big quiz feels varied. */
const MAX_PER_GENERATOR = 2;
const BUILD_ATTEMPTS = 12;

/**
 * The mixed Big quiz (Q1, Q5): hand-written questions plus questions generated from Creature
 * data, shuffled, with no question repeated. Questions in `avoid` (already asked this session)
 * are only used when there are not enough fresh ones.
 */
export function bigQuiz(
  bank: Question[],
  creatures: Creature[],
  regions: string[],
  {
    random,
    size = BIG_QUIZ_SIZE,
    avoid = new Set<string>(),
  }: {
    random: Random;
    size?: number;
    avoid?: ReadonlySet<string>;
  },
): Question[] {
  const candidates = new Map<string, Question>();
  for (const question of bank) candidates.set(question.id, question);
  for (const generator of generators(regions)) {
    let added = 0;
    for (let attempt = 0; attempt < BUILD_ATTEMPTS && added < MAX_PER_GENERATOR; attempt++) {
      const question = generator.build(creatures, random);
      if (question && !candidates.has(question.id)) {
        candidates.set(question.id, question);
        added++;
      }
    }
  }
  const shuffled = shuffle([...candidates.values()], random);
  const fresh = shuffled.filter((question) => !avoid.has(question.id));
  const used = shuffled.filter((question) => avoid.has(question.id));
  return [...fresh, ...used].slice(0, size);
}

/**
 * Adaptive mode (Q3): after a strong run at Easy, suggest Expert; after a weak run at Expert,
 * suggest Easy. It only ever suggests; the child or a grown-up decides.
 */
export function levelSuggestion(
  level: Level,
  score: number,
  total: number,
  adaptive: boolean,
): Level | null {
  if (!adaptive || total < 3) return null;
  const ratio = score / total;
  if (level === 'easy' && ratio >= 0.9) return 'expert';
  if (level === 'expert' && ratio <= 0.34) return 'easy';
  return null;
}

/** A Creature's Mini quiz: its listed questions, in order, that exist in the bank (Q5). */
export function miniQuizFor(questionIds: string[], bank: Question[]): Question[] {
  return questionIds
    .map((id) => bank.find((question) => question.id === id))
    .filter((question): question is Question => question !== undefined)
    .slice(0, 3);
}

export type Feedback = 'none' | 'correct' | 'try-again' | 'revealed';

export interface QuizState {
  index: number;
  /** Options already tried (and wrong) for the current question. */
  wrong: string[];
  feedback: Feedback;
  /** Questions answered correctly, on the first or second try. */
  score: number;
  finished: boolean;
}

export type QuizAction =
  | { type: 'answer'; option: string; question: QuizQuestion }
  | { type: 'next'; total: number }
  | { type: 'restart' };

export const initialQuizState: QuizState = {
  index: 0,
  wrong: [],
  feedback: 'none',
  score: 0,
  finished: false,
};

export function quizReducer(state: QuizState, action: QuizAction): QuizState {
  switch (action.type) {
    case 'answer': {
      if (state.feedback === 'correct' || state.feedback === 'revealed') return state;
      if (state.wrong.includes(action.option)) return state;
      if (action.option === action.question.answer) {
        return { ...state, feedback: 'correct', score: state.score + 1 };
      }
      const wrong = [...state.wrong, action.option];
      return { ...state, wrong, feedback: wrong.length >= MAX_TRIES ? 'revealed' : 'try-again' };
    }
    case 'next': {
      const index = state.index + 1;
      if (index >= action.total) return { ...state, finished: true };
      return { ...state, index, wrong: [], feedback: 'none' };
    }
    case 'restart':
      return initialQuizState;
  }
}

/** A kind end-of-quiz message (Q4: never harsh). */
export function celebration(score: number, total: number): string {
  if (score === total) return 'Amazing! You got every one right!';
  if (score === 0) return 'Great try! Every explorer learns something new. Have another go?';
  return 'Well done, explorer! You are learning fast.';
}
