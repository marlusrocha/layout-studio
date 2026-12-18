import {
  LOGICAL_WIDTH, LOGICAL_HEIGHT, STORAGE_KEY, BACKUP_KEY, ANCHORS, clamp,
  normalizeColor, normalizeFamily, defaultProject, defaultTheme, makeNode, normalizeProject,
  isLegacySchema, anchorFrom, WEIGHTS, TEXT_STYLE_KEYS, TEXT_STYLE_LABELS,
  applyTypographyStyle, typographyStyle, STATE_KEYS, STATE_LABELS
} from "./js/model.js?v=37";
import { resolveLayout, settleProject, anchorLimits, fixedBounds } from "./js/layout.js?v=37";
import { createDomMeasurer, ensureFonts } from "./js/measure.js?v=37";
import { ICON_PATHS, icon } from "./js/icons.js?v=37";
import { buildPropertiesView } from "./js/props-view.js?v=37";
import { buildThemeView } from "./js/theme-view.js?v=37";
import { createColorPicker } from "./js/color-picker.js?v=37";
import { parseColor, rgbaToHex } from "./js/color.js?v=37";
import { renderStageView, renderOverlayView } from "./js/stage-view.js?v=37";
import { fmt, escapeHtml, TYPE_ICONS } from "./js/format.js?v=37";
import { registerPwa } from "./js/pwa.js?v=37";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const HISTORY_LIMIT = 40;
const RECENT_KEY = "layout-studio-v3-recent-colors";

const stage = $("#stage");
const stageFrame = $("#stageFrame");
const workspace = $("#workspace");
const inspector = $("#inspector");
const drawer = $("#drawer");
const guides = $("#guides");
const selectionOverlay = $("#selectionOverlay");
const propertiesContent = $("#propertiesContent");
const themeContent = $("#themeContent");
const layersList = $("#layersList");
const measurer = createDomMeasurer();

function loadRecentColors() {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    const out = [];
    for (const value of raw) {
      const parsed = parseColor(value);
      if (!parsed) continue;
      const hex = rgbaToHex(parsed);
      if (seen.has(hex)) continue;
      seen.add(hex);
      out.push(hex);
      if (out.length >= 8) break;
    }
    return out;
  } catch {
    return [];
  }
}

const state = {
  project: defaultProject(),
  selectedId: null,
  activePanel: "insert",
  section: "Medidas",
  reference: "",
  lastSelectedId: null,
  themeStyle: "h1",
  recentColors: loadRecentColors(),
  grid: false,
  snap: true,
  zoom: 1,
  fitScale: 1,
  scale: 1,
  previewState: null,
  stateEdit: "focused",
  history: [],
  future: [],
  toastTimer: null,
  resolved: new Map(),
  pointer: null,
  stepHold: null,
  stepGuard: null,
  liveEditPath: null,
  revision: 0,
  loaded: false
};

const colorPicker = createColorPicker({
  root: $("#colorPicker"),
  getPalette: () => state.project.theme.palette,
  getRecent: () => state.recentColors
});

function hydrateIcons(root = document) {
  for (const el of $$("[data-icon]", root)) {
    if (!el.firstElementChild) el.innerHTML = icon(el.dataset.icon);
  }
}

function toast(message) {
  const el = $("#toast");
  if (!el) return;
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => el.classList.remove("show"), 1900);
}

function nodeById(id) {
  return state.project.nodes.find(node => node.id === id) || null;
}
function childrenOf(parentId) {
  return state.project.nodes.filter(node => node.parentId === parentId).sort((a, b) => a.index - b.index);
}
function selectedNode() { return nodeById(state.selectedId); }
function resolvedOf(id) { return state.resolved.get(id) || null; }

function descendantIds(id) {
  const out = [];
  const visit = parent => {
    for (const child of childrenOf(parent)) {
      out.push(child.id);
      visit(child.id);
    }
  };
  visit(id);
  return out;
}

// ---------- histórico e persistência ----------
function projectSnapshot() { return JSON.stringify(state.project); }
function updateHistoryButtons() {
  $("#undoBtn").disabled = !state.history.length;
  $("#redoBtn").disabled = !state.future.length;
}
function pushHistory() {
  const snapshot = projectSnapshot();
  if (state.history.at(-1) === snapshot) return;
  state.history.push(snapshot);
  if (state.history.length > HISTORY_LIMIT) state.history.shift();
  state.future = [];
  updateHistoryButtons();
}
function save(showToast = false) {
  state.revision = Math.max(state.revision || 0, Math.max(0, Number(state.project.revision) || 0)) + 1;
  state.project.revision = state.revision;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.project));
  } catch (error) {
    console.warn("Falha ao salvar projeto local", error);
    if (showToast) toast("Não foi possível salvar localmente");
    return;
  }
  if (showToast) toast("Projeto salvo");
}
function restoreSnapshot(json) {
  state.project = normalizeProject(JSON.parse(json));
  state.revision = Math.max(state.revision || 0, Number(state.project.revision) || 0);
  if (state.selectedId && !nodeById(state.selectedId)) state.selectedId = null;
  state.liveEditPath = null;
  settle();
  save(false);
  renderAll();
}
function undo() {
  if (!state.history.length) return;
  state.future.push(projectSnapshot());
  restoreSnapshot(state.history.pop());
}
function redo() {
  if (!state.future.length) return;
  state.history.push(projectSnapshot());
  restoreSnapshot(state.future.pop());
}
function load() {
  let raw = null;
  try { raw = localStorage.getItem(STORAGE_KEY); } catch { raw = null; }
  if (!raw) return { hadStored: false, migrated: false, invalidPreserved: false };
  try {
    const parsed = JSON.parse(raw);
    const migrated = isLegacySchema(parsed);
    const normalized = normalizeProject(parsed);
    if (migrated) {
      try { localStorage.setItem(BACKUP_KEY, raw); } catch { /* backup local opcional */ }
    }
    state.project = normalized;
    state.revision = Math.max(0, Number(normalized.revision) || 0);
    return { hadStored: true, migrated, invalidPreserved: false };
  } catch (error) {
    console.warn("Falha ao carregar projeto local", error);
    try { localStorage.setItem(BACKUP_KEY, raw); } catch { /* backup local opcional */ }
    state.project = defaultProject();
    state.revision = 0;
    return { hadStored: false, migrated: false, invalidPreserved: true };
  }
}

