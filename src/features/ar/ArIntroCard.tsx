import type { ReactNode, Ref } from 'react';
import { ReadAloudButton } from '../../components/ReadAloudButton';
import { AR_INTRO, type ArIntroStep } from './ar-intro';
import styles from './ArIntroCard.module.css';

/**
 * One of the two cards shown before the first AR launch (#88): the safe-play card (AR15) or Dino
 * the guide's hint card (AR10). Used by the AR panel and, so a grown-up can go through them again,
 * by AR settings. `children` are the card's buttons.
 */
export function ArIntroCard({
  step,
  headingRef,
  headingLevel = 3,
  children,
}: {
  step: ArIntroStep;
  /** h3 inside the AR panel's h2; h2 where the cards stand alone, as in Settings. */
  headingLevel?: 2 | 3;
  headingRef?: Ref<HTMLHeadingElement>;
  children?: ReactNode;
}) {
  const { title, text, icon } = AR_INTRO[step];
  const id = `ar-intro-${step}`;
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <aside className={styles.card} aria-labelledby={id} data-ar-intro={step}>
      <span className={styles.face} aria-hidden="true">
        {icon}
      </span>
      <div className={styles.body}>
        <Heading id={id} ref={headingRef} tabIndex={-1} className={styles.title}>
          {title}
        </Heading>
        <p className={styles.text}>{text}</p>
        <div className={styles.actions}>
          <ReadAloudButton text={text} />
          {children}
        </div>
      </div>
    </aside>
  );
}
