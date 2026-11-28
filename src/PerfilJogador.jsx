import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import IconePainel from './IconePainel'
import { montarPerfil, taxaPerfil, melhorJornadaPerfil, posicaoPerfil, campeoesPerfil, iniciaisPerfil } from './perfilJogador.js'
import './perfilJogador.css'

const formato = new Intl.NumberFormat('pt-PT')
const formatoTaxa = new Intl.NumberFormat('pt-PT',{maximumFractionDigits:1})
const pct = (n,t) => {const v=taxaPerfil(n,t);return v==null?'—':formatoTaxa.format(v)+'%'}
function Numero({valor,rotulo,icone}) {
  return <div className="pl-perfil-numero"><IconePainel nome={icone} tamanho={17}/><strong>{valor}</strong><span>{rotulo}</span></div>
}
function Medalha({nome,icone,obtida,detalhe}) {
  return <div className={'pl-perfil-medalha'+(obtida?' obtida':'')}>
    <span className="pl-perfil-medalha-icone"><IconePainel nome={icone} tamanho={23}/></span>
    <div><h4>{nome}</h4><p>{detalhe}</p></div><span className="pl-perfil-medalha-estado" aria-label={obtida?'Conquistada':'Por conquistar'}><IconePainel nome={obtida?'visto':'cadeado'} tamanho={17}/></span>
  </div>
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
        setEstado({chave,perfil:dados,posicao:null,campeoes:null,complementos:true})
        const r=await Promise.allSettled([
          dados.epoca.estado==='active'?supabase.rpc('obter_classificacao',{p_competition_id:competicaoId}).abortSignal(controller.signal):null,
          dados.meu&&!dados.epoca.teste?supabase.rpc('obter_conquistas',{p_competition_id:competicaoId,p_season_id:dados.epoca.id}).abortSignal(controller.signal):null
        ])
        if(!ativo)return
        const [ranking,conquistas]=r.map(v=>v.status==='fulfilled'&&!v.value?.error?v.value?.data:null)
        setEstado({chave,perfil:dados,posicao:posicaoPerfil(ranking,dados.jogador),campeoes:campeoesPerfil(conquistas,dados),complementos:false})
      }catch(e){if(ativo)setEstado({chave,erro:e.message||'Não foi possível carregar o perfil.'})}
    }
    void carregar()
    return()=>{ativo=false;controller.abort()}
  },[competicaoId,jogadorId,epocaId,chave])
  const j=perfil?.jogador,carregar=Boolean(competicaoId)&&!atual
  return <div className="pl-perfil" aria-busy={carregar}>
    <header className="pl-perfil-header"><div><p className="pl-perfil-kicker">Predict League · Jogadores</p><h2>Perfil de jogador</h2><p>Descobre o desempenho de cada participante.</p></div><button type="button" className="pl-perfil-botao" disabled={carregar||!competicaoId} onClick={()=>setTentativa(n=>n+1)}><IconePainel nome="atualizar" tamanho={17}/> Atualizar</button></header>
    <button type="button" className="pl-perfil-link" onClick={()=>abrir('liga')}><IconePainel nome="voltar" tamanho={17}/> Voltar à classificação</button>
    {opcoes&&<div className="pl-perfil-controlos"><label>Jogador<select value={jogadorId||opcoes.utilizadorId} onChange={e=>setSelecao(s=>({...s,jogadorId:e.target.value===opcoes.utilizadorId?null:e.target.value}))}>{opcoes.participantes.map((p,i)=><option key={p.id} value={p.id}>{p.nome}{p.id===opcoes.utilizadorId?' (tu)':opcoes.participantes.filter(v=>v.nome===p.nome).length>1?' ('+(i+1)+')':''}</option>)}</select></label>
      <label>Época<select value={epocaId||''} onChange={e=>setSelecao(s=>({...s,epocaId:e.target.value||null}))}><option value="">Época ativa</option>{opcoes.epocas.map(e=><option key={e.id} value={e.id}>{e.nome}{e.teste?' — Teste':''}{e.estado==='completed'?' — Concluída':''}</option>)}</select></label></div>}
    {!competicaoId&&<p role="alert" className="pl-perfil-aviso">Seleciona uma competição.</p>}
    {carregar&&<div className="pl-perfil-card pl-perfil-carregar" role="status">A carregar perfil…</div>}
    {atual?.erro&&<div role="alert" className="pl-perfil-card pl-perfil-aviso"><p>{atual.erro}</p><button className="pl-perfil-botao" type="button" onClick={()=>{setSelecao({jogadorId:null,epocaId:null});setTentativa(n=>n+1)}}>Voltar ao meu perfil</button></div>}
    {perfil&&<>
      {perfil.epoca.teste&&<p className="pl-perfil-aviso">Época de teste — as estatísticas não contam para conquistas oficiais.</p>}
      <section className="pl-perfil-hero" aria-label="Identidade e desempenho do jogador">
        <div className="pl-perfil-identidade"><div className={'pl-perfil-avatar'+(perfil.meu?' meu':'')} aria-hidden="true">{iniciaisPerfil(j.nome)}</div><div className="pl-perfil-identidade-texto"><p className="pl-perfil-kicker">{perfil.meu?'O meu perfil':'Participante da liga'}</p><h3>{j.nome}</h3><p>{perfil.epoca.nome}</p>{atual.posicao&&<span className="pl-perfil-posicao"><IconePainel nome="liga" tamanho={15}/>{atual.posicao.lugar}.º de {atual.posicao.total} jogadores</span>}{!atual.posicao&&perfil.epoca.estado==='active'&&!atual.complementos&&<p className="pl-perfil-nota">Posição indisponível</p>}</div></div>
        <div className="pl-perfil-numeros"><Numero icone="liga" valor={formato.format(j.pontos)} rotulo="Pontos"/><Numero icone="prognosticos" valor={pct(j.exatos+j.soTendencia,j.pontuados)} rotulo="Taxa de acerto"/><Numero icone="visto" valor={formato.format(j.exatos)} rotulo="Resultados exatos"/><Numero icone="jornadas" valor={formato.format(j.pontuados)} rotulo="Prognósticos pontuados"/></div>
        <div className="pl-perfil-acoes">{perfil.meu?<><button className="pl-perfil-botao-destaque" type="button" onClick={()=>abrir('estatisticas')}>As minhas estatísticas <IconePainel nome="avancar" tamanho={17}/></button><button className="pl-perfil-botao" type="button" onClick={()=>abrir('conquistas')}>As minhas conquistas</button></>:<><button className="pl-perfil-botao-destaque" type="button" onClick={()=>abrir('duelo',j.id)}>Comparar comigo <IconePainel nome="duelo" tamanho={18}/></button><button className="pl-perfil-botao" type="button" onClick={()=>setSelecao(s=>({...s,jogadorId:null}))}>O meu perfil</button></>}</div>
      </section>
      <div className="pl-perfil-grid"><Desempenho jogador={j}/><section className="pl-perfil-card"><p className="pl-perfil-kicker">Sala de troféus</p><h3>Conquistas</h3>{perfil.epoca.teste?<p className="pl-perfil-nota">As medalhas só são atribuídas em épocas oficiais.</p>:<><div className="pl-perfil-medalhas"><Medalha nome="Primeiro pleno" icone="prognosticos" obtida={j.exatos>=1} detalhe={j.exatos>=1?'Primeiro resultado exato conquistado':'Acertar um resultado exato'}/><Medalha nome="Especialista" icone="conquistas" obtida={j.exatos>=10} detalhe={Math.min(j.exatos,10)+' de 10 resultados exatos'}/>{perfil.meu&&atual.campeoes!=null&&<Medalha nome="Campeão da jornada" icone="liga" obtida={atual.campeoes>0} detalhe={atual.campeoes+(atual.campeoes===1?' jornada conquistada':' jornadas conquistadas')}/>}</div>{perfil.meu&&atual.campeoes==null&&<p className="pl-perfil-nota">{atual.complementos?'A consultar jornadas conquistadas…':'Jornadas conquistadas indisponíveis nesta consulta.'}</p>}{!perfil.meu&&<p className="pl-perfil-nota">Medalhas por resultados exatos. O histórico completo de troféus dos outros jogadores ainda não está disponível.</p>}</>}</section></div>
      <Evolucao jornadas={perfil.jornadas}/>
      <p className="pl-perfil-nota pl-perfil-rodape">Estatísticas de jogos terminados da competição selecionada. Sem emails, dados privados ou palpites futuros.</p>
    </>}
  </div>
}
