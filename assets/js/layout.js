// Motor de layout puro (sem DOM). Recebe o projeto e um medidor de texto.
// Resolve caixas em coordenadas lógicas de canvas 1920x1080.
import { ANCHORS, LOGICAL_WIDTH, LOGICAL_HEIGHT, clamp } from "./model.js?v=40";

const TEXT_TYPES = new Set(["text", "button"]);
const MIN_FONT_SIZE = 8;

const num = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};
const round2 = value => Math.round(value * 100) / 100;

export function insetOf(node) {
  return Math.max(0, num(node.style?.border?.width, 0)) +
    Math.max(0, num(node.style?.padding, 0));
}

export function isTextType(type) {
  return TEXT_TYPES.has(type);
}

function clampToBounds(value, size, available) {
  const avail = Math.max(0, available);
  const wantsMax = size?.max != null;
  let upper = wantsMax ? Math.max(0, num(size.max, avail)) : avail;
  upper = Math.min(avail, upper);
  let lower = size?.min != null ? Math.max(0, num(size.min, 0)) : 0;
  lower = Math.min(lower, upper);
  return clamp(value, lower, upper);
}

function intrinsicSize(node, fontSize) {
  const intr = node.props?.intrinsic;
  if (intr && num(intr.w, 0) > 0 && num(intr.h, 0) > 0) {
    return { w: num(intr.w, 0), h: num(intr.h, 0) };
  }
  if (node.type === "icon") return { w: fontSize, h: fontSize };
  if (node.type === "player") return { w: 640, h: 360 };
  if (node.type === "image") return { w: 360, h: 220 };
  return { w: 0, h: 0 };
}

// Checkbox/radio renderizam um controle (quadrado/círculo) + espaço + rótulo.
export function controlExtras(node, fontSize) {
  if (node.type !== "checkbox" && node.type !== "radio") return { w: 0, h: 0 };
  const size = Math.max(16, Math.round(fontSize * 1.25));
  const gap = Math.max(6, Math.round(fontSize * 0.4));
  return { w: size + gap, h: size };
}

/**
 * Resolve o layout de um projeto normalizado.
 * @param {{nodes: Array}} project
 * @param {Function|{measure: Function}} measurer medidor de texto
 * @returns {Map<string, object>} caixas resolvidas por id
 */
