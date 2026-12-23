# DevContext — Layout Studio v3

Atualizado: 2026-12-18

## Objetivo
Editor visual Web, operado principalmente pelo celular, para criação de layouts 16:9 reutilizáveis em aplicativos Android. Em etapa posterior, um aplicativo exibidor na TV Stick receberá e renderizará mudanças em tempo real.

## Auditoria do legado
O repositório anterior concentrou praticamente toda a aplicação em arquivos `index.html` muito grandes:
- raiz: aproximadamente 192 kB;
- `v2/index.html`: aproximadamente 238 kB.

Funções encontradas no legado e que devem orientar a v3:
- undo/redo;
- grade e células;
- padding e margem;
- seleção múltipla;
- hierarquia pai/filho;
- magnetismo/guias;
- cores, fontes, imagens e ícones;
- importação/exportação JSON;
- prévia/tela cheia;
- persistência local;
- PWA.

## Erros/regressões anteriores relevantes
Commits recentes mostram correções sucessivas em:
- cache/PWA exibindo versão antiga;
- atualização manual sem aplicar a versão publicada;
- entrada/saída de fullscreen;
- rotação horizontal/vertical;
- magnetismo e alinhamento interno.

Decisão v3: não reutilizar service worker, cache ou código de fullscreen do legado nesta primeira base.

## Arquitetura v3
A árvore de trabalho foi recriada limpa, preservando o histórico Git como referência.

Arquivos:
- `index.html`: shell do editor;
- `assets/styles.css`: layout responsivo;
- `assets/app.js`: motor do editor;
- `tests/smoke.mjs`: smoke tests estáticos;
- `.github/workflows/validate.yml`: CI;
- `AGENTS.md`: regras de manutenção.

## Modelo de dados
Schema: `layout-studio/v3`.

Canvas:
- 1920×1080 lógico;
- origem no canto superior esquerdo;
- unidades de referência independentes da densidade física.

Node:
- id, type, name, parentId;
- x, y, w, h relativos ao pai;
- visible, locked, z;
- style;
- props.

Tipos iniciais:
- text;
- button;
- icon;
- image;
- container;
- player.

## Implementado nesta etapa
- canvas 16:9 1920×1080;
- ajuste de escala sem alterar coordenadas;
- inserção de elementos;
- containers com filhos;
- arraste;
- redimensionamento por alça;
- X/Y/largura/altura com passo de 1;
- repetição ao manter −/+ pressionado;
- magnetismo por grade configurável;
- estilos de cor, opacidade, cantos, borda, padding, margem armazenada, fonte, peso e alinhamento;
- upload local de imagem até 3 MB;
- árvore de camadas;
- visibilidade/bloqueio;
- duplicar/excluir com descendentes;
- undo/redo;
- localStorage;
- importação/exportação JSON;
- prévia;
- indicador TV reservado para a próxima etapa;
- projeto de exemplo inicial.

## Decisões para compatibilidade Android
- Não converter CSS arbitrário.
- O JSON canônico é a fonte de verdade.
- O renderizador Android deverá interpretar o mesmo modelo.
- Margem uniforme desloca a origem e reduz a área disponível nos dois lados.
- Escala Android será uniforme a partir de 1920×1080.

## Limitações conhecidas da primeira base
- conexão com TV ainda não implementada;
- sem WebSocket;
- sem geração automática de XML/Java nesta etapa;
- sem seleção múltipla;
- sem guias inteligentes entre elementos;
- grade avançada por células ainda não portada;
- sem PWA/service worker;
- imagens são embutidas como Data URL e limitadas a 3 MB na interface.

## Próximas etapas
1. validar a nova base em GitHub Actions;
2. testar publicação GitHub Pages e comportamento real no celular;
3. adicionar seleção múltipla e guias inteligentes;
4. portar grade/células em interface mais simples;
5. criar contrato de sincronização WebSocket;
6. criar aplicativo exibidor Android TV/TV Stick;
7. criar exportador Android.


## Evidência de validação
Primeira implementação limpa:
- commit funcional: `b3d7e2fbc4c5a392f472a2bb047faaf2ee75b712`;
- GitHub Actions: `Static validation`;
- execução: `49988088616`;
- conclusão: `success`;
- job `validate`: concluído com sucesso;
- verificações: sintaxe JavaScript, smoke tests e servidor HTTP estático.


