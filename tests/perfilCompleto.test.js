import test from 'node:test'
import assert from 'node:assert/strict'
import { validarPerfilCompleto,fotoValida } from '../src/perfilCompleto.js'
const p={competicaoId:'c',utilizadorId:'u',meu:true,jogador:{id:'u',nome:'Eu',pontos:8,pontuados:4,exatos:2},epoca:{id:'e',nome:'Atual',estado:'active',teste:false},epocas:[{id:'e',nome:'Atual',estado:'active',teste:false},{id:'a',nome:'Antiga',estado:'completed',teste:false},{id:'t',nome:'Teste',estado:'completed',teste:true}],participantes:[{id:'u',nome:'Eu'},{id:'r',nome:'Rival'}],jornadas:[{id:'j',concluida:true,pontos:8}]}
const d={versao:1,competicaoId:'c',utilizadorId:'u',jogadorId:'u',epocaId:'e',foto:null,recordes:{sequenciaAcertos:3,melhorPosicao:1},posicaoHistorica:1,jornadasCampeao:[{id:'j',pontos:8,exatos:2,partilhada:false}],rival:{id:'r',nome:'Rival',pontos:6,pontosJogador:8,vitorias:1,empates:0,derrotas:0,jornadas:[{id:'j',pontos:8,pontosRival:6}]},carreira:[{id:'e',nome:'Atual',estado:'active',fonte:'jogos',pontos:8,exatos:2,pontuados:4,posicao:1,titulo:false,legado:false},{id:'a',nome:'Antiga',estado:'completed',fonte:'sem-dados',pontos:null,exatos:null,pontuados:null,posicao:null,titulo:false,legado:true}],titulos:0}
test('perfil completo autorizado e coerente',()=>assert.equal(validarPerfilCompleto(d,p),d))
test('recusa identidade/época errada, recorde falso e adversário não autorizado',()=>{
 for(const variante of [{...d,jogadorId:'r'},{...d,epocaId:'a'},{...d,recordes:{sequenciaAcertos:9,melhorPosicao:1}},{...d,rival:{...d.rival,id:'intruso'}},{...d,rival:{...d.rival,derrotas:1}}])assert.throws(()=>validarPerfilCompleto(variante,p))
})
test('não atribuir títulos de arquivo por nome nem incluir épocas teste',()=>{
 assert.throws(()=>validarPerfilCompleto({...d,carreira:[d.carreira[0],{...d.carreira[1],titulo:true}],titulos:1},p))
 assert.throws(()=>validarPerfilCompleto({...d,carreira:[...d.carreira,{id:'t'}]},p))
 assert.throws(()=>validarPerfilCompleto({...d,titulos:1},p))
})
test('fotografias limitadas a JPEG base64 pequeno',()=>{
 assert.equal(fotoValida('data:image/jpeg;base64,/9j/AP/Z'),true)
 for(const f of [null,'https://example.invalid/a.jpg','data:image/svg+xml;base64,AAAA','data:image/jpeg;base64,AAA!','data:image/jpeg;base64,'+'A'.repeat(100004)])assert.equal(fotoValida(f),false)
})
