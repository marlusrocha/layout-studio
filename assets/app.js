const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const STORAGE_KEY = "layout-studio-v3-project";
const HISTORY_LIMIT = 30;
const LOGICAL_WIDTH = 1920;
const LOGICAL_HEIGHT = 1080;
const clone = value => JSON.parse(JSON.stringify(value));
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const uid = () => crypto.randomUUID?.() || ("n-" + Date.now().toString(36) + Math.random().toString(36).slice(2));
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[ch]));

function defaultProject() {
  return {
    schema: "layout-studio/v3",
    version: 3,
    coordinateSpace: { width: LOGICAL_WIDTH, height: LOGICAL_HEIGHT, units: "reference-px", origin: "top-left" },
    canvas: { width: LOGICAL_WIDTH, height: LOGICAL_HEIGHT, background: "#151922", gridSize: 20 },
    nodes: []
  };
}

function baseStyle() {
  return {
    background: "#ffffff",
    color: "#151922",
    opacity: 100,
    radius: 16,
    borderWidth: 0,
    borderColor: "#ffffff",
    padding: 0,
    margin: 0,
    fontSize: 36,
    fontFamily: "Roboto",
    fontWeight: "500",
    textAlign: "center"
  };
}

function makeNode(type, parentId = null) {
  const common = {
    id: uid(), type, name: "", parentId,
    x: 80, y: 80, w: 360, h: 120,
    visible: true, locked: false, z: Date.now(),
    style: baseStyle(),
    props: { text: "", icon: "star", src: "", fit: "cover" }
  };
  if (type === "text") {
    common.name = "Texto";
    common.autoW = true; common.autoH = true; common.style.wrap = "nowrap";
    common.w = 520; common.h = 90;
    common.style.background = "transparent";
    common.style.color = "#ffffff";
    common.style.fontSize = 42;
    common.props.text = "Novo texto";
  } else if (type === "button") {
    common.name = "Botão";
    common.w = 320; common.h = 110;
    common.style.background = "#ffffff";
    common.style.radius = 22;
    common.props.text = "Botão";
  } else if (type === "icon") {
    common.name = "Ícone";
    common.w = 120; common.h = 120;
    common.style.background = "transparent";
    common.style.color = "#ffffff";
    common.style.fontSize = 72;
    common.props.icon = "star";
  } else if (type === "image") {
    common.name = "Imagem";
    common.w = 360; common.h = 220;
    common.style.background = "#2a3140";
  } else if (type === "container") {
    common.name = "Container";
    common.w = 760; common.h = 320;
    common.style.background = "#ffffff12";
    common.style.borderWidth = 2;
    common.style.borderColor = "#ffffff44";
    common.style.radius = 20;
  } else if (type === "player") {
    common.name = "Player";
    common.x = 0; common.y = 0;
    common.w = parentId ? 800 : LOGICAL_WIDTH;
    common.h = parentId ? 450 : LOGICAL_HEIGHT;
    common.style.background = "#0b0d11";
    common.style.color = "#d8dde7";
    common.style.radius = 0;
    common.z = 1;
  }
  return common;
}

const state = {
  project: defaultProject(),
  selectedId: null,
  activePanel: "insert",
  grid: false,
  snap: true,
  zoom: 1,
  fitScale: 1,
  scale: 1,
  history: [],
  future: [],
  toastTimer: null,
  drag: null,
  resize: null,
  stepHold: null,
  inputSnapshotTaken: false
};

const stage = $("#stage");
const stageFrame = $("#stageFrame");
const workspace = $("#workspace");
const propertiesContent = $("#propertiesContent");
const layersList = $("#layersList");

function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => el.classList.remove("show"), 1700);
}

function nodeById(id) {
  return state.project.nodes.find(node => node.id === id) || null;
}

function childrenOf(parentId) {
  return state.project.nodes.filter(node => node.parentId === parentId).sort((a,b) => a.z - b.z);
}

function selectedNode() {
  return nodeById(state.selectedId);
}

function projectSnapshot() {
  return JSON.stringify(state.project);
}

function pushHistory() {
  const snapshot = projectSnapshot();
  if (state.history.at(-1) === snapshot) return;
  state.history.push(snapshot);
  if (state.history.length > HISTORY_LIMIT) state.history.shift();
  state.future = [];
  updateHistoryButtons();
}

function undo() {
  if (!state.history.length) return;
  state.future.push(projectSnapshot());
  state.project = normalizeProject(JSON.parse(state.history.pop()));
  if (state.selectedId && !nodeById(state.selectedId)) state.selectedId = null;
  save(false);
  renderAll();
}

function redo() {
  if (!state.future.length) return;
  state.history.push(projectSnapshot());
  state.project = normalizeProject(JSON.parse(state.future.pop()));
  if (state.selectedId && !nodeById(state.selectedId)) state.selectedId = null;
  save(false);
  renderAll();
}

function updateHistoryButtons() {
  $("#undoBtn").disabled = !state.history.length;
  $("#redoBtn").disabled = !state.future.length;
}

