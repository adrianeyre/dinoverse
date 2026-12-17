/**
 * The Piper voice models Read Aloud speaks with (ADR 0007), from Piper's own
 * voices on Hugging Face, https://huggingface.co/rhasspy/piper-voices, at a
 * pinned revision. Every file is pinned by size and SHA-256: the voice worker
 * refuses a download that doesn't match, so a changed file on Hugging Face can
 * never be run. Hugging Face sends CORS headers, so a device fetches each
 * model straight from it the first time the voice is used, and keeps it.
 *
 * Changing a model means changing its pin here, its credit in
 * `src/data/credits.json` and the table in ADR 0007, in the same commit.
 */

export const PIPER_VOICES_REVISION = '670c4b326e8dfbdbbe6c14a9c5f56d4bb93dcd05';

const SOURCE = `https://huggingface.co/rhasspy/piper-voices/resolve/${PIPER_VOICES_REVISION}/en/`;

export type PiperLicence = 'public-domain' | 'cc0' | 'cc-by-4' | 'cc-by-sa-4' | 'jenny';

export interface PiperFile {
  url: string;
  bytes: number;
  sha256: string;
}

export interface PiperModel {
  id: string;
  /** What Piper calls the voice, e.g. "en_GB-cori-medium". */
  name: string;
  /** Where its recordings come from, for the credits. */
  dataset: { title: string; url: string };
  licence: PiperLicence;
  model: PiperFile;
  config: PiperFile;
}

const files = (path: string, model: Omit<PiperFile, 'url'>, config: Omit<PiperFile, 'url'>) => ({
  model: { url: `${SOURCE}${path}.onnx`, ...model },
  config: { url: `${SOURCE}${path}.onnx.json`, ...config },
});

export const PIPER_MODELS = [
  {
    id: 'northern-english-male',
    name: 'en_GB-northern_english_male-medium',
    dataset: {
      title: 'Google’s English accents dataset (Northern England)',
      url: 'https://www.openslr.org/83/',
    },
    licence: 'cc-by-sa-4',
    ...files(
      'en_GB/northern_english_male/medium/en_GB-northern_english_male-medium',
      {
        bytes: 63221984,
        sha256: '41199d55776c142c151e018cf77bea80ca5f01b7b834f81cd781df5b751bf2fb',
      },
      { bytes: 6267, sha256: '0159d481609238e47e31114496d004b86d7b49d1f95a81adfb6e5ff758d99013' },
    ),
  },
  {
    id: 'cori',
    name: 'en_GB-cori-medium',
    dataset: {
      title: 'Hi-Fi Multi-Speaker English TTS (reader 92, Cori Samuel)',
      url: 'https://www.openslr.org/109/',
    },
    licence: 'cc-by-4',
    ...files(
      'en_GB/cori/medium/en_GB-cori-medium',
      {
        bytes: 63221984,
        sha256: '2e0a55e140de672aa19b182602b407607bd2e6c35fc6020c0b1516053c02e995',
      },
      { bytes: 6354, sha256: '7204f5ead17759278419129290e51ebb414f09f7ac6cd0e567532592956bbbac' },
    ),
  },
  {
    id: 'joe',
    name: 'en_US-joe-medium',
    dataset: {
      title: 'Open Home Foundation voice datasets (Joe)',
      url: 'https://github.com/OHF-Voice/voice-datasets',
    },
    licence: 'cc0',
    ...files(
      'en_US/joe/medium/en_US-joe-medium',
      {
        bytes: 63221984,
        sha256: 'abf4b998e34045cbd00eaf050de2de620f81ded6eb8b85a24b022a1c2b3f08d2',
      },
      { bytes: 6284, sha256: '9b91a652090ffa8a49e36569afa9acc8ead2b3a22a950e8e6ca11914f3e85d56' },
    ),
  },
  {
    id: 'kristin',
    name: 'en_US-kristin-medium',
    dataset: {
      title: 'LibriVox recordings, by Bryce Beattie',
      url: 'https://brycebeattie.com/files/tts/',
    },
    licence: 'public-domain',
    ...files(
      'en_US/kristin/medium/en_US-kristin-medium',
      {
        bytes: 63531379,
        sha256: '5849957f929cbf720c258f8458692d6103fff2f0e3d3b19c8259474bb06a18d4',
      },
      { bytes: 4968, sha256: '5681426d4aead22195de70531eeeeddb46493cfaffc5764b2ea3db73428b651c' },
    ),
  },
  {
    id: 'vctk',
    name: 'en_GB-vctk-medium',
    dataset: { title: 'CSTR VCTK Corpus', url: 'https://datashare.ed.ac.uk/handle/10283/3443' },
    licence: 'cc-by-4',
    ...files(
      'en_GB/vctk/medium/en_GB-vctk-medium',
      {
        bytes: 76972979,
        sha256: 'fc3d92d266b1a6c03af2a38215e0eee430ca7fb360f641d7c3dcb17c7670c0f3',
      },
      { bytes: 8061, sha256: '8cc5a7678bf893c35cb6fde5d0812fb7e2b63e1eef54db250afd525277471f2d' },
    ),
  },
  {
    id: 'jenny',
    name: 'en_GB-jenny_dioco-medium',
    dataset: {
      title: 'The Jenny TTS dataset, by Dioco',
      url: 'https://github.com/dioco-group/jenny-tts-dataset',
    },
    licence: 'jenny',
    ...files(
      'en_GB/jenny_dioco/medium/en_GB-jenny_dioco-medium',
      {
        bytes: 63221984,
        sha256: '62ba183a504cfcd8816ec1b50ee856ed318ccc9dd22fd0bedd7d839c95dfa20e',
      },
      { bytes: 6375, sha256: '2d28804145e37cf6b277d17417769a2c84f6e4157273678dfe495240cc6e00e9' },
    ),
  },
] as const satisfies readonly PiperModel[];

export type PiperModelId = (typeof PIPER_MODELS)[number]['id'];

export const piperModel = (id: PiperModelId): PiperModel => PIPER_MODELS.find((m) => m.id === id)!;
