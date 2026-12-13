import assert from 'node:assert/strict'

export const origem = 'http://127.0.0.1:4173'
export const competicao = '10000000-0000-4000-8000-000000000001'
const epoca = '20000000-0000-4000-8000-000000000001'
const jornada = '30000000-0000-4000-8000-000000000001'
const jornadaAnterior = '30000000-0000-4000-8000-000000000002'
export const jogoAberto = '40000000-0000-4000-8000-000000000001'
export const jogoAdiado = '40000000-0000-4000-8000-000000000002'
export const jogoTerminado = '40000000-0000-4000-8000-000000000003'
const jogoSemHora = '40000000-0000-4000-8000-000000000004'
const ids = {
  participant: '50000000-0000-4000-8000-000000000001',
  admin: '50000000-0000-4000-8000-000000000002',
  pending: '50000000-0000-4000-8000-000000000003',
}
const agora = Date.now()
const data = deslocamento => new Date(agora + deslocamento).toISOString()
const registoBase = { competition_id: competicao, season_id: epoca, jornada_id: jornada, home_crest: null, away_crest: null, is_bonus: false, home_score: null, away_score: null }
const jogosIniciais = [
  { ...registoBase, id: jogoAberto, home_team: 'Clube Azul', away_team: 'Clube Dourado', kickoff: data(86400000), status: 'scheduled' },
  { ...registoBase, id: jogoAdiado, home_team: 'Clube Norte', away_team: 'Clube Sul', kickoff: data(172800000), status: 'postponed' },
  { ...registoBase, id: jogoSemHora, home_team: 'Clube Este', away_team: 'Clube Oeste', kickoff: null, status: 'scheduled' },
  { ...registoBase, jornada_id: jornadaAnterior, id: jogoTerminado, home_team: 'Clube Verde', away_team: 'Clube Branco', kickoff: data(-86400000), status: 'finished', home_score: 2, away_score: 1 },
]
const jornadas = [{id:jornadaAnterior, numero:1, nome:'Jornada 1'},{id:jornada, numero:2, nome:'Jornada 2'}]
const tabela = [
  {user_id:ids.admin,jogador:'Administrador de teste',pontos:18,resultados_exatos:2,jogos_pontuados:5},
  {user_id:ids.participant,jogador:'Jogador de teste',pontos:12,resultados_exatos:1,jogos_pontuados:5},
  {user_id:'50000000-0000-4000-8000-000000000004',jogador:'Adversário de teste',pontos:8,resultados_exatos:0,jogos_pontuados:5},
]
const base64 = objeto => Buffer.from(JSON.stringify(objeto)).toString('base64url')
function sessao(user) {
  const iat = Math.floor(Date.now()/1000), exp=iat+3600
  return {
    access_token: [base64({alg:'HS256',typ:'JWT'}), base64({sub:user.id,aud:'authenticated',role:'authenticated',iat,exp,session_id:'60000000-0000-4000-8000-000000000001'}), 'assinatura-ficticia'].join('.'),
    refresh_token:'refresh-ficticio', token_type:'bearer', expires_in:3600, expires_at:exp, user,
  }
}

