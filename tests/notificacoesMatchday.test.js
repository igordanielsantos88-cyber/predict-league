import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TIPO_RETIFICACAO as C, FILTROS_AVISOS, categoriaAviso, filtrarAvisos, agruparPorJornada, destinoJornada, mensagemVazia } from '../src/notificacoesMatchday.js'
const r = '94000000-0000-4000-8000-000000000001'
const a = Object.freeze({ id:'a',tipo:C,lida:false,jornadaId:r,jornadaNome:'Jornada 1' })
const b = Object.freeze({ id:'b',tipo:'match_result',lida:true,jornadaId:r,jornadaNome:'Jornada 1' })
const c = Object.freeze({ id:'c',tipo:'match_result',lida:false,jornadaId:r,jornadaNome:'Jornada 1' })
const d = Object.freeze({ id:'d',tipo:C,lida:true,jornadaId:r,jornadaNome:'Jornada 1' })
const e = Object.freeze({ id:'e',tipo:'new_match',lida:false })
const all=Object.freeze([a,b,c,d,e])
test('new category and unchanged existing categories',()=>{
  const cases=[[C,'Retificação'],['match_result','Resultado'],['new_match','Novo jogo'],['challenge_invite','Desafio'],['challenge_result','Desafio'],['achievement','Conquista'],['match_reminder','Lembrete'],['reminder_1h_x','Lembrete'],['other','Aviso'],[null,'Aviso']]
  for(const [type,category] of cases) assert.equal(categoriaAviso(type),category)
})
test('all three filter ids and visible labels',()=>assert.deepEqual(FILTROS_AVISOS.map(x=>x.id),['todas','nao-lidas','retificacoes']))
test('all notifications stay in order and input not mutated',()=>{const result=filtrarAvisos(all,'todas');assert.deepEqual(result,all);assert.notEqual(result,all)})
test('unread includes unread corrections only',()=>assert.deepEqual(filtrarAvisos(all,'nao-lidas'),[a,c,e]))
test('correction filter includes read and unread history',()=>assert.deepEqual(filtrarAvisos(all,'retificacoes'),[a,d]))
test('null list and unknown filter degrade safely',()=>{assert.deepEqual(filtrarAvisos(null,'retificacoes'),[]);assert.deepEqual(filtrarAvisos(all,'unknown'),all)})
test('corrections always individually visible while ordinary round groups preserved',()=>assert.deepEqual(agruparPorJornada(all),[['aviso:a',[a]],[`jornada:${r}`,[b,c]],['aviso:d',[d]],['aviso:e',[e]]]))
test('repeat correction of same match does not merge or suppress notices',()=>assert.deepEqual(agruparPorJornada([a,d]),[['aviso:a',[a]],['aviso:d',[d]]]))
test('missing round metadata does not accidentally merge unrelated notices',()=>assert.deepEqual(agruparPorJornada([{id:'x',jornadaNome:'Jornada sem ID'},{id:'y',jornadaNome:'Jornada sem ID'}]).map(x=>x[0]),['aviso:x','aviso:y']))
test('round link available for corrected and original results',()=>{assert.equal(destinoJornada(a),`/?jornada=${r}`);assert.equal(destinoJornada(b),`/?jornada=${r}`)})
test('non-result, missing and malformed round ids cannot become links',()=>{for(const n of [{tipo:'new_match',jornadaId:r},{tipo:C},{tipo:C,jornadaId:'https://example.com'},{tipo:C,jornadaId:'x&jogo=y'},{tipo:C,jornadaId:[r]}])assert.equal(destinoJornada(n),null)})
test('empty state describes each filter and the 50-notice window',()=>{assert.match(mensagemVazia('retificacoes'),/últimos 50/);assert.match(mensagemVazia('nao-lidas'),/por ler/);assert.equal(mensagemVazia('todas'),'Ainda não tens notificações.')})