// ---------- layout e renderização ----------
function settle() {
  state.resolved = settleProject(state.project, measurer);
  return state.resolved;
}
function overlayContext() {
  return {
    guides, selectionOverlay,
    project: state.project,
    resolved: state.resolved,
    selectedId: state.selectedId,
    scale: state.scale,
    grid: state.grid,
    preview: document.body.classList.contains("preview")
  };
}
function renderOverlay() { renderOverlayView(overlayContext()); }
function renderStage() {
  state.resolved = resolveLayout(state.project, measurer);
  renderStageView({
    stage,
    project: state.project,
    resolved: state.resolved,
    selectedId: state.selectedId,
    previewState: state.previewState,
    previewNodeId: state.selectedId,
    preview: document.body.classList.contains("preview"),
    childrenOf,
    onNodePointerDown
  });
  renderOverlay();
}
function updateSelectionSummary() {
  const node = selectedNode();
  const res = node ? resolvedOf(node.id) : null;
  if (!res) {
    $("#selectionName").textContent = "Tela 1920×1080";
  } else {
    const x = Math.round(res.anchorRelX);
    const y = Math.round(res.anchorRelY);
    const right = Math.round(res.parentContent.w - res.anchorRelX);
    const bottom = Math.round(res.parentContent.h - res.anchorRelY);
    const preview = state.previewState ? ` · prévia: ${STATE_LABELS[state.previewState]}` : "";
    $("#selectionName").textContent =
      `${node.name} · ${Math.round(res.w)}×${Math.round(res.h)} · ${String(node.anchor).toUpperCase()} X ${x} Y ${y} · →${right} ↓${bottom}${preview}`;
  }
  $("#deleteBtn").disabled = !node;
  $("#duplicateBtn").disabled = !node;
}
function saveRecentColors() {
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(state.recentColors)); } catch { /* opcional */ }
}
function addRecentColor(value) {
  const parsed = parseColor(value);
  if (!parsed) return;
  const hex = rgbaToHex(parsed);
  state.recentColors = [hex, ...state.recentColors.filter(color => color !== hex)].slice(0, 8);
  saveRecentColors();
}

function renderTheme() {
  if (!themeContent) return;
  const view = buildThemeView({
    project: state.project,
    selectedStyle: state.themeStyle,
    selectedNode: selectedNode()
  });
  state.themeStyle = view.active;
  themeContent.innerHTML = view.html;
}

function renderProperties() {
  const node = selectedNode();
  if (!node) {
    state.lastSelectedId = null;
    propertiesContent.innerHTML = buildPropertiesView({ node: null, project: state.project, section: state.section }).html;
    return;
  }
  if (state.lastSelectedId !== node.id) {
    state.lastSelectedId = node.id;
    state.section = "Medidas";
    state.reference = "";
  }
  const res = resolvedOf(node.id);
  if (!res) return;
  const siblings = childrenOf(node.parentId).filter(n => n.id !== node.id);
  if (!siblings.some(n => n.id === state.reference)) state.reference = "";
  const parent = node.parentId ? nodeById(node.parentId) : null;
  const view = buildPropertiesView({
    node, res, project: state.project, section: state.section,
    reference: state.reference, siblings, parentName: parent?.name || "Pai",
    descendants: descendantIds(node.id),
    stateEdit: state.stateEdit, previewState: state.previewState
  });
  state.section = view.section;
  propertiesContent.innerHTML = view.html;
}
function renderLayers() {
  const build = (parentId, depth = 0) => childrenOf(parentId).slice().reverse().map(node => {
    const isPlayerRoot = !node.parentId && node.type === "player";
    return `
    <div class="layer depth-${Math.min(depth, 3)}" data-layer-id="${node.id}">
      <button type="button" class="layer-main ${node.id === state.selectedId ? "active" : ""}" data-layer-select="${node.id}">
        ${icon(TYPE_ICONS[node.type] || "star")}
        <span>${escapeHtml(node.name)}</span>
      </button>
      <button type="button" class="mini" data-layer-down="${node.id}" title="Enviar para trás" aria-label="Enviar para trás" ${isPlayerRoot ? "disabled" : ""}>↓</button>
      <button type="button" class="mini" data-layer-up="${node.id}" title="Trazer para frente" aria-label="Trazer para frente" ${isPlayerRoot ? "disabled" : ""}>↑</button>
      <button type="button" class="mini" data-layer-visible="${node.id}" title="Visibilidade" aria-label="Visibilidade">${icon(node.visible ? "visibility" : "visibility_off")}</button>
      <button type="button" class="mini" data-layer-lock="${node.id}" title="Bloqueio" aria-label="Bloqueio">${icon(node.locked ? "lock" : "lock_open")}</button>
    </div>
    ${build(node.id, depth + 1)}
  `;
  }).join("");
  layersList.innerHTML = build(null) || '<p class="hint">Nenhum elemento criado.</p>';
}
function moveLayer(id, delta) {
  const node = nodeById(id);
  if (!node) return;
  const isRoot = !node.parentId;
  if (isRoot && node.type === "player") return;
  const siblings = childrenOf(node.parentId);
  const player = isRoot ? siblings.find(n => n.type === "player") : null;
  const movable = siblings.filter(n => n !== player);
  const pos = movable.indexOf(node);
  const next = pos + delta;
  if (pos < 0 || next < 0 || next >= movable.length) return;
  pushHistory();
  movable.splice(pos, 1);
  movable.splice(next, 0, node);
  let index = 0;
  if (player) player.index = index++;
  for (const item of movable) item.index = index++;
  state.project = normalizeProject(state.project);
  applyMutation({ layers: true });
}
function fitStage() {
  const rect = workspace.getBoundingClientRect();
  const availableW = Math.max(120, rect.width);
  const availableH = Math.max(80, rect.height);
  state.fitScale = Math.min(availableW / LOGICAL_WIDTH, availableH / LOGICAL_HEIGHT);
  const preview = document.body.classList.contains("preview");
  state.scale = clamp(state.fitScale * (preview ? 1 : state.zoom), 0.02, 4);
  stage.style.transform = `scale(${state.scale})`;
  stageFrame.style.width = `${LOGICAL_WIDTH * state.scale}px`;
  stageFrame.style.height = `${LOGICAL_HEIGHT * state.scale}px`;
  $("#zoomValue").textContent = `${Math.round(state.zoom * 100)}%`;
  renderOverlay();
}
function renderAll() {
  renderStage();
  renderProperties();
  renderTheme();
  renderLayers();
  updateSelectionSummary();
  updateHistoryButtons();
  fitStage();
}
function setPanelState(name) {
  state.activePanel = name;
  inspector.scrollTop = 0;
  for (const panel of $$(".panel")) panel.hidden = panel.dataset.panel !== name;
  for (const button of $$(".bottom-nav button")) button.classList.toggle("active", button.dataset.tab === name);
}
function setPanel(name) {
  setPanelState(name);
  if (name === "properties") renderProperties();
  if (name === "theme") renderTheme();
  if (name === "layers") renderLayers();
}
function setSelected(id) {
  state.selectedId = id ?? null;
  state.liveEditPath = null;
  state.previewState = null;
  setPanelState("properties");
  renderStage();
  updateSelectionSummary();
  renderProperties();
  renderLayers();
}

