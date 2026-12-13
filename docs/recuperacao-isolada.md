# Reconstrução isolada da Predict League

Referência de 13 de dezembro de 2026, baseada no catálogo da aplicação observado nessa data e no código 5bbb756. Este procedimento verifica a estrutura vazia e um conjunto de contratos da aplicação. Para recuperar utilizadores, históricos ou ficheiros é necessário um backup próprio dos dados.

## Porque existe esta referência

Os 36 ficheiros históricos pressupõem objetos anteriores ao primeiro ficheiro. A primeira verificação exige obter_classificacao(uuid). O registo remoto contém apenas cinco versões, 20261128174844, 20261128174911, 20261128181736, 20261128220856 e 20261201121603. Os corpos instalados de aplicar_calendario_liga_portugal e importar_jogos_selecionados usam aliases adicionais. Repetir os ficheiros antigos pode perder essa lógica e ativar agendamentos. Não executar db push, repair ou reset sobre uma instância existente.

## Ensaio a partir da raiz

Usar Node 24, sem ficheiro de ambiente. O processo cria PGlite em memória, sem URL de base de dados. A instalação de dependências é isolada e pode ser reutilizada. Com a dependência disponível, o ensaio funciona sem rede.

```bash
PL_TMP=$(mktemp -d)
npm install --prefix "$PL_TMP" --no-audit --no-fund --ignore-scripts @electric-sql/pglite@0.6.3
export PL_PGLITE_MODULE="$PL_TMP/node_modules/@electric-sql/pglite/dist/index.js"
node scripts/ensaio-recuperacao.mjs
node scripts/ensaio-recuperacao.mjs
```

1. O script cria papéis fictícios e simula apenas auth.users e auth.uid(). O ficheiro supabase/recovery/core.sql é a referência anterior à migração de 13 de dezembro. Fica fora do diretório de migrações e exige o sinal de isolamento definido pelo script.
2. A referência foi obtida com consultas SELECT dos catálogos de public e predict_competicao. Inclui colunas e valores predefinidos, restrições, índices, vistas, funções, triggers, políticas, RLS e concessões explícitas de tabelas, colunas e funções. Não contém linhas da aplicação. A criação permite referências futuras dentro das funções. Criar uma função não prova todos os percursos do seu corpo.
3. Esperam-se 24 tabelas com RLS, 7 vistas, 87 funções, 16 triggers e 22 políticas. O script aplica explicitamente apenas 20261213193000_idade_revisao.sql e corre ensaio.sql numa transação revertida. Em futuras revisões, acrescentar ao script cada migração posterior depois de rever os seus efeitos. Manter a referência imutável.
4. Confirmar saída zero e a mensagem de sucesso nas duas execuções. São testados os papéis, a recusa de leitura administrativa por participantes, um prognóstico válido, uma edição tardia recusada, uma proposta em espera, publicação administrativa, três pontos por exato e consulta da classificação. A fila usa uma subscrição fictícia, sem envio. Verifica-se reserva exclusiva, token inválido, nova tentativa após 429, rejeição de conclusão repetida e corte após três tentativas.
5. Se o ensaio falhar, descartar a instância, corrigir a dependência em ambiente isolado e repetir desde o início. Nunca usar os ficheiros de ensaio no editor SQL de uma aplicação ativa.

## Limites e futura recuperação integral

Ficam de fora as três funções de expedição externa solicitar_calendario_liga_portugal, solicitar_marcadores_calendario e solicitar_processamento_push, bem como Cron, Vault, Edge Functions, Auth real, Storage, publicações Realtime, dados iniciais e segredos. Atributos dos papéis, proprietários, permissões de esquema e privilégios por omissão do serviço gerido não são reproduzidos integralmente.

Antes de uma recuperação real, verificar a disponibilidade de backup consistente e o instante recuperável. Com autorização, restaurar numa réplica privada sem saída de rede. Comparar objetos, políticas e permissões efetivas, migrar dados e identidades a partir de cópias autorizadas, validar totais por época e recalcular pontos. Testar acessos com contas de ensaio e verificar ficheiros. Confirmar que transferências, avisos e resultados não se repetem. Só ligar integrações após aprovação, uma de cada vez. Manter a origem intacta para reversão até a aceitação. Nenhum ensaio atual mede o tempo ou a perda de dados de uma recuperação integral.

## Mudança separada de resultados

A migração nova acrescenta consultadoEm a cada proposta do contrato administrativo. Mantém o controlo de permissões e não muda resultados. Para reverter numa réplica, usar a definição anterior de obter_estado_recolha_marcadores da referência, preservando as permissões. Nunca executar o ficheiro completo para reverter uma função.
