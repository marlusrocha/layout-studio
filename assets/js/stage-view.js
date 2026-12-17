// Renderização do palco (nós) e das sobreposições (grade, seleção, guias ancoradas e cotas).
import { LOGICAL_WIDTH, LOGICAL_HEIGHT, clamp } from "./model.js";
import { isTextType } from "./layout.js";
import { fontStack } from "./measure.js";
import { ICON_PATHS } from "./icons.js";
import { fmtInt } from "./format.js";

const SVG_NS = "http://www.w3.org/2000/svg";

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
  return el;
}

function buildIconSvg(name, size, className = "node-icon") {
  const d = ICON_PATHS[name] || ICON_PATHS.star;
  const svg = svgEl("svg", { viewBox: "0 -960 960 960", class: className, "aria-hidden": "true" });
  svg.style.width = `${size}px`;
  svg.style.height = `${size}px`;
  svg.style.display = "block";
  svg.style.flex = "none";
  svg.style.fill = "currentColor";
  svg.append(svgEl("path", { d }));
  return svg;
}

export function renderStageView(ctx) {
  const { stage, project, resolved, selectedId, preview, childrenOf, onNodePointerDown } = ctx;
  stage.replaceChildren();
  stage.style.backgroundColor = project.canvas.background;

  function createNodeElement(node, parentRes) {
    const res = resolved.get(node.id);
    if (!res) return null;
    const st = node.style;
    const el = document.createElement("div");
    el.className = `node type-${node.type}${node.id === selectedId ? " selected" : ""}${node.locked ? " locked" : ""}`;
    el.dataset.id = node.id;
    if (!node.visible) el.hidden = true;

    // O bloco de contenção absoluto é a padding-box do pai; filhos são posicionados
    // a partir da área útil (padding + posição relativa já resolvida).
    let left = res.x;
    let top = res.y;
    if (parentRes) {
      const parentPad = Math.max(0, Number(parentRes.node.style?.padding) || 0);
      left = parentPad + res.relX;
      top = parentPad + res.relY;
    }

    Object.assign(el.style, {
      left: `${left}px`,
      top: `${top}px`,
      width: `${res.w}px`,
      height: `${res.h}px`,
      opacity: String(clamp(Number(st.opacity) || 0, 0, 100) / 100),
      background: st.background,
      color: st.color,
      borderRadius: `${Number(st.radius) || 0}px`,
      border: `${Number(st.border?.width) || 0}px ${st.border?.style || "solid"} ${st.border?.color || "#ffffffff"}`
    });

    const content = document.createElement("div");
    content.className = "node-content";
    Object.assign(content.style, {
      left: "0", top: "0", right: "0", bottom: "0",
      padding: `${Math.max(0, Number(st.padding) || 0)}px`
    });

    if (isTextType(node.type)) {
      const span = document.createElement("span");
      span.className = "text-block";
      span.textContent = String(node.props?.text ?? "");
      const fontSize = res.fontSize;
      const leading = Number(st.text?.leading) > 0 ? Number(st.text.leading) : 1.2;
      const wrap = st.text?.wrap || "auto";
      const overflow = st.text?.overflow || "clip";
      const tracking = Number(st.text?.tracking) || 0;

      Object.assign(span.style, {
        fontFamily: fontStack(st.font?.family),
        fontSize: `${fontSize}px`,
        fontWeight: String(st.font?.weight || "400"),
        fontStyle: st.font?.style === "italic" ? "italic" : "normal",
        lineHeight: String(leading),
        letterSpacing: `${tracking}px`,
        textTransform: st.text?.transform || "none",
        textDecoration: st.text?.decoration === "none" ? "none" : (st.text?.decoration || "none"),
        textAlign: ["left", "center", "right"].includes(st.text?.align) ? st.text.align : "center",
        whiteSpace: wrap === "auto" ? "pre-wrap" : "pre",
        overflowWrap: wrap === "auto" ? "anywhere" : "normal",
        wordBreak: "normal"
      });
      content.style.justifyContent = ({ top: "flex-start", center: "center", bottom: "flex-end" })[st.text?.vertical] || "center";
      content.style.alignItems = "stretch";

      if (overflow === "scroll") {
        span.classList.add("text-scroll");
        span.style.overflow = "auto";
      } else if (overflow === "ellipsis") {
        if (wrap === "none") {
          span.style.whiteSpace = "nowrap";
          span.style.overflow = "hidden";
          span.style.textOverflow = "ellipsis";
        } else {
          const lineH = Math.max(1, fontSize * leading);
          const lines = Math.max(1, Math.floor((res.contentH + 0.25) / lineH));
          span.classList.add("clamp");
          span.style.display = "-webkit-box";
          span.style.webkitBoxOrient = "vertical";
          span.style.webkitLineClamp = String(lines);
          span.style.overflow = "hidden";
          span.style.textOverflow = "ellipsis";
        }
      } else {
        span.style.overflow = "hidden";
      }
      content.append(span);
    } else if (node.type === "icon") {
      content.style.justifyContent = "center";
      content.style.alignItems = "center";
      content.append(buildIconSvg(node.props?.icon || "star", Math.max(1, res.fontSize)));
    } else if (node.type === "image") {
      content.style.justifyContent = "center";
      content.style.alignItems = "center";
      if (node.props?.src) {
        const img = document.createElement("img");
        img.src = node.props.src;
        img.alt = node.name || "Imagem";
        img.draggable = false;
        img.style.objectFit = ["cover", "contain", "fill"].includes(node.props.fit) ? node.props.fit : "cover";
        content.append(img);
      } else {
        const placeholder = buildIconSvg("image", clamp(Math.min(res.w, res.h) * 0.45, 16, 72));
        placeholder.style.opacity = ".55";
        content.append(placeholder);
      }
    } else {
      content.style.justifyContent = "center";
      content.style.alignItems = "center";
    }

    el.append(content);
    for (const child of childrenOf(node.id)) {
      const childEl = createNodeElement(child, res);
      if (childEl) el.append(childEl);
    }
    el.addEventListener("pointerdown", onNodePointerDown);
    return el;
  }

  for (const root of childrenOf(null)) {
    const el = createNodeElement(root, null);
    if (el) stage.append(el);
  }
}

