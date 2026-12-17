import { supabase } from './supabase'
import { analisar, valido } from './analiseC.js'
export async function carregar(c, s, uid, signal) {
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
        .select('id')
        .eq('competition_id', c)
        .eq('status', 'active')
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
  const [ativa, tabela, rondas, js] = await Promise.all([
    epoca(),
    ler(supabase.rpc('obter_classificacao', { p_competition_id: c })),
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
    (await epoca()).id !== s ||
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
