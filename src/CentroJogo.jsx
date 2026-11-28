import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import IconePainel from './IconePainel'
import { jogoRevelavel, montarCentroJogo, mesmoJogo, mesmoAgregado, simularResultado, destaquesResultado } from './centroJogo.js'
import { iniciaisPerfil } from './perfilJogador.js'
import './centroJogo.css'

const fmt = new Intl.NumberFormat('pt-PT')
const pct = new Intl.NumberFormat('pt-PT',{style:'percent',maximumFractionDigits:1})
const campos = 'id,competition_id,season_id,status,kickoff,home_score,away_score,is_bonus,home_team,away_team'
const ler = ({data,error}) => {if(error)throw new Error('Não foi possível consultar os dados do jogo.');return data}
const marcador = p => p.casa+' – '+p.fora
const sinal = n => n>0?'+'+fmt.format(n):fmt.format(n)
const tituloTendencia = (p,j) => p.casa>p.fora?j.home_team:p.casa<p.fora?j.away_team:'Empate'

async function carregarCentro(competicaoId,jogoId,signal) {
  const match=()=>supabase.from('matches').select(campos).eq('id',jogoId).eq('competition_id',competicaoId).single().abortSignal(signal)
  const agregado=()=>supabase.rpc('obter_palpite_da_liga',{p_match_id:jogoId}).abortSignal(signal)
  const jogo=ler(await match())
  if(jogo.id!==jogoId||jogo.competition_id!==competicaoId||!jogoRevelavel(jogo))return {bloqueado:true}
  // Antes de pedir qualquer prognóstico de terceiros, obter a confirmação
  // do servidor de que o prazo terminou e que o membro tem acesso.
  const resumo=ler(await agregado())
  if(resumo===null)return {bloqueado:true}
  const [auth,epoca,ranking,previsoes]=await Promise.all([
    supabase.auth.getUser(),
    supabase.from('seasons').select('id').eq('competition_id',competicaoId).eq('status','active').single().abortSignal(signal),
    supabase.rpc('obter_classificacao',{p_competition_id:competicaoId}).abortSignal(signal),
    supabase.from('predictions').select('user_id,home_goals,away_goals').eq('match_id',jogoId).abortSignal(signal),
  ])
  const uid=ler(auth)?.user?.id
  if(!uid||ler(epoca)?.id!==jogo.season_id)throw new Error('Este jogo já não pertence à época ativa.')
  const [atual,confirmacao]=await Promise.all([match(),agregado()])
  const novo=ler(atual),novoResumo=ler(confirmacao)
  if(!jogoRevelavel(novo)||novoResumo===null)return {bloqueado:true}
  if(!mesmoJogo(jogo,novo)||!mesmoAgregado(resumo,novoResumo))throw new Error('O jogo foi atualizado. Volta a consultar.')
  return {centro:montarCentroJogo(novo,ler(ranking),ler(previsoes),novoResumo,uid)}
}

