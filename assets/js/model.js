// Modelo canônico v3.1: fábrica de nós, normalização, validação e migração v3 -> v3.1.
import { parseColor, rgbaToHex } from "./color.js?v=38";

export const SCHEMA = "layout-studio/v3.1";
export const VERSION = 4;
export const LEGACY_SCHEMA = "layout-studio/v3";
export const LOGICAL_WIDTH = 1920;
export const LOGICAL_HEIGHT = 1080;
export const STORAGE_KEY = "layout-studio-v3-project";
export const BACKUP_KEY = "layout-studio-v3-project-backup";

export const TYPES = ["text", "button", "icon", "image", "container", "player", "checkbox", "radio"];
export const FAMILIES = ["roboto", "roboto-condensed", "montserrat", "inter", "sans-serif"];
export const WEIGHTS = ["400", "500", "600", "700"];
// Tipos que aceitam vínculo de estilo do tema (textStyle).
const TEXT_TYPES = new Set(["text", "button", "checkbox", "radio"]);

// Estados de interação (v3.1): cada estado sobrescreve campos de style e pode
// adicionar scale/shadow. Normalizado por normalizeStates.
export const STATE_KEYS = ["normal", "focused", "pressed", "selected", "disabled"];
export const STATE_LABELS = {
  normal: "Normal", focused: "Foco", pressed: "Pressionado",
  selected: "Selecionado", disabled: "Desabilitado"
};
export const STATE_FIELDS = ["background", "color", "border", "opacity", "scale", "shadow", "radius"];

export function defaultStates() {
  // Começa vazio: um estado sem sobrescritas usa os padrões do elemento.
  return {};
}

export function normalizeStates(raw) {
  if (!raw || typeof raw !== "object") return {};
  const out = {};
  for (const key of STATE_KEYS) {
    const src = raw[key];
    if (!src || typeof src !== "object") continue;
    const state = {};
    if (src.background != null) state.background = normalizeColor(src.background, "#00000000");
    if (src.color != null) state.color = normalizeColor(src.color, "#ffffffff");
    if (src.opacity != null) state.opacity = clamp(Math.round(num(src.opacity, 100) * 100) / 100, 0, 100);
    if (src.scale != null) state.scale = Math.round(clamp(num(src.scale, 1), 0.5, 2) * 100) / 100;
    if (src.shadow != null) state.shadow = Math.round(clamp(num(src.shadow, 0), 0, 100));
    if (src.radius != null) state.radius = clamp(Math.round(num(src.radius, 0)), 0, 999);
    if (src.border && typeof src.border === "object") {
      const border = {};
      if (src.border.width != null) border.width = clamp(Math.round(num(src.border.width, 0)), 0, 100);
      if (src.border.color != null) border.color = normalizeColor(src.border.color, "#ffffffff");
      if (["solid", "dashed", "dotted"].includes(src.border.style)) border.style = src.border.style;
      if (Object.keys(border).length) state.border = border;
    }
    if (Object.keys(state).length) out[key] = state;
  }
  return out;
}

export function normalizeTransition(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.min(5000, Math.max(0, Math.round(n)));
}

// Encostos de 9 pontos usados para posicionar o nó dentro do pai.
export const ANCHORS = {
  tl: [0, 0], tc: [0.5, 0], tr: [1, 0],
  ml: [0, 0.5], c: [0.5, 0.5], mr: [1, 0.5],
  bl: [0, 1], bc: [0.5, 1], br: [1, 1]
};
export const ANCHOR_KEYS = Object.keys(ANCHORS);
export const ANCHOR_LABELS = {
  tl: "↖ Topo esquerda", tc: "↑ Topo centro", tr: "↗ Topo direita",
  ml: "← Meio esquerda", c: "● Centro", mr: "→ Meio direita",
  bl: "↙ Base esquerda", bc: "↓ Base centro", br: "↘ Base direita"
};

export const clone = value => JSON.parse(JSON.stringify(value));
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const uid = () => globalThis.crypto?.randomUUID?.() ||
  ("n-" + Date.now().toString(36) + Math.random().toString(36).slice(2));

function num(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}
function bool(value, fallback) {
  return typeof value === "boolean" ? value : fallback;
}

