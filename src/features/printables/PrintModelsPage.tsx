import { Link } from 'react-router';
import { Download } from 'lucide-react';
import { assetUrl, creatures, credits } from '../../data';
import { cardImage } from '../../data/derived';
import { ParentGate } from '../settings/ParentGate';
import { downloadName, printDownloads } from './print-models';
import styles from './PrintModelsPage.module.css';

/** 3D-printable models (PRD C6): downloads for grown-ups, only where the licence allows it. */
export function PrintModelsPage() {
  return (
    <>
      <h1>3D-printable models</h1>
      <ParentGate reason="Downloads are for grown-ups. Please answer this question to see the 3D-print files.">
        <PrintModels />
      </ParentGate>
    </>
  );
}

function PrintModels() {
  const downloads = printDownloads(creatures, credits);
  return (
    <>
      <div className={styles.intro}>
        <p>
          Print your own Creatures on a 3D printer. Each file is an STL about 15 cm long, made solid
          and stood on a small base (Pteranodon flies on a stand), so it is ready for your slicer.
          Scale it up or down there if you like.
        </p>
        <ul className={styles.tips}>
          <li>
            PLA at 0.2 mm layers works well. Thin legs, horns and skeletons print best with
            supports.
          </li>
          <li>
            The skeletons (Fossil view) have very thin bones. A resin printer, or printing them
            larger, gives the best result.
          </li>
          <li>
            Files are only offered when the model’s licence allows changed copies to be shared.
            Please keep the credit with anything you share.
          </li>
        </ul>
      </div>

      {downloads.length === 0 ? (
        <p>No 3D-print files yet.</p>
      ) : (
        <ul className={styles.list} aria-label="3D-print files">
          {downloads.map((download) => {
            const { creature, view, credit } = download;
            const name = creature.nickname ?? creature.name;
            const label = `${name}, ${view === 'life' ? 'Life view' : 'Fossil view (skeleton)'}`;
            return (
              <li key={download.file} className={styles.item}>
                <img
                  src={assetUrl(cardImage(creature))}
                  alt=""
                  className={styles.thumb}
                  width={480}
                  height={270}
                  loading="lazy"
                />
                <div className={styles.body}>
                  <h2 className={styles.name}>{label}</h2>
                  <p className={styles.credit}>
                    Based on “{credit.title}” by {credit.author}, {credit.licence}.
                    {credit.sourceUrl && (
                      <>
                        {' '}
                        <a
                          href={credit.sourceUrl}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="inline"
                        >
                          Original model
                        </a>
                        .
                      </>
                    )}{' '}
                    Changed by Dinoverse: made solid and printable.
                  </p>
                  <a
                    className="button secondary"
                    href={assetUrl(download.file)}
                    download={downloadName(download)}
                    aria-label={`Download ${label} (STL)`}
                  >
                    <Download aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
                    Download STL
                  </a>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <p>
        <Link to="/printables" className="button secondary">
          Back to Printables
        </Link>
      </p>
    </>
  );
}