function normalizeProject(raw) {
  const fallback = defaultProject();
  if (!raw || typeof raw !== "object") return fallback;
  const nodes = Array.isArray(raw.nodes) ? raw.nodes.map((node, index) => {
    const clean = {
      ...makeNode(["text","button","icon","image","container","player"].includes(node.type) ? node.type : "text"),
      ...node,
      id: String(node.id || uid()),
      parentId: node.parentId || null,
      x: Number(node.x) || 0,
      y: Number(node.y) || 0,
      w: Math.max(1, Number(node.w) || 100),
      h: Math.max(1, Number(node.h) || 50),
      visible: node.visible !== false,
      locked: node.locked === true,
      z: Number(node.z) || index + 1,
      style: { ...baseStyle(), ...(node.style || {}) },
      props: { text:"",icon:"star",src:"",fit:"cover", ...(node.props || {}) }
    };
    return clean;
  }) : [];
  const validIds = new Set(nodes.map(n => n.id));
  for (const node of nodes) if (node.parentId && !validIds.has(node.parentId)) node.parentId = null;
  return {
    schema: "layout-studio/v3",
    version: 3,
    coordinateSpace: { width: LOGICAL_WIDTH, height: LOGICAL_HEIGHT, units: "reference-px", origin: "top-left" },
    canvas: { ...fallback.canvas, ...(raw.canvas || {}), width: LOGICAL_WIDTH, height: LOGICAL_HEIGHT },
    nodes
  };
}

function save(showToast = false) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.project));
  if (showToast) toast("Projeto salvo");
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) state.project = normalizeProject(JSON.parse(raw));
  } catch (error) {
    console.warn("Falha ao carregar projeto local", error);
    state.project = defaultProject();
  }
}

let rulers = true, section = "Medidas", reference = "", lastId;
$("#tools").onclick = () => {
  const drawer = $("#drawer");
  drawer.hidden = !drawer.hidden;
  $("#inspector").scrollTop = 0;
};
$("#screen").onclick = () => { $("#drawer").hidden=true; setSelected(null); };
$("#rulers").onclick = event => {
  rulers = !rulers;
  event.currentTarget.classList.toggle("active",rulers);
  drawGuides();
};

function drawGuides(){
  const canvas = $("#guides"), scale = state.scale;
  const w = 1920*scale, h = 1080*scale;
  canvas.width = Math.round(w*2);
  canvas.height = Math.round(h*2);
  const ctx = canvas.getContext("2d");
  ctx.scale(2,2);
  if(state.grid){
    const step = clamp(Number(state.project.canvas.gridSize)||20,5,200);
    ctx.strokeStyle = "#76ddff88";
    ctx.lineWidth = .65;
    ctx.beginPath();
    for(let x=step;x<1920;x+=step){ctx.moveTo(x*scale,0);ctx.lineTo(x*scale,h)}
    for(let y=step;y<1080;y+=step){ctx.moveTo(0,y*scale);ctx.lineTo(w,y*scale)}
    ctx.stroke();
  }
  if(!rulers) return;
  ctx.fillStyle="#10131ad9";
  ctx.fillRect(0,0,w,14);ctx.fillRect(0,14,14,h);
  for(const vertical of [false,true]){
    ctx.save();
    if(vertical) ctx.transform(0,1,1,0,0,0);
    ctx.fillStyle="#ebefff";ctx.font="9px sans-serif";
    for(let i=0;i<(vertical?1080:1920);i+=60){
      const t=i*scale;
      ctx.fillRect(t,11,1,3);
      if(i%240===0 && (!vertical || i)){
        ctx.save();ctx.translate(t+2,9);
        if(vertical){ctx.scale(1,-1);ctx.translate(0,4)}
        ctx.fillText(i,0,0);ctx.restore();
      }
    }
    ctx.restore();
  }
  const box=stage.querySelector(".selected")?.getBoundingClientRect();
  if(box){
    const origin=stage.getBoundingClientRect();
    ctx.fillStyle="#58f4cd";
    ctx.fillRect(box.left-origin.left,11,box.width,3);
    ctx.fillRect(11,box.top-origin.top,3,box.height);
  }
}

function inset(node){
  return Number(node.style.padding||0)+Number(node.style.borderWidth||0);
}
function offset(node){
  const parent=nodeById(node.parentId);
  return Number(node.style.margin||0)+Number(parent?.style.padding||0);
}
function position(node,axis){
  return node[axis]+Number(node.style.margin||0);
}
function align(node,action){
  const sibling=childrenOf(node.parentId).find(n=>n.id===reference && n!==node);
  const bounds=parentBounds(node);
  const horizontal=["Esquerda","Centro X","Direita"].includes(action);
  const axis=horizontal?"x":"y", size=horizontal?"w":"h";
  const start=sibling?position(sibling,axis)-Number(node.style.margin||0):0;
  const span=(sibling||bounds)[size];
  const ratio=["Esquerda","Topo"].includes(action)?0:action.startsWith("Centro")?.5:1;
  node[horizontal?"fillW":"fillH"]=false;
  node[axis]=Math.round(start+(span-node[size])*ratio);
}

function fitStage() {
  const rect = workspace.getBoundingClientRect();
  const padding = 0;
  const availableW = Math.max(120, rect.width - padding * 2);
  const availableH = Math.max(80, rect.height - padding * 2);
  state.fitScale = Math.min(availableW / LOGICAL_WIDTH, availableH / LOGICAL_HEIGHT);
  state.scale = clamp(state.fitScale * (document.body.classList.contains("preview") ? 1 : state.zoom), 0.05, 3);
  stage.style.transform = `scale(${state.scale})`;
  stageFrame.style.width = `${LOGICAL_WIDTH * state.scale}px`;
  stageFrame.style.height = `${LOGICAL_HEIGHT * state.scale}px`;
  drawGuides();
  $("#zoomValue").textContent = Math.round(state.zoom * 100) + "%";
}

