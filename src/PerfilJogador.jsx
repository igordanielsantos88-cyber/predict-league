import EditorC from './EditorC'
import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import IconePainel from './IconePainel'
import { montarPerfil, taxaPerfil, melhorJornadaPerfil, posicaoPerfil, campeoesPerfil } from './perfilJogador.js'
import { validarPerfilCompleto } from './perfilCompleto.js'
import { AvatarPerfil, EditorFotografia, SalaTrofeus, RecordesPerfil, RivalidadePerfil, CarreiraPerfil } from './PerfilExtras'
import './perfilJogador.css'

const formato = new Intl.NumberFormat('pt-PT')
const formatoTaxa = new Intl.NumberFormat('pt-PT',{maximumFractionDigits:1})
const pct = (n,t) => {const v=taxaPerfil(n,t);return v==null?'—':formatoTaxa.format(v)+'%'}
function Numero({valor,rotulo,icone}) {
  return <div className="pl-perfil-numero"><IconePainel nome={icone} tamanho={17}/><strong>{valor}</strong><span>{rotulo}</span></div>
}
function Desempenho({jogador:j}) {
  const categorias=[['Exatos',j.exatos,'exato'],['Só tendência',j.soTendencia,'tendencia'],['Errados',j.errados,'errado']]
  const terminados=j.pontuados+j.semPrognostico
  return <section className="pl-perfil-card">
    <p className="pl-perfil-kicker">Precisão</p><h3>O estilo de jogo</h3>
    <div className="pl-perfil-taxa"><strong>{pct(j.exatos+j.soTendencia,j.pontuados)}</strong><span>Taxa de acerto</span></div>
    {j.pontuados>0?<div className="pl-perfil-distribuicao" aria-hidden="true">{categorias.map(([nome,n,classe])=><span className={classe} key={nome} style={{width:100*n/j.pontuados+'%'}}/>)}</div>:<p className="pl-perfil-nota">Ainda sem prognósticos pontuados.</p>}
    <div className="pl-perfil-legenda">{categorias.map(([nome,n,classe])=><div key={nome}><span className={'pl-perfil-ponto '+classe}/><span>{nome}</span><strong>{formato.format(n)}</strong></div>)}</div>
    <div className="pl-perfil-presenca"><div><span>Participação nos jogos terminados</span><strong>{pct(j.pontuados,terminados)}</strong></div>
      {terminados>0&&<progress aria-label="Participação nos jogos terminados" max={terminados} value={j.pontuados}/>}
      <p className="pl-perfil-nota">{j.pontuados} de {terminados} jogos · {j.semPrognostico} sem prognóstico.</p></div>
  </section>
}
function Evolucao({jornadas}) {
  const disputadas=jornadas.filter(j=>j.terminados>0)
  const recorde=melhorJornadaPerfil(jornadas),maximo=Math.max(1,...disputadas.map(j=>j.pontos))
  return <section className="pl-perfil-card">
    <p className="pl-perfil-kicker">Histórico da época</p><h3>Pontos por jornada</h3>
    {recorde&&<div className="pl-perfil-recorde"><IconePainel nome="liga" tamanho={24}/><div><strong>Melhor jornada concluída</strong><span>{recorde.nome}</span></div><b>{formato.format(recorde.pontos)} <small>pts</small></b></div>}
    {!disputadas.length?<p className="pl-perfil-nota">Ainda não há jornadas com jogos terminados.</p>:<ol className="pl-perfil-rondas">{disputadas.map(j=><li key={j.id}><div><span>{j.nome}</span><small>{j.concluida?'Concluída':j.terminados+'/'+j.jogos+' jogos'}</small></div><div className="pl-perfil-ronda-barra" aria-hidden="true"><span className={j.concluida?'':'parcial'} style={{width:100*j.pontos/maximo+'%'}}/></div><strong>{formato.format(j.pontos)}</strong></li>)}</ol>}
    <p className="pl-perfil-nota">Os pontos incluem jogos bónus. Jornadas em curso apresentam valores parciais.</p>
  </section>
}

