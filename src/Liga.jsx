import { descreverMovimento } from './movimentoClassificacao'

import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { criarImagemResumoJornada, descarregarImagem } from './imagemResumoJornada'
import IconePainel from './IconePainel'
import './liga.css'
import { campeoesDaJornada } from './regrasCompeticao'
import { FormaRecente } from './Competitividade'



function calcularPrecisao(jogador) {
  const jogos = Number(jogador.jogos_pontuados) || 0
  const exatos = Number(jogador.resultados_exatos) || 0

  if (jogos <= 0) return '0%'

  return ((exatos / jogos) * 100).toFixed(1) + '%'
}

function calcularMovimentos(anterior, atual) {
  // As funções SQL não desempataram nomes iguais com pontos/exatos iguais.
  // Nesse caso omitimos a seta, em vez de inventar um movimento.
  const chave = jogador => JSON.stringify([
    Number(jogador.pontos), Number(jogador.resultados_exatos), jogador.jogador,
  ])
  const contar = lista => {
    const contagens = new Map()
    lista.forEach(jogador => {
      const valor = chave(jogador)
      contagens.set(valor, (contagens.get(valor) || 0) + 1)
    })
    return contagens
  }
  const contagemAnterior = contar(anterior)
  const contagemAtual = contar(atual)
  const posicoes = new Map(anterior.map((jogador, indice) => [
    jogador.user_id, { jogador, posicao: indice + 1 },
  ]))
  const movimentos = new Map()
  atual.forEach((jogador, indice) => {
    const antes = posicoes.get(jogador.user_id)
    if (
      antes && contagemAnterior.get(chave(antes.jogador)) === 1 &&
      contagemAtual.get(chave(jogador)) === 1
    ) movimentos.set(jogador.user_id, antes.posicao - (indice + 1))
  })
  return movimentos
}

const formatoNumero = new Intl.NumberFormat('pt-PT')

function iniciais(nome) {
  const partes = String(nome || '').trim().split(/\s+/).filter(Boolean)
  return partes.length ? (partes.length === 1 ? Array.from(partes[0]).slice(0, 2).join('') : Array.from(partes[0])[0] + Array.from(partes[partes.length - 1])[0]).toLocaleUpperCase('pt-PT') : '—'
}

function AvatarJogador({ nome }) {
  return <span className="pl-liga-avatar" aria-hidden="true">{iniciais(nome)}</span>
}

function diferencaPontos(a, b) {
  if (!a || !b || a.pontos == null || b.pontos == null) return null
  const diferenca = Math.abs(Number(a.pontos) - Number(b.pontos))
  return Number.isFinite(diferenca) ? diferenca : null
}

function textoDiferenca(pontos) {
  return pontos === null ? '—' : pontos === 0 ? 'Empate em pontos' : `${formatoNumero.format(pontos)} ${pontos === 1 ? 'pt' : 'pts'}`
}

function Podio({ jogadores, utilizadorAtual, tipo, abrirPerfil }) {
  const primeiros = jogadores.slice(0, 3)
  // Uma classificação ainda sem pontos não tem um pódio significativo.
  if (!primeiros.some(jogador => Number(jogador.pontos) > 0)) return null
  return (
    <section className="pl-liga-podio" aria-labelledby="pl-liga-podio-titulo">
      <div className="pl-liga-card-heading">
        <div>
          <p className="pl-liga-kicker">Em destaque</p>
          <h3 id="pl-liga-podio-titulo">{tipo === 'jornada' ? 'Pódio da jornada' : 'Pódio da classificação'}</h3>
        </div>
        <span className="pl-liga-icon"><IconePainel nome="liga" /></span>
      </div>
      <div className={`pl-liga-podio-grid quantidade-${primeiros.length}`}>
        {primeiros.map((jogador, indice) => (
          <button type="button" className={`pl-liga-podio-jogador lugar-${indice + 1} ${jogador.user_id === utilizadorAtual ? 'sou-eu' : ''}`} key={jogador.user_id} aria-label={`Ver perfil de ${jogador.jogador}`} onClick={() => abrirPerfil(jogador.user_id)}>
            <span className="pl-liga-podio-posicao">{indice + 1}.º</span>
            <AvatarJogador nome={jogador.jogador} />
            <strong className="pl-liga-podio-nome">{jogador.jogador}</strong>
            <span className="pl-liga-podio-pontos">{formatoNumero.format(jogador.pontos)} <small>pts</small></span>
            <span className="pl-liga-podio-exatos">{jogador.resultados_exatos} exatos{jogador.user_id === utilizadorAtual ? ' · Tu' : ''}</span>
          </button>
        ))}
      </div>
      <p className="pl-liga-podio-nota">Seleciona um jogador para consultar o seu perfil. Ordem da tabela, incluindo os critérios de desempate existentes.</p>
    </section>
  )
}

