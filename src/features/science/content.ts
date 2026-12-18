import type { Level } from '../../lib/storage/state';
import type { ScienceTopic } from '../../data/derived';
import { AudioLines, Bone, Feather, Footprints, Palette, type LucideIcon } from 'lucide-react';

/** Text for one Level: paragraphs, then what scientists know and what is still a guess. */
export interface LevelText {
  paragraphs: string[];
  known?: string[];
  guessed?: string[];
}

export interface ScienceSection {
  /** The anchor id. Honesty labels link to `/about-science#<id>` (P5). */
  id: ScienceTopic;
  /** A Lucide icon for the section's heading and contents link (emoji are content, not icons). */
  icon: LucideIcon;
  heading: Record<Level, string>;
  text: Record<Level, LevelText>;
}

/** The page introduction at each Level. */
export const INTRO: Record<Level, string> = {
  easy: 'Nobody has ever seen a living dinosaur. So how do we know what they looked like? Here is how scientists work it out, and which parts are still a guess.',
  expert:
    'Nobody has ever seen a living non-bird dinosaur: the last ones died about 66 million years ago. Everything we know comes from evidence in the rocks. This page explains how palaeontologists (scientists who study ancient life) rebuild a Creature, and which parts of every Dinoverse model are known, which are good guesses, and which nobody knows.',
};

