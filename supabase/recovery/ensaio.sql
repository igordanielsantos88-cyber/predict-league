BEGIN;
DO $$
DECLARE
 a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid();
 s uuid:=gen_random_uuid(); j uuid:=gen_random_uuid(); m uuid:=gen_random_uuid();
 lista jsonb; item jsonb; fila uuid; token uuid;
BEGIN
 IF current_setting('pl.isolated',true) IS DISTINCT FROM 'pglite' OR EXISTS (SELECT 1 FROM profiles)
 THEN RAISE EXCEPTION 'Base isolada vazia obrigatória'; END IF;
 IF has_function_privilege('anon','public.obter_estado_recolha_marcadores(uuid)','EXECUTE') OR
 has_function_privilege('authenticated','public.reservar_envio_push()','EXECUTE')
 THEN RAISE EXCEPTION 'Permissões'; END IF;
 INSERT INTO auth.users VALUES(a,'admin@example.invalid','{}'),(b,'jogador@example.invalid','{}');
 UPDATE profiles SET approval_status='approved',role=case when id=a then 'admin' else 'participant' end;
 INSERT INTO competitions(id,name) VALUES(c,'Ensaio');
 INSERT INTO competition_members(competition_id,user_id) VALUES(c,b),(c,a);
 INSERT INTO seasons(id,competition_id,name,status) VALUES(s,c,'Local','active');
 INSERT INTO jornadas(id,competition_id,numero,season_id) VALUES(j,c,1,s);
 INSERT INTO push_dispatch_settings(enabled,admin_only,activated_at) VALUES(true,false,now()-interval '1 minute');
 INSERT INTO push_subscriptions(user_id,endpoint,p256dh,auth) VALUES(b,'https://example.invalid/local',repeat('A',87),repeat('B',22));
 INSERT INTO matches(id,competition_id,season_id,jornada_id,home_team,away_team,kickoff,football_data_match_id,football_data_competition)
 VALUES(m,c,s,j,'Casa','Fora',now()+interval '1 day',123,'PL');
 UPDATE push_delivery_queue SET available_at=now() WHERE status='pending';
 item:=public.reservar_envio_push();
 fila:=(item->>'id')::uuid; token:=(item->>'claimToken')::uuid;
 IF fila IS NULL OR public.reservar_envio_push() IS NOT NULL THEN RAISE EXCEPTION 'Reserva'; END IF;
 IF public.concluir_envio_push(fila,gen_random_uuid(),'accepted',201,NULL,NULL,NULL) THEN RAISE EXCEPTION 'Token inválido'; END IF;
 IF NOT public.concluir_envio_push(fila,token,'pending',429,'rate_limited',NULL,NULL)
 OR public.reservar_envio_push() IS NOT NULL THEN RAISE EXCEPTION 'Recuo 429'; END IF;
 UPDATE push_delivery_queue SET available_at=now() WHERE id=fila;
 item:=public.reservar_envio_push();
 IF (item->>'id')::uuid IS DISTINCT FROM fila OR (item->>'claimToken')::uuid=token THEN RAISE EXCEPTION 'Nova tentativa'; END IF;
 token:=(item->>'claimToken')::uuid;
 IF NOT public.concluir_envio_push(fila,token,'accepted',201,NULL,NULL,NULL) THEN RAISE EXCEPTION 'Aceitação'; END IF;
 IF public.concluir_envio_push(fila,token,'accepted',201,NULL,NULL,NULL) THEN RAISE EXCEPTION 'Duplicado'; END IF;
 PERFORM set_config('request.jwt.claim.sub',b::text,true);
 SET LOCAL ROLE authenticated;
 INSERT INTO public.predictions(match_id,user_id,home_goals,away_goals) VALUES(m,b,2,1);
 BEGIN
  PERFORM public.obter_estado_recolha_marcadores(s);
  RAISE EXCEPTION 'Acesso indevido';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 RESET ROLE;
 UPDATE matches SET kickoff=now()-interval '3 hours' WHERE id=m;
 SET LOCAL ROLE authenticated;
 BEGIN
  UPDATE predictions SET home_goals=3 WHERE match_id=m;
  RAISE EXCEPTION 'Alteração tardia aceite';
 EXCEPTION WHEN raise_exception THEN
  IF SQLERRM <> 'O prazo para este prognóstico terminou.' THEN RAISE; END IF;
 END;
 RESET ROLE;
 INSERT INTO calendar_result_reviews VALUES(m,123,now()-interval '20 min',2,1,false);
 PERFORM set_config('request.jwt.claim.sub',a::text,true);
 SET LOCAL ROLE authenticated;
 lista:=public.obter_estado_recolha_marcadores(s);
 IF (lista#>>'{porRever,0,consultadoEm}')::timestamptz IS DISTINCT FROM now()-interval '20 min'
 OR (SELECT status FROM matches WHERE id=m) IS DISTINCT FROM 'scheduled' THEN RAISE EXCEPTION 'Revisão'; END IF;
 UPDATE matches SET status='finished',home_score=2,away_score=1 WHERE id=m;
 lista:=public.obter_estado_recolha_marcadores(s);
 PERFORM set_config('request.jwt.claim.sub',b::text,true);
 IF (SELECT points FROM public.obter_meus_pontos() WHERE match_id=m) IS DISTINCT FROM 3
 OR lista->'porRever' IS DISTINCT FROM '[]'::jsonb
 THEN RAISE EXCEPTION 'Pontuação ou revisão'; END IF;
 PERFORM public.obter_classificacao(c);
 RESET ROLE;
 -- Exercitar o limite de repetição com a notificação do resultado.
 FOR tentativa IN 1..3 LOOP
  UPDATE push_delivery_queue SET available_at=now() WHERE status='pending';
  item:=public.reservar_envio_push();
  fila:=(item->>'id')::uuid; token:=(item->>'claimToken')::uuid;
  IF fila IS NULL OR NOT public.concluir_envio_push(fila,token,'pending',429,'rate_limited',NULL,NULL)
  THEN RAISE EXCEPTION 'Repetição %',tentativa; END IF;
 END LOOP;
 IF (SELECT status FROM push_delivery_queue WHERE id=fila) IS DISTINCT FROM 'failed'
 OR (SELECT attempts FROM push_delivery_queue WHERE id=fila) IS DISTINCT FROM 3
 THEN RAISE EXCEPTION 'Limite de tentativas'; END IF;
 RESET ROLE;
END $$;
ROLLBACK;
