import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { origem, competicao, jogoAberto, jogoAdiado, jogoTerminado, instalarBackendFicticio, validarPedidos } from './backendFicticio.mjs'

const modulo = process.env.PL_PLAYWRIGHT_MODULE
if(!modulo) throw new Error('PL_PLAYWRIGHT_MODULE deve apontar para a instalação isolada do Playwright.')
const { chromium, webkit, devices } = await import(pathToFileURL(resolve(modulo)).href)
const pasta = resolve('test-results/browser')
await mkdir(pasta, { recursive:true })
const servidor = spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4173','--strictPort'],{stdio:'inherit'})
const espera = ms => new Promise(r=>setTimeout(r,ms))

async function esperarServidor() {
  for(let i=0;i<80;i++){
    try {if((await fetch(origem)).ok) return} catch { /* aguarda o servidor local */ }
    if(servidor.exitCode!==null) throw new Error('Servidor terminou antes do teste.')
    await espera(250)
  }
  throw new Error('Servidor local indisponível.')
}
async function visivel(locator) { await locator.waitFor({state:'visible',timeout:12000}) }
async function texto(locator,valor) {
  await locator.waitFor({state:'visible',timeout:12000})
  const fim=Date.now()+10000
  while(Date.now()<fim) {
    if((await locator.innerText()).includes(valor)) return
    await espera(100)
  }
  assert.fail('Esperado '+valor+'; recebido '+await locator.innerText())
}
async function abrirConta(page,papel) {
  await page.goto(origem)
  await page.getByLabel('Email',{exact:true}).fill(papel+'@example.invalid')
  await page.getByLabel('Palavra-passe',{exact:true}).fill('palavra-passe-de-teste')
  await page.getByRole('button',{name:'Entrar',exact:true}).click()
}
async function inicio(page) {
  const nav=page.getByRole('navigation',{name:'Navegação principal'})
  if(await nav.isVisible()) await nav.getByRole('button',{name:'Início',exact:true}).click()
  else await page.locator('.pl-header').getByRole('button',{name:'Início',exact:true}).click()
  await visivel(page.getByRole('heading',{name:'A tua liga',exact:true}))
}
async function largura(page,secao) {
  const medida=await page.evaluate(()=>({largura:document.documentElement.clientWidth,conteudo:document.documentElement.scrollWidth}))
  assert.ok(medida.conteudo<=medida.largura+2,secao+': overflow horizontal '+JSON.stringify(medida))
}
async function captura(page,nome) {
  await largura(page,nome)
  await page.screenshot({path:resolve(pasta,nome+'.png'),fullPage:true,animations:'disabled'})
}

