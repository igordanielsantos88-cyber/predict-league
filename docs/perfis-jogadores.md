# Fase 2 — Perfis completos dos jogadores

## Funcionalidades
- Fotografia opcional por competição: escolher JPEG/PNG/WebP/AVIF, recortar no dispositivo para 256×256, reencodificar em JPEG até 75 KB (sem metadados originais), pré-visualizar, guardar ou remover. Não há URLs públicas nem chamadas para alojamento externo.
- Sala de troféus: primeiro pleno, especialista e jornadas conquistadas (empates por pontos/exatos partilhados, igual à regra existente), títulos por classificações finais guardadas com UUID.
- Recordes: melhor jornada concluída com pontos, maior sequência de acertos em jogos terminados por ordem de início (ausência/falha quebra sequência), melhor lugar acumulado após jornadas concluídas (empates partilhados).
- Rivalidade: adversário aprovado mais próximo por pontos, desempate por diferença de exatos e nome/ID; vitórias/empates/derrotas em jornadas concluídas em que ambos têm prognósticos pontuados; duel direto preserva a época escolhida.
- Carreira: épocas oficiais, dados detalhados dos jogos ou classificação guardada em season_standings; títulos e pontos identificados. Épocas de teste excluídas. Posições reconstruídas não equivalem a classificações oficiais congeladas.

## Segurança e lançamento
- A migração `20261128181736_perfis_completos_jogadores.sql` foi testada no PostgreSQL 17 descartável antes de ser aplicada ao projeto Predict em 28/11/2026. Foi copiada do histórico remoto; **não executar novamente**.
- A nova tabela privada predict_profiles.avatars tem RLS ativa, sem política de acesso direto e sem privilégios de leitura/escrita de anon/authenticated. O aviso informativo RLS sem política é intencional: o acesso é exclusivamente pelas funções autorizadas. Não expor o schema predict_profiles na Data API.
- RPCs públicas SECURITY INVOKER, apenas authenticated. Implementações privilegiadas no schema privado, search_path vazio e validação explícita de auth.uid(), aprovação, competição e época. A fotografia só é modificada pelo titular, com validação de formato/tamanho no servidor.
- A migração não altera objetos existentes: cria um schema, uma tabela, funções e os seus privilégios. As contagens verificadas após aplicar: 454 prognósticos, 51 jogos, 11 perfis, 12 inscrições e 0 fotos. Não foram efetuadas escritas de teste sobre registos reais.
- Validação real READ ONLY: 26 combinações membro/época, acesso ao próprio e ao adversário, regras de troféus idênticas à função existente, exclusão de teste, permissões. Testes de escrita e negativas executados em base descartável.
- Os três registos de épocas oficiais antigas contêm histórico Hall da Fama por nome, sem associação a UUID de conta. Não atribuir títulos por coincidência de nomes; requer associação explicitamente confirmada por administrador. Não confundir ausência de associação com zero pontos.
- O frontend encontra-se numa branch de preview, não publicado em main. A preview utiliza a base real: guardar/remover a própria fotografia é uma ação real. As capturas e testes browser usam apenas dados fictícios. Não correr db push: continua pendente a reconciliação das 31 migrações antigas.
- Antes de publicar: confirmar testes browser da última revisão, experiência física no iPhone (incluindo seleção de imagem), autorização explícita de merge. A imagem HEIC pode ter de ser convertida para JPEG/PNG, consoante o navegador.
