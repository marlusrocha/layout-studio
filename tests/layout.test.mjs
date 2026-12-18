// Testes unitários do modelo v3.1, do motor de layout e da migração v3.
import assert from "node:assert/strict";
import {
  SCHEMA, VERSION, ANCHORS, ANCHOR_KEYS,
  normalizeColor, defaultProject, makeNode, normalizeProject, isLegacySchema,
  defaultTheme, TEXT_STYLE_KEYS, TEXT_STYLE_LABELS,
  typographyStyle, applyTypographyStyle, textStyleOverrides,
  normalizeStyle, STATE_KEYS, STATE_LABELS, normalizeStates, normalizeTransition
} from "../assets/js/model.js";
import { parseColor, rgbaToHex, colorToCss, contrastColor } from "../assets/js/color.js";
import {
  resolveLayout, settleProject, anchorLimits, fixedBounds, insetOf, isTextType, controlExtras
} from "../assets/js/layout.js";

// Medidor determinístico que imita o medidor DOM:
// - texto com quebra automática e largura máxima vira bloco dessa largura;
// - sem quebra, a largura é a linha mais longa e a altura é o número de parágrafos.
function charWidth(fontSize) { return fontSize * 0.5; }
function fakeMeasure(node, maxWidth, fontSize) {
  const st = node.style || {};
  const text = String(node.props?.text ?? "");
  const size = Math.max(0, Number(fontSize) || Number(st.font?.size) || 36);
  const leading = Number(st.text?.leading) > 0 ? Number(st.text.leading) : 1.2;
  const wrap = st.text?.wrap || "auto";
  const paragraphs = text.split("\n");
  const lineH = size * leading;
  const cw = charWidth(size);

  if (maxWidth != null && wrap === "auto") {
    const cpl = Math.max(1, Math.floor(maxWidth / cw));
    let lines = 0;
    for (const p of paragraphs) lines += Math.max(1, Math.ceil(p.length / cpl));
    return { w: maxWidth, h: lines * lineH };
  }
  const longest = Math.max(1, ...paragraphs.map(p => p.length));
  return { w: longest * cw, h: paragraphs.length * lineH };
}

const px = value => Math.round(value * 1000) / 1000;
const near = (actual, expected, label, eps = 0.01) => {
  assert.ok(Math.abs(actual - expected) <= eps, `${label}: esperado ${expected}, obtido ${actual}`);
};
const makeProject = nodes => normalizeProject({ schema: SCHEMA, version: VERSION, nodes });
const layout = (nodes, measurer = fakeMeasure) => {
  const project = makeProject(nodes);
  return { project, resolved: resolveLayout(project, measurer) };
};

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

// ---------------------------------------------------------------- caixa única
test("caixa única: borda + padding do pai, margem do filho e limites", () => {
  const { resolved } = layout([
    {
      id: "box", type: "container", anchor: "tl", position: { x: 0, y: 0 },
      width: { mode: "fixed", value: 500 }, height: { mode: "fixed", value: 300 },
      style: { border: { width: 4, color: "#ffffffff", style: "solid" }, padding: 10, margin: 0, background: "#00000000" }
    },
    {
      id: "kid", type: "text", parentId: "box", anchor: "tl", position: { x: 0, y: 0 },
      width: { mode: "fixed", value: 100 }, height: { mode: "fixed", value: 50 },
      style: { margin: 6, padding: 0, border: { width: 0, color: "#ffffffff", style: "solid" }, background: "#00000000" },
      props: { text: "x" }
    },
    {
      id: "far", type: "text", parentId: "box", anchor: "tl", position: { x: 9999, y: 9999 },
      width: { mode: "fixed", value: 100 }, height: { mode: "fixed", value: 50 },
      style: { margin: 6, padding: 0, border: { width: 0, color: "#ffffffff", style: "solid" }, background: "#00000000" },
      props: { text: "x" }
    },
    {
      id: "fill", type: "button", parentId: "box", anchor: "tl", position: { x: 0, y: 0 },
      width: { mode: "match" }, height: { mode: "match" },
      style: { margin: 8, padding: 0, border: { width: 0, color: "#ffffffff", style: "solid" }, background: "#ffffffff" },
      props: { text: "Ok" }
    }
  ]);
  const box = resolved.get("box");
  near(box.x, 0, "box.x"); near(box.y, 0, "box.y");
  near(box.w, 500, "box.w"); near(box.h, 300, "box.h");
  // área útil = 500 - 2*(4+10) e 300 - 2*(4+10)
  near(box.contentX, 14, "contentX"); near(box.contentY, 14, "contentY");
  near(box.contentW, 472, "contentW"); near(box.contentH, 272, "contentH");
  assert.deepEqual(insetOf(box.node), 14);

  const kid = resolved.get("kid");
  near(kid.x, 14 + 6, "kid.x"); near(kid.y, 14 + 6, "kid.y");
  near(kid.w, 100, "kid.w"); near(kid.h, 50, "kid.h");
  near(kid.anchorRelX, 6, "kid.anchorRelX"); near(kid.anchorRelY, 6, "kid.anchorRelY");
  assert.deepEqual(kid.parentContent, { x: 14, y: 14, w: 472, h: 272 });

  const far = resolved.get("far");
  near(far.x + far.w, 14 + 472 - 6, "filho não sai do pai à direita");
  near(far.y + far.h, 14 + 272 - 6, "filho não sai do pai embaixo");
  near(far.x, 14 + 472 - 6 - 100, "far.x");
  const limits = anchorLimits(far);
  assert.ok(far.anchorRelX <= limits.maxX + 1e-9 && far.anchorRelX >= limits.minX - 1e-9);
  near(limits.maxX, 472 - 6 - 100, "limite direito da âncora tl (canto esquerdo do filho)");
  near(limits.maxY, 272 - 6 - 50, "limite inferior da âncora tl (topo do filho)");

  const fill = resolved.get("fill");
  near(fill.w, 472 - 16, "match desconta borda/padding do pai e margem");
  near(fill.h, 272 - 16, "match na altura");
  near(fill.x, 14 + 8, "match.x"); near(fill.y, 14 + 8, "match.y");
  near(fill.x + fill.w, 14 + 472 - 8, "match encosta na margem direita");
  near(fill.y + fill.h, 14 + 272 - 8, "match encosta na margem inferior");
});

