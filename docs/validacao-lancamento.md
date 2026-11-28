# Validação de lançamento

## Testes isolados no navegador

O workflow de GitHub Actions compila o frontend com um endereço Supabase local fictício e uma chave sem validade. Os testes intercetam todas as chamadas do browser, incluindo WebSocket, e recusam pedidos externos. Os dados e as escritas existem apenas em memória durante cada teste.

- Chromium: desktop 1440 × 900.
- WebKit: emulação de iPhone 13, não um iPhone físico.
- Fluxos: login, acesso participante/admin, conta pendente, prognósticos (incluindo jogos adiados e sem horário), classificação, chat geral e de jogo, saída da sessão e verificação de overflow horizontal.
- As capturas de ecrã contêm exclusivamente dados fictícios.

Os testes do frontend **não demonstram a segurança do Supabase real**. A simulação não verifica RLS, triggers, permissões efetivas, Realtime real, notificações push ou entrega de email.

## Antes de publicar

1. Confirmar que o ambiente de validação não utiliza a base de dados da competição real. Não executar testes de escrita na Vercel Preview enquanto essa configuração for desconhecida.
2. Rever políticas RLS efetivamente aplicadas, privilégios e funções de escrita/leitura, especialmente em profiles, competition_members, predictions, prediction_scores, matches, notificações e chat.
3. Numa base de dados separada, testar acesso com utilizador anónimo, pendente, participante de outra competição e administrador; verificar que tentativas de alteração fora do prazo ou consulta antecipada de palpites são recusadas no servidor.
4. Testar no iPhone físico e computador: navegação, teclado, safe area, scroll, sessão, PWA e notificações; testar edição/fecho de jornadas e aprovações numa base de dados de teste.
5. Apenas depois de aprovação do responsável, publicar o PR de renovação. As duas migrações de segurança e índices de 28/11/2026 já estão aplicadas no Supabase e registadas nesta branch; não voltar a executá-las manualmente.

## Inspeção SQL só de leitura

Executar no SQL Editor de um projeto autorizado, sem alterar políticas ou dados:

```sql
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
order by tablename, policyname;

select n.nspname as schema, c.relname as tabela,
       c.relrowsecurity as rls_ativa, c.relforcerowsecurity as rls_forcada
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind in ('r', 'p')
order by c.relname;

select routine_name, grantee, privilege_type
from information_schema.routine_privileges
where routine_schema = 'public'
  and grantee in ('PUBLIC', 'anon', 'authenticated')
order by routine_name, grantee;
```

A presença de RLS não basta: verificar predicados e testes negativos. Não partilhar chaves de serviço, JWTs ou dados pessoais.

## Validação SQL e estado das migrações — 28/11/2026

- Projeto verificado: `lipnsydupzsjdgwhpmgl` (Predict).
- As migrações `20261128174844_reforcar_prognosticos_e_permissoes.sql` e `20261128174911_indices_chaves_estrangeiras.sql` foram copiadas do registo efetivo `supabase_migrations.schema_migrations`, sem reaplicação. As contagens de prognósticos, jogos, perfis e inscrições mantiveram-se em 454, 51, 11 e 12 na verificação imediatamente após as correções.
- Foi executada uma transação exclusivamente de leitura com simulação de `anon`, membro aprovado existente, identidade sem perfil e administrador existente. Passaram os testes de RLS, acesso à própria competição, ocultação de previsões futuras, acesso a jogos terminados, recusa de classificação/chat de competição alheia e diagnóstico reservado à administração. Não foram utilizados tokens reais nem divulgadas identidades.
- O job `seguranca_sql` utiliza PostgreSQL 17 descartável e uma fixture mínima para aplicar as duas migrações e testar os corpos efetivos das funções de prognósticos. Testa gravação/upsert, prazos, jogos cancelados, identidade, outra competição, conta pendente, visibilidade e exceção de transferência interna. Não equivale a uma cópia integral do Supabase, nem valida Auth, Edge Functions, Realtime ou outras funções com stubs.
- Ainda existem 31 migrações anteriores no repositório sem correspondência no histórico remoto. Não executar `db push` nem marcar versões antigas como aplicadas sem reconciliar o esquema e confirmar dependências, efeitos e backups.
- O Hall da Fama partilha intencionalmente o histórico do grupo existente. O isolamento multi-tenant completo é trabalho posterior; não restringir políticas de épocas indiscriminadamente.
- A proteção de palavras-passe comprometidas continua por ativar, sujeita à disponibilidade do plano. A extensão pg_net e os avisos de funções SECURITY DEFINER com autorização interna requerem revisão específica, não revogação em massa.
- Mantém-se a necessidade de validar num iPhone físico e ambiente Supabase isolado para todos os fluxos administrativos e notificações antes de publicar.

## Fecho da validação técnica (28/11/2026)

- A execução [46172768569](https://github.com/igordanielsantos88-cyber/predict-league/actions/runs/46172768569) concluiu com sucesso nos três jobs: código/dependências, segurança SQL e navegador desktop/WebKit.
- Recalcularam-se os 454 prognósticos (341 pontuados, 70 desses em jogos bónus), sem divergências. Verificaram-se as 12 inscrições das épocas ativas e os contratos de leitura do frontend no Supabase real, sem escritas.
- Ver [auditoria de migrações](auditoria-migracoes.md) para o desvio histórico e a captura das rotinas de importação atuais. Não fazer db push.
- Antes do merge: confirmar visualmente a versão de teste num iPhone físico (login, início, prognósticos sem guardar, classificação, estatísticas, chat sem enviar e centro de gestão sem modificar dados). Se a preview utilizar a base real, não executar ações de escrita de teste. Os testes de escrita SQL e browser com dados fictícios passaram, mas não substituem a validação de Auth real, push e restantes fluxos administrativos num ambiente isolado.
- A publicação do frontend requer autorização explícita. Não há migrações adicionais a aplicar para publicar esta renovação.
