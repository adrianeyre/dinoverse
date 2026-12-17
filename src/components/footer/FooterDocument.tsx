import { useEffect, useState } from 'react';
import { ParentGate } from '../../features/settings/ParentGate';
import { useParentGate } from '../../features/settings/parent-gate';
import { hasExternalLinks, renderDocument } from './document';
import { loadDocument, type FooterDocumentName } from './documents';
import styles from './FooterDocument.module.css';

type State = { status: 'loading' } | { status: 'ready'; text: string } | { status: 'failed' };

/**
 * One of the footer's documents, loaded the first time its dialog opens (ADR 0006). Links to other
 * websites show as plain text until a grown-up passes the Parent gate below the document
 * (ADR 0004), just like the source links on the Credits page.
 */
export function FooterDocument({ name }: { name: FooterDocumentName }) {
  const [state, setState] = useState<State>({ status: 'loading' });
  const unlocked = useParentGate((gate) => gate.unlocked);

  useEffect(() => {
    let current = true;
    loadDocument(name).then(
      (text) => current && setState({ status: 'ready', text }),
      () => current && setState({ status: 'failed' }),
    );
    return () => {
      current = false;
    };
  }, [name]);

  if (state.status === 'loading') return <p role="status">Loading…</p>;
  if (state.status === 'failed') {
    return (
      <p role="alert">
        Sorry, this couldn’t be loaded. Check your connection, then close this and try again.
      </p>
    );
  }

  return (
    <>
      <div
        className={styles.document}
        // Safe: renderDocument escapes every piece of text and emits only a fixed set of tags.
        dangerouslySetInnerHTML={{
          __html: renderDocument(state.text, {
            newTabHint: ' (opens in a new tab)',
            externalLinks: unlocked,
          }),
        }}
      />
      {hasExternalLinks(state.text) && (
        <ParentGate
          headingLevel={3}
          title="Links for grown-ups"
          reason="Links to other websites are for grown-ups. Answer this question to turn them on."
        >
          {null}
        </ParentGate>
      )}
    </>
  );
}
