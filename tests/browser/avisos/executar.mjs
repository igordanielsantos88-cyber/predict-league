import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { origem, jogoTerminado, validarPedidos } from '../../../scripts/backendFicticio.mjs'
import { instalarAvisos, jornada, correcaoNova } from './backend-avisos.mjs'

assert.ok(process.env.PL_PLAYWRIGHT_MODULE, 'Definir PL_PLAYWRIGHT_MODULE para o runtime de Playwright isolado')
const { chromium, webkit, devices } = await import(pathToFileURL(resolve(process.env.PL_PLAYWRIGHT_MODULE)).href)
const raiz = resolve(process.cwd())
const saida = resolve(process.env.PL_AVISOS_OUTPUT || 'test-results/avisos')
await mkdir(saida, { recursive: true })
let existente = false
try { await fetch(origem); existente = true } catch { /* porta livre */ }
assert.equal(existente, false, 'Porta 4173 ocupada. Não reutilizar servidor de outro teste.')
const servidor = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { cwd: raiz, stdio: ['ignore', 'pipe', 'pipe'] })
let logServidor = ''
servidor.stdout.on('data', x => { logServidor += x })
servidor.stderr.on('data', x => { logServidor += x })
const espera = ms => new Promise(resolve => setTimeout(resolve, ms))
const resultados = []
async function esperarServidor() {
  for (let n = 0; n < 80; n++) {
    if (servidor.exitCode !== null) throw new Error('Servidor terminou: ' + logServidor)
    try { if ((await fetch(origem)).ok) return } catch { /* espera */ }
    await espera(250)
  }
  throw new Error('Servidor local indisponível: ' + logServidor)
}
async function visivel(locator) { await locator.waitFor({ state: 'visible', timeout: 12000 }) }
async function texto(locator, esperado) {
  await visivel(locator)
  for (let n = 0; n < 80; n++) {
    if ((await locator.innerText()).includes(esperado)) return
    await espera(100)
  }
  assert.fail('Esperado ' + esperado + '; recebido ' + await locator.innerText())
}
async function abrirAvisos(page) {
  await page.getByRole('button', { name: /^Abrir notificações|^Avisos(?: \(|$)/ }).click()
  await visivel(page.getByRole('group', { name: 'Filtrar avisos' }))
  await page.locator('.pl-notificacoes[aria-busy=false]').waitFor()
}
async function visual(page, nome, resultado) {
  await page.evaluate(async () => { await document.fonts.ready; window.scrollTo(0, 0) })
  const medidas = await page.evaluate(() => {
    const raiz = document.querySelector('.pl-notificacoes')
    const largura = document.documentElement.clientWidth
    const comandos = [...raiz.querySelectorAll('.pn-acoes button, .pn-ligacao, summary')].filter(el => el.checkVisibility())
    return {
      largura, conteudo: document.documentElement.scrollWidth,
      alvos: comandos.map(el => ({ texto: el.textContent.trim(), altura: el.getBoundingClientRect().height })),
      cores: ['.pn-retificacao h3', '.pn-retificacao .pn-meta', '.pn-retificacao .pn-nota-historica', '.pn-retificacao .pn-tipo'].map(seletor => ({ seletor, cor: getComputedStyle(raiz.querySelector(seletor)).color })),
      fundos: ['--pl-superficie', '--pl-superficie-elevada'].map(token => getComputedStyle(raiz).getPropertyValue(token).trim()),
      filtro: (() => { const s = getComputedStyle(raiz.querySelector('.pn-filtros button[aria-pressed=true]')); return { cor: s.color, fundo: s.backgroundColor } })(),
    }
  })
  assert.ok(medidas.conteudo <= medidas.largura + 2, 'Overflow horizontal: ' + JSON.stringify(medidas))
  for (const alvo of medidas.alvos) assert.ok(alvo.altura >= 43.9, 'Alvo inferior a 44 px: ' + JSON.stringify(alvo))
  function luminancia(cor) {
    const rgb = cor.startsWith('#') ? cor.slice(1).match(/.{2}/g).map(x => parseInt(x, 16)) : cor.match(/[\d.]+/g).slice(0, 3).map(Number)
    return rgb.map(v => v / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0)
  }
  function contraste(a, b) { const valores = [luminancia(a), luminancia(b)].sort((a, b) => b - a); return (valores[0] + 0.05) / (valores[1] + 0.05) }
  medidas.contrastes = medidas.cores.flatMap(({ seletor, cor }) => medidas.fundos.map(fundo => ({ seletor, fundo, ratio: contraste(cor, fundo) })))
  medidas.contrastes.push({ seletor: 'filtro selecionado', ratio: contraste(medidas.filtro.cor, medidas.filtro.fundo) })
  for (const caso of medidas.contrastes) assert.ok(caso.ratio >= 4.5, 'Contraste de texto insuficiente: ' + JSON.stringify(caso))
  await page.screenshot({ path: resolve(saida, nome + '.png'), fullPage: true, animations: 'disabled' })
  await page.screenshot({ path: resolve(saida, nome + '-viewport.png'), fullPage: false, animations: 'disabled' })
  resultado.visual = medidas
}
async function verificar(engine, config, nome) {
  const browser = await engine.launch({ headless: true })
  const contexto = await browser.newContext({ ...config, serviceWorkers: 'block', reducedMotion: 'reduce', locale: 'pt-PT', timezoneId: 'Europe/Lisbon' })
  const estado = await instalarAvisos(contexto)
  const page = await contexto.newPage()
  const resultado = { nome, navegador: browser.version(), estado: 'em curso', erros: [] }
  resultados.push(resultado)
  page.on('pageerror', e => resultado.erros.push(e.message))
  try {
    await page.goto(origem)
    await page.getByLabel('Email', { exact: true }).fill('participant@example.invalid')
    await page.getByLabel('Palavra-passe', { exact: true }).fill('palavra-passe-de-teste')
    await page.getByRole('button', { name: 'Entrar', exact: true }).click()
    await texto(page.locator('.pl-home-summary'), '0 de 1 guardados')
    await abrirAvisos(page)
    const secao = page.getByRole('region', { name: 'As minhas notificações' })
    const filtros = page.getByRole('group', { name: 'Filtrar avisos' })
    const novas = secao.locator('.pn-retificacao')
    assert.equal(await novas.count(), 2, 'Duas correções devem permanecer separadas')
    assert.equal(await secao.locator('details .pn-retificacao').count(), 0, 'Correções nunca ficam dentro de grupo fechado')
    const grupo = secao.locator('.pn-grupo').filter({ has: page.locator('summary strong') })
    await texto(grupo.locator('summary'), '2 resultados · Jornada 1')
    assert.equal(await grupo.getAttribute('open'), null, 'Grupo ordinário começa fechado')
    assert.equal(await novas.first().getByRole('link', { name: 'Ver jogo' }).getAttribute('href'), '/?jogo=' + jogoTerminado)
    assert.equal(await novas.first().getByRole('link', { name: 'Ver jornada' }).getAttribute('href'), '/?jornada=' + jornada)
    await texto(novas.first(), 'Pontuação no momento da retificação.')
    await visual(page, nome, resultado)

    // Navegação por teclado e foco visível dos novos filtros.
    await filtros.getByRole('button', { name: 'Todas', exact: true }).focus()
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Por ler')
    await page.keyboard.press('Enter')
    assert.equal(await filtros.getByRole('button', { name: 'Por ler', exact: true }).getAttribute('aria-pressed'), 'true')
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Retificações')
    const foco = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return { estilo: s.outlineStyle, largura: s.outlineWidth } })
    assert.equal(foco.estilo, 'solid')
    assert.ok(parseFloat(foco.largura) >= 2)
    await page.keyboard.press('Enter')
    assert.equal(await novas.count(), 2, 'Filtro de correções inclui lidas e por ler')
    assert.equal(await secao.locator('.pn-lista h3').count(), 2)

    // Uma falha de servidor não marca o aviso localmente nem perde a lista.
    estado.falharMarcacao = true
    await novas.first().getByRole('button', { name: 'Marcar como lida' }).click()
    await texto(secao.getByRole('alert'), 'Não foi possível atualizar os avisos.')
    assert.equal(estado.avisos.find(n => n.id === correcaoNova).lida, false)
    await visivel(novas.first().getByRole('button', { name: 'Marcar como lida' }))
    estado.falharMarcacao = false
    await novas.first().getByRole('button', { name: 'Marcar como lida' }).click()
    await texto(novas.first().locator('.pn-meta'), 'Lida')
    await texto(secao.locator('.pn-topo'), '2 por ler')
    assert.deepEqual(estado.leituras[0], { nome: 'marcar_notificacao_lida', params: { p_notificacao_id: correcaoNova } })
    await filtros.getByRole('button', { name: 'Por ler', exact: true }).click()
    assert.equal(await novas.count(), 0)
    assert.equal(await secao.locator('.pn-lista h3').count(), 2)

    await secao.getByRole('button', { name: 'Marcar todos como lidos', exact: true }).click()
    await visivel(secao.getByRole('status').filter({ hasText: '2 avisos marcados como lidos.' }))
    await visivel(secao.getByText('Não tens avisos por ler entre os últimos 50.', { exact: true }))
    await secao.getByRole('button', { name: 'Desfazer', exact: true }).click()
    await visivel(secao.getByRole('status').filter({ hasText: 'A marcação foi desfeita.' }))
    await texto(secao.locator('.pn-topo'), '2 por ler')
    assert.equal(estado.avisos.find(n => n.id === correcaoNova).lida, true, 'Desfazer o lote não desfaz a marcação individual anterior')
    assert.deepEqual(estado.leituras.map(x => x.nome), ['marcar_notificacao_lida', 'marcar_todas_notificacoes_lidas', 'desfazer_notificacoes_lidas'])

    await filtros.getByRole('button', { name: 'Todas', exact: true }).click()
    await grupo.locator('summary').click()
    await visivel(grupo.getByText('Resultado original: 1–1. Este aviso permanece no histórico.', { exact: true }))
    await novas.first().getByRole('link', { name: 'Ver jornada', exact: true }).click()
    await visivel(page.getByRole('heading', { name: 'Tabela classificativa', exact: true }))
    assert.equal(await page.getByRole('button', { name: 'Por jornada', exact: true }).getAttribute('aria-pressed'), 'true')
    await abrirAvisos(page)
    await page.locator('.pn-retificacao').first().getByRole('link', { name: 'Ver jogo', exact: true }).click()
    await visivel(page.locator('#detalhe-' + jogoTerminado).getByRole('heading', { name: 'Centro de jogo', exact: true }))

    // O contrato antigo continua funcional; destinos indisponíveis ou inválidos
    // mantêm a mensagem visível sem produzir ligações perigosas.
    estado.destinos = 'fallback'
    await abrirAvisos(page)
    await visivel(page.locator('.pn-retificacao').first().getByRole('link', { name: 'Ver jogo', exact: true }))
    assert.ok(estado.chamadas.some(x => x.path.endsWith('/obter_jogos_das_notificacoes')))
    for (const modo of ['indisponiveis', 'invalidos']) {
      estado.destinos = modo
      await page.locator('.pn-topo').getByRole('button', { name: 'Atualizar', exact: true }).click()
      await page.locator('.pl-notificacoes[aria-busy=false]').waitFor()
      assert.equal(await page.locator('.pn-retificacao').count(), 2)
      assert.equal(await page.locator('.pn-retificacao a').count(), 0, 'Destinos ' + modo + ' não devem gerar ligações')
    }
    estado.destinos = 'normal'

    // Falha de leitura tem mensagem de erro e recuperação pelo botão Atualizar.
    estado.falharLeitura = true
    await page.locator('.pn-topo').getByRole('button', { name: 'Atualizar', exact: true }).click()
    await texto(page.locator('.pl-notificacoes').getByRole('alert'), 'Não foi possível carregar as notificações.')
    estado.falharLeitura = false
    await page.locator('.pn-topo').getByRole('button', { name: 'Atualizar', exact: true }).click()
    await visivel(page.locator('.pn-retificacao').first())
    await page.getByRole('button', { name: 'Sair', exact: true }).click()
    await visivel(page.getByRole('button', { name: 'Entrar', exact: true }))
    assert.equal(await page.locator('.pl-notificacoes').count(), 0)
    validarPedidos(estado)
    assert.deepEqual(resultado.erros, [], 'Erros JavaScript não tratados')
    resultado.estado = 'aprovado'
    resultado.mutacoes = estado.leituras
    console.log('APROVADO: ' + nome + ' — filtros, histórico, leitura, desfazer, falhas, destinos, sessão e apresentação')
  } catch (erro) {
    resultado.estado = 'falhou'
    resultado.falha = String(erro.stack || erro)
    await page.screenshot({ path: resolve(saida, nome + '-falha.png'), fullPage: true }).catch(() => {})
    throw erro
  } finally {
    resultado.pedidosInesperados = estado.inesperados
    await contexto.close()
    await browser.close()
  }
}
try {
  await esperarServidor()
  for (const [engine, config, nome] of [
    [chromium, { viewport: { width: 1440, height: 900 } }, 'chromium-1440'],
    [chromium, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }, 'chromium-390'],
    [chromium, { viewport: { width: 320, height: 720 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }, 'chromium-320'],
    [webkit, { ...devices['iPhone 13'], deviceScaleFactor: 1 }, 'webkit-iphone'],
  ]) await verificar(engine, config, nome)
} finally {
  servidor.kill('SIGTERM')
  await writeFile(resolve(saida, 'resultado.json'), JSON.stringify({ raiz, origem, verificacao: 'Aplicação React/Vite completa com backend fictício. Não é um iPhone físico nem valida push ou SQL.', resultados }, null, 2))
  await writeFile(resolve(saida, 'servidor.log'), logServidor)
}
