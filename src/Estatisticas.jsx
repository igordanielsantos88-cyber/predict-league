import CentroC from './CentroC'
import DestaquesEpoca, { EvolucaoClassificacao } from './DestaquesEpoca'
import { competicoes } from './competicoesOficiais'
import { useEffect, useId, useState } from 'react'
import { supabase } from './supabase'
import IconePainel from './IconePainel'
import './estatisticas.css'


function percentagem(valor, total) {
  return total > 0 ? `${(100 * valor / total).toFixed(1).replace('.', ',')}%` : '—'
}

function DistribuicaoAcertos({ resumo }) {
  const total = resumo.jogosPontuados
  const partes = [
    ['Resultados exatos', resumo.exatos, '#e8c76a'],
    ['Só tendência', resumo.soTendencia, '#75c6ad'],
    ['Errados', resumo.errados, '#71839d'],
  ]
  let offset = 0
  return (
    <section className="pl-estatisticas-analise" aria-labelledby="pl-estatisticas-distribuicao">
      <p className="pl-estatisticas-kicker">Precisão</p>
      <h3 id="pl-estatisticas-distribuicao">Os teus acertos</h3>
      {total > 0 ? <div className="pl-estatisticas-donut-layout">
        <div className="pl-estatisticas-donut">
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r="48" stroke="#29384d" strokeWidth="12" fill="none" />
            {partes.map(([nome, valor, cor]) => {
              const tamanho = 100 * valor / total
              const inicio = offset
              offset += tamanho
              return <circle key={nome} cx="60" cy="60" r="48" pathLength="100" fill="none" stroke={cor} strokeWidth="12"
                strokeDasharray={`${tamanho} ${100 - tamanho}`} strokeDashoffset={-inicio} transform="rotate(-90 60 60)" />
            })}
          </svg>
          <div><strong>{percentagem(resumo.exatos + resumo.soTendencia, total)}</strong><span>Taxa de acerto</span></div>
        </div>
        <div className="pl-estatisticas-legenda">{partes.map(([nome, valor, cor]) => (
          <div key={nome}><span className="pl-estatisticas-legenda-cor" style={{ background: cor }} /><span>{nome}<small>{percentagem(valor, total)}</small></span><strong>{valor}</strong></div>
        ))}</div>
      </div> : <p>Ainda não tens prognósticos pontuados.</p>}
      <p className="pl-estatisticas-nota">A taxa de acerto inclui resultados exatos e tendências certas. Base: {total} prognósticos pontuados. Jogos terminados sem prognóstico: {resumo.semPrognostico}.</p>
    </section>
  )
}

function obterMelhoresJornadas(jornadas) {
  const concluidas = jornadas.filter(j => j.concluida && j.pontuados > 0)
  if (!concluidas.length) return []
  const maximo = Math.max(...concluidas.map(j => j.pontos))
  return concluidas.filter(j => j.pontos === maximo)
}

function validarDados(data, competicaoId, userId, epocaId) {
  if (!data || data.versao !== 1 || data.competicaoId !== competicaoId ||
      data.utilizadorId !== userId || !data.epoca?.id ||
      (epocaId && data.epoca.id !== epocaId) ||
      !Array.isArray(data.epocas) || !Array.isArray(data.jornadas) || !data.resumo) {
    throw new Error('A resposta das estatísticas não corresponde à seleção atual.')
  }
  const campos = ['totalJogos', 'jogosPontuados', 'pontos', 'exatos', 'soTendencia', 'errados',
    'semPrognostico', 'bonusPontuados', 'bonusPontos', 'bonusExatos', 'bonusSoTendencia', 'bonusErrados']
  for (const campo of campos) {
    if (!Number.isSafeInteger(data.resumo[campo]) || data.resumo[campo] < 0) {
      throw new Error('Foram recebidas estatísticas inválidas. Tenta atualizar.')
    }
  }
  const r = data.resumo
  if (r.exatos + r.soTendencia + r.errados !== r.jogosPontuados ||
      r.bonusExatos + r.bonusSoTendencia + r.bonusErrados !== r.bonusPontuados) {
    throw new Error('Os totais das estatísticas não coincidem. Tenta atualizar.')
  }
  return data
}

const nomesCompeticoes = Object.fromEntries(competicoes)

