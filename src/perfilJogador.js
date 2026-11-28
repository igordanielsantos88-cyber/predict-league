// Perfil de leitura: reutiliza os agregados autorizados de obter_duelo.
const inteiro = n => Number.isSafeInteger(n) && n >= 0
const id = v => typeof v === 'string' && v.length > 0
const pessoa = p => id(p?.id) && typeof p.nome === 'string'
const unica = a => new Set(a.map(x => x?.id)).size === a.length
const falhar = () => { throw new Error('Os dados do perfil não correspondem à seleção. Tenta novamente.') }

export function montarPerfil(d, competicaoId, utilizadorId, jogadorId = null, epocaId = null) {
  const alvo = jogadorId || utilizadorId
  if (!d || d.versao !== 1 || d.competicaoId !== competicaoId || d.utilizadorId !== utilizadorId ||
      !d.epoca || !id(d.epoca.id) || (epocaId && epocaId !== d.epoca.id) ||
      ![d.epocas,d.participantes,d.jogadores,d.jornadas].every(a => Array.isArray(a) && unica(a)) ||
      !d.epocas.every(e => id(e?.id) && typeof e.nome === 'string' && typeof e.teste === 'boolean' && ['active','completed'].includes(e.estado)) ||
      !d.participantes.every(p => pessoa(p) && p.id !== utilizadorId) ||
      (d.adversarioId && !d.participantes.some(p => p.id === d.adversarioId)) ||
      (alvo !== utilizadorId && d.adversarioId !== alvo) ||
      d.jogadores.length !== (d.adversarioId ? 2 : 1)) falhar()
  const epoca = d.epocas.find(e => e.id === d.epoca.id)
  if (!epoca || epoca.teste !== d.epoca.teste || epoca.nome !== d.epoca.nome) falhar()
  for (const j of d.jogadores) {
    if (!pessoa(j) || ![utilizadorId,d.adversarioId].includes(j.id) ||
        !['pontos','pontuados','exatos','soTendencia','errados','semPrognostico'].every(k => inteiro(j[k])) ||
        j.exatos + j.soTendencia + j.errados !== j.pontuados) falhar()
  }
  const eu = d.jogadores.find(j => j.id === utilizadorId)
  const jogador = d.jogadores.find(j => j.id === alvo)
  if (!eu || !jogador || !d.jornadas.every(j => id(j?.id) &&
      (j.numero == null || inteiro(j.numero)) && (j.nome == null || typeof j.nome === 'string') &&
      ['jogos','terminados','meusPontos','outrosPontos'].every(k => inteiro(j[k])) &&
      j.terminados <= j.jogos && typeof j.concluida === 'boolean' &&
      j.concluida === (j.jogos > 0 && j.jogos === j.terminados))) falhar()
  const meu = alvo === utilizadorId
  return { competicaoId, utilizadorId, meu, jogador: {
    id:jogador.id, nome:jogador.nome, pontos:jogador.pontos, pontuados:jogador.pontuados,
    exatos:jogador.exatos, soTendencia:jogador.soTendencia, errados:jogador.errados, semPrognostico:jogador.semPrognostico,
  }, epoca, epocas:d.epocas, participantes:[{id:eu.id,nome:eu.nome},...d.participantes.map(p=>({id:p.id,nome:p.nome}))],
  jornadas:d.jornadas.map(j=>({id:j.id,numero:j.numero,nome:j.nome || (j.numero==null?'Jornada sem número':'Jornada '+j.numero),
    jogos:j.jogos,terminados:j.terminados,concluida:j.concluida,pontos:meu?j.meusPontos:j.outrosPontos})) }
}
export function taxaPerfil(acertos,total) {
  return inteiro(acertos) && inteiro(total) && total>0 && acertos<=total ? 100*acertos/total : null
}
export function melhorJornadaPerfil(jornadas) {
  return jornadas.filter(j=>j.concluida&&j.pontos>0).reduce((a,b)=>!a||b.pontos>a.pontos?b:a,null)
}
export function posicaoPerfil(tabela,jogador) {
  if (!Array.isArray(tabela)||!jogador.pontuados||tabela.some(j=>!id(j?.user_id)||typeof j.jogador!=='string'||
    !['pontos','resultados_exatos','jogos_pontuados'].every(k=>inteiro(j[k])))||
    new Set(tabela.map(j=>j.user_id)).size!==tabela.length) return null
  const i=tabela.findIndex(j=>j.user_id===jogador.id)
  if(i<0) return null
  const j=tabela[i]
  if(j.pontos!==jogador.pontos||j.resultados_exatos!==jogador.exatos||j.jogos_pontuados!==jogador.pontuados||
    tabela.some(k=>k.user_id!==j.user_id&&k.pontos===j.pontos&&k.resultados_exatos===j.resultados_exatos&&k.jogador===j.jogador)) return null
  return {lugar:i+1,total:tabela.length}
}
export function campeoesPerfil(d,p) {
  if(!p.meu||p.epoca.teste||!d||d.versao!==1||d.competicaoId!==p.competicaoId||
    d.utilizadorId!==p.utilizadorId||d.epoca?.id!==p.epoca.id||d.exatos!==p.jogador.exatos||
    !Array.isArray(d.jornadasCampeao)||!unica(d.jornadasCampeao)||
    !d.jornadasCampeao.every(j=>id(j?.id)&&inteiro(j.pontos)&&p.jornadas.some(r=>r.id===j.id&&r.concluida&&r.pontos===j.pontos))) return null
  return d.jornadasCampeao.length
}
export function iniciaisPerfil(nome) {
  const p=String(nome||'').trim().split(/\s+/).filter(Boolean)
  return p.length ? (p.length===1?Array.from(p[0]).slice(0,2).join(''):Array.from(p[0])[0]+Array.from(p.at(-1))[0]).toLocaleUpperCase('pt-PT') : '—'
}
