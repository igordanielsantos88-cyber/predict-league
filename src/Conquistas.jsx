import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import IconePainel from './IconePainel'
import './duelosConquistas.css'
import { Distincoes } from './Competitividade'
import { useConsulta } from './useConsultaCompetitiva'


function validarConquistas(dados, competicaoId, utilizadorId, epocaId) {
  const inteiro = n => Number.isSafeInteger(n) && n >= 0
  const epocaValida = e => e && typeof e.id === 'string' && typeof e.nome === 'string' && ['active', 'completed'].includes(e.estado)
  if (!dados || dados.versao !== 1 || dados.competicaoId !== competicaoId || dados.utilizadorId !== utilizadorId ||
    !Array.isArray(dados.epocas) || !dados.epocas.every(epocaValida) ||
    new Set(dados.epocas.map(e => e.id)).size !== dados.epocas.length ||
    !inteiro(dados.exatos) || !inteiro(dados.jogosRegistados) || dados.exatos > dados.jogosRegistados ||
    dados.objetivoEspecialista !== 10 || dados.primeiroPleno !== (dados.exatos >= 1) || dados.especialista !== (dados.exatos >= 10) ||
    !Array.isArray(dados.jornadasCampeao) || !dados.jornadasCampeao.every(j =>
      typeof j.id === 'string' && (j.nome === null || typeof j.nome === 'string') &&
      (j.numero === null || Number.isInteger(j.numero)) && inteiro(j.pontos) && inteiro(j.exatos) && typeof j.partilhada === 'boolean') ||
    new Set(dados.jornadasCampeao.map(j => j.id)).size !== dados.jornadasCampeao.length) {
    throw new Error('A resposta das conquistas não é válida. Tenta atualizar.')
  }
  if (dados.epoca === null) {
    if (epocaId || dados.epocas.length || dados.exatos || dados.jogosRegistados || dados.jornadasCampeao.length) throw new Error('A época recebida não corresponde à seleção.')
  } else if (!epocaValida(dados.epoca) || !dados.epocas.some(e => e.id === dados.epoca.id) || (epocaId && epocaId !== dados.epoca.id)) {
    throw new Error('A época recebida não corresponde à seleção.')
  }
  return dados
}

