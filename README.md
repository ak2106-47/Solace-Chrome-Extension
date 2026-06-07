# Solace — Comfortable Reading

A free, private Chrome extension that turns any web page into a calmer, more
accessible reading space. Everything runs on your device by default. There are
no accounts, no API keys, and no fees.

---

## Full feature list

### Reading & visual comfort
- **Fonts** — choose from the site's default, **OpenDyslexic**, **Lexend**,
  Verdana, Tahoma, Comic Sans, or Arial. Font swaps are icon-safe, so site icons
  don't turn into stray letters.
- **Page zoom** — 80%–160%.
- **Line spacing** — 1.2 to 2.6.
- **Letter spacing** — 0 to 6px.
- **Word spacing** — 0 to 16px.
- **Paragraph spacing** — extra breathing room between paragraphs.
- **Line width** — cap the text column to a comfortable measure (or leave off).
- **Colour tints** — cream, peach, rose, mint, sky, grey, or a dim overlay, with
  adjustable strength (5%–60%).
- **Reading ruler** — a focus band that follows your cursor; adjustable height.
- **Colour-vision assist** — approximate adjustment for protanopia (red-weak),
  deuteranopia (green-weak), and tritanopia (blue-weak).
- **Reduce motion** — damps animations and transitions and pauses autoplaying
  video.
- **Per-site memory** — turn styling on or off per website; your choice is
  remembered for next time.

### Read aloud (free, built-in voices)
- Reads the **whole page or just your selection**, and is heading-aware.
- **Wide range of accents and languages** — Solace uses every speech voice
  installed in your system and Chrome, which typically spans many languages and
  several regional accents (for English alone that often includes US, UK,
  Australian, Indian, and more). Pick any installed voice in Settings.
- **Speed** — 0.25× to 2×.
- **Pitch** — 0 to 2.
- **Word-by-word highlighting** as it reads, plus a highlight on the current
  paragraph.
- **On-screen player** appears while reading, with **pause / resume / stop** and
  a live progress indicator.
- **Announce headings** — optionally says "Heading," before each heading.
- **Read image descriptions** — optionally reads images' alt text in place.
- **Read from here** — Alt-click any paragraph to start reading from that point.
- Keeps long passages reading smoothly without cutting off partway.

### On-device AI (free, via Chrome's built-in Gemini Nano — no key, no cost)
- **Summarize & read** — summarize the page, then read the summary aloud.
  Choose the style (key points, TL;DR, or teaser) and length (short/medium/long).
- **Simplify** — rewrite the page or a selection in clear, plain language.
- **Translate** — translate the page or a selection into Spanish, French, German,
  Japanese, Portuguese, Hindi, Chinese, or Arabic.
- **Describe image** — a short spoken/written description of the largest image.
- Solace detects whether your device supports on-device AI and **hides these
  tools automatically when it can't run them**, so nothing ever appears broken.

### Reader mode
- Strips away clutter and shows clean article text in a side panel (powered by
  Mozilla Readability). The cleaned text can be read aloud or copied.

### Dictionary on select
- Turn it on, then **select any word** to get a small popup with its pronunciation
  and definitions, plus a **speaker button to hear it read aloud**. Off by default;
  uses a free online dictionary when enabled.

### Video captions
- Force-show and restyle browser-native caption tracks: caption **size**
  (80%–220%), **text colour**, and **background opacity**.

### Profiles, onboarding & quick access
- **Starter profiles** on first run: **Dyslexia**, **Low vision**, **ADHD focus**,
  and **Photosensitive** — one click to apply a sensible starting point.
- **Save your own profiles** and switch between them in one click.
- **Live preview** in Settings so you can see changes as you make them.
- A compact **popup** for quick changes and a full **Settings page** for everything.

### Keyboard shortcuts
- `Alt+Shift+D` — toggle styling on the current site
- `Alt+Shift+R` — read aloud / pause
- `Alt+Shift+S` — stop reading
- `Alt+Shift+F` — reader mode
- summarize — no default key (assign one at `chrome://extensions/shortcuts`)
- (All shortcuts are customizable at `chrome://extensions/shortcuts`.)

---

## Install (unpacked, for testing / before store review)
1. Unzip the download.
2. Go to `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the unzipped `Solace` folder.
5. Pin Solace and open any article to try it.

---

## Privacy
See `PRIVACY.md`. In short: Solace stores only your settings, and does its work on
your device. The two times anything leaves your machine are both optional and
off-by-default-ish: choosing one of Chrome's high-quality **network** voices
(Chrome streams text to Google to make the audio), and the **dictionary** feature
(the single selected word is sent to a free dictionary service). Local voices and
the on-device AI never send your text anywhere.

## Honest limits
- **On-device AI** needs Chrome on a supported desktop with enough memory and disk,
  and a one-time background model download (per device, shared across the browser).
  It isn't available on mobile, and the model is small, so it suits short
  summaries, simplification, and translation rather than deep analysis.
- **Read-aloud voices** depend on what's installed on your system/Chrome, so the
  exact set of accents and languages varies by device.
- **Caption styling** applies to browser-native tracks; players that paint their
  own captions (e.g. YouTube's) and videos with no captions aren't covered.
- **Colour-vision assist** is an approximate colour adjustment, not a medical
  correction.
- **Dictionary** needs an internet connection and currently covers English.

## Not included (deliberately, for now)
- Bring-your-own-key premium cloud voices
- In-browser neural TTS (downloadable WASM voices)
- Live auto-captioning of videos that have none (on-device speech recognition)
- Audio export of read-aloud

These were considered and left out to keep Solace free, private, and
dependency-light; they're listed so the roadmap stays clear.

## Credits
- OpenDyslexic and Lexend fonts (SIL Open Font License) — see `FONTS.md`
- Article extraction by Mozilla Readability (Apache-2.0)
- Definitions by the free dictionaryapi.dev service
