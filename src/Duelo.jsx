import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import IconePainel from './IconePainel'
import './duelosConquistas.css'
import { DesafiosJornada } from './Competitividade'


function AvatarDuelo({ nome }) {
  const partes = String(nome || '').trim().split(/\s+/).filter(Boolean)
  const iniciais = partes.length ? (partes.length === 1 ? Array.from(partes[0]).slice(0, 2).join('') : Array.from(partes[0])[0] + Array.from(partes.at(-1))[0]).toLocaleUpperCase('pt-PT') : '—'
  return <span className="pl-duelo-avatar" aria-hidden="true">{iniciais}</span>
}

function taxaAcerto(jogador) {
  return jogador.pontuados > 0
    ? `${(100 * (jogador.exatos + jogador.soTendencia) / jogador.pontuados).toFixed(1).replace('.', ',')}%`
    : '—'
}

function resumoDiferenca(eu, outro) {
  if (!eu.pontuados && !outro.pontuados) return 'Ainda não existem prognósticos pontuados para comparar.'
  const diferenca = eu.pontos - outro.pontos
  if (diferenca === 0) return 'Têm os mesmos pontos nesta época.'
  const quantidade = Math.abs(diferenca)
  return `Tens ${quantidade} ${quantidade === 1 ? 'ponto' : 'pontos'} ${diferenca > 0 ? 'a mais' : 'a menos'} nesta época.`
}

function validarDuelo(data, competicaoId, userId, adversarioId, epocaId) {
  if (!data || data.versao !== 1 || data.competicaoId !== competicaoId ||
      data.utilizadorId !== userId || !data.epoca?.id ||
      (epocaId && data.epoca.id !== epocaId) ||
      (adversarioId && data.adversarioId !== adversarioId) ||
      data.adversarioId === userId ||
      !Array.isArray(data.participantes) || !Array.isArray(data.epocas) ||
      !Array.isArray(data.jogadores) || !Array.isArray(data.jornadas)) {
    throw new Error('A comparação recebida não corresponde à seleção atual.')
  }
  const ids = new Set(data.jogadores.map(j => j.id))
  if (!ids.has(userId) || ids.size !== data.jogadores.length ||
      data.jogadores.length !== (data.adversarioId ? 2 : 1) ||
      (data.adversarioId && (!ids.has(data.adversarioId) || !data.participantes.some(p => p.id === data.adversarioId)))) {
    throw new Error('Não foi possível identificar os participantes da comparação.')
  }
  for (const j of data.jogadores) {
    for (const campo of ['pontos', 'pontuados', 'exatos', 'soTendencia', 'errados', 'semPrognostico']) {
      if (!Number.isSafeInteger(j[campo]) || j[campo] < 0) throw new Error('Os dados da comparação são inválidos.')
    }
    if (j.exatos + j.soTendencia + j.errados !== j.pontuados) throw new Error('Os totais da comparação não coincidem.')
  }
  for (const j of data.jornadas) {
    for (const campo of ['jogos', 'terminados', 'meusPontos', 'outrosPontos']) {
      if (!Number.isSafeInteger(j[campo]) || j[campo] < 0) throw new Error('Os dados por jornada são inválidos.')
    }
  }
  return data
}

