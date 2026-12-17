// Medidor de texto baseado no DOM. Usa as mesmas fontes e regras do palco,
// para que wrap/altura reflitam o tamanho real do texto.
const FONT_FACES = {
  roboto: { css: "Roboto", weights: "100 900" },
  "roboto-condensed": { css: "Roboto Condensed", weights: "100 900" },
  montserrat: { css: "Montserrat", weights: "100 900" },
  inter: { css: "Inter", weights: "100 900" }
};

export const FONT_STACKS = {
  roboto: '"Roboto", sans-serif',
  "roboto-condensed": '"Roboto Condensed", sans-serif',
  montserrat: '"Montserrat", sans-serif',
  inter: '"Inter", sans-serif',
  "sans-serif": 'system-ui, -apple-system, "Segoe UI", sans-serif'
};

export function fontStack(token) {
  return FONT_STACKS[token] || FONT_STACKS.roboto;
}

export async function ensureFonts(doc = document) {
  if (!doc.fonts?.load) return;
  const jobs = [];
  for (const face of Object.values(FONT_FACES)) {
    for (const weight of [400, 500, 600, 700]) {
      jobs.push(doc.fonts.load(`${weight} 24px "${face.css}"`, "Layout 0123").catch(() => []));
    }
  }
  await Promise.all(jobs);
  try { await doc.fonts.ready; } catch { /* fonte local indisponível: usa fallback */ }
}

export function createDomMeasurer(doc = document) {
  const host = doc.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.style.cssText = "position:fixed;left:-100000px;top:0;width:1px;height:1px;overflow:hidden;visibility:hidden;pointer-events:none;contain:layout style;z-index:-1;";
  doc.body.append(host);

  function measure(node, maxWidth, fontSize) {
    const st = node.style || {};
    const font = st.font || {};
    const text = st.text || {};
    const autoWrap = (text.wrap || "auto") === "auto";
    const constrained = maxWidth != null;
    const size = Math.max(0, Number(fontSize) || 0);
    const leading = Number(text.leading) > 0 ? Number(text.leading) : 1.2;

    const span = doc.createElement("span");
    const css = {
      margin: "0",
      padding: "0",
      border: "0",
      position: "absolute",
      left: "0",
      top: "0",
      boxSizing: "content-box",
      whiteSpace: "pre",
      overflowWrap: "normal",
      wordBreak: "normal",
      fontFamily: fontStack(font.family),
      fontSize: `${size}px`,
      fontWeight: String(font.weight || "400"),
      fontStyle: font.style === "italic" ? "italic" : "normal",
      lineHeight: String(leading),
      letterSpacing: `${Number(text.tracking) || 0}px`,
      textTransform: text.transform || "none",
      fontKerning: "normal",
      fontVariantLigatures: "normal"
    };

    if (constrained && autoWrap) {
      // Bloco com a largura disponível: o navegador quebra as linhas e informa a altura real.
      css.display = "block";
      css.width = `${Math.max(1, maxWidth)}px`;
      css.whiteSpace = "pre-wrap";
      css.overflowWrap = "anywhere";
    } else if (constrained) {
      // Sem quebra automática: a largura natural é preservada para o ajuste de fonte.
      css.display = "inline-block";
      css.width = "auto";
    } else {
      // Largura natural: uma linha por parágrafo, sem quebra automática.
      css.display = "inline-block";
      css.width = "max-content";
    }

    Object.assign(span.style, css);
    span.textContent = String(node.props?.text ?? "");
    host.append(span);
    const rect = span.getBoundingClientRect();
    const result = { w: Math.max(0, rect.width), h: Math.max(0, rect.height) };
    span.remove();
    return result;
  }

  return {
    measure,
    dispose() { host.remove(); }
  };
}
