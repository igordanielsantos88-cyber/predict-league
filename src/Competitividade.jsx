import { useState } from 'react'
import { supabase } from './supabase'
import { useConsulta } from './useConsultaCompetitiva'
import './competitividade.css'

export function FormaRecente({ competicaoId, carregar, versao, abrirPerfil }) {
  const resposta = useConsulta('obter_forma_recente', { p_competition_id: competicaoId },
    versao, Boolean(competicaoId) && !carregar)
  const forma = resposta?.data
  return <section className="pl-competitiva pl-liga-tabela-container" aria-label="Forma recente">
    <div className="pl-liga-tabela-heading"><h3>Forma recente</h3></div>
    {!competicaoId ? <p role="alert">Competição indisponível.</p>
      : !resposta ? <p role="status">A carregar forma recente…</p>
        : (resposta.error || !forma) ? <p role="alert">Não foi possível carregar a forma recente. Usa Atualizar para tentar novamente.</p>
          : forma.jogos.length === 0 ? <p>Ainda não há jogos com resultado publicado nesta época.</p>
            : <>
              <p>{forma.jogos.length === 5 ? 'Últimos cinco jogos' : `Jogos com resultado publicado nesta época: ${forma.jogos.length}`}. Ordem por pontos e resultados exatos.</p>
              <div className="pl-liga-tabela-scroll"><table className="pl-liga-tabela">
                <thead><tr><th scope="col">Pos.</th><th scope="col">Jogador</th><th scope="col">Pts</th><th scope="col">Exatos</th></tr></thead>
                <tbody>{forma.jogadores.map(jogador => <tr key={jogador.id} className={jogador.id === forma.utilizadorId ? 'pl-liga-eu' : undefined}>
                  <td>{jogador.lugar}.º</td>
                  <td>
                    <button className="pl-liga-perfil-link pl-forma-nome" type="button" onClick={() => abrirPerfil(jogador.id)}>
                      {jogador.nome}{jogador.id === forma.utilizadorId && <span className="pl-liga-eu-etiqueta">Tu</span>}
                    </button>
                    <ul className="pl-forma-jogos" aria-label="Pontos do jogo mais antigo para o mais recente">
                      {jogador.jogos.map((pontos, index) => {
                        const jogo = forma.jogos[index]
                        const descricao = `${jogo.casa} – ${jogo.fora}: ${pontos == null ? 'sem prognóstico' : pontos + ' pts'}`
                        return <li key={jogo.id} title={descricao} aria-label={descricao}>{pontos ?? '–'}</li>
                      })}
                    </ul>
                  </td>
                  <td className="pl-liga-pontos">{jogador.pontos}</td><td>{jogador.exatos}</td>
                </tr>)}</tbody>
              </table></div>
              <p>Da esquerda para a direita, do jogo mais antigo ao mais recente. «–» indica um jogo sem prognóstico.</p>
            </>}
  </section>
}

