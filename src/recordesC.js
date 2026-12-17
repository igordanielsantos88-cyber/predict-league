import { agrupar, soma } from './analiseC.js'

export function movimentos({ jogadores, completos }) {
  const linhas = jogadores.map((a) => ({
    nome: a.nome,
    p: 0,
    e: 0,
    porRonda: new Map(a.jornadas.map((j) => [j.nome, j])),
  }))
  const lista = []
  for (const r of [...completos].sort((a, b) => a - b)) {
    for (const x of linhas) {
      const j = x.porRonda.get(r)
      x.p += j?.p || 0
      x.e += j?.e || 0
    }
    linhas.sort((a, b) => b.p - a.p || b.e - a.e)
    for (const x of linhas) {
      const lugar = 1 + linhas.findIndex((y) => y.p === x.p && y.e === x.e)
      if (x.antes && x.antes !== lugar)
        lista.push({
          nome: x.nome,
          r,
          delta: x.antes - lugar,
          antes: x.antes,
          lugar,
        })
      x.antes = lugar
    }
  }
  return lista.sort((a, b) => b.delta - a.delta)
}
export function quadroEquipa(g, jogadores) {
  const nomes = new Map(jogadores.map((x) => [x.id, x.nome]))
  return agrupar(g.linhas, 'id')
    .map((a) => ({
      ...a,
      nome: nomes.get(a.nome),
      v: a.linhas.filter((x) => x.v === 1).length,
      d: a.linhas.filter((x) => x.v === -1).length,
    }))
    .sort((a, b) => b.media - a.media || b.n - a.n)
}
export function destaquesEquipa(lista) {
  const ok = lista.filter((x) => x.n >= 5)
  if (!ok.length) return []
  return [
    ['Mais vitórias previstas', 'v'],
    ['Mais derrotas previstas', 'd'],
    ['Melhor média', 'media'],
  ]
    .map(([titulo, k]) => {
      const max = Math.max(...ok.map((x) => x[k]))
      return [
        titulo,
        ok
          .filter((x) => x[k] === max)
          .map((x) => x.nome)
          .join(' e '),
        Number(max.toFixed(2)),
      ]
    })
    .filter((x) => x[2] > 0)
}
export function rescaldo(r, linhas, dados) {
  if (!linhas.length) return ''
  const topo = linhas[0]
  const lideres = linhas.filter(
    (a) => a.pontos === topo.pontos && a.e === topo.e,
  )
  const nomes = lideres.map((a) => a.nome).join(' e ')
  const total = soma(linhas, 'e')
  const frase =
    topo.pontos === 0
      ? 'Ninguém pontuou.'
      : lideres.length > 1
        ? nomes + ' dividiram o primeiro lugar com ' + topo.pontos + ' pontos.'
        : nomes + ' venceu com ' + topo.pontos + ' pontos.'
  const jogos = agrupar(
    dados.todos.filter((x) => x.r === r).map((x) => ({ ...x, mid: x.j.id })),
    'mid',
  )
  const surpresa = jogos
    .filter((g) => g.n >= 3 && g.t === 1)
    .sort((a, b) => b.n - a.n)[0]
  const dificil = jogos.find((g) => g.n >= 2 && !g.t)
  let detalhe = ''
  if (surpresa) {
    const x = surpresa.linhas.find((x) => x.t)
    detalhe =
      'Só ' +
      dados.jogadores.find((j) => j.id === x.id).nome +
      ' acertou na tendência de ' +
      x.j.home_team +
      ' × ' +
      x.j.away_team +
      ' entre ' +
      surpresa.n +
      ' participantes.'
  } else if (dificil) {
    const { j } = dificil.linhas[0]
    detalhe =
      'Os ' +
      dificil.n +
      ' palpites para ' +
      j.home_team +
      ' × ' +
      j.away_team +
      ' falharam.'
  } else if (lideres.length === 1 && linhas[1]?.pontos === topo.pontos)
    detalhe = 'Os resultados exatos decidiram o desempate.'
  else if (linhas[1] && topo.pontos - linhas[1].pontos === 1)
    detalhe = 'Um único ponto separou os dois primeiros.'
  else if (topo.pontos > 0)
    detalhe = total
      ? 'A liga conseguiu ' +
        total +
        (total === 1 ? ' resultado exato' : ' resultados exatos') +
        ' em ' +
        soma(linhas, 'n') +
        ' palpites.'
      : 'Não houve resultados exatos.'
  return ('Jornada ' + r + ' · ' + frase + ' ' + detalhe).trim()
}