async function estabilidade(browser,config,nome) {
  const ctx=await browser.newContext({...config,serviceWorkers:'block',reducedMotion:'reduce'})
  const estado=await instalarBackendFicticio(ctx,'participant')
  const page=await ctx.newPage()
  const erros=[]
  page.on('pageerror',err=>erros.push(err.message))
  const voltar=()=>page.evaluate(()=>{
    window.dispatchEvent(new Event('focus'))
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('pageshow'))
  })
  const leituras=()=>estado.chamadas.filter(x=>x.path==='/rest/v1/matches').length
  try {
    await abrirConta(page,'participant')
    await page.getByRole('button',{name:'Fazer prognóstico',exact:true}).click()
    const d=page.locator('#detalhe-'+jogoAberto)
    const campo=d.getByLabel('Golos de Clube Azul')
    await campo.fill('3')
    const aberto=estado.jogos.find(j=>j.id===jogoAberto)
    if(nome==='iphone-emulado'){
      const inicial=leituras()
      aberto.kickoff=new Date(Date.now()+2*86400000).toISOString()
      await d.locator('time[datetime="'+aberto.kickoff+'"]').waitFor({state:'visible',timeout:36000})
      assert.equal(leituras()-inicial,1)
      assert.equal(await campo.inputValue(),'3')
      console.log('APROVADO: intervalo real de 30 s, uma leitura e rascunho preservado')
    }
    const antes=leituras()
    aberto.kickoff=new Date(Date.now()+3*86400000).toISOString()
    await voltar()
    await visivel(d.locator('time[datetime="'+aberto.kickoff+'"]'))
    assert.equal(leituras()-antes,1)
    assert.equal(await campo.inputValue(),'3')
    aberto.status='postponed'
    await voltar()
    await texto(d,'Jogo adiado.')
    assert.equal(await d.getByRole('spinbutton').count(),0)
    aberto.status='scheduled'
    await voltar()
    await visivel(campo)
    assert.equal(await campo.inputValue(),'3')
    await page.locator('.pl-jogo-linha').filter({hasText:'Clube Verde'}).click()
    const final=page.locator('#detalhe-'+jogoTerminado)
    await visivel(final.getByRole('heading',{name:'Centro de jogo',exact:true}))
    const jogo=estado.jogos.find(j=>j.id===jogoTerminado)
    jogo.home_score=4
    await voltar()
    await texto(final.locator('.pl-jogo-marcador'),'4–1')
    jogo.status='scheduled'
    jogo.home_score=jogo.away_score=null
    await voltar()
    await texto(final,'A aguardar confirmação')
    assert.equal(await final.locator('.pl-jogo-marcador').count(),0)
    estado.falhaPerfil=503
    await voltar()
    await visivel(page.getByText(/A restabelecer a ligação/))
    assert.equal(await page.getByRole('button',{name:'Entrar',exact:true}).count(),0)
    assert.equal(await page.locator('.pl-jogos').count(),0)
    estado.falhaPerfil=0
    await visivel(page.getByRole('heading',{name:'A tua liga',exact:true}))
    assert.equal(estado.chamadas.filter(x=>x.path.endsWith('/logout')).length,0)
    estado.falhaPerfil=401
    await voltar()
    await visivel(page.getByRole('button',{name:'Entrar',exact:true}))
    validarPedidos(estado)
    assert.deepEqual(erros,[])
    console.log('APROVADO: '+nome+' — regresso agrupado, horário, adiamento, rascunho, correção, pendência, 503 e 401')
  } finally {await ctx.close()}
}

async function recuperacao(browser,config,nome) {
  const contexto=await browser.newContext({...config,serviceWorkers:'block'})
  const estado=await instalarBackendFicticio(contexto,'participant')
  const page=await contexto.newPage()
  const password=page.locator('input').and(page.getByLabel('Nova palavra-passe',{exact:true}))
  const erros=[]
  page.on('pageerror',erro=>erros.push(erro.message))
  try {
    await page.goto(origem)
    await page.getByRole('link',{name:'Esqueceste-te da palavra-passe?'}).click()
    await page.getByLabel('E-mail',{exact:true}).fill('participant@example.invalid')
    await page.getByRole('button',{name:'Enviar ligação de recuperação'}).click()
    await texto(page.getByRole('status'),'Se existir uma conta com esse e-mail')
    assert.deepEqual(estado.pedidosRecuperacao,[{email:'participant@example.invalid',redirectTo:`${origem}/?recuperar=confirmar`}])

    await page.goto(`${origem}/?recuperar=confirmar#error=access_denied&error_code=otp_expired`)
    await texto(page.getByRole('alert'),'Esta ligação já não está disponível.')
    await visivel(page.getByRole('link',{name:'Pedir nova ligação'}))

    await abrirConta(page,'participant')
    await visivel(page.getByRole('heading',{name:'A tua liga',exact:true}))
    await page.goto(`${origem}/?recuperar=confirmar`)
    await texto(page.getByRole('alert'),'Esta ligação já não está disponível.')
    assert.equal(await password.count(),0)
    assert.deepEqual(estado.alteracoesPassword,[])

    await page.goto(origem)
    await page.getByRole('button',{name:'Sair',exact:true}).click()
    await visivel(page.getByRole('button',{name:'Entrar',exact:true}))
    await page.goto(estado.ligacaoRecuperacao)
    await visivel(page.getByRole('heading',{name:'Nova palavra-passe'}))
    await largura(page,nome+'-recuperacao')
    await password.fill('nova-palavra-passe-de-teste')
    await page.getByLabel('Repetir palavra-passe',{exact:true}).fill('diferente-no-teste')
    const guardar=page.getByRole('button',{name:'Guardar nova palavra-passe'})
    await guardar.click()
    await texto(page.getByRole('alert'),'As palavras-passe têm de ser iguais.')
    assert.deepEqual(estado.alteracoesPassword,[])
    await page.getByLabel('Repetir palavra-passe',{exact:true}).fill('nova-palavra-passe-de-teste')
    await guardar.click()
    await texto(page.getByRole('status'),'Palavra-passe atualizada.')
    assert.deepEqual(estado.alteracoesPassword,['nova-palavra-passe-de-teste'])
    await page.getByRole('link',{name:'Continuar para a Predict League'}).click()
    await visivel(page.getByRole('heading',{name:'A tua liga',exact:true}))
    validarPedidos(estado)
    assert.deepEqual(erros,[],'Erros JavaScript não tratados')
    console.log('APROVADO: '+nome+' — recuperação de acesso, ligação expirada e alteração autorizada')
  } finally {await contexto.close()}
}