export function normalizeColor(value, fallback = "#000000ff") {
  const parsed = parseColor(value);
  if (parsed) return rgbaToHex(parsed);
  const fb = parseColor(fallback);
  return fb ? rgbaToHex(fb) : "#000000ff";
}

export function normalizeFamily(value) {
  const s = String(value ?? "").trim().toLowerCase().replace(/\s+/g, "-");
  if (FAMILIES.includes(s)) return s;
  if (s === "roboto-condensed" || s === "robotocondensed") return "roboto-condensed";
  if (s === "system" || s === "system-ui" || s === "sans") return "sans-serif";
  return "roboto";
}

export function defaultTypography() {
  return {
    h1: { family: "roboto", size: 72, weight: "700", leading: 1.15, tracking: 0, transform: "none" },
    h2: { family: "roboto", size: 56, weight: "700", leading: 1.18, tracking: 0, transform: "none" },
    h3: { family: "roboto", size: 44, weight: "600", leading: 1.2, tracking: 0, transform: "none" },
    h4: { family: "roboto", size: 36, weight: "600", leading: 1.22, tracking: 0, transform: "none" },
    h5: { family: "roboto", size: 30, weight: "500", leading: 1.25, tracking: 0, transform: "none" },
    h6: { family: "roboto", size: 26, weight: "500", leading: 1.25, tracking: 0, transform: "none" },
    body: { family: "roboto", size: 24, weight: "400", leading: 1.35, tracking: 0, transform: "none" },
    caption: { family: "roboto", size: 20, weight: "400", leading: 1.3, tracking: 0, transform: "none" }
  };
}

export const TEXT_STYLE_KEYS = ["h1", "h2", "h3", "h4", "h5", "h6", "body", "caption"];
export const TEXT_STYLE_LABELS = {
  h1: "Título 1", h2: "Título 2", h3: "Título 3",
  h4: "Título 4", h5: "Título 5", h6: "Título 6",
  body: "Corpo", caption: "Legenda"
};

export function typographyStyle(theme, key) {
  const t = theme?.typography?.[key];
  if (!t || typeof t !== "object") return null;
  return {
    family: normalizeFamily(t.family),
    size: clamp(num(t.size, 36), 8, 240),
    weight: WEIGHTS.includes(String(t.weight)) ? String(t.weight) : "400",
    leading: clamp(num(t.leading, 1.2), 0.5, 4),
    tracking: clamp(num(t.tracking, 0), -20, 100),
    transform: ["none", "uppercase", "lowercase", "capitalize"].includes(t.transform) ? t.transform : "none"
  };
}

/** Aplica um estilo do tema ao nó e marca o vínculo (node.textStyle). */
export function applyTypographyStyle(node, theme, key) {
  const style = typographyStyle(theme, key);
  if (!node || !style) return false;
  node.textStyle = key;
  node.style.font.family = style.family;
  node.style.font.size = style.size;
  node.style.font.weight = style.weight;
  node.style.text.leading = style.leading;
  node.style.text.tracking = style.tracking;
  node.style.text.transform = style.transform;
  return true;
}

/** Campos do nó que se afastaram do token do tema (sobrescritas locais). */
export function textStyleOverrides(node, theme, key = node?.textStyle) {
  const style = typographyStyle(theme, key);
  if (!node || !style) return [];
  const current = {
    family: node.style?.font?.family,
    size: Number(node.style?.font?.size),
    weight: String(node.style?.font?.weight),
    leading: Number(node.style?.text?.leading),
    tracking: Number(node.style?.text?.tracking),
    transform: node.style?.text?.transform
  };
  const labels = {
    family: "fonte", size: "tamanho", weight: "peso",
    leading: "entrelinha", tracking: "entreletras", transform: "caixa"
  };
  return Object.keys(labels).filter(field => {
    if (typeof style[field] === "number") return Math.abs(current[field] - style[field]) > 0.001;
    return String(current[field]) !== String(style[field]);
  }).map(field => labels[field]);
}

export function defaultTheme() {
  return {
    typography: defaultTypography(),
    palette: ["#ffffffff", "#151922ff", "#7c6cffff", "#58f4cdff", "#ff6b79ff", "#ffb020ff"]
  };
}

