import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import Dashboard from './Dashboard'
import PainelParticipante from './PainelParticipante'
import { prepararSaidaPush, concluirSaidaPush, vigiarSessaoPush } from './push'
import IconePainel, { MarcaPredictLeague } from './IconePainel'
import './App.css'
import './versaoC.css'
import { preferencias } from './preferenciasC'
import { acessoDoPerfil, criarControloSessao, falhaTemporaria } from './regrasCompeticao'



function App() {
  const [aSair, setASair] = useState(false)
  const [erroSaida, setErroSaida] = useState('')
  const saidaEmCurso = useRef(false)
  useEffect(() => vigiarSessaoPush(setErroSaida), [])
  const [pedidoNotificacoes, setPedidoNotificacoes] = useState(0)
  const [naoLidas, setNaoLidas] = useState(null)
  const [revisaoNotificacoes, setRevisaoNotificacoes] = useState(0)
  const atualizarSino = useCallback(() => setRevisaoNotificacoes(revisao => revisao + 1), [])
  const [destino, setDestino] = useState(() => {
    const parametros = new URLSearchParams(window.location.search)
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    for (const tipo of ['jogo', 'jornada']) {
      const id = parametros.get(tipo)
      if (id?.length === 36 && uuid.test(id)) return { tipo, id: id.toLowerCase() }
    }
    return null
  })
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [aEntrar, setAEntrar] = useState(false)
  const [modoRegisto, setModoRegisto] = useState(false)
  const [nomeParticipante, setNomeParticipante] = useState('')
  const [reporLigacao, setReporLigacao] = useState(false)
  const repetir = useRef(null)
  const [acesso, setAcesso] = useState(null)
  useEffect(()=>{
    document.documentElement.dataset.tema=acesso?.id && preferencias(acesso.id).tema==='claro'?'claro':'escuro'
    return ()=>{delete document.documentElement.dataset.tema}
  },[acesso?.id])
  const administrador = acesso?.papel === 'admin'
  const participante = acesso?.papel === 'participant'
  const [aVerificarSessao, setAVerificarSessao] = useState(true)

  useEffect(() => {
    if (!administrador && !participante) return
    let controller

    async function consultar() {
      if (document.visibilityState === 'hidden') return
      controller?.abort()
      const pedido = new AbortController()
      controller = pedido
      const { data, error } = await supabase.rpc('contar_notificacoes_nao_lidas').abortSignal(pedido.signal)
      if (pedido.signal.aborted) return
      const total = Number(data)
      if (!error && data != null && Number.isSafeInteger(total) && total >= 0) setNaoLidas(total)
    }

    void consultar()
    const intervalo = setInterval(consultar, 60000)
    window.addEventListener('focus', consultar)
    document.addEventListener('visibilitychange', consultar)
    const { data: sessao } = supabase.auth.onAuthStateChange(event => {
      if (event !== 'SIGNED_OUT') return
      controller?.abort()
      setNaoLidas(null)
    })
    return () => {
      controller?.abort()
      clearInterval(intervalo)
      window.removeEventListener('focus', consultar)
      document.removeEventListener('visibilitychange', consultar)
      sessao.subscription.unsubscribe()
    }
  }, [administrador, participante, revisaoNotificacoes])

  useEffect(() => {
    let ativo = true
    let timer
    let controller
    let tentativas = 0
    const controlo = criarControloSessao()

    function cancelar() {
      controlo.invalidar()
      clearTimeout(timer)
      controller?.abort()
    }

    async function verificarSessao() {
      if (!ativo || !controlo.id) return
      const pedido = controlo.iniciar()
      const atual = new AbortController()
      controller = atual
      const vigente = () => ativo && controlo.vigente(pedido)
      try {
        const { data: { user }, error: erroUser } = await supabase.auth.getUser()
        if (!vigente()) return
        if (erroUser) throw erroUser
        if (!user || user.id !== pedido.id) throw new Error('Sessão não confirmada.')
        const { data: perfil, error, status } = await supabase.from('profiles')
          .select('role, approval_status').eq('id', user.id).single().abortSignal(AbortSignal.any([atual.signal, AbortSignal.timeout(15000)]))
        if (!vigente()) return
        if (error) throw { status, error }
        tentativas = 0
        setReporLigacao(false)
        const novoAcesso = acessoDoPerfil(perfil, user.id)
        setAcesso(anterior => anterior?.id === novoAcesso?.id && anterior?.papel === novoAcesso?.papel ? anterior : novoAcesso)
        if (!novoAcesso) setMensagem('A tua conta ainda aguarda aprovação ou não tem acesso à competição.')
        else { setPassword(''); setMensagem('') }
      } catch (erro) {
        if (vigente()) {
          setAcesso(null)
          const temporaria = falhaTemporaria(erro)
          setReporLigacao(temporaria)
          if (temporaria) {
            setPassword('')
            timer = setTimeout(verificarSessao, Math.min(30000, 2000 * 2 ** tentativas++))
          } else {
            setMensagem('Não foi possível confirmar a sessão. Volta a entrar.')
          }
        }
      } finally {
        if (vigente()) setAVerificarSessao(false)
      }
    }

    function agendar() {
      cancelar()
      // Não chamar métodos de autenticação dentro do callback síncrono do Supabase.
      timer = setTimeout(verificarSessao, 0)
    }

    const { data: { subscription } } = supabase.auth.onAuthStateChange((evento, sessao) => {
      if (!ativo) return
      const id = sessao?.user?.id ?? null
      const mudou = controlo.mudar(id)
      if (!id || mudou) {
        tentativas = 0
        setReporLigacao(false)
        cancelar()
        setAcesso(null)
        setNaoLidas(null)
        setPedidoNotificacoes(0)
      }
      if (!id) {
        setAVerificarSessao(false)
        if (evento === 'SIGNED_OUT' && !saidaEmCurso.current) {
          setPassword('')
          setMensagem('A sessão terminou. Volta a entrar.')
        }
        return
      }
      if (mudou || evento === 'INITIAL_SESSION') setAVerificarSessao(true)
      if (mudou || ['INITIAL_SESSION', 'SIGNED_IN', 'USER_UPDATED', 'TOKEN_REFRESHED'].includes(evento)) agendar()
    })
    const aoVoltar = () => {
      if (controlo.id && document.visibilityState !== 'hidden') agendar()
    }
    repetir.current = agendar
    window.addEventListener('online', aoVoltar)
    window.addEventListener('focus', aoVoltar)
    document.addEventListener('visibilitychange', aoVoltar)
    return () => {
      ativo = false
      cancelar()
      subscription.unsubscribe()
      repetir.current = null
      window.removeEventListener('online', aoVoltar)
      window.removeEventListener('focus', aoVoltar)
      document.removeEventListener('visibilitychange', aoVoltar)
    }
  }, [])

  async function registar(evento) {
    evento.preventDefault()
    setMensagem('')
    setAEntrar(true)

    try {
      if (!nomeParticipante.trim()) {
        setMensagem('Introduz o teu nome.')
        return
      }

      if (password.length < 6) {
        setMensagem(
          'A palavra-passe deve ter pelo menos 6 caracteres.'
        )
        return
      }

      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            display_name: nomeParticipante.trim(),
          },
        },
      })

      if (error) {
        setMensagem('Erro no registo: ' + error.message)
      } else {
        setMensagem(
          'Conta criada! Aguarda a aprovação do administrador.'
        )
        setNomeParticipante('')
        setEmail('')
        setPassword('')
        setModoRegisto(false)
      }
    } catch {
      setMensagem('Ocorreu um erro ao criar a conta.')
    } finally {
      setAEntrar(false)
    }
  }

  async function entrar(evento) {
    evento.preventDefault()
    setMensagem('')
    setAEntrar(true)

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })

      if (error) {
        setMensagem(
          'Não foi possível entrar. Confirma os teus dados.'
        )
        return
      }

      // A confirmação do perfil e a mudança de conta são tratadas pelo evento de sessão.

    } catch {
      setMensagem('Ocorreu um erro ao iniciar sessão.')
    } finally {
      setAEntrar(false)
    }
  }

  function limparLigacao() {
    if (!destino) return
    const url = new URL(window.location.href)
    url.searchParams.delete('jogo')
    url.searchParams.delete('jornada')
    window.history.replaceState(window.history.state, '', url)
    setDestino(null)
  }

  async function terminarSessao() {
    if (saidaEmCurso.current) return
    saidaEmCurso.current = true
    setASair(true)
    setErroSaida('')
    try {
      await prepararSaidaPush()
      const { error } = await supabase.auth.signOut()
      if (error) throw new Error('Não foi possível terminar a sessão. Tenta novamente.')
      setAcesso(null)
      setEmail('')
      setPassword('')
      setMensagem('')
      setPedidoNotificacoes(0)
      setNaoLidas(null)
      limparLigacao()
    } catch (error) {
      setErroSaida(error.message || 'Não foi possível terminar a sessão.')
    } finally {
      concluirSaidaPush()
      saidaEmCurso.current = false
      setASair(false)
    }
  }

  if (reporLigacao) {
    return <div className="pl-app"><div className="pl-login-page">
      <section className="pl-login-card">
        <p role="status">A restabelecer a ligação… Vamos tentar novamente.</p>
        <button type="button" className="pl-logout" onClick={() => repetir.current?.()}>Tentar agora</button>
        <button type="button" className="pl-logout" disabled={aSair} onClick={terminarSessao}>Sair</button>
        {erroSaida && <p role="alert">{erroSaida}</p>}
      </section>
    </div></div>
  }
  if (aVerificarSessao) {
    return (
      <div className="pl-app">
        <div className="pl-login-page">
          <p style={{ color: 'var(--pl-ouro)' }}>
            A carregar Predict League...
          </p>
        </div>
      </div>
    )
  }

  if (administrador || participante) {
    return (
      <div className="pl-app">

        <header className="pl-topbar">
          <div className="pl-topbar-brand">
            <MarcaPredictLeague />
            <span>PREDICT LEAGUE</span>
          </div>

          <div className="pl-topbar-actions">
            <button
              type="button"
              className="pl-logout pl-sino"
              aria-label={naoLidas > 0
                ? `Abrir notificações (${naoLidas} ${naoLidas === 1 ? 'aviso por ler' : 'avisos por ler'})`
                : 'Abrir notificações'}
              title="Notificações"
              onClick={() => {
                limparLigacao()
                setPedidoNotificacoes(n => n + 1)
              }}
            >
              <IconePainel nome="notificacoes" />
              {naoLidas > 0 && <span className="pl-sino-contador" aria-hidden="true">{naoLidas > 99 ? '99+' : naoLidas}</span>}
            </button>

            <button
              type="button"
              className="pl-logout"
              disabled={aSair}
              onClick={terminarSessao}
            >
              {aSair ? 'A sair…' : 'Sair'}
            </button>
          </div>
        </header>
        {erroSaida && <p role="alert" style={{ padding: '12px 28px', color: '#fca5a5' }}>{erroSaida}</p>}

        {administrador
          ? <Dashboard key={acesso.id} pedidoNotificacoes={pedidoNotificacoes} atualizarSino={atualizarSino} naoLidasTotal={naoLidas} destino={destino} limparLigacao={limparLigacao} />
          : <PainelParticipante key={acesso.id} pedidoNotificacoes={pedidoNotificacoes} atualizarSino={atualizarSino} naoLidasTotal={naoLidas} destino={destino} limparLigacao={limparLigacao} />}
      </div>
    )
  }

  return (
    <div className="pl-app">

      <div className="pl-login-page">
        <form
          className="pl-login-card"
          onSubmit={modoRegisto ? registar : entrar}
        >
          <div className="pl-login-icon">
            <MarcaPredictLeague />
          </div>

          <h1 className="pl-login-title">
            Predict League
          </h1>

          <p className="pl-login-subtitle">
            {modoRegisto
              ? 'Cria a tua conta e entra na competição'
              : 'Entra na tua liga de prognósticos'}
          </p>

          {modoRegisto && (
            <>
              <label
                className="pl-login-label"
                htmlFor="pl-nome"
              >
                Nome do participante
              </label>

              <input
                id="pl-nome"
                className="pl-login-input"
                type="text"
                placeholder="O teu nome"
                value={nomeParticipante}
                onChange={e => setNomeParticipante(e.target.value)}
                required
              />
            </>
          )}

          <label
            className="pl-login-label"
            htmlFor="pl-email"
          >
            Email
          </label>

          <input
            id="pl-email"
            className="pl-login-input"
            type="email"
            autoComplete="email"
            placeholder="O teu email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
          />

          <label
            className="pl-login-label"
            htmlFor="pl-password"
          >
            Palavra-passe
          </label>

          <input
            id="pl-password"
            className="pl-login-input"
            type="password"
            autoComplete={modoRegisto ? "new-password" : "current-password"}
            placeholder="A tua palavra-passe"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
          />

          <button
            type="submit"
            className="pl-login-submit"
            disabled={aEntrar}
          >
            {aEntrar
              ? 'A processar...'
              : modoRegisto
                ? 'Registar conta'
                : 'Entrar'}
          </button>

          <button
            type="button"
            className="pl-login-switch"
            onClick={() => {
              setModoRegisto(!modoRegisto)
              setMensagem('')
            }}
          >
            {modoRegisto
              ? 'Voltar ao início de sessão'
              : 'Criar conta'}
          </button>

          {!modoRegisto && (
            <a className="pl-login-switch pl-login-link" href="/?recuperar=pedido">
              Esqueceste-te da palavra-passe?
            </a>
          )}

          {mensagem && (
            <p className="pl-login-message" role="status">
              {mensagem}
            </p>
          )}
        </form>
      </div>
    </div>
  )
}

export default App

