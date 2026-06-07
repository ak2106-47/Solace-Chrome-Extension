/* lib/storage.js
 * Shared settings layer for popup, options page, and content scripts.
 * Loaded as a plain script in every context, so everything hangs off
 * window.Solace to survive the content-script "separate file" scoping rules.
 */
(function () {
  const Solace = (window.Solace = window.Solace || {});

  const DEFAULTS = {
    // --- master ---
    enabled: false, // global default for dyslexia styling

    // --- reading / dyslexia ---
    font: "default", // default | opendyslexic | lexend | verdana | tahoma | comic | arial
    zoom: 100, // page zoom %, 80–160
    letterSpacing: 0, // px, 0–6
    wordSpacing: 0, // px, 0–16
    lineHeight: 1.6, // 1.2–2.6
    paragraphSpacing: 0, // extra em below paragraphs, 0–2
    lineWidth: 0, // max text column width in px, 0 = off (520–900 typical)
    tint: "none", // none | cream | peach | rose | mint | sky | grey | dark
    tintOpacity: 0.25, // 0.05–0.6
    ruler: false, // reading ruler / focus band
    rulerHeight: 64, // px

    // --- comfort / vision ---
    reduceMotion: false, // stop animations, autoplay, parallax
    colorBlind: "none", // none | protanopia | deuteranopia | tritanopia
    clickToRead: false, // click a paragraph to start reading there
    readImages: false, // read image alt text aloud
    dictionary: false, // select a word to see its definition (uses a free online dictionary)

    // --- read aloud (TTS) ---
    ttsVoiceURI: "", // "" = browser default
    ttsRate: 1.0, // 0.25–2
    ttsPitch: 1.0, // 0–2
    ttsHighlight: true, // highlight text as it is read
    announceHeadings: true, // say "Heading," before headings
    showPlayer: true, // floating on-screen player while reading

    // --- on-device AI (Chrome built-in / Gemini Nano) ---
    aiSummaryFormat: "key-points", // key-points | tldr | teaser
    aiSummaryLength: "medium", // short | medium | long
    translateTo: "es", // BCP-47 target language for translation

    // --- captions ---
    captionsEnhance: false, // force-show + restyle native caption tracks
    captionFont: 120, // % of default cue size, 80–220
    captionColor: "#ffffff",
    captionBgOpacity: 0.75, // 0–1

    // --- per-site + presets + onboarding ---
    perSite: {}, // { hostname: { enabled: bool } }
    presets: {}, // { name: { ...subset of reading settings... } }
    onboarded: false // has the user seen first-run setup
  };

  Solace.DEFAULTS = DEFAULTS;

  // Keys that make up a saveable reading "profile"
  Solace.READING_KEYS = [
    "font", "zoom", "letterSpacing", "wordSpacing", "lineHeight",
    "paragraphSpacing", "lineWidth", "tint", "tintOpacity", "ruler", "rulerHeight",
    "reduceMotion", "colorBlind"
  ];

  // Built-in starter profiles, by need. Applied from the options page.
  Solace.STARTER_PRESETS = {
    "Dyslexia": {
      font: "opendyslexic", lineHeight: 1.9, letterSpacing: 1, wordSpacing: 4,
      paragraphSpacing: 0.75, lineWidth: 680, tint: "cream", tintOpacity: 0.3,
      ruler: true, zoom: 110
    },
    "Low vision": {
      font: "lexend", zoom: 140, lineHeight: 1.8, letterSpacing: 0.5,
      lineWidth: 0, tint: "none", paragraphSpacing: 0.5
    },
    "ADHD focus": {
      font: "lexend", lineHeight: 1.7, lineWidth: 620, paragraphSpacing: 0.5,
      ruler: true, reduceMotion: true, tint: "mint", tintOpacity: 0.18
    },
    "Photosensitive": {
      reduceMotion: true, tint: "dark", tintOpacity: 0.35, zoom: 100,
      lineHeight: 1.7
    }
  };

  Solace.getSettings = function () {
    return new Promise((resolve) => {
      try {
        chrome.storage.sync.get(DEFAULTS, (stored) => {
          resolve(Object.assign({}, DEFAULTS, stored || {}));
        });
      } catch (e) {
        resolve(Object.assign({}, DEFAULTS));
      }
    });
  };

  Solace.setSettings = function (patch) {
    return new Promise((resolve) => {
      try {
        chrome.storage.sync.set(patch, () => resolve());
      } catch (e) {
        resolve();
      }
    });
  };

  // Effective "is styling on" for a given hostname, honouring per-site override.
  Solace.isEnabledForHost = function (settings, host) {
    const ov = settings.perSite && settings.perSite[host];
    if (ov && typeof ov.enabled === "boolean") return ov.enabled;
    return !!settings.enabled;
  };

  Solace.setHostEnabled = async function (host, value) {
    const s = await Solace.getSettings();
    const perSite = Object.assign({}, s.perSite);
    perSite[host] = Object.assign({}, perSite[host], { enabled: value });
    await Solace.setSettings({ perSite });
    return value;
  };

  Solace.onChange = function (cb) {
    try {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === "sync") cb(changes);
      });
    } catch (e) {
      /* no-op */
    }
  };
})();
