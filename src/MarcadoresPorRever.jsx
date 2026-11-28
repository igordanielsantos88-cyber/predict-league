import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { jogosSemLigacao, resumirPesquisa, mensagemPesquisa } from './diagnosticoMarcadores.js'

const dataLisboa = new Intl.DateTimeFormat('pt-PT', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Lisbon',
})

async function carregarMarcadores(epocaId, signal) {
  const consulta = supabase.rpc('obter_estado_recolha_marcadores', { p_epoca: epocaId })
  const { data, error } = await (signal ? consulta.abortSignal(signal) : consulta)
  if (error) throw error
  return data
}

export default function MarcadoresPorRever({ epocaId, jogos, jornadas, ocupado, aoRever }) {
  const [marcadores, setMarcadores] = useState(null)
  const [aConsultar, setAConsultar] = useState(false)
  const [erro, setErro] = useState('')
  const [pesquisa, setPesquisa] = useState(null)
  const [ultimaTentativa, setUltimaTentativa] = useState(null)
  const [erroPesquisa, setErroPesquisa] = useState('')

  useEffect(() => {
    let pedido
    async function atualizar() {
      pedido?.abort()
      const atual = new AbortController()
      pedido = atual
      try {
        const lista = await carregarMarcadores(epocaId, atual.signal)
        if (!atual.signal.aborted) {
          setMarcadores(lista)
          setErro('')
        }
      } catch {
        if (!atual.signal.aborted) setErro('Não foi possível carregar os marcadores por rever.')
      }
    }
    atualizar()
    const intervalo = setInterval(atualizar, 60000)
    window.addEventListener('focus', atualizar)
    return () => {
      pedido?.abort()
      clearInterval(intervalo)
      window.removeEventListener('focus', atualizar)
    }
  }, [epocaId])

  async function consultar() {
    setAConsultar(true)
    setErro('')
    setErroPesquisa('')
    setPesquisa(null)
    const iniciada = new Date().toISOString()
    setUltimaTentativa(iniciada)
    try {
      const { data, error } = await supabase.functions.invoke('sincronizar-calendario', {
        body: { epocaId, acao: 'recolher-marcadores' },
      })
      if (error || !Number.isInteger(data?.novos)) {
        const resposta = error?.context instanceof Response ? await error.context.json().catch(() => null) : null
        throw new Error(resposta?.erro || 'Não foi possível consultar a Football-Data.org.')
      }
      const lista = await carregarMarcadores(epocaId)
      setMarcadores(lista)
      setPesquisa(resumirPesquisa(data, marcadores, lista, iniciada, new Date().toISOString()))
    } catch (e) {
      setErroPesquisa(e.message || 'Não foi possível atualizar os marcadores.')
    } finally {
      setAConsultar(false)
    }
  }

  const semLigacao = jogosSemLigacao(jogos)
  const porId = new Map(jogos.map(jogo => [jogo.id, jogo]))
  const jornadasPorId = new Map(jornadas.map(jornada => [jornada.id, jornada]))
  const porRever = (marcadores?.porRever || []).flatMap(marcador => {
    const jogo = porId.get(marcador.jogo_id)
    const jornada = jornadasPorId.get(jogo?.jornada_id)
    if (!jornada || jogo.football_data_match_id !== marcador.fornecedor_id ||
      (jogo.status === 'finished' && jogo.home_score != null && jogo.away_score != null)) return []
    return [{ marcador, jogo, jornada }]
  })

  return (
    <details className="pl-jornadas-pendencia">
      <summary>Marcadores oficiais por rever{marcadores ? ` (${porRever.length})` : ''}</summary>
      <p>Os marcadores da Football-Data.org ficam aqui até confirmares a publicação de cada jogo.</p>
      <button type="button" className="pl-jornadas-botao-secundario"
        disabled={ocupado || aConsultar} onClick={consultar}>
        {aConsultar ? 'A consultar…' : 'Consultar agora'}
      </button>
      {erro && <p role="alert">{erro}</p>}
      {ultimaTentativa && <p className="pl-jornadas-contagem">Última pesquisa manual nesta sessão: <time dateTime={ultimaTentativa}>{dataLisboa.format(new Date(ultimaTentativa))}</time></p>}
      {erroPesquisa && <p role="alert">{erroPesquisa}</p>}
      {pesquisa && <div role="status" className="pl-jornadas-contagem">
        <p>{mensagemPesquisa(pesquisa)}</p>
        <p>Novos marcadores: <strong>{pesquisa.novos}</strong> · Falhas: <strong>{pesquisa.falhas}</strong></p>
        <p>Jogos consultados: <strong>{pesquisa.consultas ?? 'Não contabilizados pelo servidor'}</strong></p>
      </div>}
      {!marcadores && !erro && <p role="status">A carregar marcadores…</p>}
      {marcadores && !porRever.length && <p>Não há marcadores por rever.</p>}
      {marcadores && (
        <p className="pl-jornadas-contagem">
          {marcadores.ultimaConsulta ? <>Última consulta registada a um jogo em <time dateTime={marcadores.ultimaConsulta}>
            {dataLisboa.format(new Date(marcadores.ultimaConsulta))}
          </time></> : 'Sem consultas registadas nesta época.'}
        </p>
      )}
      {semLigacao.length > 0 && <details open>
        <summary>Jogos por fechar sem ligação ao fornecedor ({semLigacao.length})</summary>
        <p>Estes encontros foram adicionados sem identificador oficial. A pesquisa automática não os consegue consultar. Confirma a ligação ao jogo oficial ou introduz o resultado manualmente.</p>
        <ul>{semLigacao.map(jogo => <li key={jogo.id}>{jogo.home_team} vs {jogo.away_team} · <time dateTime={jogo.kickoff}>{dataLisboa.format(new Date(jogo.kickoff))}</time></li>)}</ul>
      </details>}
      {porRever.map(({ jogo, jornada, marcador }) => (
        <div key={jogo.id} className="pl-jornadas-jogo pl-jornadas-marcador-revisao">
          <div>
            <span className="pl-jornadas-contagem">{jornada.nome || `Jornada ${jornada.numero}`}</span>
            <div>{jogo.home_team} <strong>{marcador.casa} – {marcador.fora}</strong> {jogo.away_team}</div>
            {marcador.houve_desempate && <small>Marcador dos 90 minutos</small>}
          </div>
          <button type="button" className="pl-jornadas-botao-secundario" disabled={ocupado}
            onClick={() => aoRever(jogo, marcador)}>Rever marcador</button>
        </div>
      ))}
      {marcadores && (
        <details>
          <summary>Aguardam marcador da Football-Data.org ({marcadores.emEspera.length})</summary>
          {marcadores.emEspera.length ? (
            <ul>
              {marcadores.emEspera.map(jogo => (
                <li key={jogo.jogoId}>
                  {jogo.casa} vs {jogo.fora}{' · '}
                  {jogo.consultadoEm ? <>Consultado em <time dateTime={jogo.consultadoEm}>
                    {dataLisboa.format(new Date(jogo.consultadoEm))}
                  </time></> : 'Por consultar'}
                </li>
              ))}
            </ul>
          ) : <p>Nenhum jogo nesta lista.</p>}
        </details>
      )}
    </details>
  )
}
