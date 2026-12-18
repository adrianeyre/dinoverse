import { useEffect } from 'react';
import { Link, useLocation } from 'react-router';
import { CircleCheck, CircleHelp, Search, Tag } from 'lucide-react';
import { NoVoiceNote, ReadAloudButton, SpeechSpeedToggle } from '../../components/ReadAloudButton';
import { useSavedState } from '../../lib/storage/store';
import { INTRO, LABEL_MEANINGS, SCIENCE_SECTIONS, sectionSpeech } from './content';
import styles from './AboutSciencePage.module.css';

/**
 * Scroll to and focus the section named in the URL, for example `/about-science#colour`. The
 * browser's own jump would land before the page has rendered, and Layout scrolls to the top on
 * every new page, so the page scrolls itself once it is ready.
 */
function useJumpToSection(hash: string) {
  useEffect(() => {
    const id = decodeURIComponent(hash.replace(/^#/, ''));
    if (!id) return;
    // Wait a frame, so Layout's scroll-to-top on a new page runs first.
    const frame = requestAnimationFrame(() => {
      const target = document.getElementById(id);
      if (!target) return;
      target.scrollIntoView?.({ block: 'start' });
      target.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [hash]);
}

/** "About the science" (P5, §4): how Creatures are reconstructed and what is known or guessed. */
export function AboutSciencePage() {
  const level = useSavedState((state) => state.settings.level);
  const { hash } = useLocation();
  useJumpToSection(hash);

  return (
    <article className={styles.page}>
      <header className={styles.header}>
        <h1>About the science</h1>
        <p>{INTRO[level]}</p>
        <div className={`actions ${styles.listen}`}>
          <ReadAloudButton text={`About the science. ${INTRO[level]}`} label="Read aloud" />
          <SpeechSpeedToggle />
        </div>
        <NoVoiceNote />
        <nav aria-label="On this page" className={styles.contents}>
          <ul>
            {SCIENCE_SECTIONS.map((section) => (
              <li key={section.id}>
                <Link to={{ hash: section.id }} className={`button secondary ${styles.jump}`}>
                  <section.icon aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
                  {section.heading[level]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      {SCIENCE_SECTIONS.map((section) => {
        const { paragraphs, known, guessed } = section.text[level];
        const headingId = `${section.id}-heading`;
        return (
          <section
            key={section.id}
            id={section.id}
            tabIndex={-1}
            aria-labelledby={headingId}
            className={styles.section}
          >
            <div className={styles.sectionHead}>
              <h2 id={headingId} className={styles.heading}>
                <span className={styles.chip}>
                  <section.icon aria-hidden="true" focusable="false" size={24} strokeWidth={2.25} />
                </span>
                {section.heading[level]}
              </h2>
              <ReadAloudButton
                compact
                text={sectionSpeech(section, level)}
                ariaLabel={`Read aloud: ${section.heading[level]}`}
              />
            </div>
            {paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            {(known || guessed) && (
              <div className={styles.compare}>
                {known && (
                  <div className={styles.known}>
                    <h3>
                      <CircleCheck
                        aria-hidden="true"
                        focusable="false"
                        size={20}
                        strokeWidth={2.25}
                      />
                      Scientists know
                    </h3>
                    <ul>
                      {known.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {guessed && (
                  <div className={styles.guessed}>
                    <h3>
                      <CircleHelp
                        aria-hidden="true"
                        focusable="false"
                        size={20}
                        strokeWidth={2.25}
                      />
                      Still a guess
                    </h3>
                    <ul>
                      {guessed.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })}

      <section aria-labelledby="labels-heading" className={styles.section}>
        <h2 id="labels-heading" className={styles.heading}>
          <span className={styles.chip}>
            <Tag aria-hidden="true" focusable="false" size={24} strokeWidth={2.25} />
          </span>
          {level === 'easy' ? 'What our labels mean' : 'What the Honesty labels mean'}
        </h2>
        <p>
          {level === 'easy'
            ? 'Look for these words on Creature pages. They tell you how sure scientists are.'
            : 'Around Dinoverse, small labels show how certain each detail is. Every one links back to this page.'}
        </p>
        <dl className={styles.labels}>
          {LABEL_MEANINGS[level].map(({ tag, meaning }) => (
            <div key={tag}>
              <dt>{tag}</dt>
              <dd>{meaning}</dd>
            </div>
          ))}
        </dl>
        <Link to="/browse" className="button">
          <Search aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
          Meet the Creatures
        </Link>
      </section>
    </article>
  );
}
