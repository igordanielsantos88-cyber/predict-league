import assert from 'node:assert/strict'
import test from 'node:test'
import { criarControloRecuperacao } from '../src/controloRecuperacao.js'

function autenticarFicticiamente() {
  let observador
  let consultar = async () => ({ data: { user: { id: 'conta-a' } }, error: null })
  const auth = {
    onAuthStateChange(callback) {
      observador = callback
      return { data: { subscription: { unsubscribe() {} } } }
    },
    getUser: () => consultar(),
  }
  return {
    auth,
    emitir(evento, id = 'conta-a') {
      observador?.(evento, id ? { user: { id }, access_token: 'token-ficticio', refresh_token: 'refresh-ficticio', token_type: 'bearer', expires_in: 3600 } : null)
    },
    consultarCom(callback) { consultar = callback },
  }
}

test('recuperação recebida antes da montagem continua disponível para confirmação', async () => {
  const fonte = autenticarFicticiamente()
  const controlo = criarControloRecuperacao(fonte.auth)
  fonte.emitir('PASSWORD_RECOVERY')
  const recuperacao = controlo.obter()
  assert.ok(recuperacao, 'O evento anterior à montagem não pode desaparecer')
  assert.equal(recuperacao.id, 'conta-a')
  assert.equal(await controlo.confirmar(recuperacao), true)
})

test('uma sessão comum nunca autoriza recuperação de palavra-passe', async () => {
  const fonte = autenticarFicticiamente()
  const controlo = criarControloRecuperacao(fonte.auth)
  for (const evento of ['INITIAL_SESSION', 'SIGNED_IN', 'TOKEN_REFRESHED', 'USER_UPDATED']) {
    fonte.emitir(evento)
    assert.equal(controlo.obter(), null)
    assert.equal(await controlo.confirmar(controlo.obter()), false)
  }
})

test('sessão inicial e renovações da mesma conta preservam a recuperação', async () => {
  const fonte = autenticarFicticiamente()
  const controlo = criarControloRecuperacao(fonte.auth)
  fonte.emitir('INITIAL_SESSION', null)
  fonte.emitir('PASSWORD_RECOVERY')
  const recuperacao = controlo.obter()
  for (const evento of ['INITIAL_SESSION', 'SIGNED_IN', 'TOKEN_REFRESHED', 'USER_UPDATED']) {
    fonte.emitir(evento)
    assert.equal(await controlo.confirmar(recuperacao), true)
  }
})

test('mudar de conta invalida a recuperação anterior', async () => {
  const fonte = autenticarFicticiamente()
  const controlo = criarControloRecuperacao(fonte.auth)
  fonte.emitir('PASSWORD_RECOVERY')
  const recuperacao = controlo.obter()
  fonte.emitir('SIGNED_IN', 'conta-b')
  assert.equal(await controlo.confirmar(recuperacao), false)
  fonte.emitir('INITIAL_SESSION', 'conta-a')
  assert.equal(controlo.obter(), null)
})

test('sair e voltar à mesma conta durante a verificação impede a submissão antiga', async () => {
  const fonte = autenticarFicticiamente()
  const controlo = criarControloRecuperacao(fonte.auth)
  fonte.emitir('PASSWORD_RECOVERY')
  const recuperacao = controlo.obter()
  let responder
  let consultado = false
  fonte.consultarCom(() => {
    consultado = true
    return new Promise(resolve => { responder = resolve })
  })
  const verificacao = controlo.confirmar(recuperacao)
  assert.equal(consultado, true)
  fonte.emitir('SIGNED_OUT', null)
  fonte.emitir('SIGNED_IN')
  responder({ data: { user: { id: 'conta-a' } }, error: null })
  assert.equal(await verificacao, false)
})

test('a confirmação exige a identidade validada pelo servidor', async () => {
  const fonte = autenticarFicticiamente()
  const controlo = criarControloRecuperacao(fonte.auth)
  fonte.emitir('PASSWORD_RECOVERY')
  const recuperacao = controlo.obter()
  fonte.consultarCom(async () => ({ data: { user: { id: 'conta-b' } }, error: null }))
  assert.equal(await controlo.confirmar(recuperacao), false)
  fonte.consultarCom(async () => ({ data: { user: { id: 'conta-a' } }, error: { message: 'Sessão inválida' } }))
  assert.equal(await controlo.confirmar(recuperacao), false)
})

test('concluir consome a recuperação sem invalidar uma ligação mais recente', async () => {
  const fonte = autenticarFicticiamente()
  const controlo = criarControloRecuperacao(fonte.auth)
  fonte.emitir('PASSWORD_RECOVERY')
  const antiga = controlo.obter()
  fonte.emitir('PASSWORD_RECOVERY')
  const atual = controlo.obter()
  controlo.concluir(antiga)
  assert.equal(await controlo.confirmar(atual), true)
  assert.equal(await controlo.confirmar(antiga), false)
  controlo.concluir(atual)
  assert.equal(await controlo.confirmar(atual), false)
  assert.equal(controlo.obter(), null)
})