function DesempenhoPrognosticos({ competicaoId, epocaId }) {
  const [estado, setEstado] = useState(null)
  const [grupo, setGrupo] = useState('equipas')
  const [ordem, setOrdem] = useState('pontos')
  const [mostrarTodas, setMostrarTodas] = useState(false)
  const [tentativa, setTentativa] = useState(0)
  const dados = estado?.dados

  useEffect(() => {
    const pedido = new AbortController()
    async function carregar() {
      const { data, error } = await supabase.rpc('obter_desempenho_prognosticos', {
        p_competition_id: competicaoId, p_season_id: epocaId,
      }).abortSignal(pedido.signal)
      if (!pedido.signal.aborted) {
        const valido = !error && Array.isArray(data?.equipas) && Array.isArray(data?.competicoes)
        setEstado(valido ? { dados: data } : { erro: true })
      }
    }
    void carregar()
    return () => pedido.abort()
  }, [competicaoId, epocaId, tentativa])

  const linhas = [...(dados?.[grupo] || [])]
  if (ordem === 'acertos') {
    linhas.sort((a, b) => b.acertos / b.jogos - a.acertos / a.jogos || b.jogos - a.jogos)
  }

  return (
    <section className="pl-estatisticas-analise" aria-labelledby="pl-estatisticas-desempenho">
      <h3 id="pl-estatisticas-desempenho">Onde ganhas mais pontos</h3>
      {!estado && <p role="status">A carregar o desempenho…</p>}
      {estado?.erro && (
        <div className="pl-estatisticas-controlos">
          <p role="alert">Não foi possível carregar o desempenho.</p>
          <button type="button" onClick={() => {
            setEstado(null)
            setTentativa(valor => valor + 1)
          }}>Tentar novamente</button>
        </div>
      )}
      {dados && !dados.equipas.length && !dados.competicoes.length &&
        <p>Ainda não tens prognósticos pontuados nesta época.</p>}
      {dados && linhas.length > 0 && (
        <>
          <div className="pl-estatisticas-controlos">
            <label htmlFor="pl-desempenho-grupo">Agrupar por</label>
            <select id="pl-desempenho-grupo" value={grupo} onChange={e => {
              setGrupo(e.target.value)
              setMostrarTodas(false)
            }}>
              <option value="equipas">Equipa</option>
              <option value="competicoes">Competição de futebol</option>
            </select>
            <label htmlFor="pl-desempenho-ordem">Ordenar por</label>
            <select id="pl-desempenho-ordem" value={ordem} onChange={e => setOrdem(e.target.value)}>
              <option value="pontos">Pontos</option>
              <option value="acertos">Taxa de acerto</option>
            </select>
          </div>
          <ul className="pl-estatisticas-desempenho">
            {(mostrarTodas ? linhas : linhas.slice(0, 10)).map(linha => (
              <li key={linha.chave}>
                <div className="pl-estatisticas-barra-topo">
                  <strong>{linha.nome || (linha.chave ? nomesCompeticoes[linha.chave] || linha.chave : 'Sem competição oficial associada')}</strong>
                  <strong>{linha.pontos} {linha.pontos === 1 ? 'ponto' : 'pontos'}</strong>
                </div>
                <span>{linha.acertos} {linha.acertos === 1 ? 'acerto' : 'acertos'} em {linha.jogos} {linha.jogos === 1 ? 'jogo' : 'jogos'}
                  {' · '}{percentagem(linha.acertos, linha.jogos)}{' · '}{linha.exatos} {linha.exatos === 1 ? 'exato' : 'exatos'}</span>
                <div className="pl-estatisticas-barra-fundo" aria-hidden="true"><div className="pl-estatisticas-barra-progresso" style={{ width: `${linha.jogos > 0 ? Math.min(100, 100 * linha.acertos / linha.jogos) : 0}%` }} /></div>
              </li>
            ))}
          </ul>
          {linhas.length > 10 && <div className="pl-estatisticas-controlos">
            <button type="button" onClick={() => setMostrarTodas(valor => !valor)}>
              {mostrarTodas ? 'Mostrar menos' : `Mostrar todas (${linhas.length})`}
            </button>
          </div>}
          <p className="pl-estatisticas-nota">
            Só contam jogos com prognóstico pontuado. Os acertos incluem resultados exatos e tendências certas.
            {grupo === 'equipas' && ' Cada jogo conta no desempenho das duas equipas.'}
          </p>
        </>
      )}
    </section>
  )
}

const separadores = [
  ['resumo', 'Resumo'],
  ['desempenho', 'Desempenho'],
  ['destaques', 'Destaques'],
]

function SecaoDestaques({ estado, tentar, children }) {
  if (!estado) return <p role="status">A carregar dados da época…</p>
  if (estado.erro) return (
    <div className="pl-estatisticas-controlos">
      <p role="alert">Não foi possível carregar os dados da época.</p>
      <button type="button" onClick={tentar}>Tentar novamente</button>
    </div>
  )
  return children(estado.dados)
}