// ---------------------------------------------------------------- modos e min/max
test("fixed, wrap e match respeitam min/max e a área útil", () => {
  const { resolved } = layout([
    { id: "a", type: "button", anchor: "tl", position: { x: 0, y: 0 }, width: { mode: "fixed", value: 1000, max: 500 }, height: { mode: "fixed", value: 50, min: 120 }, props: { text: "A" } },
    { id: "b", type: "button", anchor: "tl", position: { x: 0, y: 200 }, width: { mode: "fixed", value: 50, min: 60, max: 80 }, height: { mode: "fixed", value: 50, max: 70 }, props: { text: "B" } },
    { id: "c", type: "container", anchor: "tl", position: { x: 0, y: 400 }, width: { mode: "fixed", value: 400 }, height: { mode: "fixed", value: 300 }, style: { padding: 0, border: { width: 0, color: "#ffffffff", style: "solid" }, margin: 0, background: "#00000000" } },
    { id: "d", type: "button", parentId: "c", anchor: "tl", position: { x: 0, y: 0 }, width: { mode: "match", max: 200 }, height: { mode: "match", min: 500 }, props: { text: "D" } },
    {
      id: "t", type: "text", anchor: "tl", position: { x: 0, y: 0 },
      width: { mode: "wrap", min: 300 }, height: { mode: "wrap", max: 40 },
      style: { font: { family: "roboto", size: 20, weight: "400", style: "normal" }, text: { wrap: "auto", leading: 1, overflow: "clip" }, padding: 0, border: { width: 0, color: "#ffffffff", style: "solid" }, margin: 0, background: "#00000000" },
      props: { text: "abcdefghij" } // 10 chars * 10px = 100
    }
  ]);
  const a = resolved.get("a");
  near(a.w, 500, "max limita largura fixa");
  near(a.h, 120, "min eleva altura fixa");

  const b = resolved.get("b");
  near(b.w, 60, "min eleva largura fixa");
  near(b.h, 50, "max não altera valor menor");

  const d = resolved.get("d");
  near(d.w, 200, "match respeita max");
  near(d.h, 300, "match não passa da área útil mesmo com min maior");
  near(d.parentContent.w, 400, "área útil do container");
  near(d.parentContent.h, 300, "área útil do container (altura)");

  const t = resolved.get("t");
  near(t.w, 300, "min eleva largura wrap");
  near(t.h, 20, "max é teto: não aumenta altura natural (20)");
  const natural = layout([
    {
      id: "t2", type: "text", anchor: "tl", position: { x: 0, y: 0 },
      width: { mode: "wrap" }, height: { mode: "wrap" },
      style: { font: { family: "roboto", size: 20, weight: "400", style: "normal" }, text: { wrap: "auto", leading: 1 }, padding: 0, border: { width: 0, color: "#ffffffff", style: "solid" }, margin: 0, background: "#00000000" },
      props: { text: "abcdefghij" }
    }
  ]).resolved.get("t2");
  near(natural.w, 100, "wrap de texto de uma linha = largura natural");
  near(natural.h, 20, "wrap de texto de uma linha = altura natural");
});

