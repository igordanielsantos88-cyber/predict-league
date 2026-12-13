// Cada reserva é atómica no PostgreSQL. Só se inicia trabalho durante a janela.
// Uma falha interrompe novas reservas mas aguarda as que já foram iniciadas.
export async function consumirFila(reservar, enviar, agora = Date.now) {
  const limite = 80
  const inicio = agora()
  let processados = 0, aceites = 0, repeticoes = 0, incertos = 0
  let parar = false
  const vistos = new Set()
  async function enviarUm() {
    const item = await reservar()
    if (!item) { parar = true; return }
    if (!item.id || !item.claimToken || vistos.has(item.id)) {
      throw new Error('Reserva inválida ou repetida')
    }
    vistos.add(item.id)
    const estado = await enviar(item)
    processados++
    if (estado === 'accepted') aceites++
    if (estado === 'uncertain') incertos++
    if (estado === 'pending') { repeticoes++; parar = true }
  }
  // Uma única consulta se a fila estiver vazia. Depois, até quatro em paralelo.
  while (!parar && vistos.size < limite && agora() - inicio < 20000) {
    const lote = vistos.size === 0 ? 1 : Math.min(4, limite - vistos.size)
    const resultados = await Promise.allSettled(Array.from({ length:lote }, enviarUm))
    if (resultados.some(r => r.status === 'rejected')) throw new Error('Falha no lote')
  }
  return { processados, aceites, repeticoes, incertos }
}

// O contrato SQL só permite repetir uma rejeição explícita após um minuto.
// Respeitar também Retry-After HTTP-date. Nunca repetir uma aceitação incerta.
export function destinoPush(status, depois, agora = Date.now()) {
  if (status >= 200 && status < 300) return ['accepted', null]
  if (status === 404 || status === 410) return ['failed', 'subscription_expired']
  if (status === 429) {
    const valor = depois?.trim()
    const espera = !valor ? 0 : /^\d+$/.test(valor) ? Number(valor)*1000 :
      valor.endsWith('GMT') ? Date.parse(valor)-agora : NaN
    if (espera <= 60000) return ['pending','rate_limited']
    return ['failed','rate_limited']
  }
  return [status >= 500 ? 'uncertain' : 'failed','provider_rejected']
}