function Identidade({p}) {
  return <span className="pl-cj-identidade"><span className={'pl-cj-avatar'+(p.meu?' meu':'')} aria-hidden="true">{iniciaisPerfil(p.nome)}</span><span>{p.nome}{p.meu&&<small>Tu</small>}</span></span>
}
function Consenso({centro}) {
  const {jogo,resumo:r}=centro
  const grupos=[[jogo.home_team,r.casa,'casa'],['Empate',r.empate,'empate'],[jogo.away_team,r.fora,'fora']]
  return <section className="pl-cj-card">
    <div className="pl-cj-card-top"><div><p className="pl-cj-kicker">Opinião da comunidade</p><h4>O palpite da liga</h4></div><strong>{r.total}<small> prognósticos</small></strong></div>
    {r.total===0?<p className="pl-cj-nota">Ainda não existem prognósticos para este jogo.</p>:<>
      <div className="pl-cj-consenso" aria-hidden="true">{grupos.map(([nome,n,classe])=><span key={classe} className={classe} style={{width:100*n/r.total+'%'}}/>)}</div>
      <div className="pl-cj-distribuicao">{grupos.map(([nome,n,classe])=><div key={classe}><span className={'pl-cj-ponto '+classe}/><span>{nome}</span><b>{pct.format(n/r.total)}</b><small>{n} {n===1?'palpite':'palpites'}</small></div>)}</div>
      <div className="pl-cj-popular"><IconePainel nome="prognosticos" tamanho={22}/><div><span>{r.populares.length===1?'Marcador mais escolhido':'Marcadores mais escolhidos'}</span><strong>{r.populares.map(marcador).join(' · ')}</strong><small>{r.populares[0]?.votos} {r.populares[0]?.votos===1?'palpite':'palpites'} por marcador</small></div></div>
      <p className="pl-cj-nota">Percentagens dos prognósticos registados, não probabilidades do resultado real.</p>
    </>}
  </section>
}
function Comparacao({centro}) {
  const [filtro,setFiltro]=useState('todos')
  const grupos=[['todos','Todos'],['casa',centro.jogo.home_team],['empate','Empate'],['fora',centro.jogo.away_team]]
  const visiveis=centro.palpites.filter(p=>filtro==='todos'||(filtro==='casa'?p.casa>p.fora:filtro==='fora'?p.casa<p.fora:p.casa===p.fora))
    .sort((a,b)=>Number(b.meu)-Number(a.meu)||(b.atual?.pontos||0)-(a.atual?.pontos||0)||a.casa-b.casa||a.fora-b.fora)
  return <section className="pl-cj-card">
    <div className="pl-cj-card-top"><div><p className="pl-cj-kicker">Frente a frente</p><h4>Prognósticos dos jogadores</h4></div><span className="pl-cj-selo"><IconePainel nome="cadeado" tamanho={15}/> Fechados</span></div>
    <div className="pl-cj-filtros" role="group" aria-label="Filtrar prognósticos">{grupos.map(([v,nome])=><button type="button" className={filtro===v?'ativo':''} key={v} onClick={()=>setFiltro(v)} aria-pressed={filtro===v}>{nome}</button>)}</div>
    {!visiveis.length?<p className="pl-cj-nota">Não há prognósticos neste grupo.</p>:<div className="pl-cj-lista">{visiveis.map(p=><div className={'pl-cj-palpite'+(p.meu?' meu':'')} key={p.id}><Identidade p={p}/><div className="pl-cj-palpite-score"><strong>{marcador(p)}</strong><small>{tituloTendencia(p,centro.jogo)}</small></div>{p.atual&&<span className={'pl-cj-acerto '+(p.atual.exato?'exato':p.atual.tendencia?'tendencia':'falha')}><b>+{p.atual.pontos} pts</b><small>{p.atual.exato?'Exato':p.atual.tendencia?'Tendência':'Sem acerto'}</small></span>}</div>)}</div>}
    <p className="pl-cj-nota">{centro.resumo.total} de {centro.jogadores.length} participantes aprovados registaram prognósticos.</p>
  </section>
}
function Campo({nome,valor,onChange}) {
  return <label className="pl-cj-campo"><span>{nome}</span><input aria-label={'Simular golos de '+nome} type="number" inputMode="numeric" min="0" max="99" step="1" value={valor} onChange={e=>onChange(e.target.value)}/></label>
}
function Impacto({centro}) {
  const j=centro.jogo
  const [casa,setCasa]=useState(String(centro.terminado?j.home_score:1))
  const [fora,setFora]=useState(String(centro.terminado?j.away_score:0))
  const resultado=casa.trim()!==''&&fora.trim()!==''?simularResultado(centro,Number(casa),Number(fora)):null
  const meu=resultado?.depois.find(p=>p.meu)
  const alternativas=[['Casa',1,0],['Empate',0,0],['Fora',0,1]]
  return <section className="pl-cj-card">
    <div className="pl-cj-card-top"><div><p className="pl-cj-kicker">E se o jogo acabasse assim?</p><h4>Simulador de classificação</h4></div><span className="pl-cj-selo">Simulação</span></div>
    {centro.terminado&&<p className="pl-cj-nota">Compara um resultado alternativo com o resultado oficial. Os pontos já atribuídos a este jogo são substituídos, não somados novamente.</p>}
    <div className="pl-cj-marcador"><Campo nome={j.home_team} valor={casa} onChange={setCasa}/><b>–</b><Campo nome={j.away_team} valor={fora} onChange={setFora}/></div>
    <div className="pl-cj-filtros" role="group" aria-label="Cenários rápidos">{alternativas.map(([nome,c,f])=><button type="button" key={nome} onClick={()=>{setCasa(String(c));setFora(String(f))}}>{nome} {c}–{f}</button>)}{centro.terminado&&<button type="button" onClick={()=>{setCasa(String(j.home_score));setFora(String(j.away_score))}}>Resultado oficial</button>}</div>
    {!resultado?<p className="pl-cj-nota" role="alert">Introduz um marcador inteiro entre 0 e 99 golos.</p>:<>
      {meu&&<div className="pl-cj-impacto-meu"><div><span>Os teus pontos neste cenário</span><strong>{fmt.format(meu.pontosJogo)} <small>pts no jogo</small></strong></div><div><span>Posição simulada</span><strong>{meu.lugar}.º{meu.empate?' (emp.)':''} <small>{meu.antes===meu.lugar?'sem alteração':meu.antes>meu.lugar?'↑ '+(meu.antes-meu.lugar):'↓ '+(meu.lugar-meu.antes)}</small></strong></div></div>}
      <p className="pl-cj-nota">{resultado.exatos} exatos · {resultado.tendencias} só tendência · {j.is_bonus?'Jogo bónus: 6/2/0':'Pontuação: 3/1/0'}</p>
      <div className="pl-cj-ranking"><div className="pl-cj-ranking-top"><span>Lugar</span><span>Jogador</span><span>Total</span><span>Variação</span></div>{resultado.depois.map(p=><div key={p.id} className={'pl-cj-rank-row'+(p.meu?' meu':'')}><span><b>{p.lugar}.º</b>{p.empate&&<small>Emp.</small>}</span><Identidade p={p}/><strong>{fmt.format(p.pontos)}</strong><span className={p.variacao>0?'positivo':p.variacao<0?'negativo':''}><b>{sinal(p.variacao)} pts</b><small>{p.antes===p.lugar?'—':p.antes>p.lugar?'↑ '+(p.antes-p.lugar):'↓ '+(p.lugar-p.antes)}</small></span></div>)}</div>
    </>}
    <p className="pl-cj-nota">Projeção a partir da classificação consultada. Empates em pontos e resultados exatos partilham a posição nesta simulação. Não altera resultados, prognósticos ou a classificação real.</p>
  </section>
}
function Destaques({centro}) {
  const d=destaquesResultado(centro)
  return <section className="pl-cj-card">
    <p className="pl-cj-kicker">Depois do apito final</p><h4>Destaques do jogo</h4>
    {!d?<p className="pl-cj-nota">Os destaques estarão disponíveis quando existir um resultado oficial.</p>:<>
      <div className="pl-cj-destaques">{[['Resultados exatos',d.exatos.length,'exato'],['Só tendência',d.tendencias.length,'tendencia'],['Sem acerto',d.errados,'falha'],['Pontos distribuídos',d.pontosDistribuidos,'total']].map(([nome,n,classe])=><div key={classe} className={classe}><strong>{fmt.format(n)}</strong><span>{nome}</span></div>)}</div>
      {d.melhores.length>0?<><div className="pl-cj-melhores-titulo"><IconePainel nome="liga" tamanho={24}/><div><strong>{d.melhores.length===1?'MVP do jogo':'Melhores do jogo'}</strong><p>{d.maximo} pts · {d.melhores.length===1?'Melhor pontuação':'Melhor pontuação partilhada'}</p></div></div><div className="pl-cj-lista">{d.melhores.map(p=><div className={'pl-cj-palpite'+(p.meu?' meu':'')} key={p.id}><Identidade p={p}/><strong>{marcador(p)}</strong><b className="positivo">+{d.maximo} pts</b></div>)}</div></>:<p className="pl-cj-nota">Nenhum jogador somou pontos neste encontro.</p>}
      <p className="pl-cj-nota">Destaques calculados pelo resultado oficial, sem medalhas ou pontos extra.</p>
    </>}
  </section>
}

