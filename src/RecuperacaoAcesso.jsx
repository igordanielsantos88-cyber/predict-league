import { useEffect, useState } from 'react'
import { supabase, controloRecuperacao } from './supabase'
import { MarcaPredictLeague } from './IconePainel'

const pedido = '/?recuperar=pedido'
const instrucao = 'Se existir uma conta com esse e-mail, vais receber uma ligação para escolher uma nova palavra-passe. Verifica também o spam.'

export default function RecuperacaoAcesso({ confirmar }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [repeticao, setRepeticao] = useState('')
  const [fase, setFase] = useState(confirmar ? 'validar' : 'pedido')
  const [conta, setConta] = useState(null)
  const [mensagem, setMensagem] = useState('')
  const [ocupado, setOcupado] = useState(false)

  useEffect(() => {
    if (!confirmar) return
    let recuperacaoObservada = null
    const prazo = window.setTimeout(() => setFase(fase => fase === 'validar' ? 'expirada' : fase), 5000)
    function mostrarRecuperacao(recuperacao) {
      if (!recuperacao) return
      recuperacaoObservada = recuperacao
      window.clearTimeout(prazo)
      setConta(recuperacao)
      setFase('alterar')
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((evento, sessao) => {
      const recuperacao = controloRecuperacao.obter()
      if (evento === 'PASSWORD_RECOVERY' && recuperacao) {
        mostrarRecuperacao(recuperacao)
      } else if ((!sessao?.user?.id && evento === 'INITIAL_SESSION') ||
        (recuperacaoObservada && recuperacao !== recuperacaoObservada)) {
        setConta(null)
        setFase(fase => fase === 'concluida' ? fase : 'expirada')
      }
    })
    // Releitura após subscrever também cobre o intervalo entre render e efeito.
    mostrarRecuperacao(controloRecuperacao.obter())
    return () => {
      window.clearTimeout(prazo)
      subscription.unsubscribe()
    }
  }, [confirmar])

  async function pedirLigacao(evento) {
    evento.preventDefault()
    if (ocupado || !email.trim()) return
    setOcupado(true)
    setMensagem('')
    try {
      const redirectTo = new URL('/?recuperar=confirmar', window.location.origin).href
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo })
      if (error) {
        setMensagem(error.code === 'over_email_send_rate_limit'
          ? 'Já houve vários pedidos de e-mail. Aguarda alguns minutos e tenta novamente.'
          : 'O serviço de e-mail não conseguiu processar o pedido. Tenta novamente mais tarde.')
        return
      }
      setFase('enviada')
    } catch {
      setMensagem('Não foi possível pedir a ligação de recuperação. Tenta novamente.')
    } finally {
      setOcupado(false)
    }
  }

  async function alterarPassword(evento) {
    evento.preventDefault()
    if (ocupado || !conta || fase !== 'alterar') return
    if (password.length < 8 || password !== repeticao) {
      setMensagem(password.length < 8
        ? 'Escolhe uma palavra-passe com pelo menos 8 caracteres.'
        : 'As palavras-passe têm de ser iguais.')
      return
    }

    setOcupado(true)
    setMensagem('')
    try {
      const confirmada = await controloRecuperacao.confirmar(conta)
      if (controloRecuperacao.obter() !== conta) return
      if (!confirmada) {
        setConta(null)
        setFase('expirada')
        return
      }
      const { error: erroAlteracao } = await supabase.auth.updateUser({ password })
      if (controloRecuperacao.obter() !== conta) return
      if (erroAlteracao) {
        setMensagem(erroAlteracao.code === 'same_password'
          ? 'Escolhe uma palavra-passe diferente da anterior.'
          : 'Não foi possível guardar essa palavra-passe. Escolhe outra ou pede uma nova ligação.')
        return
      }
      setPassword('')
      setRepeticao('')
      controloRecuperacao.concluir(conta)
      setConta(null)
      setFase('concluida')
    } catch {
      if (controloRecuperacao.obter() === conta) {
        setMensagem('Não foi possível guardar a palavra-passe. Tenta novamente.')
      }
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div className="pl-app">
      <main className="pl-login-page">
        <section className="pl-login-card" aria-labelledby="pl-recuperar-titulo">
          <div className="pl-login-icon"><MarcaPredictLeague /></div>
          <h1 id="pl-recuperar-titulo" className="pl-login-title">
            {fase === 'alterar' ? 'Nova palavra-passe' : 'Recuperar acesso'}
          </h1>
          {fase === 'pedido' && (
            <form onSubmit={pedirLigacao}>
              <p className="pl-login-subtitle">Usa o e-mail com que criaste a conta.</p>
              <label className="pl-login-label" htmlFor="pl-recuperar-email">E-mail</label>
              <input id="pl-recuperar-email" className="pl-login-input" type="email" autoComplete="email"
                value={email} onChange={evento => setEmail(evento.target.value)} required />
              <button type="submit" className="pl-login-submit" disabled={ocupado}>
                {ocupado ? 'A pedir ligação…' : 'Enviar ligação de recuperação'}
              </button>
            </form>
          )}
          {fase === 'enviada' && <p className="pl-login-message" role="status">{instrucao}</p>}
          {fase === 'validar' && <p className="pl-login-message" role="status">A validar a ligação…</p>}
          {fase === 'expirada' && (
            <>
              <p className="pl-login-message" role="alert">Esta ligação já não está disponível. Pede uma nova.</p>
              <a className="pl-login-switch pl-login-link" href={pedido}>Pedir nova ligação</a>
            </>
          )}
          {fase === 'alterar' && (
            <form onSubmit={alterarPassword}>
              <p className="pl-login-subtitle">Escolhe uma palavra-passe com pelo menos 8 caracteres.</p>
              <label className="pl-login-label" htmlFor="pl-recuperar-password">Nova palavra-passe</label>
              <input id="pl-recuperar-password" className="pl-login-input" type="password" autoComplete="new-password"
                value={password} onChange={evento => setPassword(evento.target.value)} required />
              <label className="pl-login-label" htmlFor="pl-recuperar-repeticao">Repetir palavra-passe</label>
              <input id="pl-recuperar-repeticao" className="pl-login-input" type="password" autoComplete="new-password"
                value={repeticao} onChange={evento => setRepeticao(evento.target.value)} required />
              <button type="submit" className="pl-login-submit" disabled={ocupado}>
                {ocupado ? 'A guardar…' : 'Guardar nova palavra-passe'}
              </button>
            </form>
          )}
          {fase === 'concluida' && (
            <>
              <p className="pl-login-message" role="status">Palavra-passe atualizada.</p>
              <a className="pl-login-switch pl-login-link" href="/">Continuar para a Predict League</a>
            </>
          )}
          {mensagem && <p className="pl-login-message" role="alert">{mensagem}</p>}
          {['pedido', 'enviada', 'expirada'].includes(fase) &&
            <a className="pl-login-switch pl-login-link" href="/">Voltar ao início de sessão</a>}
        </section>
      </main>
    </div>
  )
}
