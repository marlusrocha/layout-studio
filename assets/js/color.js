// Utilitários de cor puros (sem DOM): parse CSS, conversões HSL/RGB e contraste.
// Cores canônicas são sempre #rrggbbaa; nomes/rgb()/hsl() são aceitos na entrada.

export const NAMED_COLORS = {
  aliceblue: "#f0f8ff", antiquewhite: "#faebd7", aqua: "#00ffff", aquamarine: "#7fffd4",
  azure: "#f0ffff", beige: "#f5f5dc", bisque: "#ffe4c4", black: "#000000",
  blanchedalmond: "#ffebcd", blue: "#0000ff", blueviolet: "#8a2be2", brown: "#a52a2a",
  burlywood: "#deb887", cadetblue: "#5f9ea0", chartreuse: "#7fff00", chocolate: "#d2691e",
  coral: "#ff7f50", cornflowerblue: "#6495ed", cornsilk: "#fff8dc", crimson: "#dc143c",
  cyan: "#00ffff", darkblue: "#00008b", darkcyan: "#008b8b", darkgoldenrod: "#b8860b",
  darkgray: "#a9a9a9", darkgreen: "#006400", darkgrey: "#a9a9a9", darkkhaki: "#bdb76b",
  darkmagenta: "#8b008b", darkolivegreen: "#556b2f", darkorange: "#ff8c00", darkorchid: "#9932cc",
  darkred: "#8b0000", darksalmon: "#e9967a", darkseagreen: "#8fbc8f", darkslateblue: "#483d8b",
  darkslategray: "#2f4f4f", darkslategrey: "#2f4f4f", darkturquoise: "#00ced1", darkviolet: "#9400d3",
  deeppink: "#ff1493", deepskyblue: "#00bfff", dimgray: "#696969", dimgrey: "#696969",
  dodgerblue: "#1e90ff", firebrick: "#b22222", floralwhite: "#fffaf0", forestgreen: "#228b22",
  fuchsia: "#ff00ff", gainsboro: "#dcdcdc", ghostwhite: "#f8f8ff", gold: "#ffd700",
  goldenrod: "#daa520", gray: "#808080", green: "#008000", greenyellow: "#adff2f",
  grey: "#808080", honeydew: "#f0fff0", hotpink: "#ff69b4", indianred: "#cd5c5c",
  indigo: "#4b0082", ivory: "#fffff0", khaki: "#f0e68c", lavender: "#e6e6fa",
  lavenderblush: "#fff0f5", lawngreen: "#7cfc00", lemonchiffon: "#fffacd", lightblue: "#add8e6",
  lightcoral: "#f08080", lightcyan: "#e0ffff", lightgoldenrodyellow: "#fafad2", lightgray: "#d3d3d3",
  lightgreen: "#90ee90", lightgrey: "#d3d3d3", lightpink: "#ffb6c1", lightsalmon: "#ffa07a",
  lightseagreen: "#20b2aa", lightskyblue: "#87cefa", lightslategray: "#778899", lightslategrey: "#778899",
  lightsteelblue: "#b0c4de", lightyellow: "#ffffe0", lime: "#00ff00", limegreen: "#32cd32",
  linen: "#faf0e6", magenta: "#ff00ff", maroon: "#800000", mediumaquamarine: "#66cdaa",
  mediumblue: "#0000cd", mediumorchid: "#ba55d3", mediumpurple: "#9370db", mediumseagreen: "#3cb371",
  mediumslateblue: "#7b68ee", mediumspringgreen: "#00fa9a", mediumturquoise: "#48d1cc", mediumvioletred: "#c71585",
  midnightblue: "#191970", mintcream: "#f5fffa", mistyrose: "#ffe4e1", moccasin: "#ffe4b5",
  navajowhite: "#ffdead", navy: "#000080", oldlace: "#fdf5e6", olive: "#808000",
  olivedrab: "#6b8e23", orange: "#ffa500", orangered: "#ff4500", orchid: "#da70d6",
  palegoldenrod: "#eee8aa", palegreen: "#98fb98", paleturquoise: "#afeeee", palevioletred: "#db7093",
  papayawhip: "#ffefd5", peachpuff: "#ffdab9", peru: "#cd853f", pink: "#ffc0cb",
  plum: "#dda0dd", powderblue: "#b0e0e6", purple: "#800080", rebeccapurple: "#663399",
  red: "#ff0000", rosybrown: "#bc8f8f", royalblue: "#4169e1", saddlebrown: "#8b4513",
  salmon: "#fa8072", sandybrown: "#f4a460", seagreen: "#2e8b57", seashell: "#fff5ee",
  sienna: "#a0522d", silver: "#c0c0c0", skyblue: "#87ceeb", slateblue: "#6a5acd",
  slategray: "#708090", slategrey: "#708090", snow: "#fffafa", springgreen: "#00ff7f",
  steelblue: "#4682b4", tan: "#d2b48c", teal: "#008080", thistle: "#d8bfd8",
  tomato: "#ff6347", turquoise: "#40e0d0", violet: "#ee82ee", wheat: "#f5deb3",
  white: "#ffffff", whitesmoke: "#f5f5f5", yellow: "#ffff00", yellowgreen: "#9acd32"
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const byte = value => clamp(Math.round(Number(value) || 0), 0, 255);
const hex2 = value => byte(value).toString(16).padStart(2, "0");

function hexToRgba(value) {
  let s = value.replace("#", "").trim();
  if (s.length === 3 || s.length === 4) s = [...s].map(ch => ch + ch).join("");
  if (s.length === 6) s += "ff";
  if (s.length !== 8 || !/^[0-9a-f]{8}$/.test(s)) return null;
  return {
    r: parseInt(s.slice(0, 2), 16),
    g: parseInt(s.slice(2, 4), 16),
    b: parseInt(s.slice(4, 6), 16),
    a: parseInt(s.slice(6, 8), 16)
  };
}

export function rgbaToHex(color) {
  const c = color || {};
  return `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}${hex2(c.a)}`;
}

export function rgbToHsl(color) {
  const r = byte(color?.r) / 255;
  const g = byte(color?.g) / 255;
  const b = byte(color?.b) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return { h: Math.round(h * 100) / 100, s: Math.round(s * 10000) / 100, l: Math.round(l * 10000) / 100 };
}

export function hslToRgb(h, s, l) {
  const hue = ((Number(h) || 0) % 360 + 360) % 360;
  const sat = clamp(Number(s) || 0, 0, 100) / 100;
  const light = clamp(Number(l) || 0, 0, 100) / 100;
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs((hue / 60) % 2 - 1));
  const m = light - c / 2;
  let r = 0, g = 0, b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return {
    r: byte((r + m) * 255),
    g: byte((g + m) * 255),
    b: byte((b + m) * 255),
    a: 255
  };
}

