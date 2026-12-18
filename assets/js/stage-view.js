// Renderização do palco (nós) e das sobreposições (grade, seleção, guias ancoradas e cotas).
import { LOGICAL_WIDTH, LOGICAL_HEIGHT, clamp } from "./model.js?v=40";
import { isTextType } from "./layout.js?v=40";
import { fontStack } from "./measure.js?v=40";
import { ICON_PATHS } from "./icons.js?v=40";
import { fmtInt } from "./format.js?v=40";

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

// Estilo efetivo: base do nó + sobrescritas do estado simulado no palco.
function effectiveStyle(node, activeState) {
  const st = node.style || {};
  const ov = activeState || null;
  const border = { ...(st.border || { width: 0, color: "#ffffffff", style: "solid" }) };
  if (ov && ov.border && typeof ov.border === "object") Object.assign(border, ov.border);
  const baseShadow = Math.max(0, Number(st.effects?.shadow?.blur) || 0);
  return {
    background: ov?.background ?? st.background,
    color: ov?.color ?? st.color,
    opacity: ov?.opacity ?? st.opacity,
    radius: ov?.radius ?? st.radius,
    border,
    scale: ov?.scale ?? 1,
    shadow: ov?.shadow != null ? Math.max(0, Number(ov.shadow) || 0) : baseShadow,
    shadowColor: ov?.shadow != null ? "#00000066" : (st.effects?.shadow?.color || "#00000066")
  };
}

