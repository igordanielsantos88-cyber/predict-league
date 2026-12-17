// Exclusivamente duas instâncias PGlite em memória, sem credenciais ou ligação externa.
import assert from 'node:assert/strict'
export async function ensaiarRestauro(db, PGlite, fixture) {
  const estado = await db.query("select current_setting('pl.isolated',true) as modo")
  assert.equal(estado.rows[0].modo, 'pglite')
  assert.match(fixture, /rollback;\s*$/i)
  await db.exec(fixture.replace(/rollback;\s*$/i, 'commit;'))
  const resumo = async instancia => (await instancia.query(`
    select (select count(*)::int from profiles) pessoas,
           (select count(*)::int from predictions) palpites,
           (select sum(points)::int from prediction_scores) pontos,
           (select count(*)::int from competition_members) membros,
           (select count(*)::int from profiles where display_name='Igor') nomes,
           (select jsonb_agg(to_jsonb(p) order by p.id) from predictions p) historico
  `)).rows[0]
  const antes = await resumo(db)
  assert.equal(antes.palpites, 2)
  assert.equal(antes.pontos, 4)
  assert.equal(antes.nomes, 1)
  const copia = await db.dumpDataDir()
  const isolada = new PGlite({ loadDataDir: copia })
  try {
    assert.deepEqual(await resumo(isolada), antes)
    await isolada.exec('drop function public.pl_nome_proprio_c(text)')
    assert.deepEqual(await resumo(isolada), antes)
    assert.equal((await isolada.query("select to_regprocedure('public.pl_nome_proprio_c(text)') as rpc")).rows[0].rpc, null)
    console.log('OK: cópia local restaurada e reversão da RPC sem alterar o histórico fictício')
  } finally { await isolada.close() }
}