function PaineisEstatisticas({ competicaoId, dados, aba, id, desempenhoVisitado }) {
  const epocaId = dados.epoca.id
  const [estado, setEstado] = useState(null)
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    const pedido = new AbortController()
    async function carregar() {
      const { data, error } = await supabase.rpc('obter_destaques_epoca', {
        p_competition_id: competicaoId, p_season_id: epocaId,
      }).abortSignal(pedido.signal)
      if (!pedido.signal.aborted) {
        const valido = !error && Array.isArray(data?.contraCorrente?.jogos) &&
          Array.isArray(data?.evolucao) && Array.isArray(data?.recordes)
        setEstado(valido ? { dados: data } : { erro: true })
      }
    }
    void carregar()
    return () => pedido.abort()
  }, [competicaoId, epocaId, tentativa])

  function tentar() {
    setEstado(null)
    setTentativa(valor => valor + 1)
  }

  const resumo = dados.resumo
  const melhores = obterMelhoresJornadas(dados.jornadas)
  const maximoJornada = Math.max(1, ...dados.jornadas.map(j => j.pontos))
  const nomeJornada = j => j.nome || (j.numero == null ? 'Sem número' : `Jornada ${j.numero}`)

  return (
    <>
      <section id={`${id}-painel-resumo`} aria-labelledby={`${id}-aba-resumo`}
        role="tabpanel" tabIndex={0} hidden={aba !== 'resumo'}>
        <div className="pl-estatisticas-destaque-grid">
          {[
            ['liga', resumo.pontos, 'Pontos'],
            ['estatisticas', resumo.jogosPontuados > 0 && dados.posicao != null ? `${dados.posicao}.º` : '—', 'Posição'],
            ['prognosticos', percentagem(resumo.exatos + resumo.soTendencia, resumo.jogosPontuados), 'Taxa de acerto'],
            ['visto', resumo.exatos, 'Resultados exatos'],
            ['jornadas', resumo.jogosPontuados, 'Prognósticos pontuados'],
            ['conquistas', dados.pontosLider == null ? '—' : Math.max(0, dados.pontosLider - resumo.pontos), 'Pontos para o líder'],
          ].map(([icone, valor, nome]) => <div className="pl-estatisticas-destaque-item" key={nome}><span className="pl-estatisticas-icone"><IconePainel nome={icone} tamanho={20} /></span><strong>{valor}</strong><span>{nome}</span></div>)}
        </div>
        <div className="pl-estatisticas-resumo-grid">
        <DistribuicaoAcertos resumo={resumo} />
        <SecaoDestaques estado={estado} tentar={tentar}>
          {destaques => <EvolucaoClassificacao jornadas={destaques.evolucao} visivel={aba === 'resumo'} />}
        </SecaoDestaques>
        </div>
        {resumo.totalJogos === 0 && <p className="pl-estatisticas-vazio">Esta época ainda não tem jogos registados.</p>}
        {resumo.totalJogos > 0 && resumo.jogosPontuados === 0 && <p className="pl-estatisticas-vazio">Ainda não tens prognósticos pontuados nesta época.</p>}
      </section>

      <section id={`${id}-painel-desempenho`} aria-labelledby={`${id}-aba-desempenho`}
        role="tabpanel" tabIndex={0} hidden={aba !== 'desempenho'}>
        {desempenhoVisitado && <DesempenhoPrognosticos competicaoId={competicaoId} epocaId={epocaId} />}
        <details className="pl-estatisticas-analise" open>
          <summary>Pontos por jornada</summary>
          {!dados.jornadas.length && <p>Não existem jornadas registadas nesta época.</p>}
          {dados.jornadas.map(j => <div className="pl-estatisticas-jornada" key={j.id}>
            <div className="pl-estatisticas-barra-topo"><span>{nomeJornada(j)} · {j.concluida ? 'Concluída' : 'Por concluir'}</span>
              <strong>{j.pontos} pontos</strong></div>
            <div className="pl-estatisticas-barra-fundo" aria-hidden="true"><div
              className={`pl-estatisticas-barra-progresso${j.concluida ? '' : ' pl-estatisticas-parcial'}`}
              style={{ width: `${100 * j.pontos / maximoJornada}%` }} /></div>
            <small>{j.pontuados} prognósticos pontuados · {j.jogos} jogos na jornada</small>
          </div>)}
          <p className="pl-estatisticas-nota">As jornadas por concluir apresentam pontos parciais. Atualiza para consultar novos resultados.</p>
          <h3>Melhor jornada</h3>
          {melhores.length ? <p>{melhores.map(nomeJornada).join(' · ')} — <strong>{melhores[0].pontos} pontos</strong></p> :
            <p>Ainda não existem jornadas concluídas com prognósticos teus pontuados.</p>}
          <p className="pl-estatisticas-nota">Comparação por pontos, apenas entre jornadas concluídas. Em caso de empate, aparecem todas.</p>
        </details>
        <details className="pl-estatisticas-analise">
          <summary>Jogos bónus</summary>
          {resumo.bonusPontuados === 0 ? <p>Ainda não tens prognósticos pontuados em jogos bónus nesta época.</p> : <>
            <div className="pl-estatisticas-destaque-grid">
              <div className="pl-estatisticas-destaque-item"><strong>{resumo.bonusPontos}</strong><span>Pontos em jogos bónus</span></div>
              <div className="pl-estatisticas-destaque-item"><strong>{resumo.bonusPontuados}</strong><span>Prognósticos pontuados</span></div>
              <div className="pl-estatisticas-destaque-item"><strong>{percentagem(resumo.bonusExatos + resumo.bonusSoTendencia, resumo.bonusPontuados)}</strong><span>Taxa de acerto</span></div>
            </div>
            <p className="pl-estatisticas-nota">Exatos: {resumo.bonusExatos} · Só tendência: {resumo.bonusSoTendencia} · Errados: {resumo.bonusErrados}.
              Os pontos apresentados já incluem o multiplicador dos jogos bónus.</p>
          </>}
        </details>
        <details className="pl-estatisticas-analise">
          <summary>Distribuição dos prognósticos</summary>
          <dl className="pl-estatisticas-totais">
            <div><dt>Jogos pontuados</dt><dd>{resumo.jogosPontuados}</dd></div>
            <div><dt>Precisão do resultado exato</dt><dd>{percentagem(resumo.exatos, resumo.jogosPontuados)}</dd></div>
            <div><dt>Pontos para o líder</dt><dd>{dados.pontosLider == null ? '—' : Math.max(0, dados.pontosLider - resumo.pontos)}</dd></div>
          </dl>
          {[
            ['Resultado exato', resumo.exatos], ['Só tendência', resumo.soTendencia], ['Errado', resumo.errados],
          ].map(([nome, total]) => <div className="pl-estatisticas-barra-linha" key={nome}>
            <div className="pl-estatisticas-barra-topo"><span>{nome}</span><strong>{total} · {percentagem(total, resumo.jogosPontuados)}</strong></div>
            <div className="pl-estatisticas-barra-fundo" aria-hidden="true"><div className="pl-estatisticas-barra-progresso"
              style={{ width: `${resumo.jogosPontuados > 0 ? 100 * total / resumo.jogosPontuados : 0}%` }} /></div>
          </div>)}
          <p className="pl-estatisticas-nota">A taxa de acerto inclui resultados exatos e tendências certas. Jogos terminados sem prognóstico: <strong>{resumo.semPrognostico}</strong>.</p>
        </details>
      </section>

      <section id={`${id}-painel-destaques`} aria-labelledby={`${id}-aba-destaques`}
        role="tabpanel" tabIndex={0} hidden={aba !== 'destaques'}>
        <SecaoDestaques estado={estado} tentar={tentar}>
          {destaques => <DestaquesEpoca dados={destaques} />}
        </SecaoDestaques>
      </section>
    </>
  )
}

