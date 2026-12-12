// Pure presentation helpers; no backend calls or scoring logic.
export const TIPO_RETIFICACAO = 'match_result_correction'
export const FILTROS_AVISOS = Object.freeze([
  Object.freeze({ id: 'todas', nome: 'Todas' }),
  Object.freeze({ id: 'nao-lidas', nome: 'Por ler' }),
  Object.freeze({ id: 'retificacoes', nome: 'Retificações' }),
])

export function categoriaAviso(tipo) {
  if (tipo === TIPO_RETIFICACAO) return 'Retificação'
  if (tipo === 'new_match') return 'Novo jogo'
  if (tipo === 'match_result') return 'Resultado'
  if (tipo === 'challenge_invite' || tipo === 'challenge_result') return 'Desafio'
  if (tipo === 'achievement') return 'Conquista'
  if (tipo === 'match_reminder' || (typeof tipo === 'string' && tipo.startsWith('reminder_'))) return 'Lembrete'
  return 'Aviso'
}

export function filtrarAvisos(avisos, filtro) {
  const lista = Array.isArray(avisos) ? avisos : []
  if (filtro === 'nao-lidas') return lista.filter(n => n.lida === false)
  if (filtro === 'retificacoes') return lista.filter(n => n.tipo === TIPO_RETIFICACAO)
  return lista.slice()
}

export function agruparPorJornada(avisos) {
  const entradas = new Map()
  for (const aviso of avisos) {
    // Never hide a correction in a collapsed round: keep chronological position.
    const chave = aviso.tipo !== TIPO_RETIFICACAO && aviso.jornadaNome && aviso.jornadaId
      ? `jornada:${aviso.jornadaId}` : `aviso:${aviso.id}`
    if (!entradas.has(chave)) entradas.set(chave, [])
    entradas.get(chave).push(aviso)
  }
  return [...entradas]
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export function destinoJornada(aviso) {
  return (aviso.tipo === 'match_result' || aviso.tipo === TIPO_RETIFICACAO) &&
    typeof aviso.jornadaId === 'string' && uuid.test(aviso.jornadaId)
    ? `/?jornada=${aviso.jornadaId}` : null
}

export function mensagemVazia(filtro) {
  if (filtro === 'nao-lidas') return 'Não tens avisos por ler entre os últimos 50.'
  if (filtro === 'retificacoes') return 'Não há retificações entre os últimos 50 avisos.'
  return 'Ainda não tens notificações.'
}
