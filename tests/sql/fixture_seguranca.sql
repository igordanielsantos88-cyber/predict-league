-- Exclusivamente para a base descartável criada no CI. Não é uma migração.
-- Modelo mínimo dos objetos que as duas migrações de 28/11/2026 utilizam.
\set ON_ERROR_STOP on
DO $$ BEGIN
  IF current_database() <> 'predict_test' THEN RAISE EXCEPTION 'Base de teste obrigatória'; END IF;
END $$;
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
GRANT USAGE ON SCHEMA public,auth TO anon,authenticated,service_role;
CREATE TABLE public.profiles(id uuid PRIMARY KEY,role text NOT NULL,approval_status text NOT NULL,display_name text);
CREATE TABLE public.competitions(id uuid PRIMARY KEY,created_by uuid REFERENCES public.profiles);
CREATE TABLE public.competition_members(competition_id uuid REFERENCES public.competitions,user_id uuid REFERENCES public.profiles,PRIMARY KEY(competition_id,user_id));
CREATE TABLE public.seasons(id uuid PRIMARY KEY,competition_id uuid REFERENCES public.competitions,status text);
CREATE TABLE public.jornadas(id uuid PRIMARY KEY,season_id uuid REFERENCES public.seasons);
CREATE TABLE public.matches(id uuid PRIMARY KEY,competition_id uuid REFERENCES public.competitions,season_id uuid REFERENCES public.seasons,jornada_id uuid REFERENCES public.jornadas,created_by uuid REFERENCES public.profiles,kickoff timestamptz NOT NULL,status text NOT NULL,home_score integer,away_score integer);
CREATE TABLE public.predictions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),match_id uuid NOT NULL REFERENCES public.matches,user_id uuid NOT NULL REFERENCES public.profiles,home_goals integer NOT NULL CHECK(home_goals>=0),away_goals integer NOT NULL CHECK(away_goals>=0),updated_at timestamptz DEFAULT now(),UNIQUE(match_id,user_id));
CREATE TABLE public.audit_logs(id uuid PRIMARY KEY);
CREATE TABLE public.chat_messages(id uuid PRIMARY KEY,match_id uuid REFERENCES public.matches,user_id uuid REFERENCES public.profiles);
CREATE TABLE public.match_reminders(id uuid PRIMARY KEY,user_id uuid REFERENCES public.profiles);
CREATE TABLE public.season_standings(id uuid PRIMARY KEY,user_id uuid REFERENCES public.profiles);
CREATE TABLE public.calendar_prediction_transfers(transacao xid8,origem uuid,destino uuid);
CREATE VIEW public.prediction_scores WITH(security_invoker=true) AS SELECT id AS prediction_id,0::integer AS points FROM public.predictions;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.profiles,public.competitions,public.competition_members,public.matches,public.predictions,public.audit_logs TO anon,authenticated;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competition_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calendar_prediction_transfers ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='public' AS $$
 SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND role='admin' AND approval_status='approved')
$$;
REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated,service_role;
CREATE FUNCTION public.is_approved() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='public' AS $$
 SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND approval_status='approved')