// ---------- mutações ----------
function applyMutation({ props = false, layers = false, saveNow = true } = {}) {
  settle();
  if (saveNow) save(false);
  renderStage();
  updateSelectionSummary();
  if (layers) renderLayers();
  if (props && state.activePanel === "properties") renderProperties();
}
function getPath(path) {
  if (path.startsWith("canvas.")) return state.project.canvas[path.slice(7)];
  const node = selectedNode();
  if (!node) return undefined;
  return path.split(".").reduce((obj, key) => obj?.[key], node);
}
function clampTo(value, min, max, digits = 2) {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const p = 10 ** digits;
  return Math.round(clamp(n, min, max) * p) / p;
}
function colorFromInput(input, path) {
  const current = normalizeColor(getPath(path), "#000000ff");
  return normalizeColor(`${input.value}${current.slice(7)}`, current);
}
function stateBaseValue(path, node) {
  if (!node || !String(path).startsWith("states.")) return null;
  const parts = String(path).split(".");
  if (parts.length < 3) return null;
  const st = node.style || {};
  if (parts[2] === "border") {
    if (parts[3] === "width") return Number(st.border?.width) || 0;
    if (parts[3] === "color") return st.border?.color || "#ffffffff";
    return null;
  }
  switch (parts[2]) {
    case "background": return st.background;
    case "color": return st.color;
    case "opacity": return Number(st.opacity) ?? 100;
    case "scale": return 1;
    case "shadow": return Number(st.effects?.shadow?.blur) || 0;
    case "radius": return Number(st.radius) || 0;
    default: return null;
  }
}
function setPathValue(path, rawValue, { props = false, layers = false, saveNow = true } = {}) {
  if (path.startsWith("canvas.")) {
    const key = path.slice(7);
    if (key === "background") state.project.canvas.background = normalizeColor(rawValue, state.project.canvas.background);
    else if (key === "gridSize") {
      const n = clampTo(rawValue, 5, 200, 0);
      if (n == null) return;
      state.project.canvas.gridSize = n;
    } else return;
    if (saveNow) save(false);
    renderStage();
    updateSelectionSummary();
    if (props && state.activePanel === "properties") renderProperties();
    return;
  }
  const node = selectedNode();
  if (!node) return;
  const st = node.style;
  let ok = true;

  // ---------- estados e efeitos (Etapa 3) ----------
  if (path === "transition") {
    const n = rawValue == null || rawValue === "" ? 0 : clampTo(rawValue, 0, 5000, 0);
    if (n == null) return;
    if (n > 0) node.transition = n; else delete node.transition;
    applyMutation({ props, layers, saveNow });
    return;
  }
  if (path === "props.group") {
    node.props.group = String(rawValue ?? "");
    applyMutation({ props, layers, saveNow });
    return;
  }
  if (path === "props.checked") {
    node.props.checked = Boolean(rawValue);
    applyMutation({ props, layers, saveNow });
    return;
  }
  if (path.startsWith("states.")) {
    const parts = path.split(".");
    if (parts.length < 3 || !STATE_KEYS.includes(parts[1])) return;
    const key = parts[1];
    const field = parts[2];
    if (!node.states || typeof node.states !== "object") node.states = {};
    if (!node.states[key] || typeof node.states[key] !== "object") node.states[key] = {};
    const target = node.states[key];
    const base = node.style;
    const setNum = (targetField, value, min, max, digits = 2) => {
      const n = clampTo(value, min, max, digits);
      if (n == null) return false;
      target[targetField] = n;
      return true;
    };
    switch (field) {
      case "background": target.background = normalizeColor(rawValue, base.background); break;
      case "color": target.color = normalizeColor(rawValue, base.color); break;
      case "opacity": ok = setNum("opacity", rawValue, 0, 100, 2); break;
      case "scale": ok = setNum("scale", rawValue, 0.5, 2, 3); break;
      case "shadow": ok = setNum("shadow", rawValue, 0, 100, 0); break;
      case "radius": ok = setNum("radius", rawValue, 0, 999, 2); break;
      case "border": {
        if (parts.length < 4) return;
        if (parts[3] === "width") ok = setNum("width", rawValue, 0, 100, 0);
        else if (parts[3] === "color") {
          if (!target.border || typeof target.border !== "object") target.border = {};
          target.border.color = normalizeColor(rawValue, base.border?.color || "#ffffffff");
        } else return;
        break;
      }
      default: return;
    }
    if (!ok) return;
    if (!Object.keys(target).length) delete node.states[key];
    if (!Object.keys(node.states).length) delete node.states;
    applyMutation({ props, layers, saveNow });
    return;
  }

  switch (path) {
    case "name": node.name = String(rawValue ?? ""); break;
    case "textStyle": {
      const key = String(rawValue ?? "");
      if (!key) {
        delete node.textStyle;
      } else if (!applyTypographyStyle(node, state.project.theme, key)) {
        ok = false;
      }
      break;
    }
    case "props.text": node.props.text = String(rawValue ?? ""); break;
    case "props.src": node.props.src = String(rawValue ?? ""); break;
    case "props.icon": if (ICON_PATHS[rawValue]) node.props.icon = rawValue; else ok = false; break;
    case "props.fit": if (["cover", "contain", "fill"].includes(rawValue)) node.props.fit = rawValue; else ok = false; break;
    case "style.background": st.background = normalizeColor(rawValue, st.background); break;
    case "style.color": st.color = normalizeColor(rawValue, st.color); break;
    case "style.border.color": st.border.color = normalizeColor(rawValue, st.border.color); break;
    case "style.border.style": if (["solid", "dashed", "dotted"].includes(rawValue)) st.border.style = rawValue; else ok = false; break;
    case "style.font.family": st.font.family = normalizeFamily(rawValue); break;
    case "style.font.weight": if (["400", "500", "600", "700"].includes(String(rawValue))) st.font.weight = String(rawValue); else ok = false; break;
    case "style.font.style": if (["normal", "italic"].includes(rawValue)) st.font.style = rawValue; else ok = false; break;
    case "style.text.align": if (["left", "center", "right"].includes(rawValue)) st.text.align = rawValue; else ok = false; break;
    case "style.text.vertical": if (["top", "center", "bottom"].includes(rawValue)) st.text.vertical = rawValue; else ok = false; break;
    case "style.text.wrap": if (["auto", "none", "manual"].includes(rawValue)) st.text.wrap = rawValue; else ok = false; break;
    case "style.text.overflow": if (["clip", "ellipsis", "shrink", "scroll"].includes(rawValue)) st.text.overflow = rawValue; else ok = false; break;
    case "style.text.transform": if (["none", "uppercase", "lowercase", "capitalize"].includes(rawValue)) st.text.transform = rawValue; else ok = false; break;
    case "style.text.decoration": if (["none", "underline", "line-through"].includes(rawValue)) st.text.decoration = rawValue; else ok = false; break;
    case "style.opacity": { const n = clampTo(rawValue, 0, 100, 2); if (n == null) ok = false; else st.opacity = n; break; }
    case "style.radius": { const n = clampTo(rawValue, 0, 999, 2); if (n == null) ok = false; else st.radius = n; break; }
    case "style.border.width": { const n = clampTo(rawValue, 0, 100, 2); if (n == null) ok = false; else st.border.width = n; break; }
    case "style.padding": { const n = clampTo(rawValue, 0, 500, 2); if (n == null) ok = false; else st.padding = n; break; }
    case "style.margin": { const n = clampTo(rawValue, 0, 500, 2); if (n == null) ok = false; else st.margin = n; break; }
    case "style.effects.shadow.blur": {
      const n = clampTo(rawValue, 0, 100, 2);
      if (n == null) ok = false;
      else {
        if (!st.effects || typeof st.effects !== "object") st.effects = {};
        if (!st.effects.shadow || typeof st.effects.shadow !== "object") st.effects.shadow = { ...defaultStyle().effects.shadow };
        st.effects.shadow.blur = n;
      }
      break;
    }
    case "style.effects.shadow.color": {
      if (!st.effects || typeof st.effects !== "object") st.effects = {};
      if (!st.effects.shadow || typeof st.effects.shadow !== "object") st.effects.shadow = { ...defaultStyle().effects.shadow };
      st.effects.shadow.color = normalizeColor(rawValue, st.effects.shadow.color || "#00000066");
      break;
    }
    case "style.font.size": { const n = clampTo(rawValue, 8, 480, 2); if (n == null) ok = false; else st.font.size = n; break; }
    case "style.text.leading": { const n = clampTo(rawValue, 0.5, 4, 3); if (n == null) ok = false; else st.text.leading = n; break; }
    case "style.text.tracking": { const n = clampTo(rawValue, -20, 100, 2); if (n == null) ok = false; else st.text.tracking = n; break; }
    case "width.value":
    case "height.value": {
      const axis = path.startsWith("width") ? "width" : "height";
      const size = node[axis];
      if (size.mode !== "fixed") { ok = false; break; }
      const res = resolvedOf(node.id);
      if (!res) { ok = false; break; }
      const margin = Math.max(0, Number(st.margin) || 0);
      const available = (axis === "width" ? res.parentContent.w : res.parentContent.h) - 2 * margin;
      const bounds = fixedBounds(size, available);
      const n = clampTo(rawValue, bounds.min, bounds.max, 2);
      if (n == null) ok = false; else size.value = n;
      break;
    }
    case "width.min": case "width.max": case "height.min": case "height.max": {
      const [axis, bound] = path.split(".");
      const size = node[axis];
      if (rawValue == null || rawValue === "") { size[bound] = null; break; }
      const n = Number(rawValue);
      if (!Number.isFinite(n) || n <= 0) { size[bound] = null; break; }
      let value = Math.round(clamp(n, 0.01, 100000) * 100) / 100;
      if (bound === "min") {
        if (size.max != null) value = Math.min(value, size.max);
        size.min = value;
      } else {
        if (size.min != null) value = Math.max(value, size.min);
        size.max = value;
      }
      break;
    }
    case "position.x": case "position.y": {
      const key = path.endsWith("x") ? "x" : "y";
      const n = Number(rawValue);
      if (!Number.isFinite(n)) { ok = false; break; }
      if (!node.position || typeof node.position !== "object") node.position = { x: 0, y: 0 };
      node.position[key] = Math.round(n * 100) / 100;
      break;
    }
    default: return;
  }
  if (!ok) return;
  applyMutation({ props, layers, saveNow });
}
// ---------- tema, tipografia e cores ----------
function setThemePathValue(path, rawValue) {
  const parts = String(path).split(".");
  if (parts.length !== 3 || parts[0] !== "typography") return;
  const [, key, field] = parts;
  const token = state.project.theme.typography[key];
  if (!token) return;
  let value;
  switch (field) {
    case "family": value = normalizeFamily(rawValue); break;
    case "size": { const n = clampTo(rawValue, 8, 240, 2); if (n == null) { renderTheme(); return; } value = n; break; }
    case "weight": {
      const w = String(rawValue);
      if (!WEIGHTS.includes(w)) { renderTheme(); return; }
      value = w;
      break;
    }
    case "leading": { const n = clampTo(rawValue, 0.5, 4, 3); if (n == null) { renderTheme(); return; } value = n; break; }
    case "tracking": { const n = clampTo(rawValue, -20, 100, 2); if (n == null) { renderTheme(); return; } value = n; break; }
    case "transform": {
      if (!["none", "uppercase", "lowercase", "capitalize"].includes(rawValue)) { renderTheme(); return; }
      value = rawValue;
      break;
    }
    default: return;
  }
  const old = token[field];
  if (String(old) === String(value)) { renderTheme(); return; }
  pushHistory();
  token[field] = value;

  // Atualiza os textos vinculados, preservando campos que já tenham sido sobrescritos no nó.
  for (const node of state.project.nodes) {
    if (node.textStyle !== key || !node.style) continue;
    const font = node.style.font;
    const text = node.style.text;
    switch (field) {
      case "family": if (font.family === old) font.family = value; break;
      case "size": if (Math.abs(Number(font.size) - Number(old)) < 0.001) font.size = value; break;
      case "weight": if (String(font.weight) === String(old)) font.weight = value; break;
      case "leading": if (Math.abs(Number(text.leading) - Number(old)) < 0.001) text.leading = value; break;
      case "tracking": if (Math.abs(Number(text.tracking) - Number(old)) < 0.001) text.tracking = value; break;
      case "transform": if (text.transform === old) text.transform = value; break;
    }
  }
  applyMutation({ props: true });
  renderTheme();
}

