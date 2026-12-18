# AGENTS.md — Layout Studio

## Protocolo obrigatório
1. Ler este arquivo e `docs/DEVCONTEXT.md` antes de alterar código.
2. Preservar funcionalidades existentes e atualizar a memória técnica no mesmo conjunto de mudanças.
3. Não reintroduzir o editor legado monolítico.
4. Validar JavaScript, smoke tests e publicação estática pelo GitHub Actions antes de declarar a alteração concluída.
5. Mudanças de cache/PWA exigem justificativa explícita no DevContext.

## Entrega e link de acesso
Ao concluir qualquer etapa ou publicação, **sempre** informar no final da resposta:

- o link de acesso ao editor: `https://marlusrocha.github.io/layout-studio/`; se o repositório mudar
  de dono, atualizar este endereço aqui e no `README.md`;
- um resumo curto do que foi entregue/alterado e da versão publicada (ex.: `v3.1.4`, cache `?v=N`).

Este endereço também está no `README.md` (seção como instalar). Antes de finalizar uma sessão,
conferir que o link informado é o mesmo publicado em `main`/GitHub Pages.

## Arquitetura
- `index.html`: estrutura sem lógica de negócio (palco, SVG de guias, overlay de seleção).
- `assets/styles.css`: layout responsivo, fontes locais e estados visuais.
- `assets/app.js`: estado do editor, histórico, persistência e interação.
- `assets/js/model.js`: modelo canônico v3.1, normalização e migração v3 → v3.1.
- `assets/js/layout.js`: motor de layout puro (tamanhos, caixa única, âncoras, `settleProject`).
- `assets/js/measure.js`: medidor de texto no DOM com as fontes locais.
- `assets/js/stage-view.js`: renderização do palco, guias SVG/cotas e overlay de seleção.
- `assets/js/props-view.js`: modelos HTML do inspetor de propriedades.
- `assets/js/theme-view.js`: modelos HTML do painel Tema (tipografia e paleta).
- `assets/js/color.js`: utilitários puros de cor (parse CSS, conversões HSL/RGB, contraste).
- `assets/js/color-picker.js`: seletor circular de cor (roda, luminosidade, alfa, entrada validada).
- `assets/js/format.js` e `assets/js/icons.js`: utilidades e ícones SVG locais.
- `assets/fonts/*.woff2`: fontes variáveis locais (sem CDN).
- `tests/layout.test.mjs`: testes unitários do modelo e do motor de layout.
- `tests/smoke.mjs`: verificações estáticas mínimas.
- `tests/mobile.mjs`: teste funcional em Chrome (iframe de 390 px) no CI.
- `docs/DEVCONTEXT.md`: memória técnica viva.
- `docs/PROPOSTA_V3.1.md`: escopo, requisitos e etapas aprovadas.
- `docs/CONTRATO_LAYOUT.md`: modelo de dados v3.1 e mapeamento Android.

## Contrato de layout
- Resolução lógica fixa: 1920×1080.
- Coordenadas absolutas relativas ao pai.
- Filhos de containers usam posição relativa ao container.
- Escala visual do navegador não altera os valores lógicos salvos.
- Formato canônico a partir da Etapa 1: `layout-studio/v3.1` (`version: 4`), com migração de `layout-studio/v3` e backup do original (`BACKUP_KEY`).
- v3.1: tamanho por eixo (`fixed`, `wrap`, `match`, com `min/max`), âncora de 9 pontos + `position`, `index` inteiro por irmão, cores `#rrggbbaa`.
- `player` só existe na raiz e é sempre a camada de fundo (`index` 0).
- Publicação (merge em `main`/GitHub Pages) só com `Static validation` verde na branch.
- Regra de caixa única: filho parte de borda + padding + margem; área útil do pai desconta borda e padding.
- `wrap` deve abraçar o conteúdo real, sem padding fantasma.
- JSON deve permanecer utilizável pelo renderizador Android (Kotlin + Compose TV).

## Regras de UX
- Prioridade para celular.
- O editor não ocupa todo o espaço vertical: barra de notificação e navegação do celular visíveis
  (`manifest` em `standalone`, sem `fullscreen`; `#app` respeita `env(safe-area-inset-*)`).
