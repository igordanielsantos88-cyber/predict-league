// O simulador é exclusivamente de leitura. As regras correspondem à vista
// prediction_scores verificada: 3/1/0, com multiplicador 2 em jogo bónus.
const inteiro = n => Number.isSafeInteger(n) && n >= 0
const id = v => typeof v === 'string' && v.length > 0
const golos = (c,f) => inteiro(c) && inteiro(f)
const tendencia = (c,f) => Math.sign(c-f)
const erro = () => { throw new Error('Os dados do jogo mudaram ou estão incompletos. Atualiza o centro de jogo.') }

export function jogoRevelavel(jogo, agora=Date.now()) {
  const ms = jogo?.kickoff ? Date.parse(jogo.kickoff) : NaN
  return ['scheduled','finished'].includes(jogo?.status) && Number.isFinite(ms) && ms<=agora
}
export function pontuarMarcador(p,c,f,bonus=false) {
  if(!p) return {pontos:0,exato:false,tendencia:false}
  if(!golos(p.casa,p.fora)||!golos(c,f))erro()
  const exato=p.casa===c&&p.fora===f
  const acerto=tendencia(p.casa,p.fora)===tendencia(c,f)
  return {pontos:(exato?3:acerto?1:0)*(bonus?2:1),exato,tendencia:!exato&&acerto}
}
export function resumoPalpites(palpites) {
  const frequencias = new Map()
  let casa=0,empate=0,fora=0
  for(const p of palpites){
    if(!golos(p.casa,p.fora))erro()
    if(p.casa>p.fora)casa+=1
    else if(p.casa===p.fora)empate+=1
    else fora+=1
    const chave=p.casa+':'+p.fora
    const v=frequencias.get(chave)||{casa:p.casa,fora:p.fora,votos:0}
    v.votos+=1;frequencias.set(chave,v)
  }
  const marcadores=[...frequencias.values()].sort((a,b)=>b.votos-a.votos||a.casa-b.casa||a.fora-b.fora)
  return {total:palpites.length,casa,empate,fora,marcadores,populares:marcadores.filter(p=>p.votos===marcadores[0]?.votos)}
}
export function mesmoAgregado(a,b) {
  if(!a||!b||!['total','casa','empate','fora'].every(k=>inteiro(a[k])&&a[k]===b[k])||
    !Array.isArray(a.populares)||!Array.isArray(b.populares)||a.populares.length!==b.populares.length)return false
  return a.populares.every((p,i)=>p.casa===b.populares[i]?.casa&&p.fora===b.populares[i]?.fora&&p.votos===b.populares[i]?.votos)
}
export function mesmoJogo(a,b) {
  return !!a&&!!b&&['id','competition_id','season_id','status','kickoff','home_score','away_score','is_bonus','home_team','away_team'].every(k=>a[k]===b[k])
}
export function montarCentroJogo(jogo,tabela,previsoes,agregado,uid) {
  if(!jogoRevelavel(jogo)||!id(jogo.id)||!id(jogo.competition_id)||!id(jogo.season_id)||
      typeof jogo.is_bonus!=='boolean'||typeof jogo.home_team!=='string'||typeof jogo.away_team!=='string'||
      !Array.isArray(tabela)||!Array.isArray(previsoes)||!tabela.length||
      !tabela.every(p=>id(p?.user_id)&&typeof p.jogador==='string'&&
        ['pontos','resultados_exatos','jogos_pontuados'].every(k=>inteiro(p[k]))&&p.resultados_exatos<=p.jogos_pontuados)||
      new Set(tabela.map(p=>p.user_id)).size!==tabela.length||
      !tabela.some(p=>p.user_id===uid))erro()
  const membros=new Set(tabela.map(p=>p.user_id))
  const validas=previsoes.filter(p=>membros.has(p?.user_id))
  if(!validas.every(p=>golos(p.home_goals,p.away_goals))||new Set(validas.map(p=>p.user_id)).size!==validas.length)erro()
  const porId=new Map(validas.map(p=>[p.user_id,{casa:p.home_goals,fora:p.away_goals}]))
  const terminado=jogo.status==='finished'&&golos(jogo.home_score,jogo.away_score)
  if(jogo.status==='finished'&&!terminado)erro()
  const jogadores=tabela.map(p=>{
    const palpite=porId.get(p.user_id)||null
    const atual=terminado?pontuarMarcador(palpite,jogo.home_score,jogo.away_score,jogo.is_bonus):null
    if(atual&&(atual.pontos>p.pontos||Number(atual.exato)>p.resultados_exatos))erro()
    return {id:p.user_id,nome:p.jogador,meu:p.user_id===uid,pontos:p.pontos,exatos:p.resultados_exatos,palpite,atual}
  })
  const palpites=jogadores.filter(p=>p.palpite).map(p=>({...p.palpite,id:p.id,nome:p.nome,meu:p.meu,atual:p.atual}))
  const resumo=resumoPalpites(palpites)
  if(!mesmoAgregado(agregado,resumo))erro()
  return {jogo,jogadores,palpites,resumo,terminado}
}
function ordenar(jogadores,pontos,exatos) {
  const linhas=jogadores.map(j=>({...j,pontosSim:pontos(j),exatosSim:exatos(j)}))
    .sort((a,b)=>b.pontosSim-a.pontosSim||b.exatosSim-a.exatosSim)
  return linhas.map((p,i)=>({...p,lugar:linhas.findIndex(v=>v.pontosSim===p.pontosSim&&v.exatosSim===p.exatosSim)+1,
    empate:linhas.some((v,k)=>k!==i&&v.pontosSim===p.pontosSim&&v.exatosSim===p.exatosSim)}))
}
export function simularResultado(centro,c,f) {
  if(!golos(c,f)||c>99||f>99) return null
  const antes=ordenar(centro.jogadores,j=>j.pontos,j=>j.exatos)
  const base=new Map(antes.map(j=>[j.id,j]))
  const valores=centro.jogadores.map(j=>{
    const simulado=pontuarMarcador(j.palpite,c,f,centro.jogo.is_bonus)
    return {...j,simulado,pontosDepois:j.pontos-(j.atual?.pontos||0)+simulado.pontos,
      exatosDepois:j.exatos-Number(!!j.atual?.exato)+Number(simulado.exato)}
  })
  const depois=ordenar(valores,j=>j.pontosDepois,j=>j.exatosDepois).map(j=>({
    id:j.id,nome:j.nome,meu:j.meu,lugar:j.lugar,empate:j.empate,antes:base.get(j.id).lugar,
    pontos:j.pontosDepois,variacao:j.pontosDepois-j.pontos,pontosJogo:j.simulado.pontos,exato:j.simulado.exato,tendencia:j.simulado.tendencia
  }))
  return {depois,exatos:valores.filter(j=>j.simulado.exato).length,tendencias:valores.filter(j=>j.simulado.tendencia).length}
}
export function destaquesResultado(centro) {
  if(!centro.terminado)return null
  const exatos=centro.palpites.filter(p=>p.atual.exato)
  const tendencias=centro.palpites.filter(p=>p.atual.tendencia)
  const maximo=Math.max(0,...centro.palpites.map(p=>p.atual.pontos))
  return {exatos,tendencias,errados:centro.palpites.length-exatos.length-tendencias.length,
    pontosDistribuidos:centro.palpites.reduce((n,p)=>n+p.atual.pontos,0),
    melhores:maximo>0?centro.palpites.filter(p=>p.atual.pontos===maximo):[],maximo}
}