function normalizeTheme(raw) {
  const base = defaultTheme();
  if (!raw || typeof raw !== "object") return base;
  const typography = { ...base.typography };
  if (raw.typography && typeof raw.typography === "object") {
    for (const key of Object.keys(base.typography)) {
      const t = raw.typography[key];
      if (!t || typeof t !== "object") continue;
      typography[key] = {
        family: normalizeFamily(t.family),
        size: clamp(num(t.size, base.typography[key].size), 8, 240),
        weight: WEIGHTS.includes(String(t.weight)) ? String(t.weight) : base.typography[key].weight,
        leading: clamp(num(t.leading, base.typography[key].leading), 0.5, 4),
        tracking: num(t.tracking, 0),
        transform: ["none", "uppercase", "lowercase", "capitalize"].includes(t.transform) ? t.transform : "none"
      };
    }
  }
  const palette = Array.isArray(raw.palette)
    ? raw.palette.slice(0, 24).map(c => (parseColor(c) ? normalizeColor(c) : null)).filter(Boolean)
    : base.palette;
  return { typography, palette: palette.length ? palette : base.palette };
}

export function defaultProject() {
  return {
    schema: SCHEMA,
    version: VERSION,
    revision: 0,
    canvas: { width: LOGICAL_WIDTH, height: LOGICAL_HEIGHT, background: "#151922ff", gridSize: 20 },
    theme: defaultTheme(),
    nodes: []
  };
}

export function defaultStyle() {
  return {
    background: "#ffffffff",
    color: "#151922ff",
    opacity: 100,
    radius: 0,
    border: { width: 0, color: "#ffffffff", style: "solid" },
    padding: 0,
    margin: 0,
    font: { family: "roboto", size: 36, weight: "500", style: "normal" },
    text: {
      align: "center", vertical: "center", leading: 1.2, tracking: 0,
      wrap: "auto", overflow: "clip", transform: "none", decoration: "none"
    },
    effects: { shadow: { x: 0, y: 4, blur: 0, color: "#00000066" } }
  };
}

export function makeNode(type, parentId = null) {
  const cleanType = TYPES.includes(type) ? type : "text";
  const cleanParent = cleanType === "player" ? null : (parentId || null);
  const common = {
    id: uid(),
    type: cleanType,
    name: "Elemento",
    parentId: cleanParent,
    index: 0,
    visible: true,
    locked: false,
    anchor: "tl",
    position: { x: 80, y: 80 },
    width: { mode: "fixed", value: 360, min: null, max: null },
    height: { mode: "fixed", value: 120, min: null, max: null },
    style: defaultStyle(),
    props: { text: "", icon: "star", src: "", fit: "cover" }
  };
  if (cleanType === "text") {
    common.name = "Texto";
    common.width = { mode: "wrap", min: null, max: null };
    common.height = { mode: "wrap", min: null, max: null };
    common.style.background = "#00000000";
    common.style.color = "#ffffffff";
    common.style.font.size = 42;
    common.style.text.wrap = "none";
    common.props.text = "Novo texto";
  } else if (cleanType === "button") {
    common.name = "Botão";
    common.width = { mode: "fixed", value: 320, min: null, max: null };
    common.height = { mode: "fixed", value: 110, min: null, max: null };
    common.style.background = "#ffffffff";
    common.style.radius = 22;
    common.props.text = "Botão";
  } else if (cleanType === "checkbox" || cleanType === "radio") {
    const isCheck = cleanType === "checkbox";
    common.name = isCheck ? "Checkbox" : "Radio";
    common.width = { mode: "wrap", min: null, max: null };
    common.height = { mode: "wrap", min: null, max: null };
    common.style.background = "#00000000";
    common.style.color = "#ffffffff";
    common.style.font.size = 34;
    common.style.text.align = "left";
    common.style.text.vertical = "center";
    common.style.padding = 10;
    common.props.text = isCheck ? "Marcar" : "Escolher";
    common.props.checked = false;
    common.props.group = "";
  } else if (cleanType === "icon") {
    common.name = "Ícone";
    common.width = { mode: "fixed", value: 120, min: null, max: null };
    common.height = { mode: "fixed", value: 120, min: null, max: null };
    common.style.background = "#00000000";
    common.style.color = "#ffffffff";
    common.style.font.size = 72;
    common.props.icon = "star";
  } else if (cleanType === "image") {
    common.name = "Imagem";
    common.width = { mode: "fixed", value: 360, min: null, max: null };
    common.height = { mode: "fixed", value: 220, min: null, max: null };
    common.style.background = "#2a3140ff";
  } else if (cleanType === "container") {
    common.name = "Container";
    common.width = { mode: "fixed", value: 760, min: null, max: null };
    common.height = { mode: "fixed", value: 320, min: null, max: null };
    common.style.background = "#ffffff12";
    common.style.border = { width: 2, color: "#ffffff44", style: "solid" };
    common.style.radius = 20;
  } else if (cleanType === "player") {
    common.name = "Player";
    common.position = { x: 0, y: 0 };
    common.width = { mode: "match", min: null, max: null };
    common.height = { mode: "match", min: null, max: null };
    common.style.background = "#0b0d11ff";
    common.style.color = "#d8dde7ff";
    common.style.radius = 0;
  }
  return common;
}

