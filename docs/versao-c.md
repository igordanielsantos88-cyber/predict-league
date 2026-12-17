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
