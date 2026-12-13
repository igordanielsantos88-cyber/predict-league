# Estabilização técnica · 13 de dezembro de 2026

Estado de desenvolvimento. As correções estão isoladas em develop. Continuam a exigir validação em condições reais antes de chegar aos participantes.

## Referência e regresso ao estado anterior

- main 5bbb756. develop 426cb56 estava 72 commits atrás e zero à frente. Avanço sem force para 9a7fa51, descendente de main com publicação Git da Vercel desativada em develop. Manter a regra em futuras alterações. Não há migrações ou publicações automáticas envolvidas nos ensaios.
- 3b9f459 contém a reconstrução, os testes SQL e a alteração compatível do contrato de revisão. 7a33876 contém as mudanças no cliente e os testes de navegador. A última alteração inclui o consumidor push e testes. Para reversão no desenvolvimento, criar commits de reversão do mais recente até ao primeiro de funcionalidade, mantendo 9a7fa51. Nunca reescrever o histórico partilhado.
- [Reconstrução local e limites](recuperacao-isolada.md). Não aplicar as migrações antigas em lote. O contrato de revisão só mostra a idade ao administrador se a alteração SQL nova estiver presente.

## Comportamento verificado

| Indicador | Referência | Código revisto |
|---|---|---|
| Testes Node | 33/33 | 44/44 |
| Verificação estática | 14 avisos | 14 avisos e zero erros |
| JavaScript inicial gzip no build local | 140,57 kB | 141,01 kB |
| Lista após adiamento | 2 campos ainda ativos | 0 campos e mensagem de adiamento |
| Regressar ao ecrã | 0 consultas de jogos na prova anterior | 1 consulta para os três eventos agrupados |
| HTTP 503 ao ler o perfil | mostrava login | área privada bloqueada e recuperação automática |
| HTTP 401 no mesmo ensaio | — | apresenta login |
| Reconstrução vazia | primeira migração falhava | 2 execuções consecutivas do núcleo isolado |
| Push por invocação | até 5 em série | até 80 em grupos de 4, sem começar grupos após 20 s |

O ciclo real de 30 segundos no navegador móvel atualizou o horário com uma leitura da lista e manteve um rascunho. Também se testaram adiamento, reabertura, correção de marcador e retirada do resultado. A página inicial atualiza o resumo ao regressar e a cada minuto. Os resultados continuam a precisar de confirmação. Antes da confirmação, o participante vê o estado de espera a partir dos 90 minutos, sem exposição do marcador em análise. Os 15 minutos de alerta administrativo contam desde a consulta registada, não desde o apito final.

A sessão volta a tentar após 2, 4, 8, 16 e depois 30 segundos, ou quando regressa a ligação. Uma mudança de conta ou saída invalida respostas antigas. Não houve mudanças ao serviço de autenticação. Os testes usaram o backend fictício com Chromium, Playwright 1.58.2 e dimensões de iPhone 13. O WebKit não ficou disponível neste ambiente. O fluxo normal do repositório mantém WebKit para a validação móvel.

## Capacidade e falhas

Simulação com dez oportunidades de envio por item, uma por minuto, sem latência, sem recusas e sem custos externos. Comparação com o limite de cinco por ciclo do código anterior. Valores em entregas aceites pelo simulador.

| Entradas | Antes | Depois | Expiradas depois |
|---|---:|---:|---:|
| 16, 28, 16 e 12 em minutos sucessivos | 65 | 72 | 0 |
| 300 simultâneas | 50 | 300 | 0 |
| 600 simultâneas | 50 | 600 | 0 |
| 1 000 simultâneas | 50 | 800 | 200 |

Na ocorrência real, 48 de 72 foram aceites. A simulação anterior obteve 65 porque parte de uma fila vazia e do limite teórico. A taxa observada de quatro por minuto continua a precisar de medição com o serviço instalado. Com 600 entradas e atraso simulado de 1 segundo por grupo, foram processadas 600. Com 2 segundos, 370. O limite de 20 segundos controla o início de grupos. Um pedido já iniciado pode terminar depois.

A primeira reserva é individual para evitar quatro consultas quando a fila está vazia. O banco bloqueia a reserva e valida o token. O processo verifica identificadores repetidos e aguarda todos os envios em curso. Uma recusa 429 sem prazo ou com prazo até um minuto volta à fila segundo o contrato SQL, no máximo três tentativas e dentro da validade. Um prazo superior ou ilegível fica registado como falha, sem repetir antes da hora. Falhas de transporte e erros 5xx ficam incertos, pois o fornecedor pode já ter aceite a mensagem. Não há garantia de entrega exatamente uma vez ao dispositivo. Os contadores de repetição do consumidor contam pedidos de reagendamento, sujeitos ao limite final da base.

## Repetir testes

Usar uma cópia local sem ficheiros de ambiente, Node 24, sem credenciais. Para o navegador seguir o fluxo de validação existente com endereço 127.0.0.1 e chave fictícia.

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run lint
VITE_SUPABASE_URL=http://127.0.0.1:4173 VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_ficticio_sem_validade npm run build
PL_PLAYWRIGHT_MODULE="$PL_BROWSER/node_modules/playwright/index.mjs" node scripts/validar-navegador.mjs
```

Para testar o consumidor completo usar Deno 2.9.9 e uma cópia isolada das pastas scripts/isolado e supabase/functions/processar-push com a mesma hierarquia. Instalar as dependências numa pasta temporária que contenha só essa cópia. O teste simula as reservas e o fornecedor e usa chaves descartáveis. Não conceder acesso à rede ao processo de teste.

```bash
npm install --ignore-scripts --no-audit --no-fund @supabase/supabase-js@2.119.0 web-push@3.6.7 @types/node@26.6.12 @types/web-push@3.6.4
deno check --cached-only --node-modules-dir=manual --no-lock scripts/isolado/ensaio-push.ts
deno run --cached-only --node-modules-dir=manual --no-lock --allow-read --allow-env scripts/isolado/ensaio-push.ts
```

Resultado local do consumidor completo com geração de pedidos cifrados e transporte simulado, 72 aceitações, uma recusa 429 reagendada, um timeout incerto, sem envio repetido.

## Antes de disponibilizar

1. Confirmar a versão instalada do consumidor, limites de utilização e custos. Num ambiente de ensaio separado medir duração dos grupos, idade da fila, expirados sem tentativa, recusas e duplicados. Se os tempos se aproximarem de dois segundos, testar agrupamento de avisos de jornada antes de aumentar volume.
2. Validar Safari e PWA em iPhone físico, incluindo suspensão, rede intermitente, regresso e edição de rascunhos. Confirmar receção push com dispositivos autorizados. Medir a carga adicional das consultas de jogos e jornadas.
3. Provar recuperação de um backup completo em ambiente privado com Auth e integrações desativadas durante o restauro. Manter a confirmação administrativa.
4. Apenas mediante autorização separada, integrar em main, executar a alteração SQL pontual e publicar cliente e função. Se houver regressão, voltar às versões anteriores do cliente e consumidor. A mudança SQL é aditiva e o cliente anterior ignora o campo adicional. Não ativar uma segunda liga antes de existir um seletor e testes de isolamento.