function normalizeBorder(raw, base) {
  if (raw?.border && typeof raw.border === "object") {
    return {
      width: clamp(num(raw.border.width, 0), 0, 100),
      color: normalizeColor(raw.border.color, base.color),
      style: ["solid", "dashed", "dotted"].includes(raw.border.style) ? raw.border.style : "solid"
    };
  }
  return {
    width: clamp(num(raw?.borderWidth, 0), 0, 100),
    color: normalizeColor(raw?.borderColor, base.color),
    style: ["solid", "dashed", "dotted"].includes(raw?.borderStyle) ? raw.borderStyle : "solid"
  };
}

function normalizeFont(raw, base) {
  const f = raw?.font && typeof raw.font === "object" ? raw.font : null;
  const legacy = raw || {};
  const family = f ? f.family : legacy.fontFamily;
  const weightRaw = String((f ? f.weight : legacy.fontWeight) ?? base.weight);
  return {
    family: normalizeFamily(family ?? base.family),
    size: clamp(num(f ? f.size : legacy.fontSize, base.size), 4, 480),
    weight: WEIGHTS.includes(weightRaw) ? weightRaw : (/^[1-9]00$/.test(weightRaw) ? "400" : base.weight),
    style: (f ? f.style : legacy.fontStyle) === "italic" ? "italic" : "normal"
  };
}

function normalizeWrap(value, fallback = "auto") {
  const s = String(value ?? "").trim();
  if (s === "nowrap" || s === "none") return "none";
  if (s === "pre" || s === "manual") return "manual";
  if (s === "pre-wrap" || s === "auto") return "auto";
  return fallback;
}

function normalizeText(raw, base) {
  const t = raw?.text && typeof raw.text === "object" ? raw.text : null;
  const legacy = raw || {};
  const verticalRaw = t ? t.vertical : legacy.vertical;
  const vertical = ({ "flex-start": "top", top: "top", center: "center", "flex-end": "bottom", bottom: "bottom" })[verticalRaw] || "center";
  const alignRaw = t ? t.align : legacy.textAlign;
  const align = ["left", "center", "right"].includes(alignRaw) ? alignRaw : "center";
  let leading = t ? num(t.leading, base.leading) : num(legacy.leading, base.leading);
  if (leading > 10) leading = leading / 100; // legado usava porcentagem
  return {
    align,
    vertical,
    leading: clamp(leading || base.leading, 0.5, 4),
    tracking: num(t ? t.tracking : legacy.tracking, 0),
    wrap: normalizeWrap(t ? t.wrap : (legacy.wrap ?? base.wrap), base.wrap),
    overflow: ["clip", "ellipsis", "shrink", "scroll"].includes(t ? t.overflow : legacy.overflow)
      ? (t ? t.overflow : legacy.overflow) : "clip",
    transform: ["none", "uppercase", "lowercase", "capitalize"].includes(t ? t.transform : legacy.transform)
      ? (t ? t.transform : legacy.transform) : "none",
    decoration: ["none", "underline", "line-through"].includes(t ? t.decoration : legacy.decoration)
      ? (t ? t.decoration : legacy.decoration) : "none"
  };
}

