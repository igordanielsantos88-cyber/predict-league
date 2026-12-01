BEGIN;

CREATE SCHEMA predict_competicao;
REVOKE ALL ON SCHEMA predict_competicao FROM PUBLIC, anon, authenticated;

ALTER TABLE public.push_notification_preferences
  ADD COLUMN challenge_invites boolean NOT NULL DEFAULT false,
  ADD COLUMN challenge_results boolean NOT NULL DEFAULT false,
  ADD COLUMN achievements boolean NOT NULL DEFAULT false;

CREATE TABLE predict_competicao.desafios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  jornada_id uuid NOT NULL REFERENCES public.jornadas(id) ON DELETE CASCADE,
  autor uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  adversario uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  decisao text NOT NULL DEFAULT 'pendente' CHECK (decisao IN ('pendente','aceite','recusado','retirado')),
  prazo timestamptz NOT NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  CHECK (autor <> adversario)
);
ALTER TABLE predict_competicao.desafios ENABLE ROW LEVEL SECURITY;
CREATE UNIQUE INDEX desafios_par_jornada ON predict_competicao.desafios
  (jornada_id, least(autor, adversario), greatest(autor, adversario));
CREATE INDEX desafios_autor ON predict_competicao.desafios(autor, criado_em DESC);
CREATE INDEX desafios_adversario ON predict_competicao.desafios(adversario, criado_em DESC);

CREATE TABLE predict_competicao.avisos_registados (
  utilizador uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  chave text NOT NULL,
  PRIMARY KEY (utilizador, chave)
);
ALTER TABLE predict_competicao.avisos_registados ENABLE ROW LEVEL SECURITY;

CREATE VIEW predict_competicao.jogos AS
  SELECT m.*, (m.status='finished' AND m.home_score>=0 AND m.away_score>=0
    AND m.kickoff<=now()) IS TRUE AS publicado
  FROM public.matches m;

CREATE VIEW predict_competicao.membros AS
  SELECT cm.competition_id, p.id, coalesce(nullif(p.display_name,''),'Jogador') AS nome
  FROM public.competition_members cm JOIN public.profiles p ON p.id=cm.user_id
  WHERE p.approval_status='approved';

CREATE FUNCTION predict_competicao.exigir_membro(p_competicao uuid, p_conta uuid)
RETURNS void LANGUAGE plpgsql STABLE SET search_path=''
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM predict_competicao.membros
                 WHERE competition_id=p_competicao AND id=p_conta) THEN
    RAISE EXCEPTION 'Participante indisponível nesta competição.' USING ERRCODE='42501';
  END IF;
END;
$$;

CREATE FUNCTION public.obter_forma_recente(p_competition_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=''
AS $$
BEGIN
  PERFORM predict_competicao.exigir_membro(p_competition_id,auth.uid());
  RETURN (
    WITH recentes AS MATERIALIZED (
      SELECT m.id, m.home_team, m.away_team, m.kickoff
      FROM predict_competicao.jogos m JOIN public.seasons s ON s.id=m.season_id
      WHERE m.competition_id=p_competition_id AND s.competition_id=p_competition_id
        AND s.status='active' AND m.publicado
      ORDER BY m.kickoff DESC,m.id DESC LIMIT 5
    ), totais AS (
      SELECT a.id,a.nome,coalesce(sum(ps.points),0) AS pontos,
        count(*) FILTER (WHERE ps.exact_score AND ps.points IS NOT NULL) AS exatos,
        jsonb_agg(ps.points ORDER BY r.kickoff,r.id) AS jogos
      FROM predict_competicao.membros a CROSS JOIN recentes r
      LEFT JOIN public.prediction_scores ps ON ps.match_id=r.id AND ps.user_id=a.id
      WHERE a.competition_id=p_competition_id GROUP BY a.id,a.nome
    ), tabela AS (
      SELECT *, rank() OVER (ORDER BY pontos DESC,exatos DESC) AS lugar FROM totais
    )
    SELECT jsonb_build_object('competicaoId',p_competition_id,'utilizadorId',auth.uid(),
      'jogos',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'casa',home_team,'fora',away_team)
        ORDER BY kickoff,id) FROM recentes),'[]'::jsonb),
      'jogadores',coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY lugar,nome,id) FROM tabela t),'[]'::jsonb))
  );
