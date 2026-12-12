# Recuperação concorrente

Esta fixture usa os componentes reais RecuperacaoAcesso.jsx e controloRecuperacao.js. Durante o bundle isolado, o import de supabase é substituído pelo adaptador auth-controlado.mjs. A aplicação não recebe hooks de teste.

## Executar

Na raiz do repositório, com as dependências do projeto e Chromium do Playwright já disponíveis:

    PL_PLAYWRIGHT_MODULE=/caminho/para/playwright/index.mjs node scripts/validar-recuperacao-concorrente.mjs

PL_PLAYWRIGHT_MODULE usa o mesmo contrato de scripts/validar-navegador.mjs: um módulo que exporta chromium. Não são instaladas dependências adicionais. O comando devolve código diferente de zero se algum caso falhar.

O servidor escuta apenas em 127.0.0.1, numa porta livre escolhida pelo sistema. Todos os pedidos do navegador para outras origens são bloqueados e fazem o teste falhar. Bundle, cache e ícone são criados numa pasta temporária e removidos no fim; o navegador e o servidor também são fechados.

## Cinco casos de regressão

Cada caso mantém o primeiro pedido de uma recuperação A pendente, emite uma recuperação B para o mesmo ID de utilizador, preenche B com valores distintos e resolve o pedido antigo:

1. getUser devolve sucesso.
2. updateUser devolve sucesso, emitindo USER_UPDATED antes da resposta.
3. getUser rejeita a promessa.
4. updateUser rejeita a promessa.
5. updateUser devolve erro de aplicação.

B deve manter o formulário, os valores, o marcador e a possibilidade de submeter, sem receber mensagens antigas. O teste submete depois B e exige sucesso, a chamada de atualização esperada e o consumo do marcador.

Erros JavaScript, mensagens de erro da consola e pedidos externos não são ignorados. A instrumentação existe apenas nesta fixture e não modifica fixtures ou asserções de outros testes.
