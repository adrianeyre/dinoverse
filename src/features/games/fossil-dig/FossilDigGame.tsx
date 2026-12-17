/**
 * Fossil Dig (PRD §8.6 G1). Brush away the dirt to uncover buried bones, then put them together
 * like a jigsaw to find out which Creature it was.
 *
 * Kept light for a low-spec tablet: the dirt is one small canvas (320×180) erased with
 * `destination-out`, brush strokes are batched into one requestAnimationFrame, and the
 * "is this bone found?" check runs on a coarse 64×36 grid. React only re-renders when a bone is
 * found or the keyboard brush moves, never per pointer move.
 */
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Bone as BoneIcon } from 'lucide-react';
import { Link } from 'react-router';
import { assetUrl, getCreature } from '../../../data';
import type { Level } from '../../../lib/storage/state';
import { AssembleSkeleton } from '../skeletons/AssembleSkeleton';
import { BoneArt } from '../skeletons/BoneArt';
import { nameInSentence, toFramePoint } from '../skeletons/logic';
import { Feedback } from '../skeletons/SkeletonBoard';
import type { Point } from '../skeletons/shapes';
import {
  bonesForLevel,
  boneName,
  creatureName,
  playableSkeletons,
  VIEW_HEIGHT,
  VIEW_WIDTH,
  type Bone,
  type Skeleton,
} from '../skeletons/skeletons';
import type { GameProps } from '../types';
import type { Random } from '../../quiz/generate';
import {
  BRUSH_RADIUS,
  brushLine,
  buryBones,
  clearBox,
  createDirt,
  isFound,
  isOver,
  type Buried,
} from './dig';
import styles from './FossilDig.module.css';

/** The dirt canvas is half the frame size: plenty for soft dirt, and cheap to draw. */
const CANVAS_SCALE = 0.5;

/** Paints the dirt: a sandy brown with darker crumbs and a few pebbles (decorative). */
function paintDirt(ctx: CanvasRenderingContext2D) {
  const width = VIEW_WIDTH * CANVAS_SCALE;
  const height = VIEW_HEIGHT * CANVAS_SCALE;
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#9c7048';
  ctx.fillRect(0, 0, width, height);
  let seed = 7;
  const next = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const colours = ['#8a6240', '#b08a5e', '#7a5636', '#a88a6a'];
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = colours[i % colours.length]!;
    ctx.beginPath();
    ctx.arc(next() * width, next() * height, 1 + next() * (i % 13 === 0 ? 5 : 2), 0, Math.PI * 2);
    ctx.fill();
  }
}

function DigSite({
  buried,
  radius,
  onFound,
  onNear,
}: {
  buried: readonly Buried[];
  radius: number;
  onFound: (bone: Bone) => void;
  onNear: (bone: Bone) => void;
}) {
  const siteRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dirt = useRef(createDirt());
  const found = useRef(new Set<string>());
  const near = useRef(new Set<string>());
  const queue = useRef<Point[]>([]);
  const last = useRef<Point | null>(null);
  const pressing = useRef(false);
  const rect = useRef<DOMRect | null>(null);
  const frame = useRef(0);
  const [brush, setBrush] = useState<Point>([VIEW_WIDTH / 2, VIEW_HEIGHT / 2]);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) paintDirt(ctx);
    return () => cancelAnimationFrame(frame.current);
  }, []);

  const context = () => {
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) ctx.globalCompositeOperation = 'destination-out';
    return ctx;
  };

  const check = (at: Point) => {
    for (const { bone, box } of buried) {
      if (found.current.has(bone.id)) continue;
      if (isFound(dirt.current, box)) {
        found.current.add(bone.id);
        clearBox(dirt.current, box);
        const ctx = context();
        if (ctx) {
          const s = CANVAS_SCALE;
          ctx.fillRect((box.x - 4) * s, (box.y - 4) * s, (box.width + 8) * s, (box.height + 8) * s);
        }
        onFound(bone);
      } else if (!near.current.has(bone.id) && isOver(box, at[0], at[1])) {
        near.current.add(bone.id);
        onNear(bone);
      }
    }
  };

  /** Brushes from one point to another: clears the grid and rubs out the dirt on the canvas. */
  const sweep = (from: Point, to: Point) => {
    brushLine(dirt.current, from, to, radius);
    const ctx = context();
    if (ctx) {
      const s = CANVAS_SCALE;
      ctx.lineCap = 'round';
      ctx.lineWidth = radius * 2 * s;
      ctx.beginPath();
      ctx.moveTo(from[0] * s, from[1] * s);
      ctx.lineTo(to[0] * s + 0.01, to[1] * s);
      ctx.stroke();
    }
    check(to);
  };

  const flush = () => {
    frame.current = 0;
    const points = queue.current;
    queue.current = [];
    for (const point of points) {
      sweep(last.current ?? point, point);
      last.current = point;
    }
  };

  const queuePoint = (event: PointerEvent<HTMLDivElement>) => {
    const box = rect.current ?? event.currentTarget.getBoundingClientRect();
    queue.current.push(toFramePoint({ x: event.clientX, y: event.clientY }, box));
    if (!frame.current) frame.current = requestAnimationFrame(flush);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = radius;
    const moves: Record<string, Point> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      const to: Point = [
        Math.min(VIEW_WIDTH, Math.max(0, brush[0] + move[0])),
        Math.min(VIEW_HEIGHT, Math.max(0, brush[1] + move[1])),
      ];
      sweep(brush, to);
      setBrush(to);
    } else if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      sweep(brush, brush);
    }
  };

  const pct = (n: number, of: number) => `${(n / of) * 100}%`;

  return (
    <div
      ref={siteRef}
      className={styles.site}
      role="application"
      aria-label="Dig site"
      aria-describedby="dig-help"
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture?.(event.pointerId);
        pressing.current = true;
        rect.current = event.currentTarget.getBoundingClientRect();
        last.current = null;
        queuePoint(event);
      }}
      onPointerMove={(event) => {
        if (pressing.current) queuePoint(event);
      }}
      onPointerUp={() => {
        pressing.current = false;
        rect.current = null;
      }}
      onPointerCancel={() => {
        pressing.current = false;
        rect.current = null;
      }}
    >
      <svg
        className={styles.layer}
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        aria-hidden="true"
        focusable="false"
      >
        {buried.map(({ bone, transform }) => (
          <g key={bone.id} transform={transform}>
            <BoneArt bone={bone} />
          </g>
        ))}
      </svg>
      <canvas
        ref={canvasRef}
        className={styles.layer}
        width={VIEW_WIDTH * CANVAS_SCALE}
        height={VIEW_HEIGHT * CANVAS_SCALE}
      />
      <span
        className={styles.brush}
        aria-hidden="true"
        style={{
          left: pct(brush[0], VIEW_WIDTH),
          top: pct(brush[1], VIEW_HEIGHT),
          width: pct(radius * 2, VIEW_WIDTH),
        }}
      />
    </div>
  );
}

