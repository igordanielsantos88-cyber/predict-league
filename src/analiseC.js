import { pontuarMarcador, jogoRevelavel } from './centroJogo.js'
export function ordenar(grupos, agora = Date.now()) {
  const lista = grupos.map((g) => {
    const ativos = g.jogos.filter(
      (j) => !['cancelled', 'canceled', 'postponed'].includes(j.status),
    )
    const datas = ativos
      .filter((j) => j.status === 'scheduled')
      .map((j) => Date.parse(j.kickoff))
      .filter(Number.isFinite)
    const fim =
      ativos.length &&
      ativos.every((j) => j.status === 'finished') &&
      !g.jogos.some((j) => j.status === 'postponed')
    const estado = fim
      ? 'Concluída'
      : ativos.some((j) => j.status === 'live' || j.status === 'in_progress') ||
          datas.some((d) => d <= agora)
        ? 'Em curso'
        : datas.length
          ? ativos.some((j) => j.status === 'finished')
            ? 'Em curso'
            : 'Futura'
          : 'Pendente'
    return { ...g, estado, prazo: Math.min(...datas) }
  })
  const desc = (a, b) => Number(b.numero) - Number(a.numero)
  const atual =
    lista.filter((g) => g.estado === 'Em curso').sort(desc)[0] ||
    lista
      .filter((g) => g.estado === 'Futura')
      .sort((a, b) => a.prazo - b.prazo)[0] ||
    lista.sort(desc)[0]
  return lista.sort((a, b) =>
    a === b
      ? 0
      : a === atual
        ? -1
        : b === atual
          ? 1
          : Number(a.estado === 'Futura') - Number(b.estado === 'Futura') ||
            desc(a, b),
  )
}
export const soma = (xs, k) => xs.reduce((s, x) => s + Number(x[k]), 0)
export function agrupar(xs, k) {
  const m = new Map()
  for (const x of xs) {
    if (!m.has(x[k])) m.set(x[k], [])
    m.get(x[k]).push(x)
  }
  return [...m].map(([nome, linhas]) => ({ nome, linhas, ...resumo(linhas) }))
}
export function resumo(xs) {
  const n = xs.length,
    p = soma(xs, 'p')
  return { n, p, e: soma(xs, 'e'), t: soma(xs, 't'), media: n ? p / n : 0 }
}
export const valido = (j) =>
  j.status === 'finished' &&
  jogoRevelavel(j) &&
  j.jornada_id &&
  [j.home_score, j.away_score].every((x) => Number.isSafeInteger(x) && x >= 0)
