// Modelos HTML do inspetor de propriedades (sem estado nem eventos).
import {
  ANCHOR_KEYS, ANCHOR_LABELS, normalizeColor,
  TEXT_STYLE_KEYS, TEXT_STYLE_LABELS, textStyleOverrides
} from "./model.js?v=36";
import { anchorLimits, fixedBounds } from "./layout.js?v=36";
import { fmt, escapeHtml, FONT_OPTIONS, MODE_OPTIONS, TYPE_LABELS } from "./format.js?v=36";
import { ICON_PATHS, icon } from "./icons.js?v=36";

function stepper(label, path, value, step = 1, min = -99999, max = 99999) {
  return `<div class="field"><label>${escapeHtml(label)}</label><div class="stepper">
    <button type="button" data-step-path="${path}" data-step-delta="-${step}" data-min="${fmt(min)}" data-max="${fmt(max)}" aria-label="Diminuir ${escapeHtml(label)}">−</button>
    <input aria-label="${escapeHtml(label)}" type="number" inputmode="decimal" step="${step}" data-path="${path}" data-min="${fmt(min)}" data-max="${fmt(max)}" value="${escapeHtml(fmt(value))}">
    <button type="button" data-step-path="${path}" data-step-delta="${step}" data-min="${fmt(min)}" data-max="${fmt(max)}" aria-label="Aumentar ${escapeHtml(label)}">+</button>
  </div></div>`;
}

function stepperRow(label, path, value, step, min, max) {
  return `<div class="stepper-row"><span class="stepper-label">${escapeHtml(label)}</span><div class="stepper">
    <button type="button" data-step-path="${path}" data-step-delta="-${step}" data-min="${fmt(min)}" data-max="${fmt(max)}" aria-label="Diminuir ${escapeHtml(label)}">−</button>
    <input aria-label="${escapeHtml(label)}" type="number" inputmode="decimal" step="${step}" data-path="${path}" data-min="${fmt(min)}" data-max="${fmt(max)}" value="${escapeHtml(fmt(value))}">
    <button type="button" data-step-path="${path}" data-step-delta="${step}" data-min="${fmt(min)}" data-max="${fmt(max)}" aria-label="Aumentar ${escapeHtml(label)}">+</button>
  </div></div>`;
}

function inputField(label, path, value, type = "text", extra = "") {
  let shown = value;
  if (type === "color") shown = normalizeColor(value, "#000000ff").slice(0, 7);
  return `<div class="field"><label>${escapeHtml(label)}</label><input data-path="${path}" type="${type}" value="${escapeHtml(shown)}" ${extra}></div>`;
}

// Campo de cor com prévia (abre o seletor circular); aceita alfa e transparente.
function colorField(label, path, value, extra = "") {
  const hex = normalizeColor(value, "#000000ff");
  const shown = hex.endsWith("00") ? "transparente" : hex;
  return `<div class="field"><label>${escapeHtml(label)}</label><button type="button" class="color-control" data-color-path="${path}" data-color-value="${hex}" aria-label="${escapeHtml(label)}: ${hex}"><span class="swatch color-swatch" style="--swatch:${hex}"></span><span class="color-hex">${escapeHtml(shown)}</span></button></div>`;
}

function selectField(label, path, value, options, extra = "") {
  return `<div class="field"><label>${escapeHtml(label)}</label><select data-path="${path}" ${extra}>${options.map(([v, t]) => `<option value="${escapeHtml(v)}" ${String(v) === String(value) ? "selected" : ""}>${escapeHtml(t)}</option>`).join("")}</select></div>`;
}

