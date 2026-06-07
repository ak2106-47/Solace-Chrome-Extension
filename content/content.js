/* content/content.js
 * Orchestrates the content-script modules: applies settings, keeps them live,
 * runs reader mode and on-device AI actions, and routes messages from the
 * popup, options page, and keyboard shortcuts.
 */
(function () {
  const Solace = window.Solace;
  const host = location.hostname;
  let clickHandler = null;
  let dictHandler = null, dictKeyHandler = null, dictHideHandler = null;

  async function applyAll() {
    const s = await Solace.getSettings();
    Solace._settings = s;
    const on = Solace.isEnabledForHost(s, host);
    Solace.applyStyling(s, on);
    Solace.captions.apply(s);
    setupClickToRead(s);
    setupDictionary(s);
  }

  const WORD_RE = /^[A-Za-z][A-Za-z'’-]{1,29}$/;
  function inOwnUI(node) {
    return !!(node && node.closest && node.closest("#solace-ui-host"));
  }

  function setupDictionary(s) {
    if (s.dictionary && !dictHandler) {
      dictHandler = (e) => {
        if (inOwnUI(e.target)) return; // don't react to clicks on our popup
        const sel = window.getSelection();
        const text = ((sel && sel.toString()) || "").trim();
        if (!WORD_RE.test(text)) {
          Solace.ui.hideWord();
          return;
        }
        let rect;
        try {
          rect = sel.getRangeAt(0).getBoundingClientRect();
        } catch (err) {
          return;
        }
        if (!rect || (!rect.width && !rect.height)) return;
        Solace.ui.showWordLoading(rect, text);
        try {
          chrome.runtime.sendMessage({ type: "define", word: text.toLowerCase() }, (resp) => {
            void chrome.runtime.lastError;
            Solace.ui.showWord(rect, resp || { ok: false, error: "Lookup failed." });
          });
        } catch (err) {
          Solace.ui.showWord(rect, { ok: false, error: "Lookup failed." });
        }
      };
      dictKeyHandler = (e) => { if (e.key === "Escape") Solace.ui.hideWord(); };
      dictHideHandler = () => Solace.ui.hideWord();
      document.addEventListener("mouseup", dictHandler);
      document.addEventListener("keydown", dictKeyHandler);
      document.addEventListener("scroll", dictHideHandler, true);
    } else if (!s.dictionary && dictHandler) {
      document.removeEventListener("mouseup", dictHandler);
      document.removeEventListener("keydown", dictKeyHandler);
      document.removeEventListener("scroll", dictHideHandler, true);
      dictHandler = dictKeyHandler = dictHideHandler = null;
      Solace.ui.hideWord();
    }
  }

  function setupClickToRead(s) {
    if (s.clickToRead && !clickHandler) {
      clickHandler = (e) => {
        if (!e.altKey) return; // Alt-click to read from here (won't hijack normal clicks)
        const block = e.target.closest(
          "p,li,h1,h2,h3,h4,h5,h6,blockquote,figcaption,dd,article"
        );
        if (!block) return;
        e.preventDefault();
        Solace.getSettings().then((fresh) => Solace.tts.playFrom(block, fresh));
      };
      document.addEventListener("click", clickHandler, true);
    } else if (!s.clickToRead && clickHandler) {
      document.removeEventListener("click", clickHandler, true);
      clickHandler = null;
    }
  }

  // --- helpers ---
  function getArticle() {
    try {
      const docClone = document.cloneNode(true);
      const article = new Readability(docClone).parse();
      if (article && article.textContent && article.textContent.trim().length > 200) {
        return article; // { title, content (HTML), textContent }
      }
    } catch (e) {}
    // fallback: main content text
    const root =
      document.querySelector("main, article, [role='main']") || document.body;
    return { title: document.title, content: "", textContent: root.innerText || "" };
  }

  function selectionOrArticleText() {
    const sel = (window.getSelection && window.getSelection().toString()) || "";
    if (sel.trim().length > 1) return sel.trim();
    return getArticle().textContent;
  }

  function largestImage() {
    let best = null,
      area = 0;
    document.querySelectorAll("img").forEach((img) => {
      const r = img.getBoundingClientRect();
      const a = r.width * r.height;
      if (a > area && r.width > 80 && r.height > 80) {
        area = a;
        best = img;
      }
    });
    return best;
  }

  // --- AI actions ---
  async function runReaderMode() {
    const a = getArticle();
    const body = a.content || "<p>" + Solace.ui.escapeHTML(a.textContent) + "</p>";
    Solace.ui.showPanel(a.title || "Reader mode", body, a.textContent);
  }

  async function runSummarize(autoRead) {
    Solace.ui.showPanelLoading("Summary", "Reading the page…");
    const s = await Solace.getSettings();
    const text = selectionOrArticleText();
    if (!text || text.length < 80) {
      return Solace.ui.showPanel("Summary", "<p>There isn't enough text on this page to summarize.</p>", "");
    }
    try {
      const out = await Solace.ai.summarize(text, {
        format: s.aiSummaryFormat,
        length: s.aiSummaryLength,
        onProgress: (p) => Solace.ui.setLoadingMsg(`Preparing the on-device model… ${p}%`)
      });
      Solace.ui.showPanel("Summary", "<p>" + Solace.ui.escapeHTML(out).replace(/\n+/g, "</p><p>") + "</p>", out);
      if (autoRead) Solace.tts.playText(out, s);
    } catch (e) {
      Solace.ui.showPanel("Summary", "<p>" + Solace.ui.escapeHTML(e.message) + "</p>", "");
    }
  }

  async function runSimplify() {
    Solace.ui.showPanelLoading("Simplified", "Working…");
    const s = await Solace.getSettings();
    const text = selectionOrArticleText().slice(0, 4000);
    try {
      const out = await Solace.ai.simplify(text, {
        onProgress: (p) => Solace.ui.setLoadingMsg(`Preparing the on-device model… ${p}%`)
      });
      Solace.ui.showPanel("Simplified", "<p>" + Solace.ui.escapeHTML(out).replace(/\n+/g, "</p><p>") + "</p>", out);
    } catch (e) {
      Solace.ui.showPanel("Simplified", "<p>" + Solace.ui.escapeHTML(e.message) + "</p>", "");
    }
  }

  async function runTranslate() {
    const s = await Solace.getSettings();
    Solace.ui.showPanelLoading("Translation", "Working…");
    const text = selectionOrArticleText().slice(0, 4000);
    try {
      const out = await Solace.ai.translate(text, {
        to: s.translateTo,
        onProgress: (p) => Solace.ui.setLoadingMsg(`Preparing the on-device model… ${p}%`)
      });
      Solace.ui.showPanel("Translation", "<p>" + Solace.ui.escapeHTML(out).replace(/\n+/g, "</p><p>") + "</p>", out);
    } catch (e) {
      Solace.ui.showPanel("Translation", "<p>" + Solace.ui.escapeHTML(e.message) + "</p>", "");
    }
  }

  async function runDescribeImage() {
    const img = largestImage();
    if (!img) return Solace.ui.showPanel("Image description", "<p>No suitable image found on this page.</p>", "");
    Solace.ui.showPanelLoading("Image description", "Looking at the image…");
    const s = await Solace.getSettings();
    try {
      const out = await Solace.ai.describeImage(img, {
        onProgress: (p) => Solace.ui.setLoadingMsg(`Preparing the on-device model… ${p}%`)
      });
      Solace.ui.showPanel("Image description", "<p>" + Solace.ui.escapeHTML(out) + "</p>", out);
      if (s.showPlayer) Solace.tts.playText(out, s);
    } catch (e) {
      Solace.ui.showPanel("Image description", "<p>" + Solace.ui.escapeHTML(e.message) + "</p>", "");
    }
  }

  // first paint + live updates
  applyAll();
  Solace.onChange(() => applyAll());

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    const s = Solace._settings || Solace.DEFAULTS;
    switch (msg && msg.type) {
      case "apply": applyAll(); break;
      case "toggle-styling":
        Solace.setHostEnabled(host, !Solace.isEnabledForHost(s, host)).then(() => applyAll());
        break;

      case "tts-play": Solace.getSettings().then((f) => Solace.tts.play(f)); break;
      case "tts-toggle": Solace.getSettings().then((f) => Solace.tts.toggle(f)); break;
      case "tts-pause": Solace.tts.pause(); break;
      case "tts-resume": Solace.tts.resume(); break;
      case "tts-stop": Solace.tts.stop(); break;

      case "reader-mode": runReaderMode(); break;
      case "ai-summarize": runSummarize(true); break;
      case "ai-simplify": runSimplify(); break;
      case "ai-translate": runTranslate(); break;
      case "ai-describe-image": runDescribeImage(); break;

      case "get-status":
        sendResponse({
          enabled: Solace.isEnabledForHost(s, host),
          host,
          tts: Solace.tts.getState(),
          captions: Solace.captions.report(),
          ai: Solace.ai.support()
        });
        return true;
    }
  });
})();