export default function Conquistas({ competicaoId }) {
  const [selecao, setSelecao] = useState(null)
  const [atualizacao, setAtualizacao] = useState(0)
  const [resposta, setResposta] = useState(null)
  const [catalogo, setCatalogo] = useState(null)
  const epocaId = selecao?.competicaoId === competicaoId ? selecao?.epocaId ?? null : null
  const chave = JSON.stringify([competicaoId, epocaId, atualizacao])
  const atual = resposta?.chave === chave ? resposta : null
  const dados = atual?.dados
  const epocaParaDistincoes = dados?.epoca?.id
  const distincoes = useConsulta('obter_distincoes',
    { p_competition_id: competicaoId, p_season_id: epocaParaDistincoes },
    atualizacao, Boolean(competicaoId && epocaParaDistincoes))
  const marcas = distincoes?.data?.medalhas
  const erro = atual?.erro
  const aCarregar = !!competicaoId && !atual
  const epocas = catalogo?.competicaoId === competicaoId ? catalogo?.epocas ?? [] : []

  useEffect(() => {
    if (!competicaoId) return
    const controller = new AbortController()
    let ativo = true
    async function carregar() {
      try {
        const { data: sessao, error: erroSessao } = await supabase.auth.getUser()
        if (!ativo) return
        if (erroSessao || !sessao?.user) throw new Error('Inicia sessão novamente para consultar as tuas conquistas.')
        const { data, error } = await supabase.rpc('obter_conquistas', {
          p_competition_id: competicaoId, p_season_id: epocaId,
        }).abortSignal(controller.signal)
        if (!ativo) return
        if (error) throw new Error(error.code === '42501'
          ? 'Não tens acesso à competição ou à época selecionada.'
          : 'Não foi possível carregar as conquistas. Tenta novamente.')
        const resultado = validarConquistas(data, competicaoId, sessao.user.id, epocaId)
        setCatalogo({ competicaoId, epocas: resultado.epocas })
        setResposta({ chave, dados: resultado })
      } catch (error) {
        if (ativo) setResposta({ chave, erro: error.message || 'Não foi possível carregar as conquistas.' })
      }
    }
    carregar()
    return () => { ativo = false; controller.abort() }
  }, [competicaoId, epocaId, chave])

  const semEpoca = dados && !dados.epoca
  const cartoes = [
    { nome: 'Primeiro pleno', icone: 'prognosticos', regra: 'Acerta o resultado exato de um jogo nesta época.', obtida: dados?.primeiroPleno,
      detalhe: dados ? `${dados.exatos} ${dados.exatos === 1 ? 'resultado exato' : 'resultados exatos'}` : '' },
    { nome: 'Especialista', icone: 'conquistas', regra: 'Consegue 10 resultados exatos na mesma época.', obtida: dados?.especialista,
      detalhe: dados ? `${Math.min(dados.exatos, 10)} / 10 resultados exatos` : '', progresso: true },
    { nome: 'Campeão da jornada', icone: 'liga', regra: 'Termina uma jornada concluída em primeiro por pontos e depois resultados exatos.', obtida: dados?.jornadasCampeao.length > 0,
      detalhe: dados ? `${dados.jornadasCampeao.length} ${dados.jornadasCampeao.length === 1 ? 'jornada conquistada' : 'jornadas conquistadas'}` : '' },
  ]
  if (marcas) cartoes.push(
    { nome: 'Em forma', icone: 'subir', regra: 'Pontua em cinco jogos consecutivos.', obtida: marcas.sequencia >= 5,
      detalhe: `${Math.min(marcas.sequencia, 5)} / 5 jogos consecutivos` },
    { nome: 'Três plenos', icone: 'prognosticos', regra: 'Acerta três resultados exatos consecutivos.', obtida: marcas.exatos >= 3,
      detalhe: `${Math.min(marcas.exatos, 3)} / 3 exatos consecutivos` },
  )

  return (
    <section className="pl-conquistas" aria-label="As minhas conquistas" aria-busy={aCarregar}>
      <header className="pl-dc-header"><p className="pl-dc-kicker">Sala de troféus</p><h2>As minhas conquistas</h2></header>
      <p>Cada época é um novo desafio. Acompanha as tuas medalhas e o progresso para a próxima conquista.</p>
      <div className="pc-controlos">
        {epocas.length > 0 && <label htmlFor="pc-epoca">Época oficial
          <select id="pc-epoca" value={epocaId ?? ''} onChange={e => setSelecao({ competicaoId, epocaId: e.target.value || null })}>
            <option value="">Automática — oficial ativa ou mais recente</option>
            {epocas.map(e => <option key={e.id} value={e.id}>{e.nome}{e.estado === 'completed' ? ' — concluída' : ''}</option>)}
          </select>
        </label>}
        <button type="button" disabled={aCarregar || !competicaoId} onClick={() => setAtualizacao(n => n + 1)}><IconePainel nome="atualizar" tamanho={17} /> Atualizar</button>
      </div>
      {!competicaoId && <p role="alert" className="pc-erro">É necessário identificar a competição.</p>}
      {aCarregar && <p role="status">A carregar conquistas…</p>}
      {erro && <div role="alert" className="pc-erro"><p>{erro}</p>
        <button type="button" onClick={() => { setSelecao(null); setCatalogo(null); setAtualizacao(n => n + 1) }}>Repor seleção</button>
      </div>}
      {dados && <>
        {semEpoca ? <p className="pc-aviso">Ainda não existe uma época oficial ativa ou concluída nesta competição. As épocas de teste não atribuem conquistas. As medalhas ficam disponíveis quando começar a época oficial.</p>
          : <><h3>{dados.epoca.nome}</h3>
            {dados.jogosRegistados === 0 && <p className="pc-aviso">Esta época ainda não tem jogos registados para calcular conquistas. Os totais históricos do Hall da Fama não são usados nesta secção.</p>}
          </>}
        {!semEpoca && <section className="pc-resumo" aria-label="Progresso das conquistas">
          <div className="pl-dc-card-heading"><div><p className="pl-dc-kicker">Coleção da época</p><h3>Medalhas desbloqueadas</h3></div><span className="pl-dc-icone"><IconePainel nome="conquistas" /></span></div>
          <div className="pc-resumo-numero"><strong>{cartoes.filter(c => c.obtida).length}<small> / {cartoes.length}</small></strong><span>{cartoes.every(c => c.obtida) ? 'Coleção completa' : 'Continua a competir'}</span></div>
          <progress aria-label="Medalhas desbloqueadas" value={cartoes.filter(c => c.obtida).length} max={cartoes.length} />
        </section>}
        <div className="pc-cartoes">
          {cartoes.map(c => <article key={c.nome} className={`pc-cartao${c.obtida ? ' pc-obtida' : ''}`}>
            <div className="pc-medalha"><span className="pc-icone"><IconePainel nome={c.icone} tamanho={34} /></span>{!c.obtida && <span className="pc-cadeado"><IconePainel nome="cadeado" tamanho={15} /></span>}</div>
            <h3>{c.nome}</h3><span className="pc-estado">{semEpoca ? 'A aguardar época oficial' : c.obtida ? 'Conquistada' : 'Por conquistar'}</span>
            <p>{c.regra}</p>
            {!semEpoca && <><strong>{c.detalhe}</strong>
              {c.progresso && <progress aria-label="Progresso para Especialista" value={Math.min(dados.exatos, 10)} max="10" />}</>}
          </article>)}
        </div>
        {dados.jornadasCampeao.length > 0 && <div><h3>As tuas jornadas conquistadas</h3>
          <ul className="pc-lista">{dados.jornadasCampeao.map(j => <li key={j.id}>
            <strong><IconePainel nome="liga" tamanho={18} /> {j.nome || (j.numero === null ? 'Jornada' : `Jornada ${j.numero}`)}</strong>
            <span>{j.pontos} pontos · {j.exatos} resultados exatos{j.partilhada ? ' · Medalha partilhada' : ''}</span>
          </li>)}</ul>
        </div>}
        {dados.epoca && <Distincoes resposta={distincoes} utilizadorId={dados.utilizadorId} />}
      </>}
      <p>Contam apenas épocas oficiais desta competição. Um resultado exato conta uma vez, mesmo num jogo bónus. Em caso de empate nos pontos e nos resultados exatos, a medalha da jornada é partilhada.</p>
      <p>As conquistas são recalculadas ao abrir esta secção ou ao carregar em Atualizar. Uma correção de resultados pode alterar as medalhas atribuídas.</p>
    </section>
  )
}