function setZoom(next) {
  state.zoom = clamp(Math.round(next * 100) / 100, .5, 2.5);
  fitStage();
}

function renderStage() {
  stage.innerHTML = "";
  stage.style.backgroundColor = state.project.canvas.background;

  const roots = childrenOf(null);
  for (const node of roots) enforceNodeBounds(node);
  for (const node of roots) stage.append(createNodeElement(node));
  drawGuides();
}

function createNodeElement(node) {
  const el = document.createElement("div");
  el.className = `node type-${node.type}`;
  el.dataset.id = node.id;
  if (node.id === state.selectedId) el.classList.add("selected");
  if (node.locked) el.classList.add("locked");
  if (!node.visible) el.hidden = true;
  Object.assign(el.style, {
    left: offset(node)+node.x + "px",
    top: offset(node)+node.y + "px",
    width: node.w + "px",
    height: node.h + "px",
    zIndex: "0",
    opacity: String(clamp(Number(node.style.opacity) || 0, 0, 100) / 100),
    background: node.style.background,
    color: node.style.color,
    borderRadius: (Number(node.style.radius) || 0) + "px",
    border: `${Number(node.style.borderWidth) || 0}px ${node.style.borderStyle||"solid"} ${node.style.borderColor}`,

    fontFamily: node.style.fontFamily,
    fontSize: (Number(node.style.fontSize) || 16) + "px",
    fontWeight: node.style.fontWeight,
    textAlign: node.style.textAlign
  });

  const content = document.createElement("div");
  content.className = "node-content";
  content.style.justifyContent = ({left:"flex-start",center:"center",right:"flex-end"}[node.style.textAlign] || "center");
  content.style.padding = (Number(node.style.padding) || 0) + "px";

  if (node.type === "text" || node.type === "button") {
    const t=document.createElement("span"), st=node.style;
    t.textContent=node.props.text;
    Object.assign(t.style,{
      minWidth:"0",maxWidth:"100%",fontStyle:st.fontStyle,
      textDecoration:st.decoration,textTransform:st.transform,
      lineHeight:st.leading?st.leading/100:"normal",
      letterSpacing:(st.tracking||0)+"px",whiteSpace:st.wrap||"pre-wrap",overflow:"hidden",textOverflow:st.overflow||"clip"
    });
    content.style.alignItems=st.vertical||"center";
    content.append(t);
  } else if (node.type === "icon") {
    const icon = document.createElement("span");
    icon.className = "mi";
    icon.style.fontSize = "1em";
    icon.textContent = node.props.icon || "star";
    content.append(icon);
  } else if (node.type === "image") {
    if (node.props.src) {
      const img = document.createElement("img");
      img.src = node.props.src;
      img.alt = node.name;
      img.style.objectFit = node.props.fit || "cover";
      content.append(img);
    } else {
      const icon = document.createElement("span");
      icon.className = "mi";
      icon.style.fontSize = "64px";
      icon.textContent = "image";
      content.append(icon);
    }
  }
  el.append(content);

  for (const child of childrenOf(node.id)) el.append(createNodeElement(child));

  if (node.id === state.selectedId && !node.locked && !document.body.classList.contains("preview")) {
    const handle = document.createElement("div");
    handle.className = "resize-handle";
    handle.dataset.resize = node.id;
    el.append(handle);
  }

  el.addEventListener("pointerdown", onNodePointerDown);
  return el;
}

function parentBounds(node) {
  const parent = node.parentId ? nodeById(node.parentId) : null;
  const gap=2*((parent?inset(parent):0)+Number(node.style.margin||0));
  return {w:Math.max(1,(parent?.w??1920)-gap),h:Math.max(1,(parent?.h??1080)-gap)};
}

function snapValue(value) {
  if (!state.snap) return Math.round(value);
  const size = Number(state.project.canvas.gridSize) || 20;
  return Math.round(value / size) * size;
}

function onNodePointerDown(event) {
  if (document.body.classList.contains("preview")) return;
  const target = event.currentTarget;
  const id = target.dataset.id;
  const node = nodeById(id);
  if (!node || node.locked) return;

  event.stopPropagation();
  setSelected(id);

  if (event.target.closest(".resize-handle")) {
    startResize(event, node);
    return;
  }

  pushHistory();
  const start = { startX: event.clientX, startY: event.clientY, nodeX: node.x, nodeY: node.y };
  state.drag = { id, pointerId: event.pointerId, ...start };
  stage.setPointerCapture?.(event.pointerId);
}

function startResize(event, node) {
  event.stopPropagation();
  pushHistory();
  state.resize = {
    id: node.id,
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    w: node.w,
    h: node.h
  };
  stage.setPointerCapture?.(event.pointerId);
}