function Reveal({ skeleton }: { skeleton: Skeleton }) {
  const creature = getCreature(skeleton.creatureId);
  const name = creatureName(skeleton);
  return (
    <div className={styles.reveal}>
      {creature && (
        <img
          src={assetUrl(creature.image.file)}
          alt={creature.image.alt}
          className={styles.revealPicture}
        />
      )}
      <p className={styles.revealName}>It was {name}!</p>
      <Link to={`/creatures/${skeleton.creatureId}`} className="button">
        Meet {name}
      </Link>
    </div>
  );
}

const foundMessage = (bone: Bone, level: Level) =>
  level === 'easy'
    ? `You found the ${nameInSentence(boneName(bone, level))}!`
    : `You found the ${nameInSentence(boneName(bone, level))}! ${bone.explain}`;

export function FossilDig({
  level,
  complete,
  skeleton,
  random = Math.random,
}: GameProps & { skeleton: Skeleton; random?: Random }) {
  const [bones] = useState(() => bonesForLevel(skeleton, level));
  const [buried] = useState(() => buryBones(bones, random));
  const [found, setFound] = useState<Bone[]>([]);
  const [phase, setPhase] = useState<'dig' | 'build'>('dig');
  const [message, setMessage] = useState(
    `${bones.length} bones are buried here. Rub the dirt away to find them.`,
  );
  const buildRef = useRef<HTMLButtonElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const allFound = found.length === bones.length;

  useEffect(() => {
    if (allFound) buildRef.current?.focus();
  }, [allFound]);

  useEffect(() => {
    if (phase === 'build') headingRef.current?.focus();
  }, [phase]);

  /** Kept in a ref too, as one brush stroke can uncover two bones before React re-renders. */
  const foundRef = useRef<Bone[]>([]);
  const onFound = (bone: Bone) => {
    const next = [...foundRef.current, bone];
    foundRef.current = next;
    setFound(next);
    const done = next.length === bones.length;
    setMessage(
      `${foundMessage(bone, level)}${done ? ' That is all the bones! Now build the skeleton.' : ''}`,
    );
  };

  const onNear = () => setMessage('There is something buried here. Keep brushing!');

  if (phase === 'build') {
    return (
      <section aria-labelledby="dig-build">
        <h2 id="dig-build" ref={headingRef} tabIndex={-1} className={styles.title}>
          Build the skeleton
        </h2>
        <AssembleSkeleton
          skeleton={skeleton}
          bones={found}
          level={level}
          boardLabel="Mystery skeleton"
          intro="Drag each bone near its dashed outline and it will snap into place. Or tap a bone and then tap its space."
          onDone={() =>
            complete({
              summary: `You dug up ${bones.length} bones and built the skeleton. It was ${creatureName(skeleton)}!`,
              extra: <Reveal skeleton={skeleton} />,
            })
          }
        />
      </section>
    );
  }

  return (
    <section aria-labelledby="dig-title">
      <h2 id="dig-title" className={styles.title}>
        Dig for bones
      </h2>
      <DigSite buried={buried} radius={BRUSH_RADIUS[level]} onFound={onFound} onNear={onNear} />
      <p id="dig-help" className={styles.help}>
        Rub the dirt with your finger or mouse. With a keyboard, use the arrow keys to move the
        brush and Space to brush.
      </p>
      <p className={styles.count}>
        Bones found: {found.length} of {bones.length}
      </p>
      <Feedback message={message} />
      {found.length > 0 && (
        <ul className={styles.found} aria-label="Bones you found">
          {found.map((bone) => (
            <li key={bone.id}>{boneName(bone, level)}</li>
          ))}
        </ul>
      )}
      {allFound && (
        <div className={styles.next}>
          <button type="button" ref={buildRef} onClick={() => setPhase('build')}>
            <BoneIcon aria-hidden="true" focusable="false" strokeWidth={2.25} size={20} />
            Build the skeleton
          </button>
        </div>
      )}
    </section>
  );
}

/** The game the shell loads: a random Creature with skeleton art. */
export default function FossilDigGame(props: GameProps) {
  const [skeleton] = useState(() => {
    const options = playableSkeletons();
    return options[Math.floor(Math.random() * options.length)]!;
  });
  return <FossilDig {...props} skeleton={skeleton} />;
}