export default function Duelo({ competicaoId, adversarioInicial = null, epocaInicial = null }) {
  const [selecao, setSelecao] = useState(() => adversarioInicial ? { competicaoId, epocaId: epocaInicial, adversarioId: adversarioInicial } : null)
  const [atualizacao, setAtualizacao] = useState(0)
  const [estado, setEstado] = useState(null)
  const [catalogo, setCatalogo] = useState(null)
  const epocaId = selecao?.competicaoId === competicaoId ? selecao?.epocaId ?? null : null
  const adversarioId = selecao?.competicaoId === competicaoId ? selecao?.adversarioId ?? null : null
  const chave = JSON.stringify([competicaoId, epocaId, adversarioId, atualizacao])

  useEffect(() => {
    let ativo = true
    const controller = new AbortController()
    async function carregar() {
      try {
        if (!competicaoId) throw new Error('Não foi possível identificar a competição. Volta ao painel e tenta novamente.')
        const { data: auth, error: erroAuth } = await supabase.auth.getUser()
        if (!ativo) return
        if (erroAuth || !auth?.user) throw new Error('Inicia sessão para consultar o Duelo.')
        const { data, error } = await supabase.rpc('obter_duelo', {
          p_competition_id: competicaoId,
          p_opponent_id: adversarioId || null,
          p_season_id: epocaId || null,
        }).abortSignal(controller.signal)
        if (!ativo) return
        if (error) {
          if (error.code === 'P0002') throw new Error('Não foi encontrada uma época disponível para esta seleção.')
          if (error.code === 'P0003') throw new Error('Existe mais de uma época ativa. O administrador deve verificar as épocas.')
          throw error
        }
        const dados = validarDuelo(data, competicaoId, auth.user.id, adversarioId, epocaId)
        setCatalogo({ competicaoId, participantes: dados.participantes, epocas: dados.epocas,
          adversarioId: dados.adversarioId })
        setEstado({ chave, dados, erro: '' })
      } catch (erro) {
        if (ativo) setEstado({ chave, dados: null, erro: erro.message || 'Não foi possível carregar o Duelo.' })
      }
    }
    carregar()
    return () => { ativo = false; controller.abort() }
  }, [competicaoId, epocaId, adversarioId, atualizacao, chave])

  const aCarregar = estado?.chave !== chave
  const dados = !aCarregar && !estado?.erro ? estado?.dados : null
  const erro = !aCarregar ? estado?.erro : ''
  const opcoes = catalogo?.competicaoId === competicaoId ? catalogo : null
  const adversarioEscolhido = adversarioId || opcoes?.adversarioId || ''
  const eu = dados?.jogadores.find(j => j.id === dados.utilizadorId)
  const outro = dados?.jogadores.find(j => j.id === dados.adversarioId)
  const maximo = Math.max(1, ...(dados?.jornadas || []).flatMap(j => [j.meusPontos, j.outrosPontos]))
  const linhas = eu && outro ? [
    ['Pontos totais', eu.pontos, outro.pontos],
    ['Resultados exatos', eu.exatos, outro.exatos],
    ['Só tendência', eu.soTendencia, outro.soTendencia],
    ['Prognósticos errados', eu.errados, outro.errados],
    ['Prognósticos pontuados', eu.pontuados, outro.pontuados],
    ['Taxa de acerto', taxaAcerto(eu), taxaAcerto(outro)],
    ['Terminados sem prognóstico', eu.semPrognostico, outro.semPrognostico],
  ] : []

  function escolher(epoca, adversario) {
    setSelecao({ competicaoId, epocaId: epoca || null, adversarioId: adversario || null })
  }

  return (
    <div className="pl-duelo">
      <header className="pl-dc-header"><p className="pl-dc-kicker">Arena de competição</p><h2>Frente a frente</h2></header>
      <p className="pl-duelo-nota">Compara o teu desempenho com outro participante. Esta comparação não atribui pontos extra nem altera a classificação.</p>
      <div className="pl-duelo-controlos">
        {opcoes?.epocas.length > 0 && <div className="pl-duelo-campo">
          <label htmlFor="pl-duelo-epoca">Época</label>
          <select id="pl-duelo-epoca" value={epocaId || ''} onChange={e => escolher(e.target.value, adversarioEscolhido)}>
            <option value="">Época ativa</option>
            {opcoes.epocas.map(e => <option key={e.id} value={e.id}>{e.nome}{e.teste ? ' — Teste' : ''}</option>)}
          </select>
        </div>}
        {opcoes?.participantes.length > 0 && <div className="pl-duelo-campo">
          <label htmlFor="pl-duelo-participante">Comparar com</label>
          <select id="pl-duelo-participante" value={adversarioEscolhido} onChange={e => escolher(epocaId, e.target.value)}>
            {opcoes.participantes.map((p, indice) => <option key={p.id} value={p.id}>
              {p.nome}{opcoes.participantes.filter(outroNome => outroNome.nome === p.nome).length > 1 ? ` (participante ${indice + 1})` : ''}
            </option>)}
          </select>
        </div>}
        <button type="button" disabled={aCarregar} onClick={() => {
          escolher(epocaId, adversarioEscolhido)
          setAtualizacao(v => v + 1)
        }}><IconePainel nome="atualizar" tamanho={17} /> Atualizar</button>
      </div>
      {aCarregar && <p role="status">A carregar comparação...</p>}
      {erro && <div className="pl-duelo-erro" role="alert"><p>{erro}</p>
        <button type="button" onClick={() => { setSelecao(null); setCatalogo(null); setAtualizacao(v => v + 1) }}>Repor seleção</button>
      </div>}
      {competicaoId && <DesafiosJornada key={competicaoId} competicaoId={competicaoId}
        adversario={outro} epocaId={dados?.epoca.id} atualizacao={atualizacao} />}
      {dados && <>
        {dados.epoca.teste && <p className="pl-duelo-aviso"><strong>Época de teste: {dados.epoca.nome}</strong><br />Estes dados não contam para o ranking histórico oficial.</p>}
        {!outro && <div className="pl-duelo-painel"><p>Ainda não existe outro participante aprovado nesta competição para comparar contigo.</p></div>}
        {eu && outro && <>
          <section className="pl-duelo-painel pl-duelo-arena">
            <div className="pl-dc-card-heading"><div><p className="pl-dc-kicker">Duelo individual</p><h3>{dados.epoca.nome}</h3></div><span className="pl-dc-icone"><IconePainel nome="duelo" /></span></div>
            <div className="pl-duelo-confronto">
              <div className="pl-duelo-jogador"><AvatarDuelo nome={eu.nome} /><h3>{eu.nome}</h3><span className="pl-duelo-tag">Tu</span><strong>{eu.pontos}</strong><span>pontos · {eu.pontuados} prognósticos pontuados</span></div>
              <span className="pl-duelo-vs" aria-hidden="true">VS</span>
              <div className="pl-duelo-jogador outro"><AvatarDuelo nome={outro.nome} /><h3>{outro.nome}</h3><span className="pl-duelo-tag">Adversário</span><strong>{outro.pontos}</strong><span>pontos · {outro.pontuados} prognósticos pontuados</span></div>
            </div>
            <div className="pl-duelo-balanca" aria-hidden="true"><span style={{ width: `${eu.pontos + outro.pontos > 0 ? 100 * eu.pontos / (eu.pontos + outro.pontos) : 50}%` }} /></div>
            <p className="pl-duelo-diferenca">{resumoDiferenca(eu, outro)}</p>
          </section>
          <section className="pl-duelo-painel">
            <p className="pl-dc-kicker">Desempenho</p><h3>Comparação da época</h3>
            <div className="pl-duelo-scroll"><table>
              <thead><tr><th scope="col">Indicador</th><th scope="col">{eu.nome} (tu)</th><th scope="col">{outro.nome}</th></tr></thead>
              <tbody>{linhas.map(([titulo, meu, deles]) => <tr key={titulo}><th scope="row">{titulo}</th><td className="pl-duelo-valor-eu">{meu}</td><td className="pl-duelo-valor-outro">{deles}</td></tr>)}</tbody>
            </table></div>
            <p className="pl-duelo-nota">Só contam jogos terminados com resultado registado. A taxa de acerto inclui resultados exatos e tendências corretas, divididos pelos prognósticos pontuados de cada pessoa.
              Podem ter quantidades diferentes de prognósticos. As ausências não são contadas como erros. Os pontos já incluem os jogos bónus.</p>
          </section>
          <section className="pl-duelo-painel">
            <p className="pl-dc-kicker">Histórico</p><h3>Pontos por jornada</h3>
            {!dados.jornadas.length && <p>Esta época não tem jornadas registadas para comparar.</p>}
            {dados.jornadas.map(j => <div className="pl-duelo-ronda" key={j.id}>
              <h4>{j.nome || `Jornada ${j.numero ?? 'sem número'}`} <span className="pl-duelo-nota">· {j.concluida ? 'Concluída' : `${j.terminados}/${j.jogos} jogos terminados`}</span></h4>
              {[[eu.nome + ' (tu)', j.meusPontos, ''], [outro.nome, j.outrosPontos, 'outro']].map(([nome, pontos, classe]) =>
                <div className="pl-duelo-barra-linha" key={classe || 'eu'}>
                  <span>{nome}</span><div className="pl-duelo-barra-fundo" aria-hidden="true"><div className={`pl-duelo-barra ${classe}`} style={{ width: `${100 * pontos / maximo}%` }} /></div>
                  <strong aria-label={`${pontos} pontos`}>{pontos}</strong>
                </div>)}
            </div>)}
            <p className="pl-duelo-nota">Nas jornadas por concluir, os valores são parciais e incluem apenas os jogos terminados. Usa Atualizar para consultar novos resultados.</p>
          </section>
        </>}
      </>}
    </div>
  )
}