window.addEventListener("pointermove", event => {
  if ((state.drag||state.resize)?.pointerId!==event.pointerId) return;
  if (state.drag) {
    const node = nodeById(state.drag.id);
    if (!node) return;
    const dx = (event.clientX - state.drag.startX) / state.scale;
    const dy = (event.clientY - state.drag.startY) / state.scale;
    const bounds = parentBounds(node);
    node.x = clamp(snapValue(state.drag.nodeX + dx), 0, Math.max(0, bounds.w - node.w));
    node.y = clamp(snapValue(state.drag.nodeY + dy), 0, Math.max(0, bounds.h - node.h));
    enforceNodeBounds(node);
    renderStage();
    updateSelectionSummary();
  } else if (state.resize) {
    const node = nodeById(state.resize.id);
    if (!node) return;
    const dx = (event.clientX - state.resize.startX) / state.scale;
    const dy = (event.clientY - state.resize.startY) / state.scale;
    const bounds = parentBounds(node);
    if(Math.abs(dx)>3) {node.fillW=false;node.autoW=false;}
    if(Math.abs(dy)>3) {node.fillH=false;node.autoH=false;}
    node.w = clamp(snapValue(state.resize.w + dx), 20, Math.max(20, bounds.w - node.x));
    node.h = clamp(snapValue(state.resize.h + dy), 20, Math.max(20, bounds.h - node.y));
    enforceNodeBounds(node);
    renderStage();
    updateSelectionSummary();
  }
});

for(const end of ["pointerup","pointercancel"]) window.addEventListener(end, event => {
  if ((state.drag||state.resize)?.pointerId!==event.pointerId) return;
  if (state.drag || state.resize) {
    state.drag = null;
    state.resize = null;
    save(false);
    renderProperties();
  }
});

stage.addEventListener("pointerdown", event => {
  if (event.target === stage) setSelected(null);
});

function setSelected(id) {
  state.selectedId = id;
  setPanel("properties");
  renderStage();
  updateSelectionSummary();
  if (state.activePanel === "properties") renderProperties();
  renderLayers();
}

function updateSelectionSummary() {
  const node = selectedNode();
  $("#selectionName").textContent = node ? `${node.name} · X ${node.x} Y ${node.y} · ${node.w}×${node.h}` : "Tela 1920×1080";
  $("#deleteBtn").disabled = !node;
  $("#duplicateBtn").disabled = !node;
}

function addNode(type) {
  const selected = selectedNode();
  const parentId = selected?.type === "container" ? selected.id : null;
  pushHistory();
  const node = makeNode(type, parentId);
  if (parentId) {
    node.x = 30; node.y = 30;
    const parent = nodeById(parentId);
    node.w = Math.min(node.w, Math.max(40, parent.w - 60));
    node.h = Math.min(node.h, Math.max(40, parent.h - 60));
  }
  enforceNodeBounds(node);
  state.project.nodes.push(node);
  state.selectedId = node.id;
  save(false);
  setPanel("properties");
  renderAll();
  toast(parentId ? "Elemento criado dentro do container" : "Elemento adicionado");
}

function descendantIds(id) {
  const out = [];
  const visit = parent => {
    for (const child of childrenOf(parent)) {
      out.push(child.id);
      visit(child.id);
    }
  };
  visit(id);
  return out;
}

function deleteSelected() {
  const node = selectedNode();
  if (!node) return;
  pushHistory();
  const ids = new Set([node.id, ...descendantIds(node.id)]);
  state.project.nodes = state.project.nodes.filter(item => !ids.has(item.id));
  state.selectedId = null;
  save(false);
  renderAll();
  toast("Elemento excluído");
}

function duplicateSelected() {
  const source = selectedNode();
  if (!source) return;
  pushHistory();
  const sourceIds = [source.id, ...descendantIds(source.id)];
  const map = new Map(sourceIds.map(old => [old, uid()]));
  const copies = state.project.nodes.filter(n => sourceIds.includes(n.id)).map(n => {
    const copy = clone(n);
    copy.id = map.get(n.id);
    copy.parentId = n.id === source.id ? n.parentId : map.get(n.parentId);
    copy.name = n.id === source.id ? n.name + " cópia" : n.name;
    if (n.id === source.id) { copy.x += 30; copy.y += 30; }
    copy.z = Date.now() + Math.random();
    return copy;
  });
  state.project.nodes.push(...copies);
  state.selectedId = map.get(source.id);
  enforceNodeBounds(selectedNode());
  save(false);
  renderAll();
  toast("Elemento duplicado");
}

function setPanel(name) {
  $("#inspector").scrollTop=0;
  state.activePanel = name;
  $$(".panel").forEach(panel => panel.hidden = panel.dataset.panel !== name);
  $$(".bottom-nav button").forEach(button => button.classList.toggle("active", button.dataset.tab === name));
  if (name === "properties") renderProperties();
  if (name === "layers") renderLayers();
}

function stepper(label, path, value, step = 1, min = -99999, max = 99999) {
  return `<div class="field"><label>${escapeHtml(label)}</label><div class="stepper">
    <button data-step-path="${path}" data-step-delta="-${step}" data-min="${min}" data-max="${max}">−</button>
    <input aria-label="${escapeHtml(label)}" type="number" inputmode="numeric" data-path="${path}" min="${min}" max="${max}" value="${escapeHtml(value)}">
    <button data-step-path="${path}" data-step-delta="${step}" data-min="${min}" data-max="${max}">+</button>
  </div></div>`;
}

function inputField(label, path, value, type = "text", extra = "") {
  if(type==="color") value=String(value).startsWith("#")?value.slice(0,7):"#000000";
  return `<div class="field"><label>${escapeHtml(label)}</label><input data-path="${path}" type="${type}" value="${escapeHtml(value)}" ${extra}></div>`;
}

