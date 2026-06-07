/* options/options.js */
const Solace = window.Solace;
const $ = (id) => document.getElementById(id);
let S = null;

const FONT_STACKS = {
  default: "",
  opendyslexic: '"Solace OpenDyslexic", sans-serif',
  lexend: '"Solace Lexend", sans-serif',
  verdana: "Verdana, Geneva, sans-serif",
  tahoma: "Tahoma, Geneva, sans-serif",
  comic: '"Comic Sans MS", cursive',
  arial: "Arial, Helvetica, sans-serif"
};
const TINTS = {
  none: null, cream: "255,247,224", peach: "255,233,214", rose: "255,224,230",
  mint: "222,245,230", sky: "218,236,250", grey: "210,210,210", dark: "0,0,0"
};

async function save(patch) {
  Object.assign(S, patch);
  await Solace.setSettings(patch);
  renderPreview();
}

const LABELS = {
  zoom: "zoomVal", lineHeight: "lhVal", letterSpacing: "lsVal", wordSpacing: "wsVal",
  paragraphSpacing: "psVal", lineWidth: "lwVal", tintOpacity: "toVal",
  rulerHeight: "rhVal", ttsRate: "rateVal", ttsPitch: "pitchVal",
  captionFont: "cfVal", captionBgOpacity: "cbVal"
};
const FMT = {
  zoom: (v) => v + "%",
  lineHeight: (v) => (+v).toFixed(1),
  letterSpacing: (v) => v + "px",
  wordSpacing: (v) => v + "px",
  paragraphSpacing: (v) => String(v),
  lineWidth: (v) => (v > 0 ? v + "px" : "Off"),
  tintOpacity: (v) => Math.round(v * 100) + "%",
  rulerHeight: (v) => v + "px",
  ttsRate: (v) => (+v).toFixed(2) + "×",
  ttsPitch: (v) => (+v).toFixed(1),
  captionFont: (v) => v + "%",
  captionBgOpacity: (v) => Math.round(v * 100) + "%"
};

function bindAllRanges() {
  Object.keys(LABELS).forEach((id) => {
    const el = $(id);
    el.value = S[id];
    $(LABELS[id]).textContent = FMT[id](S[id]);
    el.addEventListener("input", (e) => {
      const v = parseFloat(e.target.value);
      $(LABELS[id]).textContent = FMT[id](v);
      save({ [id]: v });
    });
  });
}

function bindCheck(id, key) {
  const el = $(id);
  el.checked = !!S[key];
  el.addEventListener("change", (e) => save({ [key]: e.target.checked }));
}

/* ---- live preview ---- */
function renderPreview() {
  const p = $("preview");
  const stack = FONT_STACKS[S.font];
  p.style.fontFamily = stack || "";
  p.querySelectorAll("p, h3").forEach((n) => {
    n.style.lineHeight = S.lineHeight;
    n.style.letterSpacing = S.letterSpacing + "px";
    n.style.wordSpacing = S.wordSpacing + "px";
  });
  p.querySelectorAll("p").forEach((n) => {
    n.style.marginBottom = (S.paragraphSpacing || 0) + "em";
    n.style.maxWidth = S.lineWidth > 0 ? S.lineWidth + "px" : "";
  });
  let layer = p.querySelector(".solace-tint-layer");
  const rgb = TINTS[S.tint];
  if (rgb) {
    if (!layer) {
      layer = document.createElement("div");
      layer.className = "solace-tint-layer";
      p.appendChild(layer);
    }
    layer.style.background = `rgba(${rgb},${S.tintOpacity})`;
    layer.style.mixBlendMode = S.tint === "dark" ? "normal" : "multiply";
  } else if (layer) {
    layer.remove();
  }
  const CB = {
    none: "",
    protanopia: "saturate(1.5) hue-rotate(-12deg) contrast(1.04)",
    deuteranopia: "saturate(1.6) hue-rotate(-8deg) contrast(1.05)",
    tritanopia: "saturate(1.5) hue-rotate(18deg) contrast(1.04)"
  };
  p.style.filter = CB[S.colorBlind] || "";
}