export function analisar(tabela, jogos, palpites, rondas) {
  const ids = new Set(tabela.map((x) => x.user_id)),
    porJogo = new Map(),
    todos = []
  const rondasPorId = new Map(rondas.map((r) => [r.id, r.numero]))
  for (const x of palpites) {
    if (!ids.has(x.user_id)) continue
    if (!porJogo.has(x.match_id)) porJogo.set(x.match_id, new Map())
    const m = porJogo.get(x.match_id)
    if (m.has(x.user_id)) throw Error()
    m.set(x.user_id, x)
  }
  const completos = new Set(
    rondas
      .filter((r) => {
        const js = jogos.filter(
          (j) =>
            j.jornada_id === r.id &&
            !['cancelled', 'canceled'].includes(j.status),
        )
        return js.length && js.every(valido)
      })
      .map((r) => r.numero),
  )
  for (const j of jogos
    .filter(valido)
    .sort((a, b) => Date.parse(a.kickoff) - Date.parse(b.kickoff))) {
    const grupo = [...(porJogo.get(j.id)?.values() || [])].map(
      ({ user_id: id, home_goals: c, away_goals: f }) => {
        const { pontos: p, exato: e } = pontuarMarcador(
          { casa: c, fora: f },
          j.home_score,
          j.away_score,
          j.is_bonus,
        )
        return {
          id,
          j,
          c,
          f,
          p,
          e,
          t: p > 0,
          r: rondasPorId.get(j.jornada_id),
          s: Math.sign(c - f),
          placar: c + '–' + f,
          g: c + f,
          perto: Math.abs(c - j.home_score) + Math.abs(f - j.away_score) === 1,
        }
      },
    )
    const maioria = [-1, 0, 1].find(
      (s) => grupo.filter((x) => x.s === s).length > grupo.length / 2,
    )
    const certos = soma(grupo, 't')
    for (const x of grupo)
      todos.push({
        ...x,
        comum: grupo.length === ids.size,
        unico: certos === 1 && x.t,
        maioria:
          grupo.length >= 3 && maioria !== undefined ? x.s === maioria : null,
      })
  }
  const jogadores = tabela.map(({ user_id: id, jogador: nome, pontos }, i) => {
    const xs = todos.filter((x) => x.id === id),
      stats = resumo(xs)
    if (stats.p !== Number(pontos)) throw Error('Pontuação incompleta')
    const jornadas = agrupar(
      xs.filter((x) => completos.has(x.r)),
      'r',
    ).sort((a, b) => a.nome - b.nome)
    return {
      id,
      nome,
      xs,
      ...stats,
      pos: i + 1,
      jornadas,
      map: new Map(xs.map((x) => [x.j.id, x])),
    }
  })
  const pares = []
  for (const [i, a] of jogadores.entries())
    for (const b of jogadores.slice(i + 1)) {
      const xs = a.xs
        .filter((x) => b.map.has(x.j.id))
        .map((x) => {
          const y = b.map.get(x.j.id)
          return {
            ...x,
            y,
            e: x.placar === y.placar,
            t: x.s === y.s,
            d: x.p - y.p,
          }
        })
      const st = resumo(xs)
      pares.push({
        a,
        b,
        xs,
        ...st,
        afin: st.n ? st.e / st.n : null,
        tend: st.n ? st.t / st.n : null,
      })
    }
  return {
    jogadores,
    pares: pares.sort((a, b) => b.afin - a.afin || b.n - a.n),
    todos,
    completos,
  }
}
export function equipas(xs) {
  return agrupar(
    xs.flatMap((x) =>
      [true, false].map((casa) => ({
        ...x,
        casa,
        equipa: casa ? x.j.home_team : x.j.away_team,
        v: casa ? x.s : -x.s,
        golos: casa ? x.c : x.f,
        reais: casa ? x.j.home_score : x.j.away_score,
      })),
    ),
    'equipa',
  ).sort((a, b) => b.media - a.media)
}
export const modos = [
  'Exatos · 1 por exato',
  'Tendências · inclui exatos',
  'Sem a pior jornada concluída',
  'Últimas cinco concluídas',
  'Sem Benfica, Porto e Sporting',
  'Projeção · média por palpite × jogos terminados',
  'Só jogos com todos',
]
export function simular({ jogadores, completos, total }, modo) {
  const recentes = [...completos].sort((a, b) => b - a).slice(0, 5)
  const grande =
    /^(?:SL Benfica|Benfica|FC Porto|Porto|Sporting CP|Sporting|Sporting Clube de Portugal|Sport Lisboa e Benfica|Futebol Clube do Porto)$/i
  const lista = jogadores
    .map((a) => ({
      ...a,
      valor: [
        a.e,
        a.t,
        a.p - (a.jornadas.length ? Math.min(...a.jornadas.map((j) => j.p)) : 0),
        soma(
          a.jornadas.filter((j) => recentes.includes(j.nome)),
          'p',
        ),
        soma(
          a.xs.filter(
            (x) => ![x.j.home_team, x.j.away_team].some((t) => grande.test(t)),
          ),
          'p',
        ),
        a.n ? Math.round(a.media * total * 100) / 100 : null,
        soma(
          a.xs.filter((x) => x.comum),
          'p',
        ),
      ][modo],
    }))
    .filter((x) => x.valor !== null)
    .sort((a, b) => b.valor - a.valor)
  return lista.map((x) => ({
    ...x,
    lugar: lista.findIndex((y) => y.valor === x.valor) + 1,
  }))
}
export function destaques({ jogadores, pares, todos, completos }) {
  const lista = [],
    validos = jogadores.filter((a) => a.n >= 5)
  function melhor(titulo, xs, fn, inverter = false) {
    const valores = xs.map(fn),
      top = (inverter ? Math.min : Math.max)(...valores)
    if (Number.isFinite(top))
      lista.push([
        titulo,
        xs
          .filter((_, i) => valores[i] === top)
          .map((x) => x.nome)
          .join(' · '),
        Number(top.toFixed(2)),
      ])
  }
  melhor('Sniper · exatos', validos, (a) => a.e)
  const maioria = validos
    .map((a) => ({ ...a, m: a.xs.filter((x) => x.maioria != null) }))
    .filter((a) => a.m.length >= 5)
  melhor(
    'Maria Vai Com as Outras · %',
    maioria,
    (a) => (100 * soma(a.m, 'maioria')) / a.m.length,
  )
  melhor(
    'Lobo Solitário · %',
    maioria,
    (a) => (100 * a.m.filter((x) => !x.maioria).length) / a.m.length,
  )
  melhor(
    'Visionário · contra a maioria',
    maioria,
    (a) => a.m.filter((x) => !x.maioria && x.t).length,
  )
  for (const [nome, fn] of [
    ['Diplomata', (x) => !x.s],
    ['Caseiro', (x) => x.s === 1],
    ['Visitante', (x) => x.s === -1],
    ['Kamikaze', (x) => Math.abs(x.c - x.f) >= 3],
  ])
    melhor(nome + ' · %', validos, (a) => (100 * a.xs.filter(fn).length) / a.n)
  melhor('Azarado · a um golo', validos, (a) => soma(a.xs, 'perto'))
  melhor(
    'Acertos exclusivos',
    validos,
    (a) => a.xs.filter((x) => x.unico && x.comum).length,
  )
  melhor('Otimista · golos por jogo', validos, (a) => soma(a.xs, 'g') / a.n)
  melhor(
    'Pessimista · golos por jogo',
    validos,
    (a) => soma(a.xs, 'g') / a.n,
    true,
  )
  const duplas = pares
    .filter((x) => x.n >= 5)
    .map((x) => ({ ...x, nome: x.a.nome + ' × ' + x.b.nome }))
  melhor('Gémeos · %', duplas, (x) => 100 * x.afin)
  melhor('Menos iguais · %', duplas, (x) => 100 * x.afin, true)
  const series = validos.filter((a) => a.jornadas.length >= 3)
  melhor(
    'Regular · desvio padrão',
    series,
    (a) => {
      const m = soma(a.jornadas, 'p') / a.jornadas.length
      return Math.sqrt(
        a.jornadas.reduce((s, j) => s + (j.p - m) ** 2, 0) / a.jornadas.length,
      )
    },
    true,
  )
  const maximos = new Map(
    [...completos].map((r) => [
      r,
      Math.max(
        0,
        ...jogadores.map((a) => a.jornadas.find((j) => j.nome === r)?.p || 0),
      ),
    ]),
  )
  melhor(
    'Rei das jornadas · inclui empates',
    series,
    (a) =>
      a.jornadas.filter((j) => j.p === maximos.get(j.nome) && j.p > 0).length,
  )
  const js = validos.flatMap((a) =>
    a.jornadas.map((j) => ({ ...j, nome: a.nome + ' · J' + j.nome })),
  )
  melhor('Melhor jornada', js, (j) => j.p)
  melhor('Pior jornada', js, (j) => j.p, true)
  for (const [titulo, fn] of [
    ['A pontuar', (x) => x.t],
    ['Sem pontuar', (x) => !x.t],
    ['Exatos seguidos', (x) => x.e],
  ])
    melhor(titulo, validos, (a) => {
      let n = 0,
        max = 0
      for (const x of a.xs) {
        n = fn(x) ? n + 1 : 0
        max = Math.max(n, max)
      }
      return max
    })
  melhor('Palpite mais usado', agrupar(todos, 'placar'), (x) => x.n)
  melhor(
    'Exato mais acertado',
    agrupar(
      todos.filter((x) => x.e),
      'placar',
    ),
    (x) => x.n,
  )
  const jogos = agrupar(
    todos.map((x) => ({ ...x, mid: x.j.id })),
    'mid',
  ).map((g) => ({
    ...g,
    nome:
      'J' +
      g.linhas[0].r +
      ' · ' +
      g.linhas[0].j.home_team +
      ' × ' +
      g.linhas[0].j.away_team,
  }))
  melhor('Mais pontos', jogos, (j) => j.p)
  melhor('Menos pontos', jogos, (j) => j.p, true)
  for (const j of jogos.filter(
    (j) => j.n === jogadores.length && j.n >= 2 && (j.t === 0 || j.t === j.n),
  ))
    lista.push([j.t ? 'Todos acertaram' : 'Todos falharam', j.nome, j.n])
  const mudancas = duplas
    .filter((p) => p.n >= 10)
    .map((p) => ({
      ...p,
      delta: 20 * (soma(p.xs.slice(-5), 'e') - soma(p.xs.slice(0, 5), 'e')),
    }))
  melhor(
    'Maior subida · primeiros e últimos 5, p.p.',
    mudancas.filter((x) => x.delta > 0),
    (x) => x.delta,
  )
  melhor(
    'Maior descida · primeiros e últimos 5, p.p.',
    mudancas.filter((x) => x.delta < 0),
    (x) => x.delta,
    true,
  )
  const clubes = equipas(todos).filter((g) => g.n >= 5)
  melhor('Mais previsível · % de acertos', clubes, (g) => (100 * g.t) / g.n)
  melhor(
    'Menos previsível · % de acertos',
    clubes,
    (g) => (100 * g.t) / g.n,
    true,
  )
  const peritos = validos.flatMap((a) =>
    equipas(a.xs)
      .filter((g) => g.n >= 5)
      .map((g) => ({ ...g, nome: a.nome + ' · ' + g.nome })),
  )
  melhor('Especialista · pontos por jogo', peritos, (g) => g.media)
  const rounds = [...completos]
    .sort((a, b) => a - b)
    .map((r) => {
      const pts = jogadores.map(
        (a) => a.jornadas.find((j) => j.nome === r)?.p ?? 0,
      )
      return {
        nome: 'J' + r,
        dif: Math.max(...pts) - Math.min(...pts),
        ...resumo(todos.filter((x) => x.r === r)),
      }
    })
    .filter((x) => x.n)
  melhor('Jornada mais disputada · diferença', rounds, (x) => x.dif, true)
  melhor(
    'Jornada menos previsível · % acerto',
    rounds,
    (x) => (100 * x.t) / x.n,
    true,
  )
  return lista
}
export function intervalo(dados, min, max) {
  const { jogadores, completos } = dados
  const dentro = (x) => x.r >= min && x.r <= max
  const lista = jogadores.map((a) => {
    const xs = a.xs.filter(dentro)
    return {
      ...a,
      xs,
      ...resumo(xs),
      jornadas: a.jornadas.filter((j) => j.nome >= min && j.nome <= max),
    }
  })
  const map = new Map(lista.map((x) => [x.id, x]))
  const pares = dados.pares
    .map((p) => {
      const xs = p.xs.filter(dentro),
        s = resumo(xs)
      return {
        ...s,
        xs,
        a: map.get(p.a.id),
        b: map.get(p.b.id),
        afin: s.n ? s.e / s.n : null,
        tend: s.n ? s.t / s.n : null,
      }
    })
    .sort((a, b) => b.afin - a.afin || b.n - a.n)
  return {
    jogadores: lista,
    pares,
    todos: dados.todos.filter(dentro),
    completos: new Set([...completos].filter((n) => n >= min && n <= max)),
    total: dados.numeros.filter((r) => r >= min && r <= max).length,
  }
}