function selectField(label, path, value, options) {
  return `<div class="field"><label>${escapeHtml(label)}</label><select data-path="${path}">${options.map(([v,t]) => `<option value="${escapeHtml(v)}" ${String(v)===String(value)?"selected":""}>${escapeHtml(t)}</option>`).join("")}</select></div>`;
}

function renderProperties() {
  const node = selectedNode();
  if (!node) {
    propertiesContent.innerHTML = `
      <section class="property-section">
        <h3>Tela</h3>
        <div class="property-grid">
          ${inputField("Fundo","canvas.background",state.project.canvas.background,"color")}
          ${stepper("Grade","canvas.gridSize",state.project.canvas.gridSize,5,5,200)}
          <div class="field full"><label>Resolução lógica</label><input value="1920 × 1080 (fixa)" disabled></div>
        </div>
      </section>`;
    return;
  }

  if(lastId!==node.id){
    lastId=node.id;
    reference="";
    section="Medidas";
  }
  const typeSpecific = [];
  if (node.type === "text" || node.type === "button") {
    typeSpecific.push(`<div class="field full"><label>Texto</label><textarea data-path="props.text" rows="2">${escapeHtml(node.props.text)}</textarea></div>`);
  }
  if (node.type === "icon") {
    typeSpecific.push(inputField("Material Symbol","props.icon",node.props.icon));
  }
  if (node.type === "image") {
    typeSpecific.push(`<div class="field full"><label>Imagem</label><input id="imageFile" type="file" accept="image/*"></div>`);
    typeSpecific.push(selectField("Ajuste","props.fit",node.props.fit,[["cover","Preencher"],["contain","Conter"],["fill","Esticar"]]));
  }

  propertiesContent.innerHTML = `
    <section class="property-section">
      <h3>Elemento · ${escapeHtml(node.type)}</h3>
      <div class="property-grid">
        ${inputField("Nome","name",node.name)}
        ${selectField("Pai","parentId",node.parentId || "", [["","Tela"],...state.project.nodes.filter(n=>n.type==="container"&&n.id!==node.id&&!descendantIds(node.id).includes(n.id)).map(n=>[n.id,n.name])])}
        ${["text","button"].includes(node.type)?"":typeSpecific.join("")}
      </div>
    </section>
    <section class="property-section">
      <h3>Posição e tamanho</h3>
      <div class="property-grid">
        <button data-action="fillW" class="${node.fillW?"active":""}">Largura 100%</button>
        <button data-action="fillH" class="${node.fillH?"active":""}">Altura 100%</button>
        ${["text","button"].includes(node.type)?'<button data-action="autoW" class="'+(node.autoW?'active':'')+'">Largura automática</button><button data-action="autoH" class="'+(node.autoH?'active':'')+'">Altura automática</button>':""}
        ${stepper("X","x",node.x,1,0,LOGICAL_WIDTH)}
        ${stepper("Y","y",node.y,1,0,LOGICAL_HEIGHT)}
        ${stepper("Largura","w",node.w,1,20,LOGICAL_WIDTH)}
        ${stepper("Altura","h",node.h,1,20,LOGICAL_HEIGHT)}
      </div>
    </section>
    <section class="property-section">
      <h3>Estilo</h3>
      <div class="property-grid">
        ${inputField("Fundo","style.background",node.style.background,"color")}
        ${inputField("Cor","style.color",node.style.color,"color")}
        ${stepper("Opacidade","style.opacity",node.style.opacity,1,0,100)}
        ${stepper("Cantos","style.radius",node.style.radius,1,0,300)}
        ${stepper("Borda","style.borderWidth",node.style.borderWidth,1,0,50)}
        ${inputField("Cor da borda","style.borderColor",node.style.borderColor,"color")}
        <button data-action="clear">Fundo transparente</button>
        ${selectField("Traço","style.borderStyle",node.style.borderStyle,[["solid","Contínuo"],["dashed","Tracejado"],["dotted","Pontilhado"]])}
      </div></section>
      <section class="property-section"><h3>Espaçamento</h3><div class="property-grid">
        ${stepper("Padding","style.padding",node.style.padding,1,0,200)}
        ${stepper("Margem externa","style.margin",node.style.margin,1,0,200)}
      </div>
    </section>
    <section class="property-section">
      <h3>Texto e ícone</h3>
      <div class="property-grid">
        ${["text","button"].includes(node.type)?typeSpecific.join(""):""}
        ${inputField("Cor","style.color",node.style.color,"color")}
        ${stepper("Tamanho","style.fontSize",node.style.fontSize,1,8,240)}
        ${selectField("Vertical","style.vertical",node.style.vertical||"center",[["flex-start","Topo"],["center","Centro"],["flex-end","Base"]])}
        ${selectField("Fonte","style.fontFamily",node.style.fontFamily,[["Roboto","Roboto"],["Roboto Condensed","Roboto Condensed"],["Montserrat","Montserrat"],["Inter","Inter"],["sans-serif","Sistema"]])}
        ${selectField("Peso","style.fontWeight",node.style.fontWeight,[["400","Normal"],["500","Médio"],["600","Semibold"],["700","Negrito"]])}
        ${selectField("Alinhamento","style.textAlign",node.style.textAlign,[["left","Esquerda"],["center","Centro"],["right","Direita"]])}
      </div>
    </section>
    <section class="property-section">
      <h3>Comportamento</h3>
      <div class="property-grid">
        <div class="field full"><div class="toggle-row">
          <button data-action="toggle-visible" class="${node.visible?"active":""}"><span class="mi">visibility</span> Visível</button>
          <button data-action="toggle-locked" class="${node.locked?"active":""}"><span class="mi">lock</span> Bloqueado</button>
          <button data-action="to-root" ${node.parentId?"":"disabled"}><span class="mi">move_up</span> Mover para tela</button>
        </div></div>
      </div>
    </section>`;

  const [element,dimensions,style,spacing,typography,behavior]=propertiesContent.children;
  const alignment=document.createElement("section");
  alignment.className="property-section";
  const siblings=childrenOf(node.parentId).filter(n=>n!==node);
  if(!siblings.some(n=>n.id===reference)) reference="";
  alignment.innerHTML=`<h3>Alinhar em relação a</h3><div class="property-grid">
    <select class="full" id="reference"><option value="">${escapeHtml(nodeById(node.parentId)?.name||"Tela")} (pai)</option>
    ${siblings.map((n,i)=>`<option value="${escapeHtml(n.id)}" ${reference===n.id?"selected":""}>${i+1} · ${escapeHtml(n.name)}</option>`).join("")}</select>
    ${["Esquerda","Topo","Centro X","Centro Y","Direita","Base"].map(a=>`<button data-action="align:${a}">${a}</button>`).join("")}
    </div>`;
  alignment.querySelector("select").onchange=e=>reference=e.target.value;
  const groups={Medidas:[dimensions],Alinhar:[alignment]};
  const st=node.style;
  if(["text","button"].includes(node.type)){
    groups.Texto=[typography];
    typography.querySelector("h3").textContent="Texto";
    typography.lastElementChild.innerHTML+=
      stepper("Entrelinhas (%)","style.leading",st.leading||120,1,50,400)+
      stepper("Entre letras","style.tracking",st.tracking||0,1,-20,100)+
      selectField("Estilo","style.fontStyle",st.fontStyle,[["normal","Normal"],["italic","Itálico"]])+
      selectField("Decoração","style.decoration",st.decoration,[["none","Nenhuma"],["underline","Sublinhado"],["line-through","Tachado"]])+
      selectField("Caixa","style.transform",st.transform,[["none","Original"],["uppercase","Maiúsculas"],["lowercase","Minúsculas"],["capitalize","Iniciais"]])+
      selectField("Quebra","style.wrap",st.wrap,[["pre-wrap","Automática"],["nowrap","Sem quebra"],["pre","Manual"]])+selectField("Excesso","style.overflow",st.overflow||"clip",[["clip","Cortar"],["ellipsis","Reticências"]]);
  }
  groups.Estilo=[style];
  groups.Espaço=[spacing];
  const label=({icon:"Ícone",image:"Imagem",player:"Player",container:"Contêiner"})[node.type]||"Elemento";
  element.querySelector("h3").textContent=label;
  groups[label]=[element,behavior];
  if(node.type==="icon") groups[label].splice(1,0,typography);
  if(!groups[section]) section="Medidas";
  const tabs=document.createElement("div");
  tabs.id="tabs";
  for(const name of Object.keys(groups)){
    const btn=document.createElement("button");
    btn.textContent=name;
    btn.classList.toggle("active",section===name);
    btn.onclick=()=>{section=name;renderProperties()};
    tabs.append(btn);
  }
  propertiesContent.replaceChildren(tabs,...groups[section]);

  const imageFile = $("#imageFile", propertiesContent);
  if (imageFile) imageFile.addEventListener("change", handleImageFile);
}

