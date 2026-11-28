\set ON_ERROR_STOP on
BEGIN;
DO $$
DECLARE
 a uuid:='00000000-0000-4000-8000-000000000001';
 b uuid:='00000000-0000-4000-8000-000000000002';
 d uuid:='00000000-0000-4000-8000-000000000004';
 pendente uuid:='00000000-0000-4000-8000-000000000005';
 comp uuid:='10000000-0000-4000-8000-000000000001';
 outra uuid:='10000000-0000-4000-8000-000000000002';
 epoca uuid:='20000000-0000-4000-8000-000000000001';
 arquivo uuid:='20000000-0000-4000-8000-000000000002';
 legado uuid:='20000000-0000-4000-8000-000000000003';
 teste uuid:='20000000-0000-4000-8000-000000000004';
 foto text:='data:image/jpeg;base64,'||encode(decode('ffd8ff00ffd9','hex'),'base64');
 resposta jsonb; linha jsonb; negado boolean;
BEGIN
 IF current_database()<>'predict_profiles_test' THEN RAISE EXCEPTION 'Base de teste obrigatória'; END IF;
 IF has_function_privilege('anon','public.obter_perfil_completo(uuid,uuid,uuid)','execute')
  OR has_function_privilege('anon','public.guardar_fotografia_perfil(uuid,text)','execute')
  OR has_table_privilege('authenticated','predict_profiles.avatars','select')
  OR has_table_privilege('authenticated','predict_profiles.avatars','insert')
  OR NOT (SELECT relrowsecurity FROM pg_class WHERE oid='predict_profiles.avatars'::regclass)
 THEN RAISE EXCEPTION 'Privilégio indevido'; END IF;
 PERFORM set_config('request.jwt.claim.sub',a::text,true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 SELECT public.obter_perfil_completo(comp,a,epoca) INTO resposta;
 IF (resposta->'recordes'->>'sequenciaAcertos')::int<>3 OR (resposta->'recordes'->>'melhorPosicao')::int<>1
   OR jsonb_array_length(resposta->'jornadasCampeao')<>1 OR resposta->'rival'->>'id'<>b::text
   OR (resposta->'rival'->>'vitorias')::int<>1 OR (resposta->'rival'->>'derrotas')::int<>0
   OR (resposta->>'titulos')::int<>1 OR jsonb_array_length(resposta->'carreira')<>3
 THEN RAISE EXCEPTION 'Recordes, troféus, rivalidade ou carreira incoerentes: %',resposta; END IF;
 SELECT value INTO linha FROM jsonb_array_elements(resposta->'carreira') WHERE value->>'id'=epoca::text;
 IF (linha->>'pontos')::int<>7 OR (linha->>'exatos')::int<>2 THEN RAISE EXCEPTION 'Pontos futuros/estranhos incluídos'; END IF;
 SELECT value INTO linha FROM jsonb_array_elements(resposta->'carreira') WHERE value->>'id'=legado::text;
 IF linha->>'fonte'<>'sem-dados' OR linha->>'pontos' IS NOT NULL OR (linha->>'titulo')::boolean OR NOT (linha->>'legado')::boolean THEN RAISE EXCEPTION 'Legado atribuído por nome'; END IF;
 SELECT public.obter_perfil_completo(comp,b,epoca) INTO resposta;
 IF resposta->>'jogadorId'<>b::text OR jsonb_array_length(resposta->'jornadasCampeao')<>0 THEN RAISE EXCEPTION 'Perfil rival incoerente'; END IF;
 SELECT public.obter_perfil_completo(comp,a,arquivo) INTO resposta;
 IF (resposta->>'posicaoHistorica')::int<>1 THEN RAISE EXCEPTION 'Arquivo sem posição'; END IF;
 SELECT public.obter_perfil_completo(comp,a,teste) INTO resposta;
 IF jsonb_array_length(resposta->'jornadasCampeao')<>0 OR jsonb_array_length(resposta->'carreira')<>3 THEN RAISE EXCEPTION 'Época teste conta para carreira oficial'; END IF;
 RAISE NOTICE 'APROVADO: recordes, troféus, rivalidade, histórico, arquivo por UUID e exclusão de jogos futuros';
 negado:=false;
 BEGIN PERFORM public.obter_perfil_completo(comp,d,epoca); EXCEPTION WHEN insufficient_privilege THEN negado:=true; END;
 IF NOT negado THEN RAISE EXCEPTION 'Perfil alheio permitido'; END IF;
 negado:=false;
 BEGIN PERFORM public.obter_perfil_completo(outra,d,epoca); EXCEPTION WHEN insufficient_privilege THEN negado:=true; END;
 IF NOT negado THEN RAISE EXCEPTION 'Competição alheia permitida'; END IF;
 negado:=false;
 BEGIN PERFORM public.obter_perfil_completo(comp,pendente,epoca); EXCEPTION WHEN insufficient_privilege THEN negado:=true; END;
 IF NOT negado THEN RAISE EXCEPTION 'Perfil pendente permitido'; END IF;
 negado:=false;
 BEGIN PERFORM public.guardar_fotografia_perfil(outra,foto); EXCEPTION WHEN insufficient_privilege THEN negado:=true; END;
 IF NOT negado THEN RAISE EXCEPTION 'Gravação alheia permitida'; END IF;
 negado:=false;
 BEGIN PERFORM public.guardar_fotografia_perfil(comp,'https://example.invalid/a.jpg'); EXCEPTION WHEN invalid_parameter_value THEN negado:=true; END;
 IF NOT negado THEN RAISE EXCEPTION 'URL externa aceite'; END IF;
 IF NOT public.guardar_fotografia_perfil(comp,foto) THEN RAISE EXCEPTION 'Gravação falhou'; END IF;
 SELECT public.obter_perfil_completo(comp,a,epoca) INTO resposta;
 IF resposta->>'foto' IS DISTINCT FROM foto THEN RAISE EXCEPTION 'Foto não recuperada'; END IF;
 EXECUTE 'RESET ROLE';
 PERFORM set_config('request.jwt.claim.sub',b::text,true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 SELECT public.obter_perfil_completo(comp,a,epoca) INTO resposta;
 IF resposta->>'foto' IS DISTINCT FROM foto THEN RAISE EXCEPTION 'Membro não vê fotografia'; END IF;
 PERFORM public.guardar_fotografia_perfil(comp,NULL);
 SELECT public.obter_perfil_completo(comp,a,epoca) INTO resposta;
 IF resposta->>'foto' IS DISTINCT FROM foto THEN RAISE EXCEPTION 'Outro membro apagou fotografia'; END IF;
 EXECUTE 'RESET ROLE';
 PERFORM set_config('request.jwt.claim.sub',pendente::text,true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 negado:=false;
 BEGIN PERFORM public.obter_perfil_completo(comp,a,epoca); EXCEPTION WHEN insufficient_privilege THEN negado:=true; END;
 IF NOT negado THEN RAISE EXCEPTION 'Conta pendente acedeu'; END IF;
 negado:=false;
 BEGIN PERFORM public.guardar_fotografia_perfil(comp,foto); EXCEPTION WHEN insufficient_privilege THEN negado:=true; END;
 IF NOT negado THEN RAISE EXCEPTION 'Conta pendente gravou'; END IF;
 EXECUTE 'RESET ROLE';
 PERFORM set_config('request.jwt.claim.sub',a::text,true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 PERFORM public.guardar_fotografia_perfil(comp,NULL);
 SELECT public.obter_perfil_completo(comp,a,epoca) INTO resposta;
 IF resposta->>'foto' IS NOT NULL THEN RAISE EXCEPTION 'Foto não removida'; END IF;
 EXECUTE 'RESET ROLE';
 RAISE NOTICE 'APROVADO: autorização, privacidade, fotografia própria, recusa de URLs e remoção';
END $$;
ROLLBACK;
