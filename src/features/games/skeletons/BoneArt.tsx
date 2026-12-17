import type { ReactNode } from 'react';
import { smoothPath, type Shape } from './shapes';
import type { Bone } from './skeletons';
import styles from './Skeleton.module.css';

/** Decorative bone colours. They are art, not text, so high-contrast mode keeps them. */
const BONE = '#f3e7c9';
const EDGE = '#7a6142';

function solid(shape: Shape, key: number): ReactNode {
  switch (shape.type) {
    case 'stroke': {
      const d = smoothPath(shape.points);
      return (
        <g key={key} fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d={d} stroke={EDGE} strokeWidth={shape.width + 5} />
          <path d={d} stroke={BONE} strokeWidth={shape.width} />
        </g>
      );
    }
    case 'fill':
      return (
        <path
          key={key}
          d={smoothPath(shape.points, true)}
          fill={BONE}
          stroke={EDGE}
          strokeWidth={3}
          strokeLinejoin="round"
        />
      );
    case 'dot':
      return (
        <circle
          key={key}
          cx={shape.at[0]}
          cy={shape.at[1]}
          r={shape.r}
          fill={BONE}
          stroke={EDGE}
          strokeWidth={2.5}
        />
      );
    case 'hole':
      return <circle key={key} cx={shape.at[0]} cy={shape.at[1]} r={shape.r} fill={EDGE} />;
  }
}

/** The dashed edge of an empty space. Drawn in the text colour so high contrast swaps it. */
function edge(shape: Shape, key: number): ReactNode {
  switch (shape.type) {
    case 'stroke':
      return (
        <path
          key={key}
          d={smoothPath(shape.points)}
          className={styles.slotEdge}
          strokeWidth={shape.width + 6}
        />
      );
    case 'fill':
      return <path key={key} d={smoothPath(shape.points, true)} className={styles.slotEdge} />;
    case 'dot':
      return (
        <circle
          key={key}
          cx={shape.at[0]}
          cy={shape.at[1]}
          r={shape.r + 1.5}
          className={styles.slotEdge}
        />
      );
    case 'hole':
      return null;
  }
}

/** Fills the middle of an empty space so only the edge of the whole bone shows. */
function inside(shape: Shape, key: number): ReactNode {
  switch (shape.type) {
    case 'stroke':
      return (
        <path
          key={key}
          d={smoothPath(shape.points)}
          className={styles.slotInside}
          strokeWidth={shape.width}
        />
      );
    case 'fill':
      return <path key={key} d={smoothPath(shape.points, true)} className={styles.slotInside} />;
    case 'dot':
      return (
        <circle
          key={key}
          cx={shape.at[0]}
          cy={shape.at[1]}
          r={shape.r}
          className={styles.slotInside}
        />
      );
    case 'hole':
      return null;
  }
}

/** One bone drawn in the 640×360 frame: solid, or as the dashed outline of its empty space. */
export function BoneArt({
  bone,
  variant = 'bone',
  className,
}: {
  bone: Bone;
  variant?: 'bone' | 'slot';
  className?: string;
}) {
  if (variant === 'slot') {
    return (
      <g className={className} data-slot-art={bone.id}>
        {bone.shapes.map(edge)}
        {bone.shapes.map(inside)}
      </g>
    );
  }
  return (
    <g className={className} data-bone-art={bone.id}>
      {bone.shapes.map(solid)}
    </g>
  );
}

/** A picture of one bone on its own, sized to the bone, for buttons. */
export function BonePicture({ bone, className }: { bone: Bone; className?: string }) {
  const { x, y, width, height } = bone.box;
  return (
    <svg
      className={className}
      viewBox={`${x} ${y} ${width} ${height}`}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      focusable="false"
    >
      <BoneArt bone={bone} />
    </svg>
  );
}