function applyThemeStyle(key) {
  const node = selectedNode();
  if (!node || !["text", "button", "checkbox", "radio"].includes(node.type)) {
    toast("Selecione um texto, botão, checkbox ou radio para aplicar o estilo");
    return;
  }
  if (!typographyStyle(state.project.theme, key)) return;
  pushHistory();
  applyTypographyStyle(node, state.project.theme, key);
  applyMutation({ props: true, layers: true });
  renderTheme();
  toast(`Estilo ${TEXT_STYLE_LABELS[key] || key} aplicado`);
}

function openColorTarget(path) {
  const node = selectedNode();
  let current = path.startsWith("canvas.") ? state.project.canvas[path.slice(7)] : getPath(path);
  let title = "Cor";
  const titles = {
    "canvas.background": "Fundo da tela",
    "style.background": "Fundo do elemento",
    "style.color": "Cor do texto/ícone",
    "style.border.color": "Cor da borda",
    "style.effects.shadow.color": "Cor da sombra"
  };
  if (path.startsWith("states.")) {
    const parts = path.split(".");
    const key = parts[1];
    const field = parts[3] || parts[2];
    const stateLabel = STATE_KEYS.includes(key) ? STATE_LABELS[key] : "";
    const fieldLabel = field === "background" ? "Fundo" : field === "color" ? "Cor do texto" : field === "shadow.color" ? "Cor da borda" : "Cor";
    title = `${stateLabel} · ${fieldLabel}`;
    if (current == null) current = stateBaseValue(path, node);
  } else if (titles[path]) {
    title = titles[path];
  }
  colorPicker.open({
    value: normalizeColor(current, "#000000ff"),
    title,
    onApply: hex => {
      pushHistory();
      setPathValue(path, hex, { props: true });
      addRecentColor(hex);
    }
  });
}

function openPaletteColor(index) {
  const palette = state.project.theme.palette;
  if (!palette[index]) return;
  colorPicker.open({
    value: palette[index],
    title: `Paleta · cor ${index + 1}`,
    onApply: hex => {
      pushHistory();
      palette[index] = normalizeColor(hex);
      addRecentColor(hex);
      save(false);
      renderTheme();
      toast("Cor da paleta atualizada");
    }
  });
}

