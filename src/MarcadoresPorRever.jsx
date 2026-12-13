import { idadeRevisao, vigiarRegresso } from './atualizacao'
import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { jogosSemLigacao, resumirPesquisa, mensagemPesquisa } from './diagnosticoMarcadores.js'
import { anoDaEpoca, competicoes } from './competicoesOficiais.js'

const dataLisboa = new Intl.DateTimeFormat('pt-PT', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Lisbon',
})

async function carregarMarcadores(epocaId, signal) {
  const consulta = supabase.rpc('obter_estado_recolha_marcadores', { p_epoca: epocaId })
  const { data, error } = await (signal ? consulta.abortSignal(signal) : consulta)
  if (error) throw error
  return data
}

export default function MarcadoresPorRever({ epocaId, jogos, jornadas, ocupado, aoRever, atualizarJogos }) {
  const [marcadores, setMarcadores] = useState(null)
  const [aConsultar, setAConsultar] = useState(false)
  const [erro, setErro] = useState('')
  const [pesquisa, setPesquisa] = useState(null)
  const [ultimaTentativa, setUltimaTentativa] = useState(null)
  const [erroPesquisa, setErroPesquisa] = useState('')
  const [competicao,setCompeticao]=useState('SA')
  const [ano,setAno]=useState(anoDaEpoca)
  const [associar,setAssociar]=useState(false)
  const [propostas,setPropostas]=useState(null)
  const [erroAssociar,setErroAssociar]=useState('')
  const [notaAssociar,setNotaAssociar]=useState('')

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
    const parar = vigiarRegresso(atualizar, 60000)
    return () => {
      parar()
      pedido?.abort()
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

  async function associarJogos(previa) {
    if(associar||aConsultar||ocupado)return
    setAssociar(true);setErroAssociar('');setNotaAssociar('')
    try {
      const {data,error}=await supabase.functions.invoke('sincronizar-calendario',{
        body:{acao:'associar-manuais',epocaId,competicao,ano:Number(ano),previa,
          ...(!previa?{ids:propostas.filter(p=>p.estado==='seguro').map(p=>p.oficial.id),
            destinos:Object.fromEntries(propostas.filter(p=>p.estado==='seguro').map(p=>[p.oficial.id,p.jogoId]))}:{})}
      })
      if(error||!Array.isArray(data?.jogos)){
        const resposta=error?.context instanceof Response?await error.context.json().catch(()=>null):null
        throw new Error(resposta?.erro||'Não foi possível consultar os jogos oficiais.')
      }
      setPropostas(data.jogos)
      if(!previa){await atualizarJogos();setNotaAssociar(data.associados+' jogo(s) associado(s). Consulta agora os marcadores.')}
    }catch(e){setErroAssociar(e.message);setPropostas(null)}
    finally{setAssociar(false)}
  }
  const manuais=jogos.filter(j=>j.status==='scheduled'&&j.jornada_id&&j.football_data_match_id==null)
  const semLigacao = jogosSemLigacao(jogos)
  const porId = new Map(jogos.map(jogo => [jogo.id, jogo]))
  const jornadasPorId = new Map(jornadas.map(jornada => [jornada.id, jornada]))
  const porRever = (marcadores?.porRever || []).flatMap(marcador => {
    const jogo = porId.get(marcador.jogo_id)
    const jornada = jornadasPorId.get(jogo?.jornada_id)
    if (!jornada || jogo.football_data_match_id !== marcador.fornecedor_id ||
      (jogo.status === 'finished' && jogo.home_score != null && jogo.away_score != null)) return []
    return [{ marcador, jogo, jornada, minutos: idadeRevisao(marcador.consultadoEm) }]
  })

  const atrasados = porRever.filter(item => item.minutos >= 15).length
  return (
    <details className="pl-jornadas-pendencia">
      <summary>Marcadores oficiais por rever{marcadores ? ` (${porRever.length})` : ''}{atrasados > 0 && <strong> · {atrasados} em espera há pelo menos 15 min</strong>}</summary>
      <p>Os marcadores da Football-Data.org ficam aqui até confirmares a publicação de cada jogo.</p>
      <button type="button" className="pl-jornadas-botao-secundario"
        disabled={ocupado || aConsultar || associar} onClick={consultar}>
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
      {manuais.length>0&&<details className="pl-jornadas-pendencia">
        <summary>Associar jogos manuais ao fornecedor ({manuais.length})</summary>
        <p>Escolhe a competição oficial. Só são propostas ligações quando as duas equipas e a hora de início coincidem exatamente. Jogos ambíguos ficam por rever.</p>
        <div className="pl-jornadas-campos">
          <label>Competição oficial <select className="pl-jornadas-input" value={competicao} disabled={associar} onChange={e=>{setCompeticao(e.target.value);setPropostas(null);setNotaAssociar('')}}>{competicoes.map(([id,nome])=><option key={id} value={id}>{nome}</option>)}</select></label>
          <label>Ano da época oficial <input className="pl-jornadas-input" type="number" min="2000" max="2100" value={ano} disabled={associar} onChange={e=>{setAno(e.target.value);setPropostas(null);setNotaAssociar('')}}/></label>
          <button type="button" className="pl-jornadas-botao-secundario" disabled={ocupado||associar||aConsultar||!ano} onClick={()=>associarJogos(true)}>Procurar correspondências</button>
        </div>
        {associar&&<p role="status">A verificar o calendário oficial…</p>}
        {erroAssociar&&<p role="alert">{erroAssociar}</p>}
        {notaAssociar&&<p role="status">{notaAssociar}</p>}
        {propostas&&<>
          <ul>{propostas.map(p=><li key={p.jogoId}>{p.casa} vs {p.fora} — {p.estado==='seguro'?'Correspondência exata: '+p.oficial.casa+' vs '+p.oficial.fora:p.estado==='associado'?'Associado':p.estado==='duplicado'?'Possível duplicado — rever':p.estado==='ambiguo'?'Ambíguo — rever':p.estado==='rever'?'Jogo alterado — rever':'Sem correspondência nesta competição'}</li>)}</ul>
          {propostas.some(p=>p.estado==='seguro')&&<button type="button" className="pl-jornadas-botao-secundario" disabled={ocupado||associar||aConsultar} onClick={()=>associarJogos(false)}>Associar correspondências exatas</button>}
        </>}
        <p>Não são criados encontros nem publicados resultados. O horário original e os prognósticos mantêm-se.</p>
      </details>}
      {porRever.map(({ jogo, jornada, marcador, minutos }) => (
        <div key={jogo.id} className="pl-jornadas-jogo pl-jornadas-marcador-revisao">
          <div>
            <span className="pl-jornadas-contagem">{jornada.nome || `Jornada ${jornada.numero}`}</span>
            <div>{jogo.home_team} <strong>{marcador.casa} – {marcador.fora}</strong> {jogo.away_team}</div>
            {minutos != null && <p>Consulta há {minutos} min · aguarda confirmação</p>}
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