function axisCard(label, axis, node, res, parentContent) {
  const size = node[axis];
  const margin = Math.max(0, Number(node.style.margin) || 0);
  const available = (axis === "width" ? parentContent.w : parentContent.h) - 2 * margin;
  const dim = axis === "width" ? res.w : res.h;
  const b = fixedBounds(size, available);
  const control = size.mode === "fixed"
    ? `<div class="stepper">
        <button type="button" data-step-path="${axis}.value" data-step-delta="-1" data-min="${fmt(b.min)}" data-max="${fmt(b.max)}" aria-label="Diminuir ${axis === "width" ? "largura" : "altura"}">−</button>
        <input aria-label="${axis === "width" ? "Largura" : "Altura"} fixa" type="number" inputmode="decimal" data-path="${axis}.value" data-min="${fmt(b.min)}" data-max="${fmt(b.max)}" value="${escapeHtml(fmt(size.value))}">
        <button type="button" data-step-path="${axis}.value" data-step-delta="1" data-min="${fmt(b.min)}" data-max="${fmt(b.max)}" aria-label="Aumentar ${axis === "width" ? "largura" : "altura"}">+</button>
      </div>`
    : `<output class="resolved-chip">${fmt(dim)} px · ${size.mode === "wrap" ? "conteúdo" : "pai"}</output>`;
  return `<div class="field full axis-card" data-axis="${axis}">
    <label>${label}</label>
    <div class="size-grid">
      <select data-path="${axis}.mode" aria-label="Modo de ${label}">
        ${MODE_OPTIONS.map(([v, t]) => `<option value="${v}" ${v === size.mode ? "selected" : ""}>${t}</option>`).join("")}
      </select>
      ${control}
    </div>
    <div class="bound-grid">
      <label>Mín <input type="number" inputmode="decimal" data-path="${axis}.min" min="0" step="1" placeholder="—" value="${size.min != null ? escapeHtml(fmt(size.min)) : ""}" aria-label="Mínimo de ${label}"></label>
      <label>Máx <input type="number" inputmode="decimal" data-path="${axis}.max" min="0" step="1" placeholder="—" value="${size.max != null ? escapeHtml(fmt(size.max)) : ""}" aria-label="Máximo de ${label}"></label>
    </div>
  </div>`;
}

function dimensionsSection(node, res) {
  const limits = anchorLimits(res);
  const anchors = ANCHOR_KEYS.map(key => `<button type="button" class="anchor-btn ${node.anchor === key ? "active" : ""}" data-action="anchor:${key}" aria-label="${escapeHtml(ANCHOR_LABELS[key])}" title="${escapeHtml(ANCHOR_LABELS[key])}"><span class="anchor-dot"></span></button>`).join("");
  return `<section class="property-section">
    <h3>Posição e tamanho</h3>
    <div class="property-grid">
      ${axisCard("Largura", "width", node, res, res.parentContent)}
      ${axisCard("Altura", "height", node, res, res.parentContent)}
      <div class="field full">
        <label>Ponto de referência</label>
        <div class="anchor-row">
          <div class="anchor-grid" role="group" aria-label="Ponto de referência">${anchors}</div>
          <div class="pos-fields">
            ${stepperRow("X", "position.x", res.anchorRelX, 1, limits.minX, limits.maxX)}
            ${stepperRow("Y", "position.y", res.anchorRelY, 1, limits.minY, limits.maxY)}
          </div>
        </div>
      </div>
      <p class="hint full">X e Y indicam onde a âncora fica na área útil do pai (${fmt(res.parentContent.w)}×${fmt(res.parentContent.h)}). As cotas acompanham o arraste em tempo real.</p>
    </div>
  </section>`;
}

// Alinhamento em duas faixas curtas (horizontal/vertical), uma posição por botão.
const ALIGN_GROUPS = [
  ["Horizontal", [["Esquerda", "Esq.", "à esquerda"], ["Centro X", "Centro", "ao centro horizontal"], ["Direita", "Dir.", "à direita"]]],
  ["Vertical", [["Topo", "Topo", "ao topo"], ["Centro Y", "Centro", "ao centro vertical"], ["Base", "Base", "à base"]]]
];
const ALIGN_ICON = {
  Esquerda: "align_left", "Centro X": "align_h_center", Direita: "align_right",
  Topo: "align_top", "Centro Y": "align_v_center", Base: "align_bottom"
};

function alignmentSection(node, res, siblings, reference, parentName) {
  const parentLabel = res.parentId ? (parentName || "Pai") : "Tela";
  const options = siblings.map((n, i) => `<option value="${escapeHtml(n.id)}" ${reference === n.id ? "selected" : ""}>${i + 1} · ${escapeHtml(n.name)}</option>`).join("");
  const row = (caption, items) => `<div class="align-row">
    <span class="align-caption">${caption}</span>
    ${items.map(([action, short, title]) => `<button type="button" class="align-btn" data-action="align:${action}" aria-label="Alinhar ${escapeHtml(title)}" title="${escapeHtml(title)}">${icon(ALIGN_ICON[action])}<small>${short}</small></button>`).join("")}
  </div>`;
  return `<section class="property-section">
    <h3>Alinhar em relação a</h3>
    <div class="property-grid align-grid">
      <div class="field full">
        <label for="reference">Referência</label>
        <select id="reference">
          <option value="">${escapeHtml(parentLabel)} (pai)</option>${options}
        </select>
      </div>
      ${row(ALIGN_GROUPS[0][0], ALIGN_GROUPS[0][1])}
      ${row(ALIGN_GROUPS[1][0], ALIGN_GROUPS[1][1])}
      <p class="hint full">A âncora é ajustada junto.</p>
    </div>
  </section>`;
}

