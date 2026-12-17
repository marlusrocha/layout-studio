import fs from "node:fs";

const html = fs.readFileSync("index.html","utf8");
const css = fs.readFileSync("assets/styles.css","utf8");
const js = fs.readFileSync("assets/app.js","utf8");

const checks = [
  ["título v3", html.includes("Layout Studio 3")],
  ["canvas", html.includes('id="stage"')],
  ["painel propriedades", html.includes('data-panel="properties"')],
  ["resolução lógica", js.includes("LOGICAL_WIDTH = 1920") && js.includes("LOGICAL_HEIGHT = 1080")],
  ["schema v3", js.includes('layout-studio/v3')],
  ["hierarquia", js.includes("parentId") && js.includes("childrenOf")],
  ["undo/redo", js.includes("function undo()") && js.includes("function redo()")],
  ["exportação JSON", js.includes("function exportProject()")],
  ["sem service worker", !html.includes("serviceWorker") && !js.includes("serviceWorker.register")],
  ["layout responsivo", css.includes("@media") && css.includes(".workspace")]
];

const failed = checks.filter(([,ok]) => !ok);
for (const [name,ok] of checks) console.log(`${ok ? "OK" : "FAIL"} - ${name}`);
if (failed.length) {
  console.error(`Falharam ${failed.length} verificações.`);
  process.exit(1);
}
console.log("Smoke tests concluídos.");


// Chrome já instalado no executor Linux do GitHub.
if (process.env.GITHUB_ACTIONS === "true") await import("./mobile.mjs");
