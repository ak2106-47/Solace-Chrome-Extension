/* content/ai.js
 * Thin wrapper over Chrome's built-in, on-device AI (Gemini Nano):
 * Summarizer, Translator, Language Detector, Rewriter, and the multimodal
 * Prompt API. All free, keyless, on-device. Everything feature-detects and
 * throws friendly errors so the UI can degrade gracefully when unsupported.
 */
(function () {
  const Solace = (window.Solace = window.Solace || {});

  const has = (name) => {
    try {
      return name in self;
    } catch (e) {
      return false;
    }
  };

  function support() {
    return {
      summarizer: has("Summarizer"),
      translator: has("Translator"),
      detector: has("LanguageDetector"),
      rewriter: has("Rewriter"),
      prompt: has("LanguageModel"),
      any:
        has("Summarizer") ||
        has("Translator") ||
        has("Rewriter") ||
        has("LanguageModel")
    };
  }

  // Resolve an API to a usable instance, kicking off + reporting model download.
  async function ready(Api, createOpts, availOpts, onProgress) {
    if (typeof Api === "undefined" || !Api) throw new Error("UNSUPPORTED");
    let status = "unavailable";
    try {
      status = await Api.availability(availOpts || undefined);
    } catch (e) {
      // some builds expose create() without availability(); try anyway
      status = "downloadable";
    }
    if (status === "unavailable") throw new Error("UNSUPPORTED");

    const opts = Object.assign({}, createOpts);
    if (status === "downloadable" || status === "downloading") {
      opts.monitor = (m) => {
        m.addEventListener("downloadprogress", (e) => {
          if (onProgress) onProgress(Math.round((e.loaded || 0) * 100));
        });
      };
    }
    return Api.create(opts);
  }

  const friendly = (e) =>
    e && e.message === "UNSUPPORTED"
      ? new Error(
          "On-device AI isn't available here. It needs Chrome on a supported desktop with enough memory and disk, and a one-time model download."
        )
      : e || new Error("The AI request failed.");

  Solace.ai = {
    support,

    summarize: async function (text, opts = {}) {
      try {
        const s = await ready(
          self.Summarizer,
          {
            type: opts.format === "tldr" ? "tldr" : opts.format === "teaser" ? "teaser" : "key-points",
            format: "plain-text",
            length: opts.length || "medium",
            sharedContext: "A web article the reader wants understood quickly."
          },
          undefined,
          opts.onProgress
        );
        return await s.summarize(text);
      } catch (e) {
        throw friendly(e);
      }
    },

    simplify: async function (text, opts = {}) {
      // Prefer the Prompt API for controllable plain-language rewriting.
      try {
        if (has("LanguageModel")) {
          const session = await ready(self.LanguageModel, {}, undefined, opts.onProgress);
          const out = await session.prompt(
            "Rewrite the following text in clear, plain language at about a " +
              "6th-grade reading level. Keep all the meaning. Return only the " +
              "rewritten text:\n\n" +
              text
          );
          return out;
        }
        if (has("Rewriter")) {
          const r = await ready(
            self.Rewriter,
            {
              sharedContext: "Rewrite in simple, plain language for easy reading.",
              tone: "as-is",
              length: "as-is",
              format: "plain-text"
            },
            undefined,
            opts.onProgress
          );
          return await r.rewrite(text);
        }
        throw new Error("UNSUPPORTED");
      } catch (e) {
        throw friendly(e);
      }
    },

    detectLanguage: async function (text) {
      try {
        if (!has("LanguageDetector")) return null;
        const d = await self.LanguageDetector.create();
        const res = await d.detect(text);
        return res && res.length ? res[0].detectedLanguage : null;
      } catch (e) {
        return null;
      }
    },

    translate: async function (text, opts = {}) {
      try {
        const source = (await this.detectLanguage(text)) || "en";
        const target = opts.to || "es";
        if (source === target) return text;
        const t = await ready(
          self.Translator,
          { sourceLanguage: source, targetLanguage: target },
          { sourceLanguage: source, targetLanguage: target },
          opts.onProgress
        );
        return await t.translate(text);
      } catch (e) {
        throw friendly(e);
      }
    },

    describeImage: async function (imgEl, opts = {}) {
      try {
        if (!has("LanguageModel")) throw new Error("UNSUPPORTED");
        const session = await ready(
          self.LanguageModel,
          { expectedInputs: [{ type: "image" }] },
          undefined,
          opts.onProgress
        );
        // fetch the image as a blob so it can be passed to the model
        const resp = await fetch(imgEl.currentSrc || imgEl.src);
        const blob = await resp.blob();
        const out = await session.prompt([
          {
            role: "user",
            content: [
              { type: "text", value: "Describe this image in one or two clear sentences for someone who can't see it." },
              { type: "image", value: blob }
            ]
          }
        ]);
        return out;
      } catch (e) {
        throw friendly(e);
      }
    }
  };
})();
