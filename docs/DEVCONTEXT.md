# DevContext — Layout Studio v3

Atualizado: 2026-12-17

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