export function normalizeStyle(raw) {
  const base = defaultStyle();
  const src = raw && typeof raw === "object" ? raw : {};
  const effects = { shadow: { ...base.effects.shadow } };
  if (src.effects && typeof src.effects === "object" && src.effects.shadow && typeof src.effects.shadow === "object") {
    const s = src.effects.shadow;
    effects.shadow = {
      x: clamp(Math.round(num(s.x, 0)), -200, 200),
      y: clamp(Math.round(num(s.y, 0)), -200, 200),
      blur: clamp(Math.round(num(s.blur, 0)), 0, 100),
      color: normalizeColor(s.color, effects.shadow.color)
    };
  }
  return {
    background: normalizeColor(src.background, base.background),
    color: normalizeColor(src.color, base.color),
    opacity: clamp(num(src.opacity, base.opacity), 0, 100),
    radius: clamp(num(src.radius, base.radius), 0, 999),
    border: normalizeBorder(src, base.border),
    padding: clamp(num(src.padding, 0), 0, 500),
    margin: clamp(num(src.margin, 0), 0, 500),
    font: normalizeFont(src, base.font),
    text: normalizeText(src, base.text),
    effects
  };
}

const SIZE_LIMIT = 100000;
const round2 = value => Math.round(value * 100) / 100;

function normalizeBound(value) {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? round2(clamp(n, 0, SIZE_LIMIT)) : null;
}

function normalizeSize(raw, fallbackMode, fallbackValue, legacyMode, legacyValue) {
  if (raw && typeof raw === "object" && ["fixed", "wrap", "match"].includes(raw.mode)) {
    const mode = raw.mode;
    const out = { mode, min: normalizeBound(raw.min), max: normalizeBound(raw.max) };
    if (mode === "fixed") out.value = round2(clamp(num(raw.value, fallbackValue), 1, SIZE_LIMIT));
    if (out.min != null && out.max != null && out.max < out.min) out.max = out.min;
    return out;
  }
  // legado v3: fillW/fillH e autoW/autoH
  let mode = fallbackMode;
  if (legacyMode === "fill") mode = "match";
  else if (legacyMode === "auto") mode = "wrap";
  else if (legacyMode === "fixed") mode = "fixed";
  const out = { mode, min: null, max: null };
  if (mode === "fixed") out.value = round2(clamp(num(legacyValue, fallbackValue), 1, SIZE_LIMIT));
  return out;
}

export function normalizeNode(raw, indexFallback = 0) {
  const src = raw && typeof raw === "object" ? raw : {};
  const type = TYPES.includes(src.type) ? src.type : "text";
  const base = makeNode(type, null);
  const position = src.position && typeof src.position === "object"
    ? { x: num(src.position.x, 0), y: num(src.position.y, 0) }
    : { x: num(src.x, base.position.x), y: num(src.y, base.position.y) };

  let width;
  if (src.width) {
    width = normalizeSize(src.width, "fixed", base.width.value ?? 100);
  } else if (type === "player") {
    width = { mode: "match", min: null, max: null };
  } else {
    const legacyMode = src.fillW ? "fill" : src.autoW ? "auto" : "fixed";
    width = normalizeSize(null, "fixed", base.width.value ?? 100, legacyMode, src.w);
  }
  let height;
  if (src.height) {
    height = normalizeSize(src.height, "fixed", base.height.value ?? 100);
  } else if (type === "player") {
    height = { mode: "match", min: null, max: null };
  } else {
    const legacyMode = src.fillH ? "fill" : src.autoH ? "auto" : "fixed";
    height = normalizeSize(null, "fixed", base.height.value ?? 100, legacyMode, src.h);
  }

  const propsSrc = src.props && typeof src.props === "object" ? src.props : {};
  const props = {
    text: String(propsSrc.text ?? base.props.text ?? ""),
    icon: String(propsSrc.icon ?? "star"),
    src: String(propsSrc.src ?? ""),
    fit: ["cover", "contain", "fill"].includes(propsSrc.fit) ? propsSrc.fit : "cover"
  };
  if (type === "checkbox" || type === "radio") {
    props.checked = bool(propsSrc.checked, false);
    props.group = String(propsSrc.group ?? "");
  }
  if (propsSrc.intrinsic && typeof propsSrc.intrinsic === "object") {
    const iw = num(propsSrc.intrinsic.w, 0), ih = num(propsSrc.intrinsic.h, 0);
    if (iw > 0 && ih > 0) props.intrinsic = { w: iw, h: ih };
  }

  // No v3 a ordem entre irmãos era um timestamp em `z`; serve de pista para o índice inteiro.
  const legacyOrder = src.index == null && Number.isFinite(Number(src.z)) ? Number(src.z) : null;
  const node = {
    id: String(src.id || uid()),
    type,
    name: String(src.name ?? base.name),
    parentId: type === "player" ? null : (src.parentId ? String(src.parentId) : null),
    index: legacyOrder != null ? Math.max(0, Math.round(legacyOrder)) : Math.max(0, Math.round(num(src.index, indexFallback))),
    visible: bool(src.visible, true),
    locked: bool(src.locked, false),
    anchor: ANCHORS[src.anchor] ? src.anchor : "tl",
    position,
    width,
    height,
    style: normalizeStyle(src.style),
    props
  };
  const states = normalizeStates(src.states);
  if (Object.keys(states).length) node.states = states;
  const transition = normalizeTransition(src.transition);
  if (transition > 0) node.transition = transition;
  if (src.textStyle && typeof src.textStyle === "string") node.textStyle = src.textStyle;
  return node;
}