/** The sections of "About the science" (P5, §4 Scientifically honest, §9.3). */
export const SCIENCE_SECTIONS: ScienceSection[] = [
  {
    id: 'how',
    icon: Bone,
    heading: {
      easy: 'How do scientists rebuild a dinosaur?',
      expert: 'How scientists reconstruct a dinosaur',
    },
    text: {
      easy: {
        paragraphs: [
          'Scientists dig up fossils. Fossils are bones, teeth, footprints and eggs that turned to stone.',
          'They fit the bones together like a jigsaw. Bones show how big it was and what it ate.',
          'Then they look at animals alive today. Birds are dinosaurs’ closest living cousins. Crocodiles are cousins too.',
          'Last, artists and scientists build a model together. That is what you see in Dinoverse.',
        ],
        known: [
          'How big it was',
          'The shape of its bones and teeth',
          'Roughly what it ate',
          'Where and when it lived',
        ],
        guessed: ['Its colour', 'Its sounds', 'How fast it ran', 'Lots of how it behaved'],
      },
      expert: {
        paragraphs: [
          'It starts with fossils: the remains or traces of living things preserved in rock. Bones and teeth are the most common, but palaeontologists also find footprints, eggs, skin impressions (patterns pressed into the mud), and even fossil poo, called coprolites.',
          'A skeleton is rarely complete, so scientists fill the gaps by comparing it with close relatives. Rough patches on the bones, called muscle scars, show where muscles were attached and how big they were, which lets scientists rebuild the body on top of the skeleton.',
          'Next they compare it with living animals. Birds are living dinosaurs, and crocodiles are their closest other living relatives. If birds and crocodiles both have a feature, such as a four-chambered heart, dinosaurs very probably had it too. Scientists call this the extant phylogenetic bracket: “extant” means still alive, and “phylogenetic” means about the family tree.',
          'Finally they build models. Computer models test how strong a bite was or how fast a Creature could run, using the size of its leg bones and the spacing of its footprints. Artists then work with scientists to add muscle, skin and colour. Every Dinoverse model is one careful reconstruction like this, not a photograph.',
        ],
        known: [
          'Size and the shape of the skeleton',
          'Teeth and jaws, and so a good idea of diet',
          'When and where it lived, from the age of the rocks',
          'Some skin textures, for Creatures with skin impressions',
        ],
        guessed: [
          'Colour and pattern, for almost every Creature',
          'Sounds',
          'Top speed, weight and bite force, which are estimates',
          'Much of its behaviour, such as how it looked after its young',
        ],
      },
    },
  },
  {
    id: 'colour',
    icon: Palette,
    heading: { easy: 'What colour were they?', expert: 'Colour: mostly a guess' },
    text: {
      easy: {
        paragraphs: [
          'Colour almost never lasts in a fossil. So for most dinosaurs, nobody knows their colour.',
          'Artists pick colours from animals alive today. A big plant-eater might be grey or brown, like an elephant.',
          'For a few small feathered dinosaurs, scientists found tiny colour traces under a microscope. One had a stripy ginger and white tail!',
        ],
        known: ['The colours of a few small feathered dinosaurs'],
        guessed: ['The colours of almost every other dinosaur, including all of ours'],
      },
      expert: {
        paragraphs: [
          'Colour pigments almost never survive for millions of years, so the colours of most dinosaurs are unknown. Artists choose colours by looking at living animals of a similar size and habitat: a forest hunter might be striped or spotted for camouflage, and a giant plant-eater might be dull like an elephant.',
          'There is one exciting exception. Feathers and skin contain tiny packets of pigment called melanosomes, and in a few very well-preserved fossils they can still be seen with a powerful microscope. Their shapes tell scientists the colour. That is how we know Sinosauropteryx had a ginger-and-white striped tail, and that the armoured Borealopelta was reddish-brown on top and paler underneath, which is camouflage called countershading.',
          'None of the Creatures in Dinoverse has had its colour found this way yet, so all our colours are an artist’s best guess. That is why you can colour them in however you like!',
        ],
        known: ['The colours of a handful of exceptionally preserved fossils'],
        guessed: ['Colour and pattern for every Creature in Dinoverse'],
      },
    },
  },
  {
    id: 'sound',
    icon: AudioLines,
    heading: { easy: 'What did they sound like?', expert: 'Sound: nobody has heard one' },
    text: {
      easy: {
        paragraphs: [
          'Nobody has ever heard a dinosaur. Sounds do not turn into fossils.',
          'Film roars are made up. Sound makers mix noises from real animals, like elephants, tigers and alligators.',
          'Birds chirp and crocodiles rumble. So dinosaurs may have boomed, hissed or rumbled with their mouths shut.',
          'Parasaurolophus had a hollow crest. Scientists made a model of it. It made a deep, low hoot!',
        ],
        known: ['Parasaurolophus’s hollow crest could make low sounds'],
        guessed: ['Every roar, call and growl, including the ones in Dinoverse'],
      },
      expert: {
        paragraphs: [
          'Sound does not fossilise, and the soft parts that make it, such as vocal cords, rot away. So nobody knows what any non-bird dinosaur sounded like. The famous film roars were invented by sound designers, who mixed recordings of real animals such as elephants, tigers and alligators.',
          'Scientists can make sensible guesses from relatives. Birds sing with an organ called the syrinx, found deep in the chest, while crocodiles make low, booming rumbles. Many scientists think big dinosaurs may have made closed-mouth booms, like an ostrich or an alligator, rather than open-mouthed roars.',
          'Some fossils give real clues. Parasaurolophus had a long, hollow crest full of air passages, and scientists built a computer model of it that produced a deep, low note, a bit like a trombone. Inner-ear bones also show which sounds a Creature could hear best. The sounds in Dinoverse are our best guesses, and they are labelled that way.',
        ],
        known: [
          'Hollow crests, like Parasaurolophus’s, could make low notes',
          'Ear bones show roughly which sounds they could hear',
        ],
        guessed: ['Every Creature sound in Dinoverse, and every film roar'],
      },
    },
  },
  {
    id: 'feathers',
    icon: Feather,
    heading: { easy: 'Did they have feathers?', expert: 'Feathers: some did, some did not' },
    text: {
      easy: {
        paragraphs: [
          'Some dinosaurs had feathers. We know because feathers were found pressed into the rock with their bones.',
          'Velociraptor had feathers. Its arm bones have little bumps where big feathers were fixed.',
          'Bits of T. rex skin show small scales. Some of its cousins had feathers, though. It may have had a little fluff.',
          'Birds are dinosaurs, and they all have feathers!',
        ],
        known: ['Velociraptor and many other small meat-eaters had feathers'],
        guessed: ['How fluffy each dinosaur was, and whether T. rex had any feathers'],
      },
      expert: {
        paragraphs: [
          'Since the 1990s, hundreds of feathered dinosaur fossils have been found, many in fine-grained rocks in China where even feathers left marks. Most are theropods: the group of mainly meat-eating dinosaurs that includes birds.',
          'Velociraptor’s feathers have not been found, but its forearm bone has a row of small bumps called quill knobs. Living birds have the same bumps where strong wing feathers attach, so scientists are confident Velociraptor had feathered arms.',
          'Tyrannosaurus is trickier. Patches of fossil skin show small scales, yet Yutyrannus, an earlier relative, was covered in long, hair-like feathers. T. rex may have had a few feathers, especially when young. Some plant-eaters, like Kulindadromeus, had fuzzy filaments too, so scientists now wonder whether many dinosaurs had some fuzz.',
        ],
        known: [
          'Many theropods had feathers, including Velociraptor',
          'Some large dinosaurs had scaly skin in places',
        ],
        guessed: [
          'Exactly how feathered each Creature was',
          'Whether T. rex and Spinosaurus had any feathers',
        ],
      },
    },
  },
  {
    id: 'posture',
    icon: Footprints,
    heading: { easy: 'How did they stand?', expert: 'Posture: how they stood and moved' },
    text: {
      easy: {
        paragraphs: [
          'Long ago, people thought T. rex stood up straight and dragged its tail. We now know that was wrong.',
          'Footprints show no tail marks. So dinosaurs held their tails up off the ground.',
          'Some questions are still open. Did Spinosaurus swim, or wade like a heron? Scientists are still arguing!',
          'Our models show the best idea scientists have today.',
        ],
        known: ['Tails were held off the ground', 'Legs were straight under the body'],
        guessed: ['How Spinosaurus moved', 'How high the long-necked dinosaurs held their necks'],
      },
      expert: {
        paragraphs: [
          'Ideas about posture have changed a lot. Early reconstructions showed T. rex standing upright like a kangaroo with its tail dragging, and Iguanodon with its thumb spike on its nose. Better skeletons showed these ideas were wrong.',
          'Trackways, which are lines of fossil footprints, almost never show tail-drag marks, so scientists know dinosaurs held their tails up to balance their heads. Hip and leg joints show their legs stood straight beneath the body, not sprawled out to the sides like a lizard’s.',
          'Some questions are still debated. Spinosaurus’s paddle-like tail suggests it swam, but some scientists think it waded in shallow water like a heron. Scientists also disagree about how high Brachiosaurus and Diplodocus held their necks. Where an idea is still argued about, Dinoverse shows one current reconstruction and says so with an Honesty label. An older model would be labelled “Older reconstruction”.',
        ],
        known: [
          'Tails were held off the ground',
          'Legs stood straight beneath the body',
          'Which dinosaurs walked on two legs and which on four',
        ],
        guessed: [
          'Whether Spinosaurus swam or waded',
          'Neck angles of the long-necked sauropods',
          'Exactly how fast each Creature moved',
        ],
      },
    },
  },
];

