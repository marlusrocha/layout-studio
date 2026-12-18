export const round2 = value => Math.round(value * 100) / 100;
export const round3 = value => Math.round(value * 1000) / 1000;

export const fmt = value => {
  const n = Number(value);
  if (!Number.isFinite(n)) return "0";
  return String(Math.round(n * 100) / 100);
};

export const fmtInt = value => String(Math.round(Number(value) || 0));

export const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
}[ch]));

export const FONT_OPTIONS = [
  ["roboto", "Roboto"],
  ["roboto-condensed", "Roboto Condensed"],
  ["montserrat", "Montserrat"],
  ["inter", "Inter"],
  ["sans-serif", "Sistema"]
];

export const MODE_OPTIONS = [
  ["fixed", "Fixo"],
  ["wrap", "Automático"],
  ["match", "Preencher"]
];

export const TYPE_LABELS = {
  text: "Elemento", button: "Elemento", icon: "Ícone",
  image: "Imagem", container: "Contêiner", player: "Player",
  checkbox: "Checkbox", radio: "Radio"
};

export const TYPE_ICONS = {
  text: "title", button: "smart_button", icon: "star",
  image: "image", container: "crop_free", player: "live_tv",
  checkbox: "check_box", radio: "radio_button_checked"
};