export function resolveLayout(project, measurer) {
  const measure = typeof measurer === "function" ? measurer : measurer?.measure;
  if (typeof measure !== "function") throw new Error("resolveLayout precisa de um medidor de texto");

  const nodes = Array.isArray(project?.nodes) ? project.nodes : [];
  const byParent = new Map();
  for (const node of nodes) {
    const key = node.parentId || null;
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key).push(node);
  }
  for (const list of byParent.values()) list.sort((a, b) => (a.index - b.index));

  const ctx = { byParent, measure, resolved: new Map(), active: new Set() };

  const safeMeasure = (node, maxWidth, fontSize) => {
    const m = measure(node, maxWidth, fontSize);
    return {
      w: Math.max(0, num(m?.w, 0)),
      h: Math.max(0, num(m?.h, 0))
    };
  };

  function childMargin(child) {
    return Math.max(0, num(child.style?.margin, 0));
  }

  function resolveChildren(node, contentBox) {
    const children = byParent.get(node.id) || [];
    return children.map(child => resolveNode(child, contentBox));
  }

  function extentOf(kids) {
    let right = 0;
    let bottom = 0;
    for (const kid of kids) {
      right = Math.max(right, kid.relX + kid.w + num(kid.node.style?.margin, 0));
      bottom = Math.max(bottom, kid.relY + kid.h + num(kid.node.style?.margin, 0));
    }
    return { right, bottom };
  }

  function resolveNode(node, parentBox) {
    if (ctx.active.has(node.id)) throw new Error(`Ciclo de hierarquia envolvendo ${node.id}`);
    ctx.active.add(node.id);

    try {
      const margin = Math.max(0, num(node.style?.margin, 0));
      const availW = Math.max(0, parentBox.w - 2 * margin);
      const availH = Math.max(0, parentBox.h - 2 * margin);
      const ins = insetOf(node);
      const type = node.type;
      const isText = TEXT_TYPES.has(type);
      const baseFontSize = Math.max(0, num(node.style?.font?.size, 36));
      const intrinsic = intrinsicSize(node, baseFontSize);
      const wMode = node.width?.mode || "fixed";
      const hMode = node.height?.mode || "fixed";

      // ---------- largura ----------
      let w;
      if (wMode === "match") {
        w = clampToBounds(availW, node.width, availW);
      } else if (wMode === "wrap") {
        let natural;
        if (isText) {
          natural = safeMeasure(node, null, baseFontSize).w + 2 * ins;
        } else if (type === "container") {
          const provisional = {
            x: 0, y: 0, contentX: 0, contentY: 0,
            w: Math.max(0, availW - 2 * ins),
            h: Math.max(0, availH - 2 * ins),
            contentW: Math.max(0, availW - 2 * ins),
            contentH: Math.max(0, availH - 2 * ins)
          };
          const kids = resolveChildren(node, provisional);
          natural = extentOf(kids).right + 2 * ins;
        } else if (type === "checkbox" || type === "radio") {
          const extras = controlExtras(node, baseFontSize);
          natural = safeMeasure(node, null, baseFontSize).w + extras.w + 2 * ins;
        } else {
          natural = intrinsic.w + 2 * ins;
        }
        w = clampToBounds(natural, node.width, availW);
      } else {
        w = clampToBounds(Math.max(0, num(node.width?.value, 100)), node.width, availW);
      }

      // ---------- altura ----------
      let h;
      if (hMode === "match") {
        h = clampToBounds(availH, node.height, availH);
      } else if (hMode === "wrap") {
        let natural;
        if (isText) {
          natural = safeMeasure(node, Math.max(1, w - 2 * ins), baseFontSize).h + 2 * ins;
        } else if (type === "container") {
          const contentW = Math.max(0, w - 2 * ins);
          const provisional = {
            x: 0, y: 0, contentX: 0, contentY: 0,
            w: contentW, h: Math.max(0, availH - 2 * ins),
            contentW, contentH: Math.max(0, availH - 2 * ins)
          };
          const kids = resolveChildren(node, provisional);
          natural = extentOf(kids).bottom + 2 * ins;
        } else if (type === "checkbox" || type === "radio") {
          const extras = controlExtras(node, baseFontSize);
          const labelW = Math.max(0, w - 2 * ins - extras.w);
          const labelH = safeMeasure(node, Math.max(1, labelW), baseFontSize).h;
          natural = Math.max(labelH, extras.h) + 2 * ins;
        } else {
          natural = intrinsic.h + 2 * ins;
        }
        h = clampToBounds(natural, node.height, availH);
      } else {
        h = clampToBounds(Math.max(0, num(node.height?.value, 100)), node.height, availH);
      }

      // ---------- redução de fonte (overflow: shrink) ----------
      let fontSize = baseFontSize;
      if (isText && node.style?.text?.overflow === "shrink") {
        const contentW = Math.max(0, w - 2 * ins);
        let maxH;
        if (hMode === "wrap") {
          maxH = node.height?.max != null ? Math.min(num(node.height.max, availH), availH) : Infinity;
          maxH = Math.max(0, maxH - 2 * ins);
        } else {
          maxH = Math.max(0, h - 2 * ins);
        }
        let size = baseFontSize;
        while (size > MIN_FONT_SIZE) {
          const m = safeMeasure(node, Math.max(1, contentW), size);
          if (m.w <= contentW + 0.25 && m.h <= maxH + 0.25) break;
          size -= 1;
        }
        fontSize = Math.max(MIN_FONT_SIZE, size);
        if (hMode === "wrap") {
          const measured = safeMeasure(node, Math.max(1, contentW), fontSize).h + 2 * ins;
          h = clampToBounds(measured, node.height, availH);
        }
      }

      // ---------- posição ----------
      const [ax, ay] = ANCHORS[node.anchor] || ANCHORS.tl;
      const minRelLeft = margin;
      const maxRelLeft = Math.max(minRelLeft, parentBox.contentW - margin - w);
      const minRelTop = margin;
      const maxRelTop = Math.max(minRelTop, parentBox.contentH - margin - h);
      const desiredRelLeft = num(node.position?.x, 0) - ax * w;
      const desiredRelTop = num(node.position?.y, 0) - ay * h;
      const relLeft = clamp(desiredRelLeft, minRelLeft, maxRelLeft);
      const relTop = clamp(desiredRelTop, minRelTop, maxRelTop);
      const x = parentBox.contentX + relLeft;
      const y = parentBox.contentY + relTop;

      const contentX = x + ins;
      const contentY = y + ins;
      const contentW = Math.max(0, w - 2 * ins);
      const contentH = Math.max(0, h - 2 * ins);

      const result = {
        id: node.id,
        type,
        node,
        x, y, w, h,
        relX: relLeft,
        relY: relTop,
        ax, ay,
        anchorX: x + ax * w,
        anchorY: y + ay * h,
        anchorRelX: relLeft + ax * w,
        anchorRelY: relTop + ay * h,
        anchor: node.anchor || "tl",
        fontSize,
        parentId: node.parentId || null,
        parentContent: {
          x: parentBox.contentX,
          y: parentBox.contentY,
          w: parentBox.contentW,
          h: parentBox.contentH
        },
        contentX, contentY, contentW, contentH,
        children: []
      };
      ctx.resolved.set(node.id, result);

      const childBox = {
        x: contentX, y: contentY, w: contentW, h: contentH,
        contentX, contentY, contentW, contentH
      };
      const kids = resolveChildren(node, childBox);
      result.children = kids.map(kid => kid.id);
      return result;
    } finally {
      ctx.active.delete(node.id);
    }
  }

  const canvasBox = {
    x: 0, y: 0, w: LOGICAL_WIDTH, h: LOGICAL_HEIGHT,
    contentX: 0, contentY: 0,
    contentW: LOGICAL_WIDTH, contentH: LOGICAL_HEIGHT
  };
  for (const root of byParent.get(null) || []) resolveNode(root, canvasBox);
  return ctx.resolved;
}