function getPath(path) {
  if (path.startsWith("canvas.")) return state.project.canvas[path.split(".")[1]];
  const node = selectedNode();
  if (!node) return undefined;
  return path.split(".").reduce((obj,key) => obj?.[key], node);
}

function setPath(path, value, shouldRender = true) {
  if (path.startsWith("canvas.")) {
    state.project.canvas[path.split(".")[1]] = value;
  } else {
    const node = selectedNode();
    if (!node) return;
    if(path==="w") {node.fillW=false;node.autoW=false;}
    if(path==="h") {node.fillH=false;node.autoH=false;}
    const keys = path.split(".");
    let target = node;
    for (let i=0;i<keys.length-1;i++) target = target[keys[i]];
    target[keys.at(-1)] = value;
    enforceNodeBounds(node);
  }
  save(false);
  if (shouldRender) {
    renderStage();
    updateSelectionSummary();
    if (state.activePanel === "layers") renderLayers();
  }
}

function enforceNodeBounds(node) {
  if (!node) return;
  const bounds = parentBounds(node);
  if (node.type==="text" || node.type==="button") {
    const st=node.style, probe=document.createElement("span");
    Object.assign(probe.style,{position:"fixed",visibility:"hidden",display:"inline-block",fontFamily:st.fontFamily,fontSize:st.fontSize+"px",fontWeight:st.fontWeight,fontStyle:st.fontStyle,letterSpacing:(st.tracking||0)+"px",lineHeight:st.leading?String(st.leading/100):"normal",whiteSpace:node.autoW?"pre":(st.wrap||"pre-wrap"),textTransform:st.transform});
    probe.textContent=node.props.text||" ";
    document.body.append(probe);
    const extra=2*inset(node);
    if(node.autoW&&!node.fillW) node.w=Math.ceil(probe.getBoundingClientRect().width+extra);
    if(!node.autoW) probe.style.maxWidth=Math.max(1,node.w-extra)+"px";
    if(node.autoH&&!node.fillH) node.h=Math.ceil(probe.getBoundingClientRect().height+extra);
    probe.remove();
  }
  node.w = node.fillW?bounds.w:clamp(Number(node.w)||20,1,bounds.w);
  node.h = node.fillH?bounds.h:clamp(Number(node.h)||20,1,bounds.h);
  node.x = clamp(Number(node.x)||0,0,Math.max(0,bounds.w-node.w));
  node.y = clamp(Number(node.y)||0,0,Math.max(0,bounds.h-node.h));
  for(const child of childrenOf(node.id)) enforceNodeBounds(child);
}

