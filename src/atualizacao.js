// Agrupa o regresso do Safari (pageshow, visibilitychange e focus) num só pedido.
export function vigiarRegresso(atualizar, periodo = 30000) {
  let timer
  let ocupado = false
  let pendente = false
  let terminado = false
  const controlo = new AbortController()
  async function executar() {
    if (terminado || document.hidden) return
    if (ocupado) { pendente = true; return }
    ocupado = true
    try { await atualizar(controlo.signal) }
    finally {
      ocupado = false
      if (pendente && !terminado) { pendente = false; agendar() }
    }
  }
  function agendar() {
    clearTimeout(timer)
    if (!document.hidden) timer = setTimeout(executar, 180)
  }
  const intervalo = setInterval(agendar, periodo)
  const eventos = ['focus','pageshow','online']
  eventos.forEach(nome => window.addEventListener(nome, agendar))
  document.addEventListener('visibilitychange', agendar)
  return () => {
    terminado = true
    controlo.abort()
    clearTimeout(timer)
    clearInterval(intervalo)
    eventos.forEach(nome => window.removeEventListener(nome, agendar))
    document.removeEventListener('visibilitychange', agendar)
  }
}

export function idadeRevisao(data, agora = Date.now()) {
  const instante = Date.parse(data)
  return Number.isFinite(instante) ? Math.max(0, Math.floor((agora - instante) / 60000)) : null
}