END;
$$;

CREATE FUNCTION predict_competicao.sequencias(p_competicao uuid,p_epoca uuid,p_jogador uuid DEFAULT NULL)
RETURNS TABLE (jogador uuid, atual bigint, maxima bigint, exatos bigint)
LANGUAGE sql STABLE SET search_path=''
AS $$
  WITH jogos AS MATERIALIZED (
    SELECT id,kickoff FROM predict_competicao.jogos
    WHERE season_id=p_epoca AND competition_id=p_competicao AND publicado
  ), marcas AS (
    SELECT a.id AS jogador,m.kickoff,m.id,coalesce(ps.points>0,false) AS acertou,
      coalesce(ps.exact_score AND ps.points IS NOT NULL,false) AS exato
    FROM predict_competicao.membros a CROSS JOIN jogos m
    LEFT JOIN public.prediction_scores ps ON ps.match_id=m.id AND ps.user_id=a.id
    WHERE a.competition_id=p_competicao AND (p_jogador IS NULL OR a.id=p_jogador)
  ), grupos AS (
    SELECT *,count(*) FILTER(WHERE NOT acertou) OVER w AS falhas,
      count(*) FILTER(WHERE NOT exato) OVER w AS falhas_exatas
    FROM marcas WINDOW w AS (PARTITION BY jogador ORDER BY kickoff DESC,id DESC ROWS UNBOUNDED PRECEDING)
  ), pontos AS (
    SELECT g.jogador,falhas,count(*) AS tamanho FROM grupos g WHERE acertou GROUP BY g.jogador,falhas
  ), plenos AS (
    SELECT g.jogador,count(*) AS tamanho FROM grupos g WHERE exato GROUP BY g.jogador,falhas_exatas
  )
  SELECT a.id,coalesce(max(p.tamanho) FILTER(WHERE p.falhas=0),0),coalesce(max(p.tamanho),0),
    coalesce((SELECT max(e.tamanho) FROM plenos e WHERE e.jogador=a.id),0)
  FROM predict_competicao.membros a LEFT JOIN pontos p ON p.jogador=a.id
  WHERE a.competition_id=p_competicao AND (p_jogador IS NULL OR a.id=p_jogador)
  GROUP BY a.id;
$$;

CREATE FUNCTION public.obter_sequencia_atual(p_competition_id uuid,p_season_id uuid,p_player_id uuid)
RETURNS bigint LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=''
AS $$
BEGIN
  PERFORM predict_competicao.exigir_membro(p_competition_id,auth.uid());
  PERFORM predict_competicao.exigir_membro(p_competition_id,p_player_id);
  IF NOT EXISTS (SELECT 1 FROM public.seasons s WHERE s.id=p_season_id
    AND s.competition_id=p_competition_id AND s.status IN ('active','completed')) THEN
    RAISE EXCEPTION 'Época indisponível.' USING ERRCODE='42501';
  END IF;
  RETURN (SELECT atual FROM predict_competicao.sequencias(p_competition_id,p_season_id,p_player_id));
END;
$$;

