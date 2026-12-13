import test from 'node:test'
import assert from 'node:assert/strict'
import { consumirFila, destinoPush } from '../supabase/functions/processar-push/fila.js'
import { falhaTemporaria } from '../src/regrasCompeticao.js'
import { idadeRevisao } from '../src/atualizacao.js'

test('falhas temporárias não confundem um 503 com uma sessão inválida', () => {
  for (const status of [0,408,429,500,502,503,504]) assert.ok(falhaTemporaria({status}))
  for (const status of [400,401,403,404,406]) assert.ok(!falhaTemporaria({status}))
  assert.ok(falhaTemporaria(new TypeError('network')))
})
test('idade de revisão a partir da consulta, sem inventar datas', () => {
  const hoje = Date.parse('2026-12-13T19:19:00Z')
  assert.equal(idadeRevisao('2026-12-13T18:42:00Z',hoje),37)
  assert.equal(idadeRevisao('2026-12-13T19:04:00Z',hoje),15)
  assert.equal(idadeRevisao(undefined,hoje),null)
  assert.equal(idadeRevisao('2026-12-13T19:20:00Z',hoje),0)
})
test('429, Retry-After e entregas incertas', () => {
  const t = Date.now()
  for (const h of [null,'30','60',new Date(t+30000).toUTCString()]) assert.equal(destinoPush(429,h,t)[0],'pending')
  for (const h of ['61','inválido',new Date(t+90000).toUTCString()]) assert.equal(destinoPush(429,h,t)[0],'failed')
  for (const s of [500,502,503]) assert.equal(destinoPush(s)[0],'uncertain')
  for (const s of [404,410]) assert.equal(destinoPush(s)[1],'subscription_expired')
  assert.equal(destinoPush(201)[0],'accepted')
})
const item = id => ({id:String(id),claimToken:'local-'+id})
test('uma reserva repetida não gera um segundo envio',async()=>{
  let envios=0
  await assert.rejects(consumirFila(()=>item(1),()=>{envios++;return 'accepted'}))
  assert.equal(envios,1)
})
test('429 interrompe novas reservas e timeout não é repetido',async()=>{
  let n=0
  const r=await consumirFila(()=>item(++n),i=>i.id==='1'?'uncertain':'pending')
  assert.equal(n,5)
  assert.equal(r.incertos,1)
  assert.equal(r.repeticoes,4)
})
test('limita concorrência, ciclo e duração das reservas',async()=>{
  let n=0, ativas=0, pico=0, tempo=0
  const enviar=async()=>{
    pico=Math.max(++ativas,pico)
    await Promise.resolve()
    ativas--
    return 'accepted'
  }
  const r=await consumirFila(()=>item(++n),enviar)
  assert.equal(r.aceites,80)
  assert.equal(pico,4)
  const lento=await consumirFila(()=>item(++n),()=>{tempo+=21000;return 'accepted'},()=>tempo)
  assert.equal(lento.processados,1)
})
async function simular(entradas, antigo) {
  let fila=[],id=0,expiradas=0,pico=0
  const entregues=new Set()
  for(let minuto=0;minuto<entradas.length+10;minuto++){
    for(let i=0;i<(entradas[minuto]||0);i++) fila.push({...item(++id),fim:minuto+10})
    while(fila[0]?.fim<=minuto){fila.shift();expiradas++}
    const enviar=i=>{
      assert.ok(!entregues.has(i.id))
      entregues.add(i.id)
      return 'accepted'
    }
    if(antigo) fila.splice(0,5).forEach(enviar)
    else await consumirFila(()=>fila.shift(),enviar)
    pico=Math.max(pico,fila.length)
  }
  assert.equal(entregues.size+expiradas,id)
  return {aceites:entregues.size,expiradas,pico}
}
for(const entradas of [[16,28,16,12],[300],[600],[1000]]) {
  test('simulação a intervalos de um minuto '+entradas.join('/'),async()=>{
    const antes=await simular(entradas,true),depois=await simular(entradas,false)
    console.log({entradas,antes,depois})
    assert.ok(depois.expiradas<antes.expiradas)
    assert.equal(depois.expiradas,entradas[0]===1000?200:0)
  })
}

test('600 entregas com tempos simulados por grupo e limite de 20 segundos',async()=>{
  for (const ms of [500,1000,2000]) {
    let n=0
    for(let i=0;i<10;i++){
      let tempo=0, unidades=0
      await consumirFila(()=>n<600?item(++n):null,async ()=>{
        // Primeiro item isolado. Após esse, o primeiro de cada grupo avança o relógio.
        if (unidades++===0 || unidades%4===2) tempo+=ms
        return 'accepted'
      },()=>tempo)
    }
    console.log({ms,processados:n,expiradas:600-n})
    assert.equal(n>=600,ms<=1000)
  }
})
