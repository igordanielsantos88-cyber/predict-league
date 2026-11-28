-- Verificação de consistência dos dados e contratos de leitura.
-- Executar apenas num projeto autorizado, através do SQL Editor/psql como
-- papel com permissão para SET ROLE authenticated. Nunca usar no frontend.
-- Não devolve IDs nem nomes de jogadores, nem cria ou modifica registos.
BEGIN READ ONLY;
SET LOCAL statement_timeout = '20s';
WITH audit AS (
 SELECT pr.id, m.status,m.kickoff,m.home_score,m.away_score,m.is_bonus,ps.points,ps.exact_score,
  CASE WHEN m.status='finished' AND m.home_score IS NOT NULL AND m.away_score IS NOT NULL THEN
  (CASE WHEN pr.home_goals=m.home_score AND pr.away_goals=m.away_score THEN 3 WHEN sign(pr.home_goals::numeric-pr.away_goals)=sign(m.home_score::numeric-m.away_score) THEN 1 ELSE 0 END) * CASE WHEN m.is_bonus THEN 2 ELSE 1 END END AS expected_points,
  (m.status='finished' AND m.home_score IS NOT NULL AND m.away_score IS NOT NULL AND pr.home_goals=m.home_score AND pr.away_goals=m.away_score) as expected_exact,
  ps.prediction_id
 FROM public.predictions pr JOIN public.matches m ON m.id=pr.match_id
 LEFT JOIN public.prediction_scores ps ON ps.prediction_id=pr.id
)
SELECT count(*) AS prognosticos, count(*) FILTER(WHERE expected_points IS NOT NULL) AS pontuados,
 count(*) FILTER(WHERE expected_points IS NOT NULL AND is_bonus) AS bonus_pontuados,
 count(*) FILTER(WHERE expected_points IS DISTINCT FROM points OR expected_exact IS DISTINCT FROM exact_score OR prediction_id IS NULL) AS divergencias,
 count(*) FILTER(WHERE status<>'finished' AND points IS NOT NULL) AS pontos_prematuros,
 (SELECT count(*) FROM public.matches m LEFT JOIN public.seasons s ON s.id=m.season_id WHERE m.season_id IS NULL OR s.competition_id IS DISTINCT FROM m.competition_id) AS jogos_epoca_incoerente,
 (SELECT count(*) FROM public.matches m JOIN public.jornadas j ON j.id=m.jornada_id WHERE j.competition_id IS DISTINCT FROM m.competition_id OR j.season_id IS DISTINCT FROM m.season_id) AS jogos_jornada_incoerente,
 (SELECT count(*) FROM public.matches WHERE status='finished' AND (home_score IS NULL OR away_score IS NULL OR kickoff>now())) AS resultados_invalidos,
 (SELECT count(*) FROM public.competitions c WHERE active AND (SELECT count(*) FROM public.seasons s WHERE s.competition_id=c.id AND s.status='active')<>1) AS competicoes_ativas_sem_epoca_unica,
 (SELECT count(*) FROM (SELECT match_id,user_id FROM public.predictions GROUP BY match_id,user_id HAVING count(*)>1) dup) AS duplicados,
 (SELECT count(*) FROM public.predictions p JOIN public.matches m ON m.id=p.match_id WHERE NOT EXISTS(SELECT 1 FROM public.competition_members cm WHERE cm.competition_id=m.competition_id AND cm.user_id=p.user_id)) AS palpites_sem_inscricao_atual
FROM audit;

DO $validation$
DECLARE
 v record;
 v_expected jsonb;
 v_actual jsonb;
 v_panel jsonb;
 v_stats jsonb;
 v_detail jsonb;
 v_round jsonb;
 v_duel jsonb;
 v_achievements jsonb;
 v_admin uuid;
 v_diagnosis jsonb;
 v_members integer := 0;
 v_mine jsonb;
