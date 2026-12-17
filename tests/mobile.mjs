import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { extname } from "node:path";
import assert from "node:assert/strict";

function exercise() {
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

  async function waitReady(frame) {
    for (let i = 0; i < 500; i++) {
      const win = frame.contentWindow;
      const doc = win?.document;
      const root = doc?.documentElement;
      if (doc && root && root.dataset.ready === "1") return { win, doc };
      await sleep(20);
    }
    throw new Error("timeout aguardando editor");
  }

  async function runTest() {
    const frame = document.querySelector("iframe");
    const { win, doc } = await waitReady(frame);
    const get = s => doc.querySelector(s);
    const all = s => [...doc.querySelectorAll(s)];
    const check = (ok, label) => { if (!ok) throw new Error(label); };
    const near = (a, b, label) => check(Math.abs(a - b) < 0.6, `${label} (${a} vs ${b})`);
    const num = v => parseFloat(v) || 0;
    const click = async el => {
      if (typeof el === "string") {
        const found = get(el);
        check(Boolean(found), `elemento ausente: ${el}`);
        el = found;
      }
      check(Boolean(el), "elemento ausente");
      el.click();
      await sleep(25);
    };
    const layer = name => {
      const button = all("[data-layer-select]").find(el => el.textContent.includes(name));
      check(Boolean(button), `camada ausente: ${name}`);
      return button;
    };
    const tab = async name => {
      const button = all("#tabs button").find(el => el.textContent === name);
      check(Boolean(button), `aba ausente: ${name}`);
      await click(button);
    };
    const boxOf = () => {
      const el = get("#stage .node.selected");
      check(Boolean(el), "seleção ausente");
      return {
        left: num(el.style.left), top: num(el.style.top),
        width: num(el.style.width), height: num(el.style.height)
      };
    };

    // 1. Palco 16:9 em 390px, sem régua fixa, guias em SVG.
    const stage = get("#stage").getBoundingClientRect();
    near(stage.x, 0, "palco.x");
    near(stage.y, 0, "palco.y");
    near(stage.width, 390, "palco.largura");
    check(!get("#rulers"), "régua fixa removida");
    check(!all("button").some(b => /Réguas/i.test(b.textContent)), "botão Réguas removido");
    check(Boolean(get("#guides")) && get("#guides").tagName.toLowerCase() === "svg", "guias em SVG");
    const workspace = get("#workspace").getBoundingClientRect();
    near(workspace.height / workspace.width, 1080 / 1920, "workspace 16:9");

    // 2. Grade desenhada em SVG.
    await click("#tools");
    check(!get("#drawer").hidden, "drawer abriu");
    await click("#gridBtn");
    check(Boolean(get("#guides pattern#gridPattern")) && Boolean(get("#guides .grid-path")), "grade SVG");

    // 3. Modo match, guias ancoradas e cotas em tempo real.
    await click(layer("Faixa de informações"));
    check(Boolean(get("#propertiesContent #tabs")), "inspetor abriu");
    const widthMode = get('.axis-card[data-axis="width"] select[data-path="width.mode"]');
    check(Boolean(widthMode) && widthMode.value === "fixed", "largura inicial fixa");
    widthMode.value = "match";
    widthMode.dispatchEvent(new win.Event("change", { bubbles: true }));
    await sleep(25);
    near(num(get("#stage .node.selected").style.width), 1920, "match ocupa 1920");
    check(get('.axis-card[data-axis="width"] select[data-path="width.mode"]').value === "match", "match persistido");
    check(Boolean(get("#guides .guide-parent")), "retângulo do pai");
    check(all("#guides .guide-line").length >= 2, "guias ancoradas");
    check(Boolean(get("#guides .guide-anchor")), "marcador da âncora");
    check(all("#guides .guide-cota").length >= 1, "cotas de distância");
    const labels = all("#guides .guide-label").map(el => el.textContent.trim());
    check(labels.some(t => t.startsWith("X")) && labels.some(t => t.startsWith("Y")), "rótulos X/Y");
    check(all("#selectionOverlay .selection-box").length === 1, "caixa de seleção");
    check(all("#selectionOverlay .resize-handle").length === 1, "alça de redimensionar");

    // 4. Texto wrap cresce com a quebra real e não estoura a caixa.
    await click(layer("Nome do canal"));
    check(get('.axis-card[data-axis="width"] select[data-path="width.mode"]').value === "wrap", "texto largura wrap");
    check(get('.axis-card[data-axis="height"] select[data-path="height.mode"]').value === "wrap", "texto altura wrap");
    await tab("Texto");
    const wrapSelect = get('select[data-path="style.text.wrap"]');
    check(Boolean(wrapSelect) && wrapSelect.value === "none", "texto novo começa sem quebra");
    wrapSelect.value = "auto";
    wrapSelect.dispatchEvent(new win.Event("change", { bubbles: true }));
    await sleep(25);
    const textarea = get('textarea[data-path="props.text"]');
    check(Boolean(textarea) && textarea.value === "Nome do canal", "conteúdo do texto");
    const before = boxOf();
    textarea.value = "Uma frase bem maior para quebrar em várias linhas dentro do container e provar que o modo automático abraça o conteúdo real";
    textarea.dispatchEvent(new win.Event("input", { bubbles: true }));
    await sleep(25);
    const after = boxOf();
    check(after.height > before.height + 10, "altura wrap cresceu com a quebra");
    check(after.width <= 1916 + 0.5, "texto limitado à área útil do pai");
    const span = get("#stage .node.selected .text-block");
    check(Boolean(span) && span.textContent.includes("várias linhas"), "texto renderizado");
    const spanRect = span.getBoundingClientRect();
    const nodeRect = get("#stage .node.selected").getBoundingClientRect();
    check(spanRect.bottom <= nodeRect.bottom + 1 && spanRect.right <= nodeRect.right + 1, "texto contido na caixa");

    // 5. Alinhar pela base contra um irmão.
    await click(layer("Programa atual"));
    const program = boxOf();
    const programBottom = program.top + program.height;
    await click(layer("Nome do canal"));
    await tab("Alinhar");
    const ref = get("#reference");
    check(Boolean(ref) && ref.options.length >= 2, "referência de irmão disponível");
    ref.selectedIndex = 1;
    ref.dispatchEvent(new win.Event("change", { bubbles: true }));
    await click('[data-action="align:Base"]');
    const aligned = boxOf();
    near(aligned.top + aligned.height, programBottom, "base alinhada ao irmão");

    // 6. Trocar a âncora preserva a caixa visual.
    await tab("Medidas");
    // O texto estava com âncora tl (ax=0); base = (0,1) -> bl.
    check(Boolean(get('[data-action="anchor:bl"].active')), "âncora atualizada para base esquerda");
    const beforeAnchor = boxOf();
    await click('[data-action="anchor:br"]');
    const afterAnchor = boxOf();
    near(afterAnchor.left, beforeAnchor.left, "âncora preserva left");
    near(afterAnchor.top, beforeAnchor.top, "âncora preserva top");
    near(afterAnchor.width, beforeAnchor.width, "âncora preserva width");
    near(afterAnchor.height, beforeAnchor.height, "âncora preserva height");
    check(Boolean(get('[data-action="anchor:br"].active')), "âncora br ativa");

    // 7. Desfazer e refazer.
    await click("#undoBtn");
    check(Boolean(get('[data-action="anchor:bl"].active')), "desfazer restaura âncora bl");
    await click("#redoBtn");
    check(Boolean(get('[data-action="anchor:br"].active')), "refazer restaura âncora br");

    // 8. Prévia sem guias/controles e retorno ao editor.
    await click("#previewBtn");
    check(doc.body.classList.contains("preview"), "modo prévia");
    check(win.getComputedStyle(get("#guides")).display === "none", "guias ocultas na prévia");
    check(all("#selectionOverlay .selection-box").length === 0, "sem caixa de seleção na prévia");
    check(all("#selectionOverlay .resize-handle").length === 0, "sem alça na prévia");
    await click("#previewExit button");
    check(!doc.body.classList.contains("preview"), "saiu da prévia");
    check(all("#selectionOverlay .selection-box").length === 1, "seleção restaurada ao sair da prévia");
    check(all("#guides .guide-line").length >= 2, "guias restauradas ao sair da prévia");

    document.title = "mobile-ok";
  }

  runTest().catch(error => {
    document.title = `erro: ${error?.message || error}`;
  });
}

const harness = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>iniciando</title></head><body>
<script>${exercise.toString()}</script>
<iframe width="390" height="800" src="/index.html"></iframe>
<script>exercise();</script>
</body></html>`;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".woff2": "font/woff2",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
};

const server = createServer((req, res) => {
  const path = decodeURIComponent(req.url.split("?")[0]);
  if (path === "/") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(harness);
    return;
  }
  if (!path.startsWith("/assets/") || path.includes("..") || !existsSync("." + path)) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { "Content-Type": MIME[extname(path)] || "application/octet-stream" });
  res.end(readFileSync("." + path));
});

await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
try {
  const { stdout } = await promisify(execFile)(
    "google-chrome",
    ["--headless", "--disable-gpu", "--dump-dom", "--virtual-time-budget=12000", `http://127.0.0.1:${server.address().port}/`],
    { timeout: 40000 }
  );
  assert.equal(stdout.match(/<title>(.*?)<\/title>/)?.[1], "mobile-ok");
} finally {
  server.close();
}
