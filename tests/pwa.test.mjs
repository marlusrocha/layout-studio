import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const exists = file => fs.existsSync(path.join(root, file));

const html = read("index.html");
const manifest = JSON.parse(read("manifest.webmanifest"));
const sw = read("sw.js");
const pwa = read("assets/js/pwa.js");
const app = read("assets/app.js");

// ---------- manifesto instalável ----------
assert.equal(manifest.id, "./", "id do app");
assert.equal(manifest.name, "Layout Studio 3.1", "nome do app");
assert.equal(manifest.short_name, "Layout Studio", "nome curto");
assert.equal(manifest.start_url, "./?source=pwa", "start_url");
assert.equal(manifest.scope, "./", "scope");
assert.equal(manifest.display, "standalone", "display de fallback");
assert.ok(!(manifest.display_override || []).includes("fullscreen"), "sem fullscreen: barra de status e navegação do sistema visíveis");
assert.deepEqual(manifest.display_override || [], [], "sem display_override que esconda as barras do sistema");
assert.equal(manifest.launch_handler?.client_mode, "navigate-existing", "reaproveita a janela do app");
assert.equal(manifest.handle_links, "preferred", "links dentro do escopo abrem no app");
assert.equal(manifest.background_color, "#0d1016", "cor de fundo");
assert.equal(manifest.theme_color, "#10131a", "cor do tema");
assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 3, "ícones do manifesto");

const pngSize = file => {
  const data = fs.readFileSync(path.join(root, file));
  assert.equal(data.toString("hex", 0, 8), "89504e470d0a1a0a", `${file} é PNG`);
  return { width: data.readUInt32BE(16), height: data.readUInt32BE(20) };
};
const purposes = new Set();
for (const icon of manifest.icons) {
  assert.ok(exists(icon.src), `ícone existe: ${icon.src}`);
  assert.equal(icon.type, "image/png", `tipo do ícone: ${icon.src}`);
  const size = pngSize(icon.src);
  assert.equal(`${size.width}x${size.height}`, icon.sizes, `tamanho real de ${icon.src}`);
  purposes.add(icon.purpose || "any");
}
assert.ok(purposes.has("any"), "ícone any");
assert.ok(purposes.has("maskable"), "ícone maskable");
assert.deepEqual(pngSize("assets/icons/icon-192.png"), { width: 192, height: 192 }, "192 px");
assert.deepEqual(pngSize("assets/icons/icon-512.png"), { width: 512, height: 512 }, "512 px");
assert.deepEqual(pngSize("assets/icons/apple-touch-icon.png"), { width: 180, height: 180 }, "apple touch icon");

// ---------- HTML aponta para o app ----------
assert.ok(/<link rel="manifest" href="\.\/manifest\.webmanifest">/.test(html), "link do manifesto");
assert.ok(/rel="apple-touch-icon"/.test(html), "apple touch icon no HTML");
assert.ok(/rel="icon"[^>]+icon-192\.png/.test(html), "favicon no HTML");
assert.ok(/name="theme-color"/.test(html), "theme-color no HTML");

// ---------- service worker e registro ----------
assert.ok(sw.includes('addEventListener("install"'), "SW instala");
assert.ok(sw.includes("skipWaiting()"), "SW assume o controle");
assert.ok(sw.includes("clients.claim()"), "SW controla as páginas abertas");
assert.ok(sw.includes('addEventListener("fetch"'), "SW intercepta requisições");
assert.ok(sw.includes('fetch(request, { cache: "no-store" })'), "rede primeiro sem cache HTTP");
assert.ok(sw.includes("caches.delete"), "remove caches antigos");
assert.ok(pwa.includes('register("./sw.js"'), "registra ./sw.js");
assert.ok(pwa.includes('updateViaCache: "none"'), "atualização do SW ignora cache HTTP");
assert.ok(pwa.includes("controllerchange") && pwa.includes("location.reload()"), "recarrega após atualização");
assert.ok(app.includes('from "./js/pwa.js?v='), "app importa pwa.js");
assert.ok(app.includes("registerPwa();"), "app registra o PWA");

// ---------- versão única entre HTML, imports e CORE ----------
const htmlVersion = html.match(/assets\/app\.js\?v=(\d+)/)?.[1];
assert.ok(htmlVersion, "versão do app.js no HTML");
assert.equal(html.match(/assets\/styles\.css\?v=(\d+)/)?.[1], htmlVersion, "mesma versão no CSS");
assert.equal(sw.match(/const VERSION = "(\d+)"/)?.[1], htmlVersion, "mesma versão no SW");

const sources = ["assets/app.js", ...fs.readdirSync(path.join(root, "assets/js")).filter(f => f.endsWith(".js")).map(f => `assets/js/${f}`)];
const importVersions = new Set();
for (const file of sources) {
  for (const match of read(file).matchAll(/from "\.\/[^"]+\.js\?v=(\d+)"/g)) importVersions.add(match[1]);
}
assert.deepEqual([...importVersions], [htmlVersion], "imports ESM na mesma versão");

const coreBlock = sw.match(/const CORE = \[([\s\S]*?)\];/)?.[1] || "";
const core = [...coreBlock.matchAll(/"([^"]+)"/g)].map(match => match[1]);
assert.ok(core.length >= 20, "CORE do SW preenchido");
for (const entry of core) {
  if (entry === "./") continue;
  const clean = entry.split("?")[0];
  assert.ok(exists(clean), `CORE existe: ${clean}`);
  if (entry.includes("?v=")) assert.equal(entry.match(/\?v=(\d+)/)?.[1], htmlVersion, `CORE na versão: ${entry}`);
}

console.log(`PWA: manifesto, ${manifest.icons.length} ícones, service worker e cache ?v=${htmlVersion} OK.`);