/** What the three Honesty label phrases mean, at each Level. */
export const LABEL_MEANINGS: Record<Level, { tag: string; meaning: string }[]> = {
  easy: [
    { tag: 'Scientists know…', meaning: 'There is clear proof in the fossils.' },
    { tag: 'Scientists think…', meaning: 'A good guess, based on clues.' },
    { tag: 'Nobody knows', meaning: 'There are no clues yet, so it is a made-up idea.' },
  ],
  expert: [
    {
      tag: 'Scientists know…',
      meaning: 'There is direct evidence in the fossils, and scientists agree.',
    },
    {
      tag: 'Scientists think…',
      meaning:
        'The best explanation of the evidence so far, but it could change as new fossils are found.',
    },
    {
      tag: 'Nobody knows',
      meaning: 'There is no evidence yet, so what you see is an artist’s or sound designer’s idea.',
    },
  ],
};

/** All the text of one section at a Level, for read-aloud. */
export function sectionSpeech(section: ScienceSection, level: Level): string {
  const { paragraphs, known, guessed } = section.text[level];
  return [
    section.heading[level],
    ...paragraphs,
    known?.length ? `Scientists know: ${known.join(', ')}.` : '',
    guessed?.length ? `Still a guess: ${guessed.join(', ')}.` : '',
  ]
    .filter(Boolean)
    .join(' ');
}