// ---------------------------------------------------------------- wrap texto
test("wrap de texto cresce com a quebra e abraça o conteúdo", () => {
  const baseStyle = {
    font: { family: "roboto", size: 20, weight: "400", style: "normal" },
    text: { wrap: "auto", leading: 1.5, overflow: "clip" },
    padding: 5, border: { width: 1, color: "#ffffffff", style: "solid" }, margin: 0, background: "#00000000"
  };
  const { resolved } = layout([
    {
      id: "c", type: "container", anchor: "tl", position: { x: 0, y: 0 },
      width: { mode: "fixed", value: 142 }, height: { mode: "fixed", value: 400 },
      style: { padding: 0, border: { width: 0, color: "#ffffffff", style: "solid" }, margin: 0, background: "#00000000" }
    },
    {
      id: "t", type: "text", parentId: "c", anchor: "tl", position: { x: 0, y: 0 },
      width: { mode: "wrap" }, height: { mode: "wrap" }, style: baseStyle,
      props: { text: "abcdefghijklmnopqrstuvwxyzabcd" } // 30 chars
    }
  ]);
  const res = resolved.get("t");
  // natural = 30*10 + 12 = 312 > 142 -> limita à área útil do pai
  near(res.w, 142, "largura limitada ao pai");
  // conteúdo = 130px; 13 chars por linha; 30 chars -> 3 linhas; 3*30 + 12 = 102
  near(res.h, 102, "altura acompanha linhas");
  const inner = res.node;
  assert.ok(res.h === 102 && inner);

  // sem quebra: uma única linha, altura não cresce
  const nowrap = layout([
    {
      id: "t", type: "text", anchor: "tl", position: { x: 0, y: 0 },
      width: { mode: "wrap" }, height: { mode: "wrap" },
      style: { ...baseStyle, text: { wrap: "none", leading: 1.5 } },
      props: { text: "abcdefghijklmnopqrstuvwxyzabcd" }
    }
  ]).resolved.get("t");
  near(nowrap.w, 312, "sem quebra: largura natural");
  near(nowrap.h, 30 + 12, "sem quebra: uma linha + insets");

  // manual: respeita quebras explícitas
  const manual = layout([
    {
      id: "t", type: "text", anchor: "tl", position: { x: 0, y: 0 },
      width: { mode: "wrap" }, height: { mode: "wrap" },
      style: { ...baseStyle, text: { wrap: "manual", leading: 1.5 } },
      props: { text: "abcde\nabcdefghij" }
    }
  ]).resolved.get("t");
  near(manual.w, 100 + 12, "manual: largura da linha mais longa");
  near(manual.h, 60 + 12, "manual: duas linhas");
});

// ---------------------------------------------------------------- wrap container
test("wrap de container = união dos filhos + margens + insets, sem folga fantasma", () => {
  const { resolved } = layout([
    {
      id: "wrap", type: "container", anchor: "tl", position: { x: 20, y: 30 },
      width: { mode: "wrap" }, height: { mode: "wrap" },
      style: { padding: 5, border: { width: 2, color: "#ffffffff", style: "solid" }, margin: 0, background: "#00000000" }
    },
    {
      id: "a", type: "text", parentId: "wrap", anchor: "tl", position: { x: 10, y: 10 },
      width: { mode: "fixed", value: 100 }, height: { mode: "fixed", value: 40 },
      style: { margin: 10, padding: 0, border: { width: 0, color: "#ffffffff", style: "solid" }, background: "#00000000" },
      props: { text: "a" }
    },
    {
      id: "b", type: "text", parentId: "wrap", anchor: "tl", position: { x: 70, y: 20 },
      width: { mode: "fixed", value: 60 }, height: { mode: "fixed", value: 80 },
      style: { margin: 4, padding: 0, border: { width: 0, color: "#ffffffff", style: "solid" }, background: "#00000000" },
      props: { text: "b" }
    }
  ]);
  const wrap = resolved.get("wrap");
  near(wrap.x, 20, "wrap.x"); near(wrap.y, 30, "wrap.y");
  // maior extensão: b termina em 70 + 60 + margem 4 = 134; a termina em 10 + 100 + 10 = 120
  // insets = 2*(5+2) = 14; largura = 134 + 14 = 148; altura = (20+80+4) + 14 = 118
  near(wrap.w, 148, "largura wrap sem folga");
  near(wrap.h, 118, "altura wrap sem folga");
  const a = resolved.get("a"), b = resolved.get("b");
  near(a.x, 20 + 7 + 10, "posição do filho a");
  near(b.x, 20 + 7 + 70, "posição do filho b");
  near(b.y, 30 + 7 + 20, "posição vertical do filho b");
  near(b.x + b.w, wrap.x + wrap.w - 7 - 4, "filho encosta na margem direita dentro da borda útil");
});

test("container wrap com filho match mede contra a área provisória e depois resolve", () => {
  const { resolved } = layout([
    {
      id: "c", type: "container", anchor: "tl", position: { x: 0, y: 0 },
      width: { mode: "fixed", value: 600 }, height: { mode: "wrap" },
      style: { padding: 10, border: { width: 0, color: "#ffffffff", style: "solid" }, margin: 0, background: "#00000000" }
    },
    {
      id: "row", type: "container", parentId: "c", anchor: "tl", position: { x: 0, y: 0 },
      width: { mode: "match" }, height: { mode: "wrap" },
      style: { padding: 0, border: { width: 0, color: "#ffffffff", style: "solid" }, margin: 0, background: "#00000000" }
    },
    {
      id: "t", type: "text", parentId: "row", anchor: "tl", position: { x: 0, y: 0 },
      width: { mode: "fixed", value: 100 }, height: { mode: "fixed", value: 50 },
      style: { margin: 0, padding: 0, border: { width: 0, color: "#ffffffff", style: "solid" }, background: "#00000000" },
      props: { text: "x" }
    }
  ]);
  const c = resolved.get("c"), row = resolved.get("row"), t = resolved.get("t");
  near(c.w, 600, "container externo");
  near(row.w, 580, "row match usa área útil do pai (600 - 2*10)");
  near(row.h, 50, "row wrap abraça o texto");
  near(t.w, 100, "filho do row");
  near(c.h, 50 + 20, "container externo wrap = row + padding");
});

