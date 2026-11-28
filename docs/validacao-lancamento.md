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
5. Apenas depois de aprovação do responsável, publicar o PR de renovação. Não há migrações nesta fase.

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
