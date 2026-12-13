// Regras de interface. O servidor continua a ser a autoridade dos dados e permissões.
export function instanteJogo(jogo) {
  if (!jogo?.kickoff) return null
  const instante = Date.parse(jogo.kickoff)
  return Number.isFinite(instante) ? instante : null
}
export function prognosticoAberto(jogo, agora = Date.now()) {
  const instante = instanteJogo(jogo)
  return jogo?.status === 'scheduled' && instante !== null && instante > agora
}
export function prognosticosRevelados(jogo, agora = Date.now()) {
  const instante = instanteJogo(jogo)
  return instante !== null && instante <= agora &&
    !['postponed', 'cancelled', 'canceled'].includes(jogo?.status)
}
export function lerPrognostico(jogo, palpite) {
  const golos = [palpite?.casa, palpite?.fora]
  if (golos.some(golo => golo == null || String(golo).trim() === '')) return null
  const [casa, fora] = golos.map(Number)
  if (![casa, fora].every(golo => Number.isSafeInteger(golo) && golo >= 0)) return null
  return { match_id: jogo.id, home_goals: casa, away_goals: fora }
}
export function campeoesDaJornada(jogadores, concluida = false) {
  const validos = jogadores.filter(j => j.pontos != null && j.resultados_exatos != null &&
    Number.isFinite(Number(j.pontos)) && Number.isFinite(Number(j.resultados_exatos)))
  if (!validos.length) return []
  const pontos = Math.max(...validos.map(j => Number(j.pontos)))
  if (!concluida && pontos <= 0) return []
  const candidatos = validos.filter(j => Number(j.pontos) === pontos)
  const exatos = Math.max(...candidatos.map(j => Number(j.resultados_exatos)))
  return candidatos.filter(j => Number(j.resultados_exatos) === exatos)
}
export function acessoDoPerfil(perfil, utilizadorId) {
  if (!utilizadorId || perfil?.approval_status !== 'approved' ||
    !['admin', 'participant'].includes(perfil.role)) return null
  return { id: utilizadorId, papel: perfil.role }
}
// Ignora respostas iniciadas antes de uma saída ou mudança de conta.
export function criarControloSessao() {
  let id = null
  let revisao = 0
  return {
    get id() { return id },
    mudar(novoId) { if (id !== novoId) { id = novoId; revisao += 1; return true } return false },
    invalidar() { revisao += 1 },
    iniciar() { return { id, revisao: ++revisao } },
    vigente(pedido) { return pedido.id === id && pedido.revisao === revisao && id !== null },
  }
}

export function falhaTemporaria(erro, status = erro?.status) {
  return status === 0 || status === 408 || status === 429 || status >= 500 ||
    erro?.name === 'AuthRetryableFetchError' || erro?.name === 'TimeoutError' ||
    (status == null && erro instanceof TypeError)
}
