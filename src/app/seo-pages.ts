/**
 * Every page search engines and link previews can see (ADR 0009). The build writes one HTML file
 * for each (scripts/seo.ts), with its own title, description, canonical address, social tags,
 * structured data and crawlable text; in the browser, useHeadTags keeps the description and
 * canonical address in step with the page on screen.
 *
 * Keep this file free of browser-only code and React: scripts/seo.ts imports it under Node.
 */
import type { Creature } from '../data/schema.ts';
import { GAME_DETAILS } from '../features/games/catalogue.ts';
import { pageTitle, SITE } from '../site.ts';

/** The parts of a Creature the pages are written from. */
export type SeoCreature = Pick<
  Creature,
  | 'id'
  | 'name'
  | 'nickname'
  | 'meaning'
  | 'group'
  | 'diet'
  | 'period'
  | 'mya'
  | 'regions'
  | 'size'
  | 'facts'
  | 'thumbnail'
  | 'quiz'
> & { paint?: unknown; models: { fossil?: unknown } };

export interface SeoLink {
  label: string;
  path: string;
}

export interface SeoPage {
  /** The canonical path, without a trailing slash (`/`, `/browse`, `/creatures/triceratops`). */
  path: string;
  /** The full document title, matching the route's own title (page-title.ts). */
  title: string;
  /** The page's main heading, in the crawlable text. */
  heading: string;
  /** 150 to 160 characters where possible, so search results show it whole. */
  description: string;
  /** A paragraph or two for the crawlable text. */
  text: string[];
  /** False for personal pages (settings, collection…), which get `noindex`. */
  index: boolean;
  /** The link preview picture, a path under public/. The site's own card when missing. */
  image?: { path: string; alt: string };
  /** From the home page down to this page. */
  breadcrumbs: SeoLink[];
  /** Links in the crawlable text, so crawlers find every page. */
  links: SeoLink[];
  /** The Creature the page is about. */
  creature?: SeoCreature;
  /** True for the Creature's own page (not its quiz, size page and so on). */
  creatureHome?: boolean;
}

export const MAX_DESCRIPTION = 160;
export const MIN_DESCRIPTION = 150;

/**
 * Joins sentences into a description of at most 160 characters, skipping any that would not fit
 * (or using the first of a list of shorter versions that does), then, if it is under 150, adds the
 * longest of the `extras` that fits.
 */
export function fitDescription(
  sentences: (string | string[])[],
  extras: string[] = EXTRAS,
): string {
  let text = '';
  const join = (sentence: string) => (text ? `${text} ${sentence}` : sentence);
  const add = (choices: string | string[]) => {
    const fits = [choices].flat().find((sentence) => join(sentence).length <= MAX_DESCRIPTION);
    if (fits) text = join(fits);
  };
  sentences.forEach(add);
  if (text.length < MIN_DESCRIPTION) {
    const extra = extras.find((ending) => text.length + 1 + ending.length <= MAX_DESCRIPTION);
    if (extra) add(extra);
  }
  return text;
}

/** Short endings of different lengths, so most descriptions land between 150 and 160. */
const EXTRAS = [
  'Free for kids, with no ads, accounts or tracking.',
  'Free for kids, with no ads or tracking.',
  'Free for kids, with no ads at all.',
  'Free for kids, with no ads.',
  'Free, with no ads.',
  'Free for kids.',
  'No ads.',
  'Free.',
];

/** A canonical path: starts with `/` and has no trailing slash (except the home page, `/`). */
export function canonicalPath(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed.startsWith('/') ? trimmed || '/' : `/${trimmed}`;
}

const article = (word: string) => (/^[aeiou]/i.test(word) ? 'an' : 'a');

const DIET_WORDS: Record<SeoCreature['diet'], string> = {
  carnivore: 'meat-eating',
  herbivore: 'plant-eating',
  omnivore: 'omnivorous',
  piscivore: 'fish-eating',
};

function metres(value: number): string {
  return `${Number(value.toFixed(1))} m`;
}

function weight(kg: number): string {
  if (kg < 1000) return `${Number(kg.toPrecision(2))} kg`;
  const tonnes = Number((kg / 1000).toFixed(kg < 10_000 ? 1 : 0));
  return `${tonnes} ${tonnes === 1 ? 'tonne' : 'tonnes'}`;
}