function openPaletteAdd() {
  const fallback = selectedNode()?.style?.background || "#7c6cffff";
  colorPicker.open({
    value: fallback,
    title: "Nova cor da paleta",
    onApply: hex => {
      const color = normalizeColor(hex);
      const palette = state.project.theme.palette;
      if (palette.includes(color)) { toast("Essa cor já está na paleta"); return; }
      pushHistory();
      palette.push(color);
      if (palette.length > 24) palette.splice(0, palette.length - 24);
      addRecentColor(color);
      save(false);
      renderTheme();
      toast("Cor adicionada à paleta");
    }
  });
}

function removePaletteColor(index) {
  const palette = state.project.theme.palette;
  if (palette.length <= 1 || index < 0 || index >= palette.length) return;
  pushHistory();
  palette.splice(index, 1);
  save(false);
  renderTheme();
}

function resetPalette() {
  pushHistory();
  state.project.theme.palette = [...defaultTheme().palette];
  save(false);
  renderTheme();
  toast("Paleta restaurada");
}

function setSizeMode(axis, mode) {
  if (!["fixed", "wrap", "match"].includes(mode)) return;
  const node = selectedNode();
  if (!node) return;
  const res = resolvedOf(node.id);
  const size = node[axis];
  if (!res || size.mode === mode) return;
  pushHistory();
  if (mode === "fixed") {
    const dim = axis === "width" ? res.w : res.h;
    node[axis] = { mode: "fixed", value: Math.round(Math.max(1, dim) * 100) / 100, min: size.min ?? null, max: size.max ?? null };
  } else {
    node[axis] = { mode, min: size.min ?? null, max: size.max ?? null };
  }
  applyMutation({ props: true });
}
function setAnchor(anchor) {
  if (!ANCHORS[anchor]) return;
  const node = selectedNode();
  if (!node || node.anchor === anchor) return;
  const res = resolvedOf(node.id);
  if (!res) return;
  pushHistory();
  const [ax, ay] = ANCHORS[anchor];
  node.anchor = anchor;
  node.position = {
    x: Math.round((res.relX + ax * res.w) * 100) / 100,
    y: Math.round((res.relY + ay * res.h) * 100) / 100
  };
  applyMutation({ props: true });
}
// Posição do eixo dentro da área útil do pai, respeitando a margem do nó.
function alignParentTarget(res, axis, ratio) {
  const margin = Math.max(0, Number(res.node?.style?.margin) || 0);
  const size = axis === "x" ? res.parentContent.w : res.parentContent.h;
  return margin + ratio * Math.max(0, size - 2 * margin);
}
function alignSelected(action) {
  const node = selectedNode();
  if (!node) return;
  const res = resolvedOf(node.id);
  if (!res) return;
  const horizontal = ["Esquerda", "Centro X", "Direita"].includes(action);
  if (!horizontal && !["Topo", "Centro Y", "Base"].includes(action)) return;
  pushHistory();
  const sibling = state.reference ? resolvedOf(state.reference) : null;
  if (horizontal) {
    const h = action === "Esquerda" ? 0 : action === "Centro X" ? 0.5 : 1;
    let target;
    if (sibling) target = sibling.relX + h * sibling.w;
    else target = alignParentTarget(res, "x", h);
    const nextAnchor = anchorFrom(h, res.ay);
    const limits = anchorLimits({ ...res, ax: h, ay: res.ay, node });
    node.anchor = nextAnchor;
    node.position = {
      x: Math.round(clamp(target, limits.minX, limits.maxX) * 100) / 100,
      y: Math.round(res.anchorRelY * 100) / 100
    };
  } else {
    const v = action === "Topo" ? 0 : action === "Centro Y" ? 0.5 : 1;
    let target;
    if (sibling) target = sibling.relY + v * sibling.h;
    else target = alignParentTarget(res, "y", v);
    const nextAnchor = anchorFrom(res.ax, v);
    const limits = anchorLimits({ ...res, ax: res.ax, ay: v, node });
    node.anchor = nextAnchor;
    node.position = {
      x: Math.round(res.anchorRelX * 100) / 100,
      y: Math.round(clamp(target, limits.minY, limits.maxY) * 100) / 100
    };
  }
  applyMutation({ props: true });
}
function reparentSelected(parentId) {
  const node = selectedNode();
  if (!node || node.type === "player") return;
  pushHistory();
  node.parentId = parentId || null;
  node.anchor = "tl";
  node.position = { x: 24, y: 24 };
  state.reference = "";
  state.project = normalizeProject(state.project);
  applyMutation({ props: true, layers: true });
}
function stateOverridePath(path) {
  const parts = String(path).split(".");
  if (parts.length < 3 || parts[0] !== "states") return null;
  return parts;
}
function clearStateOverride(path) {
  const parts = stateOverridePath(path);
  const node = selectedNode();
  if (!parts || !node?.states) return;
  const key = parts[1];
  const state = node.states[key];
  if (!state) return;
  if (parts[2] === "border" && parts[3]) {
    if (state.border && typeof state.border === "object") delete state.border[parts[3]];
    if (state.border && !Object.keys(state.border).length) delete state.border;
  } else {
    delete state[parts[2]];
  }
  if (!Object.keys(state).length) delete node.states[key];
  if (!Object.keys(node.states).length) delete node.states;
}
function setPreviewState(key) {
  state.previewState = STATE_KEYS.includes(key) && key !== "normal" ? key : null;
  renderStage();
  updateSelectionSummary();
  if (state.activePanel === "properties") renderProperties();
}
function setStateEdit(key) {
  if (!STATE_KEYS.includes(key)) return;
  state.stateEdit = key;
  if (state.activePanel === "properties") renderProperties();
}
function clearState(key) {
  const node = selectedNode();
  if (!node?.states?.[key]) return;
  pushHistory();
  delete node.states[key];
  if (!Object.keys(node.states).length) delete node.states;
  applyMutation({ props: true });
  toast(`${STATE_LABELS[key]} voltou aos padrões`);
}
function clearAllStates() {
  const node = selectedNode();
  if (!node?.states) return;
  pushHistory();
  delete node.states;
  applyMutation({ props: true });
  toast("Estados limpos");
}
function toggleChecked() {
  const node = selectedNode();
  if (!node || (node.type !== "checkbox" && node.type !== "radio")) return;
  pushHistory();
  node.props.checked = !Boolean(node.props.checked);
  applyMutation({ props: true, layers: true });
  toast(node.props.checked ? "Marcado" : "Desmarcado");
}

