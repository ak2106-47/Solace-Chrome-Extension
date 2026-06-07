# Privacy Policy — Solace

_Last updated: 2026_

Solace is built to be private by default. It has no accounts, no analytics, no
trackers, and no servers of its own.

## What Solace stores
- Your settings and saved profiles, kept in Chrome's `storage.sync` so they can
  follow your signed-in Chrome. This includes per-site on/off choices.
- That's all. Solace keeps no history of the pages you visit or the text you read.

## What stays on your device
- All reading/styling changes are applied locally in your browser.
- Read-aloud with the built-in/local system voices is processed on your device.
- The on-device AI features (summarize, simplify, translate, describe image) run
  locally using Chrome's built-in AI (Gemini Nano). The page text and images
  used by these features are processed on your device and are not sent to Solace
  or to any third party by the extension.

## The exceptions (only if you turn them on)
- Chrome offers some high-quality **network** voices. If you choose one of those
  voices, Chrome streams the text being read to Google's servers to generate the
  audio. This is a Chrome/Google feature, not Solace's, and it only happens for
  those specific voices. Built-in/local voices avoid this entirely.
- The **dictionary** feature (off by default) looks words up over the internet
  using the free dictionaryapi.dev service. When it's on, the single word you
  select is sent to that service to fetch a definition. No other page content is
  sent, and nothing is sent when the feature is off.

## Permissions and why
- `storage` — save your settings and profiles.
- `activeTab` / `scripting` — apply your reading settings and run features on the
  page you're viewing, and (re)inject Solace's scripts so toggling works reliably.
- `host_permissions: <all_urls>` — so Solace can work on the sites you visit. It
  acts only on the tab you use it on; it does not collect or transmit page data.
- `host_permissions: api.dictionaryapi.dev` — used only by the optional dictionary
  feature to fetch a definition for a word you select.

## Data sharing
Solace does not sell, share, or transmit your data. There is no third-party data
collection in the extension.

## Contact
Questions about privacy can be directed to the developer via the Chrome Web Store
listing.