function MinhaClassificacao({ jogadores, indice, movimentos, tipo }) {
  const eu = jogadores[indice]
  if (!eu) return null
  const acima = indice > 0 ? jogadores[indice - 1] : null
  const abaixo = jogadores[indice + 1]
  const movimento = tipo === 'concluidas' ? movimentos.get(eu.user_id) : null
  return (
    <section className="pl-liga-meu-cartao" aria-labelledby="pl-liga-minha-posicao">
      <div className="pl-liga-card-heading">
        <div><p className="pl-liga-kicker">O meu desempenho</p><h3 id="pl-liga-minha-posicao" className="pl-liga-meu-titulo">A minha classificação</h3></div>
        <span className="pl-liga-icon"><IconePainel nome="estatisticas" /></span>
      </div>
      <div className="pl-liga-meus-numeros">
        {[[`${indice + 1}.º`, 'Posição'], [formatoNumero.format(eu.pontos), 'Pontos'], [eu.resultados_exatos, 'Resultados exatos'], [eu.jogos_pontuados, 'Jogos pontuados']].map(([valor, rotulo]) => (
          <div className="pl-liga-numero" key={rotulo}><strong>{valor}</strong><span>{rotulo}</span></div>
        ))}
      </div>
      {movimento != null && <p className={`pl-liga-mudanca ${movimento > 0 ? 'subiu' : movimento < 0 ? 'desceu' : ''}`}>
        <IconePainel nome={movimento > 0 ? 'subir' : movimento < 0 ? 'descer' : 'estatisticas'} tamanho={17} />
        {descreverMovimento(indice + 1 + movimento, indice + 1)}
      </p>}
      <div className="pl-liga-distancias" aria-label="Diferenças de pontos para os jogadores próximos">
        <div className="pl-liga-distancia">
          <span>{acima ? 'Para o jogador acima' : 'Posição atual'}</span>
          <strong>{acima ? textoDiferenca(diferencaPontos(acima, eu)) : '1.º lugar'}</strong>
          <small>{acima ? acima.jogador : jogadores.length > 1 ? 'Na liderança' : 'Único jogador na tabela'}</small>
        </div>
        <div className="pl-liga-distancia">
          <span>Para o jogador abaixo</span>
          <strong>{abaixo ? textoDiferenca(diferencaPontos(eu, abaixo)) : '—'}</strong>
          <small>{abaixo ? abaixo.jogador : 'Sem jogador abaixo'}</small>
        </div>
      </div>
      {indice > 0 && <p className="pl-liga-distancia-lider">Distância para o 1.º lugar: <strong>{textoDiferenca(diferencaPontos(jogadores[0], eu))}</strong></p>}
    </section>
  )
}

const acertos = {
  exato: 'Resultado exato',
  tendencia: 'Tendência certa',
  falhado: 'Prognóstico falhado',
  'sem-prognostico': 'Sem prognóstico',
  'por-pontuar': 'Por pontuar',
}