function styleSection(node) {
  const st = node.style;
  return `<section class="property-section">
    <h3>Estilo</h3>
    <div class="property-grid">
      ${colorField("Fundo", "style.background", st.background)}
      ${colorField("Cor", "style.color", st.color)}
      ${stepper("Opacidade", "style.opacity", st.opacity, 1, 0, 100)}
      ${stepper("Cantos", "style.radius", st.radius, 1, 0, 300)}
      ${stepper("Borda", "style.border.width", st.border.width, 1, 0, 50)}
      ${colorField("Cor da borda", "style.border.color", st.border.color)}
      <button type="button" data-action="clear">Fundo transparente</button>
      ${selectField("Traço", "style.border.style", st.border.style, [["solid", "Contínuo"], ["dashed", "Tracejado"], ["dotted", "Pontilhado"]])}
    </div>
  </section>`;
}

function spacingSection(node) {
  const st = node.style;
  return `<section class="property-section">
    <h3>Espaçamento</h3>
    <div class="property-grid">
      ${stepper("Padding", "style.padding", st.padding, 1, 0, 200)}
      ${stepper("Margem externa", "style.margin", st.margin, 1, 0, 200)}
      <p class="hint full">Padding e borda ficam dentro da caixa. A margem externa reduz a área útil nos dois lados e desloca a origem do filho.</p>
    </div>
  </section>`;
}

function textSection(node, project) {
  const font = node.style.font;
  const text = node.style.text;
  const weightOptions = [["400", "Normal"], ["500", "Médio"], ["600", "Semibold"], ["700", "Negrito"]];
  const token = node.textStyle && project.theme.typography[node.textStyle] ? node.textStyle : "";
  const styleOptions = [["", "Livre (sem vínculo)"], ...TEXT_STYLE_KEYS.map(key => [key, `${TEXT_STYLE_LABELS[key]} · ${fmt(project.theme.typography[key].size)} px`])];
  const overrides = token ? textStyleOverrides(node, project.theme, token) : [];
  const styleHint = token
    ? `Vinculado a <strong>${escapeHtml(TEXT_STYLE_LABELS[token])}</strong>.${overrides.length ? ` Sobrescrito em: ${escapeHtml(overrides.join(", "))}.` : " Ajustes no tema atualizam este texto."}`
    : "Livre: escolha um estilo do tema ou ajuste os campos manualmente.";
  return `<section class="property-section">
    <h3>Texto</h3>
    <div class="property-grid">
      <div class="field full"><label>Conteúdo</label><textarea data-path="props.text" rows="2">${escapeHtml(node.props.text)}</textarea></div>
      <div class="field full"><label>Estilo do tema</label>
        <div class="style-row">
          <select data-path="textStyle" aria-label="Estilo do tema">${styleOptions.map(([v, textLabel]) => `<option value="${escapeHtml(v)}" ${v === token ? "selected" : ""}>${escapeHtml(textLabel)}</option>`).join("")}</select>
          ${token ? `<button type="button" data-action="theme:edit">Editar tema</button>` : ""}
        </div>
        <p class="hint">${styleHint}</p>
      </div>
      ${selectField("Fonte", "style.font.family", font.family, FONT_OPTIONS)}
      ${stepper("Tamanho avulso", "style.font.size", font.size, 1, 8, 480)}
      ${selectField("Peso", "style.font.weight", font.weight, weightOptions)}
      ${selectField("Estilo", "style.font.style", font.style, [["normal", "Normal"], ["italic", "Itálico"]])}
      ${stepper("Entrelinha", "style.text.leading", text.leading, 0.05, 0.5, 4)}
      ${stepper("Entre letras", "style.text.tracking", text.tracking, 0.5, -20, 100)}
      ${selectField("Alinhamento", "style.text.align", text.align, [["left", "Esquerda"], ["center", "Centro"], ["right", "Direita"]])}
      ${selectField("Vertical", "style.text.vertical", text.vertical, [["top", "Topo"], ["center", "Centro"], ["bottom", "Base"]])}
      ${selectField("Quebra", "style.text.wrap", text.wrap, [["auto", "Automática"], ["none", "Sem quebra"], ["manual", "Manual (linhas)"]])}
      ${selectField("Excesso", "style.text.overflow", text.overflow, [["clip", "Cortar"], ["ellipsis", "Reticências"], ["shrink", "Reduzir"], ["scroll", "Rolar (prévia)"]])}
      ${selectField("Caixa", "style.text.transform", text.transform, [["none", "Original"], ["uppercase", "Maiúsculas"], ["lowercase", "Minúsculas"], ["capitalize", "Iniciais"]])}
      <div class="field"><label>Decoração</label><select data-path="style.text.decoration">${[["none", "Nenhuma"], ["underline", "Sublinhado"], ["line-through", "Tachado"]].map(([v, t]) => `<option value="${v}" ${text.decoration === v ? "selected" : ""}>${t}</option>`).join("")}</select></div>
    </div>
  </section>`;
}

