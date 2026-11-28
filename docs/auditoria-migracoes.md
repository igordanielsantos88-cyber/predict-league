# Auditoria de migrações e validação de dados — 28/11/2026

**Projeto:** Predict (`lipnsydupzsjdgwhpmgl`).
**Referência analisada:** `a2cf7db4cdf90aa7f1cfff0d2736139a7398c588`.
**Método:** consultas de leitura ao catálogo PostgreSQL, inspeção dos 33 ficheiros SQL do diretório de migrações, comparação dos nomes de objetos detetados e corpos de funções normalizados por espaços/brancos. Não se alterou o histórico remoto nem se reaplicou SQL.

## Situação

- 33 ficheiros de migração no GitHub; 2 versões no histórico do Supabase: `20261128174844` e `20261128174911`. Essas duas versões correspondem ao SQL efetivamente registado.
- Nos ficheiros anteriores, a análise de padrões de criação não encontrou funções, tabelas, índices, colunas, políticas ou triggers detetados que estivessem ausentes no catálogo atual. Isto **não** é uma prova de equivalência integral do esquema ou da execução histórica. A comparação por padrões não verifica todos os ALTER, privilégios, constraints, efeitos de dados ou dependências.
- Muitos corpos antigos foram substituídos por revisões posteriores, por exemplo `dados_envio_push`, `guardar_emblemas_calendario`, `check_prediction_rules`, `obter_palpite_da_liga` e `solicitar_marcadores_calendario`.
- As versões instaladas de duas funções diferem mesmo da última definição estática detetada: `aplicar_calendario_liga_portugal` (20261127127000) e `importar_jogos_selecionados` (20261127131000). A versão real utiliza `corresponde_equipa_calendario` e a importação memoriza aliases com `memorizar_alias_calendario`. Essas melhorias não estão representadas nas definições estáticas antigas. Preservámos a captura dos quatro corpos e respetivos ACLs em [supabase/reconciliation/2026-11-28_calendar_functions.sql.txt](../supabase/reconciliation/2026-11-28_calendar_functions.sql.txt). **A captura não é uma migração, não deve ser executada automaticamente.**
- Foram identificadas operações de dados/configuração ou agendamento em 20261116190000, 20261116193000, 20261127127000, 20261127135000, 20261127136000 e 20261127140000. Não é seguro reaplicar indiscriminadamente. A lista é indicativa, não uma classificação exaustiva.

## Consistência verificada

| Verificação | Resultado observado |
| --- | ---: |
| Prognósticos analisados | 454 |
| Prognósticos pontuados | 341 |
| Pontuados em jogos bónus | 70 |
| Divergências de pontos/exatos | 0 |
| Pontos prematuros | 0 |
| Jogos com época ou jornada incoerente | 0 |
| Resultados oficiais inválidos | 0 |
| Competições ativas sem exatamente uma época ativa | 0 |
| Prognósticos duplicados | 0 |
| Prognósticos sem inscrição atual | 0 |
| Inscrições validadas nos contratos de leitura | 12 |

A pontuação foi recalculada independentemente (3 pontos pelo exato, 1 pela tendência, bónus a dobrar) e comparada com a vista e as funções de classificação e estatísticas. A transação READ ONLY também verificou o formato/funcionamento de desempenho, resumo da última jornada concluída, duelo, conquistas nas épocas oficiais e diagnóstico administrativo, simulando o papel authenticated para os membros relevantes. Nenhuma identidade ou token foi devolvido. Script repetível: [validar_dados_reais.sql](../tests/sql/validar_dados_reais.sql).

## Decisão de reconciliação

Não executar `supabase db push` nem `migration repair` sobre as versões antigas neste momento. Não existe ainda um baseline completo verificável: as migrações pressupõem objetos anteriores e a prova de existência atual não comprova cada efeito histórico. Para fechar essa dívida técnica:

1. Criar uma cópia estrutural sem dados pessoais e sem segredos num ambiente isolado; nunca ativar cron/integrações externas nesse ambiente.
2. Capturar schema, grants, dependências e configuração de serviços num processo de baseline revisado. Incluir as definições reais mais recentes das funções acima.
3. Reproduzir o baseline e as migrações seguintes numa base descartável, validando todas as dependências, invariantes e testes de acesso.
4. Apenas depois de verificar backups e equivalência, reconciliar o histórico remoto. Não apagar ou editar as migrações existentes para mascarar o desvio.

A renovação visual é independente dessa reconciliação: as duas correções SQL que necessita já estão aplicadas. O merge não deve executar migrações antigas; exige validação física da interface e autorização do responsável. Ainda não foram testados todos os fluxos de escrita administrativos, Auth real, Realtime ou entrega real de push em ambiente separado.
