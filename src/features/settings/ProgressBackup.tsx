import { useId, useRef, useState } from 'react';
import { Download, FolderOpen, RotateCcw } from 'lucide-react';
import { backupFileName, backupText, readBackup } from '../../lib/storage/backup';
import { useSavedState } from '../../lib/storage/store';
import styles from './SettingsPage.module.css';

/** Starts a download of `text` as a file, without sending it anywhere (ADR 0004). */
function download(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

type Notice = { kind: 'status' | 'alert'; text: string } | null;

/**
 * Export, import and reset (PRD R5, R6). It sits inside Settings, so the Parent gate already
 * protects it. Import checks the whole file before changing anything.
 */
export function ProgressBackup() {
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const replaceState = useSavedState((state) => state.replaceState);
  const resetProgress = useSavedState((state) => state.resetProgress);
  const [notice, setNotice] = useState<Notice>(null);
  const [confirming, setConfirming] = useState(false);
  const [keepSettings, setKeepSettings] = useState(true);

  const exportProgress = () => {
    const { settings, progress } = useSavedState.getState();
    download(backupText({ settings, progress }), backupFileName());
    setNotice({ kind: 'status', text: 'Progress saved to a file. Keep it somewhere safe.' });
  };

  const importProgress = async (file: File | undefined) => {
    if (!file) return;
    const result = readBackup(await file.text());
    if (fileInput.current) fileInput.current.value = '';
    if (!result.ok) {
      setNotice({ kind: 'alert', text: `${result.message} Nothing has been changed.` });
      return;
    }
    replaceState(result.state);
    setNotice({ kind: 'status', text: 'Progress restored from the file.' });
  };

  return (
    <fieldset className={styles.group}>
      <legend>Progress</legend>
      <p className={styles.hint}>
        Save progress to a file to keep a backup or move it to another device, then load it there.
        The file stays on this device unless you move it.
      </p>
      <div className={styles.inline}>
        <button type="button" className="secondary" onClick={exportProgress}>
          <Download aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
          Export progress
        </button>
        <label htmlFor={`${id}-import`} className={`button secondary ${styles.fileButton}`}>
          <FolderOpen aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
          Import progress
        </label>
        <input
          ref={fileInput}
          id={`${id}-import`}
          type="file"
          accept="application/json,.json"
          className={styles.fileInput}
          onChange={(event) => void importProgress(event.target.files?.[0])}
        />
        {!confirming && (
          <button
            type="button"
            className="secondary"
            onClick={() => {
              setNotice(null);
              setConfirming(true);
            }}
          >
            <RotateCcw aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
            Reset progress…
          </button>
        )}
      </div>

      {confirming && (
        <div className={styles.confirm}>
          <p>
            <strong>Reset progress?</strong> Creatures met, Stickers, Badges, scores, streak, park,
            creations and Volcanoes will be cleared. This can’t be undone unless you exported a file
            first.
          </p>
          <label className={styles.radio}>
            <input
              type="checkbox"
              checked={keepSettings}
              onChange={(event) => setKeepSettings(event.target.checked)}
            />
            Keep settings (name, Level, sound, voice and the others)
          </label>
          <div className={styles.inline}>
            <button
              type="button"
              onClick={() => {
                resetProgress({ keepSettings });
                setConfirming(false);
                setNotice({
                  kind: 'status',
                  text: keepSettings
                    ? 'Progress has been reset. Settings were kept.'
                    : 'Progress and settings have been reset.',
                });
              }}
            >
              Yes, reset progress
            </button>
            <button type="button" className="secondary" onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {notice && (
        <p role={notice.kind} className={styles.hint}>
          {notice.text}
        </p>
      )}
    </fieldset>
  );
}
