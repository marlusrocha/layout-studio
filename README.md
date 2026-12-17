# Layout Studio 3.1

Editor visual Web mobile-first para criação de layouts Android/TV a partir do celular.
Pipeline: editor → JSON canônico → intermediário (renderizador em runtime) → app Android TV.

## Estado atual
A **Etapa 1 da v3.1** está implementada na branch `feat/v3.1-etapa1` (em validação no CI antes da
publicação):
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
- prévia limpa sem controles do editor; sair do fullscreen encerra a prévia.

O CI do commit `69906bf` (v3) estava vermelho por regressão de `autoW/autoH`; a Etapa 1 substitui
esse mecanismo pelos modos `wrap`/`match` e corrige os testes.

Próximas etapas da v3.1 (ver `docs/PROPOSTA_V3.1.md`): tipografia Título 1–6 + paleta circular,
estados/efeitos, componentes/listas, imagem/vídeo, app Android TV + fixtures, sincronização.

Documentos:
- [`docs/DEVCONTEXT.md`](docs/DEVCONTEXT.md) — memória técnica viva;
- [`docs/PROPOSTA_V3.1.md`](docs/PROPOSTA_V3.1.md) — requisitos, decisões e etapas;
- [`docs/CONTRATO_LAYOUT.md`](docs/CONTRATO_LAYOUT.md) — modelo de dados e mapeamento Android;
- [`AGENTS.md`](AGENTS.md) — regras de manutenção.

## Executar
É um site estático (sem build e sem service worker). Abra `index.html` por um servidor HTTP.

```bash
python3 -m http.server 8080
```

Acesse `http://localhost:8080`.

## Validação
```bash
for f in assets/app.js assets/js/*.js tests/*.mjs; do node --check "$f"; done
node tests/layout.test.mjs
node tests/smoke.mjs
```

O teste funcional de navegador (`tests/mobile.mjs`) roda no GitHub Actions com Chrome. Localmente,
é necessário Node.js e Chrome instalados.

Consulte `AGENTS.md` e `docs/DEVCONTEXT.md` antes de alterar o projeto.