function ResumoJornada({ competicaoId, jornadaId, nome }) {
  const [estado, setEstado] = useState(null)
  const [mensagemImagem, setMensagemImagem] = useState(null)
  const [aPartilhar, setAPartilhar] = useState(false)

  useEffect(() => {
    const pedido = new AbortController()
    async function carregar() {
      const { data, error } = await supabase.rpc('obter_resumo_jornada', {
        p_competition_id: competicaoId,
        p_jornada_id: jornadaId,
      }).abortSignal(pedido.signal)
      if (pedido.signal.aborted) return
      if (error || data?.jornadaId !== jornadaId || !Array.isArray(data.jogos)) {
        setEstado({ erro: 'Não foi possível carregar o resumo da jornada.' })
      } else {
        setEstado(data)
      }
    }
    void carregar()
    return () => pedido.abort()
  }, [competicaoId, jornadaId])

  async function partilhar() {
    if (aPartilhar) return
    setAPartilhar(true)
    setMensagemImagem(null)
    try {
      const imagem = criarImagemResumoJornada(nome, estado,
        descreverMovimento(estado.posicaoAnterior, estado.posicaoAtual))
      const partilha = { title: `Predict League · ${nome}`, files: [imagem] }
      if (navigator.share && navigator.canShare?.(partilha)) {
        await navigator.share(partilha)
      } else {
        descarregarImagem(imagem)
        setMensagemImagem({ texto: 'Imagem descarregada.' })
      }
    } catch (error) {
      if (error?.name !== 'AbortError') {
        setMensagemImagem({ erro: true, texto: 'Não foi possível partilhar a imagem.' })
      }
    } finally {
      setAPartilhar(false)
    }
  }

  return (
    <section className="pl-liga-meu-cartao pl-liga-resumo-jornada" aria-labelledby="pl-resumo-jornada">
      <div className="pl-liga-card-heading"><div><p className="pl-liga-kicker">Jornada selecionada</p><h3 id="pl-resumo-jornada" className="pl-liga-meu-titulo">O meu resumo da jornada</h3></div><span className="pl-liga-icon"><IconePainel nome="jornadas" /></span></div>
      {!estado ? <p role="status">A carregar resumo…</p> : estado.erro ? <p role="alert">{estado.erro}</p> : (
        <>
          <p>
            <strong>{estado.pontos} {estado.pontos === 1 ? 'ponto' : 'pontos'}</strong>
            {' · '}{estado.terminados} de {estado.total} jogos com resultado
          </p>
          <p>{descreverMovimento(estado.posicaoAnterior, estado.posicaoAtual)}</p>
          {estado.jogos.length > 0 && (
            <>
              <ul className="pl-liga-resultados-jornada">
                {estado.jogos.map(jogo => <li key={jogo.id}>
                  <strong>{jogo.casa} {jogo.golosCasa}–{jogo.golosFora} {jogo.fora}</strong>
                  <span>{acertos[jogo.acerto]}{jogo.pontos != null && ` · ${jogo.pontos} ${jogo.pontos === 1 ? 'ponto' : 'pontos'}`}</span>
                </li>)}
              </ul>
              <button type="button" className="pl-liga-filtro" disabled={aPartilhar} onClick={partilhar}>
                Partilhar imagem
              </button>
              {mensagemImagem && <p role={mensagemImagem.erro ? 'alert' : 'status'}>{mensagemImagem.texto}</p>}
            </>
          )}
        </>
      )}
    </section>
  )
}

