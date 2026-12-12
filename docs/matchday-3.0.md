# Predict League 3.0 — Matchday

## Objetivo e estado

Direção visual escolhida por Igor em 12 de dezembro de 2026 para preparar a atualização após o fim da época atual. Esta alteração integra o desenho no código existente de Início, Jogos e Classificação. A publicação continua dependente de validação e aprovação.

A base é a versão `5bbb75648a59dc25ab68155e6ee3a165c4706775` da `main`. A branch de trabalho é `design/matchday-3.0`; a antiga `develop` não foi usada como base porque lhe faltam alterações já presentes na aplicação.

## Decisões visuais

- Azul escuro e verde vivo, com azul claro para distinguir o resultado oficial. Os tokens antigos de destaque mantêm aliases para as restantes áreas.
- Início: o jogo principal aparece antes do acesso ao perfil; posição e pontos formam uma faixa única; calendário e resumo usam separadores em vez de várias molduras.
- Jogos: os campos de golos, a ação de guardar e o estado do palpite têm maior destaque. Resultado oficial, palpite e pontos ganhos têm rótulos separados.
- Classificação: a posição pessoal e a tabela surgem antes do pódio. Os filtros Geral, Jornadas concluídas, Por jornada e Forma continuam disponíveis, assim como os perfis e o resumo de jornada.
- A navegação mantém Início, Jogos, Classificação, Avisos e Mais. As restantes áreas continuam acessíveis.
- A cor de fundo e a cor do navegador/PWA acompanham o novo tema. Os ícones existentes não foram redesenhados nesta fase.

Não foram alterados contratos de dados, chamadas Supabase, regras de pontuação, rascunhos, prazos, recuperação de acesso, lógica de notificações ou dependências.

## Verificação desta alteração

- `npm test`: 33 testes aprovados, antes e depois das alterações.
- `npm run lint`: sem erros; mantém os 14 avisos já existentes na base.
- Compilação Vite: aprovada, com origem exclusivamente local e chave fictícia.
- `git diff --check`: sem erros de whitespace.
- Navegador em desktop: recuperação de acesso, login, gravação de prognóstico, centro de jogo, classificação, Forma, perfis, desafios, distinções, avisos, preferências, chat, sessão e administração aprovados. A conta pendente continuou impedida de entrar.
- Responsividade: Início, Jogos e Classificação aprovados em 1440, 390 e 320 px (nove combinações), sem deslocamento horizontal, elementos fora da largura, erros JavaScript não tratados ou pedidos inesperados.
- Nas três larguras também passaram o login, a gravação fictícia de um prognóstico 1–0, o progresso 1 de 1 e a abertura de Forma.

### Navegadores e limites da evidência

O teste existente `scripts/validar-navegador.mjs` foi executado sem alterar as suas verificações, tanto na base `5bbb756` como nesta alteração. As duas versões passaram os percursos desktop. As duas execuções terminaram com código 1 quando tentaram iniciar o WebKit: faltam `libgtk-4.so.1`, `libgraphene-1.0.so.0` e `libwoff2dec.so.1.0.2` no ambiente. Não se considera a suite completa aprovada, nem foi validado Safari/iPhone.

O ensaio local usou Playwright 1.58.2 e Chromium 143.0.7499.0, disponibilizado por `@sparticuz/chromium@143.0.4` numa pasta isolada. Um adaptador selecionou esse executável, sem modificar os testes ou as dependências do projeto. O Chromium previsto pelo CI é diferente. A validação responsiva adicional usou um script temporário separado e o mesmo backend fictício; não substitui os testes existentes ou a validação em Safari.

Os testes de navegador usam o backend fictício existente em `scripts/backendFicticio.mjs`. Os contextos bloqueiam service workers; pedidos HTTP externos são abortados e WebSockets não são ligados a servidores. A compilação de teste usa `VITE_SUPABASE_URL=http://127.0.0.1:4173` e `VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_ficticio_sem_validade`.

## Publicação e trabalho restante

O ficheiro `vercel.json` desativa a publicação automática exclusivamente para `design/matchday-3.0`, usando `git.deploymentEnabled`. As branches não indicadas conservam o comportamento padrão da Vercel. Referência: [configuração Git da Vercel](https://vercel.com/docs/project-configuration/git-configuration).

Antes de lançar no fim da época:

1. Rever o resultado visual com Igor e ajustar o que dificultar os palpites ou a consulta da classificação.
2. Executar a validação em WebKit/Safari e no iPhone físico, incluindo teclado, barra inferior, retorno à app e recuperação de acesso.
3. Validar separadamente o recálculo de pontos e as correções de resultado com as definições SQL de referência; esta mudança visual não resolve esse bloqueio.
4. Confirmar o fecho da época e obter aprovação de publicação antes de integrar na `main` ou criar uma publicação.

Não foram efetuados merge, alterações na base de dados ou publicação da aplicação nesta fase.