function addNode(type) {
  const selected = selectedNode();
  const parentId = type !== "player" && selected?.type === "container" ? selected.id : null;
  pushHistory();
  const node = makeNode(type, parentId);
  node.index = childrenOf(parentId).length;
  if (parentId) { node.anchor = "tl"; node.position = { x: 24, y: 24 }; }
  state.project.nodes.push(node);
  state.project = normalizeProject(state.project);
  state.selectedId = node.id;
  state.lastSelectedId = null;
  state.reference = "";
  state.section = "Medidas";
  setPanelState("properties");
  applyMutation({ props: true, layers: true });
  toast(parentId ? "Elemento criado dentro do container" : "Elemento adicionado");
}
function deleteSelected() {
  const node = selectedNode();
  if (!node) return;
  pushHistory();
  const ids = new Set([node.id, ...descendantIds(node.id)]);
  state.project.nodes = state.project.nodes.filter(item => !ids.has(item.id));
  state.project = normalizeProject(state.project);
  state.selectedId = null;
  state.lastSelectedId = null;
  state.reference = "";
  setPanelState("properties");
  applyMutation({ props: true, layers: true });
  toast("Elemento excluído");
}
function duplicateSelected() {
  const source = selectedNode();
  if (!source) return;
  pushHistory();
  const sourceIds = [source.id, ...descendantIds(source.id)];
  const map = new Map(sourceIds.map(old => [old, makeNode("text").id]));
  const siblings = childrenOf(source.parentId);
  const nextIndex = Math.max(-1, ...siblings.map(n => n.index)) + 1;
  const copies = state.project.nodes.filter(n => sourceIds.includes(n.id)).map(n => {
    const copy = JSON.parse(JSON.stringify(n));
    copy.id = map.get(n.id);
    copy.parentId = n.id === source.id ? n.parentId : map.get(n.parentId);
    if (n.id === source.id) {
      copy.name = `${n.name} cópia`;
      copy.index = nextIndex;
      if (n.type !== "player") {
        copy.position = { x: (Number(n.position?.x) || 0) + 30, y: (Number(n.position?.y) || 0) + 30 };
      }
    }
    return copy;
  });
  state.project.nodes.push(...copies);
  state.project = normalizeProject(state.project);
  state.selectedId = map.get(source.id);
  state.lastSelectedId = null;
  state.reference = "";
  state.section = "Medidas";
  setPanelState("properties");
  applyMutation({ props: true, layers: true });
  toast("Elemento duplicado");
}

// ---------- interação no palco ----------
function snapValue(value) {
  if (!state.snap) return Math.round(value * 100) / 100;
  const size = Number(state.project.canvas.gridSize) || 20;
  return Math.round(value / size) * size;
}
function beginPointer(event, data) {
  state.pointer = data;
  try { stage.setPointerCapture?.(event.pointerId); } catch { /* captura opcional */ }
}
function onNodePointerDown(event) {
  if (document.body.classList.contains("preview")) return;
  if (event.button != null && event.button !== 0) return;
  const node = nodeById(event.currentTarget.dataset.id);
  if (!node || node.locked) return;
  event.stopPropagation();
  if (state.selectedId !== node.id) setSelected(node.id);
  const res = resolvedOf(node.id);
  if (!res) return;
  beginPointer(event, {
    kind: "drag", id: node.id, pointerId: event.pointerId,
    startClientX: event.clientX, startClientY: event.clientY,
    startAnchorX: res.anchorRelX, startAnchorY: res.anchorRelY,
    limits: anchorLimits(res), snapshotTaken: false
  });
}
window.addEventListener("pointermove", event => {
  const p = state.pointer;
  if (!p || p.pointerId !== event.pointerId) return;
  const dx = (event.clientX - p.startClientX) / state.scale;
  const dy = (event.clientY - p.startClientY) / state.scale;
  if (!p.snapshotTaken) {
    if (Math.hypot(dx, dy) < 2.5) return;
    pushHistory();
    p.snapshotTaken = true;
  }
  const node = nodeById(p.id);
  if (!node) return;
  const nx = p.startAnchorX + dx;
  const ny = p.startAnchorY + dy;
  node.position = node.position || { x: 0, y: 0 };
  node.position.x = Math.round(clamp(state.snap ? snapValue(nx) : nx, p.limits.minX, p.limits.maxX) * 100) / 100;
  node.position.y = Math.round(clamp(state.snap ? snapValue(ny) : ny, p.limits.minY, p.limits.maxY) * 100) / 100;
  settle();
  renderStage();
  updateSelectionSummary();
});
for (const end of ["pointerup", "pointercancel"]) {
  window.addEventListener(end, event => {
    const p = state.pointer;
    if (!p || p.pointerId !== event.pointerId) return;
    const moved = p.snapshotTaken;
    state.pointer = null;
    try { stage.releasePointerCapture?.(event.pointerId); } catch { /* ignora */ }
    if (!moved) return;
    settle();
    save(false);
    renderStage();
    updateSelectionSummary();
    if (state.activePanel === "properties") renderProperties();
    renderLayers();
  });
}
stage.addEventListener("pointerdown", event => {
  if (event.target === stage && !document.body.classList.contains("preview")) setSelected(null);
});

// ---------- passos (toque simples, toque contínuo e teclado) ----------
function stepConfig(button) {
  const path = button?.dataset?.stepPath || "";
  const delta = Number(button?.dataset?.stepDelta);
  const min = Number(button?.dataset?.min);
  const max = Number(button?.dataset?.max);
  if (!path || ![delta, min, max].every(Number.isFinite)) return null;
  return { path, delta, min, max };
}
function stepBlocked(button) {
  const config = stepConfig(button);
  if (!config) return true;
  return !selectedNode() && !config.path.startsWith("canvas.");
}
function applyStep(button) {
  const config = stepConfig(button);
  if (!config) return false;
  const { path, delta, min, max } = config;
  if (!selectedNode() && !path.startsWith("canvas.")) return false;
  let current = getPath(path);
  // Campo de estado ainda sem sobrescrita: ativa com o padrão do elemento antes do passo.
  if (path.startsWith("states.") && current == null) {
    const base = stateBaseValue(path, selectedNode());
    if (base == null) return false;
    setPathValue(path, base, { saveNow: false });
    current = base;
  }
  const base = Number.isFinite(current) ? current : 0;
  const next = Math.round(clamp(base + delta, min, max) * 1000) / 1000;
  if (Math.abs(next - base) < 0.0001) return false;
  setPathValue(path, next, { saveNow: false });
  const input = propertiesContent.querySelector(`input[data-path="${path}"]`);
  if (input) input.value = fmt(getPath(path));
  return true;
}
function commitStep() {
  settle();
  save(false);
  renderStage();
  updateSelectionSummary();
  if (state.activePanel === "properties") renderProperties();
}
function clearStepHold() {
  const hold = state.stepHold;
  if (!hold) return;
  clearTimeout(hold.timeout);
  clearInterval(hold.interval);
  state.stepHold = null;
  commitStep();
}
// Um toque pode chegar como pointerdown, como click ou como os dois: o passo é
// aplicado uma única vez e o clique que acompanha o mesmo toque é ignorado.
// Assim o botão continua funcionando quando o pointerdown não é entregue e
// quando o passo vem do teclado (Enter/Espaço) ou de um click sintético.
function stepClick(event) {
  const button = event.target.closest("[data-step-path]");
  if (!button) return false;
  event.preventDefault();
  if (stepBlocked(button)) return true;
  const config = stepConfig(button);
  const guard = state.stepGuard;
  if (guard && guard.path === config.path && Date.now() - guard.at < 1200) {
    state.stepGuard = null;
    return true;
  }
  pushHistory();
  applyStep(button);
  commitStep();
  return true;
}

