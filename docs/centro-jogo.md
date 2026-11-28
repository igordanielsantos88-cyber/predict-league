# Fase 3 — Centro de Jogo 2.0

A ficha expandida dos jogos da época ativa apresenta, após o fecho autorizado:
- distribuição de prognósticos por vitória/empate/derrota e marcadores mais escolhidos (não são probabilidades nem odds);
- lista de jogadores e marcadores com filtros e destaque do próprio;
- simulador de classificação para marcadores inteiros de 0 a 99. Usa 3/1/0 pontos (6/2/0 bónus), segundo a vista oficial. Em jogos terminados subtrai o resultado já contabilizado antes de simular a alternativa. Empates por pontos/exatos partilham posição no simulador; a ordenação oficial pode usar o nome como desempate.
- destaques após resultado oficial: exatos, tendências, falhas, pontos distribuídos, melhor pontuação (partilhada em empate, sem pontos/troféus extra);
- acesso ao chat do próprio jogo e regresso à ficha. O chat reutiliza a RPC e as permissões existentes.

## Segurança
Sem migração nem novas permissões. Antes de consultar previsões de terceiros, verifica a ficha do jogo e a resposta não nula de obter_palpite_da_liga (servidor valida fecho e inscrição aprovada). RLS também protege leitura de predictions. A classificação ativa limita os participantes atuais aprovados por UUID, evitando confusão por nomes iguais. Confirma jogo e agregado novamente antes de renderizar; inconsistências, erros e mudança de estado ocultam os dados. Atualização manual, a cada 45 segundos com página visível e no regresso à página. Não há marcador em direto nem garantia de snapshot transacional entre RPCs; a classificação simulada é indicativa, não altera dados.
Apenas jogos da época ativa estão contemplados. A leitura de dados e a simulação não alteram a base. Enviar mensagens no chat da preview escreve na competição real.
Testes unitários e browser com backend fictício verificam regras, bónus, resultado alternativo, ausência de duplicação de pontos, autorização de leitura e chat. Não publicar sem validação do utilizador.