## Revisão móvel de 17/12/2026
- Desenho 16:9 no topo. Opções reúne ferramentas. Abas contextuais em Editar.
- Corrigido arraste com startX/startY e captura no stage estável. Grade e réguas ficam no canvas sobre o player, fora da prévia.
- fillW e fillH são opcionais. Limites internos descontam borda e padding do pai e margem do filho duas vezes por eixo. X/Y partem dessa origem. Alinhamento pontual pelo pai ou irmão. Alterar tamanho manualmente desativa o preenchimento no eixo.
- Texto aceita vertical, tracking (px), leading (%), wrap, decoration, transform e fontStyle. borderStyle define traço. Antigos projetos com margem passam a exibir deslocamento.
- URLs de assets versionadas para evitar mistura de JS e HTML no navegador. Sem service worker.
- tests/mobile.mjs usa Chrome no Actions com iframe de 390 px para testar largura, preenchimento, grade, texto, alinhamento e prévia. Dependência de fontes externas removida apenas no teste.

## Dimensionamento de texto
- autoW/autoH opcionais, medição DOM em unidades lógicas, limitadas ao pai; novos textos usam ambos e nowrap. Projetos existentes preservam dimensões até ativação manual. Edição manual e preenchimento desativam modo automático no eixo. Excesso clip/ellipsis. Validação funcional específica ainda pendente.

## Estado real em 17/12/2026 (auditoria)
- O workflow `Static validation` está vermelho no commit `69906bf` (run `50011034634`): o teste funcional `tests/mobile.mjs` falha em `irmão` (linha 47) porque `autoW/autoH` recalculam a altura dos textos do projeto de exemplo, que tinham altura explícita.
- O GitHub Pages publicou a versão de `69906bf`; a última validação verde foi `77e3eec` (run `49990543019`).
- Decisão: nenhuma funcionalidade nova entra antes de a Etapa 1 deixar o CI verde.

## Plano v3.1 — base confiável primeiro
Este plano substitui o roteiro anterior de "próximas etapas". Documentos: `docs/PROPOSTA_V3.1.md` (produto e etapas) e `docs/CONTRATO_LAYOUT.md` (modelo de dados e mapeamento Android).

Objetivo em três camadas:
1. editor web no celular (HTML/CSS/JS, estático);
2. intermediário que traduz o JSON canônico para o Android;
3. app exibidor na Android TV que reproduz o layout (e, depois, recebe atualizações).

Decisão do intermediário: **renderizador em runtime** no app Android (Kotlin + Compose TV), lendo o mesmo JSON. Sem geração de XML/Java nesta fase. A paridade é garantida por fixtures (JSON + caixas esperadas) usadas pelo motor JS e pelo motor Kotlin.

Contrato v3.1 (alvo):
- tamanho por eixo: `fixed`, `wrap` (conteúdo real) e `match` (área útil do pai), com `min/max`;
- caixa única: filho posicionado a partir de borda + padding + margem; área útil do pai desconta borda e padding;
- `wrap` abraça o conteúdo (sem padding fantasma);
- `anchor` + `position` no lugar de x/y fixos: o alinhamento em relação ao pai passa a ser semântico e independente de resolução;
- `index` inteiro por irmão no lugar de `z` por timestamp;
- cores normalizadas `#rrggbbaa`; fonte por token do tema;
- tema tipográfico com Título 1–6, Corpo e Legenda;
- estados por nó (`normal`, `focused`, `pressed`, `selected`, `disabled`);
- listas com modelo de item e fonte de dados;
- mídia por URL ou asset exportado; player com `url`, `autoplay`, `loop`, `muted`, `fit`.

Guias:
- remover a **régua fixa** (faixas de medição no topo/esquerda) e o botão "Réguas";
- manter guias ancoradas em 9 pontos (cantos, meios e centro), com cotas de distância em tempo real;
- desenhar as guias em SVG sobre o palco, fora da escala, para manter espessura e texto constantes;
- o realce da seleção não depende mais das réguas.

Tipografia:
- tema com Título 1–6, Corpo e Legenda; cada estilo define fonte, tamanho, peso, entrelinha, tracking e caixa;
- o elemento referencia o estilo e pode sobrescrever detalhes;
- alterar o estilo no tema atualiza todos os elementos que o usam;
- tamanho avulso continua disponível como opção secundária.

Cores:
- paleta circular (matiz/saturação) com luminosidade e alfa;
- campo para hex/rgb/hsl/nome CSS com validação e prévia;
- paleta pequena de padrões editáveis e recentes;
- opção "transparente";
- persistência em `#rrggbbaa`.

Etapas:
1. medidas reais + guias ancoradas + remoção da régua;
2. tipografia com Título 1–6 + paleta circular e padrões editáveis;
3. estados e efeitos (botão, checkbox, radio);
4. componentes prontos e listas (canais, EPG, card, menu);
5. imagem e vídeo (URL + assets);
6. app Android TV: renderizador runtime Kotlin + Compose TV + fixtures;
7. sincronização em tempo real.

