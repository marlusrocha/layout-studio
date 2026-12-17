# Layout Studio 3

Editor visual Web para criação de layouts Android/TV a partir do celular.

## Estado atual
A v3 foi reconstruída sobre uma árvore limpa para eliminar o acoplamento do editor legado. O histórico antigo continua disponível no Git.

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

Consulte `AGENTS.md` e `docs/DEVCONTEXT.md` antes de alterar o projeto.
