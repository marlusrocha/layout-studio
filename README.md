# Layout Studio 3

Editor visual Web para criação de layouts Android/TV a partir do celular.

## Estado atual
A v3 foi reconstruída sobre uma árvore limpa para eliminar o acoplamento do editor legado. O histórico antigo continua disponível no Git.

A próxima fase está planejada como **v3.1 — base confiável primeiro**:
- medidas reais (`fixed`, `wrap`, `match`, com mínimo/máximo), sem padding fantasma;
- guias ancoradas em 9 pontos, com cotas, e **sem a régua fixa**;
- tipografia por estilos (Título 1–6, Corpo, Legenda);
- paleta circular de cores com validação de hex/nome e padrões editáveis;
- estados/efeitos, componentes prontos e listas, imagem e vídeo;
- app Android TV em Kotlin + Compose TV lendo o mesmo JSON (renderizador em runtime).

> Situação do CI: o commit `69906bf` está com `Static validation` vermelho por uma regressão de
> `autoW/autoH` no projeto de exemplo. A Etapa 1 começa corrigindo isso.

Documentos:
- [`docs/DEVCONTEXT.md`](docs/DEVCONTEXT.md) — memória técnica viva;
- [`docs/PROPOSTA_V3.1.md`](docs/PROPOSTA_V3.1.md) — requisitos, decisões e etapas;
- [`docs/CONTRATO_LAYOUT.md`](docs/CONTRATO_LAYOUT.md) — modelo de dados e mapeamento Android;
- [`AGENTS.md`](AGENTS.md) — regras de manutenção.

## Executar
É um site estático. Abra `index.html` por um servidor HTTP.

Exemplo:
```bash
python3 -m http.server 8080
```

Acesse `http://localhost:8080`.

## Validação
```bash
node --check assets/app.js
node tests/smoke.mjs
```

O teste funcional de navegador (`tests/mobile.mjs`) roda no GitHub Actions com Chrome. Localmente,
é necessário Node.js e Chrome instalados.

Consulte `AGENTS.md` e `docs/DEVCONTEXT.md` antes de alterar o projeto.
