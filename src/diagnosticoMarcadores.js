export function jogosSemLigacao(jogos, agora = Date.now()) {
  return jogos.filter(j => j.jornada_id && j.football_data_match_id == null &&
    (j.status === 'scheduled' || (j.status === 'finished' && (j.home_score == null || j.away_score == null))) &&
    Number.isFinite(Date.parse(j.kickoff)) && Date.parse(j.kickoff) <= agora)
    .sort((a,b) => Date.parse(a.kickoff) - Date.parse(b.kickoff))
}

export function resumirPesquisa(data, antes, depois, iniciada, terminada) {
  if (!Number.isSafeInteger(data?.novos) || data.novos < 0 ||
      !Number.isSafeInteger(data?.falhas) || data.falhas < 0) throw new Error('Resposta da pesquisa inválida.')
  const consultas = Number.isSafeInteger(data.consultados) && data.consultados >= 0 ? data.consultados : null
  const houveRegisto = !!depois?.ultimaConsulta && depois.ultimaConsulta !== antes?.ultimaConsulta
  return { iniciada, terminada, novos:data.novos, falhas:data.falhas, consultas, houveRegisto }
}

export function mensagemPesquisa(r) {
  if (r.falhas) return 'Pesquisa concluída com falhas. Os jogos em falta serão consultados novamente.'
  if (r.novos) return 'Foram encontrados novos marcadores para revisão.'
  if (r.consultas === 0 || (r.consultas == null && !r.houveRegisto)) return 'Não foram encontrados marcadores novos nem registadas novas consultas a jogos. Verifica as ligações ao fornecedor e o intervalo entre tentativas.'
  return 'Pesquisa concluída sem novos marcadores. O fornecedor pode ainda não ter confirmado o resultado.'
}