export default function PerfilJogador({competicaoId,jogadorInicial=null,abrir}) {
  const [selecao,setSelecao]=useState({jogadorId:jogadorInicial,epocaId:null})
  const [tentativa,setTentativa]=useState(0),[estado,setEstado]=useState(null),[catalogo,setCatalogo]=useState(null)
  const {jogadorId,epocaId}=selecao
  const chave=JSON.stringify([competicaoId,jogadorId,epocaId,tentativa])
  const atual=estado?.chave===chave?estado:null,perfil=atual?.perfil
  const opcoes=catalogo?.competicaoId===competicaoId?catalogo:null
  useEffect(()=>{
    if(!competicaoId)return
    const controller=new AbortController()
    let ativo=true
    async function carregar(){
      try {
        const {data:auth,error:erroAuth}=await supabase.auth.getUser()
        if(!ativo)return
        if(erroAuth||!auth?.user)throw new Error('Inicia sessão para consultar o perfil.')
        const uid=auth.user.id
        const {data,error}=await supabase.rpc('obter_duelo',{p_competition_id:competicaoId,p_opponent_id:jogadorId&&jogadorId!==uid?jogadorId:null,p_season_id:epocaId}).abortSignal(controller.signal)
        if(!ativo)return
        if(error)throw new Error(error.code==='42501'?'Este perfil ou época não está disponível na tua competição.':'Não foi possível carregar o perfil. Tenta novamente.')
        const dados=montarPerfil(data,competicaoId,uid,jogadorId,epocaId)
        setCatalogo({competicaoId,utilizadorId:uid,participantes:dados.participantes,epocas:dados.epocas})
        setEstado({chave,perfil:dados,posicao:null,campeoes:null,extra:null,complementos:true})
        const r=await Promise.allSettled([
          dados.epoca.estado==='active'?supabase.rpc('obter_classificacao',{p_competition_id:competicaoId}).abortSignal(controller.signal):null,
          dados.meu&&!dados.epoca.teste?supabase.rpc('obter_conquistas',{p_competition_id:competicaoId,p_season_id:dados.epoca.id}).abortSignal(controller.signal):null,
          supabase.rpc('obter_perfil_completo',{p_competition_id:competicaoId,p_jogador_id:dados.jogador.id,p_season_id:dados.epoca.id}).abortSignal(controller.signal),
          supabase.rpc('obter_sequencia_atual',{p_competition_id:competicaoId,p_player_id:dados.jogador.id,p_season_id:dados.epoca.id}).abortSignal(controller.signal)
        ])
        if(!ativo)return
        const [ranking,conquistas,completo,sequencia]=r.map(v=>v.status==='fulfilled'&&!v.value?.error?v.value?.data:null)
        let extra=null
        try { if(completo)extra=validarPerfilCompleto(completo,dados) } catch { /* manter o perfil básico sem dados incoerentes */ }
        setEstado({chave,perfil:dados,posicao:posicaoPerfil(ranking,dados.jogador),campeoes:campeoesPerfil(conquistas,dados),extra,sequencia,complementos:false})
      }catch(e){if(ativo)setEstado({chave,erro:e.message||'Não foi possível carregar o perfil.'})}
    }
    void carregar()
    return()=>{ativo=false;controller.abort()}
  },[competicaoId,jogadorId,epocaId,chave])
  const j=perfil?.jogador,carregar=Boolean(competicaoId)&&!atual,extra=atual?.extra
  const arquivo=extra?.carreira.find(e=>e.id===perfil?.epoca.id&&e.fonte==='arquivo'&&j?.pontuados===0)
  const semDetalhe=extra?.carreira.find(e=>e.id===perfil?.epoca.id&&e.fonte==='sem-dados')
  const trocarJogador=id=>setSelecao(s=>({...s,jogadorId:id===opcoes?.utilizadorId?null:id}))
  const trocarEpoca=id=>{setSelecao(s=>({...s,epocaId:id||null}));window.scrollTo(0,0)}
  const atualizarFoto=foto=>setEstado(s=>s?.chave===chave&&s.extra?{...s,extra:{...s.extra,foto}}:s)
  return <div className="pl-perfil" aria-busy={carregar}>
    <header className="pl-perfil-header"><div><p className="pl-perfil-kicker">Predict League · Jogadores</p><h2>Perfil de jogador</h2><p>Descobre o desempenho de cada participante.</p></div><button type="button" className="pl-perfil-botao" disabled={carregar||!competicaoId} onClick={()=>setTentativa(n=>n+1)}><IconePainel nome="atualizar" tamanho={17}/> Atualizar</button></header>
    <button type="button" className="pl-perfil-link" onClick={()=>abrir('liga')}><IconePainel nome="voltar" tamanho={17}/> Voltar à classificação</button>
    {opcoes&&<div className="pl-perfil-controlos"><label htmlFor="pl-perfil-jogador">Jogador<select id="pl-perfil-jogador" aria-label="Jogador" value={jogadorId||opcoes.utilizadorId} onChange={e=>trocarJogador(e.target.value)}>{opcoes.participantes.map((p,i)=><option key={p.id} value={p.id}>{p.nome}{p.id===opcoes.utilizadorId?' (tu)':opcoes.participantes.filter(v=>v.nome===p.nome).length>1?' ('+(i+1)+')':''}</option>)}</select></label>
      <label htmlFor="pl-perfil-epoca">Época<select id="pl-perfil-epoca" aria-label="Época" value={epocaId||''} onChange={e=>trocarEpoca(e.target.value)}><option value="">Época ativa</option>{opcoes.epocas.map(e=><option key={e.id} value={e.id}>{e.nome}{e.teste?' — Teste':''}{e.estado==='completed'?' — Concluída':''}</option>)}</select></label></div>}
    {!competicaoId&&<p role="alert" className="pl-perfil-aviso">Seleciona uma competição.</p>}
    {carregar&&<div className="pl-perfil-card pl-perfil-carregar" role="status">A carregar perfil…</div>}
    {atual?.erro&&<div role="alert" className="pl-perfil-card pl-perfil-aviso"><p>{atual.erro}</p><button className="pl-perfil-botao" type="button" onClick={()=>{setSelecao({jogadorId:null,epocaId:null});setTentativa(n=>n+1)}}>Voltar ao meu perfil</button></div>}
    {perfil&&<>
      {perfil.epoca.teste&&<p className="pl-perfil-aviso">Época de teste — as estatísticas não contam para conquistas oficiais.</p>}
      <section className="pl-perfil-hero" aria-label="Identidade e desempenho do jogador">
        <div className="pl-perfil-identidade"><AvatarPerfil key={extra?.foto||'sem-foto'} foto={extra?.foto} nome={j.nome} meu={perfil.meu}/><div className="pl-perfil-identidade-texto"><p className="pl-perfil-kicker">{perfil.meu?'O meu perfil':'Participante da liga'}</p><h3>{j.nome}</h3><p>{perfil.epoca.nome}</p>{atual.posicao&&<span className="pl-perfil-posicao"><IconePainel nome="liga" tamanho={15}/>{atual.posicao.lugar}.º de {atual.posicao.total} jogadores</span>}{!atual.posicao&&perfil.epoca.estado==='completed'&&extra?.posicaoHistorica&&<span className="pl-perfil-posicao"><IconePainel nome="liga" tamanho={15}/>{extra.posicaoHistorica}.º lugar · {arquivo?'arquivo':'pontos e exatos'}</span>}{!atual.posicao&&perfil.epoca.estado==='active'&&!atual.complementos&&<p className="pl-perfil-nota">Posição indisponível</p>}</div></div>
        {!semDetalhe&&<div className="pl-perfil-numeros"><Numero icone="liga" valor={formato.format(arquivo?.pontos??j.pontos)} rotulo="Pontos"/><Numero icone="prognosticos" valor={arquivo?'—':pct(j.exatos+j.soTendencia,j.pontuados)} rotulo="Taxa de acerto"/><Numero icone="visto" valor={formato.format(arquivo?.exatos??j.exatos)} rotulo="Resultados exatos"/><Numero icone="jornadas" valor={formato.format(arquivo?.pontuados??j.pontuados)} rotulo="Prognósticos pontuados"/></div>}
        {arquivo&&<p className="pl-perfil-arquivo-nota">Classificação final guardada. Sem detalhe jogo a jogo para calcular a taxa de acerto.</p>}
        {semDetalhe&&<p className="pl-perfil-arquivo-nota">{semDetalhe.legado?'Esta época antiga só tem registos por nome no Hall da Fama. Não está associada à conta.':'Ainda não existem jogos terminados ou classificações guardadas para esta época.'}</p>}
        <div className="pl-perfil-acoes">{perfil.meu?<><button className="pl-perfil-botao-destaque" type="button" onClick={()=>abrir('estatisticas')}>As minhas estatísticas <IconePainel nome="avancar" tamanho={17}/></button><button className="pl-perfil-botao" type="button" onClick={()=>abrir('conquistas')}>As minhas conquistas</button></>:<><button className="pl-perfil-botao-destaque" type="button" onClick={()=>abrir('duelo',{jogadorId:j.id,epocaId:perfil.epoca.id})}>Comparar comigo <IconePainel nome="duelo" tamanho={18}/></button><button className="pl-perfil-botao" type="button" onClick={()=>setSelecao(s=>({...s,jogadorId:null}))}>O meu perfil</button></>}</div>
        {perfil.meu&&<EditorC key={j.id} j={j} abrir={abrir} atualizar={()=>setTentativa(n=>n+1)}/>}
        <button className="pl-perfil-botao" onClick={()=>abrir('estatisticas',j.id)}>Afinidades de {j.nome}</button>
        {perfil.meu&&extra&&<EditorFotografia key={competicaoId+':'+j.id} competicaoId={competicaoId} foto={extra.foto} nome={j.nome} atualizar={atualizarFoto}/>}
      </section>
      {!extra&&!atual.complementos&&<p className="pl-perfil-extra-aviso">A fotografia, os recordes completos, a rivalidade e o histórico de carreira ainda não estão disponíveis neste ambiente. Os dados principais continuam acessíveis.</p>}
      <div className="pl-perfil-grid">{!arquivo&&!semDetalhe&&<Desempenho jogador={j}/>}<SalaTrofeus perfil={perfil} extra={extra} campeoes={atual.campeoes} carregar={atual.complementos}/></div>
      {extra&&<div className="pl-perfil-grid"><RecordesPerfil perfil={perfil} extra={extra} sequencia={atual.sequencia}/><RivalidadePerfil perfil={perfil} extra={extra} abrir={abrir} selecionar={trocarJogador}/></div>}
      {!arquivo&&!semDetalhe&&<Evolucao jornadas={perfil.jornadas}/>}
      {extra&&<CarreiraPerfil extra={extra} perfil={perfil} selecionarEpoca={trocarEpoca} abrir={abrir}/>}
      <p className="pl-perfil-nota pl-perfil-rodape">Estatísticas de jogos terminados e classificações guardadas da competição selecionada. Sem emails ou palpites futuros.</p>
    </>}
  </div>
}

