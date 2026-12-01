import { useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import IconePainel from './IconePainel'
import { iniciaisPerfil, melhorJornadaPerfil } from './perfilJogador.js'
import { prepararFotografia, fotoValida } from './perfilCompleto.js'

const fmt=new Intl.NumberFormat('pt-PT')
const valor=n=>n==null?'—':fmt.format(n)
const nomeJornada=j=>j.nome||('Jornada '+(j.numero??'sem número'))

export function AvatarPerfil({foto,nome,meu=false}) {
  const [erro,setErro]=useState(false)
  return <div className={'pl-perfil-avatar'+(meu?' meu':'')} aria-hidden="true">
    {!erro&&fotoValida(foto)?<img src={foto} alt="" onError={()=>setErro(true)}/>:iniciaisPerfil(nome)}
  </div>
}

export function EditorFotografia({competicaoId,foto,nome,atualizar}) {
  const [rascunho,setRascunho]=useState(null)
  const [processo,setProcesso]=useState('')
  const [mensagem,setMensagem]=useState('')
  const [erro,setErro]=useState('')
  const ativo=useRef(false),operacao=useRef(false)
  useEffect(()=>{ativo.current=true;return()=>{ativo.current=false}},[])
  async function escolher(e) {
    const file=e.target.files?.[0]
    e.target.value=''
    if(!file||operacao.current)return
    operacao.current=true;setProcesso('preparar');setErro('');setMensagem('')
    try {const jpeg=await prepararFotografia(file);if(ativo.current)setRascunho(jpeg)}
    catch(e){if(ativo.current)setErro(e.message||'Não foi possível preparar a imagem.')}
    finally{operacao.current=false;if(ativo.current)setProcesso('')}
  }
  async function guardar(imagem) {
    if(operacao.current)return
    operacao.current=true;setProcesso('guardar');setErro('');setMensagem('')
    try {
      const {data,error}=await supabase.rpc('guardar_fotografia_perfil',{p_competition_id:competicaoId,p_imagem:imagem})
      if(error||data!==true)throw new Error('Não foi possível guardar a fotografia. Tenta novamente.')
      if(ativo.current){setRascunho(null);setMensagem(imagem?'Fotografia guardada.':'Fotografia removida.');atualizar(imagem)}
    }catch(e){if(ativo.current)setErro(e.message)}
    finally{operacao.current=false;if(ativo.current)setProcesso('')}
  }
  return <section className="pl-perfil-foto-editor">
    <div><p className="pl-perfil-kicker">Personalização</p><h4>Fotografia de perfil</h4><p className="pl-perfil-nota">Visível apenas para membros aprovados desta competição. É recortada para formato quadrado, sem metadados originais.</p></div>
    {rascunho&&<div className="pl-perfil-foto-preview"><AvatarPerfil key={rascunho} foto={rascunho} nome={nome} meu/><span>Pré-visualização · ainda não guardada</span></div>}
    <div className="pl-perfil-acoes pl-perfil-foto-acoes">
      <label className="pl-perfil-ficheiro">Escolher fotografia<input aria-label="Escolher fotografia" type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={!!processo} onChange={escolher}/></label>
      {rascunho&&<><button type="button" className="pl-perfil-botao-destaque" disabled={!!processo} onClick={()=>guardar(rascunho)}>Guardar fotografia</button><button type="button" className="pl-perfil-botao" disabled={!!processo} onClick={()=>setRascunho(null)}>Cancelar</button></>}
      {!rascunho&&foto&&<button type="button" className="pl-perfil-botao" disabled={!!processo} onClick={()=>guardar(null)}>Remover fotografia</button>}
    </div>
    {processo&&<p role="status" className="pl-perfil-nota">{processo==='preparar'?'A preparar imagem…':'A guardar…'}</p>}
    {erro&&<p role="alert" className="pl-perfil-foto-erro">{erro}</p>}
    {mensagem&&<p role="status" className="pl-perfil-nota">{mensagem}</p>}
  </section>
}

function Medalha({nome,icone,obtida,detalhe}) {
  return <div className={'pl-perfil-medalha'+(obtida?' obtida':'')}>
    <span className="pl-perfil-medalha-icone"><IconePainel nome={icone} tamanho={24}/></span>
    <div><h4>{nome}</h4><p>{detalhe}</p></div>
    <span className="pl-perfil-medalha-estado" aria-label={obtida?'Conquistada':'Por conquistar'}><IconePainel nome={obtida?'visto':'cadeado'} tamanho={17}/></span>
  </div>
}

export function SalaTrofeus({perfil,extra,campeoes,carregar}) {
  const jogador=perfil.jogador
  const atual=extra?.carreira.find(e=>e.id===perfil.epoca.id)
  const semDetalhe=atual?.fonte==='sem-dados'||atual?.fonte==='arquivo'&&jogador.pontuados===0
  const v=extra?.jornadasCampeao.length??campeoes
  const exatos=atual?.fonte==='arquivo'&&jogador.pontuados===0?atual.exatos:jogador.exatos
  return <section className="pl-perfil-card pl-perfil-trofeus">
    <p className="pl-perfil-kicker">Sala de troféus</p><h3>Conquistas</h3>
    {extra&&<div className="pl-perfil-titulos"><IconePainel nome="liga" tamanho={32}/><div><strong>{extra.titulos}</strong><span>{extra.titulos===1?'Título oficial identificado':'Títulos oficiais identificados'}</span><small>Classificações finais guardadas por conta.</small></div></div>}
    {perfil.epoca.teste?<p className="pl-perfil-nota">As medalhas só são atribuídas em épocas oficiais.</p>:atual?.fonte==='sem-dados'?<p className="pl-perfil-nota">Esta época não tem histórico associado à conta. Não são atribuídas medalhas automaticamente.</p>:<>
      <div className="pl-perfil-medalhas">
        <Medalha nome="Primeiro pleno" icone="prognosticos" obtida={exatos>=1} detalhe={exatos>=1?'Primeiro resultado exato conquistado':'Acertar um resultado exato'}/>
        <Medalha nome="Especialista" icone="conquistas" obtida={exatos>=10} detalhe={Math.min(exatos,10)+' de 10 resultados exatos'}/>
        {!semDetalhe&&v!=null&&<Medalha nome="Campeão da jornada" icone="liga" obtida={v>0} detalhe={v+(v===1?' jornada conquistada':' jornadas conquistadas')}/>}
      </div>
      {!semDetalhe&&v==null&&<p className="pl-perfil-nota">{carregar?'A consultar jornadas conquistadas…':'Jornadas conquistadas indisponíveis nesta consulta.'}</p>}
      {semDetalhe&&<p className="pl-perfil-nota">O arquivo não contém o detalhe das jornadas.</p>}
      {extra?.jornadasCampeao.length>0&&<ul className="pl-perfil-lista-trofeus">{extra.jornadasCampeao.map(j=><li key={j.id}><IconePainel nome="conquistas" tamanho={18}/><span><strong>{nomeJornada(j)}</strong><small>{j.partilhada?'Vitória partilhada':'Vencedor da jornada'}</small></span><b>{valor(j.pontos)} pts</b></li>)}</ul>}
    </>}
  </section>
}

export function RecordesPerfil({perfil,extra,sequencia}) {
  const recorde=melhorJornadaPerfil(perfil.jornadas)
  const temJogos=perfil.jogador.pontuados>0
  return <section className="pl-perfil-card">
    <p className="pl-perfil-kicker">Marcas pessoais</p><h3>Recordes</h3>
    <div className="pl-perfil-recordes">
      <div><IconePainel nome="liga"/><strong>{recorde?valor(recorde.pontos)+' pts':'—'}</strong><span>Melhor jornada concluída</span><small>{recorde?.nome||'Sem recorde ainda'}</small></div>
      <div><IconePainel nome="visto"/><strong>{temJogos?valor(extra.recordes.sequenciaAcertos):'—'}</strong><span>Maior sequência de acertos</span><small>Sequência atual: {Number.isSafeInteger(sequencia) ? valor(sequencia) : '—'}</small></div>
      <div><IconePainel nome="subir"/><strong>{extra.recordes.melhorPosicao?extra.recordes.melhorPosicao+'.º':'—'}</strong><span>Melhor posição</span><small>Após jornadas concluídas</small></div>
    </div>
    <p className="pl-perfil-nota">Recordes da época selecionada. A sequência considera jogos terminados por ordem de início; uma falha ou ausência interrompe-a. A posição é partilhada em caso de empate por pontos e exatos.</p>
  </section>
}

export function RivalidadePerfil({perfil,extra,abrir,selecionar}) {
  const r=extra.rival
  return <section className="pl-perfil-card">
    <p className="pl-perfil-kicker">Arena de competição</p><h3>Rivalidade</h3>
    {!r?<p className="pl-perfil-nota">Ainda não há um rival com prognósticos pontuados para comparar nesta época.</p>:<>
      <button className="pl-perfil-rival" type="button" onClick={()=>selecionar(r.id)}><AvatarPerfil key={r.id} nome={r.nome}/><span><small>Rival mais próximo em pontos</small><strong>{r.nome}</strong><span>{Math.abs(r.pontos-r.pontosJogador)} pts de diferença · {valor(r.pontos)} pts</span></span><IconePainel nome="avancar" tamanho={18}/></button>
      <div className="pl-perfil-vitorias">{[['Vitórias',r.vitorias,'vitoria'],['Empates',r.empates,'empate'],['Derrotas',r.derrotas,'derrota']].map(([n,v,c])=><div key={n} className={c}><strong>{v}</strong><span>{n}</span></div>)}</div>
      {r.jornadas.length>0?<ul className="pl-perfil-lista-trofeus pl-perfil-confrontos">{r.jornadas.slice(-5).reverse().map(j=><li key={j.id}><span><strong>{nomeJornada(j)}</strong><small>{j.pontos>j.pontosRival?'Vitória':j.pontos===j.pontosRival?'Empate':'Derrota'}</small></span><b>{j.pontos} – {j.pontosRival}</b></li>)}</ul>:<p className="pl-perfil-nota">Ainda sem jornadas concluídas em que ambos tenham pontuado previsões.</p>}
      {perfil.meu&&<button type="button" className="pl-perfil-botao-destaque" onClick={()=>abrir('duelo',{jogadorId:r.id,epocaId:perfil.epoca.id})}>Ver duelo completo <IconePainel nome="avancar" tamanho={17}/></button>}
      <p className="pl-perfil-nota">Confrontos calculados por pontos em jornadas concluídas nas quais ambos registaram pelo menos um prognóstico pontuado. Empate quando os pontos da jornada são iguais. Não são desafios oficiais nem atribuem pontos extra.</p>
    </>}
  </section>
}

export function CarreiraPerfil({extra,perfil,selecionarEpoca,abrir}) {
  const conhecidas=extra.carreira.filter(e=>e.fonte!=='sem-dados')
  const total=conhecidas.reduce((n,e)=>n+e.pontos,0)
  return <section className="pl-perfil-card pl-perfil-carreira">
    <p className="pl-perfil-kicker">Todas as épocas oficiais</p><h3>Histórico de carreira</h3>
    <div className="pl-perfil-carreira-totais"><div><strong>{conhecidas.length}</strong><span>Épocas com dados</span></div><div><strong>{valor(total)}</strong><span>Pontos identificados</span></div><div><strong>{extra.titulos}</strong><span>Títulos identificados</span></div></div>
    {!extra.carreira.length?<p className="pl-perfil-nota">Ainda não há épocas oficiais nesta competição.</p>:<div className="pl-perfil-temporadas">
      {extra.carreira.map(e=><button type="button" className={'pl-perfil-temporada'+(e.id===perfil.epoca.id?' atual':'')} key={e.id} onClick={()=>selecionarEpoca(e.id)} aria-pressed={e.id===perfil.epoca.id}>
        <span className="pl-perfil-temporada-icone"><IconePainel nome={e.titulo?'liga':'jornadas'}/></span><span className="pl-perfil-temporada-nome"><strong>{e.nome}</strong><small>{e.titulo?'Campeão identificado':e.legado?'Arquivo por nome · sem associação':e.fonte==='arquivo'?'Classificação final guardada':e.fonte==='jogos'?e.estado==='active'?'Em curso':'Reconstituída a partir dos jogos':'Sem dados associados'}</small></span><span className="pl-perfil-temporada-pontos"><strong>{e.pontos==null?'—':valor(e.pontos)+' pts'}</strong><small>{e.posicao==null?'—':e.posicao+'.º lugar'}{e.exatos==null?'':' · '+e.exatos+' exatos'}</small></span><IconePainel nome="avancar" tamanho={15}/>
      </button>)}
    </div>}
    {extra.carreira.some(e=>e.legado)&&<p className="pl-perfil-nota">As classificações antigas registadas apenas por nome continuam no Hall da Fama. Não contam para os totais do jogador até serem associadas à sua conta.</p>}
    <button type="button" className="pl-perfil-link" onClick={()=>abrir('hall-da-fama')}>Consultar Hall da Fama <IconePainel nome="avancar" tamanho={17}/></button>
    <p className="pl-perfil-nota">Épocas de teste excluídas. Posições reconstituídas apenas entre jogadores atualmente aprovados com dados pontuados; não substituem classificações finais guardadas.</p>
  </section>
}
