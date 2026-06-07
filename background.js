/* background.js — MV3 service worker */

const COMMAND_MAP = {
  "toggle-styling": "toggle-styling",
  "read-aloud": "tts-toggle",
  "stop-reading": "tts-stop",
  "reader-mode": "reader-mode",
  "summarize": "ai-summarize"
};

chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !tab.id) return;
  const type = COMMAND_MAP[command];
  if (!type) return;
  try {
    await chrome.tabs.sendMessage(tab.id, { type });
  } catch (e) {
    // content script not present (chrome:// or store pages) — ignore
  }
});

// Dictionary lookup. Done here (not in the content script) so it isn't blocked
// by a page's Content-Security-Policy and uses the extension's host permission.
async function defineWord(word) {
  const url =
    "https://api.dictionaryapi.dev/api/v2/entries/en/" + encodeURIComponent(word);
  const resp = await fetch(url);
  if (!resp.ok) return { ok: false, error: "No definition found." };
  const json = await resp.json();
  const entry = Array.isArray(json) ? json[0] : null;
  if (!entry) return { ok: false, error: "No definition found." };
  const phonetic =
    entry.phonetic ||
    (entry.phonetics || []).map((p) => p.text).find(Boolean) ||
    "";
  const meanings = [];
  (entry.meanings || []).forEach((m) => {
    const def = (m.definitions || [])[0];
    if (def && def.definition) {
      meanings.push({ partOfSpeech: m.partOfSpeech || "", definition: def.definition });
    }
  });
  return { ok: true, data: { word: entry.word || word, phonetic, meanings: meanings.slice(0, 3) } };
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === "define" && msg.word) {
    defineWord(msg.word)
      .then(sendResponse)
      .catch(() => sendResponse({ ok: false, error: "Lookup failed." }));
    return true; // async response
  }
});

chrome.runtime.onInstalled.addListener((details) => {
  if (details.reason === "install") chrome.runtime.openOptionsPage();
});
