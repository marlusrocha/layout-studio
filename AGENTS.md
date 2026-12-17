# AGENTS.md — Layout Studio

## Protocolo obrigatório
1. Ler este arquivo e `docs/DEVCONTEXT.md` antes de alterar código.
2. Preservar funcionalidades existentes e atualizar a memória técnica no mesmo conjunto de mudanças.
3. Não reintroduzir o editor legado monolítico.
4. Validar JavaScript, smoke tests e publicação estática pelo GitHub Actions antes de declarar a alteração concluída.
5. Mudanças de cache/PWA exigem justificativa explícita no DevContext.

## Arquitetura
- `index.html`: estrutura sem lógica de negócio.
- `assets/styles.css`: layout responsivo e estados visuais.
- `assets/app.js`: estado do editor, renderização, interação e exportação.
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
- Formato canônico gravado hoje: `layout-studio/v3`.
- Alvo da migração: `layout-studio/v3.1` (ver `docs/CONTRATO_LAYOUT.md`); não gravar v3.1 antes da migração ser implementada.
- v3.1: tamanho por eixo (`fixed`, `wrap`, `match`, com `min/max`), âncora de 9 pontos + `position`, `index` inteiro por irmão, cores `#rrggbbaa`.
- Regra de caixa única: filho parte de borda + padding + margem; área útil do pai desconta borda e padding.
- `wrap` deve abraçar o conteúdo real, sem padding fantasma.
- JSON deve permanecer utilizável pelo renderizador Android (Kotlin + Compose TV).

## Regras de UX
- Prioridade para celular.
- Controles compactos.
- Botões − / valor / + devem aceitar toque contínuo.
- Não bloquear seleção/rolagem de inputs.
- Evitar pop-ups que cubram o desenho.
- O modo prévia não deve exibir contornos ou controles do editor.
- Não reintroduzir a régua fixa: as guias são ancoradas no elemento (9 pontos) e mostram cotas.
- Guias e controles de seleção devem manter espessura/tamanho na tela em qualquer zoom.
- Textos não podem estourar nem ficar desalinhados; container em `wrap` não pode ter folga indevida.
- Tipografia por estilos (Título 1–6, Corpo, Legenda) é o caminho principal; tamanho avulso é opção secundária.
- Paleta de cores: roda circular pequena, campo hex/nome validado e padrões editáveis.
- Prévia em paisagem e retorno ao editor em retrato; sair do fullscreen deve sair da prévia.

## Compatibilidade
Alvos primários:
- Android/Chrome/Brave atuais.
- Uso em orientação vertical para edição.
- Prévia horizontal 16:9.
- Futuro exibidor Android TV/TV Stick pela rede local.

## Cache/PWA
A v3 começa deliberadamente sem service worker. O editor legado teve regressões de cache e versões antigas persistentes. PWA só deve voltar quando houver estratégia testada de atualização e invalidação.

## Validação
O workflow `Static validation` deve:
- executar `node --check assets/app.js`;
- executar `node tests/smoke.mjs` (inclui `tests/mobile.mjs` no CI);
- servir os arquivos por HTTP local e verificar respostas principais;
- executar os testes de unidade do motor de layout quando existirem.

Publicação (GitHub Pages) só depois de validação verde. Se o CI estiver vermelho, a prioridade é corrigir a regressão, não adicionar funcionalidade.

Testes locais exigem Node.js (`pkg install nodejs` no Termux); sem ele, valide manualmente no celular e registre a limitação no DevContext.
