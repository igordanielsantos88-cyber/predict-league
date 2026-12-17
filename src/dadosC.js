import { analisar, valido } from './analiseC.js'
export async function carregar(c, s, uid, signal, supabase) {
  async function ler(q) {
    const { data, error, count } = await q.abortSignal(signal)
    if (error || !data || (count != null && data.length !== count))
      throw Error()
    return data
  }
  const epoca = () =>
    ler(
      supabase
        .from('seasons')
        .select('id,status,is_test')
        .eq('competition_id', c)
        .eq('id', s)
        .single(),
    )
  const jogos = () =>
    ler(
      supabase
        .from('matches')
        .select(
          'id,jornada_id,kickoff,status,home_team,away_team,home_score,away_score,is_bonus',
          { count: 'exact' },
        )
        .eq('competition_id', c)
        .eq('season_id', s)
        .order('id'),
    )
  const ativa = await epoca()
  if (
    ativa.id !== s ||
    ativa.is_test !== false ||
    !['active', 'completed'].includes(ativa.status)
  )
    throw Error()
  async function arquivo() {
    const duelo = async (id) => {
      const d = await ler(
        supabase.rpc('obter_duelo', {
          p_competition_id: c,
          p_season_id: s,
          p_opponent_id: id,
        }),
      )
      if (
        d.epoca?.id !== s ||
        d.utilizadorId !== uid ||
        d.competicaoId !== c ||
        d.epoca.teste
      )
        throw Error()
      return d
    }
    const primeiro = await duelo(null)
    const mapa = new Map(primeiro.jogadores.map((j) => [j.id, j]))
    const faltam = primeiro.participantes.filter((x) => !mapa.has(x.id))
    for (let i = 0; i < faltam.length; i += 4) {
      await Promise.all(
        faltam.slice(i, i + 4).map(async (x) => {
          const r = await duelo(x.id)
          const j = r.jogadores.find((j) => j.id === x.id)
          if (!j) throw Error()
          mapa.set(x.id, j)
        }),
      )
    }
    return [...mapa.values()]
      .map((j) => ({
        user_id: j.id,
        jogador: j.nome,
        pontos: j.pontos,
        resultados_exatos: j.exatos,
        jogos_pontuados: j.pontuados,
      }))
      .sort(
        (a, b) =>
          b.pontos - a.pontos ||
          b.resultados_exatos - a.resultados_exatos ||
          a.jogador.localeCompare(b.jogador, 'pt'),
      )
  }
  const [tabela, rondas, js] = await Promise.all([
    ativa.status === 'active'
      ? ler(supabase.rpc('obter_classificacao', { p_competition_id: c }))
      : arquivo(),
    ler(
      supabase
        .from('jornadas')
        .select('id,numero', { count: 'exact' })
        .eq('season_id', s),
    ),
    jogos(),
  ])
  if (ativa.id !== s || !tabela.some((x) => x.user_id === uid)) throw Error()
  const ids = js.filter(valido).map((j) => j.id),
    ps = []
  for (let i = 0; i < ids.length; i += 20) {
    const lote = ids.slice(i, i + 20)
    ps.push(
      ...(await ler(
        supabase
          .from('predictions')
          .select('match_id,user_id,home_goals,away_goals', { count: 'exact' })
          .in('match_id', lote),
      )),
    )
  }
  if (
    (await epoca()).status !== ativa.status ||
    JSON.stringify(js) !== JSON.stringify(await jogos())
  )
    throw Error()
  const dados = analisar(tabela, js, ps, rondas)
  if (
    dados.jogadores.some(
      (a, i) =>
        a.n !== Number(tabela[i].jogos_pontuados) ||
        a.e !== Number(tabela[i].resultados_exatos),
    )
  )
    throw Error()
  const numeros = js
    .filter(valido)
    .map((j) => rondas.find((r) => r.id === j.jornada_id)?.numero)
  if (numeros.some((n) => !Number.isInteger(n))) throw Error()
  return { ...dados, total: ids.length, numeros }
}
