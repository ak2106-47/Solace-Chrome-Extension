/* content/captions.js
 * Surfaces and restyles native video caption tracks (<track kind="captions">).
 * Styling uses ::cue, which only affects native browser caption rendering.
 * Players that draw their own caption DOM (e.g. YouTube) aren't covered here —
 * auto-generating captions for uncaptioned video is a documented stretch goal.
 */
(function () {
  const Solace = (window.Solace = window.Solace || {});
  const CUE_STYLE_ID = "solace-cue-style";

  function hexToRgb(hex) {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || "#ffffff");
    return m
      ? `${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)}`
      : "255,255,255";
  }

  function writeCueStyle(s) {
    let style = document.getElementById(CUE_STYLE_ID);
    if (!s.captionsEnhance) {
      if (style) style.remove();
      return;
    }
    if (!style) {
      style = document.createElement("style");
      style.id = CUE_STYLE_ID;
      (document.head || document.documentElement).appendChild(style);
    }
    const size = (s.captionFont || 120) / 100;
    const bg = `rgba(0,0,0,${s.captionBgOpacity})`;
    style.textContent = `
video::cue{
  font-size:${size}em;
  color:${s.captionColor || "#fff"};
  background:${bg};
  line-height:1.4;
  font-family:${s.font === "opendyslexic" ? '"Solace OpenDyslexic",' : ""}system-ui,sans-serif;
}`;
  }

  function showTracks() {
    document.querySelectorAll("video").forEach((v) => {
      const tracks = v.textTracks || [];
      let hasCaption = false;
      for (const t of tracks) {
        if (t.kind === "captions" || t.kind === "subtitles") {
          hasCaption = true;
          t.mode = "showing";
        }
      }
      v.dataset.solaceCaptioned = hasCaption ? "1" : "0";
    });
  }

  Solace.captions = {
    apply: function (settings) {
      writeCueStyle(settings);
      if (settings.captionsEnhance) {
        showTracks();
        // re-check when new videos load
        if (!this._obs) {
          this._obs = new MutationObserver(() => showTracks());
          this._obs.observe(document.documentElement, {
            childList: true,
            subtree: true
          });
        }
      } else if (this._obs) {
        this._obs.disconnect();
        this._obs = null;
      }
    },

    // does the current page expose any native caption track?
    report: function () {
      let captioned = 0,
        videos = 0;
      document.querySelectorAll("video").forEach((v) => {
        videos++;
        for (const t of v.textTracks || []) {
          if (t.kind === "captions" || t.kind === "subtitles") captioned++;
        }
      });
      return { videos, captioned };
    }
  };
})();