function appendPill(svg, cx, cy, text, dim, W, H) {
  const width = Math.max(34, text.length * 6.3 + 12);
  const x = clamp(cx, width / 2 + 3, Math.max(width / 2 + 3, W - width / 2 - 3));
  const y = clamp(cy, 10, Math.max(10, H - 10));
  const rect = svgEl("rect", {
    x: x - width / 2, y: y - 8, width, height: 16, rx: 4,
    class: "guide-label-bg"
  });
  const label = svgEl("text", {
    x, y, "text-anchor": "middle", "dominant-baseline": "central",
    class: dim ? "guide-label dim" : "guide-label"
  });
  label.textContent = text;
  svg.append(rect, label);
}

export function renderOverlayView(ctx) {
  const { guides, selectionOverlay, project, resolved, selectedId, scale, grid, preview, onResizePointerDown } = ctx;
  guides.replaceChildren();
  selectionOverlay.replaceChildren();
  if (preview) return;

  const W = LOGICAL_WIDTH * scale;
  const H = LOGICAL_HEIGHT * scale;

  if (grid) {
    const step = clamp(Math.round(Number(project.canvas.gridSize) || 20), 5, 200);
    const cell = Math.max(2, step * scale);
    const defs = svgEl("defs");
    const pattern = svgEl("pattern", { id: "gridPattern", width: cell, height: cell, patternUnits: "userSpaceOnUse" });
    pattern.append(svgEl("path", { d: `M ${cell} 0 L 0 0 0 ${cell}`, class: "grid-path" }));
    defs.append(pattern);
    guides.append(defs, svgEl("rect", { x: 0, y: 0, width: "100%", height: "100%", fill: "url(#gridPattern)" }));
  }

  const node = project.nodes.find(n => n.id === selectedId);
  const res = node ? resolved.get(node.id) : null;
  if (!node || !res) return;

  const sx = value => value * scale;
  const pc = res.parentContent;
  const pL = sx(pc.x), pT = sx(pc.y), pR = sx(pc.x + pc.w), pB = sx(pc.y + pc.h);
  const ax = sx(res.anchorX), ay = sx(res.anchorY);

  guides.append(svgEl("rect", { x: pL, y: pT, width: pR - pL, height: pB - pT, class: "guide-parent" }));
  guides.append(svgEl("line", { x1: ax, y1: pT, x2: ax, y2: pB, class: "guide-line" }));
  guides.append(svgEl("line", { x1: pL, y1: ay, x2: pR, y2: ay, class: "guide-line" }));

  // Cotas: distância do canto de origem da área útil do pai até a âncora.
  const tick = 4;
  if (ax - pL > 0.5) {
    guides.append(svgEl("line", { x1: pL, y1: ay, x2: ax, y2: ay, class: "guide-cota" }));
    guides.append(svgEl("line", { x1: pL, y1: ay - tick, x2: pL, y2: ay + tick, class: "guide-cota" }));
    guides.append(svgEl("line", { x1: ax, y1: ay - tick, x2: ax, y2: ay + tick, class: "guide-cota" }));
  }
  if (ay - pT > 0.5) {
    guides.append(svgEl("line", { x1: ax, y1: pT, x2: ax, y2: ay, class: "guide-cota" }));
    guides.append(svgEl("line", { x1: ax - tick, y1: pT, x2: ax + tick, y2: pT, class: "guide-cota" }));
    guides.append(svgEl("line", { x1: ax - tick, y1: ay, x2: ax + tick, y2: ay, class: "guide-cota" }));
  }
  guides.append(svgEl("circle", { cx: ax, cy: ay, r: 3.5, class: "guide-anchor" }));

  const xText = `X ${fmtInt(res.anchorRelX)}`;
  const yText = `Y ${fmtInt(res.anchorRelY)}`;
  const xLabelY = ay - 14 >= 12 ? ay - 14 : ay + 14;
  appendPill(guides, (pL + ax) / 2, xLabelY, xText, true, W, H);

  const yLabelWidth = Math.max(34, yText.length * 6.3 + 12);
  let yLabelX = ax + 8 + yLabelWidth / 2;
  if (yLabelX + yLabelWidth / 2 > W - 3) yLabelX = ax - 8 - yLabelWidth / 2;
  appendPill(guides, yLabelX, (pT + ay) / 2, yText, true, W, H);

  // Caixa de seleção e alça de redimensionamento em pixels de tela (não escalam com o zoom).
  const box = document.createElement("div");
  box.className = "selection-box";
  Object.assign(box.style, {
    left: `${sx(res.x)}px`, top: `${sx(res.y)}px`,
    width: `${sx(res.w)}px`, height: `${sx(res.h)}px`
  });
  selectionOverlay.append(box);

  if (!node.locked) {
    const handle = document.createElement("button");
    handle.type = "button";
    handle.className = "resize-handle";
    handle.dataset.resize = node.id;
    handle.setAttribute("aria-label", "Redimensionar elemento");
    handle.title = "Redimensionar";
    handle.style.left = `${clamp(sx(res.x + res.w) - 17, 17, Math.max(17, W - 17))}px`;
    handle.style.top = `${clamp(sx(res.y + res.h) - 17, 17, Math.max(17, H - 17))}px`;
    handle.addEventListener("pointerdown", onResizePointerDown);
    selectionOverlay.append(handle);
  }
}
