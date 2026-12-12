# Predict League 3.0 — Matchday

## Objetivo e estado

Direção visual escolhida por Igor em 12 de dezembro de 2026 para preparar a atualização após o fim da época atual. Esta alteração integra o desenho no código existente de Início, Jogos, Classificação e Avisos. A validação identificou também uma falha anterior na recuperação da palavra-passe em WebKit, corrigida nesta branch. A publicação continua dependente de validação e aprovação.

A base é a versão `5bbb75648a59dc25ab68155e6ee3a165c4706775` da `main`. A branch de trabalho é `design/matchday-3.0`; a antiga `develop` não foi usada como base porque lhe faltam alterações já presentes na aplicação.

## Decisões visuais

- Azul escuro e verde vivo, com azul claro para distinguir o resultado oficial. Os tokens antigos de destaque mantêm aliases para as restantes áreas.
- Início: o jogo principal aparece antes do acesso ao perfil; posição e pontos formam uma faixa única; calendário e resumo usam separadores em vez de várias molduras.
- Jogos: os campos de golos, a ação de guardar e o estado do palpite têm maior destaque. Resultado oficial, palpite e pontos ganhos têm rótulos separados.
- Classificação: a posição pessoal e a tabela surgem antes do pódio. Os filtros Geral, Jornadas concluídas, Por jornada e Forma continuam disponíveis, assim como os perfis e o resumo de jornada.
- A navegação mantém Início, Jogos, Classificação, Avisos e Mais. As restantes áreas continuam acessíveis.
- A cor de fundo e a cor do navegador/PWA acompanham o novo tema. Os ícones existentes não foram redesenhados nesta fase.

O tema preserva regras de pontuação, rascunhos, prazos e dependências. A continuação descrita abaixo acrescenta avisos de retificação e a respetiva referência ao histórico, mantendo os contratos de autenticação e leitura existentes.

## Correção da recuperação de acesso

O teste original falhava em WebKit à espera do formulário de nova palavra-passe, tanto na base `5bbb756` como no primeiro commit Matchday. A instrumentação da base confirmou que `PASSWORD_RECOVERY` chegava antes de o efeito React subscrever os eventos. A ligação era válida, mas o componente acabava por apresentá-la como expirada.

O observador é agora criado imediatamente após o cliente Supabase e conserva apenas um marcador transitório com o ID da conta. O componente subscreve e relê esse marcador, cobrindo o intervalo entre render e efeito. Uma sessão normal ou um parâmetro URL não criam o marcador. Saída/mudança de conta invalidam-no; a confirmação continua a exigir `getUser`, e o sucesso consome o marcador.

Uma resposta antiga de `getUser` ou `updateUser` também já não pode substituir o formulário, erro ou sucesso de uma recuperação posterior. O marcador é novamente verificado depois de cada operação assíncrona.