CREATE FUNCTION predict_competicao.distincoes(p_competicao uuid,p_epoca uuid)
RETURNS TABLE (tipo text,inicio date,jogador uuid,nome text,pontos bigint,exatos bigint)
LANGUAGE sql STABLE SET search_path=''
AS $$
  WITH jogos AS (
    SELECT m.id,p.tipo,date_trunc(p.tipo,m.kickoff AT TIME ZONE 'Europe/Lisbon')::date AS inicio,
      p.duracao,m.publicado
    FROM predict_competicao.jogos m
    CROSS JOIN (VALUES ('week',interval '1 week'),('month',interval '1 month')) p(tipo,duracao)
    WHERE m.competition_id=p_competicao AND m.season_id=p_epoca AND m.status<>'cancelled'
  ), periodos AS (
    SELECT j.tipo,j.inicio FROM jogos j GROUP BY j.tipo,j.inicio,j.duracao
    HAVING bool_and(j.publicado) AND j.inicio+j.duracao<=now() AT TIME ZONE 'Europe/Lisbon'
  ), totais AS (
    SELECT j.tipo,j.inicio,a.id,a.nome,sum(ps.points) AS pontos,
      count(*) FILTER(WHERE ps.exact_score) AS exatos
    FROM periodos p JOIN jogos j USING (tipo,inicio)
    JOIN public.prediction_scores ps ON ps.match_id=j.id AND ps.points IS NOT NULL
    JOIN predict_competicao.membros a ON a.id=ps.user_id AND a.competition_id=p_competicao
    GROUP BY j.tipo,j.inicio,a.id,a.nome HAVING sum(ps.points)>0
  ), lugares AS (
    SELECT t.*,rank() OVER(PARTITION BY t.tipo,t.inicio ORDER BY t.pontos DESC,t.exatos DESC) AS lugar
    FROM totais t
  )
  SELECT l.tipo,l.inicio,l.id,l.nome,l.pontos,l.exatos FROM lugares l WHERE l.lugar=1;
$$;

