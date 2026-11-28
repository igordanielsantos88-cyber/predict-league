import test from 'node:test'
import assert from 'node:assert/strict'
import { jogosSemLigacao, resumirPesquisa, mensagemPesquisa } from '../src/diagnosticoMarcadores.js'
const agora = Date.parse('2026-11-28T22:00:00Z')
const jogo = { id:'a', jornada_id:'j', kickoff:'2026-11-28T19:45:00Z', status:'scheduled', football_data_match_id:null }
test('identifica jogos começados sem ligação, mas não futuros ou cancelados',()=>{
  const jogos=[jogo,{...jogo,id:'b',football_data_match_id:123},{...jogo,id:'c',kickoff:'2026-11-29T20:00:00Z'},{...jogo,id:'d',status:'cancelled'},{...jogo,id:'e',status:'finished',home_score:2,away_score:0},{...jogo,id:'f',status:'finished',home_score:null,away_score:null}]
  assert.deepEqual(jogosSemLigacao(jogos,agora).map(j=>j.id),['a','f'])
})
test('pesquisa sem novos registos não inventa consultas',()=>{
  const r=resumirPesquisa({novos:0,falhas:0},{ultimaConsulta:'antiga'},{ultimaConsulta:'antiga'},'inicio','fim')
  assert.equal(r.iniciada,'inicio');assert.equal(r.consultas,null);assert.equal(r.houveRegisto,false)
  assert.match(mensagemPesquisa(r),/nem registadas novas consultas/)
})
test('contadores explícitos e falhas',()=>{
  const r=resumirPesquisa({novos:1,falhas:2,consultados:3},{ultimaConsulta:'a'},{ultimaConsulta:'b'},'i','f')
  assert.equal(r.consultas,3);assert.match(mensagemPesquisa(r),/falhas/)
  assert.throws(()=>resumirPesquisa({novos:-1,falhas:0},null,null,'i','f'))
})
