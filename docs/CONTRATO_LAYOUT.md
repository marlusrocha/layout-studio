# Contrato de layout — v3.1

Status: **Etapa 3 implementada no editor** (branch `feat/v3.1-etapa3`): tipos `checkbox`/`radio`,
`states` (normal/focused/pressed/selected/disabled) e `transition` editáveis, além de
`style.effects.shadow`. O formato gravado é `layout-studio/v3.1` (`version: 4`). Este
documento define o contrato e serve de referência para o editor (JavaScript) e para o renderizador
Android (Kotlin + Compose TV).

## 1. Princípios

1. O JSON é a fonte de verdade. CSS e DOM são apenas a forma de desenhar no editor.
2. O JSON descreve **intenção**, não pixels derivados: tamanhos `wrap` não são gravados como valor.
3. Editor e Android usam **o mesmo algoritmo de layout**, validado por fixtures compartilhadas.
4. Valores são normalizados e validados na importação (cores, fontes, URLs, limites).
5. Resolução lógica fixa: 1920×1080, origem no canto superior esquerdo, unidades de referência
   independentes da densidade física.

## 2. Documento

```json
{
  "schema": "layout-studio/v3.1",
  "version": 4,
  "revision": 42,
  "canvas": {
    "width": 1920,
    "height": 1080,
    "background": "#151922ff",
    "gridSize": 20
  },
  "theme": {
    "typography": {
      "h1": { "family": "roboto", "size": 72, "weight": "700", "leading": 1.15, "tracking": 0, "transform": "none" },
      "h2": { "family": "roboto", "size": 56, "weight": "700", "leading": 1.18, "tracking": 0, "transform": "none" },
      "h3": { "family": "roboto", "size": 44, "weight": "600", "leading": 1.2, "tracking": 0, "transform": "none" },
      "h4": { "family": "roboto", "size": 36, "weight": "600", "leading": 1.22, "tracking": 0, "transform": "none" },
      "h5": { "family": "roboto", "size": 30, "weight": "500", "leading": 1.25, "tracking": 0, "transform": "none" },
      "h6": { "family": "roboto", "size": 26, "weight": "500", "leading": 1.25, "tracking": 0, "transform": "none" },
      "body": { "family": "roboto", "size": 24, "weight": "400", "leading": 1.35, "tracking": 0, "transform": "none" },
      "caption": { "family": "roboto", "size": 20, "weight": "400", "leading": 1.3, "tracking": 0, "transform": "none" }
    },
    "palette": ["#ffffffff", "#151922ff", "#7c6cffff", "#58f4cdff"]
  },
  "nodes": []
}
```

- `revision` é monotônica e serve de base para sincronização futura.
- `theme.palette` guarda a paleta pequena de padrões editáveis (as cores usadas pelos nós são
  gravadas resolvidas, em `#rrggbbaa`). A normalização descarta entradas que não são cor.
- `theme.typography` é obrigatório; estilos ausentes são completados com os padrões acima.
- Os oito tokens são `h1`…`h6`, `body` e `caption`; o editor mostra os rótulos Título 1–6, Corpo
  e Legenda.
- As cores "recentes" do editor são locais (`localStorage`, chave
  `layout-studio-v3-recent-colors`) e **não** fazem parte do JSON canônico.

## 3. Nó

| Campo | Tipo | Obrigatório | Observação |
|---|---|---|---|
| `id` | string | sim | único no documento |
| `type` | enum | sim | `text`, `button`, `icon`, `image`, `container`, `player`, `list`, `checkbox`, `radio` |
| `name` | string | sim | rótulo exibido no editor |
| `parentId` | string\|null | sim | `null` = raiz; não pode ser o próprio nó nem formar ciclo |
| `index` | inteiro | sim | ordem entre irmãos (menor = atrás) |
| `visible` | boolean | sim | |
| `locked` | boolean | sim | bloqueia edição no editor; não afeta o renderizador |
| `anchor` | enum | não | ponto do nó usado no posicionamento (padrão `tl`) |
| `position` | `{x,y}` | sim | ponto do pai onde a âncora fica |
| `width` | objeto | sim | ver dimensionamento |
| `height` | objeto | sim | ver dimensionamento |
| `style` | objeto | sim | ver estilo |
| `props` | objeto | sim | específico do tipo |
| `states` | objeto | não | estados de interação (botão/checkbox/radio) |
| `dataSource` | objeto | não | listas |
| `itemTemplate` | nó | não | listas |

### Âncoras

```
tl  tc  tr
ml   c  mr
bl  bc  br
```