function Liga({ competicaoId, jornadaInicial, abrirPerfil, comparar }) {
  const [tipoClassificacao, setTipoClassificacao] = useState(jornadaInicial ? 'jornada' : 'geral')
  const [selecao, setSelecao] = useState({ competicaoId: null, id: '' })
  const [recarregar, setRecarregar] = useState(0)
  const [estado, setEstado] = useState(null)
  const [ligacao, setLigacao] = useState({ competicaoId: null, estado: 'a-ligar' })
  const jornadaPedida = selecao.competicaoId === competicaoId ? selecao.id : jornadaInicial || ''

  useEffect(() => {
    if (!competicaoId) return
    let ativo = true
    let versao = 0
    let temporizador = null
    let controller = null
    const chaveCanal = `liga-resultados-${competicaoId}-${Math.random().toString(36).slice(2)}`

    const executar = async consulta => {
      const { data, error } = await consulta
      if (error) throw error
      return data
    }

    async function carregar() {
      const minhaVersao = ++versao
      controller?.abort()
      const pedido = new AbortController()
      controller = pedido
      const vigente = () => ativo && minhaVersao === versao
      const consultar = consulta => executar(consulta.abortSignal(pedido.signal))
      // Adia a atualização inicial até depois da execução síncrona do efeito.
      await Promise.resolve()
      if (!vigente()) return
      setEstado(anterior => ({
        competicaoId, jornadaPedida, aCarregar: true, erro: '',
        dados: anterior?.competicaoId === competicaoId && anterior?.jornadaPedida === jornadaPedida
          ? anterior.dados : null,
      }))
      try {
        const dados = await consultar(supabase.rpc('obter_painel_classificacao', {
          p_competition_id: competicaoId,
          p_jornada_id: jornadaPedida || null,
        }))
        if (!vigente()) return
        if (
          dados?.versao !== 1 || dados.competicaoId !== competicaoId ||
          !Array.isArray(dados.geral) || !Array.isArray(dados.porJornada) ||
          !Array.isArray(dados.acumulada) || !Array.isArray(dados.acumuladaAnterior) ||
          !Array.isArray(dados.jornadas) || !Array.isArray(dados.jogos)
        ) throw new Error('A resposta da classificação é inválida. Tenta atualizar novamente.')
        // A função STABLE devolve todas as listas na mesma leitura da base de dados.
        setEstado({ competicaoId, jornadaPedida, aCarregar: false, erro: '', dados })

      } catch (erro) {
        if (vigente()) setEstado({
          competicaoId, jornadaPedida, aCarregar: false,
          erro: erro.message || 'Não foi possível atualizar a classificação.', dados: null,
        })
      }
    }

    function agendarAtualizacao() {
      if (!ativo) return
      ++versao
      controller?.abort()
      clearTimeout(temporizador)
      // Retira imediatamente posições/setas que possam ter ficado desatualizadas.
      setEstado(anterior => anterior ? { ...anterior, aCarregar: true, erro: '' } : anterior)
      temporizador = setTimeout(carregar, 200)
    }

    const canal = supabase.channel(chaveCanal)
      .on('postgres_changes', {
        event: 'UPDATE', schema: 'public', table: 'matches',
        filter: `competition_id=eq.${competicaoId}`,
      }, agendarAtualizacao)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'matches',
        filter: `competition_id=eq.${competicaoId}`,
      }, agendarAtualizacao)
      .subscribe(status => {
        if (!ativo) return
        setLigacao({ competicaoId, estado: status })
        if (status === 'SUBSCRIBED') agendarAtualizacao()
      })

    void carregar()
    // Recupera eventos perdidos e eliminações, mesmo sem uma ligação Realtime ativa.
    // Não dependemos de DELETE filtrado no Realtime.
    const intervalo = setInterval(() => {
      if (document.visibilityState === 'visible') agendarAtualizacao()
    }, 60000)
    const aoVoltar = () => {
      if (document.visibilityState === 'visible') agendarAtualizacao()
    }
    window.addEventListener('online', aoVoltar)
    window.addEventListener('focus', aoVoltar)
    document.addEventListener('visibilitychange', aoVoltar)
    return () => {
      ativo = false
      ++versao
      controller?.abort()
      clearTimeout(temporizador)
      clearInterval(intervalo)
      window.removeEventListener('online', aoVoltar)
      window.removeEventListener('focus', aoVoltar)
      document.removeEventListener('visibilitychange', aoVoltar)
      void supabase.removeChannel(canal)
    }
  }, [competicaoId, jornadaPedida, recarregar])

  const estadoCorreto = estado?.competicaoId === competicaoId && estado?.jornadaPedida === jornadaPedida
  const dados = estadoCorreto ? estado.dados : null
  const aCarregarAtual = Boolean(competicaoId) && (!estadoCorreto || estado.aCarregar)
  const erroAtual = !competicaoId ? 'Não foi possível identificar a competição ativa.'
    : estadoCorreto ? estado.erro : ''
  const jornadas = dados?.jornadas || []
  const jornadaIndisponivel = Boolean(dados && jornadaPedida && dados.jornadaSelecionada !== jornadaPedida)
  const jornadaSelecionada = jornadaIndisponivel ? '' : dados?.jornadaSelecionada || ''
  const jornada = jornadas.find(item => item.id === jornadaSelecionada)
  const utilizadorAtual = dados?.utilizadorAtual || null
  const classificacaoVisivel = tipoClassificacao === 'geral' ? dados?.geral || []
    : tipoClassificacao === 'concluidas' ? dados?.acumulada || [] : dados?.porJornada || []
  const movimentosParaMostrar = !aCarregarAtual && !erroAtual && dados?.anterior
    ? calcularMovimentos(dados.acumuladaAnterior, dados.acumulada) : new Map()
  const minhaPosicaoVisivel = classificacaoVisivel.findIndex(jogador => jogador.user_id === utilizadorAtual)
  const jogosDaJornada = dados?.jogos.filter(jogo => jogo.jornada_id === jornadaSelecionada) || []
  const jornadaConcluidaParaMostrar = jogosDaJornada.length > 0 &&
    jogosDaJornada.every(jogo => jogo.status === 'finished' && jogo.resultado_valido)
  const lideresJornada = campeoesDaJornada(dados?.porJornada || [], jornadaConcluidaParaMostrar)
  const estadoLigacao = ligacao.competicaoId === competicaoId ? ligacao.estado : 'a-ligar'

  return (

    <div className="pl-liga">
      <header className="pl-liga-header">
        <div><p className="pl-liga-kicker">A tua competição</p><h2 className="pl-liga-titulo">Classificação</h2><p className="pl-liga-intro">Acompanha a corrida pelo primeiro lugar.</p></div>
        <button type="button" className="pl-liga-atualizar" disabled={aCarregarAtual || !competicaoId}
          onClick={() => setRecarregar(valor => valor + 1)}><IconePainel nome="atualizar" tamanho={18} /><span>Atualizar</span></button>
      </header>

      <div className="pl-liga-filtros" role="group" aria-label="Tipo de classificação">
        <button
          type="button"
          className={
            `pl-liga-filtro ${tipoClassificacao === 'geral' ? 'ativo' : ''}`
          }
          aria-pressed={tipoClassificacao === 'geral'}
          onClick={() => setTipoClassificacao('geral')}
        >
          Geral
        </button>

        <button
          type="button"
          className={`pl-liga-filtro ${tipoClassificacao === 'concluidas' ? 'ativo' : ''}`}
          aria-pressed={tipoClassificacao === 'concluidas'}
          onClick={() => setTipoClassificacao('concluidas')}
        >
          Jornadas concluídas
        </button>

        <button
          type="button"
          className={
            `pl-liga-filtro ${tipoClassificacao === 'jornada' ? 'ativo' : ''}`
          }
          aria-pressed={tipoClassificacao === 'jornada'}
          onClick={() => setTipoClassificacao('jornada')}
        >
          Por jornada
        </button>
        <button type="button" className={`pl-liga-filtro ${tipoClassificacao === 'forma' ? 'ativo' : ''}`}
          aria-pressed={tipoClassificacao === 'forma'} onClick={() => setTipoClassificacao('forma')}>
          Forma
        </button>
      </div>

      {tipoClassificacao === 'forma' ? (
        <FormaRecente competicaoId={competicaoId} abrirPerfil={abrirPerfil}
          carregar={aCarregarAtual} versao={estado} />
      ) : <>
      <div className="pl-liga-resumo">
        <span className={`pl-liga-contagem pl-liga-ligacao ${estadoLigacao === 'SUBSCRIBED' ? 'direto' : ''}`} role="status">
          <span aria-hidden="true" />
          {estadoLigacao === 'SUBSCRIBED' ? 'Atualização em direto' : 'Atualização a cada minuto'}
        </span>
        {!aCarregarAtual && !erroAtual && <span className="pl-liga-contagem"><IconePainel nome="participantes" tamanho={16} /> {classificacaoVisivel.length} {classificacaoVisivel.length === 1 ? 'jogador' : 'jogadores'}</span>}
      </div>

      {tipoClassificacao === 'geral' && (
        <p className="pl-liga-subtitulo">
          Inclui todos os pontos já atribuídos, mesmo durante uma jornada.
        </p>
      )}

      {tipoClassificacao === 'concluidas' && !aCarregarAtual && !erroAtual && (
        <p className="pl-liga-subtitulo">
          {dados?.ultima
            ? `Acumulado até à Jornada ${dados.ultima.numero}. `
            : 'Ainda não há jornadas consecutivas concluídas desde a Jornada 1. '}
          {dados?.anterior
            ? `Movimentos desde a Jornada ${dados.anterior.numero}.`
            : dados?.ultima ? 'As setas aparecem após duas jornadas concluídas.' : ''}
        </p>
      )}

      {tipoClassificacao === 'jornada' && (
        <div className="pl-liga-seletor">
          <label
            htmlFor="selecionar-jornada"
            className="pl-liga-label"
          >
            Escolher jornada
          </label>

          <select
            id="selecionar-jornada"
            className="pl-liga-select"
            value={jornadaSelecionada}
            onChange={e => setSelecao({ competicaoId, id: e.target.value })}
            disabled={aCarregarAtual}
          >
            {(jornadas.length === 0 || jornadaIndisponivel) && (
              <option value="">
                {jornadas.length ? 'Seleciona outra jornada' : 'Sem jornadas disponíveis'}
              </option>
            )}

            {jornadas.map(jornada => (
              <option key={jornada.id} value={jornada.id}>
                {jornada.nome || `Jornada ${jornada.numero}`}
              </option>
            ))}
          </select>
          {jornadaIndisponivel && <p role="status">A jornada selecionada já não está disponível na época ativa.</p>}
        </div>
      )}

      {aCarregarAtual && (
        <p className="pl-liga-vazio" role="status">A carregar classificação…</p>
      )}

      {erroAtual && (
        <p className="pl-liga-vazio pl-liga-erro" role="alert">Erro: {erroAtual}</p>
      )}

      {!aCarregarAtual &&
        !erroAtual &&
        (tipoClassificacao !== 'jornada' || jornadaSelecionada) && (
          <>
            <div className="pl-liga-destaques">
              <Podio jogadores={classificacaoVisivel} utilizadorAtual={utilizadorAtual} tipo={tipoClassificacao} abrirPerfil={abrirPerfil} />
              <MinhaClassificacao jogadores={classificacaoVisivel} indice={minhaPosicaoVisivel} movimentos={movimentosParaMostrar} tipo={tipoClassificacao} />
            </div>

            {tipoClassificacao === 'jornada' && (
              <ResumoJornada key={`${competicaoId}:${jornadaSelecionada}`}
                competicaoId={competicaoId} jornadaId={jornadaSelecionada}
                nome={jornada?.nome || (jornada?.numero ? `Jornada ${jornada.numero}` : 'Resumo da jornada')} />
            )}

            {tipoClassificacao === 'jornada' && lideresJornada.length > 0 && (
                <section className="pl-liga-meu-cartao pl-liga-campeoes">
                  <div className="pl-liga-card-heading">
                    <div><p className="pl-liga-kicker">Destaque da jornada</p><h3 className="pl-liga-meu-titulo">{jornadaConcluidaParaMostrar ? lideresJornada.length > 1 ? 'Campeões da jornada' : 'Campeão da jornada' : lideresJornada.length > 1 ? 'Líderes provisórios' : 'Líder provisório'}</h3></div>
                    <span className="pl-liga-icon"><IconePainel nome="liga" /></span>
                  </div>
                  {lideresJornada.map(jogador => (
                    <div className="pl-liga-campeao" key={jogador.user_id}><AvatarJogador nome={jogador.jogador} /><strong>{jogador.jogador}</strong><span>{jogador.pontos} pts</span></div>
                  ))}
                </section>
              )}
            {classificacaoVisivel.length === 0 ? (
              <div className="pl-liga-vazio">
                {tipoClassificacao === 'concluidas' && !dados?.ultima
                  ? 'A classificação ficará disponível quando a Jornada 1 estiver concluída.'
                  : 'Ainda não existem jogadores nesta classificação.'}
              </div>
            ) : (
              <section className="pl-liga-tabela-container" aria-labelledby="pl-liga-tabela-titulo">
                <div className="pl-liga-tabela-heading"><h3 id="pl-liga-tabela-titulo">Tabela classificativa</h3><span>{classificacaoVisivel.length} {classificacaoVisivel.length === 1 ? 'jogador' : 'jogadores'}</span></div>
                <div className="pl-liga-tabela-scroll">
                <table className="pl-liga-tabela" aria-labelledby="pl-liga-tabela-titulo">
                  <thead>
                    <tr>
                      <th scope="col">Pos.</th>
                      <th scope="col">Jogador</th>
                      <th scope="col" className="pl-liga-coluna-extra">Jogos</th>
                      <th scope="col">Pts</th>
                      <th scope="col">Exatos</th>
                      <th scope="col" className="pl-liga-coluna-extra">Precisão</th>
                    </tr>
                  </thead>

                  <tbody>
                    {classificacaoVisivel.map((jogador, indice) => {
                      const souEu =
                        jogador.user_id === utilizadorAtual

                      const movimento = tipoClassificacao === 'concluidas' ? movimentosParaMostrar.get(jogador.user_id) : null

                      const classePosicao =
                        indice === 0
                          ? 'pl-liga-primeiro'
                          : indice === 1
                            ? 'pl-liga-segundo'
                            : indice === 2
                              ? 'pl-liga-terceiro'
                              : ''

                      return (
                        <tr
                          key={jogador.user_id}
                          className={
                            `${classePosicao} ${souEu ? 'pl-liga-eu' : ''}`
                          }
                        >
                          <td>
                            <div className="pl-liga-posicao">
                              <span className="pl-liga-posicao-numero">{indice + 1}.º</span>
                              {movimento != null && <span
                                className={`pl-liga-movimento ${movimento > 0 ? 'subiu' : movimento < 0 ? 'desceu' : ''}`}
                                title={descreverMovimento(indice + 1 + movimento, indice + 1)}
                              >
                                <span className="pl-liga-sr">{descreverMovimento(indice + 1 + movimento, indice + 1)}</span>
                                <span aria-hidden="true">{movimento > 0 ? `↑${movimento}` : movimento < 0 ? `↓${-movimento}` : '–'}</span>
                              </span>}
                            </div>
                          </td>

                          <td>
                            <button type="button" className="pl-liga-jogador pl-liga-perfil-link" aria-label={`Ver perfil de ${jogador.jogador}`} onClick={() => abrirPerfil(jogador.user_id)}>
                              <AvatarJogador nome={jogador.jogador} />
                              <div className="pl-liga-jogador-info">
                                <span className="pl-liga-jogador-nome">{jogador.jogador}</span>{souEu && <span className="pl-liga-eu-etiqueta">Tu</span>}
                                <small className="pl-liga-detalhe-movel">{Number(classificacaoVisivel[0].pontos)-Number(jogador.pontos)} pts do líder · {jogador.jogos_pontuados} jogos · {calcularPrecisao(jogador)} precisão</small>
                              </div>
                              <IconePainel nome="avancar" tamanho={13} />
                            </button>{!souEu && <button className="compararC" onClick={()=>comparar(jogador.user_id)}>Comparar</button>}
                          </td>

                          <td className="pl-liga-coluna-extra">{jogador.jogos_pontuados}</td>

                          <td className="pl-liga-pontos">
                            {jogador.pontos}
                          </td>

                          <td>{jogador.resultados_exatos}</td>

                          <td className="pl-liga-coluna-extra">{calcularPrecisao(jogador)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                </div>
              </section>
            )}
          </>
        )}
      </>}
    </div>
  )
}

export default Liga

