import { describe, expect, it } from 'vitest';
import { creatures, statements } from '../../../data';
import { statementSchema, statementsFileSchema } from '../../../data/schema';
import { seededRandom } from '../../quiz/generate';
import { DECK_SIZE, dealStatements, feedbackLine, isRight, summaryLine, variantOf } from './logic';

describe('statements.json (G6)', () => {
  it('validates, statement by statement', () => {
    expect(() => statementsFileSchema.parse(statements)).not.toThrow();
    for (const statement of statements) {
      expect(statementSchema.safeParse(statement).success, statement.id).toBe(true);
    }
  });

  it('has about 24 statements, with both facts and fibs', () => {
    const facts = statements.filter((statement) => statement.fact).length;
    const fibs = statements.length - facts;
    expect(statements.length).toBeGreaterThanOrEqual(20);
    expect(facts).toBeGreaterThanOrEqual(8);
    expect(fibs).toBeGreaterThanOrEqual(8);
  });

  it('has unique ids and only real Creature ids', () => {
    const ids = new Set(creatures.map((creature) => creature.id));
    expect(new Set(statements.map((statement) => statement.id)).size).toBe(statements.length);
    for (const statement of statements) {
      for (const id of statement.creatures)
        expect(ids.has(id), `${statement.id}: ${id}`).toBe(true);
    }
  });

  it('corrects every fib kindly, at both Levels', () => {
    for (const statement of statements) {
      for (const level of ['easy', 'expert'] as const) {
        const { explanation } = variantOf(statement, level);
        expect(explanation).not.toMatch(/wrong|silly|stupid/i);
        if (!statement.fact)
          expect(explanation, statement.id).toMatch(/^Good thinking! Actually, /);
      }
    }
  });
});

describe('Fact or Fib? deck', () => {
  it('deals 5 statements at Easy and 8 at Expert, mixing facts and fibs', () => {
    for (const level of ['easy', 'expert'] as const) {
      for (let seed = 1; seed <= 20; seed++) {
        const deck = dealStatements(statements, level, seededRandom(seed));
        expect(deck).toHaveLength(DECK_SIZE[level]);
        expect(new Set(deck.map((statement) => statement.id)).size).toBe(deck.length);
        const facts = deck.filter((statement) => statement.fact).length;
        expect(Math.abs(facts * 2 - deck.length)).toBeLessThanOrEqual(1);
      }
    }
  });

  it('copes with a small or one-sided bank', () => {
    const facts = statements.filter((statement) => statement.fact).slice(0, 3);
    expect(dealStatements(facts, 'expert', seededRandom(1))).toHaveLength(3);
    expect(dealStatements([], 'easy', seededRandom(1))).toEqual([]);
  });

  it('marks answers and gives kind feedback', () => {
    const fact = statements.find((statement) => statement.fact)!;
    const fib = statements.find((statement) => !statement.fact)!;
    expect(isRight(fact, true)).toBe(true);
    expect(isRight(fib, true)).toBe(false);
    expect(feedbackLine(fib, false)).toBe('Well spotted! That is a fib.');
    expect(feedbackLine(fact, false)).toBe('Not quite: that one is a fact.');
    expect(summaryLine(5, 5, 'easy')).toMatch(/all 5/);
    expect(summaryLine(0, 8, 'expert')).toMatch(/0 out of 8/);
  });
});