/** Limites práticos para o campo de tamanho fixo na interface. */
export function fixedBounds(size, available) {
  const avail = Math.max(0, Number(available) || 0);
  let lower = Math.max(1, size?.min != null ? Math.max(0, Number(size.min) || 0) : 1);
  let upper = size?.max != null ? Math.max(0, Number(size.max) || 0) : avail;
  if (size?.min != null && size?.max != null && upper < lower) upper = lower;
  upper = Math.min(avail, upper);
  lower = Math.min(lower, upper);
  return { min: round2(lower), max: round2(Math.max(lower, upper)) };
}

/** Limites da posição da âncora (coordenadas relativas à área útil do pai). */
export function anchorLimits(res) {
  const margin = Math.max(0, num(res.node.style?.margin, 0));
  const pc = res.parentContent;
  const minX = margin + res.ax * res.w;
  const maxX = Math.max(minX, pc.w - margin - (1 - res.ax) * res.w);
  const minY = margin + res.ay * res.h;
  const maxY = Math.max(minY, pc.h - margin - (1 - res.ay) * res.h);
  return { minX, maxX, minY, maxY };
}

/**
 * Ajusta as posições gravadas para que coincidam com a âncora resolvida
 * (importação, mudança de pai/tamanho/âncora). Tamanhos não são alterados.
 */
export function settleProject(project, measurer) {
  const measure = typeof measurer === "function" ? measurer : measurer?.measure;
  let resolved = null;
  for (let pass = 0; pass < 6; pass++) {
    resolved = resolveLayout(project, measure);
    let changed = false;
    for (const node of project.nodes) {
      const res = resolved.get(node.id);
      if (!res) continue;
      const limits = anchorLimits(res);
      const nextX = round2(clamp(res.anchorRelX, limits.minX, limits.maxX));
      const nextY = round2(clamp(res.anchorRelY, limits.minY, limits.maxY));
      if (!node.position || typeof node.position !== "object") node.position = { x: 0, y: 0 };
      if (Math.abs(num(node.position.x, NaN) - nextX) > 0.0001) {
        node.position.x = nextX;
        changed = true;
      }
      if (Math.abs(num(node.position.y, NaN) - nextY) > 0.0001) {
        node.position.y = nextY;
        changed = true;
      }
    }
    if (!changed) break;
  }
  return resolveLayout(project, measure);
}
