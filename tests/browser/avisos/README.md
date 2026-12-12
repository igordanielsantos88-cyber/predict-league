# Verificação integrada dos Avisos Matchday

Executar a partir da raiz do projeto, depois de compilar a aplicação com a origem
fictícia `http://127.0.0.1:4173` e as variáveis fictícias já usadas no CI:

```sh
PL_PLAYWRIGHT_MODULE=/caminho/para/playwright/index.mjs node tests/browser/avisos/executar.mjs
```

O módulo deve exportar `chromium`, `webkit` e `devices`. O runner inicia o preview
do build completo em `127.0.0.1:4173`, recusa reutilizar uma porta ocupada e encerra
o servidor no fim. Todos os pedidos da aplicação são confinados à origem local;
Auth, dados e mutações são fictícios. Não há Supabase, push ou jogadores reais.

## Cobertura

- Duas retificações do mesmo jogo permanecem individuais; resultados ordinários
  da mesma jornada mantêm a agrupação e o aviso original.
- Filtros Todas/Por ler/Retificações, incluindo correções já lidas.
- Marcação individual, marcação em lote e desfazer apenas desse lote.
- Falhas de leitura e marcação; recuperação sem alterar o estado indevidamente.
- Links reais para jogo e jornada; fallback de RPC, destinos indisponíveis e
  identificadores inválidos não geram ligações perigosas.
- Logout remove o centro de notificações.
- Chromium em 1440, 390 e 320 px e WebKit com iPhone emulado: sem overflow,
  alvos visíveis de pelo menos 44 px, teclado/foco e contraste dos textos novos
  contra os dois fundos do gradiente e do filtro selecionado.

O teste não é uma auditoria integral de acessibilidade e não substitui Safari num
iPhone físico. O backend fictício confirma o contrato da interface, não executa
as funções SQL reais. Os testes SQL de retificações têm evidência separada.

O resultado e capturas ficam em `test-results/avisos`; para outro diretório,
definir `PL_AVISOS_OUTPUT`. O comando falha se algum cenário falhar.
