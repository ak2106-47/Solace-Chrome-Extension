/* popup/popup.js */
const Solace = window.Solace;
const $ = (id) => document.getElementById(id);

const CONTENT_JS = [
  "lib/storage.js", "lib/Readability.js", "content/ai.js", "content/dyslexia.js",
  "content/reader.js", "content/captions.js", "content/ui.js", "content/content.js"
];
const CONTENT_CSS = ["content/overlay.css"];

let TAB = null, HOST = "this site", SETTINGS = null, ttsState = "idle";

function send(type, extra) {
  return new Promise((resolve) => {
    if (!TAB) return resolve(null);
    try {
      chrome.tabs.sendMessage(TAB.id, Object.assign({ type }, extra), (resp) => {
        void chrome.runtime.lastError;
        resolve(resp || null);
      });
    } catch (e) { resolve(null); }
  });
}

// Make sure the content script is present (fixes toggles not "taking" on pages
// that loaded before the extension, and lets the popup talk to the page reliably).
async function ensureContentScript() {
  let status = await send("get-status");
  if (status) return status;
  try {
    await chrome.scripting.insertCSS({ target: { tabId: TAB.id }, files: CONTENT_CSS });
    await chrome.scripting.executeScript({ target: { tabId: TAB.id }, files: CONTENT_JS });
  } catch (e) { return null; }
  return await send("get-status");
}

function setUnavailable() {
  document.body.classList.add("disabled");
  $("unavailable").hidden = false;
  ["master", "play", "stop", "reader", "summarize", "simplify", "translate", "describe"]
    .forEach((id) => ($(id).disabled = true));
}

async function init() {
  SETTINGS = await Solace.getSettings();
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  TAB = tabs[0];
  const url = TAB && TAB.url ? TAB.url : "";

  reflectReading();

  if (!/^https?:|^file:/.test(url)) { setUnavailable(); return; }
  try { HOST = new URL(url).hostname; } catch (e) {}
  $("siteLabel").textContent = HOST;

  const status = await ensureContentScript();
  $("master").checked = status ? status.enabled : Solace.isEnabledForHost(SETTINGS, HOST);
  if (status && status.tts) updateTtsButtons(status.tts);
  if (status && status.captions) {
    const c = status.captions;
    $("capInfo").textContent = c.videos
      ? `${c.captioned}/${c.videos} track${c.videos > 1 ? "s" : ""}` : "no video";
  }
  // hide AI tools if on-device AI isn't available
  const aiOK = status && status.ai && status.ai.any;
  if (!aiOK) {
    document.querySelectorAll(".tool.ai").forEach((b) => (b.style.display = "none"));
    $("aiNote").hidden = false;
  }
}

function reflectReading() {
  $("font").value = SETTINGS.font;
  $("lineHeight").value = SETTINGS.lineHeight;
  $("lhVal").textContent = (+SETTINGS.lineHeight).toFixed(1);
  $("letterSpacing").value = SETTINGS.letterSpacing;
  $("lsVal").textContent = SETTINGS.letterSpacing + "px";
  $("ruler").checked = SETTINGS.ruler;
  $("reduceMotion").checked = SETTINGS.reduceMotion;
  $("dictionary").checked = SETTINGS.dictionary;
  $("captions").checked = SETTINGS.captionsEnhance;
  $("rate").value = SETTINGS.ttsRate;
  $("rateVal").textContent = (+SETTINGS.ttsRate).toFixed(2) + "\u00d7";
  document.querySelectorAll(".chip").forEach((c) =>
    c.setAttribute("aria-pressed", String(c.dataset.tint === SETTINGS.tint)));
}

function updateTtsButtons(state) {
  ttsState = state;
  $("play").textContent = state === "idle" ? "\u25b6 Read" : "\u25b6 Reading…";
}

async function save(patch) {
  Object.assign(SETTINGS, patch);
  await Solace.setSettings(patch); // content auto-applies via storage.onChanged
}

/* master toggle — storage-first, so it always "takes" */
$("master").addEventListener("change", async () => {
  const want = $("master").checked;
  await Solace.setHostEnabled(HOST, want);
  await send("apply");
});

$("font").addEventListener("change", (e) => save({ font: e.target.value }));
$("lineHeight").addEventListener("input", (e) => {
  $("lhVal").textContent = (+e.target.value).toFixed(1); save({ lineHeight: +e.target.value });
});
$("letterSpacing").addEventListener("input", (e) => {
  $("lsVal").textContent = e.target.value + "px"; save({ letterSpacing: +e.target.value });
});
$("ruler").addEventListener("change", (e) => save({ ruler: e.target.checked }));
$("reduceMotion").addEventListener("change", (e) => save({ reduceMotion: e.target.checked }));
$("dictionary").addEventListener("change", (e) => save({ dictionary: e.target.checked }));
$("captions").addEventListener("change", (e) => save({ captionsEnhance: e.target.checked }));

document.querySelectorAll(".chip").forEach((chip) =>
  chip.addEventListener("click", () => {
    save({ tint: chip.dataset.tint });
    document.querySelectorAll(".chip").forEach((c) =>
      c.setAttribute("aria-pressed", String(c === chip)));
  }));

$("rate").addEventListener("input", (e) => {
  $("rateVal").textContent = (+e.target.value).toFixed(2) + "\u00d7";
  save({ ttsRate: +e.target.value });
});

$("play").addEventListener("click", async () => {
  if (ttsState === "idle") await send("tts-play"); else await send("tts-toggle");
  window.close(); // let the on-page player take over
});
$("stop").addEventListener("click", async () => { await send("tts-stop"); updateTtsButtons("idle"); });

// tools — fire the action, then close so the on-page panel/player is visible
function tool(id, type) {
  $(id).addEventListener("click", async () => { await send(type); window.close(); });
}
tool("reader", "reader-mode");
tool("summarize", "ai-summarize");
tool("simplify", "ai-simplify");
tool("translate", "ai-translate");
tool("describe", "ai-describe-image");

$("openOptions").addEventListener("click", () => chrome.runtime.openOptionsPage());

chrome.runtime.onMessage.addListener((msg) => {
  if (msg && msg.type === "tts-state") updateTtsButtons(msg.status);
});

init();
