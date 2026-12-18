// Modelos HTML do painel Tema: tipografia Título 1–6/Corpo/Legenda e paleta editável.
import { TEXT_STYLE_KEYS, TEXT_STYLE_LABELS, typographyStyle } from "./model.js?v=37";
import { FONT_OPTIONS, escapeHtml, fmt } from "./format.js?v=37";
import { fontStack } from "./measure.js?v=37";

const WEIGHT_OPTIONS = [["400", "Normal"], ["500", "Médio"], ["600", "Semibold"], ["700", "Negrito"]];
const TRANSFORM_OPTIONS = [["none", "Original"], ["uppercase", "Maiúsculas"], ["lowercase", "Minúsculas"], ["capitalize", "Iniciais"]];

function typeChip(theme, key, active) {
  const t = typographyStyle(theme, key);
  const size = Math.max(11, Math.min(17, Math.round(t.size / 4)));
  return `<button type="button" class="type-chip ${key === active ? "active" : ""}" data-theme-style="${key}">
    <span style="font-family:${fontStack(t.family)};font-size:${size}px;font-weight:${t.weight};line-height:1.1">${escapeHtml(TEXT_STYLE_LABELS[key])}</span>
    <small>${fmt(t.size)} px · ${escapeHtml(t.weight)}</small>
  </button>`;
}

function typographySection(theme, active, selectedNode) {
  const t = typographyStyle(theme, active);
  const canApply = Boolean(selectedNode && ["text", "button", "checkbox", "radio"].includes(selectedNode.type));
  const linked = canApply && selectedNode.textStyle === active;
  const label = TEXT_STYLE_LABELS[active];
  const field = (name, title, control) => `<div class="field"><label>${escapeHtml(title)}</label>${control}</div>`;
  const select = (name, value, options) => `<select data-theme-path="typography.${active}.${name}">${options.map(([v, text]) => `<option value="${escapeHtml(v)}" ${String(v) === String(value) ? "selected" : ""}>${escapeHtml(text)}</option>`).join("")}</select>`;
  const number = (name, value, step, min, max) => `<input type="number" inputmode="decimal" data-theme-path="typography.${active}.${name}" step="${step}" min="${min}" max="${max}" value="${escapeHtml(fmt(value))}">`;
  const previewStyle = [
    `font-family:${fontStack(t.family)}`,
    `font-size:${Math.max(12, Math.min(44, t.size))}px`,
    `font-weight:${t.weight}`,
    `line-height:${t.leading}`,
    `letter-spacing:${t.tracking}px`,
    `text-transform:${t.transform}`
  ].join(";");
  return `<section class="property-section">
    <h3>Tipografia do tema</h3>
    <div class="type-chips" role="tablist" aria-label="Estilos de texto">
      ${TEXT_STYLE_KEYS.map(key => typeChip(theme, key, active)).join("")}
    </div>
    <div class="type-preview" style="${previewStyle}">${escapeHtml(label)} · Aa Bb Cc 123</div>
    <div class="property-grid type-editor">
      ${field("family", "Fonte", select("family", t.family, FONT_OPTIONS))}
      ${field("size", "Tamanho", number("size", t.size, 1, 8, 240))}
      ${field("weight", "Peso", select("weight", t.weight, WEIGHT_OPTIONS))}
      ${field("leading", "Entrelinha", number("leading", t.leading, 0.05, 0.5, 4))}
      ${field("tracking", "Entre letras", number("tracking", t.tracking, 0.5, -20, 100))}
      ${field("transform", "Caixa", select("transform", t.transform, TRANSFORM_OPTIONS))}
      <div class="field full">
        <button type="button" class="primary wide" data-action="apply-theme-style" ${canApply ? "" : "disabled"}>${linked ? "Reaplicar ao selecionado" : "Aplicar ao selecionado"}</button>
        <p class="hint">${canApply ? (linked ? "O elemento selecionado usa este estilo. Alterar o tema atualiza os textos vinculados que não tiverem sobrescritas." : "O estilo será vinculado ao elemento selecionado; ajustes locais posteriores viram sobrescritas.") : "Selecione um texto ou botão para aplicar este estilo."}</p>
      </div>
    </div>
  </section>`;
}

function paletteSection(theme) {
  const palette = Array.isArray(theme.palette) ? theme.palette : [];
  const items = palette.map((color, index) => `<div class="palette-item">
    <button type="button" class="swatch" data-palette-index="${index}" style="--swatch:${color}" aria-label="Editar cor ${index + 1} da paleta" title="${escapeHtml(color)}"></button>
    <button type="button" class="palette-remove" data-palette-remove="${index}" aria-label="Remover cor ${index + 1} da paleta" ${palette.length <= 1 ? "disabled" : ""}>×</button>
  </div>`).join("");
  return `<section class="property-section">
    <h3>Paleta de cores</h3>
    <div class="property-grid">
      <div class="palette-editor full">
        ${items}
        <button type="button" class="palette-add" data-action="palette-add" aria-label="Adicionar cor à paleta">+</button>
      </div>
      <div class="field full palette-actions">
        <button type="button" data-action="palette-reset">Restaurar padrões</button>
      </div>
      <p class="hint full">Toque em uma cor para editar (roda cromática, hex, rgb, hsl ou nome). As cores usadas nos elementos são gravadas resolvidas em #rrggbbaa.</p>
    </div>
  </section>`;
}

export function buildThemeView({ project, selectedStyle = "h1", selectedNode = null }) {
  const theme = project.theme;
  const active = TEXT_STYLE_KEYS.includes(selectedStyle) ? selectedStyle : "h1";
  return {
    active,
    html: `${typographySection(theme, active, selectedNode)}${paletteSection(theme)}`
  };
}