// ---------------------------------------------------------------- âncoras
test("âncoras de 9 pontos posicionam a caixa e preservam limites", () => {
  for (const key of ANCHOR_KEYS) {
    const [ax, ay] = ANCHORS[key];
    const { resolved } = layout([
      {
        id: "n", type: "text", anchor: key, position: { x: 500, y: 400 },
        width: { mode: "fixed", value: 200 }, height: { mode: "fixed", value: 100 },
        style: { margin: 10, padding: 0, border: { width: 0, color: "#ffffffff", style: "solid" }, background: "#00000000" },
        props: { text: "x" }
      }
    ]);
    const res = resolved.get("n");
    near(res.x, 500 - ax * 200, `x da âncora ${key}`);
    near(res.y, 400 - ay * 100, `y da âncora ${key}`);
    near(res.anchorRelX, 500, `anchorRelX ${key}`);
    near(res.anchorRelY, 400, `anchorRelY ${key}`);
    near(res.anchorX, 500, `anchorX ${key}`);
    near(res.anchorY, 400, `anchorY ${key}`);
  }

  const { resolved } = layout([
    { id: "topLeft", type: "text", anchor: "tl", position: { x: -500, y: -500 }, width: { mode: "fixed", value: 200 }, height: { mode: "fixed", value: 100 }, style: { margin: 10, padding: 0, border: { width: 0, color: "#ffffffff", style: "solid" }, background: "#00000000" }, props: { text: "x" } },
    { id: "bottomRight", type: "text", anchor: "br", position: { x: 9000, y: 9000 }, width: { mode: "fixed", value: 200 }, height: { mode: "fixed", value: 100 }, style: { margin: 10, padding: 0, border: { width: 0, color: "#ffffffff", style: "solid" }, background: "#00000000" }, props: { text: "x" } },
    { id: "center", type: "text", anchor: "c", position: { x: 0, y: 0 }, width: { mode: "fixed", value: 200 }, height: { mode: "fixed", value: 100 }, style: { margin: 0, padding: 0, border: { width: 0, color: "#ffffffff", style: "solid" }, background: "#00000000" }, props: { text: "x" } }
  ]);
  const tl = resolved.get("topLeft");
  near(tl.x, 10, "tl não sai pela esquerda"); near(tl.y, 10, "tl não sai por cima");
  const br = resolved.get("bottomRight");
  near(br.x + br.w, 1920 - 10, "br não sai pela direita");
  near(br.y + br.h, 1080 - 10, "br não sai por baixo");
  near(br.anchorRelX, 1920 - 10, "âncora br no limite");
  near(br.anchorRelY, 1080 - 10, "âncora br no limite inferior");
  const center = resolved.get("center");
  // posição (0,0) com âncora central tentaria sair da tela; a caixa encosta no canto.
  near(center.x, 0, "c.x no limite mínimo");
  near(center.y, 0, "c.y no limite mínimo");
  near(center.anchorRelX, 100, "c.anchorRelX");
  near(center.anchorRelY, 50, "c.anchorRelY");
});

// ---------------------------------------------------------------- settle e shrink
test("settleProject grava âncoras resolvidas sem alterar tamanhos", () => {
  const project = makeProject([
    {
      id: "t", type: "text", anchor: "c", position: { x: 99999, y: -50 },
      width: { mode: "wrap" }, height: { mode: "wrap" },
      style: { font: { family: "roboto", size: 20, weight: "400", style: "normal" }, text: { wrap: "auto", leading: 1 }, padding: 0, border: { width: 0, color: "#ffffffff", style: "solid" }, margin: 0, background: "#00000000" },
      props: { text: "abcdefghij" }
    }
  ]);
  const beforeW = project.nodes[0].width.mode;
  const resolved = settleProject(project, fakeMeasure);
  const res = resolved.get("t");
  const node = project.nodes[0];
  // largura wrap = 100, altura = 20; centro com limites: x rel = 960 - 50? não:
  // anchorRelX = posição.x, então posição máxima = 1920 - 0.5*100 = 1870
  near(res.w, 100, "tamanho wrap preservado");
  near(res.h, 20, "altura wrap preservada");
  near(node.position.x, 1870, "posição X ajustada ao limite");
  near(node.position.y, 10, "posição Y mínima (0.5 * 20)");
  assert.equal(node.width.mode, beforeW);
  assert.equal(node.width.value, undefined, "wrap não grava valor");
  near(res.anchorRelX, 1870, "âncora resolvida = posição gravada");
  near(res.anchorRelY, 10, "âncora resolvida Y");
  near(res.x, 1820, "caixa dentro da tela");
  near(res.y, 0, "caixa dentro da tela (topo)");
});