Ferramentas: HTML/CSS/JS no editor; Python 3.14 para validação de fixtures; Java 21 + Gradle 9.9.3 + SDK Android para o app; Node.js (a instalar) para testes automatizados do editor. Fontes e ícones passam a ser empacotados localmente.

Fora de escopo nesta fase: seleção múltipla, agrupar/desagrupar, gradientes, guias inteligentes entre elementos, múltiplos projetos, PWA e exportador de código Android.

## Etapa 1 v3.1 — implementação (branch `feat/v3.1-etapa1`)
Estado: código implementado e CI verde (`Static validation`, incluindo o teste mobile no Chrome; run 50102797984, commit 928baa5). Publicado na branch `feat/v3.1-etapa1` (PR #2, empilhado sobre o PR #1); ainda não mesclado em `main`/GitHub Pages.

### Arquitetura entregue
- `assets/js/model.js`: schema `layout-studio/v3.1`, `version: 4`, `revision` monotônica, `theme` (tipografia Título 1–6/Corpo/Legenda + paleta), normalização de nós, `player` sempre na raiz (`index` 0), `index` inteiro por irmão, validação de pai (apenas containers, sem ciclos, ids únicos) e migração v3 → v3.1 (`z` → `index`, `autoW/autoH` → `wrap`, `fillW/fillH` → `match`, estilo plano → `font`/`text`, cores `#rrggbbaa`, `leading` percentual → fator).
- `assets/js/layout.js`: motor puro `resolveLayout` com área útil do pai descontando borda+padding, margem reduzindo disponibilidade nos dois lados, `fixed`/`wrap`/`match` com `min/max`, `wrap` de texto medido com quebra, `wrap` de container = união das caixas dos filhos + margens + insets (com filho `match` medido contra área provisória), `shrink` até 8 px, âncoras de 9 pontos (`anchorLimits`) e `settleProject` (ajusta `position` ao resolvido sem alterar tamanhos).
- `assets/js/measure.js`: medidor DOM com as mesmas fontes/regras do palco, usando as fontes variáveis locais.
- `assets/js/stage-view.js`: renderização dos nós (wrapper de texto com quebra/linhas/reticências/rolagem/shrink), grade em SVG, guias ancoradas no pai com linha central, ponto da âncora e cotas X/Y; caixa de seleção e alça de redimensionar fora da escala (tamanho constante).
- `assets/js/props-view.js`: abas contextuais; Medidas com modos por eixo, min/max, seletor 3×3 de âncora e X/Y; Alinhar contra pai/irmão; Texto; Espaço; Estilo; Elemento; Comportamento.
- `assets/js/format.js`, `assets/js/icons.js`, `assets/fonts/*.woff2`: utilitários, 27 ícones SVG locais e 4 fontes variáveis locais (sem Google Fonts/Material Symbols).
- `assets/app.js`: estado, histórico (limite 40, revisão monotônica), localStorage com backup em `BACKUP_KEY` para migração v3 e JSON inválido, importação com erro explícito sem trocar o projeto, arraste/resize com passos e magnetismo, repetição ao segurar, reordenação de camadas por `index` (player fixo no fundo), prévia sem controles e saída do fullscreen encerrando a prévia.
- `index.html` / `assets/styles.css`: régua fixa e botão "Réguas" removidos; `#guides` virou `<svg>`; overlay `#selectionOverlay`; fontes locais.

### Validação
- `for f in assets/app.js assets/js/*.js tests/*.mjs; do node --check "$f"; done`: OK.
- `node tests/layout.test.mjs`: 14 grupos de testes (caixa única, modos/min/max, wrap de texto e container, filho match em wrap, 9 âncoras, settle, shrink, defaults, migração v3, hierarquia inválida, entradas inválidas, fixedBounds): OK.
- `node tests/smoke.mjs`: 30 verificações estáticas (inclui ausência de régua/fontes externas): OK.
- `tests/mobile.mjs` reescrito para Chrome: aguarda `documentElement.dataset.ready`, serve módulos/fontes, testa palco 16:9 em 390 px, grade SVG, `match` 1920, guias/cotas, wrap de texto com quebra real, alinhamento por base contra irmão, preservação da caixa ao trocar âncora, undo/redo e prévia. Sem Chrome/Chromium local no Termux; execução depende do CI (`Static validation`), onde passou no run 50102797984.
- CI atualizado: `node --check` em todos os módulos/testes, `node tests/layout.test.mjs`, `node tests/smoke.mjs` (mobile no Actions) e HTTP smoke incluindo módulos e fontes.

### Pendências/limitações conhecidas
- Aguardar decisão sobre mesclar o PR #1 (docs/v3.1) e o PR #2 (Etapa 1) em `main`.
- Etapas 2–7 da v3.1 ainda não implementadas (tipografia Título 1–6 na UI + paleta circular, estados/efeitos, componentes/listas, imagem/vídeo, app Android TV + fixtures, sincronização).
- Fontes/imagens ainda são embutidas localmente como Data URL (imagem até 3 MB) e o `props.intrinsic` é preenchido ao carregar a imagem para `wrap` de imagem; mídia por URL/asset fica para a Etapa 5.
- O player ainda é representativo (sem vídeo real) até a Etapa 5.

## Etapa 2 v3.1 — tipografia, cores e correções de UI (branch `feat/v3.1-etapa2`)
Estado: mesclada em `main` (PR #3, `017523a`) e publicada no GitHub Pages. Ajuste posterior de
sobreposição de seleção na mesma etapa (ver abaixo).

### Novos módulos
- `assets/js/color.js`: utilitários puros de cor — `parseColor` (hex `#rgb`/`#rgba`/`#rrggbb`/`#rrggbbaa`, `transparent`, `rgb()`/`rgba()`, `hsl()`/`hsla()` com `%`, `deg`/`grad`/`turn` e nomes CSS), `rgbaToHex`, `rgbToHsl`, `hslToRgb`, `colorToCss`, `relativeLuminance`, `contrastColor`.
- `assets/js/color-picker.js`: `createColorPicker({ root, getPalette, getRecent })` — roda matiz/saturação em `<canvas>`, marcador, luminosidade, alfa, entrada de texto validada com erro, paleta do tema, recentes, "Transparente" e "Usar cor"; fecha por `data-color-close` ou `Escape`. Se o navegador não fornece `2d context`, `drawWheel` é ignorado e o resto continua funcionando.
- `assets/js/theme-view.js`: `buildThemeView({ project, selectedStyle, selectedNode })` — chips dos oito estilos (prévia com a própria fonte), editor `data-theme-path="typography.<chave>.<campo>"`, botão "Aplicar ao selecionado" e editor de paleta (adicionar, remover, restaurar padrões).

### Modelo
- `textStyle` é opcional no nó e só vale para `text`/`button`; `normalizeProject` remove vínculo inválido.
- `TEXT_STYLE_KEYS`/`TEXT_STYLE_LABELS` (h1–h6, body, caption), `typographyStyle(theme, key)` (normaliza o token), `applyTypographyStyle(node, theme, key)` (copia fonte/tamanho/peso/entrelinha/entreletras/caixa e marca o vínculo) e `textStyleOverrides(node, theme, key)` (lista os campos que se afastaram do token).
- `normalizeColor` passou a usar `parseColor`: aceita nomes CSS, `rgb()` e `hsl()` e devolve sempre `#rrggbbaa`. A paleta do tema descarta entradas inválidas em vez de virar preto.
- Recentes ficam em `localStorage` (`layout-studio-v3-recent-colors`, máximo 8), fora do JSON canônico.

### Edição do tema
- `setThemePathValue` altera o token e atualiza apenas os nós vinculados cujo campo ainda coincide com o valor antigo; sobrescritas locais sobrevivem.
- Aplicar um estilo copia os valores para o nó (vínculo + campos); ajustes posteriores no nó viram sobrescrita e o inspetor mostra "Sobrescrito em: …".
- O tamanho avulso continua disponível no inspetor de Texto.

### Cores na UI
- `input[type=color]` substituído por `color-control` (swatch + hex) que abre o seletor circular; o alvo é `canvas.background`, `style.background`, `style.color` ou `style.border.color`.
- Ao aplicar, a cor entra nos recentes; a paleta é persistida no projeto.

### Correção dos botões `−`/`+`
- Sintoma relatado no celular: digitar no campo alterava, os botões não. O handler dependia exclusivamente de `pointerdown` em `#propertiesContent`.
- Nova implementação em `assets/app.js`: `stepConfig`/`stepBlocked` validam os `data-*`, `applyStep` aplica um passo e atualiza o input no lugar, `commitStep` faz `settle/save/renderStage/updateSelectionSummary/renderProperties`, `stepClick` aplica o passo no `click` (com `state.stepGuard` para não duplicar quando o mesmo toque também gera `pointerdown`) e `clearStepHold` mantém a repetição ao segurar (~330 ms de espera e 70 ms por passo).
- Efeito colateral benéfico: teclado (Enter/Espaço) e `click()` sintético passam a funcionar; `event.preventDefault()` saiu do `pointerdown` e os botões ganharam `user-select:none` com `touch-action:manipulation`.

### Alinhar e âncora
- Aba **Alinhar** reescrita: seletor de referência em uma linha e duas faixas (Horizontal/Vertical) com seis botões separados (`align-btn`) e ícones próprios (`align_left`, `align_h_center`, `align_right`, `align_top`, `align_v_center`, `align_bottom` em `assets/js/icons.js`). Mantém `data-action="align:…"` e `#reference`.
- `alignParentTarget` agora calcula o alvo dentro da área útil descontando a margem do nó, para que centro/direita/base fiquem simétricos em nós com margem.
- Grade 3×3 de âncora com espaçamento maior, fundo próprio e destaque da célula ativa.

### Sobreposição de seleção (ajuste pós-publicação)
- Relato no celular: o texto selecionado ficava encoberto pelas guias; o círculo azul de
  redimensionar (34 px) cobria o conteúdo em elementos pequenos.
- A alça circular `.resize-handle` foi removida do palco (e o tratamento de resize por
  ponteiro em `assets/app.js`); largura/altura continuam editáveis na aba **Medidas**.
- Os rótulos `X`/`Y` das cotas agora são posicionados fora da caixa selecionada e um do outro
  (`placeLabel`/`fits` com candidatos acima/abaixo e laterais) em `renderOverlayView`, com
  fallback para o primeiro candidato quando não há espaço livre.
- Linhas de guia, cota, moldura do pai e ponto de âncora ficaram mais discretos (opacidades
  e espessuras menores). A caixa de seleção continua em pixels de tela, independente do zoom.

### Cache
- `index.html` passou de `?v=32` para `?v=33` em `assets/app.js` e `assets/styles.css`. Justificativa exigida por `AGENTS.md`: os arquivos mudaram de conteúdo nesta etapa e o navegador poderia servir versão antiga (já houve regressão de cache no legado); sem service worker, a única invalidação é a query string.
- No ajuste de sobreposição, `index.html` passou para `?v=34` pelo mesmo motivo: `assets/app.js`,
  `assets/styles.css` e `assets/js/stage-view.js` mudaram de conteúdo.
- Depois de publicado, o celular ainda exibiu a versão antiga (índice preso no cache de ~10 min do
  GitHub Pages e módulos ESM importados sem query string). `index.html` foi para `?v=35`, **todos**
  os imports relativos (`assets/app.js` e `assets/js/*.js`) passaram a levar `?v=35` e o smoke test
  falha se algum import relativo ficar sem query. A marca no topo mostra `v3.1.2` para confirmar a
  versão carregada; para forçar a troca do HTML em cache, abrir a página com `?v=35` ou atualizar
  após o cache expirar.
- Com o PWA, `index.html`/imports/`sw.js` subiram para `?v=36` (marca `v3.1.3`). O service worker
  assume o cache a partir da instalação e usa rede primeiro sem cache HTTP; o `?v=36` também é
  verificado pelo `tests/pwa.test.mjs`.

### PWA instalável (aplicativo do Chrome)
- Pedido do usuário: instalar pelo Chrome e abrir em tela cheia ao tocar no link, como app.
- `manifest.webmanifest` na raiz: `name`/`short_name`, `id`/`start_url` (`./?source=pwa`) e `scope` (`./`),
  `display: standalone` sem `display_override` (as barras do sistema ficam visíveis; ajuste v3.1.5),
  `theme_color`/`background_color`,
  `launch_handler.client_mode: "navigate-existing"`, `handle_links: "preferred"` e ícones `any` 192/512 +
  `maskable` 512 (mais `apple-touch-icon` 180). Ícones PNG gerados em `assets/icons/`.
- `sw.js` na raiz, escopo `./`: `install` pré-cacheia o `CORE` versionado com `cache: "reload"` e chama
  `skipWaiting()`; `activate` apaga caches de outras versões e chama `clients.claim()`; `fetch` é
  **rede primeiro com `cache: "no-store"`** para mesma origem/escopo, grava a resposta no cache da versão
  e só usa o cache como fallback offline (navegação cai para `index.html`).
- `assets/js/pwa.js`: registra `./sw.js` com `updateViaCache: "none"`, chama `reg.update()` e recarrega uma
  vez em `controllerchange` quando já havia um controller (evita módulos antigos em memória na atualização).
- `index.html` anuncia o manifesto e favicon/apple-touch-icon (as metas `mobile-web-app-capable`/
  `apple-mobile-web-app-capable` foram removidas na v3.1.6 para nenhum navegador abrir em tela
  cheia); mostra `v3.1.3`.
- Versão única `?v=36` em `index.html`, imports ESM, `VERSION`/`CORE` do `sw.js`. `tests/pwa.test.mjs`
  valida manifesto, dimensões reais dos PNGs, existência dos arquivos do `CORE`, estratégia do SW e
  consistência de versão; o CI executa o teste e o HTTP smoke baixa manifesto, SW, `pwa.js` e ícones.
- Observação de uso: no Android, após instalar, o Chrome abre links do escopo no app instalado; se não
  abrir, habilitar "Abrir links compatíveis" nas informações do app. Offline funciona depois de uma visita
  online (cache da versão atual).

### Validação local
- `for f in assets/app.js assets/js/*.js sw.js tests/*.mjs; do node --check "$f"; done`: OK.
- `node tests/layout.test.mjs`: 17 verificações (inclui cores CSS amplas, vínculo/sobrescrita de tipografia e normalização de tema/paleta): OK.
- `node tests/pwa.test.mjs`: manifesto, 3 ícones, service worker e cache `?v=36` OK.
- `node tests/smoke.mjs`: 43 verificações, incluindo painel Tema, seletor de cor, alinhamento por posição, passos por clique/toque, cobertura do CI, PWA instalável, versionamento de cache e ausência de alça sobre o conteúdo: OK.
- `tests/mobile.mjs`: acrescenta teste dos `−`/`+` (clique, toque, toque com click e toque contínuo), seis alinhamentos contra o pai com valores numéricos, alinhamento contra irmão (base e centro), nove âncoras preservando a caixa, undo/redo pela âncora, fluxo do Tema (aplicar, atualizar vínculo, preservar sobrescrita) e abertura/validação/fechamento do seletor de cor. Requer Chrome; roda no CI.
- Verificação auxiliar local (jsdom em `/tmp`, fora do repositório) confirmou: clique +/−, toque, toque+click sem duplicação, repetição ao segurar, seis botões de alinhamento com ícones, fluxo do Tema com sobrescrita preservada e seletor de cor abrindo/fechando.

## Etapa 3 v3.1 — estados e efeitos (branch `feat/v3.1-etapa3`)
Estado: publicada em `main` (PR #7, marca `v3.1.4`, cache `?v=37`; depois ajustada para `v3.1.5`,
`?v=38`). Publicação segue o fluxo de PR + `Static validation` no GitHub Actions.

### Modelo
- Novos tipos `checkbox` e `radio` no catálogo (comportamento de botão com rótulo; a lista virá na
  Etapa 4): `props.checked` (bool, padrão `false`) e `props.group` (string, agrupa rádios/opções);
  por padrão `wrap` nos dois eixos, rótulo `props.text`, alinhamento à esquerda e vertical centro.
- `states` normalizado por `normalizeStates` (`normal`, `focused`, `pressed`, `selected`,
  `disabled`): cada estado pode sobrescrever `background`, `color`, `opacity`, `scale`, `shadow`,
  `radius` e `border.{width,color,style}`. Campos fora da allowlist são descartados; limites são
  aplicados (escala 0.5–2, opacidade 0–100, sombra 0–100, cantos 0–999, borda 0–100); cores viram
  `#rrggbbaa`; estado vazio é removido do JSON.
- `transition` (0–5000 ms, padrão 0) é um campo opcional do nó (`normalizeTransition`).
- `style.effects.shadow` normalizado (`{x, y, blur, color}`; desfoque padrão 0 para não mudar
  visuais existentes) e editável na aba Estilo.
- O vínculo `textStyle` do tema passou a valer também para `checkbox`/`radio` (e o botão
  "Aplicar" do painel Tema os aceita).

### Motor e palco
- `controlExtras(node, fontSize)` em `assets/js/layout.js`: o `wrap` de checkbox/radio mede
  rótulo + controle + espaço (`controle ≈ 1.25×fonte`, `espaço ≈ 0.4×fonte`), e a altura abraça
  o máximo entre controle e texto (sem folga fantasma).
- `effectiveStyle(node, state)` em `assets/js/stage-view.js` mescla o estado simulado com o estilo
  base e aplica no elemento: fundo, cor, borda, opacidade, cantos, `box-shadow` da sombra e
  `transform: scale(...)` (origem no centro). A simulação é visual, não altera o JSON (o palco
  recebe `previewState`/`previewNodeId` do app).
- Renderização de checkbox (quadrado com check) e radio (círculo com ponto) no palco, com a cor do
  elemento como destaque e marcados quando `props.checked`.

### Inspetor
- Aba **Estados** para botão/checkbox/radio (`assets/js/props-view.js`, `statesSection`):
  - chips de **prévia no palco** (Normal/Foco/Pressionado/Selecionado/Desabilitado) — simulam o
    estado no elemento selecionado sem sair do editor; "Normal" encerra a prévia;
  - transição (ms) em largura total;
  - seletor de estado a editar (chip ativo; marcador `·` indica estado com sobrescritas);
  - editor por estado com fundo, cor do texto, opacidade, escala, sombra, cantos e borda — o
    campo mostra o valor efetivo (sobrescrita ou padrão do elemento) e ganha `×` para devolver o
    padrão; "Limpar estado" e "Limpar todos".
- Aba Elemento para checkbox/radio: alternar **Marcado/Selecionado** e campo **Grupo (opcional)**.
- Nova base de efeitos: sombra (desfoque + cor) na aba Estilo.

### Catálogo e ícones
- Botões Checkbox e Radio no catálogo de inserção; ícones `check_box` e `radio_button_checked`
  adicionados a `assets/js/icons.js`; `TYPE_LABELS`/`TYPE_ICONS` de `format.js` cobrem os dois tipos.

### Validação local
- `for f in assets/app.js assets/js/*.js sw.js tests/*.mjs; do node --check "$f"; done`: OK.
- `node tests/layout.test.mjs`: 21 verificações — inclui normalização de estados (limites, campos
  desconhecidos, estado vazio), `transition`, defaults de checkbox/radio, `wrap` com controle
  (179×63 para rótulo "Marcar" com fonte 34 e padding 10), persistência de `states`/`checked`/
  `group` e efeito de sombra no estilo: OK.
- `node tests/pwa.test.mjs`: manifesto, ícones, SW e cache `?v=37` versionado: OK.
- `node tests/smoke.mjs`: 46 verificações — novos checks para catálogo de checkbox/radio,
  normalização de estados, aba Estados no inspetor e efeitos de sombra/escala no palco: OK.
- `tests/mobile.mjs` (CI, Chrome): insere checkbox, alterna marcado, sobrescreve a escala do
  estado focado pelo stepper, simula foco no palco (`transform: scale`), volta ao normal e limpa
  o estado. Sem Chrome local no Termux; execução depende do `Static validation`.
- Verificação funcional auxiliar em Node (cópia em `/tmp` sem `?v=`) confirmou o HTML da aba
  Estados (chips, transição, campos por estado, borda, "Limpar estado"), o Elemento de checkbox
  (Marcado/Grupo) e que texto não ganha a aba Estados.

### Pendências/limitações
- Mergir `feat/v3.1-etapa3` em `main` (PR) e publicar no GitHub Pages com `Static validation` verde.
- A simulação de foco acontece apenas no elemento selecionado; a TV usará o mesmo `states` com
  `focused` = foco do D-pad, `pressed` = pressionar, `selected` = alternado, `disabled` = desabilitado.
- Etapas 4–7 da v3.1 (componentes/listas, mídia, app Android TV + fixtures, sincronização)
  permanecem pendentes.

## Ajuste de exibição mobile — v3.1.5/v3.1.6 (cache `?v=38`/`?v=39`)
Estado: publicado. Pedido do usuário: o editor **não deve ocupar todo o espaço vertical**; a barra
de notificação (status bar) e a barra de navegação do celular têm de ficar visíveis.

- `manifest.webmanifest`: removido `display_override: ["fullscreen","standalone"]`; permanece só
  `display: "standalone"` (janela própria, com as barras do sistema visíveis).
- **v3.1.6**: a prévia **não** usa mais Fullscreen API (`requestFullscreen`/`exitFullscreen`
  removidos de `enterPreview`/`exitPreview`, listener `fullscreenchange` retirado) — o editor nunca
  entra em tela cheia, nem na prévia em paisagem; e as metas legadas `mobile-web-app-capable` e
  `apple-mobile-web-app-capable` foram removidas de `index.html` para nenhum navegador abrir em
  tela cheia no modo legado.
- `assets/styles.css`: `--safe-top: env(safe-area-inset-top)`; `#app` ganha
  `padding-top: var(--safe-top)` e laterais `safe-area-inset-*`, com fundo `var(--bg)`; `.toast` e
  `.preview-exit` deslocam por `--safe-top`; `.bottom-nav` já reservava `--safe-bottom`
  (`max(8px, env(safe-area-inset-bottom))`); no modo prévia `#app` zera o padding. Em
  `display-mode: standalone|minimal-ui|fullscreen` há um piso de `--safe-top:22px` e
  `--safe-bottom:14px` para o caso de `env()` retornar 0 e as barras ficarem sobrepostas.
- `tests/pwa.test.mjs`: exige `display: "standalone"` e nenhum `fullscreen` em `display_override`.
- `tests/smoke.mjs`: prévia verifica a ausência de `requestFullscreen`/`fullscreenchange`.
- Marca `v3.1.6`, cache `?v=39` em `index.html`, imports ESM, `VERSION`/`CORE` do `sw.js`.
- Observação de instalação: um app instalado **antes** da v3.1.5 guarda o manifesto antigo
  (fullscreen) no WebAPK do Chrome; o Android só troca o modo de exibição na primeira atualização
  do WebAPK (pode levar horas). Para refletir na hora, **remover o atalho instalado e reinstalar**,
  ou abrir no Chrome normal.

## Reformulação do layout mobile — v3.1.8 (cache `?v=41`)
Estado: publicado. Pedido do usuário: refazer o layout seguindo as melhores práticas do projeto —
controles compactos (botões grandes demais para o conteúdo), nada de conteúdo fora da caixa e a
navegação do editor sempre visível (no navegador interno do OpenCode a barra do navegador cobria a
barra de abas do editor).

- **Navegação acima do painel**: a barra de abas (`Inserir/Editar/Tema/Camadas/Projeto`) saiu do
  fim do `#app` e passou para dentro de `.main`, entre a barra de seleção e o inspetor
  (`index.html`). Assim ela fica **sempre visível**, independente de a barra do navegador cobrir o
  rodapé da página (o navegador interno do OpenCode desenha a barra sobre a área da webview). No
  desktop continua flutuando no canto inferior esquerdo (`.bottom-nav{position:absolute}`).
- **Espaço para o rodapé do navegador**: `.inspector` ganhou `padding-bottom: calc(56px +
  env(safe-area-inset-bottom))`, para o último item do painel sair de trás da barra do navegador ao
  rolar.
- **Controles compactos** (alturas menores, proporcionais ao conteúdo): botão padrão **40→34px** (fonte 12px),
  inputs/selects **40→34px** (fonte 13px), botões de ícone **36→32px**, barra de seleção
  **40→34px** (ações 30px), barra de ferramentas **34→30px**, zoom 34→30px, catálogo em **4
  colunas** com 46px e ícone 20px, abas do inspetor 36→30px, chips 32→28px, steppers 36→30px,
  campos Mín/Máx 32→28px, grade de âncora 32×27→28×24px, botões de alinhar 38→34px, tipografia
  52→44px, camadas 38→32px, projeto 48→40px, abas principais 44→40px (ícone 19px).
- **Conteúdo dentro da caixa**: `.color-hex` ganhou `flex:1;min-width:0` (o hex não estoura o botão
  de cor), `.color-control{overflow:hidden}`, `.style-row button` com ellipsis, `.resolved-chip`
  com `min-width:0`/ellipsis, e os botões flutuantes `×` (limpar estado e remover cor da paleta)
  passaram a ficar **dentro** da própria caixa (`top/right:2px` em vez de offsets negativos).
- `tests/smoke.mjs`: novas verificações — barra de abas antes do inspetor no HTML, controles
  compactos (sem altura 40/48px de controle) e ausência de offsets negativos.
- Marca `v3.1.8`, cache `?v=41` em `index.html`, imports ESM, `VERSION`/`CORE` do `sw.js`.
- Observação: a geração de imagens/mockups por IA está indisponível neste ambiente (credencial do
  provedor de imagens); a validação da proposta foi feita por análise do CSS/DOM e conferida no
  aparelho pelo usuário.

## Ajustes de layout mobile — v3.1.7 (cache `?v=40`)
Estado: publicado. Revisão de layout pedida pelo usuário (botões grandes demais, conteúdo fora da
caixa, símbolo do radio estranho e "salto" ao abrir a página).

- `assets/app.js` (`boot`): `history.scrollRestoration = "manual"` + `window.scrollTo(0,0)` na
  abertura para o Chrome não restaurar rolagem antiga e "pular" a página; novo `fitStage` após
  `document.fonts.ready` para evitar reflow/salto quando as fontes locais terminam de carregar.
- `assets/styles.css`:
  - **radio marcado**: o ponto central usa `left:50%;top:50%;transform:translate(-50%,-50%)` com
    44% do tamanho — centralização garantida (antes, percentual com borda podia encostar na borda).
  - **botões menores onde o conteúdo é pequeno**: catálogo 66→54 px (ícone 25→22), barra inferior
    47→44, botões de ícone 38→36, barra de ferramentas 34→32, botões de alinhamento 40→38;
    `line-height:1.25` no padrão de botão.
  - **conteúdo nunca fora da caixa**: `overflow:hidden` + ellipsis nos rótulos de catálogo, barra
    inferior e ferramentas; `min-width:0` na barra de ferramentas.
  - **paleta pré-definida**: itens da paleta ganham `margin-top` para o botão `×` não sobrepor a
    linha anterior; `×` menor (19 px) e alinhado (-6).
- Marca `v3.1.7`, cache `?v=40` em `index.html`, imports ESM, `VERSION`/`CORE` do `sw.js`.
- Validação local: `node --check`, `tests/layout.test.mjs` (21), `tests/pwa.test.mjs`, `tests/smoke.mjs`.
  Ajustes puramente visuais; `tests/mobile.mjs` continua cobrindo o fluxo no CI.


## 2026-12-23 — Consulta temporária TIM
Arquivos estáticos independentes planos-tim.png e planos-tim.html na raiz. O HTML esclarece limites dos benefícios da imagem. Atualizar ambos ao mudar a oferta. Editor v3.1.8 e cache v41 preservados.
