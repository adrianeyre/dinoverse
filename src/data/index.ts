/**
 * Typed access to the committed content. Content is validated in CI (npm run validate:content),
 * so the app trusts it at runtime and does not ship the schema library.
 */
import type { Badge, Creature, Credit, Period, Question, Region, Statement } from './schema';
import badgesJson from './badges.json';
import regionsJson from './regions.json';
import creditsJson from './credits.json';
import questionsJson from './questions.json';
import statementsJson from './statements.json';
import periodsJson from './periods.json';

const creatureModules = import.meta.glob<{ default: unknown }>('./creatures/*.json', {
  eager: true,
});

export const creatures: Creature[] = Object.values(creatureModules)
  .map((module) => module.default as Creature)
  .map((creature) => ({ ...creature, hotspots: creature.hotspots ?? [] }))
  .sort((a, b) => a.name.localeCompare(b.name));

export const credits = creditsJson as Credit[];
export const questions = questionsJson as Question[];
export const badges = badgesJson as Badge[];
export const regions = regionsJson as Region[];
export const periods = periodsJson as Period[];
export const statements = statementsJson as Statement[];

export const getCreature = (id: string | undefined) =>
  creatures.find((creature) => creature.id === id);

export const getCredit = (id: string) => credits.find((credit) => credit.id === id);

/** Turns a path relative to public/ into a URL under the Pages base path. */
export const assetUrl = (path: string) => `${import.meta.env.BASE_URL}${path}`;