function coerceValue(path, raw) {
  const numeric = ["x","y","w","h","style.opacity","style.radius","style.borderWidth","style.padding","style.margin","style.fontSize","canvas.gridSize"];
  if (numeric.includes(path)) return Number(raw);
  return raw;
}

propertiesContent.addEventListener("input",event=>{
  const field=event.target;
  if(field.matches("textarea[data-path],input[type=color][data-path],input[type=text][data-path]"))
    setPath(field.dataset.path,field.value);
});
propertiesContent.addEventListener("focusin", event => {
  if (event.target.matches("[data-path]")) {
    state.inputSnapshotTaken = false;
    pushHistory();
    state.inputSnapshotTaken = true;
  }
});

propertiesContent.addEventListener("change", event => {
  const input = event.target.closest("[data-path]");
  if (!input) return;
  const path = input.dataset.path;
  let value = input.type==="number"?clamp(Math.round(+input.value),+input.min,+input.max):coerceValue(path, input.value);
  if (path === "parentId") {
    const node = selectedNode();
    if (!node) return;
    pushHistory();
    node.parentId = value || null;
    node.x = 20; node.y = 20;
    enforceNodeBounds(node);
    save(false);
    renderAll();
    return;
  }
  setPath(path, value);
  if(input.type==="number") renderProperties();
});

propertiesContent.addEventListener("click", event => {
  const action = event.target.closest("[data-action]")?.dataset.action;
  if (!action) return;
  const node = selectedNode();
  if (!node) return;
  pushHistory();
  if(action==="clear") node.style.background="transparent";
  if(action==="fillW"||action==="fillH") {node[action]=!node[action];if(node[action]) node[action==="fillW"?"autoW":"autoH"]=false;}
  if(action==="autoW"||action==="autoH") {node[action]=!node[action];if(node[action]) node[action==="autoW"?"fillW":"fillH"]=false;}
  if(action.startsWith("align:")) align(node,action.slice(6));
  enforceNodeBounds(node);
  if (action === "toggle-visible") node.visible = !node.visible;
  if (action === "toggle-locked") node.locked = !node.locked;
  if (action === "to-root") { node.parentId = null; node.x = 40; node.y = 40; enforceNodeBounds(node); }
  save(false);
  renderAll();
});

function applyStep(button) {
  const path = button.dataset.stepPath;
  const delta = Number(button.dataset.stepDelta);
  const min = Number(button.dataset.min);
  const max = Number(button.dataset.max);
  const current = Number(getPath(path)) || 0;
  setPath(path, clamp(current + delta, min, max), false);
  renderStage();
  updateSelectionSummary();
  renderProperties();
}

propertiesContent.addEventListener("pointerdown", event => {
  const button = event.target.closest("[data-step-path]");
  if (!button) return;
  event.preventDefault();
  pushHistory();
  applyStep(button);
  clearStepHold();
  state.stepHold = {
    timeout: setTimeout(() => {
      state.stepHold.interval = setInterval(() => applyStep(button), 70);
    }, 330)
  };
});

function clearStepHold() {
  if (!state.stepHold) return;
  clearTimeout(state.stepHold.timeout);
  clearInterval(state.stepHold.interval);
  state.stepHold = null;
  save(false);
}

window.addEventListener("pointerup", clearStepHold);
window.addEventListener("pointercancel", clearStepHold);

function handleImageFile(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  if (file.size > 3 * 1024 * 1024) {
    toast("Use uma imagem com até 3 MB nesta etapa");
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    pushHistory();
    setPath("props.src", reader.result);
    renderProperties();
    toast("Imagem adicionada");
  };
  reader.readAsDataURL(file);
}

function renderLayers() {
  const build = (parentId, depth = 0) => childrenOf(parentId).map(node => `
    <div class="layer depth-${Math.min(depth,3)}">
      <button class="layer-main ${node.id===state.selectedId?"active":""}" data-layer-select="${node.id}">
        <span class="mi">${({text:"title",button:"smart_button",icon:"star",image:"image",container:"crop_free",player:"live_tv"}[node.type])}</span>
        <span>${escapeHtml(node.name)}</span>
      </button>
      <button class="mini" data-layer-visible="${node.id}" title="Visibilidade"><span class="mi">${node.visible?"visibility":"visibility_off"}</span></button>
      <button class="mini" data-layer-lock="${node.id}" title="Bloqueio"><span class="mi">${node.locked?"lock":"lock_open"}</span></button>
    </div>
    ${build(node.id, depth+1)}
  `).join("");
  layersList.innerHTML = build(null) || '<p class="hint">Nenhum elemento criado.</p>';
}

