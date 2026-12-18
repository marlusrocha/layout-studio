# Layout Studio 3.1

Editor visual Web mobile-first para criação de layouts Android/TV a partir do celular.
Pipeline: editor → JSON canônico → intermediário (renderizador em runtime) → app Android TV.

## Acessar
🌐 **Editor publicado:** https://marlusrocha.github.io/layout-studio/ (instalável como app pelo Chrome)

Versão atual: **v3.1.8** (cache `?v=41`) — Etapa 3 (estados/efeitos, checkbox/radio), editor sem
fullscreen (barras do sistema visíveis) e **layout reformulado**: barra de abas sempre visível
acima do painel e controles compactos, proporcionais ao conteúdo.

## Estado atual
As **Etapas 1 a 3 da v3.1** estão publicadas em `main` (PRs #2, #3 e #7, com CI verde).

### Etapa 3 da v3.1 — estados e efeitos (publicada; ajustes de exibição `v3.1.5`–`v3.1.7`, cache `?v=40`):

- tipos **Checkbox** e **Radio** no catálogo, com `props.checked` (Marcado/Selecionado) e
  `props.group` (agrupar rádios/opções);
- **aba Estados** no inspetor (botão/checkbox/radio): prévia no palco por estado
  (normal/foco/pressionado/selecionado/desabilitado), transição em ms e edição de sobrescritas
  (fundo, cor do texto, opacidade, escala, sombra, cantos e borda) com retorno ao padrão;
- **efeitos**: `style.effects.shadow` no estilo base e `scale`/`sombra` por estado;
- `states`/`transition` normalizados e gravados no JSON canônico para o renderizador Android
  (`focused` = foco D-pad, `pressed` = pressionar, `selected` = alternado, `disabled` = desabilitado).

### Etapa 2 da v3.1 — tipografia e cores (PR #3)
- painel **Tema** com os oito estilos de texto (Título 1–6, Corpo, Legenda): fonte, tamanho, peso,
  entrelinha, entre letras e caixa, com prévia e paleta editável;
- elemento referencia o estilo pelo campo opcional `textStyle` e pode sobrescrever campos; o tema
  atualiza apenas os textos vinculados que ainda coincidem com o valor antigo;
- tamanho avulso continua disponível e é avisado como sobrescrita no inspetor;
- roda cromática (matiz/saturação), luminosidade, alfa, entrada validada (`#rrggbbaa`, `rgb()`,
  `hsl()` ou nome CSS), paleta do tema e recentes em `localStorage`;
- botões `−`/`+` funcionam por clique, por toque e por toque contínuo (sem depender só de
  `pointerdown`), com `commitStep` gravando e redesenhando ao soltar;
- aba **Alinhar** compacta: referência em uma linha e seis posições separadas (Horizontal/Vertical)
  com ícone, além da grade 3×3 de âncora com as nove posições destacadas;
- palco limpo ao selecionar: sem o círculo azul de redimensionar (tamanho pelos campos de
  Medidas) e rótulos `X`/`Y` das cotas sempre fora da caixa selecionada, com guias mais discretas;
- **PWA instalável**: `manifest.webmanifest`, ícones próprios e `sw.js` com rede primeiro e cache
  versionado como reserva offline; instalado pelo Chrome, abre em janela própria do app (standalone),
  com barra de status e navegação do sistema visíveis.

### Instalar como app no Android
1. Abra https://marlusrocha.github.io/layout-studio/ no Chrome.
2. Menu do Chrome → **Instalar app** (ou **Adicionar à tela inicial**).
3. O app instalado abre sem a barra do navegador; links dentro de
   `https://marlusrocha.github.io/layout-studio/` podem abrir direto no app (se não abrirem, ative
   "Abrir links compatíveis" nas informações do app).

A **Etapa 1 da v3.1** (PR #2) trouxe:

- modelo canônico `layout-studio/v3.1` (`version: 4`, `revision` monotônica, cores `#rrggbbaa`);
- migração automática de projetos `layout-studio/v3` com backup do original em `localStorage`;
- dimensões por eixo `fixed`, `wrap` (conteúdo real) e `match` (área útil do pai), com `min/max`;
- caixa única (borda + padding + margem), filhos limitados ao pai e `wrap` sem padding fantasma;
- âncora de 9 pontos + `position` relativa à área útil do pai, com alinhamento contra pai ou irmão;
- **régua fixa removida**; guias ancoradas em SVG com cotas X/Y em tempo real e overlay de seleção
  fora da escala (espessura constante em qualquer zoom);
- texto medido no DOM com as fontes locais (quebra, linhas manuais, corte, reticências, reduzir até
  8 px e rolagem na prévia);
- fontes variáveis locais (`roboto`, `roboto-condensed`, `montserrat`, `inter`) e ícones SVG locais;
- player sempre na raiz como camada de fundo (`index` 0), ordem entre irmãos por `index` inteiro;
- prévia limpa sem controles do editor; a prévia **não** usa Fullscreen API, então as barras do
  sistema (status e navegação) continuam visíveis também na prévia.

O CI do commit `69906bf` (v3) estava vermelho por regressão de `autoW/autoH`; a Etapa 1 substitui
esse mecanismo pelos modos `wrap`/`match` e corrige os testes.

Próximas etapas da v3.1 (ver `docs/PROPOSTA_V3.1.md`): componentes/listas,
imagem/vídeo, app Android TV + fixtures, sincronização.

Documentos:
- [`docs/DEVCONTEXT.md`](docs/DEVCONTEXT.md) — memória técnica viva;
- [`docs/PROPOSTA_V3.1.md`](docs/PROPOSTA_V3.1.md) — requisitos, decisões e etapas;
- [`docs/CONTRATO_LAYOUT.md`](docs/CONTRATO_LAYOUT.md) — modelo de dados e mapeamento Android;
- [`AGENTS.md`](AGENTS.md) — regras de manutenção.

## Executar
É um site estático (sem build) com PWA (`manifest.webmanifest` + `sw.js`). Para instalar/testar o
service worker use HTTPS ou `localhost`; abra `index.html` por um servidor HTTP.

```bash
python3 -m http.server 8080
```

Acesse `http://localhost:8080`.

## Validação
```bash
for f in assets/app.js assets/js/*.js sw.js tests/*.mjs; do node --check "$f"; done
node tests/layout.test.mjs
node tests/pwa.test.mjs
node tests/smoke.mjs
```

O teste funcional de navegador (`tests/mobile.mjs`) roda no GitHub Actions com Chrome. Localmente,
é necessário Node.js e Chrome instalados.

Consulte `AGENTS.md` e `docs/DEVCONTEXT.md` antes de alterar o projeto.
