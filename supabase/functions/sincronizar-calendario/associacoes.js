const normalizar = nome => String(nome ?? '').toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/[^a-z0-9]/g,'')
const hora = valor => typeof valor === 'string' ? Date.parse(valor) : NaN
function corresponde(nome, variantes, aliases) {
  const n=normalizar(nome)
  if (!n || !Array.isArray(variantes)) return false
  if (variantes.includes(n)) return true
  return aliases.some(a=>a.alias===n && a.ambiguous===false && variantes.includes(a.official_name))
}
// A competição é escolhida explicitamente pelo administrador. Sem fuzzy matching,
// sem tolerância de horário, sem trocar casa/fora e sem reutilizar IDs.
export function proporAssociacoes(locais, oficiais, codigo, aliases=[]) {
  const resultado=[]
  for(const local of locais) {
    if(local.status!=='scheduled'||local.football_data_match_id!=null||!local.jornada_id||
      local.home_score!=null||local.away_score!=null||
      (local.football_data_competition!=null&&local.football_data_competition!==codigo)||
      !Number.isFinite(hora(local.kickoff)))continue
    const candidatos=oficiais.filter(o=>Number.isSafeInteger(o.id)&&o.id>0&&
      ['TIMED','IN_PLAY','PAUSED','FINISHED'].includes(o.estado)&&hora(o.hora)===hora(local.kickoff)&&
      corresponde(local.home_team,o.casas,aliases)&&corresponde(local.away_team,o.foras,aliases))
    const oficial=candidatos.length===1?candidatos[0]:null
    if(!oficial){resultado.push({local,estado:candidatos.length?'ambiguo':'sem-correspondencia'});continue}
    const duplicado=locais.some(l=>l.id!==local.id&&
      (l.football_data_match_id===oficial.id||
       (l.status!=='cancelled'&&hora(l.kickoff)===hora(oficial.hora)&&
         corresponde(l.home_team,oficial.casas,aliases)&&corresponde(l.away_team,oficial.foras,aliases))))
    resultado.push(duplicado?{local,estado:'duplicado'}:{local,oficial,estado:'seguro'})
  }
  return resultado
}

export function validarConfirmacao(propostas, ids, destinos) {
  if(!Array.isArray(ids)||ids.length===0||ids.length>100||new Set(ids).size!==ids.length||
    !destinos||typeof destinos!=='object'||Array.isArray(destinos))return false
  const seguras=propostas.filter(p=>p.estado==='seguro')
  return ids.every(id=>Number.isSafeInteger(id)&&id>0&&seguras.some(p=>p.oficial.id===id&&p.local.id===destinos[id]))
}
