import test from 'node:test'
import assert from 'node:assert/strict'
import { proporAssociacoes, validarConfirmacao } from '../supabase/functions/sincronizar-calendario/associacoes.js'
const j={id:'a',jornada_id:'j',status:'scheduled',home_team:'Inter',away_team:'Génova',kickoff:'2026-11-28T19:45:00Z',home_score:null,away_score:null,football_data_match_id:null,football_data_competition:null}
const o={id:123,casa:'Inter',fora:'Genoa',casas:['inter','internazionale'],foras:['genoa'],hora:j.kickoff,estado:'FINISHED'}
const alias={alias:'genova',official_name:'genoa',ambiguous:false}
test('correspondência exige nomes exatos ou alias verificado, data e hora',()=>{
 assert.equal(proporAssociacoes([j],[o],'SA',[alias])[0].estado,'seguro')
 assert.equal(proporAssociacoes([j],[o],'SA',[])[0].estado,'sem-correspondencia')
 assert.equal(proporAssociacoes([j],[o],'SA',[{...alias,ambiguous:true}])[0].estado,'sem-correspondencia')
 assert.equal(proporAssociacoes([j],[{...o,hora:'2026-11-28T20:00:00Z'}],'SA',[alias])[0].estado,'sem-correspondencia')
 assert.equal(proporAssociacoes([j],[{...o,casas:o.foras,foras:o.casas}],'SA',[alias])[0].estado,'sem-correspondencia')
})
test('não associa jogos duplicados, já associados, com resultado ou competição diferente',()=>{
 assert.equal(proporAssociacoes([j,{...j,id:'b',football_data_match_id:123}],[o],'SA',[alias])[0].estado,'duplicado')
 assert.equal(proporAssociacoes([j,{...j,id:'b'}],[o],'SA',[alias])[0].estado,'duplicado')
 assert.equal(proporAssociacoes([j],[o,{...o,id:456}],'SA',[alias])[0].estado,'ambiguo')
 for(const v of [{...j,football_data_match_id:123},{...j,status:'finished'},{...j,home_score:2},{...j,football_data_competition:'PD'}])assert.equal(proporAssociacoes([v],[o],'SA',[alias]).length,0)
})

test('confirmação só permite pares local/oficial mostrados e ainda válidos',()=>{
 const p=proporAssociacoes([j],[o],'SA',[alias])
 assert.equal(validarConfirmacao(p,[123],{123:'a'}),true)
 assert.equal(validarConfirmacao(p,[123],{123:'b'}),false)
 assert.equal(validarConfirmacao(p,[456],{456:'a'}),false)
 assert.equal(validarConfirmacao(p,[123,123],{123:'a'}),false)
 assert.equal(validarConfirmacao([], [123],{123:'a'}),false)
})