export function renderStageView(ctx) {
  const { stage, project, resolved, selectedId, previewState, previewNodeId, preview, childrenOf, onNodePointerDown } = ctx;
  stage.replaceChildren();
  stage.style.backgroundColor = project.canvas.background;

  function createNodeElement(node, parentRes) {
    const res = resolved.get(node.id);
    if (!res) return null;
    const st = node.style;
    // Estado simulado no palco: só o nó em edição recebe as sobrescritas visuais.
    const activeState = node.id === previewNodeId && previewState ? node.states?.[previewState] : null;
    const eff = effectiveStyle(node, activeState);
    const el = document.createElement("div");
    el.className = `node type-${node.type}${node.id === selectedId ? " selected" : ""}${node.locked ? " locked" : ""}${activeState ? ` state-${previewState}` : ""}`;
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
      opacity: String(clamp(Number(eff.opacity) || 0, 0, 100) / 100),
      background: eff.background,
      color: eff.color,
      borderRadius: `${Number(eff.radius) || 0}px`,
      border: `${Number(eff.border?.width) || 0}px ${eff.border?.style || "solid"} ${eff.border?.color || "#ffffffff"}`,
      transform: eff.scale !== 1 ? `scale(${eff.scale})` : "none",
      transformOrigin: "50% 50%"
    });
    if (eff.shadow > 0) {
      el.style.boxShadow = `0 ${Math.max(1, Math.round(eff.shadow / 2))}px ${eff.shadow}px ${eff.shadowColor}`;
    }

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
    } else if (node.type === "checkbox" || node.type === "radio") {
      const isCheck = node.type === "checkbox";
      const size = Math.max(16, Math.round(res.fontSize * 1.25));
      const gap = Math.max(6, Math.round(res.fontSize * 0.4));
      const color = eff.color;
      const control = document.createElement("span");
      control.className = `node-control ${isCheck ? "check" : "radio"}`;
      const borderW = Math.max(1, Math.round(size * 0.11));
      Object.assign(control.style, {
        width: `${size}px`,
        height: `${size}px`,
        flex: "none",
        borderRadius: isCheck ? `${Math.max(2, Math.round(size * 0.2))}px` : "50%",
        border: `${borderW}px solid ${color}`
      });
      if (node.props?.checked) {
        control.classList.add("checked");
        control.style.background = color;
        if (isCheck) {
          const mark = svgEl("svg", { viewBox: "0 0 24 24", class: "node-check" });
          mark.append(svgEl("path", {
            d: "M5 12.5l4.5 4.5L19 7.5", fill: "none",
            stroke: "#fff", "stroke-width": "3.2",
            "stroke-linecap": "round", "stroke-linejoin": "round"
          }));
          control.append(mark);
        }
      }
      const label = document.createElement("span");
      label.className = "text-block label-block";
      label.textContent = String(node.props?.text ?? "");
      const leading = Number(st.text?.leading) > 0 ? Number(st.text.leading) : 1.2;
      Object.assign(label.style, {
        fontFamily: fontStack(st.font?.family),
        fontSize: `${res.fontSize}px`,
        fontWeight: String(st.font?.weight || "400"),
        fontStyle: st.font?.style === "italic" ? "italic" : "normal",
        lineHeight: String(leading),
        letterSpacing: `${Number(st.text?.tracking) || 0}px`,
        textTransform: st.text?.transform || "none",
        textDecoration: st.text?.decoration === "none" ? "none" : (st.text?.decoration || "none"),
        whiteSpace: "pre",
        overflow: "hidden"
      });
      content.style.flexDirection = "row";
      content.style.alignItems = "center";
      content.style.justifyContent = (st.text?.align === "center" ? "center" : st.text?.align === "right" ? "flex-end" : "flex-start");
      content.style.gap = `${gap}px`;
      content.append(control, label);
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

function pillWidth(text) {
  return Math.max(34, text.length * 6.3 + 12);
}

function appendPill(svg, cx, cy, text, dim, W, H) {
  const width = pillWidth(text);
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
  const { guides, selectionOverlay, project, resolved, selectedId, scale, grid, preview } = ctx;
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
  guides.append(svgEl("circle", { cx: ax, cy: ay, r: 2.2, class: "guide-anchor" }));

  // Rótulos das cotas ficam fora da caixa selecionada (e um do outro) para não cobrir o conteúdo.
  const boxScreen = {
    l: sx(res.x), t: sx(res.y),
    r: sx(res.x + res.w), b: sx(res.y + res.h)
  };
  const halfH = 8;
  const gap = 5;
  const clampX = (cx, width) => clamp(cx, width / 2 + 3, Math.max(width / 2 + 3, W - width / 2 - 3));
  const clampY = cy => clamp(cy, 11, Math.max(11, H - 11));
  const placed = [];
  const fits = (cx, cy, width) => {
    const l = cx - width / 2, r = cx + width / 2, t = cy - halfH, b = cy + halfH;
    if (l < 3 || r > W - 3 || t < 3 || b > H - 3) return false;
    if (r > boxScreen.l - 2 && l < boxScreen.r + 2 && b > boxScreen.t - 2 && t < boxScreen.b + 2) return false;
    return placed.every(o => r <= o.l - 2 || l >= o.r + 2 || b <= o.t - 2 || t >= o.b + 2);
  };
  const placeLabel = (text, candidates) => {
    const width = pillWidth(text);
    let pick = candidates.find(([cx, cy]) => fits(cx, cy, width));
    if (!pick) {
      const [cx, cy] = candidates[0];
      pick = [clampX(cx, width), clampY(cy)];
    }
    const [cx, cy] = pick;
    placed.push({ l: cx - width / 2, r: cx + width / 2, t: cy - halfH, b: cy + halfH });
    appendPill(guides, cx, cy, text, true, W, H);
  };

  const aboveY = boxScreen.t - 11;
  const belowY = boxScreen.b + 11;
  const xText = `X ${fmtInt(res.anchorRelX)}`;
  const xWidth = pillWidth(xText);
  const xMid = (pL + ax) / 2;
  const xLeft = clampX(boxScreen.l + xWidth / 2, xWidth);
  const xCandidates = [
    [clampX(xMid, xWidth), aboveY],
    [clampX(xMid, xWidth), belowY],
    [xLeft, aboveY],
    [xLeft, belowY]
  ];
  placeLabel(xText, xCandidates);

  const yText = `Y ${fmtInt(res.anchorRelY)}`;
  const yWidth = pillWidth(yText);
  const yMid = clampY((pT + ay) / 2);
  const edge = 3;
  const yCandidates = [
    [boxScreen.r + gap + yWidth / 2, yMid],
    [boxScreen.l - gap - yWidth / 2, yMid],
    [clampX(boxScreen.l + yWidth / 2 + edge, yWidth), aboveY],
    [clampX(boxScreen.r - yWidth / 2 - edge, yWidth), aboveY],
    [clampX(boxScreen.l + yWidth / 2 + edge, yWidth), belowY],
    [clampX(boxScreen.r - yWidth / 2 - edge, yWidth), belowY],
    [clampX(pL + yWidth / 2 + edge, yWidth), aboveY],
    [clampX(pR - yWidth / 2 - edge, yWidth), aboveY],
    [clampX(pL + yWidth / 2 + edge, yWidth), belowY],
    [clampX(pR - yWidth / 2 - edge, yWidth), belowY]
  ];
  placeLabel(yText, yCandidates);

  // Caixa de seleção em pixels de tela (não escala com o zoom), sem alça sobre o conteúdo.
  const box = document.createElement("div");
  box.className = "selection-box";
  Object.assign(box.style, {
    left: `${boxScreen.l}px`, top: `${boxScreen.t}px`,
    width: `${sx(res.w)}px`, height: `${sx(res.h)}px`
  });
  selectionOverlay.append(box);
}
