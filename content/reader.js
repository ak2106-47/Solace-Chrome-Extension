/* content/reader.js
 * Read-aloud engine on the free Web Speech API (window.speechSynthesis).
 * Handles: reading order, heading announcement, 0.25x–2x rate, voice choice,
 * long-text chunking (works around the ~200-char network-voice cutoff),
 * the ~15s Chrome speech-timeout bug, block + word highlighting.
 */
(function () {
  const Solace = (window.Solace = window.Solace || {});
  const synth = window.speechSynthesis;

  const SKIP_CONTAINERS = "nav, header, footer, aside, [role='navigation'], [aria-hidden='true']";
  const BLOCK_SEL =
    "h1,h2,h3,h4,h5,h6,p,li,blockquote,figcaption,dd,dt,summary,td,th";
  const MAX_CHUNK = 200; // keep chunks short for streamed network voices

  const state = {
    status: "idle", // idle | playing | paused
    queue: [], // [{ el, text, prefixLen }]
    qi: 0,
    chunks: [],
    ci: 0,
    chunkBase: 0, // element-text offset of current chunk start
    current: null, // current element
    settings: null,
    keepAlive: null
  };

  // ---- voices ----
  Solace.getVoices = function () {
    return new Promise((resolve) => {
      let v = synth.getVoices();
      if (v && v.length) return resolve(v);
      const handler = () => {
        v = synth.getVoices();
        if (v && v.length) {
          synth.removeEventListener("voiceschanged", handler);
          resolve(v);
        }
      };
      synth.addEventListener("voiceschanged", handler);
      // safety: resolve whatever we have after a moment
      setTimeout(() => resolve(synth.getVoices() || []), 1200);
    });
  };

  function isVisible(el) {
    if (!el || !el.getClientRects().length) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== "hidden" && cs.display !== "none" && cs.opacity !== "0";
  }

  function pickRoot() {
    return (
      document.querySelector("main, article, [role='main']") || document.body
    );
  }

  function buildQueue(rootText) {
    const root = pickRoot();
    const sel = state.settings.readImages ? BLOCK_SEL + ",img[alt]" : BLOCK_SEL;
    let candidates = Array.from(root.querySelectorAll(sel));
    // drop anything inside nav/header/footer/aside (page reading only)
    candidates = candidates.filter((el) => !el.closest(SKIP_CONTAINERS) || el === root);
    // keep innermost: drop an element if it contains another candidate
    candidates = candidates.filter(
      (el) => !candidates.some((other) => other !== el && el.contains(other))
    );
    const items = [];
    for (const el of candidates) {
      if (!isVisible(el)) continue;
      if (el.tagName === "IMG") {
        const alt = (el.getAttribute("alt") || "").trim();
        if (!alt) continue;
        items.push({ el, text: "Image: " + alt + ".", prefixLen: 0 });
        continue;
      }
      const raw = el.textContent.replace(/\s+$/, "").replace(/^\s+/, "");
      if (raw.replace(/\s+/g, " ").trim().length < 2) continue;
      const isHeading = /^H[1-6]$/.test(el.tagName);
      const prefix =
        state.settings.announceHeadings && isHeading ? "Heading, " : "";
      items.push({ el, text: prefix + raw, prefixLen: prefix.length });
    }
    return items;
  }

  function chunkText(text) {
    const out = [];
    let i = 0;
    while (i < text.length) {
      let end = Math.min(i + MAX_CHUNK, text.length);
      if (end < text.length) {
        // back up to a sentence break, else a space
        const slice = text.slice(i, end);
        const sentence = Math.max(
          slice.lastIndexOf(". "),
          slice.lastIndexOf("! "),
          slice.lastIndexOf("? "),
          slice.lastIndexOf("\n")
        );
        const space = slice.lastIndexOf(" ");
        const cut = sentence > 40 ? sentence + 1 : space > 40 ? space : slice.length;
        end = i + cut;
      }
      out.push({ text: text.slice(i, end), base: i });
      i = end;
    }
    return out;
  }

  // map a character offset within an element's textContent to a DOM Range point
  function pointAt(el, offset) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    let acc = 0;
    let node;
    while ((node = walker.nextNode())) {
      const len = node.textContent.length;
      if (offset <= acc + len) return { node, offset: Math.max(0, offset - acc) };
      acc += len;
    }
    return null;
  }

  function highlightWord(el, startInEl, length) {
    if (!window.CSS || !CSS.highlights || typeof Highlight === "undefined") return;
    try {
      const a = pointAt(el, startInEl);
      const b = pointAt(el, startInEl + length);
      if (!a || !b) return;
      const range = document.createRange();
      range.setStart(a.node, a.offset);
      range.setEnd(b.node, b.offset);
      const hl = new Highlight(range);
      CSS.highlights.set("solace-word", hl);
    } catch (e) {
      /* ignore mapping failures */
    }
  }

  function clearHighlights() {
    if (state.current) state.current.classList.remove("solace-reading");
    state.current = null;
    if (window.CSS && CSS.highlights) CSS.highlights.delete("solace-word");
  }

  function startKeepAlive() {
    stopKeepAlive();
    state.keepAlive = setInterval(() => {
      if (state.status === "playing") {
        // resets Chrome's ~15s speech timeout without audible interruption
        synth.pause();
        synth.resume();
      }
    }, 10000);
  }
  function stopKeepAlive() {
    if (state.keepAlive) clearInterval(state.keepAlive);
    state.keepAlive = null;
  }

  function speakNextItem() {
    clearHighlights();
    if (state.qi >= state.queue.length) return finish();
    const item = state.queue[state.qi];
    state.current = item.el || null;
    if (state.settings.ttsHighlight && item.el) {
      item.el.classList.add("solace-reading");
      try {
        item.el.scrollIntoView({ block: "center", behavior: "smooth" });
      } catch (e) {}
    }
    state.chunks = chunkText(item.text);
    state.ci = 0;
    notify();
    speakNextChunk();
  }

  function speakNextChunk() {
    if (state.ci >= state.chunks.length) {
      state.qi++;
      return speakNextItem();
    }
    const item = state.queue[state.qi];
    const chunk = state.chunks[state.ci];
    const u = new SpeechSynthesisUtterance(chunk.text);
    u.rate = Math.max(0.25, Math.min(2, state.settings.ttsRate || 1));
    u.pitch = Math.max(0, Math.min(2, state.settings.ttsPitch || 1));
    if (state.settings.ttsVoiceURI) {
      const v = synth.getVoices().find((x) => x.voiceURI === state.settings.ttsVoiceURI);
      if (v) {
        u.voice = v;
        u.lang = v.lang;
      }
    }
    if (state.settings.ttsHighlight && item.el) {
      u.onboundary = (ev) => {
        if (ev.name && ev.name !== "word") return;
        // chunk.base is offset within full item text; subtract heading prefix
        const inEl = chunk.base + (ev.charIndex || 0) - item.prefixLen;
        if (inEl < 0) return;
        highlightWord(item.el, inEl, ev.charLength || 8);
      };
    }
    u.onend = () => {
      if (state.status !== "playing") return;
      state.ci++;
      speakNextChunk();
    };
    u.onerror = () => {
      state.ci++;
      if (state.status === "playing") speakNextChunk();
    };
    synth.speak(u);
  }

  function finish() {
    state.status = "idle";
    stopKeepAlive();
    clearHighlights();
    notify();
  }

  function notify() {
    try {
      chrome.runtime.sendMessage({ type: "tts-state", status: state.status });
    } catch (e) {}
    // drive the on-screen player
    if (Solace.ui) {
      const showAllowed = !state.settings || state.settings.showPlayer !== false;
      if (state.status === "idle" || !showAllowed) {
        Solace.ui.hidePlayer();
      } else {
        const total = state.queue.length;
        const label =
          state.status === "paused"
            ? "Paused"
            : total > 1
            ? `Reading… ${Math.min(state.qi + 1, total)}/${total}`
            : "Reading…";
        Solace.ui.updatePlayer(state.status, label);
      }
    }
  }

  // ---- public controls ----
  Solace.tts = {
    getState: () => state.status,

    play: async function (settings) {
      state.settings = settings;
      synth.cancel();
      // read the user's selection if there is one, else the page
      const sel = (window.getSelection && window.getSelection().toString()) || "";
      if (sel.trim().length > 1) {
        const range = window.getSelection().getRangeAt(0);
        const holder = range.commonAncestorContainer;
        const el =
          holder.nodeType === 1 ? holder : holder.parentElement || document.body;
        state.queue = [{ el, text: sel.trim(), prefixLen: 0 }];
      } else {
        state.queue = buildQueue();
      }
      if (!state.queue.length) {
        finish();
        return;
      }
      state.qi = 0;
      state.status = "playing";
      startKeepAlive();
      notify();
      speakNextItem();
    },

    // read an arbitrary string (used for summaries, simplified text, translations)
    playText: function (text, settings) {
      state.settings = settings || state.settings || {};
      synth.cancel();
      const clean = (text || "").trim();
      if (!clean) return;
      state.queue = [{ el: null, text: clean, prefixLen: 0 }];
      state.qi = 0;
      state.status = "playing";
      startKeepAlive();
      notify();
      speakNextItem();
    },

    // start reading the page from a clicked element (click-to-read)
    playFrom: function (el, settings) {
      state.settings = settings;
      synth.cancel();
      const queue = buildQueue();
      let idx = queue.findIndex((it) => it.el === el || (it.el && it.el.contains(el)));
      if (idx < 0) {
        // climb to the nearest readable ancestor
        idx = queue.findIndex((it) => it.el && el.contains(it.el));
      }
      if (idx < 0) idx = 0;
      if (!queue.length) return finish();
      state.queue = queue;
      state.qi = idx;
      state.status = "playing";
      startKeepAlive();
      notify();
      speakNextItem();
    },

    pause: function () {
      if (state.status === "playing") {
        synth.pause();
        state.status = "paused";
        stopKeepAlive();
        notify();
      }
    },

    resume: function () {
      if (state.status === "paused") {
        synth.resume();
        state.status = "playing";
        startKeepAlive();
        notify();
      }
    },

    stop: function () {
      state.status = "idle";
      synth.cancel();
      stopKeepAlive();
      clearHighlights();
      notify();
    },

    toggle: function (settings) {
      if (state.status === "playing") this.pause();
      else if (state.status === "paused") this.resume();
      else this.play(settings);
    }
  };

  // stop speech if the tab is being unloaded
  window.addEventListener("beforeunload", () => synth.cancel());
})();
