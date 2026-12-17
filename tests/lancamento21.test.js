import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { acessoDoPerfil, criarControloSessao } from '../src/regrasCompeticao.js'

const origem = 'https://liga.invalid'
const jogo = 'ABCDEF12-1234-4321-8000-111111111111'
function ensaio(janelas = []) {
  const handlers = {}, avisos = [], abertas = []
  const self = {
    location: { origin: origem },
    addEventListener: (tipo, fn) => { handlers[tipo] = fn },
    clients: { matchAll: async () => janelas, openWindow: async u => abertas.push(u) },
    registration: { showNotification: async (title, opts) => avisos.push({title, ...opts}) },
  }
  runInNewContext(readFileSync(new URL('../public/push-sw.js', import.meta.url), 'utf8'), { self, URL })
  async function emitir(tipo, dados) {
    let tarefa
    handlers[tipo]({ ...dados, waitUntil: p => { tarefa = p } })
    assert.ok(tarefa)
    await tarefa
  }
  return { avisos, abertas,
    push: json => emitir('push', { data: { json } }),
    clicar: matchId => emitir('notificationclick', { notification: { close() {}, data: { matchId } } }),
  }
}
test('push simulado conduz ao jogo certo sem utilizar janelas externas', async () => {
  const e = ensaio([{ url: 'https://outra.invalid', navigate: assert.fail }])
  await e.push(() => ({ matchId: jogo, title: 'Jornada' }))
  await e.clicar(e.avisos[0].data.matchId)
  assert.deepEqual(e.abertas, [origem + '/?jogo=' + jogo.toLowerCase()])
})
test('aviso incompleto mantém texto de recurso e destino interno', async () => {
  const e = ensaio()
  await e.push(() => { throw Error('JSON') })
  assert.equal(e.avisos[0].title, 'Predict League')
  await e.clicar('https://outra.invalid')
  assert.deepEqual(e.abertas, [origem + '/'])
})
test('aviso recupera de uma janela encerrada e reutiliza a seguinte', async () => {
  let focos = 0
  const e = ensaio([{ url: origem, navigate: async () => null },
    { url: origem, navigate: async () => ({ focus: async () => { focos++ } }) }])
  await e.clicar(jogo)
  assert.equal(focos, 1)
  assert.equal(e.abertas.length, 0)
})
test('papéis aprovados e troca de conta invalidam pedidos anteriores', () => {
  const ctrl = criarControloSessao()
  ctrl.mudar('a')
  const antigo = ctrl.iniciar()
  ctrl.mudar('b')
  ctrl.mudar('a')
  assert.equal(ctrl.vigente(antigo), false)
  for (const role of ['participant', 'admin']) {
    assert.equal(acessoDoPerfil({role, approval_status:'pending'}, 'a'), null)
    assert.equal(acessoDoPerfil({role, approval_status:'approved'}, 'a').papel, role)
  }
})
