import test from 'node:test'
import assert from 'node:assert/strict'
import { jogoRevelavel,pontuarMarcador,resumoPalpites,mesmoAgregado,montarCentroJogo,simularResultado,destaquesResultado,mesmoJogo } from '../src/centroJogo.js'
const jogo={id:'j',competition_id:'c',season_id:'e',kickoff:'2020-01-01T00:00:00Z',status:'scheduled',home_team:'Azul',away_team:'Ouro',is_bonus:false,home_score:null,away_score:null}
const tabela=[{user_id:'a',jogador:'Mesmo nome',pontos:9,resultados_exatos:2,jogos_pontuados:4},{user_id:'b',jogador:'Mesmo nome',pontos:8,resultados_exatos:2,jogos_pontuados:4},{user_id:'c',jogador:'C',pontos:1,resultados_exatos:0,jogos_pontuados:2}]
const previsoes=[{user_id:'a',home_goals:1,away_goals:0},{user_id:'b',home_goals:2,away_goals:0},{user_id:'ex-membro',home_goals:7,away_goals:7}]
const agregado={total:2,casa:2,empate:0,fora:0,populares:[{casa:1,fora:0,votos:1},{casa:2,fora:0,votos:1}]}
test('revelação apenas para scheduled/finished com hora passada válida',()=>{
 assert.equal(jogoRevelavel(jogo),true)
 for(const j of [{...jogo,kickoff:null},{...jogo,status:'cancelled'},{...jogo,status:'postponed'},{...jogo,status:'unknown'},{...jogo,kickoff:'2999-01-01'}])assert.equal(jogoRevelavel(j),false)
})
test('pontuação exato, tendência, empate, falha e bónus',()=>{
 assert.deepEqual(pontuarMarcador({casa:2,fora:0},2,0),{pontos:3,exato:true,tendencia:false})
 assert.equal(pontuarMarcador({casa:2,fora:0},1,0,true).pontos,2)
 assert.equal(pontuarMarcador({casa:1,fora:1},0,0).pontos,1)
 assert.equal(pontuarMarcador({casa:1,fora:1},1,0).pontos,0)
 assert.equal(pontuarMarcador(null,1,0).pontos,0)
 assert.equal(pontuarMarcador({casa:2,fora:0},2,0,true).pontos,6)
})
test('comparação por UUID, excluir ex-membros e validar agregado do servidor',()=>{
 const c=montarCentroJogo(jogo,tabela,previsoes,agregado,'a')
 assert.equal(c.palpites.length,2);assert.equal(c.palpites[0].meu,true)
 assert.equal(c.resumo.marcadores.length,2)
 assert.throws(()=>montarCentroJogo(jogo,tabela,previsoes,{...agregado,total:3},'a'))
 assert.throws(()=>montarCentroJogo({...jogo,status:'postponed'},tabela,previsoes,agregado,'a'))
 assert.throws(()=>montarCentroJogo(jogo,tabela,[...previsoes,previsoes[0]],agregado,'a'))
})
test('simulação sem escrita e sem pontos para quem não prognosticou',()=>{
 const c=montarCentroJogo(jogo,tabela,previsoes,agregado,'a')
 const s=simularResultado(c,2,0)
 assert.equal(s.depois[0].id,'b');assert.equal(s.depois[0].pontos,11)
 assert.equal(s.depois[1].pontos,10);assert.equal(s.depois[2].pontos,1)
 assert.equal(s.depois[0].antes,2);assert.equal(s.exatos,1);assert.equal(s.tendencias,1)
 assert.equal(c.jogadores[0].pontos,9)
 assert.equal(simularResultado(c,-1,0),null);assert.equal(simularResultado(c,100,0),null)
})
test('resultado oficial já incluído não é contado duas vezes, destaques e alternativas',()=>{
 const f={...jogo,status:'finished',home_score:1,away_score:0}
 const c=montarCentroJogo(f,tabela,previsoes,agregado,'a')
 const s=simularResultado(c,1,0)
 assert.deepEqual(s.depois.map(j=>j.pontos),[9,8,1])
 assert.equal(simularResultado(c,2,0).depois[0].pontos,10)
 const d=destaquesResultado(c)
 assert.equal(d.exatos[0].id,'a');assert.equal(d.pontosDistribuidos,4);assert.equal(d.melhores.length,1)
})
test('empates partilhados por pontos e exatos sem confundir nomes iguais',()=>{
 const c=montarCentroJogo(jogo,[{...tabela[0],pontos:8},tabela[1],tabela[2]],previsoes,agregado,'a')
 const s=simularResultado(c,1,1)
 assert.equal(s.depois[0].lugar,1);assert.equal(s.depois[1].lugar,1);assert.equal(s.depois[1].empate,true);assert.equal(s.depois[2].lugar,3)
})
test('estado e agregado mudaram durante consulta; zero não significa bloqueado',()=>{
 assert.equal(mesmoJogo(jogo,{...jogo}),true);assert.equal(mesmoJogo(jogo,{...jogo,status:'cancelled'}),false)
 assert.equal(mesmoAgregado(agregado,resumoPalpites([{casa:1,fora:0},{casa:2,fora:0}])),true)
 assert.equal(mesmoAgregado(null,resumoPalpites([])),false)
 assert.equal(mesmoAgregado({total:0,casa:0,fora:0,empate:0,populares:[]},resumoPalpites([])),true)
})
