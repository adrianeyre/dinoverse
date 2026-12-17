# Piper read-aloud voices, and photographic habitat backdrops

December 2026, at the site owner's request.

## Read-aloud voices

Read-aloud now speaks with the same six voices as the owner's learn site: **British, American and Irish English, each male or female**, with **British male as the default**. A grown-up chooses the voice and speed in Settings, behind the Parent gate.

Each voice is a [Piper](https://github.com/rhasspy/piper) neural voice that runs **on the device**, in a Web Worker (`src/lib/piper/`): eSpeak NG turns each sentence into phonemes, ONNX Runtime's WebAssembly runs the voice's model, and the sound plays through Dinoverse's shared audio output, so it follows mute and volume (A4). The text being read never leaves the device, so ADR 0004's promise still holds.

The voices' models are about 63–77 MB each, too big to commit under the size budget (ADR 0002). So the first time a voice reads, its model is downloaded once from Piper's own voices on Hugging Face, kept in Cache Storage (`dinoverse-voices`) and used offline from then on. This is the one third-party request the site makes outside the Parent gate, and it is tightly limited:

- Every file is pinned to one Hugging Face revision and checked by size and SHA-256 (`piper-models.ts`). A file that does not match is refused, so a changed file can never run.
- The request is anonymous: no cookies and no referrer.
- Nothing is sent: it is a plain download of a public file.

Where a device cannot run Piper (no Worker, WebAssembly, Cache Storage, Web Audio or Web Crypto), or a voice cannot be downloaded, read-aloud falls back to the device's own speech voices, and **only on-device ones** (`localService === true`, ADR 0004). The fallback picks the device voice closest to the chosen accent and gender, and Settings says when it is not an exact match.

| Voice | Piper model | Recordings | Licence |
| --- | --- | --- | --- |
| British male | en_GB-northern_english_male-medium | Google's English accents dataset (OpenSLR 83) | CC BY-SA 4.0 |
| British female | en_GB-cori-medium | Hi-Fi Multi-Speaker English TTS (OpenSLR 109) | CC BY 4.0 |
| American male | en_US-joe-medium | Open Home Foundation voice datasets | CC0 |
| American female | en_US-kristin-medium | LibriVox recordings | Public domain |
| Irish male | en_GB-vctk-medium (speaker p245) | CSTR VCTK Corpus | CC BY 4.0 |
| Irish female | en_GB-jenny_dioco-medium | The Jenny TTS dataset, by Dioco | Jenny dataset licence (attribution) |

Changing a model means changing its pin in `piper-models.ts`, this table and the credits on the Credits page, in the same commit.

## Habitat backdrops

The 3D viewer can stand a Creature in a photographic habitat (the Habitat button; off by default, remembered in saved state). Each habitat is a CC0 360° panorama from Poly Haven, **self-hosted** under `public/images/habitats/` like every other asset: 4096 × 2048 for most devices and 2048 × 1024 for phones and slow ones. About 16 MB in all, well inside the size budget. The lower half of the photo is projected onto the ground (three.js `GroundedSkybox`), so the Creature stands in the place, and the photo also lights the model.

The photos show real places today, chosen for each Creature's habitat (desert, dry scrubland, conifer forest, forest stream, lakes and rivers, rocky coast) and checked for buildings, roads and fences. The viewer says the plants have changed since.

The hotspot labels ("Horns", "Beak", "Legs" and so on) can be hidden and shown with the Labels button, also remembered in saved state.