async function participante(browser,config,nome) {
  const contexto=await browser.newContext({...config,serviceWorkers:'block',reducedMotion:'reduce'})
  const estado=await instalarBackendFicticio(contexto,'participant')
  const page=await contexto.newPage()
  const erros=[]
  page.on('pageerror',erro=>erros.push(erro.message))
  try {
    await abrirConta(page,'participant')
    await visivel(page.getByRole('button',{name:'Fazer prognóstico',exact:true}))
    assert.equal(await page.locator('.pl-admin-atalho').count(),0,'Participante não deve ver administração')
    await texto(page.locator('.pl-home-summary'),'0 de 1 guardados')
    await captura(page,nome+'-inicio')
    await page.getByRole('button',{name:'Fazer prognóstico',exact:true}).click()
    await visivel(page.getByRole('heading',{name:'Os meus prognósticos'}))
    const detalhe=page.locator('#detalhe-'+jogoAberto)
    await visivel(detalhe.getByLabel('Golos de Clube Azul'))
    await detalhe.getByRole('button',{name:'Acrescentar um golo a Clube Azul'}).click()
    await detalhe.getByLabel('Golos de Clube Dourado').fill('0')
    assert.equal(await detalhe.getByLabel('Golos de Clube Azul').inputValue(),'1')
    await captura(page,nome+'-prognostico')
    await detalhe.getByRole('button',{name:'Guardar prognóstico',exact:true}).click()
    await texto(detalhe.locator('.pl-gravacao'),'Prognóstico guardado.')
    assert.deepEqual(estado.gravados.map(({match_id,home_goals,away_goals})=>({match_id,home_goals,away_goals})),[{match_id:jogoAberto,home_goals:1,away_goals:0}])
    await texto(page.locator('.pl-jogos-progresso'),'1 de 1 guardados')
    await page.getByRole('button',{name:'Todos',exact:true}).click()
    await page.locator('.pl-jogo-linha').filter({hasText:'Clube Norte'}).click()
    const adiado=page.locator('#detalhe-'+jogoAdiado)
    await texto(adiado,'Jogo adiado.')
    assert.equal(await adiado.getByRole('spinbutton').count(),0)
    assert.equal(await adiado.getByRole('button',{name:'Ver prognósticos',exact:true}).count(),0)
    await page.locator('.pl-jogo-linha').filter({hasText:'Clube Este'}).click()
    await visivel(page.getByText('Horário por confirmar.',{exact:true}))
    // Nenhum pedido de palpites de terceiros em jogos abertos/adiados/sem hora.
    assert.equal(estado.consultasCentro,0)
    assert.equal(estado.chamadas.filter(p=>p.path.endsWith('/obter_palpite_da_liga')).length,0)
    await page.locator('.pl-jogo-linha').filter({hasText:'Clube Verde'}).click()
    const terminado=page.locator('#detalhe-'+jogoTerminado)
    await visivel(terminado.getByRole('heading',{name:'Centro de jogo',exact:true}))
    await texto(terminado.locator('.pl-cj-distribuicao'),'66,7')
    await texto(terminado.locator('.pl-cj-lista'),'Jogador de teste')
    assert.ok(estado.consultasCentro>0)
    await terminado.locator('.pl-cj-filtros').getByRole('button',{name:'Empate',exact:true}).click()
    await texto(terminado.locator('.pl-cj-lista'),'Adversário de teste')
    assert.equal(await terminado.locator('.pl-cj-lista').getByText('Jogador de teste',{exact:true}).count(),0)
    await terminado.locator('.pl-cj-filtros').getByRole('button',{name:'Todos',exact:true}).click()
    await captura(page,nome+'-centro-palpites')
    await terminado.getByRole('button',{name:'Impacto',exact:true}).click()
    await visivel(terminado.getByRole('heading',{name:'Simulador de classificação',exact:true}))
    await texto(terminado.locator('.pl-cj-rank-row.meu'),'12')
    await terminado.getByRole('button',{name:'Casa 1–0',exact:true}).click()
    await texto(terminado.locator('.pl-cj-rank-row.meu'),'14')
    await texto(terminado.locator('.pl-cj-rank-row.meu'),'+2 pts')
    assert.equal(estado.gravados.length,1,'Simulação não deve guardar prognósticos')
    await captura(page,nome+'-centro-impacto')
    await terminado.getByRole('button',{name:'Destaques',exact:true}).click()
    await texto(terminado.locator('.pl-cj-melhores-titulo'),'MVP do jogo')
    await texto(terminado.locator('.pl-cj-lista'),'Administrador de teste')
    await texto(terminado.locator('.pl-cj-destaques'),'4')
    await captura(page,nome+'-centro-destaques')
    // O servidor é a autoridade: se deixar de autorizar, ocultar todos os dados.
    estado.bloquearCentro=true
    const n=estado.consultasCentro
    await terminado.locator('.pl-cj-atualizar').click()
    await texto(terminado.locator('.pl-cj'),'Os prognósticos ainda não estão disponíveis no servidor.')
    assert.equal(await terminado.locator('.pl-cj-distribuicao').count(),0)
    assert.equal(estado.consultasCentro,n)
    estado.bloquearCentro=false
    await terminado.locator('.pl-cj-atualizar').click()
    await visivel(terminado.locator('.pl-cj-distribuicao'))
    await terminado.getByRole('button',{name:/Chat deste jogo/}).click()
    await visivel(page.getByText('Clube Verde vs Clube Branco',{exact:true}))
    await page.getByLabel('Escreve uma mensagem').fill('Comentário do centro de jogo')
    await page.getByRole('button',{name:'Enviar',exact:true}).click()
    await visivel(page.getByText('Comentário do centro de jogo',{exact:true}))
    assert.equal(estado.mensagens.at(-1).match_id,jogoTerminado)
    await page.getByRole('button',{name:'Voltar ao jogo',exact:true}).click()
    await visivel(page.locator('#detalhe-'+jogoTerminado).getByRole('heading',{name:'Centro de jogo',exact:true}))
    await inicio(page)
    await page.locator('.pl-home-summary').getByRole('button',{name:/Posição/}).click()
    await visivel(page.getByRole('heading',{name:'Tabela classificativa'}))
    await texto(page.locator('.pl-liga-eu'),'Jogador de teste')
    await captura(page,nome+'-classificacao')
    await page.getByRole('button',{name:'Forma',exact:true}).click()
    const forma=page.getByRole('region',{name:'Forma recente'})
    await texto(forma,'Jogos com resultado publicado nesta época: 1')
    await texto(forma.locator('.pl-liga-eu'),'Jogador de teste')
    await captura(page,nome+'-forma')
    await page.getByRole('button',{name:'Geral',exact:true}).click()

    // Perfil pessoal, adversário, seleção de época e duelo direto.
    await page.locator('.pl-liga-tabela').getByRole('button',{name:'Ver perfil de Jogador de teste',exact:true}).click()
    await visivel(page.getByRole('heading',{name:'Perfil de jogador',exact:true}))
    await visivel(page.locator('.pl-perfil-identidade').getByRole('heading',{name:'Jogador de teste',exact:true}))
    await texto(page.locator('.pl-perfil-posicao'),'2.º de 3 jogadores')
    await texto(page.locator('.pl-perfil-medalhas'),'Campeão da jornada')
    await texto(page.locator('.pl-perfil-recorde'),'Jornada 1')
    await visivel(page.getByRole('heading',{name:'Recordes',exact:true}))
    await visivel(page.getByText('Sequência atual: 1',{exact:true}))
    await visivel(page.getByRole('heading',{name:'Rivalidade',exact:true}))
    await visivel(page.getByRole('heading',{name:'Histórico de carreira',exact:true}))
    await texto(page.locator('.pl-perfil-rival'),'Adversário de teste')
    // A imagem é gerada localmente, sem pessoas reais ou acesso a ficheiros privados.
    const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=64;c.height=64;const ctx=c.getContext('2d');ctx.fillStyle='#192638';ctx.fillRect(0,0,64,64);ctx.fillStyle='#e8c76a';ctx.fillRect(16,16,32,32);return c.toDataURL('image/png').split(',')[1]})
    await page.getByLabel('Escolher fotografia',{exact:true}).setInputFiles({name:'teste.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')})
    await visivel(page.locator('.pl-perfil-foto-preview img'))
    assert.equal(estado.fotos.size,0,'Não guardar sem ação explícita')
    await page.getByRole('button',{name:'Guardar fotografia',exact:true}).click()
    await visivel(page.locator('.pl-perfil-identidade img'))
    assert.equal(estado.fotos.size,1)
    await captura(page,nome+'-meu-perfil')
    await page.getByLabel('Jogador',{exact:true}).selectOption({label:'Administrador de teste'})
    await visivel(page.locator('.pl-perfil-identidade').getByRole('heading',{name:'Administrador de teste',exact:true}))
    await texto(page.locator('.pl-perfil-posicao'),'1.º de 3 jogadores')
    await texto(page.locator('.pl-perfil-medalhas'),'Campeão da jornada')
    assert.equal(await page.locator('.pl-perfil-foto-editor').count(),0)
    await texto(page.locator('.pl-perfil-titulos'),'Título oficial identificado')
    await captura(page,nome+'-perfil-rival')
    await page.getByLabel('Época',{exact:true}).selectOption({label:'Época histórica — Concluída'})
    await texto(page.locator('.pl-perfil-identidade-texto'),'Época histórica')
    await texto(page.locator('.pl-perfil-posicao'),'1.º lugar')
    await page.getByRole('button',{name:'Comparar comigo',exact:true}).click()
    await visivel(page.getByRole('heading',{name:'Frente a frente',exact:true}))
    await visivel(page.locator('.pl-duelo-jogador.outro').getByRole('heading',{name:'Administrador de teste',exact:true}))
    assert.equal(await page.locator('#pl-duelo-epoca').inputValue(),'20000000-0000-4000-8000-000000000002')
    const desafios=page.getByRole('region',{name:'Desafios da jornada'})
    assert.equal(await desafios.getByRole('button',{name:/Desafiar/}).count(),0,'Épocas anteriores não permitem desafios')
    await page.locator('#pl-duelo-epoca').selectOption('')
    await desafios.getByRole('button',{name:'Desafiar Administrador de teste',exact:true}).click()
    await texto(desafios,'A aguardar resposta')
    assert.equal(estado.desafios.length,1)
    await captura(page,nome+'-desafios')

    const abrirAvisos = page.getByRole('button',{name:/^Abrir notificações|^Avisos(?: \(|$)/})
    await abrirAvisos.click()
    await visivel(page.getByRole('heading',{name:'Desafio concluído'}))
    await page.locator('summary').getByText('Preferências de notificações',{exact:true}).click()
    await page.getByRole('checkbox',{name:'Medalhas e distinções'}).check()
    await page.getByRole('button',{name:'Guardar preferências'}).click()
    await visivel(page.getByText('Preferências guardadas.',{exact:true}))
    assert.equal(estado.preferencias.achievements,true)
    await page.getByRole('button',{name:'Ver desafios',exact:true}).click()
    await texto(desafios,'A aguardar resposta')

    await abrirAvisos.click()
    await page.getByRole('button',{name:'Ver conquistas',exact:true}).click()
    await visivel(page.getByRole('heading',{name:'Em forma',exact:true}))
    await visivel(page.getByRole('heading',{name:'Três plenos',exact:true}))
    await page.getByText('Jogador da Semana e do Mês',{exact:true}).click()
    await visivel(page.getByText(/Semana de .*Partilhada/))
    await captura(page,nome+'-distincoes')
    await inicio(page)
    await page.locator('.pl-home-perfil').click()
    await visivel(page.locator('.pl-perfil-identidade').getByRole('heading',{name:'Jogador de teste',exact:true}))
    await visivel(page.locator('.pl-perfil-identidade img'))
    await page.getByRole('button',{name:'Remover fotografia',exact:true}).click()
    await page.locator('.pl-perfil-identidade img').waitFor({state:'detached'})
    assert.equal(estado.fotos.size,0)
    await page.getByRole('button',{name:'Voltar à classificação',exact:true}).click()
    await visivel(page.getByRole('heading',{name:'Tabela classificativa'}))
    await page.locator('.pl-liga-podio').getByRole('button',{name:'Ver perfil de Administrador de teste',exact:true}).click()
    await visivel(page.locator('.pl-perfil-identidade').getByRole('heading',{name:'Administrador de teste',exact:true}))
    await page.getByRole('button',{name:'Voltar à classificação',exact:true}).click()
    await visivel(page.getByRole('heading',{name:'Tabela classificativa'}))

    await page.getByRole('button',{name:'Por jornada',exact:true}).click()
    await texto(page.locator('.pl-liga-campeoes'),'Administrador de teste')
    await inicio(page)
    if(await page.locator('.pl-home-shortcuts').isVisible()) await page.locator('.pl-home-shortcuts').getByRole('button',{name:'Chat',exact:true}).click()
    else await page.locator('.pl-explorar').getByRole('button',{name:/Chat/}).click()
    await visivel(page.getByText('Bem-vindo à liga de teste!',{exact:true}))
    await page.getByLabel('Escreve uma mensagem').fill('Mensagem fictícia do teste')
    await page.getByRole('button',{name:'Enviar',exact:true}).click()
    await visivel(page.getByText('Mensagem fictícia do teste',{exact:true}))
    assert.equal(estado.mensagens.at(-1).mensagem,'Mensagem fictícia do teste')
    await captura(page,nome+'-chat')
    await page.getByRole('button',{name:'Por jogo',exact:true}).click()
    await page.getByLabel('Escolher jogo').selectOption(jogoAberto)
    await visivel(page.getByText('Clube Azul vs Clube Dourado',{exact:true}))
    await page.getByLabel('Escreve uma mensagem').fill('Mensagem fictícia do jogo')
    await page.getByRole('button',{name:'Enviar',exact:true}).click()
    await visivel(page.getByText('Mensagem fictícia do jogo',{exact:true}))
    assert.equal(estado.mensagens.at(-1).match_id,jogoAberto)
    assert.equal(await page.getByText('Mensagem fictícia do teste',{exact:true}).count(),0)
    assert.equal(estado.chamadas.some(c=>c.path.endsWith('/obter_diagnostico_push')),false)
    if(nome==='desktop') {
      // Duas janelas partilham a sessão local. A saída numa deve fechar a outra.
      const outra=await contexto.newPage()
      outra.on('pageerror',erro=>erros.push(erro.message))
      await outra.goto(origem)
      await visivel(outra.getByRole('button',{name:'Sair',exact:true}))
      await outra.getByRole('button',{name:'Sair',exact:true}).click()
      await visivel(outra.getByRole('button',{name:'Entrar',exact:true}))
      await visivel(page.getByRole('button',{name:'Entrar',exact:true}))
      await outra.close()
    } else {
      await page.getByRole('button',{name:'Sair',exact:true}).click()
      await visivel(page.getByRole('button',{name:'Entrar',exact:true}))
    }
    validarPedidos(estado)
    assert.deepEqual(erros,[],'Erros JavaScript não tratados')
    console.log('APROVADO: '+nome+' — login, prognóstico, centro de jogo, classificação, forma, perfis, sequência, desafios, distinções, avisos e preferências, chat, sessão e layout')
  } finally {await contexto.close()}
}

