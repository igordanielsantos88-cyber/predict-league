import assert from 'node:assert/strict'
import { origem, jogoTerminado, instalarBackendFicticio } from '../../../scripts/backendFicticio.mjs'

export const jornada = '30000000-0000-4000-8000-000000000002'
export const correcaoNova = '81000000-0000-4000-8000-000000000001'
const outroJogo = '40000000-0000-4000-8000-000000000005'
const lote = '82000000-0000-4000-8000-000000000001'
const data = minutos => new Date(Date.now() - minutos * 60000).toISOString()

export async function instalarAvisos(contexto) {
  const estado = await instalarBackendFicticio(contexto, 'participant')
  estado.avisos = [
    { id: correcaoNova, titulo: 'Resultado retificado · Clube Verde — Clube Branco', mensagem: 'O resultado foi corrigido de 2–1 para 1–1. O teu prognóstico: 1–0. Pontuação: 1 → 0 pontos.', tipo: 'match_result_correction', lida: false, criada_em: data(1) },
    { id: '81000000-0000-4000-8000-000000000002', titulo: 'Desafio concluído', mensagem: 'Consulta o resultado em Duelo.', tipo: 'challenge_result', lida: false, criada_em: data(2) },
    { id: '81000000-0000-4000-8000-000000000003', titulo: 'Retificação anterior · Clube Verde — Clube Branco', mensagem: 'O resultado foi corrigido de 1–1 para 2–1. O teu prognóstico: 1–0. Pontuação: 0 → 1 ponto.', tipo: 'match_result_correction', lida: true, criada_em: data(3) },
    { id: '81000000-0000-4000-8000-000000000004', titulo: 'Resultado publicado · Clube Verde — Clube Branco', mensagem: 'Resultado original: 1–1. Este aviso permanece no histórico.', tipo: 'match_result', lida: false, criada_em: data(4) },
    { id: '81000000-0000-4000-8000-000000000005', titulo: 'Resultado publicado · Clube Rubi — Clube Prata', mensagem: 'Resultado: 0–0.', tipo: 'match_result', lida: true, criada_em: data(5) },
  ]
  estado.leituras = []
  estado.marcadosNoLote = []
  estado.falharMarcacao = false
  estado.falharLeitura = false
  estado.destinos = 'normal'
  await contexto.route(`${origem}/rest/v1/**`, async route => {
    const req = route.request(), url = new URL(req.url()), path = url.pathname
    const nome = path.split('/').at(-1)
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
    if (path === '/rest/v1/matches' && url.searchParams.get('select') === 'id,jornada_id,jornadas(numero,nome)') {
      assert.equal(req.method(), 'GET')
      return json([jogoTerminado, outroJogo].map(id => ({ id, jornada_id: jornada, jornadas: { numero: 1, nome: 'Jornada 1' } })))
    }
    if (!['contar_notificacoes_nao_lidas', 'obter_notificacoes', 'obter_destinos_das_notificacoes', 'obter_jogos_das_notificacoes', 'marcar_notificacao_lida', 'marcar_todas_notificacoes_lidas', 'desfazer_notificacoes_lidas'].includes(nome)) return route.fallback()
    assert.equal(req.method(), 'POST')
    const params = req.postDataJSON() || {}
    estado.chamadas.push({ method: req.method(), path })
    if (nome === 'contar_notificacoes_nao_lidas') return json(estado.avisos.filter(n => !n.lida).length)
    if (nome === 'obter_notificacoes') return estado.falharLeitura ? json({ message: 'Falha controlada de leitura' }, 503) : json(estado.avisos)
    if (nome === 'obter_destinos_das_notificacoes' || nome === 'obter_jogos_das_notificacoes') {
      assert.deepEqual(params.p_notificacao_ids, estado.avisos.map(n => n.id))
      if (nome === 'obter_destinos_das_notificacoes' && ['fallback', 'indisponiveis'].includes(estado.destinos)) return json({ code: 'PGRST202', message: 'Função atual indisponível neste cenário' }, 404)
      if (estado.destinos === 'indisponiveis') return json({ message: 'Destinos indisponíveis neste cenário' }, 503)
      if (estado.destinos === 'invalidos') return json(estado.avisos.map(n => ({ notificacao_id: n.id, jogo_id: 'javascript:alert(1)', jornada_id: jornada })))
      return json(estado.avisos.filter(n => n.tipo.startsWith('match_result')).map(n => ({ notificacao_id: n.id, jogo_id: n.id.endsWith('000005') ? outroJogo : jogoTerminado, jornada_id: jornada })))
    }
    if (estado.falharMarcacao) return json({ message: 'Falha controlada de marcação' }, 503)
    estado.leituras.push({ nome, params })
    if (nome === 'marcar_notificacao_lida') {
      const aviso = estado.avisos.find(n => n.id === params.p_notificacao_id)
      assert.ok(aviso, 'A aplicação só deve marcar um aviso recebido')
      const alterou = !aviso.lida
      aviso.lida = true
      return json(alterou)
    }
    if (nome === 'marcar_todas_notificacoes_lidas') {
      estado.marcadosNoLote = estado.avisos.filter(n => !n.lida).map(n => n.id)
      for (const n of estado.avisos) n.lida = true
      return json({ total: estado.marcadosNoLote.length, lote })
    }
    assert.equal(params.p_lote, lote)
    for (const n of estado.avisos) if (estado.marcadosNoLote.includes(n.id)) n.lida = false
    return json(estado.marcadosNoLote.length)
  })
  return estado
}
