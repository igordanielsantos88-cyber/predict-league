# Correção — recolha de marcadores e associação de jogos manuais

O painel anterior apresentava a última reserva de um jogo, não a hora do pedido manual. Jogos sem ID do fornecedor ficavam fora da pesquisa.

- Distingue a última pesquisa manual nesta sessão da última consulta registada no servidor. A função devolve `consultados` (jogos locais reservados e processados), `pedidosFornecedor` (IDs distintos pedidos ao fornecedor), `novos` (marcadores guardados para revisão) e `falhas` (jogos cujo processamento falhou). A hora manual é do dispositivo e não persiste entre sessões.
- Mostra jogos por fechar sem ligação e permite pesquisar jogos manuais de uma competição e ano explicitamente selecionados. Só são propostas correspondências únicas com casa, fora e hora UTC exatas, incluindo aliases existentes não ambíguos. Sem correspondências aproximadas.
- Confirmação exige os pares jogo local/ID oficial da prévia e volta a consultar o fornecedor. Não cria jogos, não transfere prognósticos, não muda horários, não publica resultados. Atualiza só as duas referências do fornecedor, com condições sobre o estado e dados originais do jogo. O índice UNIQUE existente por época e ID do fornecedor bloqueia IDs repetidos.
- Jogos de competições sem acesso no plano, horários diferentes e nomes sem correspondência continuam por rever. A procura de correspondências é acionada pelo administrador, não pelo cron; uma vez associados, os jogos entram na recolha automática normal. Não é uma integração em direto.
- Uma migração concede ao `service_role` leitura apenas das quatro colunas de aliases que a função consulta. Os papéis da aplicação continuam sem acesso direto.
- A credencial do agendador pode usar a prévia em modo de leitura para verificar a integração. Confirmar associações continua reservado a um administrador aprovado.
