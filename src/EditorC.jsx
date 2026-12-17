import { useState } from 'react'
import { supabase } from './supabase'
import { guardar, preferencias, nomeValido } from './preferenciasC'
export default function EditorC({ j, abrir, atualizar }) {
  const [p, set] = useState(() => ({
    tema: 'escuro',
    avatar: '⚽',
    iniciais: '',
    clube: '',
    ...preferencias(j.id),
  }))
  const [nome, mudar] = useState(j.nome),
    [msg, avisar] = useState(''),
    [ocupado, bloquear] = useState(false)
  const campo = (k) => ({
    value: p[k],
    onChange: (e) => set({ ...p, [k]: e.target.value }),
  })
  async function salvar(e) {
    e.preventDefault()
    if (!nomeValido(nome)) return avisar('Usa entre 2 e 32 caracteres válidos.')
    bloquear(true)
    try {
      const { data, error } = await supabase.auth.getUser()
      if (error || data.user?.id !== j.id) throw Error()
      guardar(j.id, p)
      if (nome.trim() !== j.nome) {
        const r = await supabase.rpc('pl_nome_proprio_c', {
          p_nome: nome.trim(),
        })
        if (r.error || r.data !== nome.trim())
          return avisar(
            'Preferências locais guardadas. Não foi possível atualizar o nome.',
          )
        atualizar()
      }
      avisar('Perfil guardado.')
    } catch {
      avisar('Não foi possível guardar. Confirma a sessão e o armazenamento.')
    } finally {
      bloquear(false)
    }
  }
  return (
    <div className="centroC">
      <p>
        {p.avatar} {p.iniciais} · {j.nome} {p.clube}
      </p>
      <details>
        <summary>Editar perfil</summary>
        <form onSubmit={salvar}>
          <label>
            Nome de apresentação
            <input
              value={nome}
              onChange={(e) => mudar(e.target.value)}
              required
              maxLength={32}
            />
          </label>
          <p>Neste dispositivo</p>
          <label>
            Iniciais
            <input {...campo('iniciais')} maxLength={3} />
          </label>
          <label>
            Clube favorito
            <input {...campo('clube')} maxLength={48} />
          </label>
          <label>
            Avatar
            <select {...campo('avatar')}>
              {['⚽', '🏆', '🦅', '🐉', '🦁', '⭐'].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Tema
            <select {...campo('tema')}>
              <option value="escuro">Escuro</option>
              <option value="claro">Claro</option>
            </select>
          </label>
          <button disabled={ocupado}>Guardar</button>{' '}
          <button type="button" onClick={() => abrir('notificacoes')}>
            Notificações
          </button>
        </form>
      </details>
      <div role="status">{msg}</div>
    </div>
  )
}