const prazoLocal = new Intl.DateTimeFormat('pt-PT', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Lisbon' })

function resumoDesafio(desafio, souAutor) {
  if (desafio.estado === 'concluido') {
    const [meus, outros] = souAutor ? [desafio.autor_pontos, desafio.adversario_pontos] : [desafio.adversario_pontos, desafio.autor_pontos]
    return `${meus === outros ? 'Empate' : meus > outros ? 'Vitória' : 'Derrota'} · ${meus}–${outros} pts`
  }
  if (desafio.estado === 'pendente') return souAutor ? 'A aguardar resposta' : 'Convite recebido'
  return { aceite: 'Aceite · à espera dos resultados', expirado: 'Expirado', retirado: 'Retirado', recusado: 'Recusado', anulado: 'Anulado' }[desafio.estado]
}

export function DesafiosJornada({ competicaoId, adversario, epocaId, atualizacao }) {
  const [alteracao, setAlteracao] = useState(0)
  const [ocupado, setOcupado] = useState(false)
  const [aviso, setAviso] = useState(null)
  const resposta = useConsulta('obter_desafios_jornada', { p_competition_id: competicaoId },
    `${atualizacao}:${alteracao}`, Boolean(competicaoId))
  const dados = resposta?.data
  const proxima = dados?.proxima
  const desafios = dados?.desafios ?? []
  const podeConvidar = proxima && epocaId === proxima.epocaId && adversario &&
    !desafios.some(d => d.jornada_id === proxima.id && [d.autor, d.adversario].includes(adversario.id))

  async function agir(rpc, parametros, texto) {
    if (ocupado) return
    setOcupado(true)
    setAviso(null)
    try {
      const { error } = await supabase.rpc(rpc, { p_competition_id: competicaoId, ...parametros })
      if (error) {
        const esperados = ['22023', '23505', '42501']
        setAviso({ erro: true, texto: esperados.includes(error.code) ? error.message : 'Não foi possível guardar a alteração. Tenta novamente.' })
      } else {
        setAviso({ texto })
      }
    } finally {
      setAlteracao(n => n + 1)
      setOcupado(false)
    }
  }

  return <section className="pl-duelo-painel pl-competitiva" aria-label="Desafios da jornada">
    <h3>Desafios da jornada</h3>
    {!resposta && <p role="status">A carregar desafios…</p>}
    {resposta?.error && <p role="alert">Não foi possível carregar os desafios. Usa Atualizar para tentar novamente.</p>}
    {dados && <>
      {podeConvidar ? <div className="pl-competitiva-acoes">
        <p>Próxima jornada: <strong>{proxima.nome}</strong></p>
        <button type="button" disabled={ocupado} onClick={() => agir('convidar_para_jornada',
          { p_jornada_id: proxima.id, p_adversario: adversario.id }, 'Convite enviado.')}>
          Desafiar {adversario.nome}
        </button>
      </div> : !proxima && <p>Ainda não há uma jornada oficial disponível para novos desafios.</p>}
      <p>Os convites fecham no primeiro jogo. O resultado aparece quando a jornada estiver concluída.</p>
      {desafios.length > 0 && <ul className="pc-lista">{desafios.map(d => {
        const souAutor = d.autor === dados.utilizadorId
        const operacoes = souAutor ? [['retirado', 'Retirar convite']]
          : [['aceite', 'Aceitar'], ['recusado', 'Recusar']]
        return <li key={d.id}>
          <div className="pl-competitiva-acoes">
            <div><strong>{souAutor ? d.adversario_nome : d.autor_nome} · {d.jornada}</strong>
              <span>{resumoDesafio(d, souAutor)}</span>
              {d.estado === 'pendente' && <span>Até {prazoLocal.format(new Date(d.prazo))} (Lisboa)</span>}
            </div>
            {d.estado === 'pendente' && <div className="pl-competitiva-acoes">
              {operacoes.map(([decisao, nome]) => <button key={decisao} type="button" disabled={ocupado}
                onClick={() => agir('responder_desafio_jornada', { p_desafio_id: d.id, p_decisao: decisao },
                  decisao === 'aceite' ? 'Desafio aceite.' : 'Convite atualizado.')}>{nome}</button>)}
            </div>}
          </div>
        </li>
      })}</ul>}
      {!desafios.length && <p>Ainda não tens convites nem desafios nesta competição.</p>}
    </>}
    {aviso && <p role={aviso.erro ? 'alert' : 'status'}>{aviso.texto}</p>}
  </section>
}

const formatoSemana = new Intl.DateTimeFormat('pt-PT', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const formatoMes = new Intl.DateTimeFormat('pt-PT', { month: 'long', year: 'numeric', timeZone: 'UTC' })

export function Distincoes({ resposta, utilizadorId }) {
  if (!resposta) return <p role="status">A carregar distinções…</p>
  if (resposta.error) return <p role="alert">Não foi possível carregar as distinções. Usa Atualizar para tentar novamente.</p>
  const periodos = new Map()
  for (const linha of resposta.data.distincoes) {
    const chave = `${linha.tipo}:${linha.inicio}`
    if (!periodos.has(chave)) periodos.set(chave, [])
    periodos.get(chave).push(linha)
  }
  return <details className="pl-duelo-painel pl-competitiva-distincoes">
    <summary>Jogador da Semana e do Mês</summary>
    <p>Distinções por pontos e resultados exatos em períodos fechados, pela hora de Lisboa. Os empates são partilhados.</p>
    {!periodos.size && <p>Ainda não há distinções nesta época.</p>}
    <ul className="pc-lista">{[...periodos].map(([chave, vencedores]) => {
      const { tipo, inicio, pontos, exatos } = vencedores[0]
      const semanal = tipo === 'week'
      const data = (semanal ? formatoSemana : formatoMes).format(new Date(inicio + 'T00:00:00Z'))
      return <li key={chave}>
        <strong>{semanal ? 'Semana de ' : 'Mês de '}{data}{vencedores.length > 1 ? ' · Partilhada' : ''}</strong>
        <span>{vencedores.map(v => v.nome + (v.jogador === utilizadorId ? ' (tu)' : '')).join(', ')} · {pontos} pts · {exatos} exatos</span>
      </li>
    })}</ul>
  </details>
}