function parseAlpha(raw) {
  if (raw == null || raw === "") return 255;
  const s = String(raw).trim();
  if (s.endsWith("%")) return byte((parseFloat(s) / 100) * 255);
  const n = parseFloat(s);
  if (!Number.isFinite(n)) return null;
  return byte(n <= 1 ? n * 255 : n);
}

function parseRgbFunction(body) {
  const [mainRaw, alphaRaw] = String(body).split("/");
  const main = mainRaw.trim().replace(/,/g, " ").split(/\s+/).filter(Boolean);
  let alpha = alphaRaw;
  if (main.length >= 4 && alpha == null) alpha = main.pop();
  if (main.length !== 3) return null;
  const channel = raw => {
    const s = String(raw).trim();
    if (s.endsWith("%")) return byte((parseFloat(s) / 100) * 255);
    return byte(parseFloat(s));
  };
  const r = channel(main[0]), g = channel(main[1]), b = channel(main[2]);
  if (![r, g, b].every(Number.isFinite)) return null;
  const a = parseAlpha(alpha);
  return a == null ? null : { r, g, b, a };
}

function parseHslFunction(body) {
  const [mainRaw, alphaRaw] = String(body).split("/");
  const main = mainRaw.trim().replace(/,/g, " ").split(/\s+/).filter(Boolean);
  let alpha = alphaRaw;
  if (main.length >= 4 && alpha == null) alpha = main.pop();
  if (main.length !== 3) return null;
  const hueRaw = String(main[0]).trim();
  let h = parseFloat(hueRaw);
  if (!Number.isFinite(h)) return null;
  if (/rad$/.test(hueRaw)) h = h * 180 / Math.PI;
  else if (/grad$/.test(hueRaw)) h = h * 0.9;
  else if (/turn$/.test(hueRaw)) h = h * 360;
  const sat = clamp(parseFloat(String(main[1]).replace("%", "")), 0, 100);
  const light = clamp(parseFloat(String(main[2]).replace("%", "")), 0, 100);
  if (![sat, light].every(Number.isFinite)) return null;
  const a = parseAlpha(alpha);
  if (a == null) return null;
  return { ...hslToRgb(h, sat, light), a };
}

/**
 * Interpreta uma cor CSS: #rgb/#rgba/#rrggbb/#rrggbbaa, transparent,
 * rgb()/rgba(), hsl()/hsla() e nomes CSS. Retorna null se inválida.
 */
export function parseColor(value) {
  if (typeof value !== "string") return null;
  const s = value.trim().toLowerCase();
  if (!s) return null;
  if (s === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
  if (s.startsWith("#")) return hexToRgba(s);
  if (NAMED_COLORS[s]) return hexToRgba(NAMED_COLORS[s]);
  const fn = s.match(/^(rgba?|hsla?)\(([^)]*)\)$/);
  if (fn) {
    if (fn[1].startsWith("rgb")) return parseRgbFunction(fn[2]);
    return parseHslFunction(fn[2]);
  }
  return null;
}

export function colorToCss(value) {
  const c = parseColor(value);
  if (!c) return "transparent";
  return `rgba(${byte(c.r)}, ${byte(c.g)}, ${byte(c.b)}, ${Math.round((c.a / 255) * 1000) / 1000})`;
}

export function relativeLuminance(value) {
  const c = parseColor(value);
  if (!c) return 0;
  const channel = raw => {
    const v = byte(raw) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
}

export function contrastColor(value, light = "#ffffffff", dark = "#10131aff") {
  return relativeLuminance(value) > 0.42 ? dark : light;
}