CREATE FUNCTION public.obter_distincoes(p_competition_id uuid,p_season_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=''
AS $$
BEGIN
  PERFORM predict_competicao.exigir_membro(p_competition_id,auth.uid());
  IF NOT EXISTS (SELECT 1 FROM public.seasons s WHERE s.id=p_season_id
    AND s.competition_id=p_competition_id AND s.status IN ('active','completed') AND NOT s.is_test) THEN
    RAISE EXCEPTION 'Época oficial indisponível.' USING ERRCODE='42501';
  END IF;
  RETURN jsonb_build_object(
    'medalhas',(SELECT jsonb_build_object('sequencia',maxima,'exatos',exatos)
      FROM predict_competicao.sequencias(p_competition_id,p_season_id,auth.uid())),
    'distincoes',coalesce((SELECT jsonb_agg(to_jsonb(d) ORDER BY d.inicio DESC,d.tipo,d.nome,d.jogador)
      FROM predict_competicao.distincoes(p_competition_id,p_season_id) d),'[]'::jsonb));
END;
$$;

CREATE VIEW predict_competicao.jornadas AS
  SELECT j.id,j.season_id,j.competition_id,coalesce(j.nome,'Jornada '||j.numero) AS nome,
    min(m.kickoff) FILTER (WHERE m.status<>'cancelled') AS primeiro_jogo,
    count(*) FILTER (WHERE m.status<>'cancelled') AS jogos,
    bool_and(m.status='scheduled' AND m.kickoff>now()) FILTER (WHERE m.status<>'cancelled') AS futura,
    bool_and(m.publicado) FILTER (WHERE m.status<>'cancelled') AS concluida
  FROM public.jornadas j JOIN predict_competicao.jogos m
    ON m.jornada_id=j.id AND m.season_id=j.season_id AND m.competition_id=j.competition_id
  GROUP BY j.id;

CREATE FUNCTION predict_competicao.proxima_jornada(p_competicao uuid)
RETURNS SETOF predict_competicao.jornadas LANGUAGE sql STABLE SET search_path=''
AS $$
  SELECT j.* FROM predict_competicao.jornadas j JOIN public.seasons s ON s.id=j.season_id
  WHERE j.competition_id=p_competicao AND s.competition_id=p_competicao AND s.status='active'
    AND NOT s.is_test AND j.futura
  ORDER BY j.primeiro_jogo,j.id LIMIT 1;
$$;

CREATE VIEW predict_competicao.resultados_desafios AS
  SELECT d.id,d.autor,d.adversario,d.criado_em,base.id AS jornada_id,base.competition_id,base.season_id,coalesce(base.nome,'Jornada '||base.numero) AS jornada,
    a.nome AS autor_nome,b.nome AS adversario_nome,
    least(d.prazo,j.primeiro_jogo) AS prazo,
    CASE
      WHEN d.decisao IN ('retirado','recusado') THEN d.decisao
      WHEN j.jogos IS NULL OR j.jogos=0 THEN 'anulado'
      WHEN d.decisao='pendente' AND least(d.prazo,j.primeiro_jogo)<=now() THEN 'expirado'
      WHEN d.decisao='aceite' AND j.concluida THEN 'concluido'
      ELSE d.decisao
    END AS estado,
    CASE WHEN d.decisao='aceite' AND j.concluida THEN coalesce(t.autor_pontos,0) END AS autor_pontos,
    CASE WHEN d.decisao='aceite' AND j.concluida THEN coalesce(t.adversario_pontos,0) END AS adversario_pontos
  FROM predict_competicao.desafios d
  JOIN public.jornadas base ON base.id=d.jornada_id
  JOIN predict_competicao.membros a ON a.id=d.autor AND a.competition_id=base.competition_id
  JOIN predict_competicao.membros b ON b.id=d.adversario AND b.competition_id=base.competition_id
  LEFT JOIN predict_competicao.jornadas j ON j.id=base.id
  LEFT JOIN LATERAL (
    SELECT sum(ps.points) FILTER(WHERE ps.user_id=d.autor) AS autor_pontos,
      sum(ps.points) FILTER(WHERE ps.user_id=d.adversario) AS adversario_pontos
    FROM predict_competicao.jogos m JOIN public.prediction_scores ps ON ps.match_id=m.id
    WHERE m.jornada_id=base.id AND m.season_id=base.season_id AND m.competition_id=base.competition_id
      AND m.publicado AND d.decisao='aceite' AND j.concluida AND ps.user_id IN (d.autor,d.adversario)
  ) t ON true;

CREATE FUNCTION predict_competicao.avisar(p_conta uuid,p_chave text,p_tipo text,p_titulo text,p_mensagem text,p_emitir boolean DEFAULT true)
RETURNS void LANGUAGE plpgsql SET search_path=''
AS $$
BEGIN
  INSERT INTO predict_competicao.avisos_registados VALUES(p_conta,p_chave) ON CONFLICT DO NOTHING;
  IF FOUND AND p_emitir AND EXISTS (
    SELECT 1 FROM public.push_notification_preferences p WHERE p.user_id=p_conta
      AND CASE p_tipo WHEN 'challenge_invite' THEN p.challenge_invites
        WHEN 'challenge_result' THEN p.challenge_results WHEN 'achievement' THEN p.achievements ELSE false END
  ) THEN
    INSERT INTO public.notifications(user_id,title,message,type)
    VALUES(p_conta,p_titulo,p_mensagem,p_tipo);
  END IF;
END;
$$;

CREATE FUNCTION public.obter_desafios_jornada(p_competition_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=''
AS $$
BEGIN
  PERFORM predict_competicao.exigir_membro(p_competition_id,auth.uid());
  RETURN jsonb_build_object('utilizadorId',auth.uid(),
    'proxima',(SELECT jsonb_build_object('id',id,'nome',nome,'prazo',primeiro_jogo,'epocaId',season_id)
      FROM predict_competicao.proxima_jornada(p_competition_id)),
    'desafios',coalesce((SELECT jsonb_agg(to_jsonb(d) ORDER BY d.criado_em DESC,d.id)
      FROM (SELECT * FROM predict_competicao.resultados_desafios
        WHERE competition_id=p_competition_id AND auth.uid() IN (autor,adversario)
        ORDER BY (estado IN ('pendente','aceite')) DESC,criado_em DESC,id LIMIT 60) d),'[]'::jsonb));
END;
$$;

CREATE FUNCTION public.convidar_para_jornada(p_competition_id uuid,p_jornada_id uuid,p_adversario uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE
  v_conta uuid := auth.uid();
  v_jornada predict_competicao.jornadas%ROWTYPE;
  v_id uuid;
BEGIN
  PERFORM predict_competicao.exigir_membro(p_competition_id,v_conta);
  PERFORM predict_competicao.exigir_membro(p_competition_id,p_adversario);
  IF p_adversario=v_conta THEN
    RAISE EXCEPTION 'Escolhe outro participante.' USING ERRCODE='22023';
  END IF;

  SELECT * INTO v_jornada FROM predict_competicao.proxima_jornada(p_competition_id);
  IF v_jornada.id IS DISTINCT FROM p_jornada_id OR v_jornada.id IS NULL OR v_jornada.primeiro_jogo<=clock_timestamp() THEN
    RAISE EXCEPTION 'Já não podes desafiar para esta jornada.' USING ERRCODE='22023';
  END IF;

  INSERT INTO predict_competicao.desafios(jornada_id,autor,adversario,prazo)
  VALUES (v_jornada.id,v_conta,p_adversario,v_jornada.primeiro_jogo) ON CONFLICT DO NOTHING
  RETURNING id INTO v_id;
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'Já existe um desafio entre estes jogadores para esta jornada.' USING ERRCODE='23505';
  END IF;
  PERFORM predict_competicao.avisar(p_adversario,'convite:'||v_id,'challenge_invite','Convite para um desafio',
    (SELECT nome FROM predict_competicao.membros WHERE competition_id=p_competition_id AND id=v_conta)
    ||' desafiou-te para '||v_jornada.nome||'. Podes responder em Duelo.');
  RETURN v_id;
END;
$$;

CREATE FUNCTION public.responder_desafio_jornada(p_competition_id uuid,p_desafio_id uuid,p_decisao text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE
  v_conta uuid := auth.uid();
  v_desafio predict_competicao.resultados_desafios%ROWTYPE;
BEGIN
  PERFORM predict_competicao.exigir_membro(p_competition_id,v_conta);
  IF p_decisao IS NULL OR p_decisao NOT IN ('aceite','recusado','retirado') THEN
    RAISE EXCEPTION 'Resposta inválida.' USING ERRCODE='22023';
  END IF;
  PERFORM 1 FROM predict_competicao.desafios d WHERE d.id=p_desafio_id AND v_conta IN (d.autor,d.adversario) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Desafio indisponível.' USING ERRCODE='42501'; END IF;

  SELECT * INTO v_desafio FROM predict_competicao.resultados_desafios
  WHERE id=p_desafio_id AND competition_id=p_competition_id AND v_conta IN (autor,adversario);
  IF NOT FOUND OR (CASE WHEN p_decisao='retirado' THEN v_desafio.autor ELSE v_desafio.adversario END)<>v_conta THEN
    RAISE EXCEPTION 'Desafio indisponível.' USING ERRCODE='42501';
  END IF;
  IF v_desafio.estado<>'pendente' OR v_desafio.prazo<=clock_timestamp() THEN
    RAISE EXCEPTION 'O convite já não está pendente.' USING ERRCODE='22023';
  END IF;

  UPDATE predict_competicao.desafios SET decisao=p_decisao WHERE id=p_desafio_id;
  RETURN true;
END;
$$;

CREATE OR REPLACE FUNCTION public.obter_preferencias_push()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=''
AS $$
  SELECT jsonb_build_object('conta',p.id,
    'new_matches',coalesce(pref.new_matches,true),'reminders',coalesce(pref.reminders,true),
    'results',coalesce(pref.results,true),'challenge_invites',coalesce(pref.challenge_invites,false),
    'challenge_results',coalesce(pref.challenge_results,false),'achievements',coalesce(pref.achievements,false))
  FROM public.profiles p LEFT JOIN public.push_notification_preferences pref ON pref.user_id=p.id
  WHERE p.id=auth.uid() AND p.approval_status='approved';
$$;

CREATE FUNCTION public.guardar_preferencias_push(p_conta uuid,p_new_matches boolean,p_reminders boolean,p_results boolean,
  p_challenge_invites boolean,p_challenge_results boolean,p_achievements boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
BEGIN
  PERFORM public.guardar_preferencias_push(p_conta,p_new_matches,p_reminders,p_results);
  UPDATE public.push_notification_preferences SET challenge_invites=p_challenge_invites,
    challenge_results=p_challenge_results,achievements=p_achievements WHERE user_id=p_conta;
  RETURN true;
END;
$$;

CREATE FUNCTION predict_competicao.processar_avisos(p_emitir boolean DEFAULT true)
RETURNS void LANGUAGE plpgsql SET search_path=''
AS $$
DECLARE
  evento record;
BEGIN
  IF NOT pg_try_advisory_xact_lock(hashtext('predict-league-competitividade')::bigint) THEN RETURN; END IF;
  FOR evento IN
    SELECT d.id,d.jornada,r.conta FROM predict_competicao.resultados_desafios d
    CROSS JOIN LATERAL (VALUES (d.autor),(d.adversario)) r(conta)
    WHERE d.estado='concluido' AND NOT EXISTS (
      SELECT 1 FROM predict_competicao.avisos_registados a WHERE a.utilizador=r.conta AND a.chave='resultado:'||d.id)
  LOOP
    PERFORM predict_competicao.avisar(evento.conta,'resultado:'||evento.id,'challenge_result','Desafio concluído',
      evento.jornada||' foi fechada. Consulta o resultado em Duelo.',p_emitir);
  END LOOP;

  FOR evento IN
    WITH epocas AS MATERIALIZED (
      SELECT id,competition_id FROM public.seasons WHERE status='active' AND NOT is_test
    ), conquistas AS (
      SELECT q.jogador AS conta,'medalha:'||s.id||':'||m.tipo AS chave,'Nova medalha' AS titulo,
        'Conquistaste a medalha '||m.nome||'. Consulta-a em Conquistas.' AS mensagem
      FROM epocas s CROSS JOIN LATERAL predict_competicao.sequencias(s.competition_id,s.id) q
      CROSS JOIN LATERAL (VALUES ('forma','Em forma',q.maxima>=5),('plenos','Três plenos',q.exatos>=3)) m(tipo,nome,obtida)
      WHERE m.obtida
      UNION ALL
      SELECT d.jogador,'distincao:'||s.id||':'||d.tipo||':'||d.inicio,
        CASE d.tipo WHEN 'week' THEN 'Jogador da Semana' ELSE 'Jogador do Mês' END,
        'A tua distinção está disponível em Conquistas.'
      FROM epocas s CROSS JOIN LATERAL predict_competicao.distincoes(s.competition_id,s.id) d
    )
    SELECT * FROM conquistas c WHERE NOT EXISTS (
      SELECT 1 FROM predict_competicao.avisos_registados a WHERE a.utilizador=c.conta AND a.chave=c.chave)
  LOOP
    PERFORM predict_competicao.avisar(evento.conta,evento.chave,'achievement',evento.titulo,evento.mensagem,p_emitir);
  END LOOP;
END;
$$;

REVOKE ALL ON ALL TABLES IN SCHEMA predict_competicao FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA predict_competicao FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.obter_forma_recente(uuid),public.obter_sequencia_atual(uuid,uuid,uuid),
  public.obter_distincoes(uuid,uuid),public.obter_desafios_jornada(uuid),
  public.convidar_para_jornada(uuid,uuid,uuid),public.responder_desafio_jornada(uuid,uuid,text),
  public.guardar_preferencias_push(uuid,boolean,boolean,boolean,boolean,boolean,boolean)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.obter_forma_recente(uuid),public.obter_sequencia_atual(uuid,uuid,uuid),
  public.obter_distincoes(uuid,uuid),public.obter_desafios_jornada(uuid),
  public.convidar_para_jornada(uuid,uuid,uuid),public.responder_desafio_jornada(uuid,uuid,text),
  public.guardar_preferencias_push(uuid,boolean,boolean,boolean,boolean,boolean,boolean) TO authenticated;

-- Regista as conquistas já apuradas antes da publicação, sem emitir avisos históricos.
SELECT predict_competicao.processar_avisos(false);
SELECT cron.schedule('predict-league-competitividade','4-59/5 * * * *',
  'SELECT predict_competicao.processar_avisos()');

NOTIFY pgrst,'reload schema';
COMMIT;
