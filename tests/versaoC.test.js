import test from 'node:test'
import assert from 'node:assert/strict'
import {
  intervalo,
  analisar,
  ordenar,
  equipas,
  destaques,
  simular,
  valido,
} from '../src/analiseC.js'
import { nomeValido, guardar, preferencias } from '../src/preferenciasC.js'
const jogos = Array.from({ length: 6 }, (_, i) => ({
  id: i,
  jornada_id: i + 1,
  kickoff: '2025-01-01',
  home_score: 2,
  away_score: 1,
  home_team: 'Porto',
  away_team: 'Braga',
  status: 'finished',
  is_bonus: i === 0,
}))
const rondas = jogos.map((j) => ({
  id: j.jornada_id,
  numero: j.jornada_id,
  jogos: [j],
}))
const tabela = ['a', 'b', 'c'].map((user_id, i) => ({
  user_id,
  jogador: user_id,
  pontos: [21, 13, 0][i],
}))
const ps = jogos.flatMap((j) =>
  tabela
    .filter((x) => x.user_id !== 'c' || j.id !== 0)
    .map((x) => ({
      match_id: j.id,
      user_id: x.user_id,
      home_goals: x.user_id === 'c' ? 0 : x.user_id === 'b' && j.id > 1 ? 3 : 2,
      away_goals: 1,
    })),
)
const d = { ...analisar(tabela, jogos, ps, rondas), total: 6 }
test('ordem numérica e próxima jornada antes das futuras', () => {
  const g = (n) => ({
    numero: n,
    jogos: [{ status: 'scheduled', kickoff: '2030-01-' + n }],
  })
  assert.deepEqual(
    ordenar(
      [g(12), { ...rondas[0], numero: 9 }, { ...rondas[1], numero: 10 }, g(11)],
      0,
    ).map((x) => x.numero),
    [11, 10, 9, 12],
  )
})
test('não revela jogos abertos, adiados, anulados ou futuros', () => {
  for (const status of ['scheduled', 'postponed', 'cancelled', 'live'])
    assert.ok(!valido({ ...jogos[0], status }))
  assert.ok(!valido({ ...jogos[0], kickoff: '2999-01-01' }))
})
test('afinidade separa exato e tendência, sem imputar faltas', () => {
  assert.equal(d.pares[0].e, 2)
  assert.equal(d.pares[0].t, 6)
  assert.equal(d.pares[1].n, 5)
})
test('matriz e frente a frente têm uma entrada por par', () => {
  assert.equal(d.pares.length, 3)
  assert.equal(
    d.pares[0].xs.reduce((s, x) => s + x.d, 0),
    8,
  )
})
test('recusa duplicados e divergências da tabela', () => {
  assert.throws(() => analisar(tabela, jogos, [...ps, ps[0]], rondas))
  assert.throws(() => analisar(tabela, jogos, [], rondas))
})
test('sete cenários sem alterar pontuação oficial ou bónus', () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6].map((m) => simular(d, m)[0].valor),
    [6, 6, 18, 15, 0, 21, 15],
  )
  assert.equal(d.jogadores[0].p, 21)
})
test('títulos, maioria, empates e equipas', () => {
  assert.equal(destaques(d).find((x) => x[0].startsWith('Sniper'))[1], 'a')
  assert.equal(destaques(d).find((x) => x[0].startsWith('Caseiro'))[1], 'a · b')
  assert.equal(equipas(d.todos)[1].n, 17)
})
test('nome válido e limites', () => {
  assert.ok(nomeValido('Ígor'))
  for (const x of [' ', '<b>', 'a'.repeat(33), 'a\nb'])
    assert.ok(!nomeValido(x))
})
test('preferências separadas por conta', () => {
  const m = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { setItem: (k, v) => m.set(k, v), getItem: (k) => m.get(k) },
  })
  globalThis.document = { documentElement: { dataset: {} } }
  guardar('a', { tema: 'claro' })
  assert.equal(preferencias('a').tema, 'claro')
  assert.deepEqual(preferencias('b'), {})
  delete globalThis.localStorage
  delete globalThis.document
})
test('intervalo recalcula a matriz e preserva os totais da época', () => {
  const f = intervalo({ ...d, numeros: [1, 2, 3, 4, 5, 6] }, 3, 5)
  assert.equal(f.total, 3)
  assert.equal(f.pares[0].e, 0)
  assert.equal(f.pares[0].n, 3)
  assert.equal(d.pares[0].n, 6)
})
import {
  movimentos,
  quadroEquipa,
  destaquesEquipa,
  rescaldo,
} from '../src/recordesC.js'
test('movimentos acumulados partilham lugares e ignoram jornadas abertas', () => {
  const jogadores = [
    [3, 0, 9],
    [0, 6, 0],
    [0, 6, 0],
  ].map((ps, i) => ({
    nome: String(i),
    jornadas: ps.map((p, j) => ({ nome: j + 1, p, e: 0 })),
  }))
  const lista = movimentos({ jogadores, completos: new Set([1, 2]) })
  assert.deepEqual(
    lista.map((x) => x.delta),
    [1, 1, -2],
  )
})
test('vitórias previstas invertem em casa e fora, sem perder empates', () => {
  const clubes = equipas(d.todos)
  const a = quadroEquipa(
    clubes.find((x) => x.nome === 'Porto'),
    d.jogadores,
  )
  const b = quadroEquipa(
    clubes.find((x) => x.nome === 'Braga'),
    d.jogadores,
  )
  assert.equal(a[0].v, 6)
  assert.equal(b[0].d, 6)
  assert.equal(destaquesEquipa(a)[0][1], 'a e b')
  assert.deepEqual(destaquesEquipa([{ n: 4 }]), [])
})
test('rescaldo distingue empate, desempate por exatos e jornada sem pontos', () => {
  const a = { nome: 'Ana', pontos: 3, e: 1, n: 1 },
    b = { ...a, nome: 'Bia' }
  assert.match(rescaldo(1, [a, b], d), /dividiram/)
  assert.match(rescaldo(1, [a, { ...b, e: 0 }], d), /desempate/)
  assert.match(rescaldo(1, [{ ...a, pontos: 0 }], d), /Ninguém/)
  assert.equal(rescaldo(1, [], d), '')
})
import { carregar } from '../src/dadosC.js'
function cliente(status, alterado = false) {
  let leituras = 0
  const geral = d.jogadores.map((x) => ({
    user_id: x.id,
    jogador: x.nome,
    pontos: x.p,
    resultados_exatos: x.e,
    jogos_pontuados: x.n,
  }))
  const dados = {
    seasons: { id: 's', status, is_test: false },
    jornadas: rondas,
    predictions: ps,
    obter_classificacao: geral,
  }
  function consulta(k, param) {
    const builder = {
      select() {
        return this
      },
      eq() {
        return this
      },
      single() {
        return this
      },
      order() {
        return this
      },
      in(c, ids) {
        assert.equal(c, 'match_id')
        assert.equal(ids.length, 6)
        return this
      },
      abortSignal() {
        if (k === 'matches')
          return { data: alterado && leituras++ > 0 ? [] : jogos }
        if (k === 'obter_duelo') {
          const jogadores = d.jogadores.map((x) => ({
            id: x.id,
            nome: x.nome,
            pontos: x.p,
            pontuados: x.n,
            exatos: x.e,
          }))
          return {
            data: {
              competicaoId: 'c',
              utilizadorId: 'a',
              epoca: { id: 's' },
              participantes: jogadores.slice(1),
              jogadores: jogadores.filter(
                (x) => x.id === 'a' || x.id === (param.p_opponent_id || 'b'),
              ),
            },
          }
        }
        return { data: dados[k] }
      },
    }
    return builder
  }
  return { from: consulta, rpc: consulta }
}
test('integração simulada da época ativa e arquivo por duelo', async () => {
  for (const status of ['active', 'completed']) {
    const r = await carregar(
      'c',
      's',
      'a',
      new AbortController().signal,
      cliente(status),
    )
    assert.equal(r.pares.length, 3)
    assert.equal(r.jogadores[0].p, 21)
  }
})
test('não exibe comparações se o jogo mudar, a época for futura ou a conta não pertencer à liga', async () => {
  for (const [u, c] of [
    ['a', cliente('active', true)],
    ['a', cliente('planned')],
    ['fora', cliente('active')],
  ])
    await assert.rejects(carregar('c', 's', u, new AbortController().signal, c))
})
