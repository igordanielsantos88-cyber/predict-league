import assert from 'node:assert/strict'
import { copyFile, mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build, preview } from 'vite'
import react from '@vitejs/plugin-react'

const projeto = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const fixtures = resolve(projeto, 'tests/browser/recuperacao')
const modulo = process.env.PL_PLAYWRIGHT_MODULE
if (!modulo) throw new Error('PL_PLAYWRIGHT_MODULE deve apontar para a instalação isolada do Playwright.')
const { chromium } = await import(pathToFileURL(resolve(modulo)).href)

const casos = [
  { nome: 'getUser-sucesso', metodo: 'getUser', alteracoesAntigas: 0 },
  { nome: 'updateUser-sucesso', metodo: 'updateUser', alteracoesAntigas: 1 },
  { nome: 'getUser-rejeicao', metodo: 'getUser', alteracoesAntigas: 0 },
  { nome: 'updateUser-rejeicao', metodo: 'updateUser', alteracoesAntigas: 1 },
  { nome: 'updateUser-erro', metodo: 'updateUser', alteracoesAntigas: 1 },
]
const palavraB = 'segunda-palavra-passe-ficticia'
const temporario = await mkdtemp(join(tmpdir(), 'predict-league-recuperacao-'))
let navegador
let servidor
let aprovados = 0

async function duasPinturas(page) {
  await page.evaluate(() => new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(resolve))
  }))
}

async function lerEstado(page) {
  return page.evaluate(() => {
    const botao = document.querySelector('button[type="submit"]')
    return {
      titulo: document.querySelector('h1')?.textContent ?? null,
      alertas: [...document.querySelectorAll('[role="alert"]')].map(e => e.textContent),
      estados: [...document.querySelectorAll('[role="status"]')].map(e => e.textContent),
      palavra: document.querySelector('#pl-recuperar-password')?.value ?? null,
      repeticao: document.querySelector('#pl-recuperar-repeticao')?.value ?? null,
      botao: botao?.textContent ?? null,
      botaoAtivo: Boolean(botao) && !botao.disabled,
      ...window.__recuperacaoQA.estado(),
    }
  })
}

try {
  // Só o ícone usado pelo componente é copiado. Bundle e cache são temporários.
  await mkdir(resolve(temporario, 'public/pwa-icons'), { recursive: true })
  await copyFile(
    resolve(projeto, 'public/pwa-icons/apple-touch-icon.png'),
    resolve(temporario, 'public/pwa-icons/apple-touch-icon.png'),
  )
  const config = {
    configFile: false,
    root: fixtures,
    publicDir: resolve(temporario, 'public'),
    cacheDir: resolve(temporario, 'cache-vite'),
    plugins: [react()],
    resolve: {
      alias: [
        { find: 'app-recuperacao', replacement: resolve(projeto, 'src/RecuperacaoAcesso.jsx') },
        { find: 'app-controlo', replacement: resolve(projeto, 'src/controloRecuperacao.js') },
        { find: /^\.\/supabase(?:\.js)?$/, replacement: resolve(fixtures, 'auth-controlado.mjs') },
        { find: 'react', replacement: resolve(projeto, 'node_modules/react') },
        { find: 'react-dom', replacement: resolve(projeto, 'node_modules/react-dom') },
      ],
    },
    logLevel: 'error',
    build: { outDir: resolve(temporario, 'dist'), emptyOutDir: true },
    preview: { host: '127.0.0.1', port: 0, strictPort: true },
  }
  await build(config)
  servidor = await preview(config)
  const endereco = servidor.httpServer.address()
  assert.ok(endereco && typeof endereco !== 'string', 'O servidor local não obteve uma porta.')
  const origem = 'http://127.0.0.1:' + endereco.port
  navegador = await chromium.launch({ headless: true })

  for (const caso of casos) {
    const contexto = await navegador.newContext({ serviceWorkers: 'block' })
    const pedidosExternos = []
    await contexto.route('**/*', route => {
      const url = new URL(route.request().url())
      if (url.origin === origem) return route.continue()
      pedidosExternos.push(url.href)
      return route.abort('blockedbyclient')
    })
    const page = await contexto.newPage()
    page.setDefaultTimeout(5000)
    const erros = []
    page.on('pageerror', erro => erros.push(erro.message))
    page.on('console', mensagem => {
      if (mensagem.type() === 'error') erros.push(mensagem.text())
    })
    try {
      await page.goto(origem + '/?cenario=' + caso.nome)
      await page.getByRole('heading', { name: 'Nova palavra-passe', exact: true }).waitFor()
      await page.locator('#pl-recuperar-password').fill('primeira-palavra-passe-ficticia')
      await page.locator('#pl-recuperar-repeticao').fill('primeira-palavra-passe-ficticia')
      await page.getByRole('button', { name: 'Guardar nova palavra-passe', exact: true }).click()
      await page.waitForFunction(metodo => window.__recuperacaoQA.estado().pedidoPendente === metodo, caso.metodo)

      // Recuperação B da mesma conta enquanto o pedido da recuperação A está pendente.
      await page.evaluate(() => window.__recuperacaoQA.recuperar())
      await duasPinturas(page)
      await page.locator('#pl-recuperar-password').fill(palavraB)
      await page.locator('#pl-recuperar-repeticao').fill(palavraB)
      assert.equal(await page.getByRole('button', { name: 'A guardar…', exact: true }).isDisabled(), true)
      await page.evaluate(() => window.__recuperacaoQA.resolverPedido())
      await duasPinturas(page)
      const estado = await lerEstado(page)
      assert.deepEqual(estado, {
        titulo: 'Nova palavra-passe',
        alertas: [],
        estados: [],
        palavra: palavraB,
        repeticao: palavraB,
        botao: 'Guardar nova palavra-passe',
        botaoAtivo: true,
        geracao: 2,
        consultas: 1,
        alteracoes: caso.alteracoesAntigas,
        pedidoPendente: null,
        marcadorMaisRecenteAtivo: true,
        temMarcador: true,
      }, 'A resposta antiga alterou a recuperação mais recente.')

      // B continua utilizável; só o sucesso de B consome o marcador mais recente.
      await page.getByRole('button', { name: 'Guardar nova palavra-passe', exact: true }).click()
      await page.getByRole('status').filter({ hasText: 'Palavra-passe atualizada.' }).waitFor()
      const concluida = await lerEstado(page)
      assert.equal(concluida.temMarcador, false)
      assert.equal(concluida.alteracoes, caso.alteracoesAntigas + 1)
      assert.equal(concluida.palavra, null)
      assert.deepEqual(erros, [], 'Erros JavaScript ou de consola')
      assert.deepEqual(pedidosExternos, [], 'O teste tentou contactar uma origem externa')
      aprovados += 1
      console.log('APROVADO: recuperação concorrente — ' + caso.nome)
    } catch (erro) {
      console.error('FALHOU: recuperação concorrente — ' + caso.nome)
      console.error(erro)
      console.error('Estado observado:', await lerEstado(page).catch(() => null))
      console.error('Erros de navegador:', erros)
      console.error('Pedidos externos bloqueados:', pedidosExternos)
    } finally {
      await contexto.close()
    }
  }
} finally {
  try {
    await navegador?.close()
  } finally {
    try {
      if (servidor) await new Promise(resolve => servidor.httpServer.close(resolve))
    } finally {
      await rm(temporario, { recursive: true, force: true })
    }
  }
}
assert.equal(aprovados, casos.length, 'Falharam casos de recuperação concorrente.')
console.log('APROVADO: os cinco pedidos antigos preservam a recuperação nova, que consegue concluir.')
