import fs from "node:fs";
import path from "node:path";

const html = fs.readFileSync("index.html", "utf8");
const css = fs.readFileSync("assets/styles.css", "utf8");
const app = fs.readFileSync("assets/app.js", "utf8");
const model = fs.readFileSync("assets/js/model.js", "utf8");
const layout = fs.readFileSync("assets/js/layout.js", "utf8");
const measure = fs.readFileSync("assets/js/measure.js", "utf8");
const icons = fs.readFileSync("assets/js/icons.js", "utf8");
const stageView = fs.readFileSync("assets/js/stage-view.js", "utf8");
const propsView = fs.readFileSync("assets/js/props-view.js", "utf8");
const format = fs.readFileSync("assets/js/format.js", "utf8");
const color = fs.readFileSync("assets/js/color.js", "utf8");
const colorPicker = fs.readFileSync("assets/js/color-picker.js", "utf8");
const themeView = fs.readFileSync("assets/js/theme-view.js", "utf8");
const workflow = fs.readFileSync(".github/workflows/validate.yml", "utf8");
const fonts = ["roboto", "roboto-condensed", "montserrat", "inter"];
const fontFiles = fonts.map(name => `assets/fonts/${name}.woff2`);

const checks = [
  ["título v3.1", html.includes("<title>Layout Studio 3.1</title>")],
  ["palco e overlays", html.includes('id="stage"') && html.includes('id="stageFrame"') && html.includes('id="selectionOverlay"')],
  ["guias em SVG", html.includes('<svg id="guides"')],
  ["régua fixa removida", !html.includes('id="rulers"') && !html.includes("Réguas") && !css.includes(".rulers") && !app.includes("drawGuides")],
  ["painel propriedades", html.includes('data-panel="properties"')],
  ["sem fontes externas", !html.includes("fonts.googleapis") && !html.includes("fonts.gstatic") && !css.includes("fonts.googleapis") && !css.includes("https://")],
  ["fontes locais empacotadas", fonts.every(f => css.includes(`fonts/${f}.woff2`)) && fontFiles.every(f => fs.existsSync(f) && fs.statSync(f).size > 1000)],
  ["@font-face variável", (css.match(/@font-face/g) || []).length >= fonts.length && css.includes("font-weight:100 900")],
  ["ícones SVG locais", icons.includes("export const ICON_PATHS") && icons.includes("export function icon") && !css.includes("Material Symbols")],
  ["schema v3.1 no modelo", model.includes('export const SCHEMA = "layout-studio/v3.1"') && model.includes("export const VERSION = 4")],
  ["legado v3 reconhecido na migração", model.includes('LEGACY_SCHEMA = "layout-studio/v3"') && model.includes("export function isLegacySchema")],
  ["backup e revisão", model.includes("BACKUP_KEY") && app.includes("STORAGE_KEY") && app.includes("BACKUP_KEY") && app.includes("revision")],
  ["resolução lógica 1920×1080", model.includes("LOGICAL_WIDTH = 1920") && model.includes("LOGICAL_HEIGHT = 1080")],
  ["motor de layout puro", ["resolveLayout", "settleProject", "anchorLimits", "fixedBounds", "insetOf"].every(name => layout.includes(`export function ${name}`))],
  ["modos de tamanho", layout.includes('"match"') && layout.includes('"wrap"') && layout.includes('"fixed"') && model.includes('"wrap"') && model.includes('"match"')],
  ["âncoras de 9 pontos", model.includes("export const ANCHORS") && ["tl", "tc", "tr", "ml", "c", "mr", "bl", "bc", "br"].every(k => model.includes(`${k}:`))],
  ["inspetor de âncora 3×3", propsView.includes("anchor-grid") && propsView.includes("anchorLimits") && propsView.includes("position.x") && propsView.includes("position.y")],
  ["medição de texto no DOM", measure.includes("createDomMeasurer") && measure.includes("ensureFonts")],
  ["guias fora da escala", stageView.includes("renderOverlayView") && stageView.includes("guide-cota") && stageView.includes("selection-box")],
  ["régua de guias sem canvas antigo", stageView.includes("guides.replaceChildren") && !html.includes('<canvas id="guides"')],
  ["player na raiz e index", model.includes('type === "player"') && model.includes("function reindex") && app.includes("moveLayer")],
  ["migração z -> index", model.includes("legacyOrder") && model.includes("reindex(nodes)")],
  ["undo/redo", app.includes("function undo()") && app.includes("function redo()")],
  ["importação/exportação JSON", app.includes("function exportProject()") && app.includes("async function importProject")],
  ["erro de importação preserva projeto", app.includes("Importação falhou")],
  ["PWA instalável", html.includes('rel="manifest"') && fs.existsSync("manifest.webmanifest") && fs.existsSync("sw.js") && app.includes("./js/pwa.js") && fs.existsSync("assets/icons/icon-192.png") && fs.existsSync("assets/icons/icon-512.png")],
  ["layout responsivo", css.includes("@media") && css.includes(".workspace") && html.includes("viewport-fit=cover")],
  ["prévia sem Fullscreen API (barras do sistema visíveis)", app.includes("enterPreview") && app.includes("exitPreview") && !app.includes("requestFullscreen") && !app.includes("fullscreenchange") && html.includes('id="previewExit"')],
  ["módulos presentes", ["format.js", "icons.js", "props-view.js", "stage-view.js", "color.js", "color-picker.js", "theme-view.js"].every(f => fs.existsSync(path.join("assets/js", f)))],
  ["app importa módulos", ["model.js", "layout.js", "measure.js", "stage-view.js", "props-view.js", "theme-view.js", "color-picker.js", "color.js"].every(f => app.includes(`./js/${f}`))],
  ["painel de tema na navegação", html.includes('data-panel="theme"') && html.includes('id="themeContent"') && html.includes('data-tab="theme"') && app.includes("renderTheme")],
  ["tipografia do tema", model.includes("TEXT_STYLE_KEYS") && model.includes("applyTypographyStyle") && model.includes("textStyleOverrides") && themeView.includes("type-chip") && themeView.includes("data-theme-path")],
  ["vínculo de estilo no nó", app.includes('case "textStyle"') && propsView.includes('data-path="textStyle"') && propsView.includes("textStyleOverrides")],
  ["paleta editável e recentes", themeView.includes("palette-editor") && app.includes("palette-add") && app.includes("palette-reset") && app.includes("layout-studio-v3-recent-colors")],
  ["seletor de cor circular", html.includes('id="colorPicker"') && html.includes('id="colorWheel"') && html.includes('id="colorInput"') && colorPicker.includes("export function createColorPicker") && colorPicker.includes("parseColor") && app.includes("openColorTarget")],
  ["cores aceitam CSS amplo", /from "\.\/color\.js(\?v=\d+)?"/.test(model) && color.includes("NAMED_COLORS") && color.includes("parseHslFunction") && color.includes("parseRgbFunction")],
  ["alinhamento compacto por posição", propsView.includes("align-btn") && propsView.includes("align-row") && propsView.includes("ALIGN_ICON") && css.includes(".align-btn") && ["align_left", "align_h_center", "align_right", "align_top", "align_v_center", "align_bottom"].every(name => icons.includes(`"${name}"`))],
  ["passos por clique e por toque", app.includes("function stepClick") && app.includes("function commitStep") && app.includes("function stepConfig") && css.includes("user-select:none")],
  ["CI cobre os novos módulos", ["color", "color-picker", "theme-view"].every(f => workflow.includes(f))],
  ["recursos versionados no cache", /assets\/app\.js\?v=\d+/.test(html) && /assets\/styles\.css\?v=\d+/.test(html) && [app, layout, model, stageView, propsView, themeView, colorPicker, format].every(src => !/from "\.\/[^"]+\.js"/.test(src))],
  ["guias não cobrem a seleção", stageView.includes("placeLabel") && stageView.includes("fits(") && !stageView.includes("resize-handle") && !css.includes(".resize-handle")],
  ["checkbox e radio no catálogo", html.includes('data-add="checkbox"') && html.includes('data-add="radio"') && model.includes('"checkbox"') && model.includes('"radio"') && icons.includes('"check_box"') && icons.includes('"radio_button_checked"') && format.includes('checkbox: "Checkbox"') && format.includes('radio: "Radio"')],
  ["estados normalizados no modelo", model.includes("export const STATE_KEYS") && model.includes("export function normalizeStates") && model.includes("export function normalizeTransition") && model.includes('"focused"') && model.includes('"disabled"')],
  ["aba Estados no inspetor", propsView.includes("state-field") && propsView.includes("data-preview-state") && propsView.includes("data-edit-state") && propsView.includes('stepper("Transição (ms)", "transition"') && app.includes("setPreviewState") && app.includes("clearStateOverride")],
  ["efeitos de sombra e escala no palco", stageView.includes("effectiveStyle") && stageView.includes("boxShadow") && stageView.includes("scale(") && stageView.includes("node-control") && app.includes("style.effects.shadow") && model.includes("effects")],
  ["estado simulado não altera o JSON", app.includes("previewState") && propsView.includes("previewState = null")],
  ["barra de abas acima do painel (nunca coberta)", html.indexOf('class="bottom-nav"') > html.indexOf('id="selectionBar"') && html.indexOf('class="bottom-nav"') < html.indexOf('id="inspector"')],
  ["controles compactos", css.includes("min-height:34px") && css.includes("repeat(4,minmax(0,1fr))") && !css.includes("min-height:40px;padding:8px") && !css.includes("min-height:48px")],
  ["conteúdo sempre dentro da caixa", css.includes(".color-hex{flex:1;min-width:0") && !css.includes("top:-5px;right:-5px") && !css.includes("top:-6px;right:-6px") && css.includes(".resolved-chip{display:flex;align-items:center;justify-content:center;min-height:30px;min-width:0")]
];

const failed = checks.filter(([, ok]) => !ok);
for (const [name, ok] of checks) console.log(`${ok ? "OK" : "FAIL"} - ${name}`);
if (failed.length) {
  console.error(`Falharam ${failed.length} verificações.`);
  process.exit(1);
}
console.log("Smoke tests concluídos.");

// Chrome já instalado no executor Linux do GitHub.
if (process.env.GITHUB_ACTIONS === "true") await import("./mobile.mjs");