function when(creature: SeoCreature): string {
  const { from, to } = creature.mya;
  return from === to ? `${from} million years ago` : `${from} to ${to} million years ago`;
}

function listWords(words: readonly string[]): string {
  return words.length < 2
    ? (words[0] ?? '')
    : `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

/** "a plant-eating dinosaur", "an omnivorous pterosaur". */
function kind(creature: SeoCreature): string {
  const diet = DIET_WORDS[creature.diet];
  return `${article(diet)} ${diet} ${creature.group}`;
}

const HOME: SeoLink = { label: 'Home', path: '/' };
const BROWSE: SeoLink = { label: 'Browse Creatures', path: '/browse' };
const GAMES: SeoLink = { label: 'Games', path: '/games' };
const PRINTABLES: SeoLink = { label: 'Printables', path: '/printables' };
const SKELETON: SeoLink = { label: 'Skeleton explorer', path: '/skeleton' };

/** The site's main sections, linked from most pages' crawlable text. */
const SECTIONS: SeoLink[] = [
  BROWSE,
  GAMES,
  { label: 'Big quiz', path: '/quiz' },
  { label: 'Size lineup', path: '/lineup' },
  { label: 'Timeline', path: '/timeline' },
  { label: 'Where fossils were found', path: '/fossil-map' },
  SKELETON,
  { label: 'Volcano Maker', path: '/volcano' },
  { label: 'Design a dinosaur', path: '/create' },
  PRINTABLES,
  { label: 'About the science', path: '/about-science' },
  { label: 'Credits', path: '/credits' },
];

interface StaticPage {
  path: string;
  /** The page's name: its heading and the first half of its title. */
  name: string;
  description: string;
  text: string;
  parent?: SeoLink;
  index?: boolean;
}

/** Every static route worth a page of its own, in the order of routes.tsx. */
function staticPages(creatureCount: number): StaticPage[] {
  return [
    {
      path: '/browse',
      name: 'Browse Creatures',
      description: `Browse all ${creatureCount} prehistoric Creatures in Dinoverse: dinosaurs, pterosaurs and sea reptiles. Search and filter by diet, period and size, then explore in 3D.`,
      text: `Find any of the ${creatureCount} Creatures in Dinoverse. Search by name, or filter by what they ate, when they lived and how big they were, then open a Creature to spin it in 3D.`,
    },
    {
      path: '/skeleton',
      name: 'Skeleton explorer',
      description:
        'See a real dinosaur skeleton close up in a museum-style gallery. Every labelled bone is named, from the skull to the tail, with a fact you can hear read aloud.',
      text: 'See a dinosaur skeleton close up in a museum-style gallery, with every labelled bone named and explained.',
    },
    {
      path: '/quiz',
      name: 'Big quiz',
      description:
        'Take the Dinoverse Big quiz: questions about dinosaurs, pterosaurs and sea reptiles, with easy and expert levels, read-aloud and Stickers to win. Free for kids.',
      text: 'Answer questions about every Creature in Dinoverse, at an easy or an expert level, and win Stickers for your collection.',
    },
    {
      path: '/lineup',
      name: 'Size lineup',
      description:
        'Line dinosaurs up side by side in 3D and compare how big they really were, next to a child, a double-decker bus and a house. A fun dinosaur size chart for kids.',
      text: 'Pick Creatures and stand them side by side in 3D, next to a child, a bus and a house, to see how big they really were.',
    },
    {
      path: '/games',
      name: 'Games',
      description:
        'Free dinosaur games for kids: dig up fossils, build a skeleton, guess the dino, sort plant-eaters from meat-eaters, play Top Trumps and more. No ads.',
      text: 'Play dinosaur games that teach as you go: dig for fossils, build skeletons, match pairs, sort Creatures by diet and more.',
    },
    {
      path: '/timeline',
      name: 'Timeline',
      description:
        'Travel through the Triassic, Jurassic and Cretaceous on a dinosaur timeline for kids, and see when each Creature lived and which ones lived at the same time.',
      text: 'Scroll through the Mesozoic Era, from the Triassic to the end of the Cretaceous, and see when every Creature lived.',
    },
    {
      path: '/fossil-map',
      name: 'Where fossils were found',
      description:
        'Explore a world map of where dinosaur fossils were found, continent by continent, from North America to Antarctica, and meet the Creatures found on each one.',
      text: 'Pick a continent on the world map to see which Creatures’ fossils were found there.',
    },
    {
      path: '/collection',
      name: 'My Collection',
      description:
        'Your Dinoverse Sticker and Badge collection, saved on this device only. Earn Stickers by exploring Creatures, playing games and taking quizzes. Free for kids.',
      text: 'The Stickers and Badges you have earned, saved on this device only.',
      index: false,
    },
    {
      path: '/journal',
      name: 'My Journal',
      description:
        'Your Dinoverse Journal: the dinosaurs you designed, the pictures you painted and the volcanoes you built, saved on this device only. Free for kids, with no ads.',
      text: 'Everything you have made in Dinoverse, saved on this device only.',
      index: false,
    },
    {
      path: '/park',
      name: 'My Dino Park',
      description:
        'Build your own Dino Park in 3D with the Creatures you have collected, and watch them roam. Saved on this device only. Free for kids, with no ads or tracking.',
      text: 'Put the Creatures you have collected in your own 3D park and watch them roam.',
      index: false,
    },
    {
      path: '/create',
      name: 'Design a dinosaur',
      description:
        'Design your own dinosaur: pick a head, a body and a tail, choose its colours and pattern, then give it a name and save it to your Journal. Free for kids.',
      text: 'Pick a head, a body and a tail. Then choose colours and a pattern, and give your dinosaur a name.',
    },
    {
      path: '/volcano',
      name: 'Volcano Maker',
      description:
        'Build a volcano in 3D and watch it erupt. Pick one of six real kinds of volcano, change its shape, lava and setting, then make it ooze, fountain or explode.',
      text: 'Build a shield volcano, stratovolcano, cinder cone, caldera, lava dome or fissure in 3D, then make it erupt.',
    },
    {
      path: '/settings',
      name: 'Settings',
      description:
        'Dinoverse settings: level, read-aloud voice and speed, sounds, high contrast, reduced motion and a dyslexia-friendly font, all saved on this device only. Free.',
      text: 'Change the level, read-aloud voice, sounds and accessibility settings. Everything is saved on this device only.',
      index: false,
    },
    {
      path: '/settings/questions',
      name: 'Question bank',
      description:
        'Every quiz question in Dinoverse, with its answers and the facts behind them, for grown-ups to look through. Saved on this device only. Free, with no ads.',
      text: 'Every quiz question in Dinoverse, with its answers.',
      parent: { label: 'Settings', path: '/settings' },
      index: false,
    },
    {
      path: '/credits',
      name: 'Credits',
      description:
        'Credits for every 3D model, picture, sound and voice in Dinoverse, with its creator and licence. Dinoverse is free for kids, with no ads, accounts or tracking.',
      text: 'Who made every 3D model, picture, sound and voice in Dinoverse, and the licence each one is shared under.',
    },
    {
      path: '/about-science',
      name: 'About the science',
      description:
        'How scientists rebuild dinosaurs from fossils, and what is known, likely or a guess about their colours, sounds and posture. Honest dinosaur science for kids.',
      text: 'How scientists work out what Creatures looked and sounded like from fossils, and what is still a guess.',
    },
    {
      path: '/printables',
      name: 'Printables',
      description:
        'Free dinosaur printables for kids: colouring pages, big fact cards and trading-card sheets of the Creatures in Dinoverse, to print at home or at school. No ads.',
      text: 'Colouring pages, big fact cards and trading-card sheets to print at home or at school, plus 3D-printable models.',
    },
    {
      path: '/printables/3d-models',
      name: '3D-printable models',
      description:
        'Download free 3D-printable dinosaur models (STL files) of the Creatures in Dinoverse, checked to be solid and ready to print, each with its creator and licence.',
      text: 'Solid, print-ready STL files of the Creatures in Dinoverse, each with its creator and licence.',
      parent: PRINTABLES,
    },
  ];
}

function creaturePages(creature: SeoCreature): SeoPage[] {
  const { name, size } = creature;
  const base = `/creatures/${creature.id}`;
  const self: SeoLink = { label: name, path: base };
  const crumbs = [HOME, BROWSE, self];
  const image = creature.thumbnail
    ? { path: creature.thumbnail, alt: `${name}, ${kind(creature)}, as a 3D model.` }
    : undefined;
  const sizeWords = `about ${metres(size.lengthM)} long, ${metres(size.heightM)} tall and ${weight(size.weightKg)}`;
  const lived = `${creature.period}, ${when(creature)}`;
  const sizeSentence = `It was about ${metres(size.lengthM)} long and ${metres(size.heightM)} tall, and weighed about ${weight(size.weightKg)}.`;
  const found = `Its fossils were found in ${listWords(creature.regions)}.`;
  const sub = {
    size: { label: `How big was ${name}?`, path: `${base}/size` },
    sameTime: { label: `Who lived at the same time as ${name}?`, path: `${base}/same-time` },
    quiz: { label: `${name} quiz`, path: `${base}/quiz` },
    paint: { label: `Colour in ${name}`, path: `${base}/paint` },
  };
  const hasQuiz = creature.quiz.length > 0;
  const hasPaint = Boolean(creature.paint);
  const subLinks = [
    sub.size,
    sub.sameTime,
    ...(hasQuiz ? [sub.quiz] : []),
    ...(hasPaint ? [sub.paint] : []),
  ];
  const page = (
    path: string,
    title: string,
    heading: string,
    description: string,
    text: string[],
  ): SeoPage => ({
    path,
    title: pageTitle(title),
    heading,
    description,
    text,
    index: true,
    image,
    breadcrumbs: path === base ? crumbs : [...crumbs, { label: heading, path }],
    links: [self, ...subLinks].filter((link) => link.path !== path).concat(BROWSE),
    creature,
  });

  const facts = creature.facts.easy.slice(0, 2);
  const pages = [
    {
      ...page(
        base,
        name,
        name,
        fitDescription([
          [
            `${name}, meaning ‘${creature.meaning}’, was ${kind(creature)} from the ${creature.period}, ${sizeWords}.`,
            `${name}, meaning ‘${creature.meaning}’, was ${kind(creature)} from the ${creature.period}.`,
            `${name} was ${kind(creature)} from the ${creature.period}, ${sizeWords}.`,
          ],
          `Explore it in 3D and AR, with facts and a quiz.`,
          `See it in 3D and AR.`,
        ]),
        [
          `${name} (‘${creature.meaning}’) was ${kind(creature)} that lived in the ${lived}. ${sizeSentence} ${found}`,
          ...facts,
        ],
      ),
      creatureHome: true,
    },
    page(
      sub.size.path,
      `How big?: ${name}`,
      sub.size.label,
      fitDescription([
        `How big was ${name}? It was ${sizeWords}.`,
        `Compare it in 3D with a child, a bus and a house.`,
        `Compare it with a child and a bus in 3D.`,
      ]),
      [
        `${sizeSentence} Stand it next to a child, a double-decker bus, a house and a football goal in 3D to see how big it really was.`,
      ],
    ),
    page(
      sub.sameTime.path,
      `Who lived at the same time?: ${name}`,
      sub.sameTime.label,
      fitDescription([
        `${name} lived in the ${lived}.`,
        `See which Creatures shared its world, and which lived millions of years apart.`,
        `See which Creatures shared its world.`,
      ]),
      [
        `${name} lived in the ${lived}. Find out which Creatures lived alongside it, and which ones it missed by millions of years.`,
      ],
    ),
  ];
  if (hasQuiz) {
    pages.push(
      page(
        sub.quiz.path,
        `Mini quiz: ${name}`,
        sub.quiz.label,
        fitDescription([
          `Take a quick quiz about ${name}, ${kind(creature)} from the ${creature.period}.`,
          `Questions with read-aloud, at easy and expert levels, and a Sticker to win.`,
          `Win a Sticker for your collection.`,
        ]),
        [
          `Test what you know about ${name} with a short quiz, then win a Sticker for your collection.`,
        ],
      ),
    );
  }
  if (hasPaint) {
    pages.push(
      page(
        sub.paint.path,
        `Colour it in: ${name}`,
        sub.paint.label,
        fitDescription([
          `Colour in ${name} in 3D: paint its skin, stripes and spots any colours you like, then save your picture.`,
          `A free dinosaur colouring page for kids.`,
          `Nobody knows its real colours.`,
        ]),
        [
          `Paint a 3D ${name} any colours you like, then save your picture to your Journal. Nobody knows what colour it really was, so any colours could be right.`,
        ],
      ),
    );
  }
  return pages;
}

/** Every page with its own HTML file, home page first. */
export function seoPages(creatures: readonly SeoCreature[]): SeoPage[] {
  const sorted = [...creatures].sort((a, b) => a.name.localeCompare(b.name));
  const creatureLinks = sorted.map((creature) => ({
    label: creature.name,
    path: `/creatures/${creature.id}`,
  }));
  const home: SeoPage = {
    path: '/',
    title: pageTitle(),
    heading: pageTitle(),
    description: SITE.description,
    text: [
      `Spin realistic 3D dinosaurs, see them life-size in augmented reality, and learn with facts, read-aloud, quizzes and games. Meet ${creatures.length} prehistoric Creatures, from Tyrannosaurus rex and Triceratops to pterosaurs and sea reptiles.`,
      'Free for kids, with no ads, no accounts and no tracking.',
    ],
    index: true,
    breadcrumbs: [HOME],
    links: SECTIONS,
  };
  const statics = staticPages(creatures.length).map((page): SeoPage => {
    const self = { label: page.name, path: page.path };
    const parent = page.parent ? [page.parent] : [];
    const links =
      page.path === BROWSE.path
        ? creatureLinks
        : page.path === SKELETON.path
          ? skeletonLinks(sorted)
          : page.path === GAMES.path
            ? GAME_DETAILS.map((game) => ({ label: game.name, path: `/games/${game.id}` }))
            : SECTIONS.filter((link) => link.path !== page.path);
    return {
      path: page.path,
      title: pageTitle(page.name),
      heading: page.name,
      description: page.description,
      text: [page.text],
      index: page.index ?? true,
      breadcrumbs: [HOME, ...parent, self],
      links: page.index === false ? [HOME] : links,
    };
  });
  const games = GAME_DETAILS.map((game): SeoPage => {
    const path = `/games/${game.id}`;
    return {
      path,
      title: pageTitle(game.name),
      heading: game.name,
      description: fitDescription([
        `Play ${game.name}, a free dinosaur game for kids. ${game.tagline}`,
        game.intro,
        `One of ${GAME_DETAILS.length} games in Dinoverse.`,
      ]),
      text: [game.tagline, game.intro],
      index: true,
      breadcrumbs: [HOME, GAMES, { label: game.name, path }],
      links: [GAMES, ...SECTIONS.filter((link) => link !== GAMES)],
    };
  });
  const skeletons = sorted
    .filter((creature) => creature.models.fossil)
    .map((creature): SeoPage => {
      const path = `/skeleton/${creature.id}`;
      return {
        path,
        title: pageTitle('Skeleton explorer'),
        heading: `${creature.name} skeleton`,
        description: fitDescription([
          `Look at the skeleton of ${creature.name} close up in a museum-style gallery, with every labelled bone named and a fact to read aloud.`,
          `Explore its bones in 3D.`,
        ]),
        text: [
          `Explore the skeleton of ${creature.name}, ${kind(creature)} from the ${creature.period}, bone by bone.`,
        ],
        index: true,
        image: creature.thumbnail
          ? { path: creature.thumbnail, alt: `${creature.name}, as a 3D model.` }
          : undefined,
        breadcrumbs: [HOME, SKELETON, { label: creature.name, path }],
        links: [SKELETON, { label: creature.name, path: `/creatures/${creature.id}` }],
        creature,
      };
    });
  return [home, ...statics, ...games, ...skeletons, ...sorted.flatMap(creaturePages)];
}

function skeletonLinks(creatures: readonly SeoCreature[]): SeoLink[] {
  return creatures
    .filter((creature) => creature.models.fossil)
    .map((creature) => ({ label: `${creature.name} skeleton`, path: `/skeleton/${creature.id}` }));
}

/** The page shown for addresses that match nothing: never indexed. */
export function notFoundPage(): SeoPage {
  return {
    path: '/404.html',
    title: pageTitle('Page not found'),
    heading: 'Page not found',
    description: SITE.description,
    text: ['Sorry, there is no page at this address. Try the home page or browse the Creatures.'],
    index: false,
    breadcrumbs: [HOME],
    links: [HOME, BROWSE],
  };
}

/** Looks a page up by its address, with or without the trailing slash. */
export function findSeoPage(pages: readonly SeoPage[], pathname: string): SeoPage | undefined {
  const path = canonicalPath(pathname);
  return pages.find((page) => page.path === path);
}
