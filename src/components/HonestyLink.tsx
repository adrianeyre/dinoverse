import { Link } from 'react-router';
import type { ScienceTopic } from '../data/derived';

export type { ScienceTopic };

/** What each part of the "About the science" page is about, for link names. */
const TOPIC_NAMES: Record<ScienceTopic, string> = {
  how: 'how dinosaurs are rebuilt',
  colour: 'colour',
  sound: 'sound',
  feathers: 'feathers',
  posture: 'how they stood',
};

/**
 * A small "How do scientists know?" link from an Honesty label to the matching part of the
 * "About the science" page (P5). Every Honesty label on the site should carry one. Screen readers
 * hear which topic it goes to, so several on one page are not confusing.
 */
export function HonestyLink({
  topic = 'how',
  children = 'How do scientists know?',
}: {
  topic?: ScienceTopic;
  children?: React.ReactNode;
}) {
  return (
    <Link to={`/about-science#${topic}`} className="inline" data-science-topic={topic}>
      {children}
      <span className="visually-hidden"> (about {TOPIC_NAMES[topic]})</span>
    </Link>
  );
}
