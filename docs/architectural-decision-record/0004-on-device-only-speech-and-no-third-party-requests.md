# On-device speech voices only, and no third-party requests

Read-aloud uses the Web Speech API, but **only voices where `localService === true`**. Some browsers' best-sounding voices (for example Chrome's "Google …" voices) send the spoken text to a remote server, which would break the promise that nothing leaves the device. Where no local voice exists, read-aloud falls back to pre-recorded audio for Creature names. Anything without a recording is simply not spoken.

The same rule applies everywhere: fonts, scripts, models and `<model-viewer>` are self-hosted. There are no third-party embeds, and every outbound link sits behind the Parent gate. A future engineer should not "improve" voice quality by enabling remote voices without revisiting this decision.

**Exception (December 2026, ADR 0006):** at the site owner's request, the footer's "Website design" link opens the source on GitHub directly, in a new tab, without the Parent gate. It is the only outbound link outside the gate; links inside the footer's policies stay behind it.

**Read-aloud voices (December 2026, ADR 0007):** read-aloud now speaks with Piper neural voices that run on the device, so the text still never leaves it. Their models are downloaded once from Hugging Face, pinned by SHA-256, the first time a voice is used. Where Piper cannot run, the on-device-only rule above still decides which device voice reads.
