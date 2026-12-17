# Predict League 2.1 · preparação de lançamento em 17/12/2026

**Decisão técnica — manter em develop.** Versão visual aceite. A demonstração privada usa dados locais fictícios e não prova autenticação, push ou escrita na base real. Referências antes destes testes: main 5bbb756, develop f55b8dd, seis commits à frente e nenhum atrás.

## Evidências

- Instalação limpa com npm ci sobre o lockfile do repositório, Node 24, compilação Vite da aplicação React e 63 testes Node aprovados. Entrada JS com 141,49 kB gzip. A compilação local verifica código e dependências, sem credenciais, ícones finais ou validação de domínio.
- Ensaio de recuperação em memória com a referência de 24 tabelas e RLS. A função de edição, o arquivo e a pontuação foram testados com identidades sintéticas. A cópia foi reposta numa segunda instância. Depois de retirar a função nessa instância, os dois palpites, os quatro pontos e os totais de perfis e membros ficaram iguais. Não equivale a uma cópia real.
- A simulação do service worker cobriu destino válido, mensagem incompleta, janela externa e recuperação de janela encerrada. Não comprova entrega num dispositivo.
- Consulta agregada em leitura. Uma época ativa sem marca de teste, 114 jogos, 932 palpites pontuados e 732 pontos. Zero divergências na conferência de exato, tendência e bónus. Nos sete dias anteriores à consulta houve 183 avisos aceites, um cancelado e zero marcados como falhados. Os totais são temporais.
- A função pl_nome_proprio_c(text) não existe no servidor. Nenhum ramo de testes do Supabase foi encontrado. A edição do nome no teste privado afeta só o navegador.

## Sequência antes da atualização

1. Confirmar o SHA e a versão efetivamente servida, a configuração de deploy e o procedimento de recuperação do alojamento. Não associar o teste privado à base real.
2. Confirmar ponto de restauro de produção, cobertura de autenticação e ficheiros, retenção e acesso. Antes de qualquer escrita autorizada, guardar cópia cifrada num destino privado aprovado. Validar o restauro numa réplica sem envios. Nunca guardar contas, chaves ou subscrições no Git. Não usar os scripts de ensaio na base real.
3. Numa réplica, instalar apenas a definição revista de scripts/isolado/perfil-c.sql após verificar ausência de função homónima. Rever permissões efetivas, triggers e auditoria. Autenticar duas contas de teste e um administrador. Testar gravação, leitura antes e depois do prazo, mudança de sessão, edição de nome, classificação e correção de resultados. Confirmar a atualização da PWA com rascunho pendente, a entrega e a abertura de um push num iPhone. A edição de nome não altera metadados de autenticação.
4. Registar totais e identificadores por época num instante consistente. Comparar após o ensaio, separando jogos e palpites posteriores. Manter regras e funções de pontuação intactas. Rever o histórico por época quando houver antigos membros.
5. Obter autorização explícita antes da instalação em produção, alteração do nome real ou lançamento. Só atualizar o perfil através da sessão confirmada do titular. Verificar o valor anterior e a associação à competição. Não substituir o texto Jogador em massa.
6. Só depois de aprovação instalar a função e promover a versão validada. A atualização das funções de push e a revisão administrativa de marcadores têm ciclos separados. Não aplicar migrações antigas em lote.

## Reversão

Parar a promoção se houver alteração de pontos não explicada, falha de privacidade, perda de rascunhos ou sessão inválida. Voltar ao artefacto efetivamente servido antes do lançamento. Manter os palpites novos. Retirar a RPC só se criada nesta intervenção e sem clientes dependentes. Para reverter o nome, confirmar o UUID e que o valor ainda é o aplicado, depois restaurar apenas o valor anterior autorizado. Não restaurar a base por inteiro para desfazer uma alteração visual.

## Reprodução local

Executar npm ci, npm test e npm run build. Para o teste de reposição seguir docs/recuperacao-isolada.md. O ensaio da versão C confirma a transação de dados sintéticos exclusivamente na memória temporária, cria uma cópia em memória e encerra ambas as instâncias. Nenhum envio externo.
