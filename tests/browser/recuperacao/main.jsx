import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import RecuperacaoAcesso from 'app-recuperacao'
import { prepararRecuperacaoInicial, comandos } from './auth-controlado.mjs'

// Instrumentação exclusiva da fixture. O componente real é importado intacto.
window.__recuperacaoQA = comandos
prepararRecuperacaoInicial()
createRoot(document.getElementById('root')).render(
  <StrictMode><RecuperacaoAcesso confirmar /></StrictMode>,
)
