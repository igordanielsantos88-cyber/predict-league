# Predict League C · 17 dezembro 2026

Base 9091fd3, publicação Git de develop desativada em vercel.json. Só desenvolvimento. Sem migração automática, alteração das regras ou atualização de contas.

## Implementação

- Navegação em ambos os painéis, sino original e gestão no início. Início com nome da classificação, competição, progresso de todos os jogos futuros e atalho para rescaldo. Tabela com comparação e distância ao líder. Jornadas em curso ou próximas primeiro, restantes anteriores por número descendente. Filtros de urgência mantêm o prazo.
- Estatísticas da época ativa. O cliente pede jogos, classificação e palpites por lotes de 20 jogos terminados sob as permissões existentes. Confirma época, jogos e totais por jogador antes de apresentar. Respostas incompletas ou discrepâncias suspendem a comparação. O histórico antigo mantém a vista anterior. A memória dos pares cresce com o quadrado dos participantes. Medir antes de aumentar a liga.
- Exatos iguais independem do marcador final. Tendências iguais incluem exatos. Denominador comum sem faltas. Destaques a partir de 5 palpites, evolução entre blocos de 5 sem sobreposição. Ordenação por percentagem e depois amostra. Títulos empatados atribuídos em conjunto. Maioria absoluta de três ou mais votos totais. Sequências sobre palpites submetidos, regularidade pelo desvio padrão populacional dos pontos nas jornadas concluídas com participação. Vitória de jornada neste título por pontos positivos, partilhada em empate. Rescaldo ordena por pontos e exatos. Simulações independentes e empates por valor. Exclusão dos três grandes depende das grafias reconhecidas. Não utilizar estas métricas como classificação oficial.
- Edição de nome com RPC limitada ao próprio, preferências locais por conta. Fotografia e notificações reutilizam os fluxos existentes. A demonstração isolada usa dados fictícios, apresenta o editor em vez do perfil completo e não guarda palpites no servidor.

## Nome de Igor e reversão

A migração 20261128181736 usa Jogador se profiles.display_name for nulo ou vazio. Não é prova do valor desta conta. Antes de escrever, confirmar o UUID de auth.getUser na sessão do titular e a correspondência com profiles.id e competition_members.user_id. Comparar display_name com os metadados de registo, guardar o valor anterior em privado, incluindo eventual nulo. Não identificar por alcunha. Após autorização específica e validação da RPC, guardar Igor na própria sessão. Confirmar novo início de sessão, tabela, chat, perfis, histórico e ausência de alterações aos outros utilizadores. Para desfazer, restaurar apenas o mesmo UUID se o nome ainda for Igor, com o valor anterior exato e autorização de escrita.

## Validação e trabalho restante

54 testes Node (44 anteriores, 10 novos), build Vite e Chromium com dados simulados em 320, 390 e 430 px. Entrada gzip 141,65 → 142,14 kB na mesma instalação de teste. Oxlint em src e tests sinaliza um parâmetro anterior em CentroJogo. PGlite com tabela e papéis sintéticos validou alteração própria, rejeição de anónimo, pendente e nome vazio, ausência de escrita direta e preservação de terceiros.

Antes de publicar:

1. Repetir com lockfile, esquema Supabase completo em ambiente isolado, políticas reais, concorrência, correções de resultados, jogos adiados, membros inativos e totais sem palpites. Confirmar acesso a competitions.name. Executar scripts/isolado/perfil-c.sql em staging e confirmar restrições, privilégios e gatilhos. Só aplicar fora do isolamento com aprovação.
2. Completar filtros históricos entre épocas, comparação de equipas por participante, recordes de recuperação e queda, rescaldo narrativo mais variado, validação do contraste em páginas antigas e consistência dos avatares em todas as vistas. Rever custos de processamento com ligas grandes. Confirmar a jornada recomendada quando há vários adiamentos.
3. Testar Safari físico, teclado, VoiceOver, PNG e partilha nativa, temas, administração, chat, notificações push, atualização PWA e recuperação de rascunhos em sessão real. Rever diferenças visuais face ao protótipo. A demo não comprova integração real.
4. Manter a pausa. Obter aprovação expressa para nome, migração e lançamento separadamente. Reversão por git revert do commit de implementação em develop, sem force. Se a função tiver sido instalada exclusivamente por esta versão, retirar public.pl_nome_proprio_c(text) após reverter o cliente. A remoção da função não restaura nomes.

## Segunda entrega · substitui o estado anterior

Base 7dd5eb1. Implementados o arquivo por época, os movimentos de subida e queda no intervalo, a comparação dos participantes por equipa, a forma recente, os pontos acumulados em comum, o rescaldo condicionado aos resultados e a pré-visualização do PNG. Revistos fundos, botões e texto no tema claro. Os movimentos partilham lugares por pontos e exatos, sem desempate alfabético. São uma estatística independente. O arquivo reconstitui a tabela a partir dos membros aprovados que a função obter_duelo devolve hoje. Pode diferir de um instantâneo oficial quando saíram participantes. Não inclui épocas de teste. Os pedidos de duelo no arquivo são agrupados em lotes até quatro. A época ativa continua a usar obter_classificacao.

59 testes Node aprovados. Vite produziu entrada de 142,14 kB gzip e módulo de estatísticas de 12,15 kB gzip. Oxlint em src e tests mantém o aviso anterior. O ensaio scripts/ensaio-recuperacao.mjs passou a testar também os dois scripts de perfil e versão C apenas no PGlite vazio, com esquema de recuperação do projeto. Abrange fallback, conta pendente, perfil próprio, preservação do rival, pontos, ocultação antes do prazo, arquivo e duelo. Os testes JavaScript do cliente usam respostas simuladas. Nenhum ensaio requer dados de produção. A exportação 1080 × 1350 foi verificada em Chromium com dados fictícios.

Pendentes para lançamento: validação no Safari físico e na PWA instalada, acessibilidade nas áreas antigas, partilha nativa, receção push, confirmação de sessões e fluxos administrativos em staging, ensaio de carga representativo e revisão do SQL antes de instalação autorizada. A função de edição não está instalada por esta entrega. O nome da conta real não foi alterado. Para reverter apenas esta segunda entrega usar git revert do respetivo commit em develop.