function iconTypographySection(node) {
  return `<section class="property-section">
    <h3>Ícone</h3>
    <div class="property-grid">
      ${stepper("Tamanho", "style.font.size", node.style.font.size, 1, 8, 480)}
      <p class="hint full">Os ícones são SVGs locais; a cor vem do estilo do elemento.</p>
    </div>
  </section>`;
}

function elementSection(node, project, descendants) {
  const invalid = new Set([node.id, ...descendants]);
  const containers = project.nodes.filter(n => n.type === "container" && !invalid.has(n.id));
  const parentField = node.type === "player"
    ? `<div class="field"><label>Pai</label><input value="Tela (player fica na raiz)" disabled></div>`
    : selectField("Pai", "parentId", node.parentId || "", [["", "Tela"], ...containers.map(n => [n.id, n.name])]);
  const extras = [];
  if (node.type === "image") {
    extras.push(`<div class="field full"><label>Arquivo de imagem</label><input id="imageFile" type="file" accept="image/*"></div>`);
    extras.push(selectField("Ajuste", "props.fit", node.props.fit, [["cover", "Preencher"], ["contain", "Conter"], ["fill", "Esticar"]]));
  }
  if (node.type === "icon") {
    extras.push(selectField("Ícone", "props.icon", node.props.icon, Object.keys(ICON_PATHS).map(name => [name, name])));
  }
  return `<section class="property-section">
    <h3>${TYPE_LABELS[node.type] || "Elemento"} · ${escapeHtml(node.type)}</h3>
    <div class="property-grid">
      ${inputField("Nome", "name", node.name)}
      ${parentField}
      ${extras.join("")}
    </div>
  </section>`;
}

function behaviorSection(node) {
  return `<section class="property-section">
    <h3>Comportamento</h3>
    <div class="property-grid">
      <div class="field full"><div class="toggle-row">
        <button type="button" data-action="toggle-visible" class="${node.visible ? "active" : ""}">Visível</button>
        <button type="button" data-action="toggle-locked" class="${node.locked ? "active" : ""}">Bloqueado</button>
        <button type="button" data-action="to-root" ${node.parentId ? "" : "disabled"}>Mover para tela</button>
      </div></div>
    </div>
  </section>`;
}

function screenHtml(project) {
  return `<section class="property-section">
    <h3>Tela</h3>
    <div class="property-grid">
      ${colorField("Fundo", "canvas.background", project.canvas.background)}
      ${stepper("Grade", "canvas.gridSize", project.canvas.gridSize, 5, 5, 200)}
      <div class="field full"><label>Resolução lógica</label><input value="1920 × 1080 (fixa)" disabled></div>
    </div>
  </section>`;
}

export function buildPropertiesView({ node, res, project, section, reference, siblings, parentName, descendants }) {
  if (!node || !res) return { section, html: screenHtml(project) };
  const groups = {};
  groups["Medidas"] = dimensionsSection(node, res);
  groups["Alinhar"] = alignmentSection(node, res, siblings, reference, parentName);
  groups["Estilo"] = styleSection(node);
  groups["Espaço"] = spacingSection(node);
  const typeTab = TYPE_LABELS[node.type] || "Elemento";
  const element = elementSection(node, project, descendants);
  const behavior = behaviorSection(node);
  if (node.type === "text" || node.type === "button") {
    groups["Texto"] = textSection(node, project);
    groups["Elemento"] = element + behavior;
  } else if (node.type === "icon") {
    groups[typeTab] = element + iconTypographySection(node) + behavior;
  } else {
    groups[typeTab] = element + behavior;
  }
  const active = Object.hasOwn(groups, section) ? section : "Medidas";
  const tabs = `<div id="tabs">${Object.keys(groups).map(name => `<button type="button" data-section="${escapeHtml(name)}" class="${name === active ? "active" : ""}">${escapeHtml(name)}</button>`).join("")}</div>`;
  return { section: active, html: tabs + groups[active] };
}
