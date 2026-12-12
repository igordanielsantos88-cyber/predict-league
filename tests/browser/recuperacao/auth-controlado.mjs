import { criarControloRecuperacao } from 'app-controlo'

const observadores = new Set()
const cenario = new URLSearchParams(window.location.search).get('cenario')
const identidade = 'conta-ficticia-mesmo-id'
let sessao = null
let geracao = 0
let ultimoMarcador = null
let pedidoPendente = null
let consultas = 0
let alteracoes = 0

function emitir(evento) {
  for (const observador of [...observadores]) observador(evento, sessao)
}

function resposta() {
  return { data: { user: { id: identidade } }, error: null }
}

function pendente(metodo) {
  if (pedidoPendente) throw new Error('Já existe um pedido controlado pendente.')
  return new Promise((resolve, reject) => {
    pedidoPendente = { metodo, resolve, reject }
  })
}

export const supabase = {
  auth: {
    onAuthStateChange(callback) {
      observadores.add(callback)
      queueMicrotask(() => {
        if (observadores.has(callback)) callback('INITIAL_SESSION', sessao)
      })
      return { data: { subscription: { unsubscribe() { observadores.delete(callback) } } } }
    },
    getUser() {
      consultas += 1
      return cenario.startsWith('getUser-') && consultas === 1
        ? pendente('getUser')
        : Promise.resolve(resposta())
    },
    updateUser() {
      alteracoes += 1
      if (cenario.startsWith('updateUser-') && alteracoes === 1) return pendente('updateUser')
      emitir('USER_UPDATED')
      return Promise.resolve(resposta())
    },
  },
}

// Mantém o controlador real e a ordem das duas subscrições de autenticação.
export const controloRecuperacao = criarControloRecuperacao(supabase.auth)

function recuperar() {
  geracao += 1
  sessao = { user: { id: identidade } }
  emitir('PASSWORD_RECOVERY')
  ultimoMarcador = controloRecuperacao.obter()
}

export function prepararRecuperacaoInicial() {
  recuperar()
}

function resolverPedido() {
  if (!pedidoPendente) throw new Error('Não existe um pedido pendente para resolver.')
  const atual = pedidoPendente
  pedidoPendente = null
  if (cenario.endsWith('-rejeicao')) {
    atual.reject(new Error('Erro fictício de um pedido antigo.'))
  } else if (cenario.endsWith('-erro')) {
    atual.resolve({ data: { user: null }, error: { code: 'same_password' } })
  } else {
    if (atual.metodo === 'updateUser') emitir('USER_UPDATED')
    atual.resolve(resposta())
  }
}

export const comandos = Object.freeze({
  recuperar,
  resolverPedido,
  estado() {
    return {
      geracao,
      consultas,
      alteracoes,
      pedidoPendente: pedidoPendente?.metodo ?? null,
      marcadorMaisRecenteAtivo: Boolean(ultimoMarcador) && controloRecuperacao.obter() === ultimoMarcador,
      temMarcador: Boolean(controloRecuperacao.obter()),
    }
  },
})