export default function Estatisticas({ competicaoId, inicial, abrir }) {
  const id = useId()
  const [aba, setAba] = useState('resumo')
  const [desempenhoVisitado, setDesempenhoVisitado] = useState(false)
  const [selecao, setSelecao] = useState(null)
  const [atualizacao, setAtualizacao] = useState(0)
  const [estado, setEstado] = useState(null)
  const epocaId = selecao?.competicaoId === competicaoId ? selecao.id : null
  const chave = `${competicaoId || ''}:${epocaId || 'ativa'}:${atualizacao}`

  useEffect(() => {
    const controller = new AbortController()
    let ativo = true
    async function carregar() {
      try {
        if (!competicaoId) {
          throw new Error('Não foi possível identificar a competição. Volta ao painel e abre novamente as estatísticas.')
        }
        const { data: auth, error: erroAuth } = await supabase.auth.getUser()
        if (!ativo) return
        if (erroAuth || !auth?.user) throw new Error('Inicia sessão para consultar as tuas estatísticas.')
        const { data, error } = await supabase.rpc('obter_estatisticas_avancadas', {
          p_competition_id: competicaoId,
          p_season_id: epocaId,
        }).abortSignal(controller.signal)
        if (!ativo) return
        if (error) {
          if (error.code === 'P0002') throw new Error('Não existe uma época disponível para esta seleção.')
          if (error.code === 'P0003') throw new Error('Existe mais de uma época ativa. O administrador deve verificar as épocas.')
          throw error
        }
        const dados = validarDados(data, competicaoId, auth.user.id, epocaId)
        setEstado({ chave, competicaoId, dados, erro: '' })
      } catch (erro) {
        if (ativo) setEstado({ chave, competicaoId, dados: null,
          erro: erro.message || 'Não foi possível carregar as estatísticas.' })
      }
    }
    carregar()
    return () => { ativo = false; controller.abort() }
  }, [competicaoId, epocaId, atualizacao, chave])

  const aCarregar = estado?.chave !== chave
  const erro = !aCarregar ? estado?.erro : ''
  const dados = !aCarregar && !erro ? estado?.dados : null
  // Mantém o seletor utilizável durante um carregamento, sem mostrar totais antigos.
  const epocas = estado?.competicaoId === competicaoId ? estado.dados?.epocas || [] : []
  function selecionarAba(novaAba) {
    setAba(novaAba)
    if (novaAba === 'desempenho') setDesempenhoVisitado(true)
  }

  function navegarPorTeclado(evento, indice) {
    const total = separadores.length
    const destinos = { ArrowLeft: (indice + total - 1) % total, ArrowRight: (indice + 1) % total, Home: 0, End: total - 1 }
    const destino = destinos[evento.key]
    if (destino == null) return
    evento.preventDefault()
    const [novaAba] = separadores[destino]
    selecionarAba(novaAba)
    document.getElementById(`${id}-aba-${novaAba}`)?.focus()
  }

  return (
    <div className="pl-estatisticas">
      <header className="pl-estatisticas-header"><p className="pl-estatisticas-kicker">Centro de análise</p><h2 className="pl-estatisticas-titulo">Estatísticas</h2><p>Descobre os teus pontos fortes e acompanha a tua evolução.</p></header>
      <div className="pl-estatisticas-controlos">
        {epocas.length > 0 && <>
          <label htmlFor="pl-estatisticas-epoca">Época</label>
          <select id="pl-estatisticas-epoca" value={epocaId || ''}
            onChange={e => setSelecao({ competicaoId, id: e.target.value || null })}>
            <option value="">{(!epocaId && dados?.epoca.nome) || 'Época ativa'}</option>
            {epocas.map(epoca => <option key={epoca.id} value={epoca.id}>
              {epoca.nome}{epoca.teste ? ' — Teste' : ''}
            </option>)}
          </select>
        </>}
        <button type="button" disabled={aCarregar} onClick={() => setAtualizacao(v => v + 1)}><IconePainel nome="atualizar" tamanho={17} /> Atualizar</button>
      </div>
      {aCarregar && <p role="status">A carregar estatísticas...</p>}
      {erro && <div className="pl-estatisticas-erro" role="alert">{erro}</div>}
      {dados && <>
        {!dados.epoca.teste && <CentroC nomeEpoca={dados.epoca.nome} key={chave} c={competicaoId} s={dados.epoca.id} uid={dados.utilizadorId} inicial={inicial} abrir={abrir}/>}
        <h3>O meu desempenho</h3>
        {dados.epoca.teste && <div className="pl-estatisticas-teste">
          <strong>Época de teste: {dados.epoca.nome}</strong><br />
          Estes dados servem para validar a aplicação e não contam para o ranking histórico oficial.
        </div>}
        <div className="pl-estatisticas-separadores" role="tablist" aria-label="Estatísticas">
          {separadores.map(([valor, nome], indice) => (
            <button id={`${id}-aba-${valor}`} key={valor} type="button" role="tab"
              aria-selected={aba === valor} aria-controls={`${id}-painel-${valor}`}
              tabIndex={aba === valor ? 0 : -1}
              onClick={() => selecionarAba(valor)} onKeyDown={evento => navegarPorTeclado(evento, indice)}>
              {nome}
            </button>
          ))}
        </div>
        <PaineisEstatisticas key={chave} id={id} aba={aba} dados={dados}
          competicaoId={competicaoId} desempenhoVisitado={desempenhoVisitado} />
      </>}
    </div>
  )
}

