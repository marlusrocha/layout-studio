# Proposta v3.1 — base confiável, depois recursos

Atualizado: 2026-12-18
Status: aprovada. Etapas 1–3 publicadas em `main` (PRs #2, #3 e #7); ajustes mobile v3.1.5/v3.1.6
(sem fullscreen — barras do sistema visíveis). Etapas 4–7 pendentes.

## 1. Objetivo do produto

```
[1] Editor web no celular  →  JSON canônico
[2] Intermediário          →  traduz o JSON para o Android
[3] App na Android TV      →  reproduz o layout (e depois recebe atualizações)
```

O valor principal está no intermediário. Decisão: **renderizador em runtime** no app Android
(Kotlin + Compose TV), lendo o mesmo JSON — sem geração de XML/Java nesta fase. A paridade entre
editor e TV é garantida por fixtures de conformidade (JSON + caixas esperadas).

## 2. Requisitos cobertos

| # | Requisito | Etapa |
|---|---|---|
| 1 | Editor → JSON → app na TV | 1–6 |
| 2 | Largura fixa, preencher total, relativo ao pai | 1 |
| 3 | Altura automática ou fixa | 1 |
| 4 | Mínimo/máximo de tamanho | 1 |
| 5 | Alinhamento em relação ao pai | 1 |
| 6 | Cor, transparência e alinhamento interno | 2 |
| 7 | Guias ancoradas em 9 pontos, sem régua fixa | 1 |
| 8 | Tamanho real, sem padding fantasma | 1 |
| 9 | Texto grande em espaço pequeno (cortar, reticências, reduzir, rolar) | 1–2 |
| 10 | Efeitos em elementos e textos | 3 |
| 11 | Estados: normal, foco, pressionado, selecionado, desabilitado | 3 |
| 12 | Botões com todas as configurações | 3 |
| 13 | Checkbox e radio | 3 |
| 14 | Componentes prontos e listas editáveis | 4 |
| 15 | Imagem do celular ou por link | 5 |
| 16 | Vídeo por link/asset, com player | 5 |
| 17 | Nenhum texto fora do botão ou desalinhado | todas |
| 18 | Interface mobile-first, sem barras desnecessárias | 1–3 |
| 19 | Intermediário JSON → Android TV | 6 |
| 20 | Sincronização em tempo real | 7 |
| 21 | Paleta circular de cores com hex/nome validado | 2 |
| 22 | Paleta pequena de padrões editáveis | 2 |
| 23 | Tipografia com Título 1–6 (prioritária) e tamanho livre | 2 |

## 3. Decisões

- **Régua removida**: sai a faixa fixa de medição e o botão "Réguas"; ficam as guias ancoradas com
  cotas em tempo real.
- **Tipografia**: tema com Título 1–6, Corpo e Legenda; o elemento referencia o estilo e pode
  sobrescrever detalhes; alterar o tema atualiza todos os usos. Tamanho avulso continua disponível.
- **Cores**: roda cromática (matiz/saturação) com luminosidade e alfa; campo para hex/rgb/hsl/nome
  CSS com validação e prévia; paleta pequena de padrões editáveis e recentes; opção transparente.
- **Mídia**: URL + assets exportados; arquivo local do celular serve só para prévia e o editor
  avisa quando ele não estará disponível na TV.
- **Fontes e ícones**: empacotados localmente, sem dependência do Google Fonts.

## 4. Etapas

1. **Medidas reais + guias ancoradas**: modos `fixed/wrap/match`, min/max, caixa única, medição
   fiel com fontes locais, guias em SVG e remoção da régua.
2. **Tipografia e cores**: Título 1–6 + tema editável; paleta circular, hex/nome validado e
   padrões editáveis. *(Implementado na branch `feat/v3.1-etapa2`: painel Tema com os oito
   estilos, vínculo `textStyle` no nó com sobrescritas, roda cromática com alfa/entrada validada,
   paleta do tema e recentes; além da correção dos botões `−`/`+` e da aba Alinhar compacta.)*
3. **Estados e efeitos**: botão, checkbox e radio com estados e transições. *(Implementado na
   branch `feat/v3.1-etapa3`: tipos `checkbox`/`radio` (mark, grupo), `states` normalizado com
   prévia no palco por estado, `transition`, base de efeitos com sombra e `scale` por estado;
   ver `docs/DEVCONTEXT.md`.)*
4. **Componentes e listas**: lista de canais, EPG, card, menu; dados estáticos editáveis.
5. **Mídia**: imagem/vídeo por URL e asset; player real na prévia.
6. **App Android TV**: renderizador runtime em Kotlin + Compose TV + fixtures de conformidade.
7. **Sincronização**: revisão monotônica + WebSocket; edição no celular reflete na TV.

Cada etapa termina com validação verde antes de publicar.

## 5. Fora de escopo nesta fase

Seleção múltipla, agrupar/desagrupar, gradientes, guias inteligentes entre elementos, múltiplos
projetos, PWA e exportador de código Android (XML/Compose).

## 6. Ferramentas

| Ferramenta | Papel |
|---|---|
| HTML/CSS/JS | editor estático, sem build |
| Node.js | testes automatizados do editor (a instalar) |
| Python 3.14 | validação de fixtures e scripts |
| Java 21 + Gradle 9.9.3 + SDK Android | app da TV (Kotlin + Compose) |

## 7. Documentos relacionados

- `docs/DEVCONTEXT.md`: memória técnica viva.
- `docs/CONTRATO_LAYOUT.md`: modelo de dados v3.1 e mapeamento Android.
- `AGENTS.md`: regras de manutenção.
