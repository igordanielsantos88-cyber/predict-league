import { useEffect, useState } from 'react'
import { supabase } from './supabase'

const grupos = [
  ['Avisos nos dispositivos', [
    ['new_matches', 'Novos jogos'],
    ['reminders', 'Lembretes de prognósticos'],
    ['results', 'Resultados publicados'],
  ]],
  ['Avisos na aplicação', [
    ['challenge_invites', 'Convites para desafios'],
    ['challenge_results', 'Resultados de desafios'],
    ['achievements', 'Medalhas e distinções'],
  ]],
]
const categorias = grupos.flatMap(([, campos]) => campos)

export default function PreferenciasPush() {
  const [estado, setEstado] = useState(null)
  const [preferencias, setPreferencias] = useState(null)
  const [aGuardar, setAGuardar] = useState(false)
  const [mensagem, setMensagem] = useState(null)
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    const pedido = new AbortController()
    async function carregar() {
      const { data, error } = await supabase.rpc('obter_preferencias_push').abortSignal(pedido.signal)
      if (pedido.signal.aborted) return
      if (error || !data?.conta || categorias.some(([id]) => typeof data[id] !== 'boolean')) {
        setEstado({ erro: 'Não foi possível carregar as preferências de push.' })
        return
      }
      setEstado(data)
      setPreferencias(data)
    }
    void carregar()
    return () => pedido.abort()
  }, [tentativa])

  async function guardar(evento) {
    evento.preventDefault()
    if (aGuardar || !preferencias) return
    setAGuardar(true)
    setMensagem(null)
    try {
      const { data, error } = await supabase.rpc('guardar_preferencias_push', {
        p_conta: preferencias.conta,
        ...Object.fromEntries(categorias.map(([id]) => [`p_${id}`, preferencias[id]])),
      })
      if (error || data !== true) throw new Error()
      setEstado(preferencias)
      setMensagem({ texto: 'Preferências guardadas.' })
    } catch {
      setMensagem({ erro: true, texto: 'Não foi possível guardar. Tenta novamente.' })
    } finally {
      setAGuardar(false)
    }
  }

  return (
    <section className="pn-item pn-preferencias" aria-labelledby="pn-preferencias-titulo">
      <h3 id="pn-preferencias-titulo">Preferências de notificações</h3>
      {!estado && <p role="status">A carregar preferências…</p>}
      {estado?.erro && <>
        <p role="alert" className="pn-erro">{estado.erro}</p>
        <button type="button" onClick={() => {
          setEstado(null)
          setTentativa(valor => valor + 1)
        }}>Tentar novamente</button>
      </>}
      {preferencias && (
        <form onSubmit={guardar}>
          {grupos.map(([grupo, campos]) => <fieldset key={grupo} disabled={aGuardar}>
            <legend>{grupo}</legend>
            {campos.map(([id, nome]) => (
              <label key={id}>
                <input type="checkbox" checked={preferencias[id]} onChange={e => {
                  setPreferencias({ ...preferencias, [id]: e.target.checked })
                  setMensagem(null)
                }} />
                {nome}
              </label>
            ))}
          </fieldset>)}
          <button type="submit" disabled={aGuardar || categorias.every(([id]) => estado[id] === preferencias[id])}>
            {aGuardar ? 'A guardar…' : 'Guardar preferências'}
          </button>
          {mensagem && <p role={mensagem.erro ? 'alert' : 'status'} className={mensagem.erro ? 'pn-erro' : undefined}>{mensagem.texto}</p>}
        </form>
      )}
    </section>
  )
}
