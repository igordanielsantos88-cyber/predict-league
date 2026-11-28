-- Testes da migração aplicada ao PostgreSQL descartável do CI.
\set ON_ERROR_STOP on
BEGIN;
DO $$
DECLARE
  a uuid:='00000000-0000-4000-8000-000000000001';
  b uuid:='00000000-0000-4000-8000-000000000002';
  pendente uuid:='00000000-0000-4000-8000-000000000004';
  aberto uuid:='40000000-0000-4000-8000-000000000001';
  encerrado uuid:='40000000-0000-4000-8000-000000000002';
  terminado uuid:='40000000-0000-4000-8000-000000000003';
  cancelado_futuro uuid:='40000000-0000-4000-8000-000000000004';
  cancelado_passado uuid:='40000000-0000-4000-8000-000000000005';
  outra_comp uuid:='40000000-0000-4000-8000-000000000006';
  destino uuid:='40000000-0000-4000-8000-000000000007';
  caso record;
  recusado boolean;
BEGIN
  IF current_database()<>'predict_test' THEN RAISE EXCEPTION 'Base de teste obrigatória'; END IF;
  IF (SELECT count(*) FROM pg_indexes WHERE schemaname='public' AND indexname IN ('chat_messages_match_id_idx','chat_messages_user_id_idx','competition_members_user_id_idx','competitions_created_by_idx','jornadas_season_id_idx','match_reminders_user_id_idx','matches_competition_id_idx','matches_created_by_idx','matches_jornada_id_idx','predictions_user_id_idx','season_standings_user_id_idx'))<>11 THEN RAISE EXCEPTION 'Índices em falta'; END IF;
  IF has_function_privilege('anon','public.check_prediction_rules()','EXECUTE')
    OR has_function_privilege('authenticated','public.check_prediction_rules()','EXECUTE')
    OR has_function_privilege('anon','public.obter_classificacao_ate_jornada(uuid,integer)','EXECUTE') THEN RAISE EXCEPTION 'Privilégio público indevido'; END IF;
  PERFORM set_config('request.jwt.claim.sub','',true);
  EXECUTE 'SET LOCAL ROLE anon';
  IF EXISTS(SELECT 1 FROM public.predictions) OR EXISTS(SELECT 1 FROM public.matches) THEN RAISE EXCEPTION 'Acesso anónimo indevido'; END IF;
  EXECUTE 'RESET ROLE';
  RAISE NOTICE 'APROVADO: índices, privilégios e acesso anónimo';

  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  INSERT INTO public.predictions(match_id,user_id,home_goals,away_goals) VALUES(aberto,a,0,0);
  INSERT INTO public.predictions(match_id,user_id,home_goals,away_goals) VALUES(aberto,a,2,1)
  ON CONFLICT(match_id,user_id) DO UPDATE SET home_goals=excluded.home_goals,away_goals=excluded.away_goals;
  IF NOT EXISTS(SELECT 1 FROM public.predictions WHERE match_id=aberto AND user_id=a AND home_goals=2 AND away_goals=1) THEN RAISE EXCEPTION 'Falhou gravação/alteração válida'; END IF;
  RAISE NOTICE 'APROVADO: gravação 0-0 e upsert antes do prazo';

  FOR caso IN SELECT * FROM (VALUES
    (terminado,a,'Este jogo não está disponível para prognosticar.'),
    (cancelado_futuro,a,'Este jogo não está disponível para prognosticar.'),
    (cancelado_passado,a,'Este jogo não está disponível para prognosticar.'),
    (encerrado,a,'O prazo para este prognóstico terminou.'),
    (outra_comp,a,'Não pertences a esta competição.'),
    (aberto,b,'Só podes registar os teus próprios prognósticos.')
  ) AS t(jogo,utilizador,mensagem)
  LOOP
    recusado:=false;
    BEGIN
      INSERT INTO public.predictions(match_id,user_id,home_goals,away_goals) VALUES(caso.jogo,caso.utilizador,1,1);
    EXCEPTION WHEN raise_exception THEN
      IF SQLERRM<>caso.mensagem THEN RAISE; END IF;
      recusado:=true;
    END;
    IF NOT recusado THEN RAISE EXCEPTION 'Gravação indevida não bloqueada: %',caso.mensagem; END IF;
  END LOOP;
  recusado:=false;
  BEGIN UPDATE public.predictions SET home_goals=4 WHERE match_id=encerrado AND user_id=a;
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM<>'O prazo para este prognóstico terminou.' THEN RAISE; END IF;
    recusado:=true;
  END;
  IF NOT recusado THEN RAISE EXCEPTION 'Alteração fora do prazo permitida'; END IF;
  recusado:=false;
  BEGIN UPDATE public.predictions SET match_id=destino WHERE match_id=aberto AND user_id=a;
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM<>'Não podes transferir um prognóstico para outro utilizador ou jogo.' THEN RAISE; END IF;
    recusado:=true;
  END;
  IF NOT recusado THEN RAISE EXCEPTION 'Transferência não autorizada'; END IF;
  RAISE NOTICE 'APROVADO: cancelados, terminados, prazos, identidade, competição e alteração de jogo';

  IF EXISTS(SELECT 1 FROM public.predictions WHERE user_id=b AND match_id IN(aberto,cancelado_passado)) THEN RAISE EXCEPTION 'Prognósticos alheios privados visíveis'; END IF;
  IF EXISTS(SELECT 1 FROM public.ver_prognosticos_jogo(aberto))
     OR EXISTS(SELECT 1 FROM public.ver_prognosticos_jogo(cancelado_passado))
     OR public.obter_palpite_da_liga(aberto) IS NOT NULL THEN RAISE EXCEPTION 'RPC revelou prognósticos privados'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.ver_prognosticos_jogo(terminado)) OR (public.obter_palpite_da_liga(terminado)->>'total')::integer IS DISTINCT FROM 1 THEN RAISE EXCEPTION 'RPC não revelou jogo terminado'; END IF;
  recusado:=false;
  BEGIN PERFORM public.obter_palpite_da_liga(cancelado_passado);
  EXCEPTION WHEN insufficient_privilege THEN recusado:=true; END;
  IF NOT recusado THEN RAISE EXCEPTION 'Agregado de cancelado não bloqueado'; END IF;
  EXECUTE 'RESET ROLE';
  RAISE NOTICE 'APROVADO: RLS e RPC de visibilidade e agregado';

  PERFORM set_config('request.jwt.claim.sub',pendente::text,true);
  EXECUTE 'SET LOCAL ROLE authenticated';
  recusado:=false;
  BEGIN INSERT INTO public.predictions(match_id,user_id,home_goals,away_goals) VALUES(aberto,pendente,1,0);
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM<>'A tua conta ainda não foi aprovada.' THEN RAISE; END IF;
    recusado:=true;
  WHEN insufficient_privilege THEN recusado:=true;
  END;
  IF NOT recusado THEN RAISE EXCEPTION 'Conta pendente conseguiu prognosticar'; END IF;
  EXECUTE 'RESET ROLE';
  RAISE NOTICE 'APROVADO: conta pendente';

  -- Marcador interno reservado à importação. O teste comprova apenas que
  -- a exceção da transferência autorizada foi mantida na função.
  PERFORM set_config('request.jwt.claim.sub','',true);
  INSERT INTO public.calendar_prediction_transfers VALUES(pg_current_xact_id(),aberto,destino);
  UPDATE public.predictions SET match_id=destino WHERE match_id=aberto AND user_id=a;
  IF NOT EXISTS(SELECT 1 FROM public.predictions WHERE match_id=destino AND user_id=a AND home_goals=2 AND away_goals=1) THEN RAISE EXCEPTION 'Transferência interna deixou de funcionar'; END IF;
  RAISE NOTICE 'APROVADO: preservação da transferência interna';
END $$;
ROLLBACK;