/* ---- tints ---- */
function bindTints() {
  const chips = document.querySelectorAll(".chip");
  const sync = () =>
    chips.forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.tint === S.tint)));
  sync();
  chips.forEach((c) =>
    c.addEventListener("click", () => { save({ tint: c.dataset.tint }); sync(); })
  );
}

/* ---- voices ---- */
const synth = window.speechSynthesis;
function loadVoices() {
  return new Promise((resolve) => {
    let v = synth.getVoices();
    if (v && v.length) return resolve(v);
    synth.addEventListener("voiceschanged", () => resolve(synth.getVoices()), { once: true });
    setTimeout(() => resolve(synth.getVoices() || []), 1500);
  });
}
async function populateVoices() {
  const voices = await loadVoices();
  const sel = $("voice");
  sel.innerHTML = "";
  const def = document.createElement("option");
  def.value = ""; def.textContent = "Browser default";
  sel.appendChild(def);
  voices
    .slice()
    .sort((a, b) => (a.lang + a.name).localeCompare(b.lang + b.name))
    .forEach((v) => {
      const o = document.createElement("option");
      o.value = v.voiceURI;
      o.textContent = `${v.name} — ${v.lang}${v.localService ? "" : " (network)"}`;
      sel.appendChild(o);
    });
  sel.value = S.ttsVoiceURI || "";
  $("voiceNote").textContent = voices.length
    ? `${voices.length} voices available from your system.`
    : "No voices found yet — try reopening this page; your OS controls which voices exist.";
  sel.addEventListener("change", (e) => save({ ttsVoiceURI: e.target.value }));
}
function testVoice() {
  synth.cancel();
  const u = new SpeechSynthesisUtterance(
    "This is how text will sound when Solace reads a page aloud."
  );
  u.rate = parseFloat(S.ttsRate) || 1;
  u.pitch = parseFloat(S.ttsPitch) || 1;
  if (S.ttsVoiceURI) {
    const v = synth.getVoices().find((x) => x.voiceURI === S.ttsVoiceURI);
    if (v) { u.voice = v; u.lang = v.lang; }
  }
  synth.speak(u);
}

/* ---- profiles ---- */
function renderPresets() {
  const ul = $("presetList");
  ul.innerHTML = "";
  const names = Object.keys(S.presets || {});
  if (!names.length) {
    const li = document.createElement("li");
    li.className = "hint";
    li.style.border = "none";
    li.textContent = "No profiles saved yet.";
    ul.appendChild(li);
    return;
  }
  names.forEach((name) => {
    const li = document.createElement("li");
    const span = document.createElement("span");
    span.className = "pname"; span.textContent = name;
    const apply = document.createElement("button");
    apply.className = "btn primary mini"; apply.textContent = "Apply";
    apply.addEventListener("click", async () => {
      await save(Object.assign({}, S.presets[name]));
      syncControls();
    });
    const del = document.createElement("button");
    del.className = "btn mini"; del.textContent = "Delete";
    del.addEventListener("click", async () => {
      const presets = Object.assign({}, S.presets);
      delete presets[name];
      await Solace.setSettings({ presets }); S.presets = presets;
      renderPresets();
    });
    const wrap = document.createElement("div");
    wrap.className = "btns"; wrap.style.margin = "0";
    wrap.append(apply, del);
    li.append(span, wrap);
    ul.appendChild(li);
  });
}

/* reflect all control values from S (after applying a profile/reset) */
function syncControls() {
  $("enabled").checked = !!S.enabled;
  $("font").value = S.font;
  Object.keys(LABELS).forEach((id) => {
    $(id).value = S[id];
    $(LABELS[id]).textContent = FMT[id](S[id]);
  });
  $("ruler").checked = !!S.ruler;
  $("ttsHighlight").checked = !!S.ttsHighlight;
  $("announceHeadings").checked = !!S.announceHeadings;
  $("captionsEnhance").checked = !!S.captionsEnhance;
  $("captionColor").value = S.captionColor || "#ffffff";
  $("voice").value = S.ttsVoiceURI || "";
  $("reduceMotion").checked = !!S.reduceMotion;
  $("showPlayer").checked = S.showPlayer !== false;
  $("readImages").checked = !!S.readImages;
  $("clickToRead").checked = !!S.clickToRead;
  $("dictionary").checked = !!S.dictionary;
  $("colorBlind").value = S.colorBlind || "none";
  $("aiSummaryFormat").value = S.aiSummaryFormat || "key-points";
  $("aiSummaryLength").value = S.aiSummaryLength || "medium";
  $("translateTo").value = S.translateTo || "es";
  document.querySelectorAll(".chip").forEach((c) =>
    c.setAttribute("aria-pressed", String(c.dataset.tint === S.tint))
  );
  renderPreview();
}

