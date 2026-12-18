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
    check(all("#selectionOverlay .resize-handle").length === 0, "sem círculo azul sobre o conteúdo");
    const labelClear = () => {
      const selectedBox = get("#selectionOverlay .selection-box").getBoundingClientRect();
      return all("#guides .guide-label").every(label => {
        const r = label.getBoundingClientRect();
        return r.right <= selectedBox.left + 1 || r.left >= selectedBox.right - 1 ||
          r.bottom <= selectedBox.top + 1 || r.top >= selectedBox.bottom - 1;
      });
    };
    check(labelClear(), "rótulos das guias fora da caixa selecionada");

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

    // 5. Botões − / + alteram o tamanho do texto (clique, toque e toque contínuo).
    const sizeInput = () => get('#propertiesContent input[data-path="style.font.size"]');
    const stepBtn = delta => all('#propertiesContent [data-step-path="style.font.size"]')
      .find(button => button.dataset.stepDelta === String(delta));
    const stageFont = () => num(get("#stage .node.selected .text-block").style.fontSize);
    const startSize = num(sizeInput().value);
    await click(stepBtn(1));
    near(num(sizeInput().value), startSize + 1, "botão + aumenta o tamanho");
    near(stageFont(), startSize + 1, "palco acompanha o botão +");
    await click(stepBtn(-1));
    near(num(sizeInput().value), startSize, "botão − diminui o tamanho");
    near(stageFont(), startSize, "palco acompanha o botão −");
    const pressed = stepBtn(1);
    pressed.dispatchEvent(new win.Event("pointerdown", { bubbles: true, cancelable: true }));
    await sleep(40);
    win.dispatchEvent(new win.Event("pointerup", { bubbles: true }));
    await sleep(40);
    near(num(sizeInput().value), startSize + 1, "toque simples altera o tamanho");
    const tapped = stepBtn(1);
    tapped.dispatchEvent(new win.Event("pointerdown", { bubbles: true, cancelable: true }));
    tapped.click();
    win.dispatchEvent(new win.Event("pointerup", { bubbles: true }));
    await sleep(40);
    near(num(sizeInput().value), startSize + 2, "toque com click não duplica o passo");
    const held = stepBtn(1);
    held.dispatchEvent(new win.Event("pointerdown", { bubbles: true, cancelable: true }));
    await sleep(560);
    win.dispatchEvent(new win.Event("pointerup", { bubbles: true }));
    await sleep(40);
    check(num(sizeInput().value) >= startSize + 5, "toque contínuo repete o passo");

    // 6. Seis alinhamentos contra o pai, cada posição separada e com ícone.
    // Texto curto para a caixa não ocupar toda a largura do pai (senão o
    // centro/direita ficariam presos ao limite e o teste não provaria nada).
    await tab("Texto");
    const content = get('textarea[data-path="props.text"]');
    check(Boolean(content), "conteúdo do texto disponível");
    content.value = "Canal";
    content.dispatchEvent(new win.Event("input", { bubbles: true }));
    await sleep(40);
    await tab("Alinhar");
    check(all("#propertiesContent .align-btn").length === 6, "seis posições de alinhamento");
    check(all("#propertiesContent .align-btn svg").length === 6, "ícones nas posições de alinhamento");
    check(all("#propertiesContent .align-row").length === 2, "faixas horizontal e vertical");
    // Filhos são posicionados a partir da padding-box do pai: a área útil do pai,
    // no mesmo espaço do style.left do filho, começa no padding e termina antes da borda.
    const parentContent = () => {
      const el = get("#stage .node.selected").parentElement;
      const cs = win.getComputedStyle(el);
      const borderX = parseFloat(cs.borderLeftWidth) || 0;
      const borderY = parseFloat(cs.borderTopWidth) || 0;
      const padX = parseFloat(cs.paddingLeft) || 0;
      const padY = parseFloat(cs.paddingTop) || 0;
      const w = parseFloat(el.style.width) || el.offsetWidth;
      const h = parseFloat(el.style.height) || el.offsetHeight;
      // A origem (0) no estilo do filho é a borda interna (padding-box) do pai;
      // a largura do nó-pai é border-box, então descontamos as duas bordas.
      return {
        left: padX,
        top: padY,
        right: w - 2 * borderX - padX,
        bottom: h - 2 * borderY - padY,
        width: w - 2 * (borderX + padX),
        height: h - 2 * (borderY + padY)
      };
    };
    const pb = parentContent();
    const alignCases = [
      ["Esquerda", box => box.left, pb.left],
      ["Centro X", box => box.left + box.width / 2, pb.left + (pb.right - pb.left) / 2],
      ["Direita", box => box.left + box.width, pb.right],
      ["Topo", box => box.top, pb.top],
      ["Centro Y", box => box.top + box.height / 2, pb.top + (pb.bottom - pb.top) / 2],
      ["Base", box => box.top + box.height, pb.bottom]
    ];
    for (const [action, pick, target] of alignCases) {
      await click(`[data-action="align:${action}"]`);
      near(pick(boxOf()), target, `alinhamento ${action} no pai`);
      check(all("#guides .guide-line").length >= 2, `guias com alinhamento ${action}`);
      const labels = all("#guides .guide-label").map(el => el.textContent.trim());
      check(labels.some(t => t.startsWith("X")) && labels.some(t => t.startsWith("Y")), `rótulos X/Y com ${action}`);
    }

    // 7. Alinhar contra um irmão mantém a referência.
    await click(layer("Programa atual"));
    const program = boxOf();
    await click(layer("Nome do canal"));
    await tab("Alinhar");
    const ref = get("#reference");
    check(Boolean(ref) && ref.options.length >= 2, "referência de irmão disponível");
    ref.selectedIndex = 1;
    ref.dispatchEvent(new win.Event("change", { bubbles: true }));
    await click('[data-action="align:Base"]');
    near(boxOf().top + boxOf().height, program.top + program.height, "base alinhada ao irmão");
    await click('[data-action="align:Centro X"]');
    near(boxOf().left + boxOf().width / 2, program.left + program.width / 2, "centro alinhado ao irmão");

    // 8. Os nove pontos de âncora preservam a caixa visual.
    await tab("Medidas");
    const anchorBox = boxOf();
    check(anchorBox.width > 0 && anchorBox.height > 0, "caixa do texto medida");
    for (const key of ["tl", "tc", "tr", "ml", "c", "mr", "bl", "bc", "br"]) {
      await click(`[data-action="anchor:${key}"]`);
      const moved = boxOf();
      near(moved.left, anchorBox.left, `âncora ${key} preserva left`);
      near(moved.top, anchorBox.top, `âncora ${key} preserva top`);
      near(moved.width, anchorBox.width, `âncora ${key} preserva width`);
      near(moved.height, anchorBox.height, `âncora ${key} preserva height`);
      check(Boolean(get(`[data-action="anchor:${key}"].active`)), `âncora ${key} ativa`);
      check(labelClear(), `rótulos fora da caixa com âncora ${key}`);
    }

    // 9. Desfazer e refazer voltam pela âncora.
    await click("#undoBtn");
    check(Boolean(get('[data-action="anchor:bc"].active')), "desfazer restaura âncora bc");
    await click("#redoBtn");
    check(Boolean(get('[data-action="anchor:br"].active')), "refazer restaura âncora br");

    // 10. Tema: estilo do tema vincula e sobrescrita local é preservada.
    await click(layer("Programa atual"));
    await click('.bottom-nav button[data-tab="theme"]');
    check(all("#themeContent .type-chip").length === 8, "oito estilos de texto no tema");
    check(Boolean(get("#themeContent [data-action='apply-theme-style']")), "aplicar estilo do tema");
    await click('[data-theme-style="caption"]');
    await click('[data-action="apply-theme-style"]');
    const captionSize = num(get('[data-theme-path="typography.caption.size"]').value);
    await click('.bottom-nav button[data-tab="properties"]');
    await tab("Texto");
    near(num(sizeInput().value), captionSize, "estilo do tema aplicado ao texto");
    near(stageFont(), captionSize, "palco com o tamanho do estilo do tema");
    check(get('#propertiesContent select[data-path="textStyle"]').value === "caption", "vínculo gravado no nó");
    const themeSize = value => {
      const field = get('[data-theme-path="typography.caption.size"]');
      field.value = String(value);
      field.dispatchEvent(new win.Event("change", { bubbles: true }));
    };
    await click('.bottom-nav button[data-tab="theme"]');
    themeSize(captionSize + 6);
    await sleep(40);
    await click('.bottom-nav button[data-tab="properties"]');
    await tab("Texto");
    near(num(sizeInput().value), captionSize + 6, "tema atualiza o texto vinculado");
    await click(stepBtn(1));
    await click(stepBtn(1));
    const overridden = num(sizeInput().value);
    check(Boolean(get('#propertiesContent .hint')) && get('#propertiesContent .hint').textContent.includes("tamanho"), "sobrescrita de tamanho avisada");
    await click('.bottom-nav button[data-tab="theme"]');
    themeSize(captionSize - 2);
    await sleep(40);
    await click('.bottom-nav button[data-tab="properties"]');
    await tab("Texto");
    near(num(sizeInput().value), overridden, "sobrescrita local sobrevive ao tema");

    // 11. Campo de cor abre o seletor circular e fecha sem alterar o valor.
    await tab("Estilo");
    const swatch = get('[data-color-path="style.background"]');
    check(Boolean(swatch), "campo de cor no inspetor");
    const colorBefore = swatch.dataset.colorValue;
    await click(swatch);
    check(!get("#colorPicker").hidden, "seletor de cor abriu");
    check(Boolean(get("#colorWheel")) && Boolean(get("#colorInput")), "roda e campo de cor presentes");
    check(all("#colorPalette .swatch").length >= 1, "paleta do tema no seletor");
    const input = get("#colorInput");
    input.value = "hsl(200, 80%, 60%)";
    input.dispatchEvent(new win.Event("input", { bubbles: true }));
    await sleep(25);
    check(get("#colorError").hidden, "cor válida aceita sem erro");
    check(/^#[0-9a-f]{8}$/.test(get("#colorHexLabel").textContent), "prévia em #rrggbbaa");
    input.value = "não é cor";
    input.dispatchEvent(new win.Event("input", { bubbles: true }));
    await sleep(25);
    check(!get("#colorError").hidden, "cor inválida mostra erro");
    await click('[data-color-close]');
    check(get("#colorPicker").hidden, "seletor de cor fechado");
    check(get('[data-color-path="style.background"]').dataset.colorValue === colorBefore, "cor inalterada ao fechar");

    // 11b. Checkbox: inserir, marcar e simular estado (foco) no palco.
    await click('.bottom-nav button[data-tab="insert"]');
    check(Boolean(get('[data-add="checkbox"]')) && Boolean(get('[data-add="radio"]')), "catálogo com checkbox e radio");
    await click('[data-add="checkbox"]');
    check(get("#stage .node.selected")?.classList.contains("type-checkbox"), "checkbox inserido e selecionado");
    await tab("Elemento");
    const checkboxControl = () => get("#stage .node.selected .node-control");
    check(Boolean(checkboxControl()), "controle do checkbox no palco");
    await click('[data-action="toggle-checked"]');
    check(checkboxControl()?.classList.contains("checked"), "checkbox marcado no palco");
    await tab("Estados");
    check(Boolean(get('[data-preview-state="focused"]')), "chip de prévia de foco");
    check(all('[data-edit-state]').length === 5, "cinco estados para editar");
    const scalePlus = all('[data-step-path="states.focused.scale"]').find(b => b.dataset.stepDelta === "0.02");
    check(Boolean(scalePlus), "stepper de escala do estado focado");
    await click(scalePlus);
    check(Number(get('[data-path="states.focused.scale"]').value) === 1.02, "escala sobrescrita no estado focado");
    check(Boolean(get(".state-field.overridden")), "campo marcado como sobrescrita");
    await click('[data-preview-state="focused"]');
    check(get("#stage .node.selected").style.transform.includes("scale"), "palco aplica a escala do estado focado");
    check(get("#stage .node.selected").classList.contains("state-focused"), "nó marcado com estado simulado");
    await click('[data-preview-state="normal"]');
    check(get("#stage .node.selected").style.transform === "none" || get("#stage .node.selected").style.transform === "", "prévia normal zera a escala");
    await click('[data-action="state-clear-state:focused"]');
    check(all(".state-field.overridden").length === 0, "estado limpo volta aos padrões");
    await tab("Elemento");
    await click('[data-action="toggle-checked"]');
    check(!checkboxControl()?.classList.contains("checked"), "checkbox desmarcado");

    // 12. Prévia sem guias/controles e retorno ao editor.
    await click("#previewBtn");
    check(doc.body.classList.contains("preview"), "modo prévia");
    check(win.getComputedStyle(get("#guides")).display === "none", "guias ocultas na prévia");
    check(all("#selectionOverlay .selection-box").length === 0, "sem caixa de seleção na prévia");
    check(all("#selectionOverlay *").length === 0, "sem controles na prévia");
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
  if (path.includes("..") || !existsSync("." + path)) {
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
