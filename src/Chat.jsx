
import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import IconePainel from './IconePainel'
import './chat.css'




const diaChat = new Intl.DateTimeFormat('pt-PT', { day:'numeric', month:'long', year:'numeric', timeZone:'Europe/Lisbon' })
const horaChat = new Intl.DateTimeFormat('pt-PT', { hour:'2-digit', minute:'2-digit', timeZone:'Europe/Lisbon' })
function dataValida(valor) { const data = new Date(valor); return valor && Number.isFinite(data.getTime()) ? data : null }
function diaMensagem(valor) { const data = dataValida(valor); return data ? diaChat.format(data) : '' }
function iniciaisChat(nome) { return String(nome || 'Participante').trim().split(/\s+/).slice(0,2).map(p => Array.from(p)[0] || '').join('').toLocaleUpperCase('pt-PT') || 'P' }

function Chat({ competicaoId, jogoInicial = null, voltarAoJogo }) {
  const [tipoChat, setTipoChat] = useState(jogoInicial ? 'jogos' : 'geral')
  const [jogos, setJogos] = useState([])
  const [jogoSelecionado, setJogoSelecionado] = useState(jogoInicial || '')
  const [mensagens, setMensagens] = useState([])
  const [mensagem, setMensagem] = useState('')
  const [utilizadorId, setUtilizadorId] = useState(null)
  const [aCarregar, setACarregar] = useState(false)
  const [aEnviar, setAEnviar] = useState(false)
  const [erro, setErro] = useState('')

  const fimMensagensRef = useRef(null)
  const conversaRef = useRef(null)

  const matchId =
    tipoChat === 'geral'
      ? null
      : jogos.some(jogo => jogo.id === jogoSelecionado) ? jogoSelecionado : null

  useEffect(() => {
    let ativo = true

    async function identificarUtilizador() {
      const { data } = await supabase.auth.getUser()

      if (ativo) {
        setUtilizadorId(data?.user?.id || null)
      }
    }

    identificarUtilizador()

    return () => {
      ativo = false
    }
  }, [])

  useEffect(() => {
    if (!competicaoId || tipoChat !== 'jogos') return

    let ativo = true

    async function carregarJogos() {
      const { data: epoca, error: erroEpoca } = await supabase
        .from('seasons')
        .select('id')
        .eq('competition_id', competicaoId)
        .eq('status', 'active')
        .maybeSingle()

      if (!ativo) return

      if (erroEpoca) {
        setErro(erroEpoca.message)
        return
      }

      if (!epoca) {
        setJogos([])
        setErro('Não existe uma época ativa.')
        return
      }

      const { data, error } = await supabase
        .from('matches')
        .select('id, home_team, away_team, kickoff')
        .eq('competition_id', competicaoId)
        .eq('season_id', epoca.id)
        .order('kickoff', { ascending: true })

      if (!ativo) return

      if (error) {
        setErro(error.message)
      } else {
        setErro('')
        setJogos(data || [])
        setJogoSelecionado(atual => (data || []).some(jogo => jogo.id === atual) ? atual : '')
      }
    }

    carregarJogos()

    return () => {
      ativo = false
    }
  }, [tipoChat, competicaoId])

  useEffect(() => {
    if (!competicaoId || (tipoChat === 'jogos' && !matchId)) {
      setMensagens([])
      setACarregar(false)
      return
    }

    let ativo = true
    let emCurso = false
    const controller = new AbortController()

    async function carregar(silencioso = false) {
      if (emCurso || (silencioso && document.visibilityState === 'hidden')) return
      emCurso = true
      if (!silencioso) setACarregar(true)
      try {
        const { data, error } = await supabase.rpc('obter_mensagens_chat', {
          p_competition_id: competicaoId, p_match_id: matchId,
        }).abortSignal(controller.signal)
        if (!ativo) return
        if (error) setErro(error.message)
        else {
          setErro('')
          setMensagens(data || [])
        }
      } catch {
        if (ativo) setErro('Não foi possível atualizar a conversa.')
      } finally {
        emCurso = false
        if (ativo) setACarregar(false)
      }
    }

    setMensagens([])
    void carregar()
    const atualizar = () => { void carregar(true) }
    const intervalo = setInterval(atualizar, 10000)
    window.addEventListener('focus', atualizar)
    document.addEventListener('visibilitychange', atualizar)
    return () => {
      ativo = false
      controller.abort()
      clearInterval(intervalo)
      window.removeEventListener('focus', atualizar)
      document.removeEventListener('visibilitychange', atualizar)
    }
  }, [tipoChat, matchId, competicaoId])

  useEffect(() => {
    const elemento = conversaRef.current

    if (!elemento) return

    const distanciaAoFim =
      elemento.scrollHeight -
      elemento.scrollTop -
      elemento.clientHeight

    if (distanciaAoFim < 130 || mensagens.length <= 3) {
      fimMensagensRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'end'
      })
    }
  }, [mensagens])

  async function enviarMensagem(evento) {
    evento.preventDefault()

    const texto = mensagem.trim()

    if (!competicaoId || !texto || aEnviar) return
    if (tipoChat === 'jogos' && !matchId) return

    if (texto.length > 1000) {
      setErro('A mensagem não pode ultrapassar 1000 caracteres.')
      return
    }

    setAEnviar(true)
    setErro('')

    try {
      const { error } = await supabase.rpc(
        'enviar_mensagem_chat',
        {
          p_competition_id: competicaoId,
          p_mensagem: texto,
          p_match_id: matchId
        }
      )

      if (error) {
        setErro('Não foi possível enviar: ' + error.message)
        return
      }

      setMensagem('')

      const { data, error: erroAtualizacao } =
        await supabase.rpc(
          'obter_mensagens_chat',
          {
            p_competition_id: competicaoId,
            p_match_id: matchId
          }
        )

      if (!erroAtualizacao) {
        setMensagens(data || [])
      } else {
        setErro(
          'Mensagem enviada, mas não foi possível atualizar a conversa.'
        )
      }
    } catch {
      setErro('Ocorreu um erro ao enviar a mensagem.')
    } finally {
      setAEnviar(false)
    }
  }

  function mudarChat(tipo) {
    setTipoChat(tipo)
    setMensagem('')
    setErro('')
  }

  const jogoAtual = jogos.find(
    jogo => jogo.id === jogoSelecionado
  )

  const tituloConversa =
    tipoChat === 'geral'
      ? 'Chat Geral'
      : jogoAtual
        ? `${jogoAtual.home_team} vs ${jogoAtual.away_team}`
        : 'Chat por Jogo'

  function mensagemMinha(msg) {
    const idMensagem =
      msg.user_id || msg.sender_id || msg.participant_id

    return Boolean(
      utilizadorId &&
      idMensagem &&
      idMensagem === utilizadorId
    )
  }


  return (
    <div className="pl-chat">
      <header className="pl-chat-header"><p className="pl-chat-kicker">Comunidade</p><h2 className="pl-chat-titulo">Conversas da liga</h2></header>

      <p className="pl-chat-subtitulo">
        Partilha opiniões, comenta os jogos
        e conversa com os outros participantes.
      </p>

      <div className="pl-chat-abas" role="group" aria-label="Tipo de conversa">
        <button
          type="button"
          className={
            `pl-chat-aba ${tipoChat === 'geral' ? 'ativa' : ''}`
          }
          aria-pressed={tipoChat === 'geral'} disabled={aEnviar} onClick={() => mudarChat('geral')}
        >
          <IconePainel nome="chat" tamanho={20} /> Chat geral
        </button>

        <button
          type="button"
          className={
            `pl-chat-aba ${tipoChat === 'jogos' ? 'ativa' : ''}`
          }
          aria-pressed={tipoChat === 'jogos'} disabled={aEnviar} onClick={() => mudarChat('jogos')}
        >
          <IconePainel nome="prognosticos" tamanho={20} /> Por jogo
        </button>
      </div>

      {tipoChat === 'jogos' && (
        <div className="pl-chat-seletor">
          <label htmlFor="pl-chat-jogo">
            Escolher jogo
          </label>

          <select
            id="pl-chat-jogo"
            value={jogoSelecionado} disabled={aEnviar}
            onChange={e => {
              setJogoSelecionado(e.target.value)
              setMensagem('')
              setErro('')
            }}
          >
            <option value="">Selecionar jogo...</option>

            {jogos.map(jogo => (
              <option key={jogo.id} value={jogo.id}>
                {jogo.home_team} vs {jogo.away_team}
                {' — '}
                {new Date(jogo.kickoff).toLocaleDateString('pt-PT')}
              </option>
            ))}
          </select>
        </div>
      )}

      {tipoChat === 'jogos' && jogoAtual && voltarAoJogo && <button type="button" className="pl-jogo-secundario pl-chat-voltar-jogo" disabled={aEnviar} onClick={() => voltarAoJogo(jogoAtual.id)}><IconePainel nome="voltar" tamanho={17}/> Voltar ao jogo</button>}

      {erro && (
        <div className="pl-chat-erro" role="alert">
          {erro}
        </div>
      )}

      <section className="pl-chat-painel">
        <div className="pl-chat-cabecalho">
          <div className="pl-chat-cabecalho-icone">
            <IconePainel nome={tipoChat === 'geral' ? 'chat' : 'prognosticos'} tamanho={24} />
          </div>

          <div>
            <div className="pl-chat-cabecalho-nome">
              {tituloConversa}
            </div>

            <div className="pl-chat-cabecalho-descricao">
              {tipoChat === 'geral'
                ? 'Conversa entre participantes'
                : jogoAtual
                  ? 'Discussão sobre o jogo'
                  : 'Escolhe um jogo para começar'}
            </div>
          </div>
        </div>

        <div
          className="pl-chat-mensagens"
          ref={conversaRef}
          role="log"
          aria-label="Mensagens da conversa"
        >
          {tipoChat === 'jogos' && !matchId ? (
            <div className="pl-chat-vazio">
              <div className="pl-chat-vazio-icone"><IconePainel nome="prognosticos" tamanho={34} /></div>
              Seleciona um jogo para abrir a conversa.
            </div>
          ) : aCarregar ? (
            <div className="pl-chat-vazio">
              A carregar mensagens...
            </div>
          ) : mensagens.length === 0 ? (
            <div className="pl-chat-vazio">
              <div className="pl-chat-vazio-icone"><IconePainel nome="chat" tamanho={34} /></div>
              Ainda não existem mensagens nesta conversa.
              <div>Sê o primeiro a escrever!</div>
            </div>
          ) : (
            mensagens.map((msg, indice) => {
              const minha = mensagemMinha(msg)

              const dia = diaMensagem(msg.criada_em)
              const mostrarDia = dia && (indice === 0 || dia !== diaMensagem(mensagens[indice - 1].criada_em))
              const autor = msg.jogador || 'Participante'
              const data = dataValida(msg.criada_em)
              return (
                <div key={msg.id} className="pl-chat-item">
                  {mostrarDia && <div className="pl-chat-dia"><span>{dia}</span></div>}
                  <div className={`pl-chat-mensagem ${minha ? 'minha' : ''}`}>
                    {!minha && <span className="pl-chat-avatar" aria-hidden="true">{iniciaisChat(autor)}</span>}
                    <div className="pl-chat-balao">
                      <div className="pl-chat-autor">{minha ? 'Tu' : autor}</div>
                      <div className="pl-chat-texto">{msg.mensagem}</div>
                      <div className="pl-chat-data">{data && <time dateTime={data.toISOString()}>{horaChat.format(data)}</time>}</div>
                    </div>
                  </div>
                </div>
              )
            })
          )}

          <div ref={fimMensagensRef} />
        </div>

        <form
          className="pl-chat-formulario"
          onSubmit={enviarMensagem}
        >
          <input
            className="pl-chat-input"
            type="text"
            aria-label="Escreve uma mensagem" placeholder="Escreve uma mensagem..."
            value={mensagem}
            onChange={e => setMensagem(e.target.value)}
            maxLength={1000}
            disabled={
              aEnviar ||
              (tipoChat === 'jogos' && !matchId)
            }
          />

          <button
            className="pl-chat-enviar"
            type="submit"
            disabled={
              aEnviar ||
              !mensagem.trim() ||
              (tipoChat === 'jogos' && !matchId)
            }
          >
            <IconePainel nome="enviar" tamanho={21} /><span>{aEnviar ? 'A enviar...' : 'Enviar'}</span>
          </button>
        </form>

        <div className="pl-chat-rodape">
          <span>Predict League · Comunidade</span>
          <span>{mensagem.length}/1000 caracteres</span>
        </div>
      </section>
    </div>
  )
}

export default Chat