BEGIN
 IF current_setting('transaction_read_only') <> 'on' THEN RAISE EXCEPTION 'Read-only required'; END IF;
 FOR v IN SELECT cm.user_id,cm.competition_id,s.id AS season_id,s.is_test
 FROM public.competition_members cm JOIN public.profiles p ON p.id=cm.user_id AND p.approval_status='approved'
 JOIN public.seasons s ON s.competition_id=cm.competition_id AND s.status='active'
 ORDER BY cm.competition_id,cm.user_id
 LOOP
   SELECT coalesce(jsonb_object_agg(user_id,jsonb_build_array(points,scored,exacts)),'{}'::jsonb) INTO v_expected FROM (
     SELECT cm.user_id,
       coalesce(sum(CASE WHEN m.status='finished' AND m.home_score IS NOT NULL AND m.away_score IS NOT NULL AND pr.id IS NOT NULL
       THEN (CASE WHEN pr.home_goals=m.home_score AND pr.away_goals=m.away_score THEN 3 WHEN sign(pr.home_goals::numeric-pr.away_goals)=sign(m.home_score::numeric-m.away_score) THEN 1 ELSE 0 END) * CASE WHEN m.is_bonus THEN 2 ELSE 1 END END),0) AS points,
       count(pr.id) FILTER(WHERE m.status='finished' AND m.home_score IS NOT NULL AND m.away_score IS NOT NULL) AS scored,
       count(pr.id) FILTER(WHERE m.status='finished' AND pr.home_goals=m.home_score AND pr.away_goals=m.away_score) AS exacts
     FROM public.competition_members cm JOIN public.profiles p ON p.id=cm.user_id AND p.approval_status='approved'
     LEFT JOIN public.matches m ON m.competition_id=cm.competition_id AND m.season_id=v.season_id
     LEFT JOIN public.predictions pr ON pr.match_id=m.id AND pr.user_id=cm.user_id
     WHERE cm.competition_id=v.competition_id GROUP BY cm.user_id
   ) t;
   v_mine:=v_expected->v.user_id::text;
   IF v_mine IS NULL THEN RAISE EXCEPTION 'Independent ranking missing member'; END IF;
   PERFORM set_config('request.jwt.claim.sub',v.user_id::text,true);
   PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',v.user_id,'role','authenticated')::text,true);
   EXECUTE 'SET LOCAL ROLE authenticated';
   IF current_user<>'authenticated' OR auth.uid() IS DISTINCT FROM v.user_id THEN RAISE EXCEPTION 'Invalid simulated identity'; END IF;
   SELECT coalesce(jsonb_object_agg(c.user_id,jsonb_build_array(c.pontos,c.jogos_pontuados,c.resultados_exatos)),'{}'::jsonb)
   INTO v_actual FROM public.obter_classificacao(v.competition_id) c;
   IF v_actual IS DISTINCT FROM v_expected THEN RAISE EXCEPTION 'Ranking divergence'; END IF;
   SELECT public.obter_painel_classificacao(v.competition_id,NULL) INTO v_panel;
   IF (v_panel->>'versao')::integer IS DISTINCT FROM 1 OR v_panel->>'epocaId' IS DISTINCT FROM v.season_id::text OR v_panel->>'utilizadorAtual' IS DISTINCT FROM v.user_id::text THEN RAISE EXCEPTION 'Ranking panel contract mismatch'; END IF;
   SELECT coalesce(jsonb_object_agg(c->>'user_id',jsonb_build_array((c->>'pontos')::bigint,(c->>'jogos_pontuados')::bigint,(c->>'resultados_exatos')::bigint)),'{}'::jsonb) INTO v_actual FROM jsonb_array_elements(v_panel->'geral') c;
   IF v_actual IS DISTINCT FROM v_expected THEN RAISE EXCEPTION 'Ranking panel divergence'; END IF;
   SELECT public.obter_estatisticas_avancadas(v.competition_id,v.season_id) INTO v_stats;
   IF (v_stats->'resumo'->>'pontos')::bigint IS DISTINCT FROM (v_mine->>0)::bigint OR
      (v_stats->'resumo'->>'jogosPontuados')::bigint IS DISTINCT FROM (v_mine->>1)::bigint OR
      (v_stats->'resumo'->>'exatos')::bigint IS DISTINCT FROM (v_mine->>2)::bigint THEN RAISE EXCEPTION 'Statistics divergence'; END IF;
   SELECT public.obter_desempenho_prognosticos(v.competition_id,v.season_id) INTO v_detail;
   IF jsonb_typeof(v_detail->'equipas') IS DISTINCT FROM 'array' OR jsonb_typeof(v_detail->'competicoes') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Performance response invalid'; END IF;
   SELECT public.obter_ultima_jornada_concluida(v.competition_id) INTO v_round;
   IF v_round IS NOT NULL AND (v_round->>'total')::integer IS DISTINCT FROM (v_round->>'terminados')::integer THEN RAISE EXCEPTION 'Latest round not completed'; END IF;
   SELECT public.obter_duelo(v.competition_id,NULL,v.season_id) INTO v_duel;
   IF jsonb_typeof(v_duel) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Duel response invalid'; END IF;
   IF NOT v.is_test THEN
     SELECT public.obter_conquistas(v.competition_id,v.season_id) INTO v_achievements;
     IF jsonb_typeof(v_achievements) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Achievements response invalid'; END IF;
   END IF;
   EXECUTE 'RESET ROLE';
   v_members:=v_members+1;
 END LOOP;
 IF v_members=0 THEN RAISE EXCEPTION 'No approved memberships to verify'; END IF;
 PERFORM set_config('predict.validation.members',v_members::text,true);
 SELECT id INTO STRICT v_admin FROM public.profiles WHERE role='admin' AND approval_status='approved' LIMIT 1;
 PERFORM set_config('request.jwt.claim.sub',v_admin::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',v_admin,'role','authenticated')::text,true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 SELECT public.obter_diagnostico_push() INTO v_diagnosis;
 IF jsonb_typeof(v_diagnosis->'contagens') IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Admin diagnosis response invalid'; END IF;
 EXECUTE 'RESET ROLE';
END
$validation$;
SELECT current_setting('predict.validation.members')::integer AS inscricoes_validadas,'APROVADO: classificacao, painel, estatisticas, desempenho, resumo, duelo, conquistas e diagnostico' AS resultado;
ROLLBACK;
