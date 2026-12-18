// Seletor de cor circular: roda matiz/saturação, luminosidade, alfa, entrada CSS validada e paletas.
import { parseColor, rgbaToHex, rgbToHsl, hslToRgb, colorToCss } from "./color.js?v=37";

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const safeHex = value => {
  const c = parseColor(value);
  return c ? rgbaToHex(c) : "#000000ff";
};

export function createColorPicker({ root, getPalette = () => [], getRecent = () => [] }) {
  if (!root) throw new Error("Seletor de cor sem elemento raiz");
  const canvas = root.querySelector("#colorWheel");
  const marker = root.querySelector("#colorWheelMarker");
  const preview = root.querySelector("#colorPreview");
  const hexLabel = root.querySelector("#colorHexLabel");
  const rgbLabel = root.querySelector("#colorRgbLabel");
  const titleEl = root.querySelector("#colorPickerTitle");
  const lightness = root.querySelector("#colorLightness");
  const alphaInput = root.querySelector("#colorAlpha");
  const textInput = root.querySelector("#colorInput");
  const inputApply = root.querySelector("#colorInputApply");
  const errorEl = root.querySelector("#colorError");
  const paletteEl = root.querySelector("#colorPalette");
  const recentEl = root.querySelector("#colorRecent");
  const applyBtn = root.querySelector("#colorApply");
  const transparentBtn = root.querySelector("[data-color-transparent]");
  const ctx = canvas.getContext("2d");

  let hsl = { h: 0, s: 50, l: 50 };
  let alpha = 1;
  let current = "#000000ff";
  let onApply = null;
  let dragging = false;

  function drawWheel() {
    if (!ctx) return; // navegadores sem canvas: a roda fica vazia, o resto funciona.
    const size = canvas.width;
    const image = ctx.createImageData(size, size);
    const data = image.data;
    const cx = (size - 1) / 2;
    const cy = (size - 1) / 2;
    const radius = size / 2 - 2;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > radius) continue;
        const h = (Math.atan2(dx, -dy) * 180 / Math.PI + 360) % 360;
        const s = Math.min(1, dist / radius) * 100;
        const rgb = hslToRgb(h, s, hsl.l);
        const index = (y * size + x) * 4;
        data[index] = rgb.r;
        data[index + 1] = rgb.g;
        data[index + 2] = rgb.b;
        data[index + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
  }

  function update({ redraw = false, syncInput = true } = {}) {
    const rgb = hslToRgb(hsl.h, hsl.s, hsl.l);
    current = rgbaToHex({ ...rgb, a: Math.round(alpha * 255) });
    preview.style.setProperty("--swatch", current);
    hexLabel.textContent = current;
    rgbLabel.textContent = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b}) · ${Math.round(alpha * 100)}%`;
    if (syncInput && document.activeElement !== textInput) textInput.value = current;
    if (document.activeElement !== lightness) lightness.value = String(Math.round(hsl.l));
    if (document.activeElement !== alphaInput) alphaInput.value = String(Math.round(alpha * 100));
    const angle = hsl.h * Math.PI / 180;
    const radius = (hsl.s / 100) * (canvas.width / 2 - 2);
    marker.style.left = `${canvas.width / 2 + Math.sin(angle) * radius}px`;
    marker.style.top = `${canvas.height / 2 - Math.cos(angle) * radius}px`;
    if (redraw) drawWheel();
  }

  function setColor(value, options = {}) {
    const c = parseColor(value);
    if (!c) return false;
    const converted = rgbToHsl(c);
    const gray = converted.s < 0.01;
    hsl = {
      h: gray ? hsl.h : converted.h,
      s: converted.s,
      l: converted.l
    };
    alpha = c.a / 255;
    update({ redraw: true, syncInput: options.syncInput !== false });
    return true;
  }

  function showError(message) {
    errorEl.textContent = message;
    errorEl.hidden = false;
  }
  function clearError() {
    errorEl.hidden = true;
    errorEl.textContent = "";
  }

  function renderSwatches() {
    const palette = Array.isArray(getPalette()) ? getPalette() : [];
    paletteEl.innerHTML = palette.map((raw, index) => {
      const hex = safeHex(raw);
      return `<button type="button" class="swatch ${hex === current ? "active" : ""}" data-palette-color="${index}" style="--swatch:${hex}" aria-label="Cor da paleta ${index + 1}"></button>`;
    }).join("");
    if (!palette.length) paletteEl.innerHTML = '<span class="hint">Paleta vazia</span>';
    const recent = Array.isArray(getRecent()) ? getRecent() : [];
    recentEl.innerHTML = recent.map((raw, index) => {
      const hex = safeHex(raw);
      return `<button type="button" class="swatch ${hex === current ? "active" : ""}" data-recent-color="${index}" style="--swatch:${hex}" aria-label="Cor recente ${index + 1}"></button>`;
    }).join("");
    recentEl.hidden = recent.length === 0;
  }

  function pickFromPointer(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    const x = (event.clientX - rect.left) * scaleX - canvas.width / 2;
    const y = (event.clientY - rect.top) * scaleY - canvas.height / 2;
    const maxRadius = canvas.width / 2 - 2;
    const dist = Math.min(maxRadius, Math.hypot(x, y));
    const h = (Math.atan2(x, -y) * 180 / Math.PI + 360) % 360;
    const s = (dist / maxRadius) * 100;
    hsl = { h, s, l: hsl.l };
    update();
  }

  canvas.addEventListener("pointerdown", event => {
    event.preventDefault();
    dragging = true;
    canvas.setPointerCapture?.(event.pointerId);
    pickFromPointer(event);
  });
  canvas.addEventListener("pointermove", event => {
    if (!dragging) return;
    event.preventDefault();
    pickFromPointer(event);
  });
  const stopDrag = () => { dragging = false; };
  window.addEventListener("pointerup", stopDrag);
  window.addEventListener("pointercancel", stopDrag);

  lightness.addEventListener("input", () => {
    hsl = { ...hsl, l: clamp(Number(lightness.value) || 0, 0, 100) };
    update({ redraw: true });
  });
  alphaInput.addEventListener("input", () => {
    alpha = clamp(Number(alphaInput.value) || 0, 0, 100) / 100;
    update();
  });

  textInput.addEventListener("input", () => {
    const value = textInput.value.trim();
    if (!value) { clearError(); return; }
    if (parseColor(value)) {
      clearError();
      setColor(value, { syncInput: false });
    } else {
      showError("Cor inválida. Use #rrggbbaa, rgb(), hsl() ou nome CSS.");
    }
  });
  const commitInput = () => {
    const value = textInput.value.trim();
    if (parseColor(value)) {
      clearError();
      setColor(value, { syncInput: false });
      textInput.value = current;
    } else {
      showError("Cor inválida. Use #rrggbbaa, rgb(), hsl() ou nome CSS.");
    }
  };
  textInput.addEventListener("change", commitInput);
  inputApply.addEventListener("click", commitInput);

  paletteEl.addEventListener("click", event => {
    const button = event.target.closest("[data-palette-color]");
    if (!button) return;
    const color = (getPalette() || [])[Number(button.dataset.paletteColor)];
    if (color && setColor(color)) {
      clearError();
      textInput.value = current;
      renderSwatches();
    }
  });
  recentEl.addEventListener("click", event => {
    const button = event.target.closest("[data-recent-color]");
    if (!button) return;
    const color = (getRecent() || [])[Number(button.dataset.recentColor)];
    if (color && setColor(color)) {
      clearError();
      textInput.value = current;
      renderSwatches();
    }
  });

  transparentBtn.addEventListener("click", () => {
    alpha = 0;
    update();
    textInput.value = current;
    clearError();
    renderSwatches();
  });

  function close() {
    root.hidden = true;
    document.body.classList.remove("picker-open");
    dragging = false;
    onApply = null;
  }

  function open({ value = "#000000ff", title = "Cor", onApply: callback = null } = {}) {
    onApply = typeof callback === "function" ? callback : null;
    if (titleEl) titleEl.textContent = title;
    hsl = { h: 0, s: 50, l: 50 };
    alpha = 1;
    clearError();
    root.hidden = false;
    document.body.classList.add("picker-open");
    setColor(value, { syncInput: true });
    textInput.value = current;
    renderSwatches();
    requestAnimationFrame(() => {
      drawWheel();
      update({ syncInput: true });
      if (document.activeElement !== textInput) textInput.value = current;
    });
  }

  root.addEventListener("click", event => {
    if (event.target.closest("[data-color-close]")) { close(); return; }
  });
  applyBtn.addEventListener("click", () => {
    const value = current;
    const callback = onApply;
    close();
    if (callback) callback(value);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !root.hidden) close();
  });

  return { open, close };
}
