import test from 'node:test'
import assert from 'node:assert/strict'
import { montarPerfil,taxaPerfil,melhorJornadaPerfil,posicaoPerfil,campeoesPerfil,iniciaisPerfil } from '../src/perfilJogador.js'
const epoca={id:'epoca',nome:'2026/27',estado:'active',teste:false}
const eu={id:'eu',nome:'Jogador Um',pontos:8,pontuados:4,exatos:2,soTendencia:1,errados:1,semPrognostico:1}
const rival={id:'outro',nome:'Jogador Dois',pontos:4,pontuados:4,exatos:1,soTendencia:1,errados:2,semPrognostico:1}
const base={versao:1,competicaoId:'liga',utilizadorId:'eu',adversarioId:'outro',epoca:{id:epoca.id,nome:epoca.nome,teste:false},epocas:[epoca],participantes:[{id:rival.id,nome:rival.nome}],jogadores:[eu,rival],jornadas:[{id:'a',numero:1,nome:'Jornada 1',jogos:3,terminados:3,concluida:true,meusPontos:3,outrosPontos:4},{id:'b',numero:2,nome:'Jornada 2',jogos:3,terminados:2,concluida:false,meusPontos:5,outrosPontos:0}]}
test('perfil próprio e adversário utilizam as colunas certas e omitem dados privados',()=>{
 const dados={...base,jogadores:[{...eu,email:'nao-mostrar'},rival]}
 const proprio=montarPerfil(dados,'liga','eu')
 assert.equal(proprio.meu,true);assert.equal(proprio.jogador.pontos,8);assert.equal(proprio.jornadas[0].pontos,3);assert.equal('email' in proprio.jogador,false)
 const outro=montarPerfil(dados,'liga','eu','outro','epoca')
 assert.equal(outro.meu,false);assert.equal(outro.jogador.pontos,4);assert.equal(outro.jornadas[0].pontos,4)
})
test('não aceitar respostas de outra competição, conta, adversário ou época',()=>{
 for(const args of [['outra','eu'],['liga','intruso'],['liga','eu','nao-autorizado'],['liga','eu','outro','outra-epoca']])assert.throws(()=>montarPerfil(base,...args))
 assert.throws(()=>montarPerfil({...base,jogadores:[{...eu,exatos:99},rival]},'liga','eu'))
 assert.throws(()=>montarPerfil({...base,jornadas:[{...base.jornadas[0],terminados:1}]},'liga','eu'))
})
test('taxa de acerto e ausência de dados',()=>{assert.equal(taxaPerfil(3,4),75);assert.equal(taxaPerfil(0,0),null);assert.equal(taxaPerfil(5,4),null)})
test('recorde considera somente jornadas concluídas com pontos',()=>{assert.equal(melhorJornadaPerfil(montarPerfil(base,'liga','eu').jornadas).id,'a');assert.equal(melhorJornadaPerfil([{concluida:false,pontos:10}]),null)})
test('posição validada com totais coincidentes e sem empate indistinguível',()=>{
 const t=[{user_id:'eu',jogador:eu.nome,pontos:8,resultados_exatos:2,jogos_pontuados:4},{user_id:'outro',jogador:rival.nome,pontos:4,resultados_exatos:1,jogos_pontuados:4}]
 assert.deepEqual(posicaoPerfil(t,eu),{lugar:1,total:2});assert.equal(posicaoPerfil(t,{...eu,pontos:9}),null);assert.equal(posicaoPerfil([t[0],{...t[0],user_id:'outro'}],eu),null)
})
test('conquistas só próprias e oficiais; respostas incoerentes não se tornam zero',()=>{
 const p=montarPerfil(base,'liga','eu'),c={versao:1,competicaoId:'liga',utilizadorId:'eu',epoca:{id:'epoca'},exatos:2,jornadasCampeao:[{id:'a',pontos:3}]}
 assert.equal(campeoesPerfil(c,p),1);assert.equal(campeoesPerfil(c,{...p,meu:false}),null);assert.equal(campeoesPerfil({...c,exatos:3},p),null);assert.equal(campeoesPerfil(c,{...p,epoca:{...epoca,teste:true}}),null)
})
test('iniciais suportam nomes compostos e vazios',()=>{assert.equal(iniciaisPerfil('João Silva'),'JS');assert.equal(iniciaisPerfil('Ana'),'AN');assert.equal(iniciaisPerfil(''),'—')})