// ---------- eventos do inspetor ----------
propertiesContent.addEventListener("focusin", event => {
  if (!event.target.matches("[data-path]")) return;
  state.liveEditPath = null;
  pushHistory();
});
propertiesContent.addEventListener("input", event => {
  const target = event.target;
  if (!target.matches("textarea[data-path], input[data-path]")) return;
  if (target.type === "number" || target.tagName === "SELECT") return;
  const path = target.dataset.path;
  if (state.liveEditPath !== path) {
    pushHistory();
    state.liveEditPath = path;
  }
  const value = target.type === "color" ? colorFromInput(target, path) : target.value;
  setPathValue(path, value, { props: false, layers: false });
});
propertiesContent.addEventListener("change", event => {
  const target = event.target;
  if (target.id === "imageFile") { handleImageFile(event); return; }
  if (target.id === "reference") { state.reference = target.value; return; }
  if (!target.matches("[data-path]")) return;
  const path = target.dataset.path;
  if (state.liveEditPath !== path) pushHistory();
  state.liveEditPath = null;
  if (path === "parentId") { reparentSelected(target.value || null); return; }
  if (path === "width.mode" || path === "height.mode") {
    setSizeMode(path.startsWith("width") ? "width" : "height", target.value);
    return;
  }
  let value;
  if (target.type === "color") value = colorFromInput(target, path);
  else if (target.type === "number") {
    const isBound = path.endsWith(".min") || path.endsWith(".max");
    if (target.value.trim() === "") {
      if (isBound) value = null;
      else { if (state.activePanel === "properties") renderProperties(); return; }
    } else {
      const n = Number(target.value);
      if (!Number.isFinite(n)) { if (state.activePanel === "properties") renderProperties(); return; }
      value = n;
    }
  } else value = target.value;
  setPathValue(path, value, { props: true, layers: path === "name" || path === "props.icon" });
});
propertiesContent.addEventListener("click", event => {
  if (stepClick(event)) return;
  const tab = event.target.closest("#tabs button[data-section]");
  if (tab) { state.section = tab.dataset.section; renderProperties(); return; }
  const colorButton = event.target.closest("[data-color-path]");
  if (colorButton) { openColorTarget(colorButton.dataset.colorPath); return; }
  const previewChip = event.target.closest("[data-preview-state]");
  if (previewChip) { setPreviewState(previewChip.dataset.previewState); return; }
  const editChip = event.target.closest("[data-edit-state]");
  if (editChip) { setStateEdit(editChip.dataset.editState); return; }
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  const node = selectedNode();
  if (!node) return;
  if (action.startsWith("state-clear-state:")) { clearState(action.slice(18)); return; }
  if (action === "state-clear-all") { clearAllStates(); return; }
  if (action.startsWith("state-clear:")) {
    pushHistory();
    clearStateOverride(action.slice(12));
    applyMutation({ props: true });
    return;
  }
  if (action === "toggle-checked") { toggleChecked(); return; }
  if (action === "theme:edit") {
    state.themeStyle = node.textStyle && TEXT_STYLE_KEYS.includes(node.textStyle) ? node.textStyle : "h1";
    setPanel("theme");
    return;
  }
  if (action.startsWith("anchor:")) { setAnchor(action.slice(7)); return; }
  if (action.startsWith("align:")) { alignSelected(action.slice(6)); return; }
  pushHistory();
  if (action === "clear") { setPathValue("style.background", "#00000000", { props: true }); return; }
  if (action === "toggle-visible") { node.visible = !node.visible; applyMutation({ props: true, layers: true }); return; }
  if (action === "toggle-locked") { node.locked = !node.locked; applyMutation({ props: true, layers: true }); return; }
  if (action === "to-root") {
    if (!node.parentId) return;
    node.parentId = null;
    node.anchor = "tl";
    node.position = { x: 40, y: 40 };
    state.reference = "";
    state.project = normalizeProject(state.project);
    applyMutation({ props: true, layers: true });
  }
});
propertiesContent.addEventListener("pointerdown", event => {
  const button = event.target.closest("[data-step-path]");
  if (!button) return;
  const config = stepConfig(button);
  if (!config || stepBlocked(button)) return;
  pushHistory();
  if (state.stepHold) { clearTimeout(state.stepHold.timeout); clearInterval(state.stepHold.interval); }
  applyStep(button);
  state.stepGuard = { path: config.path, at: Date.now() };
  state.stepHold = {
    timeout: setTimeout(() => {
      if (!state.stepHold) return;
      state.stepHold.interval = setInterval(() => applyStep(button), 70);
    }, 330),
    interval: null
  };
});
window.addEventListener("pointerup", clearStepHold);
window.addEventListener("pointercancel", clearStepHold);

// ---------- eventos do painel Tema ----------
themeContent.addEventListener("click", event => {
  const styleButton = event.target.closest("[data-theme-style]");
  if (styleButton) {
    state.themeStyle = styleButton.dataset.themeStyle;
    renderTheme();
    return;
  }
  const paletteButton = event.target.closest("[data-palette-index]");
  if (paletteButton) { openPaletteColor(Number(paletteButton.dataset.paletteIndex)); return; }
  const removeButton = event.target.closest("[data-palette-remove]");
  if (removeButton) { removePaletteColor(Number(removeButton.dataset.paletteRemove)); return; }
  const actionButton = event.target.closest("[data-action]");
  if (!actionButton) return;
  const action = actionButton.dataset.action;
  if (action === "apply-theme-style") applyThemeStyle(state.themeStyle);
  else if (action === "palette-add") openPaletteAdd();
  else if (action === "palette-reset") resetPalette();
});
themeContent.addEventListener("change", event => {
  const target = event.target;
  if (!target.matches("[data-theme-path]")) return;
  setThemePathValue(target.dataset.themePath, target.value);
});

