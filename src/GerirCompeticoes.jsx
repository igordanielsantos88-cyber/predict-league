
import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export default function GerirCompeticoes() {
  const [competicoes, setCompeticoes] = useState([])
  const [epocas, setEpocas] = useState([])
  const [nomeEpoca, setNomeEpoca] = useState({})
const [aCriarEpoca, setACriarEpoca] = useState(null)
  const [nome, setNome] = useState('')
  const [descricao, setDescricao] = useState('')
  const [carregar, setCarregar] = useState(true)
  const [guardar, setGuardar] = useState(false)
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')

  async function carregarCompeticoes() {
    setCarregar(true)
    setErro('')

    const { data, error } = await supabase
      .from('competitions')
      .select('id,name,description,active,created_at')
      .order('created_at', { ascending: false })

    if (error) {
      setErro(error.message)
    } else {
      setCompeticoes(data || [])
    }
const { data: dadosEpocas, error: erroEpocas } = await supabase
  .from('seasons')
  .select('id,competition_id,name,status,start_date,end_date')
  .order('created_at', { ascending: false })

if (erroEpocas) {
  setErro(erroEpocas.message)
} else {
  setEpocas(dadosEpocas || [])
}
    setCarregar(false)
  }

  useEffect(() => {
    carregarCompeticoes()
  }, [])

  async function criarCompeticao(evento) {
    evento.preventDefault()

    if (!nome.trim()) return

    setGuardar(true)
    setErro('')
    setMensagem('')

    try {
      const { data: { user }, error: erroUser } =
        await supabase.auth.getUser()

      if (erroUser || !user) {
        throw new Error('Sessão inválida.')
      }

      const { error } = await supabase
        .from('competitions')
        .insert({
          name: nome.trim(),
          description: descricao.trim(),
          created_by: user.id,
          active: false
        })

      if (error) throw error

      setNome('')
      setDescricao('')
      setMensagem('Competição criada com sucesso!')
      await carregarCompeticoes()
    } catch (error) {
      setErro(error.message)
    } finally {
      setGuardar(false)
    }
  }
async function criarEpoca(competicaoId) {
  const nome = (nomeEpoca[competicaoId] || '').trim()

  if (!nome) return

  setACriarEpoca(competicaoId)
  setErro('')
  setMensagem('')

  try {
    const { error } = await supabase
      .from('seasons')
      .insert({
        competition_id: competicaoId,
        name: nome,
        status: 'planned'
      })

    if (error) throw error

    setNomeEpoca(anterior => ({
      ...anterior,
      [competicaoId]: ''
    }))

    await carregarCompeticoes()
    setMensagem('Época criada com sucesso!')
  } catch (error) {
    setErro(error.message)
  } finally {
    setACriarEpoca(null)
  }
}
  return (
    <div className="pl-admin-competicoes">
      <p className="pl-admin-kicker">Estrutura da liga</p><h2>Competições e épocas</h2>
      <p className="pl-admin-nota">Cria e consulta as competições e as respetivas épocas.</p>
      <section className="pl-admin-painel">
        <h3>Nova competição</h3>
        <form className="pl-admin-form" onSubmit={criarCompeticao}>
          <label>Nome da competição<input type="text" value={nome} onChange={e => setNome(e.target.value)} required maxLength={100} /></label>
          <label>Descrição (opcional)<textarea value={descricao} onChange={e => setDescricao(e.target.value)} rows={3} /></label>
          <button type="submit" className="pl-gold-button" disabled={guardar}>{guardar ? 'A criar…' : '+ Criar competição'}</button>
        </form>
      </section>
      {erro && <p className="pl-admin-erro" role="alert">{erro}</p>}
      {mensagem && <p className="pl-admin-sucesso" role="status">{mensagem}</p>}
      <h3>Competições existentes</h3>
      {carregar ? <p role="status">A carregar competições…</p> : competicoes.length === 0 ? <p>Ainda não existem competições.</p> : (
        <div className="pl-admin-lista-competicoes">
          {competicoes.map(competicao => (
            <article key={competicao.id} className="pl-admin-painel">
              <div className="pl-admin-competicao-topo"><h3>{competicao.name}</h3><span className={`pl-admin-estado ${competicao.active ? 'ok' : ''}`}>{competicao.active ? 'Ativa' : 'Inativa'}</span></div>
              <p className="pl-admin-nota">{competicao.description || 'Sem descrição'}</p>
              <h4>Épocas</h4>
              <ul className="pl-admin-epocas">
                {epocas.filter(epoca => epoca.competition_id === competicao.id).map(epoca => (
                  <li key={epoca.id}><span>{epoca.name}</span><span className={`pl-admin-estado ${epoca.status === 'active' ? 'ok' : ''}`}>{({ active: 'Ativa', planned: 'Planeada', completed: 'Concluída' })[epoca.status] || epoca.status}</span></li>
                ))}
              </ul>
              <div className="pl-admin-form pl-admin-form-inline">
                <label>Nova época<input type="text" placeholder="Ex.: 2027/28" value={nomeEpoca[competicao.id] || ''} onChange={e => setNomeEpoca(anterior => ({ ...anterior, [competicao.id]: e.target.value }))} maxLength={50} /></label>
                <button type="button" className="pl-gold-button" onClick={() => criarEpoca(competicao.id)} disabled={aCriarEpoca === competicao.id}>{aCriarEpoca === competicao.id ? 'A criar…' : '+ Criar época'}</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}
