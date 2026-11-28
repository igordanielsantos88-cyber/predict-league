import test from 'node:test'
import assert from 'node:assert/strict'
import { instanteJogo, prognosticoAberto, prognosticosRevelados, lerPrognostico, campeoesDaJornada, acessoDoPerfil, criarControloSessao } from '../src/regrasCompeticao.js'
import { lerRascunho, atualizarRascunho, removerRascunhoEnviado } from '../src/rascunhosPrognosticos.js'
import { descreverMovimento } from '../src/movimentoClassificacao.js'

const agora = Date.parse('2026-11-28T15:00:00Z')
const jogo = { id: 'jogo', status: 'scheduled', kickoff: '2026-11-28T16:00:00Z' }
test('prazo aberto apenas em jogos agendados com hora futura válida', () => {
  assert.equal(prognosticoAberto(jogo, agora), true)
  for (const status of ['postponed','cancelled','finished','canceled']) assert.equal(prognosticoAberto({...jogo,status},agora),false)
  for (const kickoff of [null,'','data-invalida','2026-11-28T15:00:00Z','2026-11-28T14:00:00Z']) assert.equal(prognosticoAberto({...jogo,kickoff},agora),false)
  assert.equal(instanteJogo(null), null)
})
test('não mostrar palpites alheios antes da hora nem em jogos adiados ou cancelados', () => {
  assert.equal(prognosticosRevelados(jogo,agora),false)
  assert.equal(prognosticosRevelados(jogo,Date.parse(jogo.kickoff)),true)
  assert.equal(prognosticosRevelados({...jogo,status:'finished'},Date.parse(jogo.kickoff)),true)
  for (const status of ['postponed','cancelled','canceled']) assert.equal(prognosticosRevelados({...jogo,status,kickoff:'2026-11-27T15:00:00Z'},agora),false)
  assert.equal(prognosticosRevelados({...jogo,kickoff:null},agora),false)
})
test('resultado 0-0 válido; negativos, decimais, campos vazios e inteiros inseguros inválidos', () => {
  assert.deepEqual(lerPrognostico(jogo,{casa:'0',fora:'0'}),{match_id:'jogo',home_goals:0,away_goals:0})
  assert.deepEqual(lerPrognostico(jogo,{casa:'2',fora:'1'}),{match_id:'jogo',home_goals:2,away_goals:1})
  for (const casa of [null,'',' ','-1','1.5','NaN','Infinity','9007199254740992']) assert.equal(lerPrognostico(jogo,{casa,fora:'0'}),null)
})
test('campeão: pontos, depois exatos, com empate partilhado', () => {
  const jogadores=[{id:'a',pontos:10,resultados_exatos:2},{id:'b',pontos:'10',resultados_exatos:'3'},{id:'c',pontos:10,resultados_exatos:3},{id:'d',pontos:9,resultados_exatos:6}]
  assert.deepEqual(campeoesDaJornada(jogadores,true).map(j=>j.id),['b','c'])
  assert.deepEqual(campeoesDaJornada([],true),[])
  const zero=[{id:'a',pontos:0,resultados_exatos:0},{id:'b',pontos:0,resultados_exatos:0}]
  assert.deepEqual(campeoesDaJornada(zero,false),[])
  assert.deepEqual(campeoesDaJornada(zero,true),zero)
})
test('só perfis aprovados com papel conhecido recebem acesso', () => {
  for (const papel of ['admin','participant']) assert.deepEqual(acessoDoPerfil({role:papel,approval_status:'approved'},'a'),{id:'a',papel})
  assert.equal(acessoDoPerfil({role:'admin',approval_status:'pending'},'a'),null)
  assert.equal(acessoDoPerfil({role:'admin',approval_status:'approved'},null),null)
  assert.equal(acessoDoPerfil({role:'unknown',approval_status:'approved'},'a'),null)
})
test('saída invalida resposta de sessão pendente; nova conta não herda acesso', () => {
  const c=criarControloSessao(); c.mudar('a')
  const antigo=c.iniciar(); assert.equal(c.vigente(antigo),true)
  c.mudar(null); assert.equal(c.vigente(antigo),false)
  c.mudar('b'); const novo=c.iniciar(); assert.equal(c.vigente(novo),true)
  assert.equal(c.vigente(antigo),false)
  c.invalidar(); assert.equal(c.vigente(novo),false)
})
test('uma resposta anterior da mesma sessão não pode substituir a mais recente', () => {
  const c=criarControloSessao(); c.mudar('a')
  const p1=c.iniciar(),p2=c.iniciar()
  assert.equal(c.vigente(p1),false); assert.equal(c.vigente(p2),true)
})
test('rascunhos ficam separados por conta, não substituem alterações guardadas nem reabrem prazo', () => {
  const store=new Map()
  globalThis.window={localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)}}
  try {
    const futuro={...jogo,kickoff:new Date(Date.now()+3600000).toISOString()}
    const guardado={casa:'1',fora:'0'},palpite={casa:'2',fora:'0'}
    atualizarRascunho('a',futuro.id,palpite,guardado)
    assert.deepEqual(lerRascunho('a',futuro,guardado),palpite)
    assert.equal(lerRascunho('b',futuro,guardado),null)
    assert.equal(lerRascunho('a',futuro,{casa:'3',fora:'0'}),null)
    atualizarRascunho('a',futuro.id,palpite,guardado)
    removerRascunhoEnviado('a',futuro.id,palpite,guardado)
    assert.equal(lerRascunho('a',futuro,guardado),null)
    atualizarRascunho('a',futuro.id,palpite,guardado)
    assert.equal(lerRascunho('a',{...futuro,status:'postponed'},guardado),null)
  } finally { delete globalThis.window }
})
test('movimentos de classificação têm o sentido correto', () => {
  assert.match(descreverMovimento(4,2),/Subiste 2 posições/)
  assert.match(descreverMovimento(2,3),/Desceste 1 posição/)
  assert.match(descreverMovimento(2,2),/Mantiveste/)
  assert.match(descreverMovimento(null,2),/indisponível/)
})