// ---------- imagens, camadas e projeto ----------
function handleImageFile(event) {
  const input = event.target;
  const file = input.files?.[0];
  if (!file) return;
  input.value = "";
  if (file.size > 3 * 1024 * 1024) { toast("Use uma imagem com até 3 MB nesta etapa"); return; }
  const reader = new FileReader();
  reader.onload = () => {
    const node = selectedNode();
    if (!node) return;
    pushHistory();
    setPathValue("props.src", reader.result, { props: true });
    const target = nodeById(node.id);
    if (target) {
      const probe = new Image();
      probe.onload = () => {
        const current = nodeById(target.id);
        const iw = Number(probe.naturalWidth) || 0;
        const ih = Number(probe.naturalHeight) || 0;
        if (!current || iw <= 0 || ih <= 0) return;
        current.props.intrinsic = { w: iw, h: ih };
        settle();
        save(false);
        renderStage();
        updateSelectionSummary();
        if (state.activePanel === "properties") renderProperties();
      };
      probe.src = String(reader.result);
    }
    toast("Imagem adicionada (prévia local)");
  };
  reader.readAsDataURL(file);
}
layersList.addEventListener("click", event => {
  const select = event.target.closest("[data-layer-select]");
  const visible = event.target.closest("[data-layer-visible]");
  const lock = event.target.closest("[data-layer-lock]");
  const up = event.target.closest("[data-layer-up]");
  const down = event.target.closest("[data-layer-down]");
  if (select) { setSelected(select.dataset.layerSelect); return; }
  if (up) { moveLayer(up.dataset.layerUp, 1); return; }
  if (down) { moveLayer(down.dataset.layerDown, -1); return; }
  if (visible) {
    const node = nodeById(visible.dataset.layerVisible);
    if (!node) return;
    pushHistory();
    node.visible = !node.visible;
    applyMutation({ layers: true });
  }
  if (lock) {
    const node = nodeById(lock.dataset.layerLock);
    if (!node) return;
    pushHistory();
    node.locked = !node.locked;
    applyMutation({ layers: true });
  }
});
function newProject() {
  if (state.project.nodes.length && !confirm("Criar um projeto novo? O projeto atual continuará no histórico desta sessão.")) return;
  pushHistory();
  state.project = defaultProject();
  state.project.revision = state.revision;
  state.selectedId = null;
  state.lastSelectedId = null;
  state.reference = "";
  state.section = "Medidas";
  setPanelState("insert");
  settle();
  save(false);
  renderAll();
  toast("Novo projeto criado");
}
function exportProject() {
  const payload = { ...JSON.parse(JSON.stringify(state.project)), exportedAt: new Date().toISOString() };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "layout-studio-v3.1.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast("JSON exportado");
}
async function importProject(file) {
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const migrated = isLegacySchema(parsed);
    const normalized = normalizeProject(parsed);
    if (migrated) {
      try { localStorage.setItem(BACKUP_KEY, text); } catch { /* backup opcional */ }
    }
    pushHistory();
    state.project = normalized;
    state.revision = Math.max(state.revision || 0, Number(normalized.revision) || 0);
    state.selectedId = null;
    state.lastSelectedId = null;
    state.reference = "";
    state.section = "Medidas";
    settle();
    save(false);
    renderAll();
    toast(migrated ? "Projeto v3 migrado para v3.1 (backup guardado)" : "Projeto importado");
  } catch (error) {
    console.error(error);
    toast(`Importação falhou: ${error?.message || "JSON inválido"}`);
  }
}
async function enterPreview() {
  document.body.classList.add("preview");
  renderStage();
  requestAnimationFrame(fitStage);
  if (matchMedia("(orientation: landscape)").matches && document.documentElement.requestFullscreen) {
    try { await document.documentElement.requestFullscreen({ navigationUI: "hide" }); } catch { /* fullscreen opcional */ }
  }
}
async function exitPreview() {
  document.body.classList.remove("preview");
  if (document.fullscreenElement) {
    try { await document.exitFullscreen(); } catch { /* ignora */ }
  }
  renderAll();
  requestAnimationFrame(fitStage);
}

// ---------- controles gerais ----------
$("#tools").addEventListener("click", () => {
  drawer.hidden = !drawer.hidden;
  inspector.scrollTop = 0;
});
$("#screen").addEventListener("click", () => {
  drawer.hidden = true;
  setSelected(null);
});
$("#undoBtn").addEventListener("click", undo);
$("#redoBtn").addEventListener("click", redo);
$("#previewBtn").addEventListener("click", enterPreview);
$("#previewExit button").addEventListener("click", exitPreview);
$("#duplicateBtn").addEventListener("click", duplicateSelected);
$("#deleteBtn").addEventListener("click", deleteSelected);
$("#fitBtn").addEventListener("click", () => { state.zoom = 1; fitStage(); });
$("#gridBtn").addEventListener("click", event => {
  state.grid = !state.grid;
  event.currentTarget.classList.toggle("active", state.grid);
  renderOverlay();
});
$("#snapBtn").addEventListener("click", event => {
  state.snap = !state.snap;
  event.currentTarget.classList.toggle("active", state.snap);
  toast(state.snap ? "Magnetismo ativado" : "Magnetismo desativado");
});
$("#zoomOutBtn").addEventListener("click", () => { state.zoom = clamp(Math.round((state.zoom - 0.1) * 100) / 100, 0.5, 2.5); fitStage(); });
$("#zoomInBtn").addEventListener("click", () => { state.zoom = clamp(Math.round((state.zoom + 0.1) * 100) / 100, 0.5, 2.5); fitStage(); });
$("#newProjectBtn").addEventListener("click", newProject);
$("#saveBtn").addEventListener("click", () => save(true));
$("#exportBtn").addEventListener("click", exportProject);
$("#importBtn").addEventListener("click", () => $("#importFile").click());
$("#importFile").addEventListener("change", event => {
  const file = event.target.files?.[0];
  if (file) importProject(file);
  event.target.value = "";
});
for (const button of $$("[data-add]")) button.addEventListener("click", () => addNode(button.dataset.add));
for (const button of $$(".bottom-nav button")) button.addEventListener("click", () => setPanel(button.dataset.tab));

let resizeQueued = false;
function queueFit() {
  if (resizeQueued) return;
  resizeQueued = true;
  requestAnimationFrame(() => { resizeQueued = false; fitStage(); });
}
window.addEventListener("resize", queueFit);
window.visualViewport?.addEventListener("resize", queueFit);
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && document.body.classList.contains("preview")) exitPreview();
  else queueFit();
});

// ---------- projeto de exemplo e inicialização ----------
function createExample() {
  const player = makeNode("player");
  player.index = 0;
  const container = makeNode("container");
  container.name = "Faixa de informações";
  container.anchor = "tl";
  container.position = { x: 80, y: 760 };
  container.width = { mode: "fixed", value: 1760, min: null, max: null };
  container.height = { mode: "fixed", value: 250, min: null, max: null };
  container.index = 1;
  const title = makeNode("text", container.id);
  title.name = "Nome do canal";
  title.anchor = "tl";
  title.position = { x: 40, y: 35 };
  title.index = 0;
  title.props.text = "Nome do canal";
  title.style.color = "#ffffffff";
  applyTypographyStyle(title, state.project.theme, "h3");
  const program = makeNode("text", container.id);
  program.name = "Programa atual";
  program.anchor = "tl";
  program.position = { x: 40, y: 125 };
  program.index = 1;
  program.props.text = "Programa atual · A seguir";
  program.style.color = "#d4d7deff";
  applyTypographyStyle(program, state.project.theme, "h5");
  state.project.nodes.push(player, container, title, program);
  state.project = normalizeProject(state.project);
}

async function boot() {
  hydrateIcons();
  const info = load();
  if (!info.hadStored) createExample();
  try { await ensureFonts(); } catch { /* usa fonte de fallback */ }
  settle();
  if (info.migrated) {
    save(false);
    toast("Projeto v3 migrado para v3.1 (backup guardado)");
  } else if (!info.hadStored) {
    save(false);
    if (info.invalidPreserved) toast("Projeto local inválido preservado em backup; exemplo recriado");
  }
  renderAll();
  state.loaded = true;
  document.documentElement.dataset.ready = "1";
}

registerPwa();
boot();
