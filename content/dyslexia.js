/* content/dyslexia.js
 * Applies reading-comfort styling to the current page: font, spacing,
 * line height, line width, page zoom, colour tint overlay, reading ruler.
 * Everything is reversible — toggling off removes all injected nodes.
 */
(function () {
  const Solace = (window.Solace = window.Solace || {});

  const STYLE_ID = "solace-style";
  const TINT_ID = "solace-tint";
  const RULER_TOP_ID = "solace-ruler-top";
  const RULER_BOT_ID = "solace-ruler-bottom";

  const FONT_STACKS = {
    default: "", // leave the site's own fonts alone
    opendyslexic: '"Solace OpenDyslexic", "OpenDyslexic", sans-serif',
    lexend: '"Solace Lexend", "Lexend", sans-serif',
    verdana: "Verdana, Geneva, sans-serif",
    tahoma: "Tahoma, Geneva, sans-serif",
    comic: '"Comic Sans MS", "Comic Sans", cursive',
    arial: "Arial, Helvetica, sans-serif"
  };

  const TINTS = {
    none: null,
    cream: "255, 247, 224",
    peach: "255, 233, 214",
    rose: "255, 224, 230",
    mint: "222, 245, 230",
    sky: "218, 236, 250",
    grey: "210, 210, 210",
    dark: "0, 0, 0"
  };

  // Selector that excludes elements likely to be icon fonts, so we don't
  // turn Font Awesome / Material Icons into garbage when overriding fonts.
  const ICON_EXCLUDE =
    ':not([class*="icon"]):not([class*="Icon"]):not([class*="fa-"])' +
    ':not(.fa):not(.fas):not(.far):not(.fab):not(.material-icons)' +
    ':not(.material-icons-outlined):not([class*="glyphicon"])' +
    ':not([class*="vjs-icon"]):not(i[class])';

  function ensureEl(id, tag, parent) {
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement(tag);
      el.id = id;
      (parent || document.documentElement).appendChild(el);
    }
    return el;
  }

  function buildCSS(s) {
    const root = "html.solace-on";
    const css = [];

    // @font-face for bundled fonts (resolved to extension URLs at runtime)
    try {
      const u = (p) => chrome.runtime.getURL("fonts/" + p);
      css.push(`
@font-face{font-family:"Solace OpenDyslexic";src:url("${u("OpenDyslexic-Regular.woff2")}") format("woff2");font-weight:400;font-style:normal;font-display:swap;}
@font-face{font-family:"Solace OpenDyslexic";src:url("${u("OpenDyslexic-Bold.woff2")}") format("woff2");font-weight:700;font-style:normal;font-display:swap;}
@font-face{font-family:"Solace OpenDyslexic";src:url("${u("OpenDyslexic-Italic.woff2")}") format("woff2");font-weight:400;font-style:italic;font-display:swap;}
@font-face{font-family:"Solace Lexend";src:url("${u("Lexend-Regular.woff2")}") format("woff2");font-weight:400;font-style:normal;font-display:swap;}
@font-face{font-family:"Solace Lexend";src:url("${u("Lexend-Bold.woff2")}") format("woff2");font-weight:700;font-style:normal;font-display:swap;}`);
    } catch (e) {
      /* getURL unavailable (e.g. preview) — skip @font-face */
    }

    // Page zoom
    if (s.zoom && s.zoom !== 100) {
      css.push(`${root}{zoom:${(s.zoom / 100).toFixed(3)};}`);
    }

    // Font override (scoped, icon-safe)
    const stack = FONT_STACKS[s.font];
    if (stack) {
      css.push(
        `${root} body ${ICON_EXCLUDE}{font-family:${stack} !important;}`
      );
    }

    // Spacing + line height on text-bearing elements
    const textSel =
      `${root} p, ${root} li, ${root} a, ${root} span, ${root} td, ${root} th, ` +
      `${root} dd, ${root} dt, ${root} blockquote, ${root} figcaption, ` +
      `${root} h1, ${root} h2, ${root} h3, ${root} h4, ${root} h5, ${root} h6, ` +
      `${root} label, ${root} button, ${root} caption`;
    const decl = [];
    if (s.lineHeight) decl.push(`line-height:${s.lineHeight} !important`);
    if (s.letterSpacing) decl.push(`letter-spacing:${s.letterSpacing}px !important`);
    if (s.wordSpacing) decl.push(`word-spacing:${s.wordSpacing}px !important`);
    if (decl.length) css.push(`${textSel}{${decl.join(";")};}`);

    // Paragraph spacing
    if (s.paragraphSpacing) {
      css.push(
        `${root} p, ${root} li, ${root} blockquote{margin-bottom:${s.paragraphSpacing}em !important;}`
      );
    }

    // Line width (optimal measure) on block text
    if (s.lineWidth && s.lineWidth > 0) {
      css.push(
        `${root} p, ${root} li, ${root} blockquote, ${root} dd{max-width:${s.lineWidth}px !important;}`
      );
    }

    // Currently-read highlight (used by the TTS module)
    // Reduce motion: damp animations, transitions, smooth scroll
    if (s.reduceMotion) {
      css.push(
        `${root} *, ${root} *::before, ${root} *::after{` +
          `animation-duration:0.001s !important;animation-iteration-count:1 !important;` +
          `transition-duration:0.001s !important;scroll-behavior:auto !important;}`
      );
    }

    // Colour-vision assist (approximate): pull confusable hues apart + boost saturation
    if (s.colorBlind && s.colorBlind !== "none") {
      const F = {
        protanopia: "saturate(1.5) hue-rotate(-12deg) contrast(1.04)",
        deuteranopia: "saturate(1.6) hue-rotate(-8deg) contrast(1.05)",
        tritanopia: "saturate(1.5) hue-rotate(18deg) contrast(1.04)"
      };
      if (F[s.colorBlind]) css.push(`${root} body{filter:${F[s.colorBlind]} !important;}`);
    }

    // Currently-read highlight (used by the TTS module)
    css.push(
      `.solace-reading{background:rgba(244,162,89,.35) !important;box-shadow:0 0 0 3px rgba(244,162,89,.35) !important;border-radius:3px;}`
    );
    css.push(`::highlight(solace-word){background:#f4a259;color:#15363b;}`);

    return css.join("\n");
  }

  function applyTint(s) {
    const rgb = TINTS[s.tint];
    if (!rgb) {
      const old = document.getElementById(TINT_ID);
      if (old) old.remove();
      return;
    }
    const el = ensureEl(TINT_ID, "div");
    el.style.cssText = [
      "position:fixed",
      "inset:0",
      "pointer-events:none",
      "z-index:2147483646",
      `background:rgba(${rgb}, ${s.tintOpacity})`,
      s.tint === "dark" ? "mix-blend-mode:normal" : "mix-blend-mode:multiply"
    ].join(";");
  }

  // --- reading ruler (dim everything except a band that follows the cursor) ---
  let rulerBound = false;
  let lastY = window.innerHeight / 2;

  function rulerMove(e) {
    lastY = e.clientY;
    positionRuler();
  }

  function positionRuler() {
    const top = document.getElementById(RULER_TOP_ID);
    const bot = document.getElementById(RULER_BOT_ID);
    if (!top || !bot) return;
    const h = Solace._rulerHeight || 64;
    top.style.height = Math.max(0, lastY - h / 2) + "px";
    bot.style.top = lastY + h / 2 + "px";
  }

  function applyRuler(s) {
    if (s.ruler) {
      Solace._rulerHeight = s.rulerHeight || 64;
      const shade =
        "position:fixed;left:0;right:0;pointer-events:none;z-index:2147483645;" +
        "background:rgba(20,30,35,.45);transition:height .02s linear,top .02s linear;";
      const top = ensureEl(RULER_TOP_ID, "div");
      top.style.cssText = shade + "top:0;";
      const bot = ensureEl(RULER_BOT_ID, "div");
      bot.style.cssText = shade + "bottom:0;height:auto;";
      positionRuler();
      if (!rulerBound) {
        document.addEventListener("mousemove", rulerMove, { passive: true });
        rulerBound = true;
      }
    } else {
      ["solace-ruler-top", "solace-ruler-bottom"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.remove();
      });
      if (rulerBound) {
        document.removeEventListener("mousemove", rulerMove);
        rulerBound = false;
      }
    }
  }

  Solace.applyStyling = function (settings, on) {
    const html = document.documentElement;
    if (!on) {
      html.classList.remove("solace-on");
      ["solace-style", "solace-tint", "solace-ruler-top", "solace-ruler-bottom"].forEach(
        (id) => {
          const el = document.getElementById(id);
          if (el) el.remove();
        }
      );
      if (rulerBound) {
        document.removeEventListener("mousemove", rulerMove);
        rulerBound = false;
      }
      return;
    }
    html.classList.add("solace-on");
    const style = ensureEl(STYLE_ID, "style", document.head || document.documentElement);
    style.textContent = buildCSS(settings);
    applyTint(settings);
    applyRuler(settings);
    // pause autoplaying video when reduce-motion is on
    if (settings.reduceMotion) {
      document.querySelectorAll("video[autoplay]").forEach((v) => {
        try { v.pause(); } catch (e) {}
      });
    }
  };
})();