export async function instalarBackendFicticio(contexto, papel) {
  const user = { id:ids[papel], aud:'authenticated',role:'authenticated',email:`${papel}@example.invalid`,app_metadata:{provider:'email',providers:['email']},user_metadata:{display_name:'Conta de teste'},created_at:data(-86400000) }
  const perfil = {role:papel==='admin'?'admin':'participant',approval_status:papel==='pending'?'pending':'approved'}
  const jogos = structuredClone(jogosIniciais)
  const estado = { jogos, consultasCentro: 0, autorizarCentro: false, bloquearCentro: false, fotos: new Map(), gravados: [], mensagens: [{id:'mensagem-1',user_id:ids.admin,jogador:'Administrador de teste',mensagem:'Bem-vindo à liga de teste!',criada_em:data(-10000),match_id:null}], inesperados:[], chamadas:[] }
  const { access_token, refresh_token, token_type, expires_in } = sessao(user)
  const fragmento = new URLSearchParams({ access_token, refresh_token, token_type, expires_in, type: 'recovery' })
  estado.ligacaoRecuperacao = `${origem}/?recuperar=confirmar#${fragmento}`
  estado.pedidosRecuperacao = []
  estado.alteracoesPassword = []
  estado.desafios = []
  estado.preferencias = { conta:user.id,new_matches:true,reminders:true,results:true,challenge_invites:false,challenge_results:false,achievements:false }
  // Nenhum pedido HTTP ou WebSocket pode sair deste ambiente.
  await contexto.routeWebSocket('**/*', ws => {
    ws.onMessage(() => {}) // Realtime sem servidor; a interface usa a leitura inicial.
  })
  await contexto.route('**/*', async route => {
    const req = route.request(), url = new URL(req.url()), path = url.pathname, method = req.method()
    if(url.origin !== origem) {
      estado.inesperados.push('Pedido externo: '+url.origin)
      await route.abort()
      return
    }
    const api = /^\/(auth|rest|functions|storage)\/v1(?:\/|$)/.test(path)
    if(!api) { await route.continue(); return }
    estado.chamadas.push({method,path})
    const json = (body,status=200,headers={}) => route.fulfill({status,contentType:'application/json',headers,body:JSON.stringify(body)})
    const vazio = (status=204,headers={}) => route.fulfill({status,headers,body:''})
    const linhas = (dados,contagem=dados.length) => {
      const headers = {'content-range':dados.length ? `0-${dados.length-1}/${contagem}` : `*/${contagem}`}
      return json(req.headers().accept?.includes('application/vnd.pgrst.object') ? dados[0] ?? null : dados,200,headers)
    }
    const falhar = motivo => {estado.inesperados.push(motivo);return json({message:motivo},400)}
    if(path==='/auth/v1/token' && method==='POST') return json(sessao(user))
    if(path==='/auth/v1/recover' && method==='POST') {
      estado.pedidosRecuperacao.push({email:req.postDataJSON().email, redirectTo:url.searchParams.get('redirect_to')})
      return json({})
    }
    if(path==='/auth/v1/user' && method==='PUT') {
      estado.alteracoesPassword.push(req.postDataJSON().password)
      return json(user)
    }
    if(path==='/auth/v1/user' && method==='GET') return json(user)
    if(path==='/auth/v1/logout') return vazio()
    if(path==='/functions/v1/enviar-push' && method==='POST' && req.postDataJSON().acao==='configuracao') {
      return json({erro:'Push indisponível neste ambiente de teste.'},503)
    }
    if(path==='/rest/v1/profiles' && estado.falhaPerfil) return json({message:'Falha simulada'},estado.falhaPerfil)
    if(papel==='pending') return path==='/rest/v1/profiles' ? linhas([perfil]) : falhar('Perfil pendente consultou '+path)
    if(path==='/rest/v1/profiles') return method==='HEAD' ? (papel==='admin'?vazio(200,{'content-range':'*/2'}):falhar('Participante consultou contagem administrativa')) : linhas([perfil])
    if(path==='/rest/v1/competitions') return linhas([{id:competicao}])
    if(path==='/rest/v1/seasons') return linhas([{id:epoca,name:'Época fictícia'}])
    if(path==='/rest/v1/jornadas') return linhas(jornadas)
    if(path==='/rest/v1/matches') {
      if(method==='HEAD') return papel==='admin'?vazio(200,{'content-range':'*/0'}):falhar('Contagem administrativa indevida')
      if(url.searchParams.get('id'))return linhas(jogos.filter(j=>'eq.'+j.id===url.searchParams.get('id')))
      if(url.searchParams.get('status')==='eq.scheduled') return linhas(jogos.filter(j=>j.status==='scheduled'&&j.kickoff&&Date.parse(j.kickoff)>Date.now()))
      if(url.searchParams.get('status')==='eq.finished') return linhas(jogos.filter(j=>j.status==='finished'))
      return linhas(jogos)
    }
    if(path==='/rest/v1/predictions') {
      if(method==='GET') {
        if(url.searchParams.get('match_id')?.startsWith('eq.') && !url.searchParams.has('user_id')) {
          if(url.searchParams.get('match_id')!=='eq.'+jogoTerminado||!estado.autorizarCentro||estado.bloquearCentro) return falhar('Palpites consultados antes da autorização')
          estado.consultasCentro+=1
          return linhas([
            {user_id:ids.admin,home_goals:2,away_goals:1},
            {user_id:ids.participant,home_goals:1,away_goals:0},
            {user_id:tabela[2].user_id,home_goals:1,away_goals:1},
          ])
        }
        return linhas(estado.gravados)
      }
      if(method==='POST') {
        const payload=req.postDataJSON(), registos=Array.isArray(payload)?payload:[payload]
        if(!registos.every(p=>p.user_id===user.id&&p.match_id===jogoAberto&&Number.isInteger(p.home_goals)&&Number.isInteger(p.away_goals))) return falhar('Gravação inesperada')
        for(const p of registos) {estado.gravados=estado.gravados.filter(a=>a.match_id!==p.match_id);estado.gravados.push(p)}
        return vazio(201)
      }
    }
    if(path.startsWith('/rest/v1/rpc/')) {
      const nome=path.split('/').at(-1)
      const params=req.postDataJSON()||{}
      if('p_competition_id' in params && params.p_competition_id!==competicao) return falhar('Competição incorreta: '+nome)
      if(nome==='contar_notificacoes_nao_lidas') return json(0)
      if(nome==='obter_classificacao') return json(tabela)
      if(nome==='obter_forma_recente') return json({competicaoId:competicao,utilizadorId:user.id,
        jogos:[{id:jogoTerminado,casa:'Clube Verde',fora:'Clube Branco'}],
        jogadores:tabela.map((t,i)=>({id:t.user_id,nome:t.jogador,lugar:i+1,pontos:[3,1,0][i],exatos:i===0?1:0,jogos:[[3],[1],[null]][i]}))})
      if(nome==='obter_sequencia_atual') return json(1)
      if(nome==='obter_distincoes') return json({medalhas:{sequencia:5,exatos:2},distincoes:[
        {tipo:'week',inicio:'2026-11-16',jogador:user.id,nome:'Jogador de teste',pontos:8,exatos:2},
        {tipo:'week',inicio:'2026-11-16',jogador:ids.admin,nome:'Administrador de teste',pontos:8,exatos:2}]})
      if(nome==='obter_desafios_jornada') return json({utilizadorId:user.id,
        proxima:{id:jornada,nome:'Jornada 2',prazo:data(86400000),epocaId:epoca},desafios:estado.desafios})
      if(nome==='convidar_para_jornada') {
        if(params.p_jornada_id!==jornada||params.p_adversario!==ids.admin) return falhar('Convite inválido')
        const id='70000000-0000-4000-8000-000000000001'
        estado.desafios.push({id,autor:user.id,adversario:ids.admin,adversario_nome:'Administrador de teste',
          jornada_id:jornada,jornada:'Jornada 2',estado:'pendente',prazo:data(86400000)})
        return json(id)
      }
      if(nome==='obter_notificacoes') return json([
        {id:'80000000-0000-4000-8000-000000000001',titulo:'Desafio concluído',mensagem:'Consulta o resultado em Duelo.',tipo:'challenge_result',lida:false,criada_em:data(-1000)},
        {id:'80000000-0000-4000-8000-000000000002',titulo:'Nova medalha',mensagem:'Consulta a medalha em Conquistas.',tipo:'achievement',lida:false,criada_em:data(-2000)}])
      if(nome==='obter_destinos_das_notificacoes') return json([])
      if(nome==='obter_preferencias_push') return json(estado.preferencias)
      if(nome==='guardar_preferencias_push') {
        if(params.p_conta!==user.id || typeof params.p_achievements!=='boolean') return falhar('Preferências inválidas')
        for(const chave of Object.keys(estado.preferencias)) estado.preferencias[chave]=params['p_'+chave]
        return json(true)
      }
      if(nome==='obter_palpite_da_liga') {
        if(params.p_match_id!==jogoTerminado)return falhar('Agregado consultado antes do fecho')
        estado.autorizarCentro=!estado.bloquearCentro
        return json(estado.bloquearCentro?null:{total:3,casa:2,empate:1,fora:0,populares:[{casa:1,fora:0,votos:1},{casa:1,fora:1,votos:1},{casa:2,fora:1,votos:1}]})
      }

      if(nome==='obter_duelo') {
        const epocaHistorica='20000000-0000-4000-8000-000000000002'
        const epocas=[{id:epoca,nome:'Época fictícia',teste:false,estado:'active'},{id:epocaHistorica,nome:'Época histórica',teste:false,estado:'completed'}]
        const escolhida=epocas.find(e=>e.id===(params.p_season_id||epoca))
        const participantes=tabela.filter(t=>t.user_id!==user.id).map(t=>({id:t.user_id,nome:t.jogador}))
        const adversarioId=params.p_opponent_id||participantes[0]?.id||null
        if(!escolhida||!participantes.some(p=>p.id===adversarioId)) return json({code:'42501',message:'Perfil indisponível'},403)
        const jogadores=tabela.filter(t=>[user.id,adversarioId].includes(t.user_id)).map(t=>({
          id:t.user_id,nome:t.jogador,pontos:t.pontos,pontuados:t.jogos_pontuados,exatos:t.resultados_exatos,
          soTendencia:2,errados:t.jogos_pontuados-t.resultados_exatos-2,semPrognostico:1
        }))
        const pontosDe=id=>jogadores.find(j=>j.id===id)?.pontos||0
        return json({versao:1,competicaoId:competicao,utilizadorId:user.id,adversarioId,epoca:{id:escolhida.id,nome:escolhida.nome,teste:escolhida.teste},epocas,participantes,jogadores,jornadas:[
          {id:jornadaAnterior,numero:1,nome:'Jornada 1',jogos:6,terminados:6,concluida:true,meusPontos:pontosDe(user.id),outrosPontos:pontosDe(adversarioId)},
          {id:jornada,numero:2,nome:'Jornada 2',jogos:3,terminados:0,concluida:false,meusPontos:0,outrosPontos:0}
        ]})
      }
      if(nome==='obter_perfil_completo') {
        const antiga='20000000-0000-4000-8000-000000000002'
        const alvo=tabela.find(t=>t.user_id===params.p_jogador_id)
        if(!alvo||![epoca,antiga].includes(params.p_season_id))return json({code:'42501',message:'Perfil indisponível'},403)
        const r=tabela.filter(t=>t.user_id!==alvo.user_id).sort((a,b)=>Math.abs(a.pontos-alvo.pontos)-Math.abs(b.pontos-alvo.pontos))[0]
        const lugar=tabela.indexOf(alvo)+1
        const linha={pontos:alvo.pontos,exatos:alvo.resultados_exatos,pontuados:alvo.jogos_pontuados,posicao:lugar,legado:false}
        return json({
          versao:1,competicaoId:competicao,utilizadorId:user.id,jogadorId:alvo.user_id,epocaId:params.p_season_id,
          foto:estado.fotos.get(alvo.user_id)||null,
          recordes:{sequenciaAcertos:2,melhorPosicao:lugar},posicaoHistorica:lugar,
          jornadasCampeao:lugar===1?[{id:jornadaAnterior,numero:1,nome:'Jornada 1',pontos:alvo.pontos,exatos:alvo.resultados_exatos,partilhada:false}]:[],
          rival:{id:r.user_id,nome:r.jogador,pontos:r.pontos,pontosJogador:alvo.pontos,vitorias:alvo.pontos>r.pontos?1:0,empates:alvo.pontos===r.pontos?1:0,derrotas:alvo.pontos<r.pontos?1:0,jornadas:[{id:jornadaAnterior,numero:1,nome:'Jornada 1',pontos:alvo.pontos,pontosRival:r.pontos}]},
          carreira:[{...linha,id:epoca,nome:'Época fictícia',estado:'active',fonte:'jogos',titulo:false},{...linha,id:antiga,nome:'Época histórica',estado:'completed',fonte:'arquivo',titulo:lugar===1}],
          titulos:lugar===1?1:0
        })
      }
      if(nome==='guardar_fotografia_perfil') {
        const f=params.p_imagem
        if(f===null)estado.fotos.delete(user.id)
        else if(typeof f==='string'&&f.startsWith('data:image/jpeg;base64,')&&f.length<=100023)estado.fotos.set(user.id,f)
        else return falhar('Fotografia inválida')
        return json(true)
      }
      if(nome==='obter_conquistas') {
        const t=tabela.find(t=>t.user_id===user.id)
        const e={id:epoca,nome:'Época fictícia',estado:'active'}
        return json({versao:1,competicaoId:competicao,utilizadorId:user.id,epoca:e,epocas:[e],
          exatos:t.resultados_exatos,jogosRegistados:5,objetivoEspecialista:10,primeiroPleno:true,especialista:false,
          jornadasCampeao:t.user_id===ids.admin?[{id:jornadaAnterior,numero:1,nome:'Jornada 1',pontos:t.pontos,exatos:t.resultados_exatos,partilhada:false}]:[]})
      }

      if(nome==='obter_meus_pontos') return json([])
      if(nome==='obter_ultima_jornada_concluida') return json({jornadaId:jornadaAnterior,numero:1,nome:'Jornada 1',pontos:5,jogos:[{acerto:'exato'}],posicaoAnterior:3,posicaoAtual:2})
      if(nome==='obter_painel_classificacao') return json({versao:1,competicaoId:competicao,utilizadorAtual:user.id,geral:tabela,porJornada:tabela,acumulada:tabela,acumuladaAnterior:tabela,jornadas,jogos:jogos.map(j=>({...j,resultado_valido:j.status==='finished'})),jornadaSelecionada:params.p_jornada_id||jornadaAnterior,ultima:jornadas[0],anterior:null})
      if(nome==='obter_resumo_jornada') return json({jornadaId:params.p_jornada_id,pontos:5,total:1,terminados:1,jogos:[],posicaoAnterior:3,posicaoAtual:2})
      if(nome==='obter_mensagens_chat') return json(estado.mensagens.filter(m=>m.match_id===(params.p_match_id??null)))
      if(nome==='enviar_mensagem_chat') {
        estado.mensagens.push({id:'msg-'+estado.mensagens.length,user_id:user.id,jogador:'Jogador de teste',mensagem:params.p_mensagem,criada_em:new Date().toISOString(),match_id:params.p_match_id??null})
        return json(null)
      }
      if(nome==='obter_diagnostico_push' && papel==='admin') return json({contagens:{failed:1,uncertain:2},envioAtivo:false,soAdministradores:true})
    }
    return falhar(method+' '+path)
  })
  return estado
}

export function validarPedidos(estado) {
  assert.deepEqual(estado.inesperados, [], 'Pedidos inesperados ao backend fictício')
}