O teste de navegação passou a esperar pelo resumo e pela última jornada visíveis antes de abrir deliberadamente a confirmação sem token. Antes disso, navegava logo que o título aparecia, enquanto os efeitos do documento anterior ainda iniciavam pedidos. Não foram removidas assertions, filtrados erros, acrescentadas esperas fixas ou alteradas regras CORS. O comportamento observado é compatível com a classificação de pedidos durante substituição de documento descrita em [Playwright #43120](https://github.com/microsoft/playwright/issues/43120).

## Verificação inicial do tema e recuperação

- `npm test`: 40 testes aprovados — os 33 anteriores e sete regressões do controlo da recuperação.
- `npm run lint`: sem erros; mantém os 14 avisos já existentes na base.
- Compilação Vite: aprovada, com origem exclusivamente local e chave fictícia.
- `git diff --check`: sem erros de whitespace.
- Navegador em desktop/Chromium e iPhone emulado/WebKit: recuperação de acesso, login, gravação de prognóstico, centro de jogo, classificação, Forma, perfis, desafios, distinções, avisos, preferências, chat, sessão e administração aprovados. A conta pendente continuou impedida de entrar no caso executado em desktop.
- Responsividade: Início, Jogos e Classificação aprovados em 1440, 390 e 320 px (nove combinações), sem deslocamento horizontal, elementos fora da largura, erros JavaScript não tratados ou pedidos inesperados.
- Nas três larguras também passaram o login, a gravação fictícia de um prognóstico 1–0, o progresso 1 de 1 e a abertura de Forma.
- `scripts/validar-recuperacao-concorrente.mjs`: cinco casos com o componente e controlador reais, mantendo um pedido antigo pendente enquanto chega uma nova recuperação da mesma conta. Foram observados a falhar antes dos guards e a passar depois; a recuperação nova consegue concluir em todos. O script integra o job de navegador do CI.

### Navegadores e limites da evidência

O primeiro ambiente local não conseguia iniciar WebKit por falta de bibliotecas. As dependências necessárias foram depois extraídas num prefixo temporário, sem instalação global. Foi então possível reproduzir a falha da recuperação na base e verificar a correção.

Os ensaios locais usam Playwright 1.58.2, Chromium 143.0.7499.0 e WebKit 26.0 original desse Playwright. Um adaptador seleciona o executável Chromium de uma pasta isolada; o Chromium do CI é diferente. A emulação WebKit não substitui o teste no Safari do iPhone físico.

Os testes de navegador usam o backend fictício existente em `scripts/backendFicticio.mjs`. Os contextos bloqueiam service workers; pedidos HTTP externos são abortados e WebSockets não são ligados a servidores. A compilação de teste usa `VITE_SUPABASE_URL=http://127.0.0.1:4173` e `VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_ficticio_sem_validade`.

## Referência SQL e prova de recálculo

Em 12 de dezembro foram obtidas, por consultas exclusivamente aos catálogos da Supabase, as definições autênticas de `prediction_scores`, das três classificações, do painel, dos triggers de resultado/bónus e das dependências necessárias. Não foram lidos dados de jogadores nem executadas migrações ou funções de negócio remotas.

A captura privada permitiu executar **88 verificações** em PostgreSQL 17.12 descartável (referência remota 17.11). As escritas de resultado/correção usaram `authenticated`, administrador fictício, RLS capturada e os triggers originais ativos. Foram confirmados 3/1/0, bónus 6/2/0, correção de 2–1 para 0–1, repetição sem pontos duplicados, classificações geral/por jornada/acumulada, painel, desempates e recusas de bónus/resultado inválidos. As 12 funções instaladas, a vista e os dois triggers foram comparados com a captura.

Esta prova inicial não abrange Auth real, notificações, push, auditoria, histórico de correções ou Realtime. A collation local é `C` e os nomes de desempate são ASCII. O relatório privado e o pacote de referência incluem origem, hashes, SQL, harness e saídas. As definições continuam fora deste repositório e os 88 casos ainda não fazem parte do CI; os testes SQL atuais do CI têm outro âmbito.

## Retificações e centro de avisos

Uma correção de resultado já ficava no histórico administrativo, mas não criava um aviso para os participantes. A migração `20261212224000_avisos_retificacao_resultado.sql` acrescenta um aviso por evento e membro aprovado da competição, preservando o aviso original. Repetir o mesmo marcador não cria novo evento; uma mudança posterior, incluindo o regresso legítimo a um marcador anterior, cria outro aviso.

O aviso apresenta marcador anterior/novo, prognóstico e pontos anteriores/recalculados. Os pontos novos são lidos da vista de pontuação. A fotografia anterior usa a regra 3/1/0, com bónus 2×, validada na referência desta versão; uma mudança futura dessa regra exige rever este cálculo histórico. Quem não fez prognóstico recebe essa indicação. A referência ao evento e o índice único por evento/destinatário impedem duplicação do mesmo aviso.

O centro de avisos passa a ter o filtro **Retificações**, além de Todas e Por ler. As retificações são entradas individuais, com destaque azul e contexto histórico; os restantes avisos continuam agrupados por jornada. As ligações a jogo/jornada usam os destinos autorizados pelo servidor. Mantêm-se marcação individual, marcação de todos, desfazer, atualização e invalidação da sessão. O filtro cobre apenas os últimos 50 avisos carregados.

### Verificação da integração

- 52 testes unitários aprovados: 40 anteriores e 12 das funções de apresentação dos avisos.
- Lint sem erros e com os 14 avisos herdados; build completo React 19/Vite aprovado com origem local e chave fictícia.
- A suite geral de navegador passou em Chromium desktop e WebKit/iPhone emulado, incluindo notificações, preferências e sessão.
- O teste focal `tests/browser/avisos/executar.mjs` usa a aplicação completa e o backend fictício. Cobre retificações separadas, agrupamento dos resultados, filtros, teclado/foco, leitura/desfazer, falhas de servidor, destinos, saída da conta, áreas táteis e largura. Executa Chromium a 1440/390/320 px e WebKit/iPhone emulado. Integra agora o job de navegador do CI.
- PostgreSQL 17.12 descartável: **127 asserções aprovadas**, 88 de pontuação e 39 de avisos. A regressão foi observada antes da migração (zero avisos onde eram esperados dois) e passou depois. Casos adicionais incluem bónus 2→6→0, membro sem prognóstico, permissões e destinos de outro utilizador, conta pendente, inscrição removida, época concluída, competição inativa e rollback completo quando falha a inserção de um aviso.
- A migração exata foi repetida numa nova base local na revisão final. A segunda aplicação na mesma base é recusada por coluna existente e reverte a transação sem alterar o esquema; a execução normal deve passar uma vez pelo registo de migrações.

### Limites da integração

O SQL depende do histórico e dos objetos de pontuação já existentes. O preflight recusa a aplicação se faltarem dependências; não resolve o baseline histórico incompleto do projeto. Não há preenchimento retroativo de avisos. Cinco funções da fixture de notificações foram reutilizadas exatamente das migrações públicas; a tabela inicial de avisos, a política SELECT e `obter_notificacoes` continuam a ser uma fixture reduzida, sem nova comparação com a base remota.

O pacote SQL de reprodução permanece privado e fora do CI; esta migração contém apenas código novo e funções já presentes no repositório público. Não houve ligação a dados reais. REST, Realtime, Auth real, auditoria geral e cron não estão cobertos. Os escritores de resultados não foram alterados e a migração não resolve revisões fora de ordem entre fornecedores.

**Push:** a fila atual não aceita o tipo novo. Este trabalho cria avisos dentro da aplicação; não ativa push de retificações. Preferências, revogação, deduplicação, prazo e destino do push continuam a requerer validação separada. WebKit emulado não substitui Safari num iPhone físico.

## Publicação e trabalho restante

O ficheiro `vercel.json` desativa a publicação automática exclusivamente para `design/matchday-3.0`, usando `git.deploymentEnabled`. As branches não indicadas conservam o comportamento padrão da Vercel. Referência: [configuração Git da Vercel](https://vercel.com/docs/project-configuration/git-configuration).

Antes de lançar no fim da época:

1. Rever o resultado visual com Igor e ajustar o que dificultar os palpites ou a consulta da classificação.
2. Concluir o teste no Safari do iPhone físico, incluindo teclado, barra inferior, retorno à app, recuperação de acesso e comportamento instalado.
3. Preservar a referência SQL privada e decidir a sua integração na validação automática. Confirmar o esquema completo dos avisos num ambiente privado e validar push, REST/Auth/Realtime e iPhone físico antes de aprovar a migração/publicação.
4. Confirmar o fecho da época e obter aprovação de publicação antes de integrar na `main` ou criar uma publicação.

Não foram efetuados merge, alterações na base de dados ou publicação da aplicação nesta fase.