test("overflow shrink reduz fonte até caber e para no mínimo de 8px", () => {
  const style = (text) => ({
    font: { family: "roboto", size: 40, weight: "400", style: "normal" },
    text: { wrap: "none", leading: 1, overflow: "shrink" },
    padding: 0, border: { width: 0, color: "#ffffffff", style: "solid" }, margin: 0, background: "#00000000",
    _text: text
  });
  const { resolved } = layout([
    { id: "fit", type: "text", anchor: "tl", position: { x: 0, y: 0 }, width: { mode: "fixed", value: 100 }, height: { mode: "fixed", value: 40 }, style: style("a"), props: { text: "abcdefghij" } },
    { id: "tiny", type: "text", anchor: "tl", position: { x: 0, y: 100 }, width: { mode: "fixed", value: 100 }, height: { mode: "fixed", value: 40 }, style: style("b"), props: { text: "x".repeat(100) } }
  ]);
  const fit = resolved.get("fit");
  near(fit.fontSize, 20, "reduz até caber (largura e altura)");
  near(fit.w, 100, "largura fixa preservada");
  const tiny = resolved.get("tiny");
  near(tiny.fontSize, 8, "não reduz abaixo de 8px");
});

test("overflow shrink em texto com quebra usa a altura disponível", () => {
  const { resolved } = layout([
    {
      id: "s", type: "text", anchor: "tl", position: { x: 0, y: 0 },
      width: { mode: "fixed", value: 100 }, height: { mode: "fixed", value: 30 },
      style: {
        font: { family: "roboto", size: 40, weight: "400", style: "normal" },
        text: { wrap: "auto", leading: 1, overflow: "shrink" },
        padding: 0, border: { width: 0, color: "#ffffffff", style: "solid" }, margin: 0, background: "#00000000"
      },
      props: { text: "abcdefghijklmnopqrst" } // 20 chars -> 1 linha só se fonte <= 10 (cpl >= 20)
    }
  ]);
  const s = resolved.get("s");
  // 15px: cpl = floor(100/7.5) = 13 -> 2 linhas de 15 = 30 <= 30; em 16px seriam 32 > 30
  near(s.fontSize, 15, "fonte reduzida para caber na largura e altura");
});

// ---------------------------------------------------------------- modelo e migração
test("modelo v3.1: defaults, cores e player na raiz", () => {
  assert.equal(normalizeColor("#abc"), "#aabbccff");
  assert.equal(normalizeColor("#ABCDEF"), "#abcdefff");
  assert.equal(normalizeColor("transparent"), "#00000000");
  assert.equal(normalizeColor("#11223344"), "#11223344");
  assert.equal(normalizeColor("roxo", "#01020304"), "#01020304");

  const text = makeNode("text");
  assert.equal(text.width.mode, "wrap");
  assert.equal(text.height.mode, "wrap");
  assert.equal(text.style.text.wrap, "none");
  const player = makeNode("player", "container-x");
  assert.equal(player.parentId, null, "player nunca é aninhado");
  assert.equal(player.width.mode, "match");
  assert.equal(player.height.mode, "match");

  const project = defaultProject();
  assert.equal(project.schema, "layout-studio/v3.1");
  assert.equal(project.version, 4);
  assert.equal(project.canvas.width, 1920);
  assert.equal(project.canvas.height, 1080);
  assert.ok(project.theme.typography.h1 && project.theme.palette.length >= 1);
});