`position` indica o ponto do **pai** onde a âncora do nó fica. Exemplos:

- `anchor: "tl"`, `position: {x: 40, y: 35}` → canto superior esquerdo do nó em (40, 35) do pai;
- `anchor: "c"`, `position: {x: 960, y: 540}` → centro do nó no centro do pai;
- `anchor: "br"`, `position: {x: 1880, y: 1040}` → canto inferior direito do nó a 40 px das bordas.

Comandos de alinhamento do editor apenas ajustam `anchor` e `position`. O modelo é
independente de resolução: ao mudar o tamanho do pai, o alinhamento continua correto.

## 4. Dimensionamento

```json
"width":  { "mode": "fixed", "value": 320, "min": null, "max": null },
"height": { "mode": "wrap" }
```

| Modo | Significado | Equivalente Android |
|---|---|---|
| `fixed` | valor lógico em px | tamanho fixo (convertido pela escala) |
| `wrap` | tamanho real do conteúdo + padding + borda | `wrap_content` |
| `match` | área útil do pai (descontando borda, padding e margem) | `match_parent` |

- `min`/`max` são opcionais em qualquer modo.
- `wrap` em texto = texto medido com a largura máxima disponível e as mesmas regras do render;
- `wrap` em container = união dos filhos + padding + borda;
- `wrap` em imagem = tamanho intrínseco limitado pelo pai;
- `wrap` em botão = texto + padding + borda;
- O tamanho resolvido **não** é gravado no JSON.

## 5. Caixa e limites

Regra única, usada pelo editor e pelo Android:

```
área útil do pai = pai.w − 2 × (borda do pai + padding do pai)
filho.x = borda do pai + padding do pai + margem + posição relativa à âncora
filho.w ≤ área útil do pai − 2 × margem
```

- `border` é desenhada dentro da caixa (`box-sizing: border-box`);
- `margin` é uniforme nesta versão (por lado fica para depois);
- filhos não podem sair do pai (sem coordenadas negativas nesta versão);
- `clipChildren` (futuro) define recorte nos cantos arredondados; o padrão é recortar no renderizador.

## 6. Ordem de camadas

`index` é inteiro por irmão. A renderização ordena por `index` crescente; o editor permite
reordenar. O `player`, quando existir na raiz, é sempre a camada de fundo (menor `index`) e não
pode ser aninhado em container.

## 7. Estilo

```json
"style": {
  "background": "#202632ff",
  "color": "#ffffffff",
  "opacity": 100,
  "radius": 16,
  "border": { "width": 2, "color": "#ad98ffff", "style": "solid" },
  "padding": 0,
  "margin": 0,
  "font": { "family": "roboto", "size": 42, "weight": "500", "style": "normal" },
  "text": {
    "align": "center",
    "vertical": "center",
    "leading": 1.2,
    "tracking": 0,
    "wrap": "auto",
    "overflow": "clip",
    "transform": "none",
    "decoration": "none"
  },
  "effects": { "shadow": { "x": 0, "y": 4, "blur": 16, "color": "#00000066" } }
}
```

- Cores sempre `#rrggbbaa` no JSON. O editor aceita na entrada `#rgb`, `#rgba`, `#rrggbb`,
  `#rrggbbaa`, `transparent`, `rgb()`/`rgba()`, `hsl()`/`hsla()` e nomes CSS, e grava sempre o
  valor resolvido em `#rrggbbaa`.
- `text.overflow`: `clip`, `ellipsis`, `shrink` (reduz até caber, respeitando `min`) ou `scroll`.
- `text.wrap`: `auto` (quebra), `none` (linha única) ou `manual` (quebras explícitas).
- `font.family` é um token da allowlist (`roboto`, `roboto-condensed`, `montserrat`, `inter`,
  `sans-serif`); as fontes são empacotadas localmente.
- `textStyle` no nó referencia um token de `theme.typography` (só para `text`/`button`) e pode
  sobrescrever campos: os valores são copiados para `style.font`/`style.text`, e o vínculo
  permanece no nó. Alterar o tema atualiza apenas os campos que ainda coincidem com o valor
  antigo, preservando as sobrescritas locais; tamanho avulso continua permitido.

## 8. Estados e efeitos

```json
"states": {
  "normal":   { "background": "#202632ff", "color": "#ffffffff", "scale": 1.0 },
  "focused":  { "background": "#3a356fff", "border": { "width": 2, "color": "#ad98ffff" }, "scale": 1.06, "shadow": 18 },
  "pressed":  { "background": "#493982ff", "scale": 0.97 },
  "selected": { "border": { "width": 2, "color": "#58f4cdff" } },
  "disabled": { "opacity": 45 }
},
"transition": 140
```