async function administrador(browser,config,nome) {
  const contexto=await browser.newContext({...config,serviceWorkers:'block',reducedMotion:'reduce'})
  const estado=await instalarBackendFicticio(contexto,'admin')
  const page=await contexto.newPage()
  const erros=[]
  page.on('pageerror',erro=>erros.push(erro.message))
  try {
    await abrirConta(page,'admin')
    await visivel(page.locator('.pl-admin-atalho'))
    await page.locator('.pl-admin-atalho').click()
    await visivel(page.getByRole('heading',{name:'Centro de gestão',exact:true}))
    for(const [titulo,valor] of [['Pedidos de aprovação','2'],['Jogos por fechar','0'],['Falhas e envios incertos','3']]) {
      const cartao=page.locator('.pl-admin-metrica').filter({hasText:titulo})
      await texto(cartao.locator('.pl-admin-valor'),valor)
    }
    await captura(page,nome+'-administracao')
    assert.equal(estado.gravados.length,0)
    await page.getByRole('button',{name:'Voltar à minha liga'}).click()
    await visivel(page.getByRole('heading',{name:'A tua liga',exact:true}))
    await page.getByRole('button',{name:'Sair',exact:true}).click()
    await visivel(page.getByRole('button',{name:'Entrar',exact:true}))
    validarPedidos(estado)
    assert.deepEqual(erros,[],'Erros JavaScript não tratados')
    console.log('APROVADO: '+nome+' — centro de gestão e indicadores administrativos')
  } finally {await contexto.close()}
}
async function pendente(browser) {
  const contexto=await browser.newContext({serviceWorkers:'block'})
  const estado=await instalarBackendFicticio(contexto,'pending')
  const page=await contexto.newPage()
  try {
    await abrirConta(page,'pending')
    await visivel(page.getByText(/A tua conta ainda aguarda aprovação/))
    assert.equal(await page.locator('.pl-dashboard').count(),0)
    validarPedidos(estado)
    console.log('APROVADO: conta pendente não entra na aplicação')
  } finally {await contexto.close()}
}

try {
  assert.equal(competicao,'10000000-0000-4000-8000-000000000001')
  await esperarServidor()
  for(const [engine,config,nome] of [[chromium,{viewport:{width:1440,height:900}},'desktop'],[webkit,devices['iPhone 13'],'iphone-emulado']]) {
    const browser=await engine.launch({headless:true})
    try {await estabilidade(browser,config,nome);await recuperacao(browser,config,nome);await participante(browser,config,nome);await administrador(browser,config,nome);if(nome==='desktop')await pendente(browser)}
    finally {await browser.close()}
  }
} finally {servidor.kill('SIGTERM')}