test("migração v3 -> v3.1: z vira index, flags viram modos, player fica atrás", () => {
  const raw = {
    schema: "layout-studio/v3",
    version: 3,
    canvas: { background: "#112233", gridSize: 33 },
    nodes: [
      {
        id: "txt", type: "text", name: "Texto", parentId: "box",
        x: 30, y: 40, w: 300, h: 90, z: 5, autoW: true, autoH: true,
        style: {
          background: "transparent", color: "#fff", fontSize: 40, fontFamily: "Roboto Condensed",
          fontWeight: "700", fontStyle: "italic", textAlign: "left", vertical: "top",
          leading: 120, tracking: 2, wrap: "pre-wrap", overflow: "ellipsis",
          transform: "uppercase", decoration: "underline"
        },
        props: { text: "Oi" }
      },
      {
        id: "box", type: "container", name: "Caixa", x: 10, y: 20, w: 500, h: 300, z: 3,
        fillW: false,
        style: { background: "#ff000080", borderWidth: 3, borderColor: "#00ff00", borderStyle: "dashed", radius: 12, padding: 8, margin: 0 }
      },
      {
        id: "player", type: "player", name: "Player", parentId: "box",
        x: 0, y: 0, w: 1920, h: 1080, z: 1,
        style: { background: "#0b0d11" }
      },
      {
        id: "auto", type: "image", name: "Imagem", x: 5, y: 6, w: 200, h: 100, z: 8,
        autoW: true, fillH: true, style: { background: "#2a3140" },
        props: { src: "", fit: "contain", intrinsic: { w: 640, h: 360 } }
      }
    ]
  };
  assert.equal(isLegacySchema(raw), true);
  const project = normalizeProject(raw);
  assert.equal(isLegacySchema(project), false);
  assert.equal(project.schema, "layout-studio/v3.1");
  assert.equal(project.version, 4);
  assert.equal(project.canvas.width, 1920);
  assert.equal(project.canvas.height, 1080);
  assert.equal(project.canvas.background, "#112233ff");
  assert.equal(project.canvas.gridSize, 33);
  assert.ok(project.theme.typography.h6);

  const byId = Object.fromEntries(project.nodes.map(n => [n.id, n]));
  const txt = byId.txt;
  assert.deepEqual(txt.position, { x: 30, y: 40 });
  assert.equal(txt.width.mode, "wrap");
  assert.equal(txt.height.mode, "wrap");
  assert.equal(txt.width.value, undefined);
  assert.equal(txt.style.background, "#00000000");
  assert.equal(txt.style.color, "#ffffffff");
  assert.equal(txt.style.font.family, "roboto-condensed");
  assert.equal(txt.style.font.size, 40);
  assert.equal(txt.style.font.weight, "700");
  assert.equal(txt.style.font.style, "italic");
  assert.equal(txt.style.text.align, "left");
  assert.equal(txt.style.text.vertical, "top");
  assert.equal(txt.style.text.leading, 1.2);
  assert.equal(txt.style.text.tracking, 2);
  assert.equal(txt.style.text.wrap, "auto");
  assert.equal(txt.style.text.overflow, "ellipsis");
  assert.equal(txt.style.text.transform, "uppercase");
  assert.equal(txt.style.text.decoration, "underline");
  assert.equal(txt.index, 0, "index inteiro por irmão");
  assert.equal(txt.parentId, "box");

  const box = byId.box;
  assert.equal(box.width.mode, "fixed");
  assert.equal(box.width.value, 500);
  assert.equal(box.height.mode, "fixed");
  assert.equal(box.height.value, 300);
  assert.deepEqual(box.style.border, { width: 3, color: "#00ff00ff", style: "dashed" });
  assert.equal(box.style.background, "#ff000080");
  assert.equal(box.style.radius, 12);
  assert.equal(box.style.padding, 8);

  const player = byId.player;
  assert.equal(player.parentId, null, "player migrado não fica aninhado");
  assert.equal(player.width.mode, "match");
  assert.equal(player.height.mode, "match");
  assert.equal(player.index, 0, "player é a camada de fundo");

  const auto = byId.auto;
  assert.equal(auto.width.mode, "wrap");
  assert.equal(auto.height.mode, "match");
  assert.equal(auto.index, 2, "ordem das raízes: player 0, box 1, auto 2");
  assert.deepEqual(auto.props.intrinsic, { w: 640, h: 360 });
  assert.equal(auto.props.fit, "contain");

  const roots = project.nodes.filter(n => !n.parentId).sort((a, b) => a.index - b.index).map(n => n.id);
  assert.deepEqual(roots, ["player", "box", "auto"]);
});

test("normalização corrige hierarquia inválida, ciclos e ids duplicados", () => {
  const project = normalizeProject({
    schema: SCHEMA, version: VERSION,
    nodes: [
      { id: "dup", type: "text", props: { text: "1" } },
      { id: "dup", type: "text", props: { text: "2" } },
      { id: "childOfText", type: "text", parentId: "dup", props: { text: "3" } },
      { id: "a", type: "container", parentId: "b" },
      { id: "b", type: "container", parentId: "a" },
      { id: "p", type: "player", parentId: "a" }
    ]
  });
  const ids = project.nodes.map(n => n.id);
  assert.equal(new Set(ids).size, ids.length, "ids únicos");
  const byText = Object.fromEntries(project.nodes.filter(n => n.type === "text").map(n => [n.props.text, n]));
  assert.equal(byText["3"].parentId, null, "filho de texto vai para a raiz");
  const a = project.nodes.find(n => n.id === "a");
  const b = project.nodes.find(n => n.id === "b");
  assert.ok(!(a.parentId === "b" && b.parentId === "a"), "ciclo quebrado");
  const player = project.nodes.find(n => n.id === "p");
  assert.equal(player.parentId, null);
  assert.equal(player.index, 0);
});

test("normalização rejeita entradas inválidas com mensagem clara", () => {
  assert.throws(() => normalizeProject(null), /nodes/);
  assert.throws(() => normalizeProject({ nodes: "x" }), /nodes/);
  assert.throws(() => normalizeProject({}), /nodes/);
});

test("fixedBounds limita o campo de tamanho fixo à área disponível", () => {
  assert.deepEqual(fixedBounds({ min: 60, max: 400 }, 500), { min: 60, max: 400 });
  assert.deepEqual(fixedBounds({ min: 600 }, 500), { min: 500, max: 500 });
  assert.deepEqual(fixedBounds({ max: 2000 }, 500), { min: 1, max: 500 });
  assert.deepEqual(fixedBounds({}, 500), { min: 1, max: 500 });
  assert.deepEqual(fixedBounds({ min: 50, max: 40 }, 500), { min: 50, max: 50 }, "modelo normaliza max<min; UI mantém coerência");
  assert.equal(isTextType("button"), true);
  assert.equal(isTextType("container"), false);
});

