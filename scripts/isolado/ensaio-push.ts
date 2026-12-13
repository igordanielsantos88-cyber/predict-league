// Executar numa cópia descartável, com deno run --cached-only --node-modules-dir=manual --allow-env --allow-read, sem --allow-net.
import assert from 'node:assert/strict'
import webpush from 'npm:web-push@3.6.7'
import {createECDH,randomBytes} from 'node:crypto'
if (Deno.permissions.querySync({name:'net'}).state==='granted') throw new Error('Executar sem acesso à rede')
const {publicKey,privateKey}=webpush.generateVAPIDKeys()
const chave=createECDH('prime256v1')
chave.generateKeys()
const secret=randomBytes(32).toString('hex')
for(const [k,v] of Object.entries({VAPID_PUBLIC_KEY:publicKey,VAPID_PRIVATE_KEY:privateKey,VAPID_SUBJECT:'mailto:local@example.invalid',SUPABASE_URL:'https://local.invalid',SUPABASE_SERVICE_ROLE_KEY:'simulada',PUSH_CRON_SECRET:secret}))Deno.env.set(k,v)
let fila:{id:string,claimToken:string}[]=[]
const estados=new Map(), tentativas=new Set()
let tempo=false
globalThis.fetch=async (input,init)=>{
 const url=new URL(String(input))
 const nome=url.pathname.split('/').pop()
 if(url.hostname==='local.invalid'){
  const p=JSON.parse(String(init?.body||'{}'))
  if(nome==='reservar_envio_push')return Response.json(fila.shift()||null)
  if(nome==='confirmar_envio_push')return Response.json({id:p.p_fila_id,endpoint:'https://fcm.googleapis.com/'+p.p_fila_id,auth:randomBytes(16).toString('base64url'),p256dh:chave.getPublicKey().toString('base64url'),expiresAt:new Date(Date.now()+600000).toISOString(),title:'Teste',body:'Local'})
  if(nome==='concluir_envio_push'){
   assert.equal(estados.has(p.p_fila_id),false)
   estados.set(p.p_fila_id,p.p_estado)
   return Response.json(true)
  }
 }
 assert.equal(url.hostname,'fcm.googleapis.com')
 assert.ok(!tentativas.has(nome))
 assert.ok(init?.body)
 tentativas.add(nome)
 if(tempo)throw new Error('timeout simulado')
 return new Response(null,{status:nome==='limite'?429:201})
}
// Intercetar o arranque local antes de importar o mesmo módulo usado no serviço.
let handler: (req:Request)=>Promise<Response> = async()=>{ throw new Error('Função em falta') }
Deno.serve=((fn: typeof handler)=>{handler=fn}) as unknown as typeof Deno.serve
await import('../../supabase/functions/processar-push/index.ts')
async function ciclo(ids:string[]) {
 fila=ids.map(id=>({id,claimToken:crypto.randomUUID()}))
 const r=await handler(new Request('https://local.invalid/',{method:'POST',headers:{'x-push-cron-secret':secret}}))
 const data=await r.json()
 console.log(r.status,data)
 assert.equal(r.status,200)
 return data
}
const ids=Array.from({length:72},()=>crypto.randomUUID())
assert.equal((await ciclo(ids)).aceites,72)
assert.equal((await ciclo(['limite'])).repeticoes,1)
tempo=true
assert.equal((await ciclo(['incerto'])).incertos,1)
assert.equal(estados.get('incerto'),'uncertain')
assert.equal(estados.get('limite'),'pending')
assert.equal(tentativas.size,74)
assert.equal(estados.size,74)
console.log('OK: 72 aceites simulados, 429, transporte incerto, sem destinatários reais')
