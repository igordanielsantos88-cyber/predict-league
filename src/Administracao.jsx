import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import IconePainel from './IconePainel'
import './administracao.css'

export const secoesAdministrativas = ['competicoes', 'jornadas', 'participantes', 'diagnostico-push']

const hora = new Intl.DateTimeFormat('pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Lisbon' })

async function contar(consulta) {
  const { count, error } = await consulta
  if (error || !Number.isSafeInteger(count) || count < 0) throw new Error('Contagem indisponível.')
  return count
}

async function lerEpoca(competicaoId, signal) {
  if (!competicaoId) return null
  const { data, error } = await supabase.from('seasons').select('id,name')
    .eq('competition_id', competicaoId).eq('status', 'active').limit(2).abortSignal(signal)
  if (error || data?.length !== 1) throw new Error('Não existe uma única época ativa.')
  return data[0]
}

async function contarJogosPorFechar(epoca, signal) {
  if (!epoca) return null
  // Repete o critério usado na vista Jornadas; exclui jogos sem jornada da época.
  const { data: jornadas, count, error } = await supabase.from('jornadas')
    .select('id', { count: 'exact' }).eq('season_id', epoca.id).abortSignal(signal)
  if (error || !Array.isArray(jornadas) || count !== jornadas.length) throw new Error('Não foi possível verificar todas as jornadas.')
  if (!jornadas.length) return 0
  const agora = new Date().toISOString()
  const ids = jornadas.map(j => j.id)
  let total = 0
  for (let i = 0; i < ids.length; i += 100) {
    const grupo = ids.slice(i, i + 100)
    const consulta = () => supabase.from('matches').select('id', { count: 'exact', head: true })
      .eq('season_id', epoca.id).in('jornada_id', grupo).lte('kickoff', agora)
    const [agendados, incompletos] = await Promise.all([
      contar(consulta().eq('status', 'scheduled').abortSignal(signal)),
      contar(consulta().eq('status', 'finished').or('home_score.is.null,away_score.is.null').abortSignal(signal)),
    ])
    total += agendados + incompletos
  }
  return total
}

async function lerPush(signal) {
  const { data, error } = await supabase.rpc('obter_diagnostico_push').abortSignal(signal)
  const { failed, uncertain } = data?.contagens || {}
  if (error || failed == null || uncertain == null || !Number.isSafeInteger(Number(failed)) ||
    !Number.isSafeInteger(Number(uncertain)) || Number(failed) < 0 || Number(uncertain) < 0) {
    throw new Error('Diagnóstico indisponível.')
  }
  return { falhas: Number(failed), incertos: Number(uncertain), ativo: data.envioAtivo === true, soAdministradores: data.soAdministradores === true }
}

function resultado(promessa) {
  return promessa.status === 'fulfilled' ? promessa.value : null
}

export function AtalhoAdministracao({ abrir }) {
  return (
    <button type="button" className="pl-admin-atalho" onClick={() => abrir('administracao')}>
      <span className="pl-admin-icone"><IconePainel nome="administracao" tamanho={24} /></span>
      <span className="pl-admin-atalho-texto"><strong>Centro de gestão</strong><small>Área reservada à administração</small></span>
      <IconePainel nome="avancar" tamanho={20} />
    </button>
  )
}