// ---------------------------------------------------------------- cores e tema
test("cores: hex, rgb(), hsl(), nomes CSS e transparente viram #rrggbbaa", () => {
  assert.equal(normalizeColor("#F80"), "#ff8800ff");
  assert.equal(normalizeColor("#ABCDEF"), "#abcdefff");
  assert.equal(normalizeColor("#1234"), "#11223344");
  assert.equal(normalizeColor("#11223344"), "#11223344");
  assert.equal(normalizeColor("transparent"), "#00000000");
  assert.equal(normalizeColor("rgb(255, 128, 0)"), "#ff8000ff");
  assert.equal(normalizeColor("rgba(255, 128, 0, 0.5)"), "#ff800080");
  assert.equal(normalizeColor("rgb(100 100 100 / 50%)"), "#64646480");
  assert.equal(normalizeColor("hsl(30, 100%, 50%)"), "#ff8000ff");
  assert.equal(normalizeColor("hsl(30deg 100% 50% / 25%)"), "#ff800040");
  assert.equal(normalizeColor("rebeccapurple"), "#663399ff");
  assert.equal(normalizeColor("ROSYBROWN"), "#bc8f8fff");
  assert.equal(normalizeColor("não é cor", "#01020304"), "#01020304");
  assert.equal(parseColor("rgb(1, 2, 3)").g, 2);
  assert.equal(rgbaToHex({ r: 255, g: 0, b: 0, a: 0 }), "#ff000000");
  assert.equal(colorToCss("#ff000080"), "rgba(255, 0, 0, 0.502)");
  assert.equal(contrastColor("#ffffffff"), "#10131aff");
  assert.equal(contrastColor("#10131aff"), "#ffffffff");
});

test("tema: estilo do texto vincula o nó e sobrescritas são detectadas", () => {
  const theme = defaultTheme();
  assert.equal(TEXT_STYLE_KEYS.length, 8);
  for (const key of TEXT_STYLE_KEYS) {
    assert.ok(TEXT_STYLE_LABELS[key], `rótulo para ${key}`);
    const style = typographyStyle(theme, key);
    assert.ok(style.size >= 8 && style.size <= 240, `tamanho válido em ${key}`);
  }
  const node = makeNode("text", null);
  assert.equal(applyTypographyStyle(node, theme, "h2"), true);
  assert.equal(node.textStyle, "h2");
  const h2 = typographyStyle(theme, "h2");
  assert.equal(node.style.font.size, h2.size);
  assert.equal(node.style.font.weight, h2.weight);
  assert.equal(node.style.text.leading, h2.leading);
  assert.deepEqual(textStyleOverrides(node, theme, "h2"), []);
  node.style.font.size = h2.size + 6;
  assert.deepEqual(textStyleOverrides(node, theme, "h2"), ["tamanho"]);
  assert.equal(applyTypographyStyle(node, theme, "inexistente"), false);
  assert.equal(textStyleOverrides(node, theme, "h2").length, 1, "sobrescrita continua registrada");
});

test("tema: normalização mantém tipografia, paleta e vínculo válido", () => {
  const project = normalizeProject({
    schema: SCHEMA, version: VERSION,
    theme: { typography: { h1: { size: 999, weight: "900", family: "Arial" } }, palette: ["red", "inválida", "#0f0"] },
    nodes: [
      { id: "t", type: "text", props: { text: "a" }, textStyle: "h3" },
      { id: "c", type: "container", props: { text: "" }, textStyle: "h1" }
    ]
  });
  assert.equal(project.theme.typography.h1.size, 240, "tamanho limitado");
  assert.equal(project.theme.typography.h1.weight, "700", "peso inválido volta ao padrão");
  assert.equal(project.theme.typography.h1.family, "roboto", "fonte desconhecida volta ao padrão");
  assert.deepEqual(project.theme.palette, ["#ff0000ff", "#00ff00ff"], "paleta normalizada e inválida descartada");
  const text = project.nodes.find(n => n.id === "t");
  assert.equal(text.textStyle, "h3", "vínculo de texto preservado");
  const container = project.nodes.find(n => n.id === "c");
  assert.equal(container.textStyle, undefined, "vínculo inválido removido");
  const empty = normalizeProject({ schema: SCHEMA, version: VERSION, nodes: [] });
  assert.deepEqual(empty.theme.palette, defaultTheme().palette, "paleta padrão quando ausente");
});