$$;
CREATE FUNCTION public.is_competition_member(p_competition_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.competition_members cm JOIN public.profiles p ON p.id=cm.user_id WHERE cm.competition_id=p_competition_id AND cm.user_id=auth.uid() AND p.approval_status='approved')
$$;
-- As rotinas seguintes são stubs de assinatura; os corpos de prognósticos são
-- substituídos pelo SQL exato registado no Supabase. Não simula todo o backend.
CREATE FUNCTION public.check_prediction_rules() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN RETURN NEW; END $$;
CREATE FUNCTION public.handle_new_user() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN RETURN NEW; END $$;
CREATE FUNCTION public.log_changes() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='public' AS $$ BEGIN RETURN NEW; END $$;
CREATE FUNCTION public.notificar_novo_jogo() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN RETURN NEW; END $$;
CREATE FUNCTION public.notificar_resultado_jogo() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$ BEGIN RETURN NEW; END $$;
CREATE FUNCTION public.set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at=now(); RETURN NEW; END $$;
CREATE FUNCTION public.validar_jogos_bonus() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END $$;
CREATE FUNCTION public.validar_resultado_oficial() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$ BEGIN RETURN NEW; END $$;
CREATE FUNCTION public.obter_classificacao_ate_jornada(p_competition_id uuid,p_jornada_numero integer) RETURNS integer LANGUAGE sql SECURITY DEFINER AS $$ SELECT 0 $$;
CREATE FUNCTION public.ver_prognosticos_jogo(p_match_id uuid) RETURNS TABLE(jogador text,golos_casa integer,golos_fora integer,pontos integer) LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT null::text,null::integer,null::integer,null::integer WHERE false $$;
CREATE FUNCTION public.obter_palpite_da_liga(p_match_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$ BEGIN RETURN NULL; END $$;
REVOKE EXECUTE ON FUNCTION public.ver_prognosticos_jogo(uuid),public.obter_palpite_da_liga(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.ver_prognosticos_jogo(uuid),public.obter_palpite_da_liga(uuid) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.is_approved(),public.is_competition_member(uuid),public.obter_classificacao_ate_jornada(uuid,integer) TO authenticated,service_role;

CREATE POLICY "Só admin consulta auditoria" ON public.audit_logs FOR SELECT USING (public.is_admin());
CREATE POLICY "Admin gere participantes" ON public.competition_members FOR ALL USING(public.is_admin()) WITH CHECK(public.is_admin());
CREATE POLICY "Ver a própria participação" ON public.competition_members FOR SELECT USING(user_id=auth.uid() OR public.is_admin());
CREATE POLICY "Admin gere competições" ON public.competitions FOR ALL USING(public.is_admin()) WITH CHECK(public.is_admin());
CREATE POLICY "Ver competições onde participa" ON public.competitions FOR SELECT USING(public.is_admin() OR EXISTS(SELECT 1 FROM public.competition_members cm WHERE cm.competition_id=competitions.id AND cm.user_id=auth.uid()));
CREATE POLICY "Admin gere jogos" ON public.matches FOR ALL USING(public.is_admin()) WITH CHECK(public.is_admin());
CREATE POLICY "Participantes veem jogos da competição" ON public.matches FOR SELECT USING(public.is_admin() OR public.is_competition_member(competition_id));
CREATE POLICY "Alterar prognóstico próprio" ON public.predictions FOR UPDATE USING(user_id=(SELECT auth.uid())) WITH CHECK(user_id=(SELECT auth.uid()));
CREATE POLICY "Inserir prognóstico próprio" ON public.predictions FOR INSERT WITH CHECK(user_id=(SELECT auth.uid()) AND public.is_approved());
CREATE POLICY "Ver prognósticos autorizados" ON public.predictions FOR SELECT USING(user_id=(SELECT auth.uid()) OR EXISTS(SELECT 1 FROM public.matches m WHERE m.id=predictions.match_id AND now()>=m.kickoff AND public.is_competition_member(m.competition_id)));
CREATE POLICY "Admin gere perfis" ON public.profiles FOR ALL USING(public.is_admin()) WITH CHECK(public.is_admin());
CREATE POLICY "Ver o próprio perfil ou todos como admin" ON public.profiles FOR SELECT USING(id=auth.uid() OR public.is_admin());

-- Identidades e jogos sintéticos. Não se copia qualquer linha de produção.
INSERT INTO public.profiles VALUES
 ('00000000-0000-4000-8000-000000000001','participant','approved','A'),
 ('00000000-0000-4000-8000-000000000002','participant','approved','B'),
 ('00000000-0000-4000-8000-000000000003','participant','approved','C'),
 ('00000000-0000-4000-8000-000000000004','participant','pending','Pendente'),
 ('00000000-0000-4000-8000-000000000005','admin','approved','Admin');
INSERT INTO public.competitions(id) VALUES ('10000000-0000-4000-8000-000000000001'),('10000000-0000-4000-8000-000000000002');
INSERT INTO public.competition_members VALUES
 ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001'),
 ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002'),
 ('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003'),
 ('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000004');
INSERT INTO public.seasons VALUES
 ('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','active'),
 ('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','active');
INSERT INTO public.matches(id,competition_id,season_id,kickoff,status) VALUES
 ('40000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',now()+interval '1 day','scheduled'),
 ('40000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',now()-interval '1 day','scheduled'),
 ('40000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',now()-interval '1 day','finished'),
 ('40000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',now()+interval '1 day','cancelled'),
 ('40000000-0000-4000-8000-000000000005','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',now()-interval '1 day','cancelled'),
 ('40000000-0000-4000-8000-000000000006','10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002',now()+interval '1 day','scheduled'),
 ('40000000-0000-4000-8000-000000000007','10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',now()+interval '2 days','scheduled');
INSERT INTO public.predictions(match_id,user_id,home_goals,away_goals) VALUES
 ('40000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002',2,1),
 ('40000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000002',2,1),
 ('40000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000002',2,1),
 ('40000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001',0,0);
CREATE TRIGGER enforce_prediction_rules BEFORE INSERT OR UPDATE ON public.predictions FOR EACH ROW EXECUTE FUNCTION public.check_prediction_rules();
CREATE TRIGGER update_prediction_timestamp BEFORE UPDATE ON public.predictions FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
