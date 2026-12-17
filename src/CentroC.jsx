import { useEffect, useState, useMemo } from 'react'
import {
  intervalo,
  agrupar,
  equipas,
  destaques,
  modos,
  simular,
  soma,
} from './analiseC.js'
import { carregar } from './dadosC'
const pct = (n, d) =>
  d ? ((100 * n) / d).toFixed(1).replace('.', ',') + '%' : '—'
function resumo(a) {
  return (
    a.n +
    ' jogos · ' +
    a.p +
    ' pts · ' +
    a.e +
    ' exatos · ' +
    pct(a.t, a.n) +
    ' de acerto'
  )
}
function Frente({ a, b, par }) {
  if (!par?.n) return <p>Sem jogos em comum.</p>
  const xs = par.xs.map((x) =>
    par.a === a ? x : { ...x.y, y: x, e: x.e, t: x.t, d: -x.d },
  )
  const rondas = agrupar(xs, 'r').sort((x, y) => x.nome - y.nome)
  let diff = 0
  const v = rondas.map((g) => soma(g.linhas, 'd'))
  const valores = v.map((n) => (diff += n))
  const limite = Math.max(1, ...valores.map(Math.abs))
  diff = 0
  return (
    <details open key={a.id + b.id}>
      <summary>
        {a.nome} × {b.nome}
      </summary>
      <p>
        {par.e} em {par.n} iguais · {pct(par.e, par.n)}
        <br />
        {par.t} tendências iguais · {pct(par.t, par.n)}
      </p>
      <p>
        Jornadas em comum · {v.filter((n) => n > 0).length} vitórias de {a.nome}
        , {v.filter((n) => n < 0).length} de {b.nome} e{' '}
        {v.filter((n) => !n).length} empates por pontos.
      </p>
      {[a, b].map((x) => (
        <p key={x.id}>
          {x.nome} · {x.pos}.º geral · {resumo(x)} · {x.media.toFixed(2)}{' '}
          pts/jogo
        </p>
      ))}
      <svg
        viewBox="0 0 300 94"
        role="img"
        aria-label="Saldo de pontos por jornada em comum"
      >
        <path d="M0 47H300" stroke="currentColor" opacity=".4" />
        <polyline
          fill="none"
          stroke="var(--pl-ouro)"
          strokeWidth="3"
          points={[
            '0,47',
            ...valores.map((n, i) =>
              [((i + 1) * 298) / valores.length, 47 - (n * 42) / limite].join(
                ',',
              ),
            ),
          ].join(' ')}
        />
      </svg>
      <p>
        Saldo de {a.nome} nas divergências ·{' '}
        {soma(
          xs.filter((x) => !x.e),
          'd',
        )}{' '}
        pts
      </p>
      {rondas.map((g) => {
        diff += soma(g.linhas, 'd')
        return (
          <p key={g.nome}>
            J{g.nome} · {g.p}–{g.p - soma(g.linhas, 'd')} pts · saldo acumulado{' '}
            {diff}
            <br />
            <meter min="0" max={g.n} value={g.e} /> {g.e}/{g.n} iguais
          </p>
        )
      })}
      {[true, false].map((v) => (
        <details key={String(v)}>
          <summary>{v ? 'Iguais' : 'Diferentes'}</summary>
          {xs
            .filter((x) => x.e === v)
            .map((x) => (
              <p key={x.j.id}>
                J{x.r} · {x.j.home_team} × {x.j.away_team}
                <br />
                {x.placar} / {x.y.placar} · {x.p}–{x.y.p} pts
              </p>
            ))}
        </details>
      ))}
    </details>
  )
}
function Equipas({ xs }) {
  const grupos = equipas(xs)
  const validos = grupos.filter((g) => g.n >= 5)
  const saldo = (g) => (soma(g.linhas, 'golos') - soma(g.linhas, 'reais')) / g.n
  const ordem = [...validos].sort((a, b) => saldo(b) - saldo(a))
  return (
    <details>
      <summary>Por equipa</summary>
      {validos.length > 1 && (
        <p>
          Com 5 ou mais palpites · melhor média {validos[0].nome}, pior média{' '}
          {validos.at(-1).nome}. Maior diferença de golos previstos face aos
          reais por jogo · {ordem[0].nome} ({saldo(ordem[0]).toFixed(1)}) a{' '}
          {ordem.at(-1).nome} ({saldo(ordem.at(-1)).toFixed(1)}).
        </p>
      )}
      {grupos.map((g) => (
        <details key={g.nome}>
          <summary>
            {g.nome} · {g.media.toFixed(2)} pts/jogo
          </summary>
          <p>{resumo(g)}</p>
          <p>
            V / E / D previstos ·{' '}
            {[1, 0, -1]
              .map((s) => g.linhas.filter((x) => x.v === s).length)
              .join(' / ')}
            <br />
            Golos previstos / reais · {soma(g.linhas, 'golos')} /{' '}
            {soma(g.linhas, 'reais')}
          </p>
          {agrupar(g.linhas, 'casa').map((k) => (
            <p key={String(k.nome)}>
              {k.nome ? 'Casa' : 'Fora'} · {resumo(k)}
            </p>
          ))}
        </details>
      ))}
    </details>
  )
}
function LigaC({ dados, escolher }) {
  const [metrica, trocar] = useState('e')
  const [sentido, inverter] = useState(false)
  const [modo, setModo] = useState(0)
  const { jogadores, pares, todos, completos } = dados
  const [r, setR] = useState('')
  const rs = [...completos].sort((a, b) => b - a)
  const ronda = Number(r || rs[0])
  const linhas = jogadores
    .map((a) => {
      const j = a.jornadas.find((j) => j.nome === ronda)
      return { ...j, nome: a.nome, pontos: j?.p ?? null }
    })
    .filter((a) => a.pontos != null)
    .sort((a, b) => b.pontos - a.pontos || b.e - a.e)
  const texto = linhas.length
    ? 'Jornada ' +
      ronda +
      ' · ' +
      linhas
        .filter((a) => a.pontos === linhas[0].pontos && a.e === linhas[0].e)
        .map((a) => a.nome)
        .join(' e ') +
      ' no topo com ' +
      linhas[0].pontos +
      ' pontos. A liga somou ' +
      soma(linhas, 'e') +
      ' exatos em ' +
      soma(linhas, 'n') +
      ' palpites.'
    : ''
  const [aviso, setAviso] = useState('')
  async function partilhar(guardar) {
    try {
      const canvas = document.createElement('canvas')
      canvas.width = 1080
      canvas.height = 1350
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#0a1628'
      ctx.fillRect(0, 0, 1080, 1350)
      ctx.fillStyle = '#ffce73'
      ctx.font = 'bold 54px sans-serif'
      ctx.fillText('Predict League', 70, 130)
      ctx.fillStyle = 'white'
      ctx.font = '44px sans-serif'
      let linha = '',
        y = 300
      for (const palavra of texto.split(' ')) {
        if (ctx.measureText(linha + palavra).width > 940) {
          ctx.fillText(linha, 70, y)
          linha = ''
          y += 65
        }
        linha += palavra + ' '
      }
      if (y > 1280) throw Error()
      ctx.fillText(linha, 70, y)
      const ficheiro = new File(
        [await new Promise((ok) => canvas.toBlob(ok))],
        'jornada.png',
        { type: 'image/png' },
      )
      if (!guardar && navigator.canShare?.({ files: [ficheiro] }))
        await navigator.share({ files: [ficheiro] })
      else if (!guardar && navigator.share)
        await navigator.share({ text: texto })
      else {
        const link = document.createElement('a')
        link.download = ficheiro.name
        link.href = URL.createObjectURL(ficheiro)
        link.click()
        setTimeout(() => URL.revokeObjectURL(link.href), 30000)
      }
    } catch (e) {
      if (e.name !== 'AbortError')
        setAviso('Não foi possível exportar o cartão.')
    }
  }
  return (
    <>
      {texto && (
        <section>
          <label>
            Rescaldo{' '}
            <select value={ronda} onChange={(e) => setR(e.target.value)}>
              {rs.map((x) => (
                <option key={x} value={x}>
                  J{x}
                </option>
              ))}
            </select>
          </label>
          <p>{texto}</p>
          <button onClick={() => partilhar(true)}>Guardar PNG</button>{' '}
          <button onClick={() => partilhar(false)}>Partilhar</button>
          {aviso}
        </section>
      )}
      <details open>
        <summary>Matriz de afinidade</summary>
        <select
          aria-label="Métrica"
          value={metrica}
          onChange={(e) => trocar(e.target.value)}
        >
          <option value="e">Resultados iguais</option>
          <option value="t">Tendências iguais</option>
        </select>
        <div className="matriz">
          <table>
            <thead>
              <tr>
                <th>Dupla</th>
                {jogadores.map((a) => (
                  <th key={a.id}>{a.nome}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {jogadores.map((a) => (
                <tr key={a.id}>
                  <th>{a.nome}</th>
                  {jogadores.map((b) => {
                    const p = pares.find(
                      (p) =>
                        (p.a === a && p.b === b) || (p.b === a && p.a === b),
                    )
                    return (
                      <td key={b.id}>
                        {p?.n ? (
                          <button
                            style={{
                              borderBottom:
                                '4px solid color-mix(in srgb,var(--pl-ouro) ' +
                                (100 * p[metrica]) / p.n +
                                '%,var(--pl-borda))',
                            }}
                            aria-label={
                              a.nome +
                              ' e ' +
                              b.nome +
                              ' · ' +
                              p[metrica] +
                              ' em ' +
                              p.n
                            }
                            onClick={() => escolher(a, b)}
                          >
                            {pct(p[metrica], p.n)}
                            <br />
                            {p[metrica]}/{p.n}
                          </button>
                        ) : (
                          '—'
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <details>
        <summary>Todas as duplas</summary>
        <button onClick={() => inverter(!sentido)}>
          {sentido ? 'Menos semelhantes' : 'Mais semelhantes'} · inverter
        </button>
        {[...pares]
          .sort(
            (a, b) =>
              Number(b.n >= 5) - Number(a.n >= 5) ||
              (sentido ? -1 : 1) *
                ((b[metrica] / b.n || 0) - (a[metrica] / a.n || 0)),
          )
          .map((p) => (
            <button key={p.a.id + p.b.id} onClick={() => escolher(p.a, p.b)}>
              {p.a.nome} × {p.b.nome} ·{' '}
              {p.n < 5 ? 'Amostra insuficiente · ' : ''}
              {pct(p[metrica], p.n)} · {p.e}/{p.n} iguais · {pct(p.t, p.n)}{' '}
              tendências
            </button>
          ))}
      </details>
      <details>
        <summary>Títulos e recordes</summary>
        <p>
          5 palpites por jogador ou dupla para destaques. Maioria absoluta com
          pelo menos 3 votos e 5 jogos com maioria. Goleada a partir de 3 de
          diferença. Regularidade e vitórias exigem 3 jornadas concluídas com
          participação. Empates partilhados.
        </p>
        {destaques(dados).map(([nome, v, n], i) => (
          <p key={i}>
            <strong>{nome}</strong>
            <br />
            {v} · {n}
          </p>
        ))}
      </details>
      <Equipas xs={todos} />
      <details>
        <summary>E se…? · simulação</summary>
        <p>
          Variação face à posição oficial da época. Empates partilham a posição.
          A projeção exclui quem não tem palpites.
        </p>
        <select
          aria-label="Cenário"
          value={modo}
          onChange={(e) => setModo(+e.target.value)}
        >
          {modos.map((m, i) => (
            <option key={i} value={i}>
              {m}
            </option>
          ))}
        </select>
        {simular(dados, modo).map((a) => (
          <p key={a.id}>
            {a.lugar}.º {a.nome} · {a.valor} ({a.pos - a.lugar > 0 ? '+' : ''}
            {a.pos - a.lugar} lugares)
          </p>
        ))}
      </details>
    </>
  )
}
export default function CentroC({ c, s, uid, inicial, abrir }) {
  const [aba, tab] = useState(
    inicial === 'liga' ? 'Liga' : inicial ? 'Participantes' : 'As minhas',
  )
  const [inicio, de] = useState(''),
    [fim, ate] = useState('')
  const [id, setId] = useState(inicial || uid),
    [outro, setOutro] = useState(inicial && inicial !== uid ? uid : ''),
    [base, set] = useState(null)
  useEffect(() => {
    const ctrl = new AbortController()
    carregar(
      c,
      s,
      uid,
      AbortSignal.any([ctrl.signal, AbortSignal.timeout(25000)]),
    )
      .then((d) => {
        if (!ctrl.signal.aborted) set(d)
      })
      .catch(() => {
        if (!ctrl.signal.aborted) set(false)
      })
    return () => ctrl.abort()
  }, [c, s, uid])
  const dados = useMemo(
    () =>
      base && (inicio || fim)
        ? intervalo(base, Number(inicio || -Infinity), Number(fim || Infinity))
        : base,
    [base, inicio, fim],
  )
  if (dados === null) return <p role="status">A comparar palpites…</p>
  if (!dados)
    return (
      <p role="alert">
        Comparação indisponível. Confirma a época ativa e atualiza os dados.
      </p>
    )
  const { jogadores, pares } = dados
  const a =
    jogadores.find((x) => x.id === id) || jogadores.find((x) => x.id === uid)
  const outros = jogadores.filter((x) => x !== a)
  const lista = pares.filter((x) => x.a === a || x.b === a)
  const adversario = (p) => (p.a === a ? p.b : p.a)
  const b =
    outros.find((x) => x.id === outro) ||
    (lista.length ? adversario(lista[0]) : null)
  const top = lista.find((x) => x.n >= 5)
  const derrotas = lista
    .filter((p) => p.n >= 5)
    .map((p) => ({
      nome: adversario(p).nome,
      n: agrupar(p.xs, 'r').filter(
        (g) =>
          dados.completos.has(g.nome) &&
          soma(g.linhas, 'd') * (p.a === a ? 1 : -1) < 0,
      ).length,
    }))
    .sort((x, y) => y.n - x.n)
  const menos = lista.filter((x) => x.n >= 5).at(-1)
  return (
    <div className="centroC">
      <div className="abasC">
        {['As minhas', 'Participantes', 'Liga'].map((t) => (
          <button
            key={t}
            aria-pressed={aba === t}
            onClick={() => {
              tab(t)
              if (t === 'As minhas') setId(uid)
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <small>
        Época ativa · só jogos terminados · tendências incluem exatos
      </small>
      <details>
        <summary>
          Jornadas · {inicio || 'início'} a {fim || 'agora'}
        </summary>
        {[
          [inicio, de, 'De'],
          [fim, ate, 'Até'],
        ].map(([v, f, n]) => (
          <label key={n}>
            {n}
            <select value={v} onChange={(e) => f(e.target.value)}>
              <option value="">Sem limite</option>
              {[...new Set(base.numeros)]
                .sort((a, b) => a - b)
                .map((r) => (
                  <option key={r} value={r}>
                    J{r}
                  </option>
                ))}
            </select>
          </label>
        ))}
        <button
          onClick={() => {
            de(
              String(
                [...base.completos]
                  .sort((a, b) => b - a)
                  .slice(0, 5)
                  .at(-1) || '',
              ),
            )
            ate(String(Math.max(...base.completos)))
          }}
          disabled={!base.completos.size}
        >
          Últimas cinco concluídas
        </button>{' '}
        <button
          onClick={() => {
            de('')
            ate('')
          }}
        >
          Época inteira
        </button>
      </details>
      {!dados.total ? (
        <p>Sem jogos terminados neste intervalo.</p>
      ) : aba === 'Liga' ? (
        <LigaC
          key={inicio + ':' + fim}
          dados={dados}
          escolher={(x, y) => {
            setId(x.id)
            setOutro(y.id)
            tab('Participantes')
          }}
        />
      ) : (
        <>
          {aba === 'Participantes' && (
            <label>
              Participante{' '}
              <select value={a.id} onChange={(e) => setId(e.target.value)}>
                {jogadores.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.nome}
                  </option>
                ))}
              </select>
            </label>
          )}
          <section>
            <h3>{a.nome}</h3>
            <p>{resumo(a)}</p>
            <button onClick={() => abrir('perfil', a.id)}>Ver perfil</button>
          </section>
          {derrotas[0]?.n > 0 && (
            <p>
              Besta negra ·{' '}
              {derrotas
                .filter((x) => x.n === derrotas[0].n)
                .map((x) => x.nome)
                .join(', ')}{' '}
              · {derrotas[0].n} jornadas concluídas ganhas nos jogos em comum
            </p>
          )}
          <Equipas xs={a.xs} />
          <section>
            <h3>Quem pensa como tu?</h3>
            {top ? (
              <>
                <strong>
                  {a.nome} × {adversario(top).nome}
                </strong>
                <p>
                  {top.e} em {top.n} iguais · {pct(top.e, top.n)}
                </p>
                <progress value={top.e} max={top.n} />
                {menos.afin < top.afin && (
                  <p>
                    Menor afinidade · {adversario(menos).nome} ·{' '}
                    {pct(menos.e, menos.n)}
                  </p>
                )}
              </>
            ) : (
              <p>São necessários 5 jogos em comum para o destaque.</p>
            )}
            {lista.map((p) => (
              <button
                key={adversario(p).id}
                aria-pressed={adversario(p) === b}
                onClick={() => setOutro(adversario(p).id)}
              >
                {adversario(p).nome} · {p.e}/{p.n} iguais · {pct(p.t, p.n)}{' '}
                tendências
              </button>
            ))}
          </section>
          <Frente a={a} b={b} par={lista.find((x) => adversario(x) === b)} />
        </>
      )}
    </div>
  )
}
