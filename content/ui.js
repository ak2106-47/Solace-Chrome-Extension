/* content/ui.js
 * On-page UI rendered inside a shadow root so the host page's CSS can't
 * interfere. Two pieces:
 *   1. A floating player that appears while reading (pause / resume / stop).
 *   2. A panel for reader mode and AI results, each readable aloud.
 */
(function () {
  const Solace = (window.Solace = window.Solace || {});
  let host, root, playerEl, panelEl, panelBody, panelTitle, btnToggle, statusEl, panelText = "";

  const CSS = `
  :host { all: initial; }
  * { box-sizing: border-box; font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
  .player {
    position: fixed; left: 50%; bottom: 22px; transform: translateX(-50%) translateY(140%);
    display: flex; align-items: center; gap: 10px; padding: 9px 12px;
    background: #15363b; color: #fbf7ef; border-radius: 999px;
    box-shadow: 0 12px 34px rgba(0,0,0,.32); z-index: 2147483647;
    opacity: 0; transition: transform .32s cubic-bezier(.2,.9,.3,1), opacity .25s ease;
    font-size: 14px; max-width: 92vw;
  }
  .player.show { transform: translateX(-50%) translateY(0); opacity: 1; }
  .player .pulse {
    width: 9px; height: 9px; border-radius: 50%; background: #f4a259;
    box-shadow: 0 0 0 0 rgba(244,162,89,.7); animation: pulse 1.6s infinite;
  }
  .player.paused .pulse { animation: none; opacity: .5; }
  @keyframes pulse { 0%{box-shadow:0 0 0 0 rgba(244,162,89,.6)} 70%{box-shadow:0 0 0 9px rgba(244,162,89,0)} 100%{box-shadow:0 0 0 0 rgba(244,162,89,0)} }
  .player .lbl { font-weight: 600; white-space: nowrap; max-width: 40vw; overflow: hidden; text-overflow: ellipsis; }
  .player button {
    border: none; cursor: pointer; border-radius: 999px; font: inherit; font-weight: 700;
    width: 38px; height: 38px; display: grid; place-items: center; font-size: 15px;
    background: rgba(255,255,255,.12); color: #fbf7ef; transition: background .15s, transform .1s;
  }
  .player button:hover { background: rgba(255,255,255,.22); }
  .player button:active { transform: scale(.92); }
  .player button.main { background: #f4a259; color: #15363b; width: 44px; height: 44px; font-size: 18px; }
  .player button.main:hover { background: #f6b173; }
  .player button:focus-visible, .panel button:focus-visible { outline: 3px solid #6fd0dc; outline-offset: 2px; }

  .panel {
    position: fixed; top: 0; right: 0; height: 100%; width: min(560px, 94vw);
    background: #fbf7ef; color: #15363b; z-index: 2147483646;
    box-shadow: -16px 0 40px rgba(0,0,0,.22); display: flex; flex-direction: column;
    transform: translateX(105%); transition: transform .34s cubic-bezier(.2,.9,.3,1);
  }
  .panel.show { transform: translateX(0); }
  @media (prefers-color-scheme: dark) { .panel { background: #1b1d1f; color: #f0e9da; } }
  .panel header {
    display: flex; align-items: center; justify-content: space-between; gap: 12px;
    padding: 16px 18px; border-bottom: 1px solid rgba(0,0,0,.1);
  }
  .panel h2 { margin: 0; font-size: 17px; font-weight: 800; }
  .panel .body { padding: 18px; overflow: auto; line-height: 1.7; font-size: 16px; flex: 1; }
  .panel .body h1, .panel .body h2, .panel .body h3 { line-height: 1.3; }
  .panel .body p { margin: 0 0 1em; }
  .panel .body img { max-width: 100%; height: auto; border-radius: 8px; }
  .panel footer { display: flex; gap: 10px; padding: 14px 18px; border-top: 1px solid rgba(0,0,0,.1); }
  .panel .btn {
    font: inherit; font-weight: 700; padding: 10px 16px; border-radius: 11px; cursor: pointer;
    border: 1px solid rgba(0,0,0,.16); background: transparent; color: inherit;
  }
  .panel .btn.primary { background: #15363b; color: #fbf7ef; border-color: #15363b; }
  .panel .close { width: 36px; height: 36px; border-radius: 50%; border: none; cursor: pointer;
    background: rgba(0,0,0,.08); color: inherit; font-size: 18px; }
  .loading { display: flex; align-items: center; gap: 12px; color: inherit; }
  .spin { width: 20px; height: 20px; border: 3px solid rgba(0,0,0,.15); border-top-color: #f4a259;
    border-radius: 50%; animation: spin 0.9s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }

  .wordpop {
    position: fixed; z-index: 2147483647; max-width: 320px; width: max-content;
    background: #fbf7ef; color: #15363b; border-radius: 12px; padding: 12px 14px;
    box-shadow: 0 14px 38px rgba(0,0,0,.28); border: 1px solid rgba(0,0,0,.08);
    font-size: 14px; line-height: 1.5; opacity: 0; transform: translateY(6px);
    transition: opacity .16s ease, transform .16s ease; pointer-events: auto;
  }
  .wordpop.show { opacity: 1; transform: translateY(0); }
  @media (prefers-color-scheme: dark) { .wordpop { background: #1b1d1f; color: #f0e9da; border-color: rgba(255,255,255,.12); } }
  .wordpop .wp-head { display: flex; align-items: baseline; gap: 8px; margin-bottom: 6px; }
  .wordpop .wp-word { font-weight: 800; font-size: 16px; }
  .wordpop .wp-phon { opacity: .65; font-size: 13px; }
  .wordpop .wp-spk { margin-left: auto; border: none; cursor: pointer; background: #f4a259; color: #15363b;
    width: 30px; height: 30px; border-radius: 50%; font-size: 14px; display: grid; place-items: center; }
  .wordpop .wp-spk:hover { background: #f6b173; }
  .wordpop .wp-pos { font-style: italic; opacity: .7; margin-right: 4px; }
  .wordpop .wp-def { margin: 0 0 5px; }
  .wordpop .wp-def:last-child { margin-bottom: 0; }
  .wordpop .wp-err { opacity: .75; }
  `;

  function build() {
    if (host) return;
    host = document.createElement("div");
    host.id = "solace-ui-host";
    root = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = CSS;
    root.appendChild(style);

    // player
    playerEl = document.createElement("div");
    playerEl.className = "player";
    playerEl.setAttribute("role", "region");
    playerEl.setAttribute("aria-label", "Read aloud player");
    playerEl.innerHTML = `
      <span class="pulse" aria-hidden="true"></span>
      <span class="lbl" id="hv-lbl">Reading…</span>
      <button class="main" id="hv-toggle" title="Pause" aria-label="Pause">⏸</button>
      <button id="hv-stop" title="Stop" aria-label="Stop">⏹</button>`;
    root.appendChild(playerEl);
    btnToggle = root.getElementById("hv-toggle");
    statusEl = root.getElementById("hv-lbl");
    btnToggle.addEventListener("click", () => {
      const st = Solace.tts.getState();
      if (st === "playing") Solace.tts.pause();
      else if (st === "paused") Solace.tts.resume();
    });
    root.getElementById("hv-stop").addEventListener("click", () => Solace.tts.stop());

    // panel
    panelEl = document.createElement("div");
    panelEl.className = "panel";
    panelEl.setAttribute("role", "dialog");
    panelEl.setAttribute("aria-label", "Solace panel");
    panelEl.innerHTML = `
      <header>
        <h2 id="hv-title">Solace</h2>
        <button class="close" id="hv-close" aria-label="Close">✕</button>
      </header>
      <div class="body" id="hv-body"></div>
      <footer>
        <button class="btn primary" id="hv-read">▶ Read aloud</button>
        <button class="btn" id="hv-copy">Copy</button>
      </footer>`;
    root.appendChild(panelEl);
    panelBody = root.getElementById("hv-body");
    panelTitle = root.getElementById("hv-title");
    root.getElementById("hv-close").addEventListener("click", () => Solace.ui.hidePanel());
    root.getElementById("hv-read").addEventListener("click", () => {
      if (panelText) Solace.getSettings().then((s) => Solace.tts.playText(panelText, s));
    });
    root.getElementById("hv-copy").addEventListener("click", () => {
      navigator.clipboard && navigator.clipboard.writeText(panelText);
    });

    document.documentElement.appendChild(host);
  }

  Solace.ui = {
    showPlayer() {
      build();
      requestAnimationFrame(() => playerEl.classList.add("show"));
    },
    hidePlayer() {
      if (playerEl) playerEl.classList.remove("show");
    },
    updatePlayer(status, label) {
      if (!playerEl) build();
      if (status === "idle") return this.hidePlayer();
      this.showPlayer();
      const paused = status === "paused";
      playerEl.classList.toggle("paused", paused);
      btnToggle.textContent = paused ? "▶" : "⏸";
      btnToggle.title = paused ? "Resume" : "Pause";
      btnToggle.setAttribute("aria-label", paused ? "Resume" : "Pause");
      if (statusEl) statusEl.textContent = label || (paused ? "Paused" : "Reading…");
    },

    showPanel(title, contentHTML, plainText) {
      build();
      panelTitle.textContent = title || "Solace";
      panelBody.innerHTML = contentHTML || "";
      panelText = plainText != null ? plainText : panelBody.textContent;
      requestAnimationFrame(() => panelEl.classList.add("show"));
    },
    showPanelLoading(title, msg) {
      build();
      panelTitle.textContent = title || "Solace";
      panelBody.innerHTML = `<div class="loading"><span class="spin"></span><span id="hv-load">${msg || "Working…"}</span></div>`;
      panelText = "";
      requestAnimationFrame(() => panelEl.classList.add("show"));
    },
    setLoadingMsg(msg) {
      const el = root && root.getElementById("hv-load");
      if (el) el.textContent = msg;
    },
    hidePanel() {
      if (panelEl) panelEl.classList.remove("show");
    },
    escapeHTML(s) {
      const d = document.createElement("div");
      d.textContent = s == null ? "" : String(s);
      return d.innerHTML;
    },

    showWordLoading(rect, word) {
      build();
      let pop = root.getElementById("solace-wordpop");
      if (!pop) {
        pop = document.createElement("div");
        pop.id = "solace-wordpop";
        pop.className = "wordpop";
        root.appendChild(pop);
      }
      pop.innerHTML =
        `<div class="wp-head"><span class="wp-word">${this.escapeHTML(word)}</span>` +
        `<span class="wp-phon">looking up…</span></div>`;
      this._placePop(pop, rect);
    },

    showWord(rect, data) {
      build();
      let pop = root.getElementById("solace-wordpop");
      if (!pop) {
        pop = document.createElement("div");
        pop.id = "solace-wordpop";
        pop.className = "wordpop";
        root.appendChild(pop);
      }
      if (!data || !data.ok) {
        pop.innerHTML = `<div class="wp-err">${this.escapeHTML((data && data.error) || "No definition found.")}</div>`;
        this._placePop(pop, rect);
        return;
      }
      const d = data.data;
      const defs = d.meanings
        .map(
          (m) =>
            `<p class="wp-def"><span class="wp-pos">${this.escapeHTML(m.partOfSpeech)}</span>${this.escapeHTML(m.definition)}</p>`
        )
        .join("");
      pop.innerHTML =
        `<div class="wp-head"><span class="wp-word">${this.escapeHTML(d.word)}</span>` +
        (d.phonetic ? `<span class="wp-phon">${this.escapeHTML(d.phonetic)}</span>` : "") +
        `<button class="wp-spk" title="Read aloud" aria-label="Read aloud">&#128266;</button></div>` +
        defs;
      const speakText =
        d.word + ". " + d.meanings.map((m) => m.definition).join(". ");
      const spk = pop.querySelector(".wp-spk");
      if (spk)
        spk.addEventListener("click", () =>
          Solace.getSettings().then((s) => Solace.tts.playText(speakText, s))
        );
      this._placePop(pop, rect);
    },

    hideWord() {
      const pop = root && root.getElementById("solace-wordpop");
      if (pop) pop.classList.remove("show");
    },

    _placePop(pop, rect) {
      const pad = 8;
      let left = rect.left;
      let top = rect.bottom + pad;
      requestAnimationFrame(() => {
        const w = pop.offsetWidth || 280;
        const h = pop.offsetHeight || 80;
        if (left + w > window.innerWidth - pad) left = window.innerWidth - w - pad;
        if (left < pad) left = pad;
        if (top + h > window.innerHeight - pad) top = rect.top - h - pad; // flip above
        if (top < pad) top = pad;
        pop.style.left = left + "px";
        pop.style.top = top + "px";
        pop.classList.add("show");
      });
    }
  };
})();
