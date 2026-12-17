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
- `docs/DEVCONTEXT.md`: memória técnica viva.

## Contrato de layout
- Resolução lógica fixa: 1920×1080.
- Coordenadas absolutas relativas ao pai.
- Filhos de containers usam X/Y relativos ao container.
- Escala visual do navegador não altera os valores lógicos salvos.
- Formato canônico: `layout-studio/v3`.
- JSON deve permanecer utilizável por futuro renderizador Android.

## Regras de UX
- Prioridade para celular.
- Controles compactos.
- Botões − / valor / + devem aceitar toque contínuo.
- Não bloquear seleção/rolagem de inputs.
- Evitar pop-ups que cubram o desenho.
- O modo prévia não deve exibir contornos ou controles do editor.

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
- executar `node tests/smoke.mjs`;
- servir os arquivos por HTTP local e verificar respostas principais.