function bindSelect(id, key) {
  $(id).value = S[key];
  $(id).addEventListener("change", (e) => save({ [key]: e.target.value }));
}

function renderStarters() {
  const wrap = $("starters");
  wrap.innerHTML = "";
  Object.keys(Solace.STARTER_PRESETS).forEach((name) => {
    const b = document.createElement("button");
    b.className = "starter";
    b.textContent = name;
    b.addEventListener("click", async () => {
      await save(Object.assign({ enabled: true }, Solace.STARTER_PRESETS[name]));
      await Solace.setSettings({ onboarded: true });
      S.onboarded = true;
      syncControls();
      $("onboard").hidden = true;
    });
    wrap.appendChild(b);
  });
}

function checkAI() {
  const present = (n) => { try { return n in self; } catch (e) { return false; } };
  const ok = present("Summarizer") || present("Translator") || present("Rewriter") || present("LanguageModel");
  $("aiStatus").textContent = ok
    ? "On-device AI is available in this browser. The first use of each tool downloads a small model."
    : "On-device AI isn't available here. It needs Chrome on a supported desktop with enough memory and disk. The AI tools will stay hidden until it's available.";
}

async function init() {
  S = await Solace.getSettings();

  bindCheck("enabled", "enabled");
  $("font").value = S.font;
  $("font").addEventListener("change", (e) => save({ font: e.target.value }));
  bindAllRanges();
  bindCheck("ruler", "ruler");
  bindCheck("ttsHighlight", "ttsHighlight");
  bindCheck("announceHeadings", "announceHeadings");
  bindCheck("captionsEnhance", "captionsEnhance");
  bindCheck("reduceMotion", "reduceMotion");
  bindCheck("showPlayer", "showPlayer");
  bindCheck("readImages", "readImages");
  bindCheck("clickToRead", "clickToRead");
  bindCheck("dictionary", "dictionary");
  bindSelect("colorBlind", "colorBlind");
  bindSelect("aiSummaryFormat", "aiSummaryFormat");
  bindSelect("aiSummaryLength", "aiSummaryLength");
  bindSelect("translateTo", "translateTo");
  $("captionColor").value = S.captionColor || "#ffffff";
  $("captionColor").addEventListener("input", (e) => save({ captionColor: e.target.value }));
  bindTints();

  // onboarding (first run)
  renderStarters();
  if (!S.onboarded) $("onboard").hidden = false;
  $("dismissOnboard").addEventListener("click", async () => {
    await Solace.setSettings({ onboarded: true });
    S.onboarded = true;
    $("onboard").hidden = true;
  });
  checkAI();

  $("testVoice").addEventListener("click", testVoice);
  $("stopVoice").addEventListener("click", () => synth.cancel());

  $("savePreset").addEventListener("click", async () => {
    const name = ($("presetName").value || "").trim();
    if (!name) { $("presetName").focus(); return; }
    const profile = {};
    Solace.READING_KEYS.forEach((k) => (profile[k] = S[k]));
    const presets = Object.assign({}, S.presets, { [name]: profile });
    await Solace.setSettings({ presets }); S.presets = presets;
    $("presetName").value = "";
    renderPresets();
  });

  $("editShortcuts").addEventListener("click", () =>
    chrome.tabs.create({ url: "chrome://extensions/shortcuts" })
  );

  $("reset").addEventListener("click", async () => {
    if (!confirm("Reset all Solace settings, profiles, and per-site choices to defaults?")) return;
    const fresh = Object.assign({}, Solace.DEFAULTS);
    await Solace.setSettings(fresh);
    S = await Solace.getSettings();
    syncControls();
    renderPresets();
  });

  renderPreview();
  renderPresets();
  populateVoices();
}

init();