export default function CentroJogo({jogo,competicaoId}) {
  const [tentativa,setTentativa]=useState(0)
  const [aba,setAba]=useState('palpites')
  const [estado,setEstado]=useState(null)
  const chave=JSON.stringify([competicaoId,jogo.id,jogo.status,jogo.kickoff,jogo.home_score,jogo.away_score,tentativa])
  const atual=estado?.chave===chave?estado:null
  useEffect(()=>{
    if(!competicaoId||!jogoRevelavel(jogo))return
    const controller=new AbortController()
    let ativo=true
    let emCurso=false
    async function atualizar(){
      if(emCurso||document.visibilityState==='hidden')return
      emCurso=true
      try {
        const dados=await carregarCentro(competicaoId,jogo.id,controller.signal)
        if(ativo)setEstado({chave,...dados})
      }catch(e){if(ativo)setEstado({chave,erro:e.message||'Não foi possível consultar o centro de jogo.'})}
      finally{emCurso=false}
    }
    void atualizar()
    const timer=setInterval(atualizar,45000)
    const visivel=()=>{if(document.visibilityState==='visible'){setEstado(null);void atualizar()}}
    document.addEventListener('visibilitychange',visivel)
    window.addEventListener('focus',visivel)
    return()=>{ativo=false;controller.abort();clearInterval(timer);document.removeEventListener('visibilitychange',visivel);window.removeEventListener('focus',visivel)}
  },[competicaoId,jogo,chave])
  if(!jogoRevelavel(jogo))return null
  return <div className="pl-cj" aria-busy={!atual}>
    <header className="pl-cj-header"><div><p className="pl-cj-kicker">Match centre</p><h3>Centro de jogo</h3></div><button type="button" className="pl-cj-atualizar" onClick={()=>setTentativa(v=>v+1)} disabled={!atual}><IconePainel nome="atualizar" tamanho={18}/><span>Atualizar</span></button></header>
    {!atual&&<p role="status" className="pl-cj-nota">A consultar dados autorizados do jogo…</p>}
    {atual?.bloqueado&&<p className="pl-cj-nota"><IconePainel nome="cadeado" tamanho={17}/> Os prognósticos ainda não estão disponíveis no servidor.</p>}
    {atual?.erro&&<p className="pl-cj-erro" role="alert">{atual.erro}</p>}
    {atual?.centro&&<>
      <Consenso centro={atual.centro}/>
      <div className="pl-cj-abas" role="group" aria-label="Centro de jogo">{[['palpites','Palpites','prognosticos'],['impacto','Impacto','liga'],['destaques','Destaques','conquistas']].map(([id,nome,icone])=><button type="button" key={id} className={aba===id?'ativa':''} onClick={()=>setAba(id)} aria-pressed={aba===id}><IconePainel nome={icone} tamanho={17}/>{nome}</button>)}</div>
      {aba==='palpites'?<Comparacao centro={atual.centro}/>:aba==='impacto'?<Impacto centro={atual.centro}/>:<Destaques centro={atual.centro}/>}
    </>}
  </div>
}