// ---------------------------------------------------------------- Etapa 3: estados e efeitos
test("estados: normalização, limites e transition", () => {
  assert.deepEqual(STATE_KEYS, ["normal", "focused", "pressed", "selected", "disabled"]);
  for (const key of STATE_KEYS) assert.ok(STATE_LABELS[key], `rótulo de ${key}`);
  const st = normalizeStates({
    focused: {
      background: "red", color: "#fff", opacity: 999, scale: 5,
      shadow: 999, radius: -3, extra: 1,
      border: { width: 0, color: "blue", style: "dashed" }
    },
    pressed: { opacity: -5 },
    disabled: {},
    unknown: { background: "red" },
    normal: "não-objeto"
  });
  assert.ok(st.focused, "focused retido");
  assert.equal(st.focused.background, "#ff0000ff", "fundo normalizado");
  assert.equal(st.focused.color, "#ffffffff", "cor normalizada");
  assert.equal(st.focused.opacity, 100, "opacidade limitada a 100");
  assert.equal(st.focused.scale, 2, "escala limitada a 2");
  assert.equal(st.focused.shadow, 100, "sombra limitada a 100");
  assert.equal(st.focused.radius, 0, "cantos nunca negativos");
  assert.deepEqual(st.focused.border, { width: 0, color: "#0000ffff", style: "dashed" }, "borda parcial normalizada");
  assert.equal(st.focused.extra, undefined, "campo desconhecido descartado");
  assert.equal(st.pressed.opacity, 0, "opacidade negativa vai a 0");
  assert.equal(st.disabled, undefined, "estado vazio removido");
  assert.equal(st.unknown, undefined, "estado fora da allowlist removido");
  assert.equal(st.normal, undefined, "estado não-objeto removido");

  assert.equal(normalizeTransition(140), 140, "transição aceita");
  assert.equal(normalizeTransition(-5), 0, "transição negativa zerada");
  assert.equal(normalizeTransition(99999), 5000, "transição limitada a 5000");
  assert.equal(normalizeTransition("abc"), 0, "transição inválida zerada");
  assert.equal(normalizeTransition(""), 0, "transição vazia zerada");
});

test("checkbox e radio: defaults, efeitos e medida wrap com controle", () => {
  const check = makeNode("checkbox");
  assert.equal(check.name, "Checkbox");
  assert.equal(check.props.checked, false);
  assert.equal(check.props.group, "");
  assert.equal(check.props.text, "Marcar");
  assert.equal(check.width.mode, "wrap");
  assert.equal(check.height.mode, "wrap");
  const radio = makeNode("radio");
  assert.equal(radio.name, "Radio");
  assert.equal(radio.props.text, "Escolher");
  assert.equal(isTextType("checkbox"), false, "checkbox não é texto puro no layout");
  assert.equal(isTextType("radio"), false, "radio não é texto puro no layout");
  assert.equal(makeNode("text").style.effects.shadow.blur, 0, "sombra padrão sem desfoque");

  assert.deepEqual(controlExtras(check, 34), { w: 57, h: 43 }, "controle + espaço para fonte 34");
  assert.deepEqual(controlExtras(check, 24), { w: 40, h: 30 }, "controle + espaço para fonte 24");

  const { resolved } = layout([{
    id: "cb", type: "checkbox", anchor: "tl", position: { x: 20, y: 20 },
    width: { mode: "wrap" }, height: { mode: "wrap" },
    style: { padding: 10, font: { family: "roboto", size: 34, weight: "400", style: "normal" }, text: { leading: 1.2, wrap: "none" } },
    props: { text: "Marcar" }
  }]);
  const cb = resolved.get("cb");
  near(cb.w, 179, "largura wrap = rótulo + controle + gap + padding", 0.5);
  near(cb.h, 63, "altura wrap abraça o controle", 0.5);
  assert.equal(cb.node.props.checked, false);
});

test("estados: persistência normalizada no projeto", () => {
  const project = normalizeProject({
    schema: SCHEMA, version: VERSION,
    nodes: [
      {
        id: "b", type: "button", props: { text: "Ok" },
        states: { focused: { background: "#3a356fff", scale: 1.06, shadow: 18 } },
        transition: 140
      },
      { id: "c", type: "checkbox", props: { text: "Marcar", checked: true, group: "opcoes" } },
      { id: "c2", type: "radio", props: { text: "A" } }
    ]
  });
  const b = project.nodes.find(n => n.id === "b");
  assert.deepEqual(b.states.focused, { background: "#3a356fff", scale: 1.06, shadow: 18 }, "estado focado preservado");
  assert.equal(b.transition, 140, "transição preservada");
  const c = project.nodes.find(n => n.id === "c");
  assert.equal(c.props.checked, true, "checkbox marcado");
  assert.equal(c.props.group, "opcoes", "grupo preservado");
  const c2 = project.nodes.find(n => n.id === "c2");
  assert.equal(c2.props.checked, false, "radio começa desmarcado");
  assert.equal(c2.props.group, "", "grupo vazio por padrão");
});

test("efeitos: sombra normalizada no estilo", () => {
  const st = normalizeStyle({ effects: { shadow: { blur: 18, color: "#00000066", x: 4, y: 8 } } });
  assert.equal(st.effects.shadow.blur, 18);
  assert.equal(st.effects.shadow.color, "#00000066");
  assert.equal(st.effects.shadow.x, 4);
  assert.equal(st.effects.shadow.y, 8);
  const d = normalizeStyle({});
  assert.equal(d.effects.shadow.blur, 0, "padrão sem desfoque");
});

let failed = 0;
for (const [name, fn] of tests) {
  try {
    await fn();
    console.log(`OK - ${name}`);
  } catch (error) {
    failed++;
    console.error(`FAIL - ${name}`);
    console.error(error?.stack || error);
  }
}
if (failed) {
  console.error(`Falharam ${failed} de ${tests.length} testes de layout.`);
  process.exit(1);
}
console.log(`Testes de layout concluídos: ${tests.length} verificações.`);