- Cada estado pode sobrescrever qualquer campo de `style` e adicionar `scale`/`shadow`.
- Na TV: `focused` = foco do D-pad; `pressed` = `ACTION_DOWN`; `selected` = alternado;
  `disabled` = `enabled = false`.
- `checkbox` e `radio` usam os mesmos estados, com `props.group` para agrupar rádios.

## 9. Listas

```json
{
  "type": "list",
  "dataSource": {
    "kind": "static",
    "items": [
      { "numero": "1", "nome": "Canal A", "logo": "asset:logo-a" },
      { "numero": "2", "nome": "Canal B", "logo": "https://exemplo/logo-b.png" }
    ]
  },
  "itemTemplate": { "type": "container", "height": { "mode": "fixed", "value": 96 } },
  "itemGap": 8,
  "orientation": "vertical"
}
```

- `dataSource.kind` começa com `static`; dados dinâmicos ficam para a etapa de sincronização.
- O `itemTemplate` usa as mesmas regras de nó; o editor edita as linhas em tabela.
- No Android: `LazyColumn` (vertical) ou `LazyRow` (horizontal).

## 10. Mídia

- Imagem: `props.src` aceita `asset:<id>` ou URL `https:`. `props.fit`: `cover`, `contain`, `fill`.
- Player: `props.player = { "url": "https://...", "autoplay": false, "loop": false, "muted": false, "fit": "contain" }`.
- Arquivo local do celular só serve para prévia no editor; para a TV é preciso URL acessível ou
  asset exportado junto. O editor deve avisar quando o arquivo não estiver disponível na TV.

## 11. Guias e régua

- A **régua fixa** (faixas de medição no topo/esquerda) foi removida do produto.
- As guias usam `anchor` e `position`: linha vertical na coordenada X da âncora, linha horizontal
  na coordenada Y, com cotas de distância até as bordas do pai.
- As guias são recurso do editor e **não** são exportadas.

## 12. Migração v3 → v3.1

| v3 | v3.1 |
|---|---|
| `x`, `y` (canto superior esquerdo) | `anchor: "tl"`, `position: {x, y}` |
| `fillW: true` | `width: { "mode": "match" }` |
| `autoW: true` | `width: { "mode": "wrap" }` |
| `w` com fill/auto | descartado (o valor é derivado) |
| `w` fixo | `width: { "mode": "fixed", "value": w }` |
| `z` timestamp | `index` inteiro por irmão |
| `style.background` CSS | `#rrggbbaa` normalizado |
| `style.fontFamily` texto | token da allowlist |

A migração grava um backup do projeto original antes de salvar o novo formato.

## 13. Validação de importação

- Limite de tamanho do arquivo e de quantidade de nós.
- Tipos e enums conhecidos; campos desconhecidos são descartados.
- IDs únicos; rejeição de auto-pai e de ciclos.
- Cores válidas `#rrggbbaa`; fontes na allowlist.
- `asset:` existente; URLs apenas `https:` (exceto `data:image/*` quando permitido).
- Mensagens de erro específicas; nunca trocar o projeto por um vazio em silêncio.

## 14. Mapeamento Android

| Contrato | Android (Views/Compose) |
|---|---|
| `fixed/wrap/match` | tamanho fixo / `wrap_content` / `match_parent` |
| `anchor` + `position` | `FrameLayout` com `layout_gravity`/bias ou `Box` com `offset` |
| `radius` | `background` com `shape` / `RoundedCornerShape` |
| `border` | `stroke` do shape / `border` modifier |
| `padding`/`margin` | `setPadding` / `layout_margin` |
| `font`/`textStyle` | `TextStyle` do tema |
| `states.focused` | `StateListDrawable`/`interactionSource` + `focused` |
| `states.pressed` | `pressed`/`ripple` |
| `list` | `RecyclerView`/`LazyColumn` |
| `player` | Media3/ExoPlayer |
| escala 1920×1080 | escala uniforme (`min(w/1920, h/1080)`) |

## 15. Fixtures de conformidade

`tests/fixtures/` guarda pares `entrada.json` + `esperado.json` (caixas resolvidas). O motor JS e o
motor Kotlin precisam produzir o mesmo resultado; divergência quebra o build. Casos mínimos:
`fixed`, `wrap` de texto com quebra, `match` com padding/borda/margem, âncoras nos 9 pontos,
container com filhos, lista, estados e migração v3.
