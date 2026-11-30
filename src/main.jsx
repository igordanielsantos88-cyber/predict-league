import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import RecuperacaoAcesso from './RecuperacaoAcesso.jsx'

const url = new URL(window.location.href)
const acaoRecuperacao = url.searchParams.get('recuperar')
const confirmarRecuperacao = acaoRecuperacao === 'confirmar' ||
  new URLSearchParams(url.hash.slice(1)).get('type') === 'recovery'
const recuperar = confirmarRecuperacao || acaoRecuperacao === 'pedido'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {recuperar ? <RecuperacaoAcesso confirmar={confirmarRecuperacao} /> : <App />}
  </StrictMode>,
)