export default function Administracao({ competicaoId, abrir, estaDisponivel }) {
  const [pedido, setPedido] = useState(0)
  const [estado, setEstado] = useState(null)
  const chave = JSON.stringify([competicaoId, pedido])

  useEffect(() => {
    const controller = new AbortController()
    const signal = controller.signal
    async function carregar() {
      const epoca = lerEpoca(competicaoId, signal)
      const [pendentes, infoEpoca, jogos, push] = await Promise.allSettled([
        contar(supabase.from('profiles').select('id', { count: 'exact', head: true })
          .eq('role', 'participant').eq('approval_status', 'pending').abortSignal(signal)),
        epoca,
        epoca.then(e => contarJogosPorFechar(e, signal)),
        lerPush(signal),
      ])
      if (!signal.aborted) setEstado({
        chave, pendentes: resultado(pendentes), epoca: resultado(infoEpoca),
        jogos: resultado(jogos), push: resultado(push), atualizadoEm: new Date(),
      })
    }
    void carregar()
    return () => controller.abort()
  }, [competicaoId, chave])

  const dados = estado?.chave === chave ? estado : null
  const aCarregar = !dados
  const metricas = [
    { id: 'participantes', icone: 'participantes', titulo: 'Pedidos de aprovação', valor: dados?.pendentes,
      descricao: 'Novos pedidos globais de participação', acao: 'Gerir participantes' },
    { id: 'jornadas-por-fechar', icone: 'jornadas', titulo: 'Jogos por fechar', valor: dados?.jogos,
      descricao: 'Jogos da época ativa cujo prazo já terminou e que aguardam fecho', acao: 'Rever jogos' },
    { id: 'diagnostico-push', icone: 'diagnostico-push', titulo: 'Falhas e envios incertos', valor: dados?.push ? dados.push.falhas + dados.push.incertos : null,
      descricao: 'Avisos push nos últimos 7 dias', acao: 'Consultar diagnóstico' },
  ]
  const ferramentas = [
    ['competicoes', 'Competições e épocas', 'Criar competições, consultar épocas e o estado de cada competição.'],
    ['jornadas', 'Jornadas e jogos', 'Calendário, importação, resultados, jogos bónus e pendências.'],
    ['participantes', 'Participantes', 'Pedidos de aprovação e jogadores inscritos.'],
    ['diagnostico-push', 'Diagnóstico push', 'Acompanhar a fila de envio e os motivos das falhas.'],
  ]
  return (
    <main className="pl-admin" aria-busy={aCarregar}>
      <header className="pl-admin-header">
        <div><p className="pl-admin-kicker">Administração</p><h1>Centro de gestão</h1><p>Organiza a competição e acompanha o que precisa de atenção.</p></div>
        <button type="button" className="pl-refresh" disabled={aCarregar} onClick={() => setPedido(n => n + 1)}><IconePainel nome="atualizar" tamanho={18} /> Atualizar</button>
      </header>
      <div className="pl-admin-contexto">
        <span><IconePainel nome="liga" tamanho={18} /> {aCarregar ? 'A consultar época…' : dados.epoca?.name || 'Sem época ativa identificada'}</span>
        <small>{aCarregar ? 'A carregar indicadores' : `Atualizado às ${hora.format(dados.atualizadoEm)}`}</small>
      </div>
      <section aria-labelledby="pl-admin-prioridades">
        <h2 id="pl-admin-prioridades">Por tratar</h2>
        <div className="pl-admin-metricas">
          {metricas.map(m => <article key={m.id} className="pl-admin-metrica">
            <div className="pl-admin-metrica-topo"><span className="pl-admin-icone"><IconePainel nome={m.icone} /></span><span className={`pl-admin-estado ${m.valor > 0 ? 'atencao' : m.valor === 0 ? 'ok' : ''}`}>{aCarregar ? 'A consultar' : m.valor == null ? 'Indisponível' : m.valor === 0 ? 'Sem pendências' : 'Por rever'}</span></div>
            <strong className="pl-admin-valor">{aCarregar ? '…' : m.valor ?? '—'}</strong>
            <h3>{m.titulo}</h3><p>{m.descricao}</p>
            <button type="button" className="pl-admin-link" disabled={!estaDisponivel(m.id)} onClick={() => abrir(m.id)}>{m.acao}<IconePainel nome="avancar" tamanho={17} /></button>
          </article>)}
        </div>
      </section>
      {dados?.push && <p className="pl-admin-nota">Envio automático: {dados.push.ativo ? dados.push.soAdministradores ? 'ativo só para administradores' : 'ativo para participantes elegíveis' : 'desligado'}. A aceitação pelo fornecedor não confirma a entrega no dispositivo.</p>}
      <section className="pl-admin-ferramentas" aria-labelledby="pl-admin-ferramentas">
        <h2 id="pl-admin-ferramentas">Ferramentas de gestão</h2>
        <div>{ferramentas.map(([id, titulo, descricao]) => <button key={id} type="button" className="pl-admin-ferramenta" disabled={!estaDisponivel(id)} onClick={() => abrir(id)}>
          <span className="pl-admin-icone"><IconePainel nome={id} tamanho={24} /></span><span><strong>{titulo}</strong><small>{descricao}</small></span><IconePainel nome="avancar" tamanho={18} />
        </button>)}</div>
      </section>
      <button type="button" className="pl-back" onClick={() => abrir('inicio')}><IconePainel nome="voltar" tamanho={18} /> Voltar à minha liga</button>
    </main>
  )
}
