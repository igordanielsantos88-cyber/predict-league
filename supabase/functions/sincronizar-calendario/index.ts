import { lerResultadoOficial } from './resultado.ts';
import { proporAssociacoes, validarConfirmacao } from './associacoes.js';
import { createClient } from 'npm:@supabase/supabase-js@2.119.0';
import { timingSafeEqual } from 'node:crypto';
import { lerClubesOficiais, validarCalendario } from './fixtures.ts';
import { codigoEuropeu, competicaoValida } from './competicoes.ts';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, x-client-info, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function consultarFornecedor(url: URL | string, token: string) {
  return fetch(url, {
    headers: { 'X-Auth-Token': token }, redirect: 'error', signal: AbortSignal.timeout(9000),
  });
}

async function codigoFornecedor(competicao: string, token: string) {
  if (competicao !== 'EL' && competicao !== 'UECL') return competicao;
  const catalogo = await consultarFornecedor('https://api.football-data.org/v4/competitions', token);
  if (!catalogo.ok) throw new Error(`Não foi possível consultar o plano (HTTP ${catalogo.status}).`);
  return codigoEuropeu(competicao, await catalogo.json());
}

Deno.serve(async req => {
  const responder = (status: number, dados: Record<string, unknown>) =>
    Response.json(dados, { status, headers: { ...cors, 'Cache-Control': 'no-store' } });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return responder(405, { erro: 'Método não permitido.' });

  const url = Deno.env.get('SUPABASE_URL');
  const role = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !role) return responder(503, { erro: 'A função ainda não está configurada.' });

  const db = createClient(url, role, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(25000) }) },
  });
  const recebido = req.headers.get('x-calendar-cron-secret');
  const agendado = recebido !== null;
  if (agendado) {
    const segredo = Deno.env.get('CALENDAR_CRON_SECRET') ?? '';
    const encoder = new TextEncoder();
    if (!/^[0-9a-f]{64}$/.test(segredo) || !/^[0-9a-f]{64}$/.test(recebido) ||
        !timingSafeEqual(encoder.encode(segredo), encoder.encode(recebido))) {
      return responder(401, { erro: 'Pedido não autorizado.' });
    }
  } else {
    const token = req.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) return responder(401, { erro: 'Inicia sessão para consultar o calendário.' });
    const { data: sessao, error } = await db.auth.getUser(token);
    if (error || !sessao.user) return responder(401, { erro: 'Sessão inválida.' });
    const { data: perfil } = await db.from('profiles').select('role,approval_status')
      .eq('id', sessao.user.id).maybeSingle();
    if (perfil?.role !== 'admin' || perfil.approval_status !== 'approved') {
      return responder(403, { erro: 'Calendário reservado a administradores.' });
    }
  }

  let body: { epocaId?: string; previa?: boolean; acao?: string; competicao?: string;
    ano?: number; jornadaId?: string; jogoId?: string; lado?: string; nome?: string; clubeId?: number; ids?: number[]; destinos?: Record<string, string> } | null;
  try { body = await req.json(); } catch { return responder(400, { erro: 'Pedido inválido.' }); }
  if (body?.acao === 'recolher-marcadores') {
    if (!agendado && (typeof body.epocaId !== 'string' || !uuid.test(body.epocaId))) {
      return responder(400, { erro: 'Época inválida.' });
    }
    const token = Deno.env.get('FOOTBALL_DATA_TOKEN')?.trim();
    if (!token) return responder(503, { erro: 'Falta configurar FOOTBALL_DATA_TOKEN na função.' });

    const { data: jogos, error } = await db.rpc('reservar_marcadores_calendario', { p_epoca: agendado ? null : body.epocaId });
    if (error) return responder(503, { erro: 'Não foi possível consultar os jogos por fechar.' });

    // Partilha a consulta quando o mesmo jogo oficial pertence a mais de uma época da app.
    const marcadores = new Map<number, Promise<ReturnType<typeof lerResultadoOficial>>>();
    const obtidos = await Promise.allSettled((jogos as { jogo_id: string; fornecedor_id: number; consultado_em: string }[]).map(
      async ({ jogo_id, fornecedor_id, consultado_em }) => {
        let marcador = marcadores.get(fornecedor_id);
        if (!marcador) {
          const consulta = consultarFornecedor(`https://api.football-data.org/v4/matches/${fornecedor_id}`, token);
          marcador = consulta.then(async resposta => {
            if (!resposta.ok) throw new Error(`Football-Data.org HTTP ${resposta.status}`);
            return lerResultadoOficial(await resposta.json(), fornecedor_id);
          });
          marcadores.set(fornecedor_id, marcador);
        }
        const resultado = await marcador;
        if (resultado.estado !== 'disponivel') return false;
        const { data, error } = await db.rpc('guardar_marcador_calendario', {
          p_jogo: jogo_id, p_fornecedor: fornecedor_id, p_consultado_em: consultado_em,
          p_casa: resultado.casa, p_fora: resultado.fora, p_desempate: resultado.houveDesempate,
        });
        if (error) throw new Error('Não foi possível guardar o marcador para revisão.');
        return data === true;
      },
    ));
    const falhas = obtidos.filter(item => item.status === 'rejected');
    const novos = obtidos.filter(item => item.status === 'fulfilled' && item.value).length;
    if (falhas.length) {
      console.warn('Recolha de marcadores:', falhas.map(item => item.reason instanceof Error ? item.reason.message : 'Erro de consulta'));
    }
    return responder(200, { novos, falhas: falhas.length, consultados: obtidos.length, pedidosFornecedor: marcadores.size });
  }

  if (typeof body?.epocaId !== 'string' || !uuid.test(body.epocaId) ||
      (!agendado && body.acao == null && typeof body.previa !== 'boolean')) {
    return responder(400, { erro: 'Época ou operação inválida.' });
  }

  if (body.acao === 'associar-manuais') {
    // O agendador pode comparar calendários. Só uma sessão de administrador confirma associações.
    if (agendado && body.previa !== true) {
      return responder(403, { erro: 'Confirma a associação numa sessão de administrador.' });
    }
    if (!competicaoValida(body.competicao) || !Number.isInteger(body.ano) ||
        body.ano! < 2000 || body.ano! > 2100 || typeof body.previa !== 'boolean') {
      return responder(400, { erro: 'Escolhe a competição e o ano da época oficial.' });
    }
    const token = Deno.env.get('FOOTBALL_DATA_TOKEN')?.trim();
    if (!token) return responder(503, { erro: 'Falta configurar FOOTBALL_DATA_TOKEN.' });
    try {
      const { data: epoca, error: erroEpoca } = await db.from('seasons').select('id').eq('id', body.epocaId).eq('status','active').maybeSingle();
      if (erroEpoca || !epoca) return responder(409, { erro: 'Escolhe uma época ativa.' });
      const { data: locais, error: erroLocais } = await db.from('matches')
        .select('id,season_id,jornada_id,home_team,away_team,kickoff,status,home_score,away_score,football_data_match_id,football_data_competition')
        .eq('season_id', body.epocaId).limit(1000);
      if (erroLocais || !locais || locais.length >= 1000) return responder(503, { erro: 'Não foi possível verificar todos os jogos da época.' });
      const codigo = await codigoFornecedor(body.competicao, token);
      if (!codigo) return responder(404, { erro: 'Competição indisponível no teu plano.' });
      const fonte = new URL(`https://api.football-data.org/v4/competitions/${codigo}/matches`);
      fonte.searchParams.set('season', String(body.ano));
      const resposta = await consultarFornecedor(fonte, token);
      if (!resposta.ok) return responder(502, { erro: `Football-Data.org HTTP ${resposta.status}. Não foram feitas associações.` });
      const oficiais = validarCalendario(await resposta.json(), body.ano!, codigo, false);
      const {data: aliases,error: erroAliases}=await db.from('calendar_team_aliases')
        .select('alias,official_name,ambiguous').eq('competition_code',body.competicao).limit(1000);
      if(erroAliases || !aliases || aliases.length>=1000)return responder(503,{erro:'Não foi possível validar os nomes alternativos.'});
      const propostas = proporAssociacoes(locais, oficiais, body.competicao, aliases);
      if (!body.previa && !validarConfirmacao(propostas,body.ids,body.destinos)) {
        return responder(409,{erro:'As correspondências mudaram desde a prévia. Procura novamente antes de associar.'});
      }
      const relatorio = [];
      for (const p of propostas) {
        let estado=p.estado;
        if (p.estado==='seguro' && p.oficial && !body.previa && body.ids?.includes(p.oficial.id)) {
          // A restrição UNIQUE (season_id, football_data_match_id) protege contra duplicados concorrentes.
          // Só atualizar a referência, mantendo ID, horário, jornada, pontos e prognósticos.
          const {data: alterados,error} = await db.from('matches')
            .update({football_data_match_id:p.oficial.id,football_data_competition:body.competicao})
            .eq('id',p.local.id).eq('season_id',body.epocaId).eq('jornada_id',p.local.jornada_id)
            .eq('home_team',p.local.home_team).eq('away_team',p.local.away_team).eq('kickoff',p.local.kickoff)
            .eq('status','scheduled').is('home_score',null).is('away_score',null).is('football_data_match_id',null)
            .filter('football_data_competition',p.local.football_data_competition===null?'is':'eq',p.local.football_data_competition)
            .select('id');
          estado=error||alterados?.length!==1?'rever':'associado';
        }
        relatorio.push({jogoId:p.local.id,casa:p.local.home_team,fora:p.local.away_team,hora:p.local.kickoff,
          oficial:p.oficial?{id:p.oficial.id,casa:p.oficial.casa,fora:p.oficial.fora,hora:p.oficial.hora}:null,estado});
      }
      return responder(200,{jogos:relatorio,associados:relatorio.filter(j=>j.estado==='associado').length});
    } catch { return responder(502,{erro:'Não foi possível verificar os jogos oficiais. Atualiza a lista antes de tentar novamente.'}); }
  }

  if (body.acao === 'resultado') {
    if (agendado || typeof body.jogoId !== 'string' || !uuid.test(body.jogoId)) {
      return responder(400, { erro: 'Jogo inválido.' });
    }

    const { data: jogo, error } = await db.from('matches').select('football_data_match_id,kickoff')
      .eq('id', body.jogoId).eq('season_id', body.epocaId).maybeSingle();
    if (error) return responder(503, { erro: 'Não foi possível consultar o jogo.' });
    const id = Number(jogo?.football_data_match_id);
    if (!jogo || !Number.isSafeInteger(id) || id < 1) {
      return responder(404, { erro: 'Este jogo ainda não está ligado à Football-Data.org.' });
    }
    if (Date.parse(jogo.kickoff) > Date.now()) {
      return responder(409, { erro: 'O jogo ainda não começou.' });
    }

    const token = Deno.env.get('FOOTBALL_DATA_TOKEN')?.trim();
    if (!token) return responder(503, { erro: 'Falta configurar FOOTBALL_DATA_TOKEN na função.' });

    try {
      const resposta = await consultarFornecedor(`https://api.football-data.org/v4/matches/${id}`, token);
      if (resposta.status === 403) return responder(502, { erro: 'O teu plano não dá acesso ao resultado deste jogo.' });
      if (resposta.status === 429) return responder(502, { erro: 'Limite de pedidos atingido. Tenta daqui a um minuto.' });
      if (!resposta.ok) return responder(502, { erro: 'O fornecedor não conseguiu devolver o jogo.' });

      const resultado = lerResultadoOficial(await resposta.json(), id);
      if (resultado.estado === 'por_confirmar') {
        return responder(409, { erro: 'O fornecedor ainda não confirmou o resultado final.' });
      }
      if (resultado.estado !== 'disponivel') {
        return responder(502, { erro: 'O fornecedor ainda não tem um marcador válido dos 90 minutos.' });
      }
      return responder(200, resultado);
    } catch {
      return responder(502, { erro: 'Não foi possível consultar o marcador oficial. Tenta novamente.' });
    }
  }

  if (body.acao === 'clubes' || body.acao === 'corrigir-emblema') {
    const guardar = body.acao === 'corrigir-emblema';
    if (agendado || !competicaoValida(body.competicao) || !Number.isInteger(body.ano) ||
        body.ano! < 2000 || body.ano! > 2100 || (guardar && (
          typeof body.jogoId !== 'string' || !uuid.test(body.jogoId) ||
          (body.lado !== 'casa' && body.lado !== 'fora') ||
          typeof body.nome !== 'string' || !body.nome.trim() || body.nome.length > 250 ||
          !Number.isSafeInteger(body.clubeId) || body.clubeId! < 1
        ))) return responder(400, { erro: 'Escolhe a competição, a época e o clube oficial.' });

    const token = Deno.env.get('FOOTBALL_DATA_TOKEN')?.trim();
    if (!token) return responder(503, { erro: 'Falta configurar FOOTBALL_DATA_TOKEN na função.' });

    try {
      const codigo = await codigoFornecedor(body.competicao, token);
      if (!codigo) return responder(404, { erro: 'A competição não está no catálogo do teu plano.' });
      const url = new URL(`https://api.football-data.org/v4/competitions/${codigo}/teams`);
      url.searchParams.set('season', String(body.ano));
      const resposta = await consultarFornecedor(url, token);
      if (!resposta.ok) return responder(502, { erro: `Não foi possível carregar os clubes (HTTP ${resposta.status}).` });
      const clubes = lerClubesOficiais(await resposta.json());
      if (!guardar) return responder(200, { clubes });

      const clube = clubes.find(item => item.id === body.clubeId);
      if (!clube) return responder(409, { erro: 'O emblema escolhido deixou de estar disponível.' });
      const { data, error } = await db.rpc('guardar_alias_emblema_calendario', {
        p_epoca: body.epocaId, p_jogo: body.jogoId, p_lado: body.lado, p_competicao: body.competicao,
        p_nome: body.nome, p_oficial: clube.nome, p_emblema: clube.emblema,
      });
      return error ? responder(409, { erro: 'Não foi possível guardar a correspondência neste jogo.' })
        : responder(200, { jogosAtualizados: data });
    } catch {
      return responder(502, { erro: 'Não foi possível obter o catálogo de clubes da Football-Data.org.' });
    }
  }

  if (body.acao != null) {
    if (agendado || !['listar', 'importar', 'emblemas'].includes(body.acao) || !competicaoValida(body.competicao) ||
        !Number.isInteger(body.ano) || body.ano! < 2000 || body.ano! > 2100) {
      return responder(400, { erro: 'Consulta de competições inválida.' });
    }
    if (body.acao === 'importar' && (
        typeof body.jornadaId !== 'string' || !uuid.test(body.jornadaId) ||
        !Array.isArray(body.ids) || body.ids.length < 1 || body.ids.length > 40 ||
        body.ids.some(id => !Number.isSafeInteger(id) || id < 1) || new Set(body.ids).size !== body.ids.length
    )) return responder(400, { erro: 'Escolhe uma jornada e até 40 jogos.' });

    if (body.acao === 'importar' && body.destinos != null) {
      const destinos = body.ids!.map(id => body.destinos?.[id]);
      const locais = destinos.filter(destino => destino !== 'novo');
      if (destinos.some(destino => typeof destino !== 'string' || (destino !== 'novo' && !uuid.test(destino.replace(/^importado:/, '')))) ||
          new Set(locais.map(destino => destino?.replace(/^importado:/, ''))).size !== locais.length) {
        return responder(400, { erro: 'Escolhe uma ação para cada jogo e evita associar o mesmo cartão duas vezes.' });
      }
    }

    const token = Deno.env.get('FOOTBALL_DATA_TOKEN')?.trim();
    if (!token) return responder(503, { erro: 'Falta configurar FOOTBALL_DATA_TOKEN na função.' });

    try {
      const codigo = await codigoFornecedor(body.competicao, token);
      if (!codigo) return responder(404, { erro: 'Esta competição não aparece no catálogo devolvido pelo teu plano.' });
      const urlJogos = new URL(`https://api.football-data.org/v4/competitions/${codigo}/matches`);
      urlJogos.searchParams.set('season', String(body.ano));
      const resposta = await consultarFornecedor(urlJogos, token);
      if (!resposta.ok) {
        const erro = resposta.status === 403 ? 'O teu plano não dá acesso a estes jogos.'
          : resposta.status === 429 ? 'Limite de pedidos da Football-Data.org atingido. Tenta daqui a um minuto.'
            : `A Football-Data.org devolveu HTTP ${resposta.status} para esta competição e época.`;
        return responder(502, { erro });
      }
      const agora = Date.now();
      const calendario = validarCalendario(await resposta.json(), body.ano!, codigo, false);
      if (body.acao === 'emblemas') {
        const { data, error } = await db.rpc('guardar_emblemas_calendario', {
          p_epoca: body.epocaId, p_competicao: body.competicao, p_jogos: calendario,
        });
        return error ? responder(503, { erro: 'Não foi possível atualizar os emblemas.' })
          : responder(200, { emblemasAtualizados: data });
      }
      const jogos = calendario.filter(jogo => jogo.estado === 'TIMED' && jogo.hora &&
          Date.parse(jogo.hora) > agora && Date.parse(jogo.hora) <= agora + 45 * 86400000);
      if (body.acao === 'listar') {
        return responder(200, { jogos: jogos.map(({ id, ronda, hora, casa, fora }) => ({ id, ronda, hora, casa, fora })) });
      }
      const ids = new Set(body.ids);
      const selecionados = jogos.filter(jogo => ids.has(jogo.id!)).map(jogo => {
        const destino = body.destinos?.[jogo.id!];
        return { ...jogo, novo: destino === 'novo', manter_importado: destino?.startsWith('importado:') ?? false,
          destino: destino && destino !== 'novo' ? destino.replace(/^importado:/, '') : null };
      });
      if (selecionados.length !== ids.size) {
        return responder(409, { erro: 'Algum jogo já não tem hora confirmada ou saiu do intervalo. Atualiza a prévia.' });
      }
      const { data, error } = await db.rpc('importar_jogos_selecionados', {
        p_epoca: body.epocaId, p_jornada: body.jornadaId, p_competicao: body.competicao, p_jogos: selecionados,
      });
      if (error) return responder(409, { erro: 'Não foi possível importar. Confirma se a jornada pertence à época ativa.' });
      await db.rpc('guardar_emblemas_calendario', {
        p_epoca: body.epocaId, p_competicao: body.competicao, p_jogos: selecionados,
      });
      return responder(200, data);
    } catch {
      return responder(502, { erro: 'Não foi possível obter os jogos da Football-Data.org.' });
    }
  }

  const { data: config, error: erroConfig } = await db.from('calendar_sync_settings')
    .select('season_year,round_offset,enabled,seasons!inner(status)').eq('season_id', body.epocaId)
    .eq('seasons.status', 'active').maybeSingle();
  if (erroConfig) return responder(503, { erro: 'Não foi possível consultar a configuração.' });
  if (!config || (agendado && !config.enabled)) {
    return responder(409, { erro: 'Configura a época ativa antes de sincronizar.' });
  }

  const token = Deno.env.get('FOOTBALL_DATA_TOKEN')?.trim();
  if (!token) return responder(503, { erro: 'Falta configurar FOOTBALL_DATA_TOKEN na função.' });

  try {
    const fornecedor = new URL('https://api.football-data.org/v4/competitions/PPL/matches');
    fornecedor.searchParams.set('season', String(config.season_year));
    const fonteEm = new Date().toISOString();
    const resposta = await fetch(fornecedor, {
      headers: { 'X-Auth-Token': token },
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
    });
    if (!resposta.ok) {
      return responder(502, { erro: `A Football-Data.org devolveu HTTP ${resposta.status} para esta época.` });
    }
    const jogos = validarCalendario(await resposta.json(), config.season_year);
    const { data, error } = await db.rpc('aplicar_calendario_liga_portugal', {
      p_epoca: body.epocaId, p_ano: config.season_year, p_desvio: config.round_offset,
      p_jogos: jogos, p_previa: !agendado && body.previa === true, p_agendado: agendado,
      p_fonte_em: fonteEm,
    });
    if (error) return responder(409, { erro: 'Não foi possível sincronizar. Confirma a configuração da época.' });
    if (agendado || body.previa === false) {
      await db.rpc('guardar_emblemas_calendario', { p_epoca: body.epocaId, p_competicao: 'PPL', p_jogos: jogos });
    }
    return responder(200, data);
  } catch {
    return responder(502, { erro: 'Não foi possível obter um calendário válido da Football-Data.org.' });
  }
});