function breakCycles(nodes) {
  const byId = new Map(nodes.map(n => [n.id, n]));
  for (const node of nodes) {
    const parent = node.parentId ? byId.get(node.parentId) : null;
    if (!parent || parent.id === node.id || parent.type !== "container") node.parentId = null;
  }
  for (const node of nodes) {
    const seen = new Set([node.id]);
    let cur = node;
    while (cur.parentId) {
      if (seen.has(cur.parentId)) { cur.parentId = null; break; }
      seen.add(cur.parentId);
      cur = byId.get(cur.parentId);
      if (!cur) break;
    }
  }
}

function reindex(nodes) {
  const groups = new Map();
  nodes.forEach((node, order) => {
    const key = node.parentId ?? "__root__";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ node, order });
  });
  for (const [key, items] of groups) {
    // Player na raiz é sempre a camada de fundo.
    items.sort((a, b) => {
      if (key === "__root__") {
        const pa = a.node.type === "player" ? 0 : 1;
        const pb = b.node.type === "player" ? 0 : 1;
        if (pa !== pb) return pa - pb;
      }
      return (a.node.index - b.node.index) || (a.order - b.order);
    });
    items.forEach((item, i) => { item.node.index = i; });
  }
}

export function normalizeProject(raw) {
  const fallback = defaultProject();
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.nodes)) {
    throw new Error("Formato não reconhecido: esperado um objeto com a lista \"nodes\".");
  }
  const nodes = raw.nodes.slice(0, 5000).map((node, i) => normalizeNode(node, i));
  const ids = new Set();
  for (const node of nodes) {
    if (ids.has(node.id)) node.id = uid();
    ids.add(node.id);
  }
  breakCycles(nodes);
  reindex(nodes);

  const canvasSrc = raw.canvas && typeof raw.canvas === "object" ? raw.canvas : {};
  const canvas = {
    width: LOGICAL_WIDTH,
    height: LOGICAL_HEIGHT,
    background: normalizeColor(canvasSrc.background, fallback.canvas.background),
    gridSize: clamp(Math.round(num(canvasSrc.gridSize, fallback.canvas.gridSize)), 5, 200)
  };
  const theme = normalizeTheme(raw.theme);
  for (const node of nodes) {
    if (node.textStyle && (!TEXT_TYPES.has(node.type) || !theme.typography[node.textStyle])) {
      delete node.textStyle;
    }
  }
  return {
    schema: SCHEMA,
    version: VERSION,
    revision: Math.max(0, Math.round(num(raw.revision, 0))),
    canvas,
    theme,
    nodes
  };
}

export function isLegacySchema(raw) {
  return Boolean(raw && typeof raw === "object" && raw.schema !== SCHEMA);
}

export function anchorParts(anchor) {
  const [h, v] = ANCHORS[anchor] || ANCHORS.tl;
  return { h, v };
}

export function anchorFrom(h, v) {
  for (const key of ANCHOR_KEYS) {
    const [ah, av] = ANCHORS[key];
    if (Math.abs(ah - h) < 1e-6 && Math.abs(av - v) < 1e-6) return key;
  }
  return "tl";
}