layersList.addEventListener("click", event => {
  const select = event.target.closest("[data-layer-select]");
  const visible = event.target.closest("[data-layer-visible]");
  const lock = event.target.closest("[data-layer-lock]");
  if (select) setSelected(select.dataset.layerSelect);
  if (visible) {
    const node = nodeById(visible.dataset.layerVisible); if (!node) return;
    pushHistory(); node.visible = !node.visible; save(false); renderAll();
  }
  if (lock) {
    const node = nodeById(lock.dataset.layerLock); if (!node) return;
    pushHistory(); node.locked = !node.locked; save(false); renderAll();
  }
});

function newProject() {
  if (state.project.nodes.length && !confirm("Criar um projeto novo? O projeto atual continuará no histórico desta sessão.")) return;
  pushHistory();
  state.project = defaultProject();
  state.selectedId = null;
  save(false);
  renderAll();
  toast("Novo projeto criado");
}

function exportProject() {
  const payload = {
    ...clone(state.project),
    exportedAt: new Date().toISOString(),
    rendererContract: {
      coordinateSystem: "absolute-relative-to-parent",
      referenceResolution: "1920x1080",
      scaling: "uniform-fit",
      androidTarget: "Views/XML or runtime renderer"
    }
  };
  const blob = new Blob([JSON.stringify(payload,null,2)], {type:"application/json"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "layout-studio-v3.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast("JSON exportado");
}

async function importProject(file) {
  try {
    const text = await file.text();
    const parsed = JSON.parse(text);
    pushHistory();
    state.project = normalizeProject(parsed);
    state.selectedId = null;
    save(false);
    renderAll();
    toast("Projeto importado");
  } catch (error) {
    console.error(error);
    toast("JSON inválido");
  }
}

async function enterPreview() {
  document.body.classList.add("preview");
  renderStage();
  requestAnimationFrame(fitStage);
  if (matchMedia("(orientation: landscape)").matches && document.documentElement.requestFullscreen) {
    try { await document.documentElement.requestFullscreen({navigationUI:"hide"}); } catch {}
  }
}

async function exitPreview() {
  document.body.classList.remove("preview");
  if (document.fullscreenElement) {
    try { await document.exitFullscreen(); } catch {}
  }
  renderAll();
  requestAnimationFrame(fitStage);
}

function renderAll() {
  renderStage();
  renderProperties();
  renderLayers();
  updateSelectionSummary();
  updateHistoryButtons();
  fitStage();
}

$("#undoBtn").addEventListener("click", undo);
$("#redoBtn").addEventListener("click", redo);
$("#previewBtn").addEventListener("click", enterPreview);
$("#previewExit button").addEventListener("click", exitPreview);
$("#duplicateBtn").addEventListener("click", duplicateSelected);
$("#deleteBtn").addEventListener("click", deleteSelected);
$("#fitBtn").addEventListener("click", () => { state.zoom = 1; fitStage(); });
$("#gridBtn").addEventListener("click", event => { state.grid = !state.grid; event.currentTarget.classList.toggle("active",state.grid); renderStage(); });
$("#snapBtn").addEventListener("click", event => { state.snap = !state.snap; event.currentTarget.classList.toggle("active",state.snap); toast(state.snap?"Magnetismo ativado":"Magnetismo desativado"); });
$("#zoomOutBtn").addEventListener("click", () => setZoom(state.zoom - .1));
$("#zoomInBtn").addEventListener("click", () => setZoom(state.zoom + .1));
$("#newProjectBtn").addEventListener("click", newProject);
$("#saveBtn").addEventListener("click", () => save(true));
$("#exportBtn").addEventListener("click", exportProject);
$("#importBtn").addEventListener("click", () => $("#importFile").click());
$("#importFile").addEventListener("change", event => {
  const file = event.target.files?.[0];
  if (file) importProject(file);
  event.target.value = "";
});

$$("[data-add]").forEach(button => button.addEventListener("click", () => addNode(button.dataset.add)));
$$(".bottom-nav button").forEach(button => button.addEventListener("click", () => setPanel(button.dataset.tab)));

window.addEventListener("resize", () => requestAnimationFrame(fitStage));
window.visualViewport?.addEventListener("resize", () => requestAnimationFrame(fitStage));
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && document.body.classList.contains("preview")) requestAnimationFrame(fitStage);
});

load();
renderAll();

if (!state.project.nodes.length) {
  const player = makeNode("player");
  const container = makeNode("container");
  container.name = "Faixa de informações";
  container.x = 80; container.y = 760; container.w = 1760; container.h = 250; container.z = 10;
  const title = makeNode("text", container.id);
  title.name = "Nome do canal"; title.x = 40; title.y = 35; title.w = 650; title.h = 75; title.props.text = "Nome do canal"; title.z = 11;
  const program = makeNode("text", container.id);
  program.name = "Programa atual"; program.x = 40; program.y = 125; program.w = 1050; program.h = 70; program.props.text = "Programa atual · A seguir"; program.style.fontSize = 32; program.style.color = "#d4d7de"; program.z = 12;
  state.project.nodes.push(player, container, title, program);
  save(false);
  renderAll();
}