- Botões não maiores que o conteúdo; rótulos com ellipsis (`overflow:hidden`) e sem elemento
  estourando a própria caixa; ao abrir, não restaurar rolagem antiga (sem "salto" da página).
- A barra de abas do editor fica **acima do painel** (entre a barra de seleção e o inspetor), para
  nunca ficar escondida atrás da barra do navegador (navegadores internos cobrem o rodapé da
  webview); no desktop continua flutuando no canto inferior esquerdo.
- Controles compactos por padrão: botão/input 34px, fonte 12–13px, ícones 19–20px.
- Prévia em paisagem e retorno ao editor em retrato; a prévia **não** usa Fullscreen API.
- Controles compactos.
- Botões − / valor / + devem aceitar toque contínuo e também responder a `click` (toque, mouse e
  teclado), sem depender só de `pointerdown`; um toque nunca pode aplicar dois passos.
- Não bloquear seleção/rolagem de inputs.
- Evitar pop-ups que cubram o desenho.
- O modo prévia não deve exibir contornos ou controles do editor.
- Não reintroduzir a régua fixa: as guias são ancoradas no elemento (9 pontos) e mostram cotas.
- Guias e controles de seleção devem manter espessura/tamanho na tela em qualquer zoom.
- Não cobrir o conteúdo selecionado: sem alça circular de redimensionar sobre o palco (tamanho
  pelos campos de Medidas) e rótulos `X`/`Y` das cotas posicionados fora da caixa selecionada.
- Textos não podem estourar nem ficar desalinhados; container em `wrap` não pode ter folga indevida.
- Tipografia por estilos (Título 1–6, Corpo, Legenda) é o caminho principal; tamanho avulso é opção secundária.
- Paleta de cores: roda circular pequena, campo hex/nome validado e padrões editáveis.
- Aba Alinhar: referência em uma linha e seis posições separadas (Horizontal/Vertical) com ícone; a grade 3×3 de âncora destaca a posição ativa.

## Compatibilidade
Alvos primários:
- Android/Chrome/Brave atuais.
- Uso em orientação vertical para edição.
- Prévia horizontal 16:9.
- Futuro exibidor Android TV/TV Stick pela rede local.

## Cache/PWA
O editor é instalável como PWA (`manifest.webmanifest` + `sw.js` com escopo `./`), aberto em janela
própria (standalone) pelo app instalado do Chrome, **sem fullscreen**: barra de status e navegação do
sistema permanecem visíveis. O legado teve regressões de cache/versões antigas persistentes; por
isso o service worker **não** usa cache-first:
- `sw.js` usa rede primeiro com `cache: "no-store"` e cache versionado como reserva offline;
- o cache é versionado por `VERSION`/`?v=` e caches antigos são apagados no `activate`;
- `assets/js/pwa.js` registra o SW com `updateViaCache: "none"` e recarrega uma vez quando um novo
  SW assume o controle;
- toda publicação que mudar HTML, CSS, JS ou `sw.js` deve subir a mesma versão em
  `index.html`, nos imports ESM (`?v=N`), no `CORE`/`VERSION` de `sw.js` e no texto de versão do topo.
Testes: `tests/pwa.test.mjs` valida manifesto, ícones PNG, CORE, service worker e versão única.

## Validação
O workflow `Static validation` deve:
- executar `node --check` em `assets/app.js`, `assets/js/*.js`, `sw.js` e `tests/*.mjs`;
- executar `node tests/layout.test.mjs` (motor de layout, âncoras, shrink, migração);
- executar `node tests/pwa.test.mjs` (manifesto, ícones, service worker, versão do cache);
- executar `node tests/smoke.mjs` (inclui `tests/mobile.mjs` no CI);
- servir por HTTP local e verificar módulos, fontes e ausência de régua fixa.

Publicação (GitHub Pages) só depois de validação verde. Se o CI estiver vermelho, a prioridade é corrigir a regressão, não adicionar funcionalidade.

Testes locais exigem Node.js (`pkg install nodejs` no Termux); sem ele, valide manualmente no celular e registre a limitação no DevContext.
