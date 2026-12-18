import { Link } from 'react-router';
import { piperModel, type PiperLicence } from '../../lib/piper/piper-models';
import { VOICE_CHOICES } from '../../lib/voices';

import { credits } from '../../data';
import { licenceUrl } from '../../data/licences';
import { ParentGate } from './ParentGate';
import { useParentGate } from './parent-gate';
import styles from './CreditsPage.module.css';

const VOICE_LICENCES: Record<PiperLicence, string> = {
  'public-domain': 'Public domain',
  cc0: 'CC0 1.0',
  'cc-by-4': 'CC BY 4.0',
  'cc-by-sa-4': 'CC BY-SA 4.0',
  jenny: 'The Jenny dataset licence (free to use with attribution)',
};

/** Credits and licences (PRD P4, §10.2 rule 5, §13). Source links sit behind the Parent gate. */
export function CreditsPage() {
  const unlocked = useParentGate((state) => state.unlocked);
  return (
    <>
      <h1>Credits</h1>
      <p>Every model, picture and sound in Dinoverse, who made it, and how we may use it.</p>
      <p>
        Models are careful reconstructions, not photographs.{' '}
        <Link to="/about-science" className="inline">
          Find out what scientists know and what is a guess
        </Link>
        .
      </p>

      <section aria-labelledby="privacy" className={styles.privacy}>
        <h2 id="privacy">Your information stays here</h2>
        <p>
          Everything Dinoverse remembers, like your name, Favourites and settings, is kept only in
          this browser on this device. Nothing is collected or sent anywhere. There are no accounts,
          adverts or trackers, and read-aloud voices speak on this device, so the words never leave
          it.
        </p>
      </section>

      <section aria-labelledby="voice-credits" className={styles.section}>
        <h2 id="voice-credits">Read-aloud voices</h2>
        <p>
          Read-aloud speaks with Piper voices, from Piper’s voices on Hugging Face, made from these
          recordings.
        </p>
        <ul className={styles.list}>
          {VOICE_CHOICES.map((choice) => {
            const model = piperModel(choice.model);
            return (
              <li key={choice.id} className={styles.credit}>
                <h3>{choice.label}</h3>
                <dl className={styles.details}>
                  <div>
                    <dt>Voice</dt>
                    <dd>
                      {model.name}
                      {choice.speaker ? ` (speaker ${choice.speaker})` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt>Recordings</dt>
                    <dd>
                      {unlocked ? (
                        <a
                          href={model.dataset.url}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline"
                        >
                          {model.dataset.title}
                        </a>
                      ) : (
                        model.dataset.title
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Licence</dt>
                    <dd>{VOICE_LICENCES[model.licence]}</dd>
                  </div>
                </dl>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="credit-list" className={styles.section}>
        <h2 id="credit-list">Models, pictures and sounds</h2>
        <ul className={styles.list}>
          {credits.map((credit) => (
            <li key={credit.id} className={styles.credit}>
              <h3>{credit.title}</h3>
              <dl className={styles.details}>
                <div>
                  <dt>By</dt>
                  <dd>{credit.author}</dd>
                </div>
                <div>
                  <dt>Licence</dt>
                  <dd>{credit.licence}</dd>
                </div>
                <div>
                  <dt>Changes we made</dt>
                  <dd>{credit.modifications}</dd>
                </div>
                {unlocked && licenceUrl(credit.licence) && (
                  <div>
                    <dt>Licence text</dt>
                    <dd>
                      <a
                        href={licenceUrl(credit.licence)}
                        className="inline"
                        target="_blank"
                        rel="noreferrer noopener license"
                      >
                        {credit.licence} on creativecommons.org
                      </a>
                    </dd>
                  </div>
                )}
                {unlocked && credit.sourceUrl && (
                  <div>
                    <dt>Source</dt>
                    <dd>
                      <a
                        href={credit.sourceUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline"
                      >
                        {credit.sourceUrl}
                      </a>
                    </dd>
                  </div>
                )}
              </dl>
            </li>
          ))}
        </ul>
      </section>

      <ParentGate
        title="Source links for grown-ups"
        reason="Links to the websites these came from are for grown-ups. Answer this question to show them."
      >
        <p role="note">Source links are shown above. They open in a new tab.</p>
      </ParentGate>

      <Link to="/settings" className="button secondary">
        Back to Settings
      </Link>
    </>
  );
}
