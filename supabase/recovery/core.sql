-- Instantâneo estrutural 2026-12-13. Exclusivo para uma instância efémera.
DO $$ BEGIN IF current_setting('pl.isolated',true) IS DISTINCT FROM 'pglite' THEN RAISE EXCEPTION 'Apenas ensaio isolado'; END IF; END $$;
SET search_path=public,pg_catalog;
CREATE SCHEMA predict_competicao;
SET check_function_bodies=false;
CREATE TABLE audit_logs (id uuid NOT NULL DEFAULT gen_random_uuid(),
actor_id uuid,
action text NOT NULL,
table_name text NOT NULL,
record_id uuid,
details jsonb,
created_at timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE calendar_prediction_transfers (transacao xid8 NOT NULL,
origem uuid NOT NULL,
destino uuid NOT NULL);
CREATE TABLE calendar_result_reviews (match_id uuid NOT NULL,
source_match_id bigint NOT NULL,
checked_at timestamp with time zone NOT NULL,
home_score integer,
away_score integer,
extra_time boolean);
CREATE TABLE calendar_sync_settings (season_id uuid NOT NULL,
season_year integer NOT NULL,
round_offset integer NOT NULL DEFAULT 0,
enabled boolean NOT NULL DEFAULT false,
last_source_at timestamp with time zone,
last_sync_at timestamp with time zone,
last_report jsonb);
CREATE TABLE calendar_team_aliases (competition_code text NOT NULL,
alias text NOT NULL,
official_name text NOT NULL,
ambiguous boolean NOT NULL DEFAULT false,
crest text);
CREATE TABLE chat_messages (id uuid NOT NULL DEFAULT gen_random_uuid(),
competition_id uuid NOT NULL,
match_id uuid,
user_id uuid NOT NULL,
message text NOT NULL,
created_at timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE competition_members (competition_id uuid NOT NULL,
user_id uuid NOT NULL,
joined_at timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE competitions (id uuid NOT NULL DEFAULT gen_random_uuid(),
name text NOT NULL,
description text,
active boolean NOT NULL DEFAULT true,
created_by uuid,
created_at timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE hall_of_fame (id uuid NOT NULL DEFAULT gen_random_uuid(),
season_id uuid NOT NULL,
participant_name text NOT NULL,
"position" integer NOT NULL,
total_points integer NOT NULL DEFAULT 0,
exact_scores integer NOT NULL DEFAULT 0,
correct_trends integer NOT NULL DEFAULT 0,
created_at timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE jornadas (id uuid NOT NULL DEFAULT gen_random_uuid(),
competition_id uuid NOT NULL,
numero integer NOT NULL,
nome text,
created_at timestamp with time zone NOT NULL DEFAULT now(),
season_id uuid NOT NULL);
CREATE TABLE match_reminders (id uuid NOT NULL DEFAULT gen_random_uuid(),
match_id uuid NOT NULL,
user_id uuid NOT NULL,
reminder_type text NOT NULL,
created_at timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE match_result_corrections (id uuid NOT NULL DEFAULT gen_random_uuid(),
match_id uuid NOT NULL,
changed_at timestamp with time zone NOT NULL DEFAULT clock_timestamp(),
changed_by uuid,
changed_by_name text,
old_home_score integer NOT NULL,
old_away_score integer NOT NULL,
new_home_score integer NOT NULL,
new_away_score integer NOT NULL);
CREATE TABLE matches (id uuid NOT NULL DEFAULT gen_random_uuid(),
competition_id uuid NOT NULL,
home_team text NOT NULL,
away_team text NOT NULL,
kickoff timestamp with time zone NOT NULL,
status text NOT NULL DEFAULT 'scheduled'::text,
home_score integer,
away_score integer,
created_by uuid,
created_at timestamp with time zone NOT NULL DEFAULT now(),
updated_at timestamp with time zone NOT NULL DEFAULT now(),
is_bonus boolean NOT NULL DEFAULT false,
jornada_id uuid,
season_id uuid,
football_data_match_id bigint,
football_data_competition text,
home_crest text,
away_crest text,
home_crest_competition text,
away_crest_competition text);
CREATE TABLE notifications (id uuid NOT NULL DEFAULT gen_random_uuid(),
user_id uuid NOT NULL,
title text NOT NULL,
message text NOT NULL,
type text NOT NULL DEFAULT 'general'::text,
is_read boolean NOT NULL DEFAULT false,
created_at timestamp with time zone NOT NULL DEFAULT now(),
match_id uuid,
read_batch_id uuid,
read_batch_expires_at timestamp with time zone);
CREATE TABLE predict_competicao.avisos_registados (utilizador uuid NOT NULL,
chave text NOT NULL);
CREATE TABLE predict_competicao.desafios (id uuid NOT NULL DEFAULT gen_random_uuid(),
jornada_id uuid NOT NULL,
autor uuid NOT NULL,
adversario uuid NOT NULL,
decisao text NOT NULL DEFAULT 'pendente'::text,
prazo timestamp with time zone NOT NULL,
criado_em timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE predictions (id uuid NOT NULL DEFAULT gen_random_uuid(),
match_id uuid NOT NULL,
user_id uuid NOT NULL,
home_goals integer NOT NULL,
away_goals integer NOT NULL,
created_at timestamp with time zone NOT NULL DEFAULT now(),
updated_at timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE profiles (id uuid NOT NULL,
email text,
display_name text,
role text NOT NULL DEFAULT 'participant'::text,
approval_status text NOT NULL DEFAULT 'pending'::text,
created_at timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE push_delivery_queue (id uuid NOT NULL DEFAULT gen_random_uuid(),
notification_id uuid NOT NULL,
subscription_id uuid NOT NULL,
dedup_key text NOT NULL,
status text NOT NULL DEFAULT 'pending'::text,
attempts integer NOT NULL DEFAULT 0,
available_at timestamp with time zone NOT NULL DEFAULT now(),
expires_at timestamp with time zone NOT NULL DEFAULT (now() + '00:10:00'::interval),
claimed_at timestamp with time zone,
claim_token uuid,
provider_status integer,
error_code text,
created_at timestamp with time zone NOT NULL DEFAULT now(),
updated_at timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE push_dispatch_settings (singleton boolean NOT NULL DEFAULT true,
enabled boolean NOT NULL DEFAULT false,
admin_only boolean NOT NULL DEFAULT true,
activated_at timestamp with time zone,
last_request_id bigint,
last_requested_at timestamp with time zone);
CREATE TABLE push_notification_preferences (user_id uuid NOT NULL,
new_matches boolean NOT NULL,
reminders boolean NOT NULL,
results boolean NOT NULL,
challenge_invites boolean NOT NULL DEFAULT false,
challenge_results boolean NOT NULL DEFAULT false,
achievements boolean NOT NULL DEFAULT false);
CREATE TABLE push_subscriptions (id uuid NOT NULL DEFAULT gen_random_uuid(),
user_id uuid NOT NULL,
endpoint text NOT NULL,
p256dh text NOT NULL,
auth text NOT NULL,
created_at timestamp with time zone NOT NULL DEFAULT now(),
updated_at timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE season_standings (id uuid NOT NULL DEFAULT gen_random_uuid(),
season_id uuid NOT NULL,
user_id uuid NOT NULL,
total_points integer NOT NULL DEFAULT 0,
exact_scores integer NOT NULL DEFAULT 0,
correct_trends integer NOT NULL DEFAULT 0,
games_played integer NOT NULL DEFAULT 0,
created_at timestamp with time zone NOT NULL DEFAULT now());
CREATE TABLE seasons (id uuid NOT NULL DEFAULT gen_random_uuid(),
competition_id uuid NOT NULL,
name text NOT NULL,
status text NOT NULL DEFAULT 'planned'::text,
start_date date,
end_date date,
created_at timestamp with time zone NOT NULL DEFAULT now(),
is_test boolean NOT NULL DEFAULT false);
ALTER TABLE audit_logs ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);
ALTER TABLE calendar_prediction_transfers ADD CONSTRAINT calendar_prediction_transfers_pkey PRIMARY KEY (transacao, origem, destino);
ALTER TABLE calendar_result_reviews ADD CONSTRAINT calendar_result_reviews_away_score_check CHECK ((away_score >= 0));
ALTER TABLE calendar_result_reviews ADD CONSTRAINT calendar_result_reviews_check CHECK (((home_score IS NULL) = (away_score IS NULL)));
ALTER TABLE calendar_result_reviews ADD CONSTRAINT calendar_result_reviews_home_score_check CHECK ((home_score >= 0));
ALTER TABLE calendar_result_reviews ADD CONSTRAINT calendar_result_reviews_pkey PRIMARY KEY (match_id);
ALTER TABLE calendar_sync_settings ADD CONSTRAINT calendar_sync_settings_pkey PRIMARY KEY (season_id);
ALTER TABLE calendar_sync_settings ADD CONSTRAINT calendar_sync_settings_round_offset_check CHECK (((round_offset >= '-33'::integer) AND (round_offset <= 100)));
ALTER TABLE calendar_sync_settings ADD CONSTRAINT calendar_sync_settings_season_year_check CHECK (((season_year >= 2000) AND (season_year <= 2100)));
ALTER TABLE calendar_team_aliases ADD CONSTRAINT calendar_team_aliases_crest_check CHECK ((crest ~ '^https://crests[.]football-data[.]org/[A-Za-z0-9_-]{1,100}[.](svg|png|webp)$'::text));
ALTER TABLE calendar_team_aliases ADD CONSTRAINT calendar_team_aliases_pkey PRIMARY KEY (competition_code, alias);
ALTER TABLE chat_messages ADD CONSTRAINT chat_messages_message_check CHECK (((char_length(TRIM(BOTH FROM message)) >= 1) AND (char_length(TRIM(BOTH FROM message)) <= 1000)));
ALTER TABLE chat_messages ADD CONSTRAINT chat_messages_pkey PRIMARY KEY (id);
ALTER TABLE competition_members ADD CONSTRAINT competition_members_pkey PRIMARY KEY (competition_id, user_id);
ALTER TABLE competitions ADD CONSTRAINT competitions_pkey PRIMARY KEY (id);
ALTER TABLE hall_of_fame ADD CONSTRAINT hall_of_fame_pkey PRIMARY KEY (id);
ALTER TABLE hall_of_fame ADD CONSTRAINT hall_of_fame_season_id_participant_name_key UNIQUE (season_id, participant_name);
ALTER TABLE jornadas ADD CONSTRAINT jornadas_competition_season_numero_key UNIQUE (competition_id, season_id, numero);
ALTER TABLE jornadas ADD CONSTRAINT jornadas_numero_check CHECK ((numero > 0));
ALTER TABLE jornadas ADD CONSTRAINT jornadas_pkey PRIMARY KEY (id);
ALTER TABLE match_reminders ADD CONSTRAINT match_reminders_match_id_user_id_reminder_type_key UNIQUE (match_id, user_id, reminder_type);
ALTER TABLE match_reminders ADD CONSTRAINT match_reminders_pkey PRIMARY KEY (id);
ALTER TABLE match_reminders ADD CONSTRAINT match_reminders_reminder_type_check CHECK ((reminder_type = ANY (ARRAY['24h'::text, '1h'::text])));
ALTER TABLE match_result_corrections ADD CONSTRAINT match_result_corrections_pkey PRIMARY KEY (id);
ALTER TABLE matches ADD CONSTRAINT matches_away_score_check CHECK ((away_score >= 0));
ALTER TABLE matches ADD CONSTRAINT matches_check CHECK (((home_score IS NULL) = (away_score IS NULL)));
ALTER TABLE matches ADD CONSTRAINT matches_check1 CHECK (((status <> 'finished'::text) OR (home_score IS NOT NULL)));
ALTER TABLE matches ADD CONSTRAINT matches_home_score_check CHECK ((home_score >= 0));
ALTER TABLE matches ADD CONSTRAINT matches_pkey PRIMARY KEY (id);
ALTER TABLE matches ADD CONSTRAINT matches_status_check CHECK ((status = ANY (ARRAY['scheduled'::text, 'finished'::text, 'cancelled'::text])));
ALTER TABLE notifications ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);
ALTER TABLE predict_competicao.avisos_registados ADD CONSTRAINT avisos_registados_pkey PRIMARY KEY (utilizador, chave);
ALTER TABLE predict_competicao.desafios ADD CONSTRAINT desafios_check CHECK ((autor <> adversario));
ALTER TABLE predict_competicao.desafios ADD CONSTRAINT desafios_decisao_check CHECK ((decisao = ANY (ARRAY['pendente'::text, 'aceite'::text, 'recusado'::text, 'retirado'::text])));
ALTER TABLE predict_competicao.desafios ADD CONSTRAINT desafios_pkey PRIMARY KEY (id);
ALTER TABLE predictions ADD CONSTRAINT predictions_away_goals_check CHECK ((away_goals >= 0));
ALTER TABLE predictions ADD CONSTRAINT predictions_home_goals_check CHECK ((home_goals >= 0));
ALTER TABLE predictions ADD CONSTRAINT predictions_match_id_user_id_key UNIQUE (match_id, user_id);
ALTER TABLE predictions ADD CONSTRAINT predictions_pkey PRIMARY KEY (id);
ALTER TABLE profiles ADD CONSTRAINT profiles_approval_status_check CHECK ((approval_status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text])));
ALTER TABLE profiles ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);
ALTER TABLE profiles ADD CONSTRAINT profiles_role_check CHECK ((role = ANY (ARRAY['admin'::text, 'participant'::text])));
ALTER TABLE push_delivery_queue ADD CONSTRAINT push_delivery_once UNIQUE (subscription_id, dedup_key);
ALTER TABLE push_delivery_queue ADD CONSTRAINT push_delivery_queue_attempts_check CHECK (((attempts >= 0) AND (attempts <= 3)));
ALTER TABLE push_delivery_queue ADD CONSTRAINT push_delivery_queue_check CHECK ((expires_at > created_at));
ALTER TABLE push_delivery_queue ADD CONSTRAINT push_delivery_queue_dedup_key_check CHECK ((length(dedup_key) <= 200));
ALTER TABLE push_delivery_queue ADD CONSTRAINT push_delivery_queue_error_code_check CHECK ((length(error_code) <= 80));
ALTER TABLE push_delivery_queue ADD CONSTRAINT push_delivery_queue_pkey PRIMARY KEY (id);
ALTER TABLE push_delivery_queue ADD CONSTRAINT push_delivery_queue_provider_status_check CHECK (((provider_status >= 100) AND (provider_status <= 599)));
ALTER TABLE push_delivery_queue ADD CONSTRAINT push_delivery_queue_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'sending'::text, 'accepted'::text, 'failed'::text, 'cancelled'::text, 'expired'::text, 'uncertain'::text])));
ALTER TABLE push_dispatch_settings ADD CONSTRAINT push_dispatch_settings_check CHECK (((NOT enabled) OR (activated_at IS NOT NULL)));
ALTER TABLE push_dispatch_settings ADD CONSTRAINT push_dispatch_settings_pkey PRIMARY KEY (singleton);
ALTER TABLE push_dispatch_settings ADD CONSTRAINT push_dispatch_settings_singleton_check CHECK (singleton);
ALTER TABLE push_notification_preferences ADD CONSTRAINT push_notification_preferences_pkey PRIMARY KEY (user_id);
ALTER TABLE push_subscriptions ADD CONSTRAINT push_auth_formato CHECK ((auth ~ '^[A-Za-z0-9_-]{22}$'::text));
ALTER TABLE push_subscriptions ADD CONSTRAINT push_endpoint_formato CHECK (((octet_length(endpoint) <= 2048) AND (endpoint ~ '^https://[^[:space:]]+$'::text)));
ALTER TABLE push_subscriptions ADD CONSTRAINT push_p256dh_formato CHECK ((p256dh ~ '^[A-Za-z0-9_-]{87}$'::text));
ALTER TABLE push_subscriptions ADD CONSTRAINT push_subscriptions_endpoint_key UNIQUE (endpoint);
ALTER TABLE push_subscriptions ADD CONSTRAINT push_subscriptions_pkey PRIMARY KEY (id);
ALTER TABLE season_standings ADD CONSTRAINT season_standings_pkey PRIMARY KEY (id);
ALTER TABLE season_standings ADD CONSTRAINT season_standings_season_id_user_id_key UNIQUE (season_id, user_id);
ALTER TABLE seasons ADD CONSTRAINT seasons_competition_id_name_key UNIQUE (competition_id, name);
ALTER TABLE seasons ADD CONSTRAINT seasons_pkey PRIMARY KEY (id);
ALTER TABLE seasons ADD CONSTRAINT seasons_status_check CHECK ((status = ANY (ARRAY['planned'::text, 'active'::text, 'completed'::text])));
ALTER TABLE calendar_result_reviews ADD CONSTRAINT calendar_result_reviews_match_id_fkey FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE;
ALTER TABLE calendar_sync_settings ADD CONSTRAINT calendar_sync_settings_season_id_fkey FOREIGN KEY (season_id) REFERENCES seasons(id) ON DELETE CASCADE;
ALTER TABLE chat_messages ADD CONSTRAINT chat_messages_competition_id_fkey FOREIGN KEY (competition_id) REFERENCES competitions(id);
ALTER TABLE chat_messages ADD CONSTRAINT chat_messages_match_id_fkey FOREIGN KEY (match_id) REFERENCES matches(id);
ALTER TABLE chat_messages ADD CONSTRAINT chat_messages_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id);
ALTER TABLE competition_members ADD CONSTRAINT competition_members_competition_id_fkey FOREIGN KEY (competition_id) REFERENCES competitions(id) ON DELETE CASCADE;
ALTER TABLE competition_members ADD CONSTRAINT competition_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE competitions ADD CONSTRAINT competitions_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id);
ALTER TABLE hall_of_fame ADD CONSTRAINT hall_of_fame_season_id_fkey FOREIGN KEY (season_id) REFERENCES seasons(id);
ALTER TABLE jornadas ADD CONSTRAINT jornadas_competition_id_fkey FOREIGN KEY (competition_id) REFERENCES competitions(id) ON DELETE CASCADE;
ALTER TABLE jornadas ADD CONSTRAINT jornadas_season_id_fkey FOREIGN KEY (season_id) REFERENCES seasons(id);
ALTER TABLE match_reminders ADD CONSTRAINT match_reminders_match_id_fkey FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE;
ALTER TABLE match_reminders ADD CONSTRAINT match_reminders_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE match_result_corrections ADD CONSTRAINT match_result_corrections_match_id_fkey FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE;
ALTER TABLE matches ADD CONSTRAINT matches_competition_id_fkey FOREIGN KEY (competition_id) REFERENCES competitions(id) ON DELETE CASCADE;
ALTER TABLE matches ADD CONSTRAINT matches_created_by_fkey FOREIGN KEY (created_by) REFERENCES profiles(id);
ALTER TABLE matches ADD CONSTRAINT matches_jornada_id_fkey FOREIGN KEY (jornada_id) REFERENCES jornadas(id);
ALTER TABLE matches ADD CONSTRAINT matches_season_id_fkey FOREIGN KEY (season_id) REFERENCES seasons(id);
ALTER TABLE notifications ADD CONSTRAINT notifications_match_id_fkey FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE SET NULL;
ALTER TABLE notifications ADD CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE predict_competicao.avisos_registados ADD CONSTRAINT avisos_registados_utilizador_fkey FOREIGN KEY (utilizador) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE predict_competicao.desafios ADD CONSTRAINT desafios_adversario_fkey FOREIGN KEY (adversario) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE predict_competicao.desafios ADD CONSTRAINT desafios_autor_fkey FOREIGN KEY (autor) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE predict_competicao.desafios ADD CONSTRAINT desafios_jornada_id_fkey FOREIGN KEY (jornada_id) REFERENCES jornadas(id) ON DELETE CASCADE;
ALTER TABLE predictions ADD CONSTRAINT predictions_match_id_fkey FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE;
ALTER TABLE predictions ADD CONSTRAINT predictions_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE profiles ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE push_delivery_queue ADD CONSTRAINT push_delivery_queue_notification_id_fkey FOREIGN KEY (notification_id) REFERENCES notifications(id) ON DELETE CASCADE;
ALTER TABLE push_delivery_queue ADD CONSTRAINT push_delivery_queue_subscription_id_fkey FOREIGN KEY (subscription_id) REFERENCES push_subscriptions(id) ON DELETE CASCADE;
ALTER TABLE push_notification_preferences ADD CONSTRAINT push_notification_preferences_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE push_subscriptions ADD CONSTRAINT push_subscriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id) ON DELETE CASCADE;
ALTER TABLE season_standings ADD CONSTRAINT season_standings_season_id_fkey FOREIGN KEY (season_id) REFERENCES seasons(id);
ALTER TABLE season_standings ADD CONSTRAINT season_standings_user_id_fkey FOREIGN KEY (user_id) REFERENCES profiles(id);
ALTER TABLE seasons ADD CONSTRAINT seasons_competition_id_fkey FOREIGN KEY (competition_id) REFERENCES competitions(id);
CREATE INDEX chat_messages_lookup_idx ON public.chat_messages USING btree (competition_id, match_id, created_at DESC);
CREATE INDEX chat_messages_match_id_idx ON public.chat_messages USING btree (match_id);
CREATE INDEX chat_messages_user_id_idx ON public.chat_messages USING btree (user_id);
CREATE INDEX competition_members_user_id_idx ON public.competition_members USING btree (user_id);
CREATE INDEX competitions_created_by_idx ON public.competitions USING btree (created_by);
CREATE INDEX desafios_adversario ON predict_competicao.desafios USING btree (adversario, criado_em DESC);
CREATE INDEX desafios_autor ON predict_competicao.desafios USING btree (autor, criado_em DESC);
CREATE INDEX hall_of_fame_season_idx ON public.hall_of_fame USING btree (season_id);
CREATE INDEX jornadas_season_id_idx ON public.jornadas USING btree (season_id);
CREATE INDEX match_reminders_user_id_idx ON public.match_reminders USING btree (user_id);
CREATE INDEX match_result_corrections_match_idx ON public.match_result_corrections USING btree (match_id, changed_at DESC);
CREATE INDEX matches_competition_id_idx ON public.matches USING btree (competition_id);
CREATE INDEX matches_created_by_idx ON public.matches USING btree (created_by);
CREATE INDEX matches_jornada_id_idx ON public.matches USING btree (jornada_id);
CREATE INDEX notifications_match_id_idx ON public.notifications USING btree (match_id) WHERE (match_id IS NOT NULL);
CREATE INDEX notifications_read_batch_idx ON public.notifications USING btree (user_id, read_batch_id) WHERE (read_batch_id IS NOT NULL);
CREATE INDEX notifications_user_idx ON public.notifications USING btree (user_id, created_at DESC);
CREATE INDEX predictions_user_id_idx ON public.predictions USING btree (user_id);
CREATE INDEX push_delivery_created_at_idx ON public.push_delivery_queue USING btree (created_at);
CREATE INDEX push_delivery_notification_idx ON public.push_delivery_queue USING btree (notification_id);
CREATE INDEX push_delivery_pending_idx ON public.push_delivery_queue USING btree (available_at, created_at, id) WHERE (status = 'pending'::text);
CREATE INDEX push_subscriptions_user_id_idx ON public.push_subscriptions USING btree (user_id);
CREATE INDEX season_standings_season_idx ON public.season_standings USING btree (season_id);
CREATE INDEX season_standings_user_id_idx ON public.season_standings USING btree (user_id);
CREATE INDEX seasons_competition_idx ON public.seasons USING btree (competition_id);
CREATE UNIQUE INDEX desafios_par_jornada ON predict_competicao.desafios USING btree (jornada_id, LEAST(autor, adversario), GREATEST(autor, adversario));
CREATE UNIQUE INDEX idx_notifications_reminders_unique ON public.notifications USING btree (user_id, type) WHERE ((type ~~ 'reminder_24h_%'::text) OR (type ~~ 'reminder_1h_%'::text));
CREATE UNIQUE INDEX idx_seasons_one_active_per_competition ON public.seasons USING btree (competition_id) WHERE (status = 'active'::text);
CREATE UNIQUE INDEX matches_football_data_id_idx ON public.matches USING btree (season_id, football_data_match_id) WHERE (football_data_match_id IS NOT NULL);
CREATE VIEW prediction_scores WITH (security_invoker=true) AS  SELECT p.id AS prediction_id,
    p.user_id,
    p.match_id,
    p.home_goals AS predicted_home,
    p.away_goals AS predicted_away,
    m.home_score,
    m.away_score,
        CASE
            WHEN ((m.status <> 'finished'::text) OR (m.home_score IS NULL) OR (m.away_score IS NULL)) THEN NULL::integer
            WHEN ((p.home_goals = m.home_score) AND (p.away_goals = m.away_score)) THEN
            CASE
                WHEN m.is_bonus THEN 6
                ELSE 3
            END
            WHEN (sign(((p.home_goals - p.away_goals))::double precision) = sign(((m.home_score - m.away_score))::double precision)) THEN
            CASE
                WHEN m.is_bonus THEN 2
                ELSE 1
            END
            ELSE 0
        END AS points,
    ((m.status = 'finished'::text) AND (m.home_score IS NOT NULL) AND (m.away_score IS NOT NULL) AND (p.home_goals = m.home_score) AND (p.away_goals = m.away_score)) AS exact_score
   FROM (predictions p
     JOIN matches m ON ((m.id = p.match_id)));
CREATE VIEW classificacao_competicao WITH (security_invoker=true) AS  SELECT cm.competition_id,
    cm.user_id,
    COALESCE(NULLIF(p.display_name, ''::text), 'Jogador'::text) AS jogador,
    count(ps.prediction_id) FILTER (WHERE (ps.points IS NOT NULL)) AS jogos_pontuados,
    COALESCE(sum(ps.points), (0)::bigint) AS pontos,
    count(ps.prediction_id) FILTER (WHERE (ps.exact_score = true)) AS resultados_exatos
   FROM (((competition_members cm
     JOIN profiles p ON ((p.id = cm.user_id)))
     LEFT JOIN matches m ON ((m.competition_id = cm.competition_id)))
     LEFT JOIN prediction_scores ps ON (((ps.match_id = m.id) AND (ps.user_id = cm.user_id))))
  WHERE (p.approval_status = 'approved'::text)
  GROUP BY cm.competition_id, cm.user_id, p.display_name;
CREATE VIEW leaderboard WITH (security_invoker=true) AS  SELECT user_id,
    count(*) FILTER (WHERE (points IS NOT NULL)) AS games_scored,
    COALESCE(sum(points), (0)::bigint) AS total_points,
    count(*) FILTER (WHERE (exact_score = true)) AS exact_scores
   FROM prediction_scores ps
  GROUP BY user_id;
CREATE VIEW predict_competicao.jogos  AS  SELECT id,
    competition_id,
    home_team,
    away_team,
    kickoff,
    status,
    home_score,
    away_score,
    created_by,
    created_at,
    updated_at,
    is_bonus,
    jornada_id,
    season_id,
    football_data_match_id,
    football_data_competition,
    home_crest,
    away_crest,
    home_crest_competition,
    away_crest_competition,
    (((status = 'finished'::text) AND (home_score >= 0) AND (away_score >= 0) AND (kickoff <= now())) IS TRUE) AS publicado
   FROM matches m;
CREATE VIEW predict_competicao.membros  AS  SELECT cm.competition_id,
    p.id,
    COALESCE(NULLIF(p.display_name, ''::text), 'Jogador'::text) AS nome
   FROM (competition_members cm
     JOIN profiles p ON ((p.id = cm.user_id)))
  WHERE (p.approval_status = 'approved'::text);
CREATE VIEW predict_competicao.jornadas  AS  SELECT j.id,
    j.season_id,
    j.competition_id,
    COALESCE(j.nome, ('Jornada '::text || j.numero)) AS nome,
    min(m.kickoff) FILTER (WHERE (m.status <> 'cancelled'::text)) AS primeiro_jogo,
    count(*) FILTER (WHERE (m.status <> 'cancelled'::text)) AS jogos,
    bool_and(((m.status = 'scheduled'::text) AND (m.kickoff > now()))) FILTER (WHERE (m.status <> 'cancelled'::text)) AS futura,
    bool_and(m.publicado) FILTER (WHERE (m.status <> 'cancelled'::text)) AS concluida
   FROM (jornadas j
     JOIN predict_competicao.jogos m ON (((m.jornada_id = j.id) AND (m.season_id = j.season_id) AND (m.competition_id = j.competition_id))))
  GROUP BY j.id;
CREATE VIEW predict_competicao.resultados_desafios  AS  SELECT d.id,
    d.autor,
    d.adversario,
    d.criado_em,
    base.id AS jornada_id,
    base.competition_id,
    base.season_id,
    COALESCE(base.nome, ('Jornada '::text || base.numero)) AS jornada,
    a.nome AS autor_nome,
    b.nome AS adversario_nome,
    LEAST(d.prazo, j.primeiro_jogo) AS prazo,
        CASE
            WHEN (d.decisao = ANY (ARRAY['retirado'::text, 'recusado'::text])) THEN d.decisao
            WHEN ((j.jogos IS NULL) OR (j.jogos = 0)) THEN 'anulado'::text
            WHEN ((d.decisao = 'pendente'::text) AND (LEAST(d.prazo, j.primeiro_jogo) <= now())) THEN 'expirado'::text
            WHEN ((d.decisao = 'aceite'::text) AND j.concluida) THEN 'concluido'::text
            ELSE d.decisao
        END AS estado,
        CASE
            WHEN ((d.decisao = 'aceite'::text) AND j.concluida) THEN COALESCE(t.autor_pontos, (0)::bigint)
            ELSE NULL::bigint
        END AS autor_pontos,
        CASE
            WHEN ((d.decisao = 'aceite'::text) AND j.concluida) THEN COALESCE(t.adversario_pontos, (0)::bigint)
            ELSE NULL::bigint
        END AS adversario_pontos
   FROM (((((predict_competicao.desafios d
     JOIN jornadas base ON ((base.id = d.jornada_id)))
     JOIN predict_competicao.membros a ON (((a.id = d.autor) AND (a.competition_id = base.competition_id))))
     JOIN predict_competicao.membros b ON (((b.id = d.adversario) AND (b.competition_id = base.competition_id))))
     LEFT JOIN predict_competicao.jornadas j ON ((j.id = base.id)))
     LEFT JOIN LATERAL ( SELECT sum(ps.points) FILTER (WHERE (ps.user_id = d.autor)) AS autor_pontos,
            sum(ps.points) FILTER (WHERE (ps.user_id = d.adversario)) AS adversario_pontos
           FROM (predict_competicao.jogos m
             JOIN prediction_scores ps ON ((ps.match_id = m.id)))
          WHERE ((m.jornada_id = base.id) AND (m.season_id = base.season_id) AND (m.competition_id = base.competition_id) AND m.publicado AND (d.decisao = 'aceite'::text) AND j.concluida AND (ps.user_id = ANY (ARRAY[d.autor, d.adversario])))) t ON (true));
CREATE OR REPLACE FUNCTION public.admin_approve_participant(p_user_id uuid, p_competition_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Apenas o administrador pode aprovar participantes.';
  end if;

  if p_user_id = auth.uid() then
    raise exception 'Não podes aprovar a tua própria conta.';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = p_user_id
      and role = 'participant'
  ) then
    raise exception 'Participante não encontrado ou inválido.';
  end if;

  if not exists (
    select 1 from public.competitions
    where id = p_competition_id
  ) then
    raise exception 'Competição não encontrada.';
  end if;

  update public.profiles
  set approval_status = 'approved'
  where id = p_user_id;

  insert into public.competition_members (competition_id, user_id)
  values (p_competition_id, p_user_id)
  on conflict do nothing;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.admin_reject_participant(p_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Apenas o administrador pode rejeitar participantes.';
  end if;

  if p_user_id = auth.uid() then
    raise exception 'Não podes rejeitar a tua própria conta.';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = p_user_id
      and role = 'participant'
  ) then
    raise exception 'Participante não encontrado ou inválido.';
  end if;

  update public.profiles
  set approval_status = 'rejected'
  where id = p_user_id;

  delete from public.competition_members
  where user_id = p_user_id;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.aplicar_alias_emblema_calendario()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.home_team IS DISTINCT FROM OLD.home_team THEN
      NEW.home_crest_competition := NULL;
      IF NEW.home_crest IS NOT DISTINCT FROM OLD.home_crest THEN NEW.home_crest := NULL; END IF;
    END IF;
    IF NEW.away_team IS DISTINCT FROM OLD.away_team THEN
      NEW.away_crest_competition := NULL;
      IF NEW.away_crest IS NOT DISTINCT FROM OLD.away_crest THEN NEW.away_crest := NULL; END IF;
    END IF;
  END IF;
  IF NEW.home_crest IS NULL OR COALESCE(NEW.football_data_competition, NEW.home_crest_competition) IS NOT NULL THEN
    NEW.home_crest := COALESCE(public.emblema_alias_calendario(NEW.home_team,
      COALESCE(NEW.football_data_competition, NEW.home_crest_competition)), NEW.home_crest);
  END IF;
  IF NEW.away_crest IS NULL OR COALESCE(NEW.football_data_competition, NEW.away_crest_competition) IS NOT NULL THEN
    NEW.away_crest := COALESCE(public.emblema_alias_calendario(NEW.away_team,
      COALESCE(NEW.football_data_competition, NEW.away_crest_competition)), NEW.away_crest);
  END IF;
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.aplicar_calendario_liga_portugal(p_epoca uuid, p_ano integer, p_desvio integer, p_jogos jsonb, p_previa boolean, p_agendado boolean, p_fonte_em timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_conf public.calendar_sync_settings%ROWTYPE;
  v_epoca public.seasons%ROWTYPE;
  v_jogo record;
  v_local public.matches%ROWTYPE;
  v_candidatos uuid[];
  v_jornadas uuid[];
  v_jornada uuid;
  v_numero integer;
  v_acao text;
  v_motivo text;
  v_agora timestamptz := now();
  v_detalhes jsonb := '[]'::jsonb;
  v_relatorio jsonb;
BEGIN
  IF p_previa IS NULL OR p_agendado IS NULL OR p_fonte_em IS NULL THEN
    RAISE EXCEPTION 'Parâmetros da sincronização inválidos.';
  END IF;
  IF jsonb_typeof(p_jogos) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Calendário inválido.';
  END IF;
  IF jsonb_array_length(p_jogos) > 360 THEN
    RAISE EXCEPTION 'Calendário inválido.';
  END IF;
  SELECT * INTO STRICT v_conf FROM public.calendar_sync_settings c
  WHERE c.season_id = p_epoca FOR UPDATE;
  IF (v_conf.season_year, v_conf.round_offset) IS DISTINCT FROM (p_ano, p_desvio)
    OR (p_agendado AND NOT v_conf.enabled) THEN
    RAISE EXCEPTION 'A configuração do calendário mudou.';
  END IF;
  SELECT * INTO STRICT v_epoca FROM public.seasons s WHERE s.id = p_epoca AND s.status = 'active';

  IF NOT p_previa THEN
    IF v_conf.last_source_at >= p_fonte_em THEN
      RETURN jsonb_build_object('previa', false, 'jogos', '[]'::jsonb, 'sincronizadoEm', v_conf.last_sync_at);
    END IF;
    LOCK TABLE public.jornadas, public.matches IN SHARE ROW EXCLUSIVE MODE;
    v_agora := clock_timestamp();
  END IF;
  FOR v_jogo IN SELECT * FROM jsonb_to_recordset(p_jogos) AS fonte(
    id bigint, ronda integer, hora timestamptz, estado text, casa text, fora text, casas text[], foras text[]
  ) ORDER BY hora, id
  LOOP
    v_numero := v_jogo.ronda + v_conf.round_offset;
    IF v_numero < 1 THEN CONTINUE; END IF;
    v_acao := NULL;
    v_motivo := NULL;
    SELECT * INTO v_local FROM public.matches m
    WHERE m.season_id = p_epoca AND m.football_data_match_id = v_jogo.id;

    IF v_local.id IS NULL AND (v_jogo.estado <> 'TIMED' OR v_jogo.hora <= v_agora
      OR v_jogo.hora > v_agora + interval '45 days') THEN CONTINUE; END IF;
    IF v_local.id IS NOT NULL AND v_local.status IS DISTINCT FROM 'scheduled' THEN CONTINUE; END IF;
    IF v_local.id IS NOT NULL AND v_jogo.estado = 'FINISHED' THEN CONTINUE; END IF;

    IF v_jogo.estado <> 'TIMED' OR v_jogo.hora <= v_agora THEN
      IF v_jogo.estado IN ('POSTPONED', 'CANCELLED') THEN
        v_motivo := 'O fornecedor adiou ou cancelou o jogo sem nova data confirmada.';
      END IF;
    ELSIF v_local.id IS NOT NULL THEN
      IF v_local.kickoff IS DISTINCT FROM v_jogo.hora THEN
        IF v_local.kickoff <= v_agora THEN
          v_motivo := 'O prazo anterior já fechou. Revê a alteração da hora.';
        ELSE
          v_acao := 'atualizado';
          IF NOT p_previa THEN
            UPDATE public.matches SET kickoff = v_jogo.hora WHERE id = v_local.id;
          END IF;
        END IF;
      END IF;
    ELSE
      SELECT array_agg(j.id) INTO v_jornadas
      FROM public.jornadas j WHERE j.season_id = p_epoca AND j.numero = v_numero;
      v_jornada := v_jornadas[1];

      SELECT array_agg(m.id) INTO v_candidatos FROM public.matches m
      WHERE m.season_id = p_epoca AND m.football_data_match_id IS NULL
        AND public.corresponde_equipa_calendario('PPL', m.home_team, v_jogo.casas)
        AND public.corresponde_equipa_calendario('PPL', m.away_team, v_jogo.foras);

      IF cardinality(v_jornadas) > 1 OR cardinality(v_candidatos) > 1 THEN
        v_motivo := 'Há mais de uma jornada ou jogo que corresponde a este registo.';
      ELSIF cardinality(v_candidatos) = 1 THEN
        SELECT * INTO STRICT v_local FROM public.matches WHERE id = v_candidatos[1];
        IF v_local.status IS DISTINCT FROM 'scheduled' OR v_local.kickoff <= v_agora THEN
          v_motivo := 'O jogo existente já começou ou tem resultado.';
        ELSE
          v_acao := 'associado';
          IF NOT p_previa THEN
            UPDATE public.matches
            SET football_data_match_id = v_jogo.id, football_data_competition = 'PPL', kickoff = v_jogo.hora WHERE id = v_local.id;
          END IF;
        END IF;
      ELSIF EXISTS (
        SELECT 1 FROM public.matches m
        WHERE m.season_id = p_epoca AND m.football_data_match_id IS NULL AND (
          m.jornada_id = v_jornada OR (
            m.kickoff BETWEEN v_jogo.hora - interval '1 day' AND v_jogo.hora + interval '1 day'
            AND (public.corresponde_equipa_calendario('PPL', m.home_team, v_jogo.casas)
              OR public.corresponde_equipa_calendario('PPL', m.away_team, v_jogo.foras))
          ))
      ) THEN
        v_motivo := 'Há jogos manuais sem correspondência segura nesta jornada ou data.';
      ELSE
        v_acao := 'criado';
        IF NOT p_previa THEN
          IF v_jornada IS NULL THEN
            INSERT INTO public.jornadas (competition_id, season_id, numero, nome)
            VALUES (v_epoca.competition_id, p_epoca, v_numero, 'Jornada ' || v_numero)
            RETURNING id INTO v_jornada;
          END IF;
          INSERT INTO public.matches (competition_id, season_id, jornada_id, home_team, away_team, kickoff,
            is_bonus, football_data_match_id, football_data_competition)
          VALUES (v_epoca.competition_id, p_epoca, v_jornada, v_jogo.casa, v_jogo.fora, v_jogo.hora, false, v_jogo.id, 'PPL');
        END IF;
      END IF;
    END IF;

    IF v_acao IS NOT NULL OR v_motivo IS NOT NULL THEN
      v_detalhes := v_detalhes || jsonb_build_array(jsonb_build_object(
        'id', v_jogo.id, 'casa', v_jogo.casa, 'fora', v_jogo.fora, 'hora', v_jogo.hora,
        'jornada', v_numero, 'acao', COALESCE(v_acao, 'rever'), 'motivo', v_motivo));
    END IF;
  END LOOP;
  v_relatorio := jsonb_build_object('previa', p_previa, 'jogos', v_detalhes,
    'sincronizadoEm', CASE WHEN NOT p_previa THEN v_agora END);
  IF NOT p_previa THEN
    UPDATE public.calendar_sync_settings SET last_source_at = p_fonte_em, last_sync_at = v_agora, last_report = v_relatorio
    WHERE season_id = p_epoca;
  END IF;
  RETURN v_relatorio;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.aprovar_participante(p_user_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_competition_id uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_admin() THEN
    RAISE EXCEPTION 'Apenas o administrador pode aprovar participantes.';
  END IF;

  SELECT id
  INTO v_competition_id
  FROM public.competitions
  WHERE active = true
  ORDER BY created_at DESC, id DESC
  LIMIT 1;

  IF v_competition_id IS NULL THEN
    RAISE EXCEPTION 'Não existe nenhuma competição ativa.';
  END IF;

  UPDATE public.profiles
  SET approval_status = 'approved'
  WHERE id = p_user_id
    AND role = 'participant'
    AND approval_status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Participante não encontrado ou não está pendente.';
  END IF;

  INSERT INTO public.competition_members (
    competition_id,
    user_id
  )
  VALUES (
    v_competition_id,
    p_user_id
  )
  ON CONFLICT (competition_id, user_id) DO NOTHING;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.associar_jogo_lembrete_notificacao()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NEW.type ~ '^reminder_(24h|1h)_[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN
    NEW.match_id := right(NEW.type, 36)::uuid;
  ELSIF NEW.type IS DISTINCT FROM 'match_reminder' THEN
    RETURN NEW;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.matches m
    JOIN public.seasons s ON s.id = m.season_id AND s.status = 'active'
    JOIN public.competition_members cm ON cm.competition_id = m.competition_id AND cm.user_id = NEW.user_id
    JOIN public.profiles p ON p.id = cm.user_id AND p.approval_status = 'approved'
    WHERE m.id = NEW.match_id AND m.status = 'scheduled' AND m.kickoff > now()
      AND NOT EXISTS (
        SELECT 1 FROM public.predictions pr WHERE pr.match_id = m.id AND pr.user_id = NEW.user_id
      )
  ) THEN RETURN NULL; END IF;
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.check_prediction_rules()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  match_kickoff timestamptz;
  match_status text;
  competition uuid;
BEGIN
  -- A importação já validou os dois jogos e verificou conflitos sob bloqueio.
  IF TG_OP = 'UPDATE'
    AND OLD.match_id IS DISTINCT FROM NEW.match_id
    AND OLD.id IS NOT DISTINCT FROM NEW.id
    AND OLD.user_id IS NOT DISTINCT FROM NEW.user_id
    AND OLD.home_goals IS NOT DISTINCT FROM NEW.home_goals
    AND OLD.away_goals IS NOT DISTINCT FROM NEW.away_goals
    AND EXISTS (
      SELECT 1 FROM public.calendar_prediction_transfers t
      WHERE t.transacao = pg_catalog.pg_current_xact_id_if_assigned()
        AND t.origem = OLD.match_id AND t.destino = NEW.match_id
    ) THEN
    RETURN NEW;
  END IF;

  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sessão não autenticada.';
  END IF;

  IF TG_OP = 'UPDATE' AND (OLD.user_id <> NEW.user_id OR OLD.match_id <> NEW.match_id) THEN
    RAISE EXCEPTION 'Não podes transferir um prognóstico para outro utilizador ou jogo.';
  END IF;

  IF NEW.user_id <> auth.uid() THEN
    RAISE EXCEPTION 'Só podes registar os teus próprios prognósticos.';
  END IF;

  SELECT kickoff, status, competition_id INTO match_kickoff, match_status, competition
  FROM public.matches WHERE id = NEW.match_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Jogo não encontrado.';
  END IF;
  IF match_status IS DISTINCT FROM 'scheduled' THEN
    RAISE EXCEPTION 'Este jogo não está disponível para prognosticar.';
  END IF;
  IF match_kickoff IS NULL OR NOT pg_catalog.isfinite(match_kickoff) OR pg_catalog.clock_timestamp() >= match_kickoff THEN
    RAISE EXCEPTION 'O prazo para este prognóstico terminou.';
  END IF;
  IF NOT public.is_approved() THEN
    RAISE EXCEPTION 'A tua conta ainda não foi aprovada.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.competition_members
    WHERE competition_id = competition AND user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Não pertences a esta competição.';
  END IF;
  IF NEW.home_goals < 0 OR NEW.away_goals < 0 THEN
    RAISE EXCEPTION 'Os golos não podem ser negativos.';
  END IF;
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.concluir_envio_push(p_fila_id uuid, p_claim_token uuid, p_estado text, p_http integer DEFAULT NULL::integer, p_erro text DEFAULT NULL::text, p_p256dh text DEFAULT NULL::text, p_auth text DEFAULT NULL::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_q public.push_delivery_queue%ROWTYPE;
BEGIN
  IF p_estado IS NULL OR p_estado NOT IN ('accepted','failed','uncertain','cancelled','pending')
    OR (p_http IS NOT NULL AND p_http NOT BETWEEN 100 AND 599)
    OR (p_erro IS NOT NULL AND p_erro NOT IN ('endpoint_unsupported','prepare_failed','transport_uncertain',
      'provider_rejected','rate_limited','no_longer_eligible','subscription_expired')) THEN
    RAISE EXCEPTION 'Conclusão de envio inválida.';
  END IF;
  IF p_estado = 'accepted' AND (p_http IS NULL OR p_http NOT BETWEEN 200 AND 299) THEN
    RAISE EXCEPTION 'Aceitação sem confirmação do fornecedor.';
  END IF;
  IF p_estado = 'pending' AND p_http IS DISTINCT FROM 429 THEN
    RAISE EXCEPTION 'Só uma rejeição explícita 429 permite nova tentativa.';
  END IF;
  SELECT * INTO v_q FROM public.push_delivery_queue
    WHERE id = p_fila_id AND claim_token = p_claim_token AND status = 'sending' FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE public.push_delivery_queue SET
    status = CASE WHEN p_estado = 'pending' AND (attempts >= 3 OR expires_at <= now() + interval '1 minute')
      THEN 'failed' ELSE p_estado END,
    available_at = CASE WHEN p_estado = 'pending' THEN now() + interval '1 minute' ELSE available_at END,
    provider_status = p_http, error_code = p_erro, updated_at = now()
    WHERE id = v_q.id;
  IF p_http IN (404,410) AND p_estado = 'failed' THEN
    -- Uma renovação entretanto feita não pode ser eliminada por um pedido antigo.
    DELETE FROM public.push_subscriptions WHERE id = v_q.subscription_id
      AND p256dh = p_p256dh AND auth = p_auth AND updated_at <= v_q.created_at;
  END IF;
  RETURN true;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.confirmar_envio_push(p_fila_id uuid, p_claim_token uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
SELECT public.dados_envio_push(q.id)
FROM public.push_delivery_queue q
WHERE q.id = p_fila_id AND q.status = 'sending' AND q.claim_token = p_claim_token
  AND q.claimed_at >= now() - interval '1 minute';
$function$
;
CREATE OR REPLACE FUNCTION public.contar_notificacoes_nao_lidas()
 RETURNS bigint
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT count(*)
  FROM public.notifications n
  JOIN public.profiles p ON p.id = n.user_id AND p.approval_status = 'approved'
  WHERE n.user_id = (SELECT auth.uid()) AND n.is_read IS FALSE;
$function$
;
CREATE OR REPLACE FUNCTION public.convidar_para_jornada(p_competition_id uuid, p_jornada_id uuid, p_adversario uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;
CREATE OR REPLACE FUNCTION public.corresponde_equipa_calendario(p_competicao text, p_equipa text, p_variantes text[])
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT COALESCE(public.normalizar_equipa_calendario(p_equipa) = ANY(p_variantes), false)
    OR EXISTS (
      SELECT 1 FROM public.calendar_team_aliases a
      WHERE a.competition_code = p_competicao AND a.alias = public.normalizar_equipa_calendario(p_equipa)
        AND a.official_name = ANY(p_variantes) AND NOT a.ambiguous
    );
$function$
;
CREATE OR REPLACE FUNCTION public.dados_envio_push(p_fila_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
SELECT pg_catalog.jsonb_build_object(
  'id', q.id, 'claimToken', q.claim_token, 'subscriptionId', s.id, 'matchId', m.id,
  'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth,
  'expiresAt', LEAST(q.expires_at, CASE WHEN n.type = 'match_result' THEN q.expires_at ELSE m.kickoff END),
  'title', CASE n.type
    WHEN 'new_match' THEN '⚽ Novo jogo disponível'
    WHEN 'match_result' THEN CASE
      WHEN ps.exact_score IS TRUE THEN '🎯 Acertaste no resultado exato!'
      WHEN ps.points > 0 THEN '✅ Acertaste na tendência!'
      WHEN ps.points = 0 THEN '❌ Não acertaste no prognóstico'
      ELSE '🏁 Resultado disponível'
    END
    ELSE '⏰ Falta o teu prognóstico'
  END,
  'body', CASE WHEN n.type = 'match_result' THEN
      m.home_team || ' ' || m.home_score::text || ' - ' || m.away_score::text || ' ' || m.away_team ||
        CASE WHEN ps.prediction_id IS NULL THEN ' · Não fizeste prognóstico.' ELSE '' END
    WHEN n.type = 'new_match' THEN m.home_team || ' vs ' || m.away_team
    ELSE m.home_team || ' vs ' || m.away_team || ' — ainda não fizeste o teu prognóstico. Consulta o prazo na aplicação.' END
)
FROM public.push_delivery_queue q
JOIN public.notifications n ON n.id = q.notification_id
JOIN public.push_subscriptions s ON s.id = q.subscription_id AND s.user_id = n.user_id
JOIN public.profiles p ON p.id = n.user_id AND p.approval_status = 'approved'
JOIN public.matches m ON m.id = n.match_id
LEFT JOIN public.prediction_scores ps
  ON n.type = 'match_result' AND ps.match_id = m.id AND ps.user_id = n.user_id
JOIN public.seasons ep ON ep.id = m.season_id AND ep.competition_id = m.competition_id AND ep.status = 'active'
JOIN public.push_dispatch_settings cfg ON cfg.singleton AND cfg.enabled
WHERE q.id = p_fila_id AND q.status IN ('pending', 'sending')
  AND q.expires_at > now() AND NOT n.is_read
  AND n.created_at >= cfg.activated_at AND n.created_at <= now() + interval '1 minute'
  AND q.created_at >= cfg.activated_at
  AND s.created_at <= q.created_at AND s.updated_at <= q.created_at
  AND (NOT cfg.admin_only OR p.role = 'admin')
  AND public.tipo_push_permitido(n.user_id, n.type)
  AND EXISTS (SELECT 1 FROM public.competition_members cm
    WHERE cm.user_id = n.user_id AND cm.competition_id = m.competition_id)
  AND (
    (n.type = 'new_match' AND m.status = 'scheduled' AND m.kickoff > now())
    OR (n.type = 'match_result' AND m.status = 'finished' AND m.home_score IS NOT NULL AND m.away_score IS NOT NULL)
    OR (n.type IN ('reminder_1h_' || m.id::text, 'reminder_24h_' || m.id::text)
      AND m.status = 'scheduled' AND m.kickoff > now()
      AND NOT EXISTS (SELECT 1 FROM public.predictions pr WHERE pr.match_id = m.id AND pr.user_id = n.user_id)
      AND ((n.type = 'reminder_1h_' || m.id::text AND m.kickoff <= now() + interval '1 hour')
        OR (n.type = 'reminder_24h_' || m.id::text AND m.kickoff > now() + interval '23 hours'
          AND m.kickoff <= now() + interval '24 hours')))
  );
$function$
;
CREATE OR REPLACE FUNCTION public.desfazer_notificacoes_lidas(p_lote uuid)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_total bigint;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = v_user AND p.approval_status = 'approved'
  ) THEN
    RAISE EXCEPTION 'Conta indisponível.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.notifications
  SET is_read = false, read_batch_id = NULL, read_batch_expires_at = NULL
  WHERE user_id = v_user AND read_batch_id = p_lote
    AND is_read IS TRUE AND read_batch_expires_at > clock_timestamp();
  GET DIAGNOSTICS v_total = ROW_COUNT;
  RETURN v_total;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.emblema_alias_calendario(p_nome text, p_competicao text)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT CASE WHEN count(DISTINCT crest) = 1 THEN min(crest) END
  FROM public.calendar_team_aliases
  WHERE alias = public.normalizar_equipa_calendario(p_nome)
    AND (p_competicao IS NULL OR competition_code = p_competicao)
    AND NOT ambiguous;
$function$
;
CREATE OR REPLACE FUNCTION public.enfileirar_nova_notificacao_push()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_settings public.push_dispatch_settings%ROWTYPE;
  v_now timestamptz := clock_timestamp();
  v_key text;
BEGIN
  SELECT * INTO v_settings FROM public.push_dispatch_settings WHERE singleton;
  IF NOT FOUND OR NOT v_settings.enabled THEN RETURN NEW; END IF;

  -- Só avisos novos, ainda não lidos e de tipos conhecidos. Sem carga histórica.
  IF NEW.is_read OR NEW.created_at < v_settings.activated_at
     OR NEW.created_at < v_now - interval '10 minutes'
     OR NEW.created_at > v_now + interval '1 minute'
     OR NOT public.tipo_push_permitido(NEW.user_id, NEW.type)
     OR NOT (
       NEW.type IN ('new_match', 'match_result')
       OR NEW.type ~ '^reminder_(24h|1h)_[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
     ) THEN RETURN NEW; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = NEW.user_id AND p.approval_status = 'approved'
      AND (NOT v_settings.admin_only OR p.role = 'admin')
      AND EXISTS (SELECT 1 FROM public.competition_members cm WHERE cm.user_id = p.id)
  ) THEN RETURN NEW; END IF;

  -- Os lembretes do mesmo jogo/tipo não voltam a entrar para o mesmo dispositivo.
  v_key := CASE WHEN NEW.type LIKE 'reminder_%'
    THEN 'reminder:' || NEW.user_id::text || ':' || lower(NEW.type)
    ELSE 'notification:' || NEW.id::text END;

  INSERT INTO public.push_delivery_queue (
    notification_id, subscription_id, dedup_key, available_at, expires_at, created_at, updated_at
  )
  SELECT NEW.id, s.id, v_key, v_now,
    LEAST(v_now + interval '10 minutes', NEW.created_at + interval '10 minutes'), v_now, v_now
  FROM public.push_subscriptions s
  WHERE s.user_id = NEW.user_id AND s.created_at <= v_now
  ON CONFLICT (subscription_id, dedup_key) DO NOTHING;
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- A fila push é acessória: um erro não deve impedir o aviso, jogo ou resultado.
  -- Só o código SQL é registado; nunca conteúdos, chaves ou endpoints.
  RAISE WARNING 'Fila push: inserção ignorada (SQLSTATE %).', SQLSTATE;
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.enviar_lembretes_jogos()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  -- Lembretes 24 horas antes dos jogos
  INSERT INTO public.notifications (
    user_id, title, message, type
  )
  SELECT
    cm.user_id,
    '⏰ Jogo amanhã',
    m.home_team || ' vs ' || m.away_team ||
    ' — ainda não fizeste o teu prognóstico!',
    'reminder_24h_' || m.id::text
  FROM public.matches m
  JOIN public.competition_members cm
    ON cm.competition_id = m.competition_id
  JOIN public.profiles p
    ON p.id = cm.user_id
  WHERE m.status = 'scheduled'
    AND m.kickoff > now() + interval '23 hours'
    AND m.kickoff <= now() + interval '24 hours'
    AND p.approval_status = 'approved'
    AND NOT EXISTS (
      SELECT 1
      FROM public.predictions pr
      WHERE pr.match_id = m.id
        AND pr.user_id = cm.user_id
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.notifications n
      WHERE n.user_id = cm.user_id
        AND n.type = 'reminder_24h_' || m.id::text
    );

  -- Lembretes 1 hora antes dos jogos
  INSERT INTO public.notifications (
    user_id, title, message, type
  )
  SELECT
    cm.user_id,
    '🚨 Última oportunidade!',
    m.home_team || ' vs ' || m.away_team ||
    ' começa dentro de 1 hora. Faz o teu prognóstico!',
    'reminder_1h_' || m.id::text
  FROM public.matches m
  JOIN public.competition_members cm
    ON cm.competition_id = m.competition_id
  JOIN public.profiles p
    ON p.id = cm.user_id
  WHERE m.status = 'scheduled'
    AND m.kickoff > now()
    AND m.kickoff <= now() + interval '1 hour'
    AND p.approval_status = 'approved'
    AND NOT EXISTS (
      SELECT 1
      FROM public.predictions pr
      WHERE pr.match_id = m.id
        AND pr.user_id = cm.user_id
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.notifications n
      WHERE n.user_id = cm.user_id
        AND n.type = 'reminder_1h_' || m.id::text
    );
END;
$function$
;
CREATE OR REPLACE FUNCTION public.enviar_mensagem_chat(p_competition_id uuid, p_mensagem text, p_match_id uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  v_id uuid;
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RAISE EXCEPTION 'Tens de iniciar sessão.';
  END IF;

  IF p_mensagem IS NULL
     OR char_length(trim(p_mensagem)) NOT BETWEEN 1 AND 1000 THEN
    RAISE EXCEPTION 'A mensagem deve ter entre 1 e 1000 caracteres.';
  END IF;

  INSERT INTO public.chat_messages (
    competition_id,
    match_id,
    user_id,
    message
  )
  VALUES (
    p_competition_id,
    p_match_id,
    (SELECT auth.uid()),
    trim(p_mensagem)
  )
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.guardar_alias_emblema_calendario(p_epoca uuid, p_jogo uuid, p_lado text, p_competicao text, p_nome text, p_oficial text, p_emblema text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_jogo public.matches%ROWTYPE;
  v_alias text := public.normalizar_equipa_calendario(p_nome);
  v_oficial text := public.normalizar_equipa_calendario(p_oficial);
  v_emblema_anterior text;
  v_alterados integer;
BEGIN
  IF p_lado IS NULL OR p_lado NOT IN ('casa', 'fora')
    OR p_competicao IS NULL OR p_competicao NOT IN ('PL','PD','SA','BL1','FL1','PPL','CL','EL','UECL')
    OR COALESCE(v_alias, '') = '' OR COALESCE(v_oficial, '') = '' OR p_emblema IS NULL THEN
    RAISE EXCEPTION 'Correspondência inválida.';
  END IF;

  -- Serializa correções com nomes iguais, incluindo em jogos de outras épocas.
  PERFORM pg_advisory_xact_lock(hashtextextended('predict-league-alias:' || v_alias, 0));
  SELECT m.* INTO STRICT v_jogo FROM public.matches m JOIN public.seasons s ON s.id = m.season_id
    WHERE m.id = p_jogo AND s.id = p_epoca AND s.status = 'active' FOR UPDATE OF m;
  IF (CASE WHEN p_lado = 'casa' THEN v_jogo.home_team ELSE v_jogo.away_team END) IS DISTINCT FROM p_nome
    OR (v_jogo.football_data_competition IS NOT NULL AND v_jogo.football_data_competition <> p_competicao) THEN
    RAISE EXCEPTION 'O jogo mudou. Atualiza a jornada.';
  END IF;

  v_emblema_anterior := public.emblema_alias_calendario(p_nome, NULL);
  INSERT INTO public.calendar_team_aliases (competition_code, alias, official_name, crest, ambiguous)
    VALUES (p_competicao, v_alias, v_oficial, p_emblema, false)
    ON CONFLICT (competition_code, alias) DO UPDATE
      SET official_name = EXCLUDED.official_name, crest = EXCLUDED.crest, ambiguous = false;

  -- Se o nome representar clubes diferentes, os jogos sem competição precisam de uma escolha individual.
  UPDATE public.matches m
    SET home_crest_competition = CASE WHEN m.id = p_jogo AND p_lado = 'casa'
          THEN p_competicao ELSE m.home_crest_competition END,
        away_crest_competition = CASE WHEN m.id = p_jogo AND p_lado = 'fora'
          THEN p_competicao ELSE m.away_crest_competition END,
        home_crest = CASE
          WHEN m.id = p_jogo AND p_lado = 'casa' THEN p_emblema
          WHEN m.football_data_competition IS NULL AND m.home_crest_competition IS NULL AND m.home_crest = v_emblema_anterior
            AND public.normalizar_equipa_calendario(m.home_team) = v_alias THEN NULL
          ELSE m.home_crest END,
        away_crest = CASE
          WHEN m.id = p_jogo AND p_lado = 'fora' THEN p_emblema
          WHEN m.football_data_competition IS NULL AND m.away_crest_competition IS NULL AND m.away_crest = v_emblema_anterior
            AND public.normalizar_equipa_calendario(m.away_team) = v_alias THEN NULL
          ELSE m.away_crest END
    WHERE m.id = p_jogo OR (
      (m.football_data_competition IS NULL OR m.football_data_competition = p_competicao)
      AND v_alias IN (public.normalizar_equipa_calendario(m.home_team), public.normalizar_equipa_calendario(m.away_team))
    );

  GET DIAGNOSTICS v_alterados = ROW_COUNT;
  RETURN v_alterados;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.guardar_config_calendario(p_epoca uuid, p_ano integer, p_desvio integer, p_ativo boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_conf public.calendar_sync_settings%ROWTYPE;
BEGIN
  IF NOT public.pode_gerir_calendario() THEN
    RAISE EXCEPTION 'Calendário reservado a administradores.' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.seasons s WHERE s.id = p_epoca AND s.status = 'active') THEN
    RAISE EXCEPTION 'Seleciona uma época ativa.';
  END IF;
  PERFORM 1 FROM public.calendar_sync_settings c WHERE c.season_id = p_epoca FOR UPDATE;
  IF EXISTS (
    SELECT 1 FROM public.calendar_sync_settings c JOIN public.matches m ON m.season_id = c.season_id
    WHERE c.season_id = p_epoca AND m.football_data_competition = 'PPL'
      AND (c.season_year, c.round_offset) IS DISTINCT FROM (p_ano, p_desvio)
  ) THEN
    RAISE EXCEPTION 'A época e o desvio não podem mudar depois de associar jogos.';
  END IF;
  INSERT INTO public.calendar_sync_settings (season_id, season_year, round_offset, enabled)
  VALUES (p_epoca, p_ano, p_desvio, p_ativo)
  ON CONFLICT (season_id) DO UPDATE SET season_year = EXCLUDED.season_year,
    round_offset = EXCLUDED.round_offset, enabled = EXCLUDED.enabled
  RETURNING * INTO v_conf;
  RETURN to_jsonb(v_conf);
END;
$function$
;
CREATE OR REPLACE FUNCTION public.guardar_emblemas_calendario(p_epoca uuid, p_competicao text, p_jogos jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_alterados integer;
  v_dominio constant text :=
    '^https://crests[.]football-data[.]org/[A-Za-z0-9_-]{1,100}[.](svg|png|webp)$';
BEGIN
  IF jsonb_typeof(p_jogos) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Lista de emblemas inválida.';
  END IF;
  IF jsonb_array_length(p_jogos) > 650 THEN
    RAISE EXCEPTION 'Lista de emblemas inválida.';
  END IF;

  WITH dados AS (
    SELECT fonte.id, fonte.casas, fonte.foras,
      CASE WHEN fonte.emblema_casa ~ v_dominio THEN fonte.emblema_casa END AS casa,
      CASE WHEN fonte.emblema_fora ~ v_dominio THEN fonte.emblema_fora END AS fora
    FROM jsonb_to_recordset(p_jogos) AS fonte(
      id bigint, casas text[], foras text[], emblema_casa text, emblema_fora text
    )
  ),
  importados AS (
    UPDATE public.matches m
      SET home_crest = COALESCE(d.casa, m.home_crest),
          away_crest = COALESCE(d.fora, m.away_crest)
    FROM dados d
    WHERE m.season_id = p_epoca AND m.football_data_competition = p_competicao
      AND m.football_data_match_id = d.id
      AND (COALESCE(d.casa, m.home_crest), COALESCE(d.fora, m.away_crest))
        IS DISTINCT FROM (m.home_crest, m.away_crest)
    RETURNING m.id
  ),
  equipas AS (
    SELECT casas[1] AS oficial, casas AS nomes, casa AS emblema FROM dados
    UNION ALL
    SELECT foras[1], foras, fora FROM dados
  ),
  nomes_para_emblemas AS (
    SELECT variante.nome, e.oficial, e.emblema
    FROM equipas e
    CROSS JOIN LATERAL unnest(e.nomes) AS variante(nome)
    UNION ALL
    SELECT a.alias, e.oficial, e.emblema
    FROM equipas e
    JOIN public.calendar_team_aliases a ON a.official_name = ANY(e.nomes)
    WHERE a.competition_code = p_competicao AND NOT a.ambiguous
  ),
  emblemas_por_nome AS (
    SELECT nome, min(oficial) AS oficial, min(emblema) AS emblema
    FROM nomes_para_emblemas
    WHERE oficial <> '' AND nome <> ''
    GROUP BY nome
    HAVING count(DISTINCT oficial) = 1 AND count(DISTINCT emblema) <= 1
  ),
  manuais AS (
    UPDATE public.matches m
      SET home_crest = COALESCE(m.home_crest, c.emblema),
          away_crest = COALESCE(m.away_crest, f.emblema)
    FROM emblemas_por_nome c, emblemas_por_nome f
    WHERE m.season_id = p_epoca AND m.football_data_match_id IS NULL
      AND p_competicao IS NOT NULL
      AND (m.football_data_competition IS NULL OR m.football_data_competition = p_competicao)
      AND c.nome = public.normalizar_equipa_calendario(m.home_team)
      AND f.nome = public.normalizar_equipa_calendario(m.away_team)
      AND c.oficial <> f.oficial
      AND ((m.home_crest IS NULL AND c.emblema IS NOT NULL)
        OR (m.away_crest IS NULL AND f.emblema IS NOT NULL))
    RETURNING m.id
  )
  SELECT (SELECT count(*) FROM importados) + (SELECT count(*) FROM manuais) INTO v_alterados;

  RETURN v_alterados;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.guardar_fotografia_perfil(p_competition_id uuid, p_imagem text)
 RETURNS boolean
 LANGUAGE sql
 SET search_path TO ''
AS $function$ SELECT predict_profiles.guardar(p_competition_id,p_imagem) $function$
;
CREATE OR REPLACE FUNCTION public.guardar_marcador_calendario(p_jogo uuid, p_fornecedor bigint, p_consultado_em timestamp with time zone, p_casa integer, p_fora integer, p_desempate boolean)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  WITH guardado AS (
    UPDATE public.calendar_result_reviews r
    SET home_score = p_casa, away_score = p_fora, extra_time = p_desempate
    WHERE r.match_id = p_jogo AND r.source_match_id = p_fornecedor AND r.checked_at = p_consultado_em
      AND r.home_score IS NULL AND p_casa >= 0 AND p_fora >= 0
    RETURNING 1
  )
  SELECT EXISTS (SELECT 1 FROM guardado);
$function$
;
CREATE OR REPLACE FUNCTION public.guardar_preferencias_push(p_conta uuid, p_new_matches boolean, p_reminders boolean, p_results boolean, p_challenge_invites boolean, p_challenge_results boolean, p_achievements boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM public.guardar_preferencias_push(p_conta,p_new_matches,p_reminders,p_results);
  UPDATE public.push_notification_preferences SET challenge_invites=p_challenge_invites,
    challenge_results=p_challenge_results,achievements=p_achievements WHERE user_id=p_conta;
  RETURN true;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.guardar_preferencias_push(p_conta uuid, p_new_matches boolean, p_reminders boolean, p_results boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF p_conta IS NULL OR p_conta IS DISTINCT FROM auth.uid() OR NOT EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = p_conta AND p.approval_status = 'approved'
  ) THEN
    RAISE EXCEPTION 'Não tens acesso a estas preferências.' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.push_notification_preferences (user_id, new_matches, reminders, results)
  VALUES (p_conta, p_new_matches, p_reminders, p_results)
  ON CONFLICT (user_id) DO UPDATE SET
    new_matches = EXCLUDED.new_matches, reminders = EXCLUDED.reminders, results = EXCLUDED.results;

  UPDATE public.push_delivery_queue q
  SET status = 'cancelled', error_code = 'push_preference_disabled', updated_at = now()
  FROM public.notifications n
  WHERE q.notification_id = n.id AND n.user_id = p_conta AND q.status = 'pending'
    AND NOT public.tipo_push_permitido(n.user_id, n.type);

  RETURN true;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  INSERT INTO public.profiles (
    id,
    email,
    display_name
  )
  VALUES (
    new.id,
    new.email,
    COALESCE(new.raw_user_meta_data ->> 'display_name', '')
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN new;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.importar_jogos_selecionados(p_epoca uuid, p_jornada uuid, p_competicao text, p_jogos jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_competicao uuid;
  v_jogo record;
  v_local public.matches%ROWTYPE;
  v_original public.matches%ROWTYPE;
  v_candidatos uuid[];
  v_agora timestamptz;
  v_acao text;
  v_detalhes jsonb := '[]'::jsonb;
BEGIN
  IF p_competicao IS NULL OR p_competicao NOT IN ('PL','PD','SA','BL1','FL1','PPL','CL','EL','UECL')
    OR jsonb_typeof(p_jogos) IS DISTINCT FROM 'array' OR jsonb_array_length(p_jogos) NOT BETWEEN 1 AND 40 THEN
    RAISE EXCEPTION 'Seleção de jogos inválida.';
  END IF;

  LOCK TABLE public.jornadas, public.matches, public.predictions IN SHARE ROW EXCLUSIVE MODE;
  SELECT j.competition_id INTO STRICT v_competicao FROM public.jornadas j
  JOIN public.seasons s ON s.id = j.season_id AND s.competition_id = j.competition_id AND s.status = 'active'
  WHERE j.id = p_jornada AND j.season_id = p_epoca;

  v_agora := clock_timestamp();
  FOR v_jogo IN SELECT * FROM jsonb_to_recordset(p_jogos) AS fonte(
    id bigint, hora timestamptz, estado text, casa text, fora text, casas text[], foras text[], destino uuid, novo boolean, manter_importado boolean
  ) ORDER BY hora, id
  LOOP
    IF v_jogo.estado IS DISTINCT FROM 'TIMED' OR v_jogo.hora IS NULL OR
      v_jogo.hora <= v_agora OR v_jogo.hora > v_agora + interval '45 days' THEN
      v_acao := 'indisponivel';
    ELSE
      SELECT * INTO v_local FROM public.matches m
      WHERE m.season_id = p_epoca AND m.football_data_match_id = v_jogo.id;
      IF v_jogo.destino IS NOT NULL THEN
        SELECT * INTO v_original FROM public.matches m
        WHERE m.id = v_jogo.destino AND m.season_id = p_epoca AND m.jornada_id = p_jornada;

        IF v_jogo.manter_importado IS TRUE THEN
          IF v_local.id IS NULL OR v_original.id IS NULL OR v_local.id = v_original.id
            OR v_local.jornada_id IS DISTINCT FROM p_jornada OR v_original.football_data_match_id IS NOT NULL
            OR v_original.status IS DISTINCT FROM 'scheduled' OR v_local.status IS DISTINCT FROM 'scheduled'
            OR v_original.kickoff <= v_agora OR v_local.kickoff <= v_agora
            OR v_original.home_score IS NOT NULL OR v_original.away_score IS NOT NULL
            OR v_local.home_score IS NOT NULL OR v_local.away_score IS NOT NULL
            OR EXISTS (SELECT 1 FROM public.predictions a JOIN public.predictions b ON b.user_id = a.user_id
              WHERE a.match_id = v_original.id AND b.match_id = v_local.id) THEN
            v_acao := 'importado_protegido';
          ELSE
            INSERT INTO public.calendar_prediction_transfers (transacao, origem, destino)
            VALUES (pg_catalog.pg_current_xact_id(), v_original.id, v_local.id);

            UPDATE public.predictions SET match_id = v_local.id WHERE match_id = v_original.id;

            DELETE FROM public.calendar_prediction_transfers
            WHERE transacao = pg_catalog.pg_current_xact_id() AND origem = v_original.id AND destino = v_local.id;
            UPDATE public.push_delivery_queue q SET status = 'cancelled',
              error_code = 'duplicate_match', updated_at = clock_timestamp()
            FROM public.notifications n
            WHERE n.id = q.notification_id AND n.match_id = v_original.id AND q.status = 'pending';

            UPDATE public.notifications SET match_id = v_local.id WHERE match_id = v_original.id;
            UPDATE public.matches SET is_bonus = COALESCE(v_local.is_bonus, false) OR COALESCE(v_original.is_bonus, false)
              WHERE id = v_local.id;
            DELETE FROM public.matches WHERE id = v_original.id;
            v_acao := 'importado_mantido';
          END IF;
        ELSIF v_original.id IS NULL OR v_original.status IS DISTINCT FROM 'scheduled'
          OR v_original.kickoff <= v_agora OR v_original.home_score IS NOT NULL OR v_original.away_score IS NOT NULL
          OR (v_original.football_data_match_id IS NOT NULL AND v_original.football_data_match_id <> v_jogo.id) THEN
          v_acao := 'rever';
        ELSIF v_local.id = v_original.id THEN
          v_acao := 'existente';
        ELSIF v_local.id IS NOT NULL AND (
          v_local.status IS DISTINCT FROM 'scheduled' OR v_local.kickoff <= v_agora
          OR v_local.home_score IS NOT NULL OR v_local.away_score IS NOT NULL
          OR v_local.is_bonus OR EXISTS (SELECT 1 FROM public.predictions p WHERE p.match_id = v_local.id)
        ) THEN
          v_acao := 'protegido';
        ELSE
          IF v_local.id IS NOT NULL THEN
            UPDATE public.push_delivery_queue q SET status = 'cancelled',
              error_code = 'duplicate_match', updated_at = clock_timestamp()
            FROM public.notifications n
            WHERE n.id = q.notification_id AND n.match_id = v_local.id AND q.status = 'pending';

            UPDATE public.notifications SET match_id = v_original.id WHERE match_id = v_local.id;
            DELETE FROM public.matches WHERE id = v_local.id;
          END IF;

          UPDATE public.matches SET football_data_match_id = v_jogo.id,
            football_data_competition = p_competicao, kickoff = v_jogo.hora WHERE id = v_original.id;
          v_acao := CASE WHEN v_local.id IS NULL THEN 'associado' ELSE 'corrigido' END;
        END IF;
      ELSIF v_local.id IS NOT NULL THEN
        IF v_local.status IS DISTINCT FROM 'scheduled' OR v_local.kickoff <= v_agora THEN
          v_acao := 'rever';
        ELSE
          v_acao := 'existente';
        END IF;
      ELSE
        SELECT array_agg(m.id) INTO v_candidatos FROM public.matches m
        WHERE m.season_id = p_epoca AND m.football_data_match_id IS NULL
          AND (m.jornada_id = p_jornada OR m.kickoff BETWEEN v_jogo.hora - interval '2 days' AND v_jogo.hora + interval '2 days')
          AND public.corresponde_equipa_calendario(p_competicao, m.home_team, v_jogo.casas)
          AND public.corresponde_equipa_calendario(p_competicao, m.away_team, v_jogo.foras);

        IF cardinality(v_candidatos) > 1 THEN
          v_acao := 'rever';
        ELSIF cardinality(v_candidatos) = 1 THEN
          SELECT * INTO STRICT v_local FROM public.matches WHERE id = v_candidatos[1];
          IF v_local.status IS DISTINCT FROM 'scheduled' OR v_local.kickoff <= v_agora
            OR v_local.kickoff NOT BETWEEN v_jogo.hora - interval '2 days' AND v_jogo.hora + interval '2 days' THEN
            v_acao := 'rever';
          ELSE
            UPDATE public.matches SET football_data_match_id = v_jogo.id,
              football_data_competition = p_competicao, kickoff = v_jogo.hora WHERE id = v_local.id;
            v_acao := 'associado';
          END IF;
        ELSIF v_jogo.novo IS NOT TRUE AND EXISTS (
          SELECT 1 FROM public.matches m WHERE m.season_id = p_epoca AND m.jornada_id = p_jornada
            AND m.football_data_match_id IS NULL
        ) THEN
          v_acao := 'rever';
        ELSE
          INSERT INTO public.matches (competition_id, season_id, jornada_id, home_team, away_team,
            kickoff, is_bonus, football_data_match_id, football_data_competition)
          VALUES (v_competicao, p_epoca, p_jornada, v_jogo.casa, v_jogo.fora, v_jogo.hora, false, v_jogo.id, p_competicao);
          v_acao := 'criado';
        END IF;
      END IF;
    END IF;
    IF v_jogo.destino IS NOT NULL AND v_acao IN ('associado', 'corrigido', 'importado_mantido') THEN
      PERFORM public.memorizar_alias_calendario(p_competicao, v_original.home_team, v_jogo.casa, v_jogo.casas);
      PERFORM public.memorizar_alias_calendario(p_competicao, v_original.away_team, v_jogo.fora, v_jogo.foras);
    END IF;

    v_detalhes := v_detalhes || jsonb_build_array(jsonb_build_object(
      'id', v_jogo.id, 'casa', v_jogo.casa, 'fora', v_jogo.fora, 'acao', v_acao
    ));
  END LOOP;

  RETURN jsonb_build_object('jogos', v_detalhes);
END;
$function$
;
CREATE OR REPLACE FUNCTION public.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role = 'admin'
      and approval_status = 'approved'
  );
$function$
;
CREATE OR REPLACE FUNCTION public.is_approved()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and approval_status = 'approved'
  );
$function$
;
CREATE OR REPLACE FUNCTION public.is_competition_member(p_competition_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.competition_members AS cm
    JOIN public.profiles AS p
      ON p.id = cm.user_id
    WHERE cm.competition_id = p_competition_id
      AND cm.user_id = (SELECT auth.uid())
      AND p.approval_status = 'approved'
  );
$function$
;
CREATE OR REPLACE FUNCTION public.listar_jogos_chat(p_competition_id uuid)
 RETURNS TABLE(id uuid, home_team text, away_team text, kickoff timestamp with time zone)
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  SELECT
    m.id,
    m.home_team,
    m.away_team,
    m.kickoff
  FROM public.matches AS m
  WHERE m.competition_id = p_competition_id
    AND EXISTS (
      SELECT 1
      FROM public.competition_members AS cm
      JOIN public.profiles AS p
        ON p.id = cm.user_id
      WHERE cm.competition_id = m.competition_id
        AND cm.user_id = (SELECT auth.uid())
        AND p.approval_status = 'approved'
    )
  ORDER BY m.kickoff DESC;
$function$
;
CREATE OR REPLACE FUNCTION public.log_changes()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  old_data jsonb;
  new_data jsonb;
  record_uuid uuid;
begin
  if tg_op <> 'INSERT' then
    old_data := to_jsonb(old);
    if old_data ? 'id' then
      record_uuid := (old_data ->> 'id')::uuid;
    elsif old_data ? 'user_id' then
      record_uuid := (old_data ->> 'user_id')::uuid;
    end if;
  end if;

  if tg_op <> 'DELETE' then
    new_data := to_jsonb(new);
    if new_data ? 'id' then
      record_uuid := (new_data ->> 'id')::uuid;
    elsif new_data ? 'user_id' then
      record_uuid := (new_data ->> 'user_id')::uuid;
    end if;
  end if;

  insert into public.audit_logs
    (actor_id, action, table_name, record_id, details)
  values (
    auth.uid(),
    tg_op,
    tg_table_name,
    record_uuid,
    jsonb_build_object('old', old_data, 'new', new_data)
  );

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.marcar_notificacao_lida(p_notificacao_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF (SELECT auth.uid()) IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.notifications
  SET is_read = true
  WHERE id = p_notificacao_id
    AND user_id = (SELECT auth.uid())
    AND is_read = false;

  RETURN FOUND;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.marcar_todas_notificacoes_lidas()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_lote uuid := gen_random_uuid();
  v_expira timestamptz := clock_timestamp() + interval '1 minute';
  v_total bigint;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p WHERE p.id = v_user AND p.approval_status = 'approved'
  ) THEN
    RAISE EXCEPTION 'Conta indisponível.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.notifications
  SET is_read = true, read_batch_id = v_lote, read_batch_expires_at = v_expira
  WHERE user_id = v_user AND is_read IS FALSE;
  GET DIAGNOSTICS v_total = ROW_COUNT;
  RETURN jsonb_build_object('total', v_total, 'lote', v_lote, 'expiraEm', v_expira);
END;
$function$
;
CREATE OR REPLACE FUNCTION public.memorizar_alias_calendario(p_competicao text, p_equipa text, p_oficial text, p_variantes text[])
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_alias text := public.normalizar_equipa_calendario(p_equipa);
  v_oficial text := public.normalizar_equipa_calendario(p_oficial);
BEGIN
  IF COALESCE(v_alias, '') = '' OR COALESCE(v_oficial, '') = ''
    OR NOT COALESCE(v_oficial = ANY(p_variantes), false)
    OR COALESCE(v_alias = ANY(p_variantes), false) THEN
    RETURN;
  END IF;

  INSERT INTO public.calendar_team_aliases AS a (competition_code, alias, official_name)
  VALUES (p_competicao, v_alias, v_oficial)
  ON CONFLICT (competition_code, alias) DO UPDATE SET ambiguous = true
  WHERE NOT a.ambiguous AND NOT COALESCE(a.official_name = ANY(p_variantes), false);
END;
$function$
;
CREATE OR REPLACE FUNCTION public.normalizar_equipa_calendario(p_nome text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
  SELECT regexp_replace(translate(lower(p_nome), 'áàâãäéèêëíìîïóòôõöúùûüç',
    'aaaaaeeeeiiiiooooouuuuc'), '[^a-z0-9]', '', 'g');
$function$
;
CREATE OR REPLACE FUNCTION public.notificar_novo_jogo()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NEW.status = 'scheduled' THEN
    INSERT INTO public.notifications (user_id, title, message, type, match_id)
    SELECT cm.user_id,
      '⚽ Novo jogo disponível',
      NEW.home_team || ' vs ' || NEW.away_team,
      'new_match',
      NEW.id
    FROM public.competition_members AS cm
    JOIN public.profiles AS p ON p.id = cm.user_id
    WHERE cm.competition_id = NEW.competition_id
      AND p.approval_status = 'approved';
  END IF;
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.notificar_resultado_jogo()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NEW.status = 'finished'
     AND OLD.status IS DISTINCT FROM 'finished'
     AND NEW.home_score IS NOT NULL
     AND NEW.away_score IS NOT NULL THEN
    INSERT INTO public.notifications (user_id, title, message, type, match_id)
    SELECT cm.user_id,
      '🏁 Resultado disponível',
      NEW.home_team || ' ' || NEW.home_score::text || ' - ' ||
        NEW.away_score::text || ' ' || NEW.away_team,
      'match_result',
      NEW.id
    FROM public.competition_members AS cm
    JOIN public.profiles AS p ON p.id = cm.user_id
    WHERE cm.competition_id = NEW.competition_id
      AND p.approval_status = 'approved';
  END IF;
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.obter_classificacao_ate_jornada(p_competition_id uuid, p_jornada_numero integer)
 RETURNS TABLE(user_id uuid, jogador text, jogos_pontuados bigint, pontos bigint, resultados_exatos bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT
    cm.user_id,
    COALESCE(NULLIF(p.display_name, ''), 'Jogador')::text AS jogador,

    COUNT(ps.prediction_id)
      FILTER (WHERE ps.points IS NOT NULL)::bigint AS jogos_pontuados,

    COALESCE(SUM(ps.points), 0)::bigint AS pontos,

    COUNT(ps.prediction_id)
      FILTER (WHERE ps.exact_score = true)::bigint AS resultados_exatos

  FROM public.competition_members cm

  JOIN public.profiles p
    ON p.id = cm.user_id

  LEFT JOIN public.matches m
    ON m.competition_id = cm.competition_id
    AND m.season_id = (
      SELECT s.id
      FROM public.seasons s
      WHERE s.competition_id = p_competition_id
        AND s.status = 'active'
    )
    AND m.jornada_id IN (
      SELECT j.id
      FROM public.jornadas j
      WHERE j.competition_id = p_competition_id
        AND j.season_id = m.season_id
        AND j.numero <= p_jornada_numero
    )

  LEFT JOIN public.prediction_scores ps
    ON ps.match_id = m.id
    AND ps.user_id = cm.user_id

  WHERE cm.competition_id = p_competition_id
    AND p.approval_status = 'approved'

    AND EXISTS (
      SELECT 1
      FROM public.competition_members meu
      JOIN public.profiles perfil
        ON perfil.id = meu.user_id
      WHERE meu.competition_id = p_competition_id
        AND meu.user_id = (SELECT auth.uid())
        AND perfil.approval_status = 'approved'
    )

  GROUP BY cm.user_id, p.display_name

  ORDER BY pontos DESC, resultados_exatos DESC, jogador ASC;
$function$
;
CREATE OR REPLACE FUNCTION public.obter_classificacao_jornada(p_competition_id uuid, p_jornada_id uuid)
 RETURNS TABLE(user_id uuid, jogador text, jogos_pontuados bigint, pontos bigint, resultados_exatos bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT
    perfil.id AS user_id,
    COALESCE(NULLIF(perfil.display_name, ''), 'Jogador')::text AS jogador,
    COUNT(ps.match_id) FILTER (
      WHERE ps.points IS NOT NULL
    ) AS jogos_pontuados,
    COALESCE(SUM(ps.points), 0)::bigint AS pontos,
    COUNT(ps.match_id) FILTER (
      WHERE ps.exact_score IS TRUE
        AND ps.points IS NOT NULL
    ) AS resultados_exatos
  FROM public.competition_members cm
  JOIN public.profiles perfil
    ON perfil.id = cm.user_id
  JOIN public.jornadas j
    ON j.id = p_jornada_id
  JOIN public.seasons s
    ON s.id = j.season_id
  LEFT JOIN public.prediction_scores ps
    ON ps.user_id = perfil.id
    AND EXISTS (
      SELECT 1
      FROM public.matches m
      WHERE m.id = ps.match_id
        AND m.jornada_id = j.id
        AND m.season_id = s.id
        AND m.competition_id = p_competition_id
    )
  WHERE cm.competition_id = p_competition_id
    AND perfil.approval_status = 'approved'
    AND s.competition_id = p_competition_id
    AND s.status = 'active'
    AND (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.competition_members meu_cm
      JOIN public.profiles meu_perfil
        ON meu_perfil.id = meu_cm.user_id
      WHERE meu_cm.competition_id = p_competition_id
        AND meu_cm.user_id = (SELECT auth.uid())
        AND meu_perfil.approval_status = 'approved'
    )
  GROUP BY perfil.id, perfil.display_name
  ORDER BY pontos DESC, resultados_exatos DESC, jogador ASC;
$function$
;
CREATE OR REPLACE FUNCTION public.obter_classificacao(p_competition_id uuid)
 RETURNS TABLE(user_id uuid, jogador text, jogos_pontuados bigint, pontos bigint, resultados_exatos bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT
    cm.user_id,

    COALESCE(
      NULLIF(p.display_name, ''),
      'Jogador'
    )::text AS jogador,

    COUNT(ps.prediction_id)
      FILTER (WHERE ps.points IS NOT NULL)::bigint
      AS jogos_pontuados,

    COALESCE(SUM(ps.points), 0)::bigint
      AS pontos,

    COUNT(ps.prediction_id)
      FILTER (WHERE ps.exact_score = true)::bigint
      AS resultados_exatos

  FROM public.competition_members cm

  JOIN public.profiles p
    ON p.id = cm.user_id

  LEFT JOIN public.matches m
    ON m.competition_id = cm.competition_id
    AND m.season_id = (
      SELECT s.id
      FROM public.seasons s
      WHERE s.competition_id = p_competition_id
        AND s.status = 'active'
    )

  LEFT JOIN public.prediction_scores ps
    ON ps.match_id = m.id
    AND ps.user_id = cm.user_id

  WHERE cm.competition_id = p_competition_id
    AND p.approval_status = 'approved'

    AND EXISTS (
      SELECT 1
      FROM public.competition_members meu
      JOIN public.profiles perfil
        ON perfil.id = meu.user_id
      WHERE meu.competition_id = p_competition_id
        AND meu.user_id = (SELECT auth.uid())
        AND perfil.approval_status = 'approved'
    )

  GROUP BY cm.user_id, p.display_name

  ORDER BY pontos DESC, resultados_exatos DESC, jogador ASC;
$function$
;
CREATE OR REPLACE FUNCTION public.obter_config_calendario(p_epoca uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT public.pode_gerir_calendario() THEN
    RAISE EXCEPTION 'Calendário reservado a administradores.' USING ERRCODE = '42501';
  END IF;
  RETURN (SELECT to_jsonb(c) FROM public.calendar_sync_settings c WHERE c.season_id = p_epoca);
END;
$function$
;
CREATE OR REPLACE FUNCTION public.obter_conquistas(p_competition_id uuid, p_season_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_season public.seasons%ROWTYPE;
  v_epocas jsonb;
  v_exatos bigint := 0;
  v_jogos bigint := 0;
  v_campeoes jsonb := '[]'::jsonb;
BEGIN
  IF v_user IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.competition_members cm
    JOIN public.profiles p ON p.id = cm.user_id
    WHERE cm.competition_id = p_competition_id AND cm.user_id = v_user
      AND p.approval_status = 'approved'
  ) THEN
    RAISE EXCEPTION 'Não tens acesso a esta competição.' USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object('id', s.id, 'nome', s.name,
    'estado', s.status) ORDER BY (s.status = 'active') DESC, s.created_at DESC, s.id), '[]'::jsonb)
  INTO v_epocas FROM public.seasons s
  WHERE s.competition_id = p_competition_id AND s.is_test IS FALSE
    AND s.status IN ('active', 'completed');

  IF p_season_id IS NULL THEN
    SELECT s.* INTO v_season FROM public.seasons s
    WHERE s.id = (v_epocas -> 0 ->> 'id')::uuid;
  ELSE
    SELECT s.* INTO v_season FROM public.seasons s
    WHERE s.id = p_season_id AND s.competition_id = p_competition_id
      AND s.is_test IS FALSE AND s.status IN ('active', 'completed');
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Esta época oficial não está disponível.' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF v_season.id IS NOT NULL THEN
    SELECT COUNT(*) INTO v_jogos FROM public.matches m
    WHERE m.competition_id = p_competition_id AND m.season_id = v_season.id;

    -- Cada prognóstico exato conta uma vez, mesmo num jogo bónus.
    SELECT COUNT(*) INTO v_exatos
    FROM public.prediction_scores ps JOIN public.matches m ON m.id = ps.match_id
    WHERE ps.user_id = v_user AND m.competition_id = p_competition_id
      AND m.season_id = v_season.id AND m.status = 'finished'
      AND m.home_score IS NOT NULL AND m.away_score IS NOT NULL
      AND ps.points IS NOT NULL AND ps.exact_score IS TRUE;

    -- Não usa a função da jornada existente, pois esta só admite a época ativa.
    -- Participantes e desempates seguem a classificação atual; o nome não desempata medalhas.
    WITH concluidas AS (
      SELECT j.id, j.numero, j.nome
      FROM public.jornadas j JOIN public.matches m ON m.jornada_id = j.id
        AND m.competition_id = p_competition_id AND m.season_id = v_season.id
      WHERE j.competition_id = p_competition_id AND j.season_id = v_season.id
      GROUP BY j.id, j.numero, j.nome
      HAVING bool_and(COALESCE(m.status = 'finished'
        AND m.home_score IS NOT NULL AND m.away_score IS NOT NULL, false))
    ), membros AS (
      SELECT p.id FROM public.profiles p WHERE p.approval_status = 'approved'
      AND EXISTS (SELECT 1 FROM public.competition_members cm
        WHERE cm.user_id = p.id AND cm.competition_id = p_competition_id)
    ), totais AS (
      SELECT j.id, j.numero, j.nome, p.id AS user_id,
        COALESCE(SUM(ps.points), 0) AS pontos,
        COUNT(ps.prediction_id) FILTER (WHERE ps.points IS NOT NULL AND ps.exact_score IS TRUE) AS exatos
      FROM concluidas j CROSS JOIN membros p
      JOIN public.matches m ON m.jornada_id = j.id
        AND m.competition_id = p_competition_id AND m.season_id = v_season.id
      LEFT JOIN public.prediction_scores ps ON ps.match_id = m.id AND ps.user_id = p.id
      GROUP BY j.id, j.numero, j.nome, p.id
    ), posicoes AS (
      SELECT *, rank() OVER (PARTITION BY id ORDER BY pontos DESC, exatos DESC) AS posicao
      FROM totais
    ), primeiros AS (
      SELECT *, COUNT(*) OVER (PARTITION BY id) AS vencedores FROM posicoes WHERE posicao = 1
    )
    SELECT COALESCE(jsonb_agg(jsonb_build_object('id', id, 'numero', numero,
      'nome', nome, 'pontos', pontos, 'exatos', exatos, 'partilhada', vencedores > 1)
      ORDER BY numero NULLS LAST, id), '[]'::jsonb)
    INTO v_campeoes FROM primeiros WHERE user_id = v_user;
  END IF;

  RETURN jsonb_build_object('versao', 1, 'competicaoId', p_competition_id,
    'utilizadorId', v_user, 'epocas', v_epocas,
    'epoca', CASE WHEN v_season.id IS NULL THEN NULL ELSE
      jsonb_build_object('id', v_season.id, 'nome', v_season.name, 'estado', v_season.status) END,
    'jogosRegistados', v_jogos, 'exatos', v_exatos,
    'primeiroPleno', v_exatos >= 1, 'especialista', v_exatos >= 10,
    'objetivoEspecialista', 10, 'jornadasCampeao', v_campeoes);
END;
$function$
;
CREATE OR REPLACE FUNCTION public.obter_desafios_jornada(p_competition_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;
CREATE OR REPLACE FUNCTION public.obter_desempenho_prognosticos(p_competition_id uuid, p_season_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_user uuid := auth.uid();
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.competition_members cm
    JOIN public.profiles p ON p.id = cm.user_id AND p.approval_status = 'approved'
    JOIN public.seasons s ON s.competition_id = cm.competition_id AND s.status IN ('active', 'completed')
    WHERE cm.competition_id = p_competition_id AND cm.user_id = v_user AND s.id = p_season_id
  ) THEN
    RAISE EXCEPTION 'Não tens acesso a esta época.' USING ERRCODE = '42501';
  END IF;

  RETURN (
    WITH pontuados AS (
      SELECT m.id, m.home_team, m.away_team, m.home_crest_competition, m.away_crest_competition,
        m.football_data_competition, ps.points, ps.exact_score
      FROM public.matches m
      JOIN public.prediction_scores ps ON ps.match_id = m.id AND ps.user_id = v_user AND ps.points IS NOT NULL
      WHERE m.competition_id = p_competition_id AND m.season_id = p_season_id
        AND m.status = 'finished' AND m.home_score IS NOT NULL AND m.away_score IS NOT NULL
    ),
    equipas AS (
      SELECT j.id, j.points, j.exact_score, lado.nome,
        coalesce(a.official_name, n.normalizado, lado.nome) AS chave,
        a.alias IS NOT NULL AS e_alias
      FROM pontuados j
      CROSS JOIN LATERAL (VALUES (j.home_team, j.home_crest_competition),
        (j.away_team, j.away_crest_competition)) lado(nome, competicao)
      CROSS JOIN LATERAL (SELECT nullif(public.normalizar_equipa_calendario(lado.nome), '') AS normalizado) n
      LEFT JOIN public.calendar_team_aliases a ON a.alias = n.normalizado AND NOT a.ambiguous
        AND a.competition_code = coalesce(j.football_data_competition, lado.competicao)
    ),
    equipas_por_jogo AS (
      SELECT DISTINCT ON (id, chave) id, chave, nome, points, exact_score, e_alias
      FROM equipas ORDER BY id, chave, e_alias, nome
    ),
    grupos AS (
      SELECT 'equipa' AS tipo, chave,
        coalesce(min(nome) FILTER (WHERE NOT e_alias), min(nome)) AS nome,
        count(*) AS jogos, count(*) FILTER (WHERE points > 0 OR exact_score IS TRUE) AS acertos,
        count(*) FILTER (WHERE exact_score IS TRUE) AS exatos, sum(points) AS pontos
      FROM equipas_por_jogo GROUP BY chave
      UNION ALL
      SELECT 'competicao', coalesce(football_data_competition, ''), NULL,
        count(*), count(*) FILTER (WHERE points > 0 OR exact_score IS TRUE),
        count(*) FILTER (WHERE exact_score IS TRUE), sum(points)
      FROM pontuados GROUP BY football_data_competition
    )
    SELECT jsonb_build_object(
      'equipas', coalesce(jsonb_agg(to_jsonb(g) - 'tipo' ORDER BY pontos DESC, jogos DESC, chave)
        FILTER (WHERE tipo = 'equipa'), '[]'::jsonb),
      'competicoes', coalesce(jsonb_agg(to_jsonb(g) - 'tipo' ORDER BY pontos DESC, jogos DESC, chave)
        FILTER (WHERE tipo = 'competicao'), '[]'::jsonb)
    ) FROM grupos g
  );
END;
$function$
;
CREATE OR REPLACE FUNCTION public.obter_destaques_epoca(p_competition_id uuid, p_season_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_user uuid := auth.uid();
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.competition_members cm
    JOIN public.profiles p ON p.id = cm.user_id AND p.approval_status = 'approved'
    JOIN public.seasons s ON s.competition_id = cm.competition_id AND s.status IN ('active', 'completed')
    WHERE cm.competition_id = p_competition_id AND cm.user_id = v_user AND s.id = p_season_id
  ) THEN
    RAISE EXCEPTION 'Não tens acesso a esta época.' USING ERRCODE = '42501';
  END IF;

  RETURN (
    WITH participantes AS (
      SELECT DISTINCT p.id, coalesce(nullif(p.display_name, ''), 'Jogador') AS nome
      FROM public.competition_members cm
      JOIN public.profiles p ON p.id = cm.user_id AND p.approval_status = 'approved'
      WHERE cm.competition_id = p_competition_id
    ),
    jogos AS (
      SELECT m.id, m.jornada_id, m.kickoff, m.home_team, m.away_team, m.home_score, m.away_score,
        (m.status IS NOT DISTINCT FROM 'finished' AND m.home_score IS NOT NULL AND m.away_score IS NOT NULL) AS terminado
      FROM public.matches m WHERE m.competition_id = p_competition_id AND m.season_id = p_season_id
    ),
    pontos AS (
      SELECT j.id AS jogo_id, j.jornada_id, ps.user_id, ps.points, ps.exact_score
      FROM jogos j
      JOIN public.prediction_scores ps ON ps.match_id = j.id AND ps.points IS NOT NULL
      JOIN participantes p ON p.id = ps.user_id
      WHERE j.terminado
    ),
    minhas_escolhas AS (
      SELECT j.*, pt.points, sign(pr.home_goals - pr.away_goals) AS escolha
      FROM jogos j JOIN pontos pt ON pt.jogo_id = j.id AND pt.user_id = v_user
      JOIN public.predictions pr ON pr.match_id = j.id AND pr.user_id = v_user
      WHERE j.kickoff <= now() AND pr.home_goals >= 0 AND pr.away_goals >= 0
    ),
    votos AS (
      SELECT m.id, sign(pr.home_goals - pr.away_goals) AS escolha, count(*) AS votos
      FROM minhas_escolhas m
      JOIN public.predictions pr ON pr.match_id = m.id AND pr.user_id <> v_user
      JOIN participantes p ON p.id = pr.user_id
      WHERE pr.home_goals >= 0 AND pr.away_goals >= 0
      GROUP BY m.id, sign(pr.home_goals - pr.away_goals)
    ),
    maiorias AS (
      SELECT v.*, sum(v.votos) OVER (PARTITION BY v.id) AS total
      FROM votos v
    ),
    contra_corrente AS (
      SELECT m.*, v.escolha AS maioria, v.votos, v.total
      FROM minhas_escolhas m JOIN maiorias v ON v.id = m.id AND v.votos * 2 > v.total
      WHERE m.escolha <> v.escolha
    ),
    jornadas AS (
      SELECT j.id, j.numero, j.nome, coalesce(bool_and(m.terminado), false) AS concluida
      FROM public.jornadas j LEFT JOIN jogos m ON m.jornada_id = j.id
      WHERE j.competition_id = p_competition_id AND j.season_id = p_season_id
      GROUP BY j.id, j.numero, j.nome
    ),
    jornadas_numeradas AS (
      SELECT j.*, row_number() OVER (ORDER BY numero NULLS LAST, id) AS linha,
        count(*) OVER (PARTITION BY numero) AS repeticoes
      FROM jornadas j
    ),
    jornadas_acumuladas AS (
      SELECT j.*, bool_and(concluida AND coalesce(numero = linha, false) AND repeticoes = 1)
        OVER (ORDER BY linha) AS disponivel
      FROM jornadas_numeradas j
    ),
    pontos_jornada AS (
      SELECT p.jornada_id, p.user_id, sum(p.points) AS pontos,
        count(*) FILTER (WHERE p.exact_score IS TRUE) AS exatos
      FROM pontos p GROUP BY p.jornada_id, p.user_id
    ),
    acumulados AS (
      SELECT j.id, j.numero, j.nome AS jornada, p.id AS user_id, p.nome,
        coalesce(pj.pontos, 0) AS pontos,
        sum(coalesce(pj.pontos, 0)) OVER por_pessoa AS total,
        sum(coalesce(pj.exatos, 0)) OVER por_pessoa AS exatos
      FROM jornadas_acumuladas j CROSS JOIN participantes p
      LEFT JOIN pontos_jornada pj ON pj.jornada_id = j.id AND pj.user_id = p.id
      WHERE j.disponivel
      WINDOW por_pessoa AS (PARTITION BY p.id ORDER BY j.numero)
    ),
    classificacao AS (
      SELECT a.*, rank() OVER (PARTITION BY id ORDER BY total DESC, exatos DESC, nome ASC) AS posicao
      FROM acumulados a
    ),
    evolucao AS (
      SELECT c.*, lag(posicao) OVER (PARTITION BY user_id ORDER BY numero) AS anterior
      FROM classificacao c
    ),
    minhas_posicoes AS (
      SELECT e.*, ARRAY(
        SELECT rival.nome FROM evolucao rival
        WHERE rival.id = e.id AND rival.anterior < e.anterior AND rival.posicao > e.posicao
        ORDER BY rival.anterior, rival.nome, rival.user_id
      ) AS ultrapassados
      FROM evolucao e WHERE e.user_id = v_user
    ),
    quebras AS (
      SELECT p.id, p.nome, j.id AS jogo_id, j.kickoff, coalesce(pt.points, 0) > 0 AS pontuou
      FROM participantes p CROSS JOIN jogos j
      LEFT JOIN pontos pt ON pt.user_id = p.id AND pt.jogo_id = j.id
      WHERE j.terminado
    ),
    series AS (
      SELECT q.*, count(*) FILTER (WHERE NOT pontuou)
        OVER (PARTITION BY id ORDER BY kickoff, jogo_id) AS serie
      FROM quebras q
    ),
    recordes AS (
      SELECT 'subida' AS tipo, e.nome, e.numero, e.jornada, e.anterior - e.posicao AS valor
      FROM evolucao e WHERE e.anterior > e.posicao
      UNION ALL
      SELECT 'sequencia', s.nome, NULL, NULL, max(s.jogos)
      FROM (
        SELECT id, nome, serie, count(*) AS jogos
        FROM series WHERE pontuou GROUP BY id, nome, serie
      ) s GROUP BY s.id, s.nome
      UNION ALL
      SELECT 'exatos', p.nome, j.numero, j.nome, pj.exatos FROM pontos_jornada pj
      JOIN participantes p ON p.id = pj.user_id
      JOIN jornadas j ON j.id = pj.jornada_id
      WHERE j.concluida AND pj.exatos > 0
    ),
    recordes_ordenados AS (
      SELECT r.*, max(valor) OVER (PARTITION BY tipo) AS maximo FROM recordes r
    )
    SELECT jsonb_build_object(
      'contraCorrente', (
        SELECT jsonb_build_object('total', count(*), 'pontos', coalesce(sum(points), 0),
          'acertos', count(*) FILTER (WHERE points > 0), 'jogos', coalesce(jsonb_agg(jsonb_build_object(
            'id', id, 'casa', home_team, 'fora', away_team, 'golosCasa', home_score, 'golosFora', away_score,
            'escolha', escolha, 'maioria', maioria, 'votos', votos, 'total', total, 'pontos', points
          ) ORDER BY points DESC, kickoff DESC, id), '[]'::jsonb))
        FROM contra_corrente
      ),
      'evolucao', (
        SELECT coalesce(jsonb_agg(jsonb_build_object('id', id, 'numero', numero, 'jornada', jornada,
          'posicao', posicao, 'anterior', anterior, 'pontos', pontos, 'total', total, 'ultrapassados', ultrapassados
        ) ORDER BY numero), '[]'::jsonb) FROM minhas_posicoes
      ),
      'recordes', (
        SELECT coalesce(jsonb_agg(jsonb_build_object('tipo', tipo, 'nome', nome,
          'numero', numero, 'jornada', jornada, 'valor', valor
        ) ORDER BY tipo, numero NULLS LAST, nome) FILTER (WHERE valor = maximo), '[]'::jsonb)
        FROM recordes_ordenados
      )
    )
  );
END;
$function$
;
CREATE OR REPLACE FUNCTION public.obter_destinos_das_notificacoes(p_notificacao_ids uuid[])
 RETURNS TABLE(notificacao_id uuid, jogo_id uuid, jornada_id uuid)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT l.notificacao_id, l.jogo_id, CASE WHEN n.type = 'match_result' THEN m.jornada_id END
  FROM public.obter_jogos_das_notificacoes(p_notificacao_ids) l
  JOIN public.notifications n ON n.id = l.notificacao_id
  JOIN public.matches m ON m.id = l.jogo_id;
$function$
;
CREATE OR REPLACE FUNCTION public.obter_diagnostico_push()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_desde timestamptz := now() - interval '7 days';
  v_config public.push_dispatch_settings%ROWTYPE;
  v_contagens jsonb;
  v_motivos jsonb;
  v_ultimo_aceite timestamptz;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role = 'admin' AND p.approval_status = 'approved'
  ) THEN
    RAISE EXCEPTION 'Diagnóstico reservado a administradores.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_config FROM public.push_dispatch_settings WHERE singleton;

  SELECT jsonb_build_object(
    'pending', count(*) FILTER (WHERE status = 'pending'),
    'sending', count(*) FILTER (WHERE status = 'sending'),
    'accepted', count(*) FILTER (WHERE status = 'accepted'),
    'failed', count(*) FILTER (WHERE status = 'failed'),
    'uncertain', count(*) FILTER (WHERE status = 'uncertain'),
    'cancelled', count(*) FILTER (WHERE status = 'cancelled'),
    'expired', count(*) FILTER (WHERE status = 'expired')
  ), max(updated_at) FILTER (WHERE status = 'accepted')
  INTO v_contagens, v_ultimo_aceite
  FROM public.push_delivery_queue WHERE created_at >= v_desde;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'codigo', f.error_code, 'http', f.provider_status, 'total', f.total
  ) ORDER BY f.total DESC, f.error_code, f.provider_status), '[]'::jsonb)
  INTO v_motivos
  FROM (
    SELECT error_code, provider_status, count(*) AS total
    FROM public.push_delivery_queue
    WHERE created_at >= v_desde AND status IN ('failed', 'uncertain')
    GROUP BY error_code, provider_status
    ORDER BY total DESC, error_code, provider_status
    LIMIT 10
  ) f;

  RETURN jsonb_build_object(
    'envioAtivo', COALESCE(v_config.enabled, false),
    'soAdministradores', COALESCE(v_config.admin_only, false),
    'desde', v_desde,
    'atualizadoEm', now(),
    'ultimoAceiteEm', v_ultimo_aceite,
    'contagens', v_contagens,
    'motivos', v_motivos
  );
END;
$function$
;
CREATE OR REPLACE FUNCTION public.obter_distincoes(p_competition_id uuid, p_season_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;
CREATE OR REPLACE FUNCTION public.obter_duelo(p_competition_id uuid, p_opponent_id uuid DEFAULT NULL::uuid, p_season_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_season public.seasons%ROWTYPE;
  v_opponent uuid := p_opponent_id;
  v_participantes jsonb;
  v_epocas jsonb;
  v_jogadores jsonb;
  v_jornadas jsonb;
BEGIN
  IF v_user IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.competition_members cm
    JOIN public.profiles p ON p.id = cm.user_id
    WHERE cm.competition_id = p_competition_id AND cm.user_id = v_user
      AND p.approval_status = 'approved'
  ) THEN
    RAISE EXCEPTION 'Não tens acesso a esta competição.' USING ERRCODE = '42501';
  END IF;

  IF p_season_id IS NULL THEN
    SELECT * INTO STRICT v_season FROM public.seasons s
    WHERE s.competition_id = p_competition_id AND s.status = 'active';
  ELSE
    SELECT * INTO STRICT v_season FROM public.seasons s
    WHERE s.id = p_season_id AND s.competition_id = p_competition_id
      AND s.status IN ('active', 'completed');
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object('id', p.id,
    'nome', COALESCE(NULLIF(p.display_name, ''), 'Jogador'))
    ORDER BY COALESCE(NULLIF(p.display_name, ''), 'Jogador'), p.id), '[]'::jsonb)
  INTO v_participantes
  FROM public.profiles p
  WHERE p.id <> v_user AND p.approval_status = 'approved'
    AND EXISTS (SELECT 1 FROM public.competition_members cm
      WHERE cm.competition_id = p_competition_id AND cm.user_id = p.id);

  -- A primeira abertura seleciona o primeiro participante disponível.
  IF v_opponent IS NULL AND jsonb_array_length(v_participantes) > 0 THEN
    v_opponent := (v_participantes -> 0 ->> 'id')::uuid;
  END IF;
  IF v_opponent IS NOT NULL AND (v_opponent = v_user OR NOT EXISTS (
    SELECT 1 FROM public.competition_members cm
    JOIN public.profiles p ON p.id = cm.user_id
    WHERE cm.competition_id = p_competition_id AND cm.user_id = v_opponent
      AND p.approval_status = 'approved'
  )) THEN
    RAISE EXCEPTION 'O participante escolhido não está disponível nesta competição.' USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object('id', s.id, 'nome', s.name,
    'teste', s.is_test, 'estado', s.status) ORDER BY s.created_at DESC, s.id), '[]'::jsonb)
  INTO v_epocas FROM public.seasons s
  WHERE s.competition_id = p_competition_id AND s.status IN ('active', 'completed');

  -- Sem golos previstos nem detalhes de prognósticos na resposta.
  -- Usa a vista de pontuação, filtrando explicitamente jogos terminados válidos.
  WITH totais AS (
    SELECT p.id, COALESCE(NULLIF(p.display_name, ''), 'Jogador') AS nome,
      COUNT(ps.prediction_id) FILTER (WHERE ps.points IS NOT NULL) AS pontuados,
      COALESCE(SUM(ps.points), 0) AS pontos,
      COUNT(ps.prediction_id) FILTER (WHERE ps.points IS NOT NULL AND ps.exact_score IS TRUE) AS exatos,
      COUNT(ps.prediction_id) FILTER (WHERE ps.points > 0 AND ps.exact_score IS NOT TRUE) AS tendencia,
      COUNT(ps.prediction_id) FILTER (WHERE ps.points = 0) AS errados,
      COUNT(m.id) FILTER (WHERE ps.prediction_id IS NULL) AS ausencias
    FROM public.profiles p
    LEFT JOIN public.matches m ON m.competition_id = p_competition_id
      AND m.season_id = v_season.id AND m.status = 'finished'
      AND m.home_score IS NOT NULL AND m.away_score IS NOT NULL
    LEFT JOIN public.prediction_scores ps ON ps.match_id = m.id AND ps.user_id = p.id
    WHERE p.id = v_user OR p.id = v_opponent
    GROUP BY p.id, p.display_name
  )
  SELECT COALESCE(jsonb_agg(jsonb_build_object('id', id, 'nome', nome,
    'pontuados', pontuados, 'pontos', pontos, 'exatos', exatos,
    'soTendencia', tendencia, 'errados', errados, 'semPrognostico', ausencias)
    ORDER BY (id = v_user) DESC, id), '[]'::jsonb)
  INTO v_jogadores FROM totais;

  WITH rondas AS (
    SELECT j.id, j.numero, j.nome, COUNT(m.id) AS jogos,
      COUNT(m.id) FILTER (WHERE m.status = 'finished' AND m.home_score IS NOT NULL AND m.away_score IS NOT NULL) AS terminados,
      COALESCE(SUM(meu.points) FILTER (WHERE m.status = 'finished' AND m.home_score IS NOT NULL AND m.away_score IS NOT NULL), 0) AS meus_pontos,
      COALESCE(SUM(outro.points) FILTER (WHERE m.status = 'finished' AND m.home_score IS NOT NULL AND m.away_score IS NOT NULL), 0) AS outros_pontos
    FROM public.jornadas j
    LEFT JOIN public.matches m ON m.jornada_id = j.id
      AND m.competition_id = p_competition_id AND m.season_id = v_season.id
    LEFT JOIN public.prediction_scores meu ON meu.match_id = m.id AND meu.user_id = v_user
    LEFT JOIN public.prediction_scores outro ON outro.match_id = m.id AND outro.user_id = v_opponent
    WHERE j.competition_id = p_competition_id AND j.season_id = v_season.id
    GROUP BY j.id, j.numero, j.nome
  )
  SELECT COALESCE(jsonb_agg(jsonb_build_object('id', id, 'numero', numero, 'nome', nome,
    'jogos', jogos, 'terminados', terminados, 'concluida', jogos > 0 AND jogos = terminados,
    'meusPontos', meus_pontos, 'outrosPontos', outros_pontos) ORDER BY numero NULLS LAST, id), '[]'::jsonb)
  INTO v_jornadas FROM rondas;

  RETURN jsonb_build_object('versao', 1, 'competicaoId', p_competition_id,
    'utilizadorId', v_user, 'adversarioId', v_opponent,
    'epoca', jsonb_build_object('id', v_season.id, 'nome', v_season.name, 'teste', v_season.is_test),
    'epocas', v_epocas, 'participantes', v_participantes, 'jogadores', v_jogadores, 'jornadas', v_jornadas);
END;
$function$
;
CREATE OR REPLACE FUNCTION public.obter_estado_recolha_marcadores(p_epoca uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT public.pode_gerir_calendario() THEN
    RAISE EXCEPTION 'Marcadores reservados a administradores.' USING ERRCODE = '42501';
  END IF;

  RETURN (
    WITH jogos AS (
      SELECT m.id, m.kickoff, m.home_team, m.away_team, m.jornada_id, m.status,
        m.home_score, m.away_score, r.checked_at, r.home_score AS marcador_recebido
      FROM public.matches m
      JOIN public.seasons s ON s.id = m.season_id AND s.status = 'active'
      LEFT JOIN public.calendar_result_reviews r
        ON r.match_id = m.id AND r.source_match_id = m.football_data_match_id
      WHERE s.id = p_epoca AND m.football_data_match_id IS NOT NULL AND m.jornada_id IS NOT NULL
    )
    SELECT jsonb_build_object(
      'ultimaConsulta', max(checked_at),
      'porRever', (SELECT coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) FROM public.obter_marcadores_por_rever(p_epoca) r),
      'emEspera', coalesce(jsonb_agg(jsonb_build_object(
        'jogoId', id, 'jornadaId', jornada_id, 'casa', home_team, 'fora', away_team, 'consultadoEm', checked_at
      ) ORDER BY kickoff DESC, id) FILTER (
        WHERE kickoff <= now() - interval '90 minutes' AND marcador_recebido IS NULL
          AND (status = 'scheduled' OR (status = 'finished' AND (home_score IS NULL OR away_score IS NULL)))
      ), '[]'::jsonb)
    ) FROM jogos
  );
END;
$function$
;
CREATE OR REPLACE FUNCTION public.obter_estatisticas_avancadas(p_competition_id uuid, p_season_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_season public.seasons%ROWTYPE;
  v_epocas jsonb;
  v_resumo jsonb;
  v_jornadas jsonb;
  v_posicao bigint;
  v_lider bigint;
BEGIN
  IF v_user IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.competition_members cm
    JOIN public.profiles p ON p.id = cm.user_id
    WHERE cm.competition_id = p_competition_id
      AND cm.user_id = v_user AND p.approval_status = 'approved'
  ) THEN
    RAISE EXCEPTION 'Não tens acesso a esta competição.' USING ERRCODE = '42501';
  END IF;

  IF p_season_id IS NULL THEN
    SELECT * INTO STRICT v_season FROM public.seasons s
    WHERE s.competition_id = p_competition_id AND s.status = 'active';
  ELSE
    SELECT * INTO STRICT v_season FROM public.seasons s
    WHERE s.id = p_season_id AND s.competition_id = p_competition_id
      AND s.status IN ('active', 'completed');
  END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', s.id, 'nome', s.name, 'estado', s.status, 'teste', s.is_test
  ) ORDER BY s.created_at DESC, s.id), '[]'::jsonb)
  INTO v_epocas FROM public.seasons s
  WHERE s.competition_id = p_competition_id AND s.status IN ('active', 'completed');

  -- Reutiliza os pontos calculados pela vista existente.
  WITH base AS (
    SELECT m.id, m.is_bonus, m.status, m.home_score, m.away_score,
      ps.prediction_id, ps.points, ps.exact_score
    FROM public.matches m
    LEFT JOIN public.prediction_scores ps ON ps.match_id = m.id AND ps.user_id = v_user
    WHERE m.competition_id = p_competition_id AND m.season_id = v_season.id
  )
  SELECT jsonb_build_object(
    'totalJogos', COUNT(*),
    'jogosPontuados', COUNT(*) FILTER (WHERE points IS NOT NULL),
    'pontos', COALESCE(SUM(points), 0),
    'exatos', COUNT(*) FILTER (WHERE points IS NOT NULL AND exact_score IS TRUE),
    'soTendencia', COUNT(*) FILTER (WHERE points > 0 AND exact_score IS NOT TRUE),
    'errados', COUNT(*) FILTER (WHERE points = 0),
    'semPrognostico', COUNT(*) FILTER (WHERE status = 'finished'
      AND home_score IS NOT NULL AND away_score IS NOT NULL AND prediction_id IS NULL),
    'bonusPontuados', COUNT(*) FILTER (WHERE is_bonus AND points IS NOT NULL),
    'bonusPontos', COALESCE(SUM(points) FILTER (WHERE is_bonus), 0),
    'bonusExatos', COUNT(*) FILTER (WHERE is_bonus AND points IS NOT NULL AND exact_score IS TRUE),
    'bonusSoTendencia', COUNT(*) FILTER (WHERE is_bonus AND points > 0 AND exact_score IS NOT TRUE),
    'bonusErrados', COUNT(*) FILTER (WHERE is_bonus AND points = 0)
  ) INTO v_resumo FROM base;

  WITH totais AS (
    SELECT cm.user_id, COALESCE(NULLIF(p.display_name, ''), 'Jogador') AS jogador,
      COALESCE(SUM(ps.points), 0)::bigint AS pontos,
      COUNT(*) FILTER (WHERE ps.points IS NOT NULL AND ps.exact_score IS TRUE) AS exatos
    FROM public.competition_members cm
    JOIN public.profiles p ON p.id = cm.user_id
    LEFT JOIN public.matches m ON m.competition_id = cm.competition_id AND m.season_id = v_season.id
    LEFT JOIN public.prediction_scores ps ON ps.match_id = m.id AND ps.user_id = cm.user_id
    WHERE cm.competition_id = p_competition_id AND p.approval_status = 'approved'
    GROUP BY cm.user_id, p.display_name
  ), posicoes AS (
    SELECT *, row_number() OVER (ORDER BY pontos DESC, exatos DESC, jogador ASC) AS posicao,
      COUNT(*) OVER (PARTITION BY pontos, exatos, jogador) AS indistinguiveis,
      MAX(pontos) OVER () AS lider
    FROM totais
  )
  -- Nomes e critérios totalmente iguais não permitem identificar uma posição única.
  SELECT CASE WHEN indistinguiveis = 1 THEN posicao ELSE NULL END, lider
  INTO v_posicao, v_lider FROM posicoes WHERE user_id = v_user;

  WITH por_jornada AS (
    SELECT j.id, j.numero, j.nome,
      COUNT(m.id) AS jogos,
      COUNT(ps.prediction_id) FILTER (WHERE ps.points IS NOT NULL) AS pontuados,
      COALESCE(SUM(ps.points), 0) AS pontos,
      COUNT(m.id) > 0 AND COALESCE(bool_and(m.status = 'finished'
        AND m.home_score IS NOT NULL AND m.away_score IS NOT NULL), false) AS concluida
    FROM public.jornadas j
    LEFT JOIN public.matches m ON m.jornada_id = j.id
      AND m.competition_id = p_competition_id AND m.season_id = v_season.id
    LEFT JOIN public.prediction_scores ps ON ps.match_id = m.id AND ps.user_id = v_user
    WHERE j.competition_id = p_competition_id AND j.season_id = v_season.id
    GROUP BY j.id, j.numero, j.nome
  )
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', id, 'numero', numero, 'nome', nome, 'jogos', jogos,
    'pontuados', pontuados, 'pontos', pontos, 'concluida', concluida
  ) ORDER BY numero NULLS LAST, id), '[]'::jsonb)
  INTO v_jornadas FROM por_jornada;

  RETURN jsonb_build_object(
    'versao', 1, 'competicaoId', p_competition_id, 'utilizadorId', v_user,
    'epoca', jsonb_build_object('id', v_season.id, 'nome', v_season.name,
      'estado', v_season.status, 'teste', v_season.is_test),
    'epocas', v_epocas, 'resumo', v_resumo,
    'posicao', v_posicao, 'pontosLider', v_lider, 'jornadas', v_jornadas
  );
END;
$function$
;
CREATE OR REPLACE FUNCTION public.obter_forma_recente(p_competition_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;
CREATE OR REPLACE FUNCTION public.obter_historico_resultado(p_match_id uuid)
 RETURNS SETOF match_result_corrections
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role = 'admin' AND p.approval_status = 'approved'
  ) THEN
    RAISE EXCEPTION 'Histórico reservado a administradores.' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY SELECT c.* FROM public.match_result_corrections c
    WHERE c.match_id = p_match_id ORDER BY c.changed_at DESC, c.id DESC LIMIT 50;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.obter_jogos_das_notificacoes(p_notificacao_ids uuid[])
 RETURNS TABLE(notificacao_id uuid, jogo_id uuid)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT n.id, m.id
  FROM public.notifications n
  JOIN public.profiles p ON p.id = n.user_id AND p.approval_status = 'approved'
  JOIN public.matches m ON m.id = n.match_id AND m.jornada_id IS NOT NULL
  JOIN public.seasons ep ON ep.id = m.season_id AND ep.competition_id = m.competition_id
    AND ep.status = 'active'
  JOIN public.competitions c ON c.id = m.competition_id AND c.active
  WHERE n.user_id = (SELECT auth.uid())
    AND pg_catalog.cardinality(p_notificacao_ids) BETWEEN 1 AND 50
    AND n.id = ANY(p_notificacao_ids)
    AND EXISTS (
      SELECT 1 FROM public.competition_members cm
      WHERE cm.user_id = n.user_id AND cm.competition_id = m.competition_id
    );
$function$
;
CREATE OR REPLACE FUNCTION public.obter_marcadores_por_rever(p_epoca uuid)
 RETURNS TABLE(jogo_id uuid, fornecedor_id bigint, casa integer, fora integer, houve_desempate boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT public.pode_gerir_calendario() THEN
    RAISE EXCEPTION 'Marcadores reservados a administradores.' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT m.id, r.source_match_id, r.home_score, r.away_score, r.extra_time
    FROM public.calendar_result_reviews r JOIN public.matches m
      ON m.id = r.match_id AND m.football_data_match_id = r.source_match_id
    JOIN public.seasons s ON s.id = m.season_id AND s.status = 'active'
    WHERE s.id = p_epoca AND m.jornada_id IS NOT NULL AND m.kickoff <= now()
      AND r.home_score IS NOT NULL
      AND (m.status = 'scheduled' OR (m.status = 'finished' AND (m.home_score IS NULL OR m.away_score IS NULL)))
    ORDER BY m.kickoff DESC, m.id;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.obter_mensagens_chat(p_competition_id uuid, p_match_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(id uuid, jogador text, user_id uuid, mensagem text, criada_em timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT
    msg.id,
    COALESCE(
      NULLIF(perfil.display_name, ''),
      'Jogador'
    )::text AS jogador,
    msg.user_id,
    msg.message AS mensagem,
    msg.created_at AS criada_em
  FROM public.chat_messages msg
  JOIN public.profiles perfil
    ON perfil.id = msg.user_id
  WHERE msg.competition_id = p_competition_id
    AND msg.match_id IS NOT DISTINCT FROM p_match_id
    AND (SELECT auth.uid()) IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.competition_members cm
      JOIN public.profiles meu_perfil
        ON meu_perfil.id = cm.user_id
      WHERE cm.competition_id = p_competition_id
        AND cm.user_id = (SELECT auth.uid())
        AND meu_perfil.approval_status = 'approved'
    )
    AND (
      p_match_id IS NULL
      OR EXISTS (
        SELECT 1
        FROM public.matches m
        WHERE m.id = p_match_id
          AND m.competition_id = p_competition_id
      )
    )
  ORDER BY msg.created_at ASC
  LIMIT 100;
$function$
;
CREATE OR REPLACE FUNCTION public.obter_meus_pontos()
 RETURNS TABLE(match_id uuid, points integer, exact_score boolean, home_score integer, away_score integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT
    ps.match_id,
    ps.points,
    ps.exact_score,
    ps.home_score,
    ps.away_score
  FROM public.prediction_scores ps
  JOIN public.matches m
    ON m.id = ps.match_id
  JOIN public.seasons s
    ON s.id = m.season_id
  WHERE ps.user_id = (SELECT auth.uid())
    AND s.status = 'active'
    AND EXISTS (
      SELECT 1
      FROM public.competition_members cm
      JOIN public.profiles p
        ON p.id = cm.user_id
      WHERE cm.user_id = (SELECT auth.uid())
        AND cm.competition_id = m.competition_id
        AND p.approval_status = 'approved'
    );
$function$
;
CREATE OR REPLACE FUNCTION public.obter_notificacoes()
 RETURNS TABLE(id uuid, titulo text, mensagem text, tipo text, lida boolean, criada_em timestamp with time zone)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT
    n.id,
    n.title,
    n.message,
    n.type,
    n.is_read,
    n.created_at
  FROM public.notifications AS n
  WHERE n.user_id = (SELECT auth.uid())
  ORDER BY n.created_at DESC
  LIMIT 50;
$function$
;
CREATE OR REPLACE FUNCTION public.obter_painel_classificacao(p_competition_id uuid, p_jornada_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_utilizador uuid := auth.uid();
  v_epocas uuid[];
  v_epoca uuid;
  v_jornada record;
  v_jornadas jsonb := '[]'::jsonb;
  v_jogos jsonb := '[]'::jsonb;
  v_selecionada uuid;
  v_primeira uuid;
  v_ultima jsonb := NULL;
  v_anterior jsonb := NULL;
  v_numero_esperado integer := 1;
  v_bloqueada boolean := false;
  v_geral jsonb := '[]'::jsonb;
  v_por_jornada jsonb := '[]'::jsonb;
  v_acumulada jsonb := '[]'::jsonb;
  v_acumulada_anterior jsonb := '[]'::jsonb;
BEGIN
  -- SECURITY DEFINER: verificar explicitamente o acesso antes de ler dados.
  IF v_utilizador IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.competition_members cm
    JOIN public.profiles p ON p.id = cm.user_id
    WHERE cm.competition_id = p_competition_id
      AND cm.user_id = v_utilizador
      AND p.approval_status = 'approved'
  ) THEN
    RAISE EXCEPTION 'Não tens acesso a esta competição.' USING ERRCODE = '42501';
  END IF;

  SELECT pg_catalog.array_agg(s.id)
  INTO v_epocas
  FROM public.seasons s
  WHERE s.competition_id = p_competition_id AND s.status = 'active';

  IF COALESCE(pg_catalog.cardinality(v_epocas), 0) <> 1 THEN
    RAISE EXCEPTION 'Deve existir exatamente uma época ativa nesta competição.';
  END IF;
  v_epoca := v_epocas[1];

  IF EXISTS (
    SELECT 1 FROM public.jornadas j
    WHERE j.competition_id = p_competition_id AND j.season_id = v_epoca
    GROUP BY j.numero HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Existem números de jornada repetidos na época ativa.';
  END IF;

  FOR v_jornada IN
    SELECT j.id, j.numero, j.nome,
      COUNT(m.id) > 0 AND COALESCE(
        bool_and(m.status = 'finished' AND m.home_score IS NOT NULL AND m.away_score IS NOT NULL),
        false
      ) AS concluida
    FROM public.jornadas j
    LEFT JOIN public.matches m ON m.jornada_id = j.id
      AND m.competition_id = p_competition_id AND m.season_id = v_epoca
    WHERE j.competition_id = p_competition_id AND j.season_id = v_epoca
    GROUP BY j.id, j.numero, j.nome
    ORDER BY j.numero ASC NULLS LAST, j.id
  LOOP
    v_jornadas := v_jornadas || pg_catalog.jsonb_build_array(
      pg_catalog.jsonb_build_object(
        'id', v_jornada.id, 'numero', v_jornada.numero, 'nome', v_jornada.nome
      )
    );
    IF v_primeira IS NULL THEN v_primeira := v_jornada.id; END IF;
    IF v_jornada.id = p_jornada_id THEN v_selecionada := v_jornada.id; END IF;

    -- Avança só por jornadas 1, 2, 3... concluídas, sem saltar lacunas.
    IF NOT v_bloqueada AND v_jornada.numero = v_numero_esperado AND v_jornada.concluida THEN
      v_anterior := v_ultima;
      v_ultima := pg_catalog.jsonb_build_object(
        'id', v_jornada.id, 'numero', v_jornada.numero, 'nome', v_jornada.nome
      );
      v_numero_esperado := v_numero_esperado + 1;
    ELSE
      v_bloqueada := true;
    END IF;
  END LOOP;
  v_selecionada := COALESCE(v_selecionada, v_primeira);

  SELECT COALESCE(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
    'id', m.id, 'jornada_id', m.jornada_id, 'status', m.status,
    'resultado_valido', m.home_score IS NOT NULL AND m.away_score IS NOT NULL
  ) ORDER BY m.id), '[]'::jsonb)
  INTO v_jogos
  FROM public.matches m
  JOIN public.jornadas j ON j.id = m.jornada_id
    AND j.competition_id = p_competition_id AND j.season_id = v_epoca
  WHERE m.competition_id = p_competition_id AND m.season_id = v_epoca;

  -- Reutiliza a pontuação e a ordenação atuais; não duplica as regras de pontos.
  SELECT COALESCE(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(c)
    ORDER BY c.pontos DESC, c.resultados_exatos DESC, c.jogador ASC), '[]'::jsonb)
  INTO v_geral FROM public.obter_classificacao(p_competition_id) c;

  IF v_selecionada IS NOT NULL THEN
    SELECT COALESCE(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(c)
      ORDER BY c.pontos DESC, c.resultados_exatos DESC, c.jogador ASC), '[]'::jsonb)
    INTO v_por_jornada
    FROM public.obter_classificacao_jornada(p_competition_id, v_selecionada) c;
  END IF;

  IF v_ultima IS NOT NULL THEN
    SELECT COALESCE(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(c)
      ORDER BY c.pontos DESC, c.resultados_exatos DESC, c.jogador ASC), '[]'::jsonb)
    INTO v_acumulada
    FROM public.obter_classificacao_ate_jornada(p_competition_id, (v_ultima ->> 'numero')::integer) c;
  END IF;

  IF v_anterior IS NOT NULL THEN
    SELECT COALESCE(pg_catalog.jsonb_agg(pg_catalog.to_jsonb(c)
      ORDER BY c.pontos DESC, c.resultados_exatos DESC, c.jogador ASC), '[]'::jsonb)
    INTO v_acumulada_anterior
    FROM public.obter_classificacao_ate_jornada(p_competition_id, (v_anterior ->> 'numero')::integer) c;
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'versao', 1, 'competicaoId', p_competition_id, 'epocaId', v_epoca,
    'utilizadorAtual', v_utilizador,
    'jornadas', v_jornadas, 'jornadaSelecionada', v_selecionada,
    'jogos', v_jogos, 'ultima', v_ultima, 'anterior', v_anterior,
    'geral', v_geral, 'porJornada', v_por_jornada,
    'acumulada', v_acumulada, 'acumuladaAnterior', v_acumulada_anterior
  );
END;
$function$
;
CREATE OR REPLACE FUNCTION public.obter_palpite_da_liga(p_match_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_competicao uuid;
  v_kickoff timestamptz;
BEGIN
  SELECT m.competition_id, m.kickoff INTO v_competicao, v_kickoff
  FROM public.matches m JOIN public.seasons s
    ON s.id = m.season_id AND s.competition_id = m.competition_id AND s.status IN ('active', 'completed')
  WHERE m.id = p_match_id
    AND m.status IN ('scheduled', 'finished')
    AND EXISTS (
      SELECT 1 FROM public.competition_members cm
      JOIN public.profiles p ON p.id = cm.user_id AND p.approval_status = 'approved'
      WHERE cm.competition_id = m.competition_id AND cm.user_id = (SELECT auth.uid())
    );
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Não tens acesso a este jogo.' USING ERRCODE = '42501';
  END IF;
  IF v_kickoff IS NULL OR v_kickoff > now() THEN RETURN NULL; END IF;

  RETURN (
    WITH marcadores AS (
      SELECT pr.home_goals AS casa, pr.away_goals AS fora, count(*) AS votos
      FROM public.predictions pr
      WHERE pr.match_id = p_match_id AND pr.home_goals >= 0 AND pr.away_goals >= 0
        AND EXISTS (
          SELECT 1 FROM public.competition_members cm
          JOIN public.profiles p ON p.id = cm.user_id AND p.approval_status = 'approved'
          WHERE cm.competition_id = v_competicao AND cm.user_id = pr.user_id
        )
      GROUP BY pr.home_goals, pr.away_goals
    )
    SELECT jsonb_build_object(
      'total', coalesce(sum(votos), 0),
      'casa', coalesce(sum(votos) FILTER (WHERE casa > fora), 0),
      'empate', coalesce(sum(votos) FILTER (WHERE casa = fora), 0),
      'fora', coalesce(sum(votos) FILTER (WHERE casa < fora), 0),
      'populares', (
        SELECT coalesce(jsonb_agg(to_jsonb(m) ORDER BY m.casa, m.fora), '[]'::jsonb)
        FROM marcadores m WHERE m.votos = (SELECT max(votos) FROM marcadores)
      )
    )
    FROM marcadores
  );
END;
$function$
;
CREATE OR REPLACE FUNCTION public.obter_perfil_completo(p_competition_id uuid, p_jogador_id uuid, p_season_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$ SELECT predict_profiles.obter(p_competition_id,p_jogador_id,p_season_id) $function$
;
CREATE OR REPLACE FUNCTION public.obter_preferencias_push()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT jsonb_build_object('conta',p.id,
    'new_matches',coalesce(pref.new_matches,true),'reminders',coalesce(pref.reminders,true),
    'results',coalesce(pref.results,true),'challenge_invites',coalesce(pref.challenge_invites,false),
    'challenge_results',coalesce(pref.challenge_results,false),'achievements',coalesce(pref.achievements,false))
  FROM public.profiles p LEFT JOIN public.push_notification_preferences pref ON pref.user_id=p.id
  WHERE p.id=auth.uid() AND p.approval_status='approved';
$function$
;
CREATE OR REPLACE FUNCTION public.obter_resumo_jornada(p_competition_id uuid, p_jornada_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_epoca uuid;
  v_numero integer;
  v_jogos jsonb;
  v_total bigint;
  v_terminados bigint;
  v_pontos bigint;
  v_posicao_anterior bigint;
  v_posicao_atual bigint;
BEGIN
  IF v_user IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.competition_members cm
    JOIN public.profiles p ON p.id = cm.user_id AND p.approval_status = 'approved'
    WHERE cm.competition_id = p_competition_id AND cm.user_id = v_user
  ) THEN
    RAISE EXCEPTION 'Não tens acesso a esta competição.' USING ERRCODE = '42501';
  END IF;

  SELECT j.season_id, j.numero INTO STRICT v_epoca, v_numero
  FROM public.jornadas j
  JOIN public.seasons s ON s.id = j.season_id AND s.competition_id = j.competition_id AND s.status = 'active'
  WHERE j.id = p_jornada_id AND j.competition_id = p_competition_id;

  WITH jogos AS (
    SELECT m.id, m.home_team, m.away_team, m.home_score, m.away_score, m.kickoff,
      ps.points, ps.exact_score, ps.prediction_id,
      (m.status = 'finished' AND m.home_score IS NOT NULL AND m.away_score IS NOT NULL) AS terminado
    FROM public.matches m
    LEFT JOIN public.prediction_scores ps ON ps.match_id = m.id AND ps.user_id = v_user
    WHERE m.jornada_id = p_jornada_id AND m.season_id = v_epoca AND m.competition_id = p_competition_id
  )
  SELECT count(*), count(*) FILTER (WHERE terminado), COALESCE(sum(points) FILTER (WHERE terminado), 0),
    COALESCE(jsonb_agg(jsonb_build_object(
      'id', id, 'casa', home_team, 'fora', away_team,
      'golosCasa', home_score, 'golosFora', away_score, 'pontos', points,
      'acerto', CASE
        WHEN prediction_id IS NULL THEN 'sem-prognostico'
        WHEN points IS NULL THEN 'por-pontuar'
        WHEN exact_score IS TRUE THEN 'exato'
        WHEN points > 0 THEN 'tendencia'
        ELSE 'falhado'
      END
    ) ORDER BY kickoff, id) FILTER (WHERE terminado), '[]'::jsonb)
  INTO v_total, v_terminados, v_pontos, v_jogos
  FROM jogos;

  -- Tal como na Liga, só compara após duas jornadas consecutivas concluídas.
  IF v_numero > 1 AND v_terminados > 0 AND v_terminados = v_total AND (
    SELECT count(*) = v_numero AND count(DISTINCT j.numero) = v_numero AND bool_and(
      EXISTS (
        SELECT 1 FROM public.matches m
        WHERE m.jornada_id = j.id AND m.season_id = v_epoca AND m.competition_id = p_competition_id
      ) AND NOT EXISTS (
        SELECT 1 FROM public.matches m
        WHERE m.jornada_id = j.id AND m.season_id = v_epoca AND m.competition_id = p_competition_id
          AND (m.status IS DISTINCT FROM 'finished' OR m.home_score IS NULL OR m.away_score IS NULL)
      )
    )
    FROM public.jornadas j
    WHERE j.season_id = v_epoca AND j.competition_id = p_competition_id AND j.numero BETWEEN 1 AND v_numero
  ) THEN
    WITH posicoes AS (
      SELECT limite.numero, c.user_id,
        row_number() OVER (PARTITION BY limite.numero
          ORDER BY c.pontos DESC, c.resultados_exatos DESC, c.jogador ASC) AS posicao,
        count(*) OVER (PARTITION BY limite.numero, c.pontos, c.resultados_exatos, c.jogador) AS empatados
      FROM (VALUES (v_numero - 1), (v_numero)) AS limite(numero)
      CROSS JOIN LATERAL public.obter_classificacao_ate_jornada(p_competition_id, limite.numero) c
    )
    SELECT max(posicao) FILTER (WHERE numero = v_numero - 1),
      max(posicao) FILTER (WHERE numero = v_numero)
    INTO v_posicao_anterior, v_posicao_atual
    FROM posicoes
    WHERE user_id = v_user AND empatados = 1;
  END IF;

  RETURN jsonb_build_object(
    'jornadaId', p_jornada_id, 'pontos', v_pontos, 'total', v_total, 'terminados', v_terminados,
    'jogos', v_jogos, 'posicaoAnterior', v_posicao_anterior, 'posicaoAtual', v_posicao_atual
  );
END;
$function$
;
CREATE OR REPLACE FUNCTION public.obter_sequencia_atual(p_competition_id uuid, p_season_id uuid, p_player_id uuid)
 RETURNS bigint
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM predict_competicao.exigir_membro(p_competition_id,auth.uid());
  PERFORM predict_competicao.exigir_membro(p_competition_id,p_player_id);
  IF NOT EXISTS (SELECT 1 FROM public.seasons s WHERE s.id=p_season_id
    AND s.competition_id=p_competition_id AND s.status IN ('active','completed')) THEN
    RAISE EXCEPTION 'Época indisponível.' USING ERRCODE='42501';
  END IF;
  RETURN (SELECT atual FROM predict_competicao.sequencias(p_competition_id,p_season_id,p_player_id));
END;
$function$
;
CREATE OR REPLACE FUNCTION public.obter_taxa_acerto(p_competition_id uuid)
 RETURNS TABLE(jogos_finalizados bigint, tendencias_acertadas bigint, taxa_acerto numeric)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT
    COUNT(*)::bigint,

    COUNT(*) FILTER (
      WHERE SIGN(ps.predicted_home - ps.predicted_away)
          = SIGN(ps.home_score - ps.away_score)
    )::bigint,

    COALESCE(
      ROUND(
        100.0 * COUNT(*) FILTER (
          WHERE SIGN(ps.predicted_home - ps.predicted_away)
              = SIGN(ps.home_score - ps.away_score)
        ) / NULLIF(COUNT(*), 0),
        1
      ),
      0
    )::numeric

  FROM public.prediction_scores ps
  JOIN public.matches m
    ON m.id = ps.match_id

  WHERE ps.user_id = (SELECT auth.uid())
    AND m.competition_id = p_competition_id
    AND m.season_id IN (
      SELECT s.id
      FROM public.seasons s
      WHERE s.competition_id = p_competition_id
        AND s.status = 'active'
    )
    AND ps.points IS NOT NULL

    AND EXISTS (
      SELECT 1
      FROM public.competition_members cm
      JOIN public.profiles perfil
        ON perfil.id = cm.user_id
      WHERE cm.competition_id = p_competition_id
        AND cm.user_id = (SELECT auth.uid())
        AND perfil.approval_status = 'approved'
    );
$function$
;
CREATE OR REPLACE FUNCTION public.obter_ultima_jornada_concluida(p_competition_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_jornada record;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.competition_members cm
    JOIN public.profiles p ON p.id = cm.user_id AND p.approval_status = 'approved'
    WHERE cm.competition_id = p_competition_id AND cm.user_id = (SELECT auth.uid())
  ) THEN RAISE EXCEPTION 'Não tens acesso a esta competição.' USING ERRCODE = '42501'; END IF;

  SELECT j.id, j.nome, j.numero INTO v_jornada
  FROM public.jornadas j
  JOIN public.seasons s ON s.id = j.season_id AND s.competition_id = j.competition_id AND s.status = 'active'
  JOIN public.matches m ON m.jornada_id = j.id AND m.season_id = s.id AND m.competition_id = j.competition_id
  WHERE j.competition_id = p_competition_id
  GROUP BY j.id, j.nome, j.numero
  HAVING bool_and(m.status IS NOT DISTINCT FROM 'finished' AND m.home_score IS NOT NULL AND m.away_score IS NOT NULL)
  ORDER BY j.numero DESC, j.id
  LIMIT 1;

  IF NOT FOUND THEN RETURN NULL; END IF;
  RETURN public.obter_resumo_jornada(p_competition_id, v_jornada.id)
    || jsonb_build_object('nome', v_jornada.nome, 'numero', v_jornada.numero);
END;
$function$
;
CREATE OR REPLACE FUNCTION public.pode_gerir_calendario()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT EXISTS (SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role = 'admin' AND p.approval_status = 'approved');
$function$
;
CREATE OR REPLACE FUNCTION predict_competicao.avisar(p_conta uuid, p_chave text, p_tipo text, p_titulo text, p_mensagem text, p_emitir boolean DEFAULT true)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
$function$
;
CREATE OR REPLACE FUNCTION predict_competicao.distincoes(p_competicao uuid, p_epoca uuid)
 RETURNS TABLE(tipo text, inicio date, jogador uuid, nome text, pontos bigint, exatos bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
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
$function$
;
CREATE OR REPLACE FUNCTION predict_competicao.exigir_membro(p_competicao uuid, p_conta uuid)
 RETURNS void
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM predict_competicao.membros
                 WHERE competition_id=p_competicao AND id=p_conta) THEN
    RAISE EXCEPTION 'Participante indisponível nesta competição.' USING ERRCODE='42501';
  END IF;
END;
$function$
;
CREATE OR REPLACE FUNCTION predict_competicao.processar_avisos(p_emitir boolean DEFAULT true)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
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
$function$
;
CREATE OR REPLACE FUNCTION predict_competicao.proxima_jornada(p_competicao uuid)
 RETURNS SETOF predict_competicao.jornadas
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  SELECT j.* FROM predict_competicao.jornadas j JOIN public.seasons s ON s.id=j.season_id
  WHERE j.competition_id=p_competicao AND s.competition_id=p_competicao AND s.status='active'
    AND NOT s.is_test AND j.futura
  ORDER BY j.primeiro_jogo,j.id LIMIT 1;
$function$
;
CREATE OR REPLACE FUNCTION predict_competicao.sequencias(p_competicao uuid, p_epoca uuid, p_jogador uuid DEFAULT NULL::uuid)
 RETURNS TABLE(jogador uuid, atual bigint, maxima bigint, exatos bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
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
$function$
;
CREATE OR REPLACE FUNCTION public.prever_impacto_resultado(p_jogo uuid, p_casa integer, p_fora integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_jogo public.matches%ROWTYPE;
  v_prognosticos bigint;
  v_exatos bigint;
  v_tendencias bigint;
  v_exato numeric;
  v_tendencia numeric;
  v_regras_consistentes boolean;
  v_movimentos jsonb;
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = auth.uid() AND p.role = 'admin' AND p.approval_status = 'approved'
  ) THEN
    RAISE EXCEPTION 'Pré-visualização reservada a administradores.' USING ERRCODE = '42501';
  END IF;

  SELECT m.* INTO STRICT v_jogo FROM public.matches m
  JOIN public.seasons s ON s.id = m.season_id AND s.competition_id = m.competition_id AND s.status = 'active'
  WHERE m.id = p_jogo AND m.kickoff <= now();
  IF p_casa IS NULL OR p_fora IS NULL OR p_casa < 0 OR p_fora < 0 THEN
    RAISE EXCEPTION 'Marcador inválido.';
  END IF;

  SELECT count(*),
    count(*) FILTER (WHERE pr.home_goals = p_casa AND pr.away_goals = p_fora),
    count(*) FILTER (WHERE (pr.home_goals, pr.away_goals) IS DISTINCT FROM (p_casa, p_fora)
      AND sign(pr.home_goals::numeric - pr.away_goals) = sign(p_casa::numeric - p_fora))
  INTO v_prognosticos, v_exatos, v_tendencias
  FROM public.predictions pr
  WHERE pr.match_id = p_jogo
    AND EXISTS (
      SELECT 1 FROM public.competition_members cm
      JOIN public.profiles p ON p.id = cm.user_id AND p.approval_status = 'approved'
      WHERE cm.competition_id = v_jogo.competition_id AND cm.user_id = pr.user_id
    );

  -- Os valores vêm da vista oficial na época ativa, descontando o multiplicador dos jogos bónus.
  WITH historico AS (
    SELECT ps.points::numeric / CASE WHEN m.is_bonus THEN 2 ELSE 1 END AS pontos,
      CASE
        WHEN pr.home_goals = m.home_score AND pr.away_goals = m.away_score THEN 'exato'
        WHEN sign(pr.home_goals::numeric - pr.away_goals) = sign(m.home_score::numeric - m.away_score) THEN 'tendencia'
        ELSE 'falhado'
      END AS acerto
    FROM public.prediction_scores ps
    JOIN public.matches m ON m.id = ps.match_id
    JOIN public.predictions pr ON pr.id = ps.prediction_id
    WHERE m.season_id = v_jogo.season_id AND m.competition_id = v_jogo.competition_id
      AND m.status = 'finished' AND m.home_score IS NOT NULL AND m.away_score IS NOT NULL
      AND ps.points IS NOT NULL
  )
  SELECT min(pontos) FILTER (WHERE acerto = 'exato'), min(pontos) FILTER (WHERE acerto = 'tendencia'),
    count(DISTINCT pontos) FILTER (WHERE acerto = 'exato') <= 1
      AND count(DISTINCT pontos) FILTER (WHERE acerto = 'tendencia') <= 1
      AND COALESCE(bool_and(CASE WHEN acerto = 'falhado' THEN pontos = 0 ELSE pontos > 0 END), true)
  INTO v_exato, v_tendencia, v_regras_consistentes
  FROM historico;

  IF v_regras_consistentes AND (v_exatos = 0 OR v_exato IS NOT NULL)
    AND (v_tendencias = 0 OR v_tendencia IS NOT NULL) THEN
    WITH valores AS (
      SELECT c.user_id, c.jogador, c.pontos AS pontos_antes, c.resultados_exatos AS exatos_antes,
        c.pontos - COALESCE(ps.points, 0) +
          CASE WHEN v_jogo.is_bonus THEN 2 ELSE 1 END * CASE
            WHEN pr.home_goals = p_casa AND pr.away_goals = p_fora THEN COALESCE(v_exato, 0)
            WHEN sign(pr.home_goals::numeric - pr.away_goals) = sign(p_casa::numeric - p_fora)
              THEN COALESCE(v_tendencia, 0)
            ELSE 0 END AS pontos_depois,
        c.resultados_exatos - CASE WHEN ps.exact_score IS TRUE AND ps.points IS NOT NULL THEN 1 ELSE 0 END +
          CASE WHEN pr.home_goals = p_casa AND pr.away_goals = p_fora THEN 1 ELSE 0 END AS exatos_depois
      FROM public.obter_classificacao(v_jogo.competition_id) c
      LEFT JOIN public.predictions pr ON pr.match_id = p_jogo AND pr.user_id = c.user_id
      LEFT JOIN public.prediction_scores ps ON ps.prediction_id = pr.id AND v_jogo.status = 'finished'
    ), ordenados AS (
      SELECT jogador,
        row_number() OVER (ORDER BY pontos_antes DESC, exatos_antes DESC, jogador ASC) AS antes,
        row_number() OVER (ORDER BY pontos_depois DESC, exatos_depois DESC, jogador ASC) AS depois,
        count(*) OVER (PARTITION BY pontos_antes, exatos_antes, jogador) AS empate_antes,
        count(*) OVER (PARTITION BY pontos_depois, exatos_depois, jogador) AS empate_depois
      FROM valores
    )
    SELECT COALESCE(jsonb_agg(jsonb_build_object('jogador', jogador, 'antes', antes, 'depois', depois)
      ORDER BY depois), '[]'::jsonb)
    INTO v_movimentos
    FROM ordenados WHERE antes <> depois AND empate_antes = 1 AND empate_depois = 1;
  END IF;

  RETURN jsonb_build_object(
    'prognosticos', v_prognosticos, 'exatos', v_exatos, 'tendencias', v_tendencias,
    'movimentos', v_movimentos
  );
END;
$function$
;
CREATE OR REPLACE FUNCTION public.processar_lembretes_jogos()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  WITH lembretes AS (
    INSERT INTO public.match_reminders (
      match_id,
      user_id,
      reminder_type
    )
    SELECT
      m.id,
      cm.user_id,
      CASE
        WHEN m.kickoff > now() + interval '23 hours'
         AND m.kickoff <= now() + interval '24 hours'
        THEN '24h'
        ELSE '1h'
      END
    FROM public.matches AS m
    JOIN public.competition_members AS cm
      ON cm.competition_id = m.competition_id
    JOIN public.profiles AS p
      ON p.id = cm.user_id
    WHERE m.status = 'scheduled'
      AND p.approval_status = 'approved'
      AND (
        (
          m.kickoff > now() + interval '23 hours'
          AND m.kickoff <= now() + interval '24 hours'
        )
        OR
        (
          m.kickoff > now()
          AND m.kickoff <= now() + interval '1 hour'
        )
      )
      AND NOT EXISTS (
        SELECT 1
        FROM public.predictions AS pr
        WHERE pr.match_id = m.id
          AND pr.user_id = cm.user_id
      )
    ON CONFLICT (match_id, user_id, reminder_type)
    DO NOTHING
    RETURNING match_id, user_id, reminder_type
  )
  INSERT INTO public.notifications (
    user_id,
    title,
    message,
    type
  )
  SELECT
    l.user_id,
    CASE
      WHEN l.reminder_type = '24h'
      THEN '⚽ Ainda falta o teu prognóstico!'
      ELSE '⏰ Última hora para apostar!'
    END,
    m.home_team || ' vs ' || m.away_team ||
    CASE
      WHEN l.reminder_type = '24h'
      THEN ' — o jogo começa dentro de cerca de 24 horas.'
      ELSE ' — falta menos de 1 hora para o início!'
    END,
    'match_reminder'
  FROM lembretes AS l
  JOIN public.matches AS m
    ON m.id = l.match_id;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.registar_correcao_resultado()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
BEGIN
  INSERT INTO public.match_result_corrections (
    match_id, changed_by, changed_by_name, old_home_score, old_away_score, new_home_score, new_away_score
  ) VALUES (
    NEW.id, v_user, (SELECT NULLIF(p.display_name, '') FROM public.profiles p WHERE p.id = v_user),
    OLD.home_score, OLD.away_score, NEW.home_score, NEW.away_score
  );
  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.registar_dispositivo_push(p_endpoint text, p_p256dh text, p_auth text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_id uuid;
  v_owner uuid;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Inicia sessão para ativar as notificações.' USING ERRCODE = '42501';
  END IF;

  -- O bloqueio serializa inscrições concorrentes da mesma conta.
  -- Não modifica o perfil.
  PERFORM 1 FROM public.profiles p
  WHERE p.id = v_user AND p.approval_status = 'approved'
  FOR UPDATE;
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM public.competition_members cm WHERE cm.user_id = v_user
  ) THEN
    RAISE EXCEPTION 'É necessário ser um participante aprovado.' USING ERRCODE = '42501';
  END IF;

  IF p_endpoint IS NULL OR octet_length(p_endpoint) > 2048
     OR p_endpoint !~ '^https://[^[:space:]]+$'
     OR p_p256dh IS NULL OR p_p256dh !~ '^[A-Za-z0-9_-]{87}$'
     OR p_auth IS NULL OR p_auth !~ '^[A-Za-z0-9_-]{22}$' THEN
    RAISE EXCEPTION 'Dados do dispositivo inválidos.' USING ERRCODE = '22023';
  END IF;

  SELECT s.id, s.user_id INTO v_id, v_owner
  FROM public.push_subscriptions s WHERE s.endpoint = p_endpoint FOR UPDATE;
  IF FOUND THEN
    IF v_owner <> v_user THEN
      RAISE EXCEPTION 'Volta a ativar as notificações neste dispositivo.' USING ERRCODE = '42501';
    END IF;
    UPDATE public.push_subscriptions
    SET p256dh = p_p256dh, auth = p_auth, updated_at = now()
    WHERE id = v_id AND user_id = v_user;
    RETURN v_id;
  END IF;

  IF (SELECT count(*) FROM public.push_subscriptions WHERE user_id = v_user) >= 10 THEN
    RAISE EXCEPTION 'Atingiste o limite de 10 dispositivos. Remove um antes de adicionar outro.';
  END IF;
  BEGIN
    INSERT INTO public.push_subscriptions(user_id, endpoint, p256dh, auth)
    VALUES (v_user, p_endpoint, p_p256dh, p_auth) RETURNING id INTO v_id;
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'Volta a ativar as notificações neste dispositivo.' USING ERRCODE = '42501';
  END;
  RETURN v_id;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.remover_dispositivo_push(p_endpoint text)
 RETURNS boolean
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  WITH removidos AS (
    DELETE FROM public.push_subscriptions
    WHERE endpoint = p_endpoint AND user_id = (SELECT auth.uid())
    RETURNING id
  ) SELECT EXISTS (SELECT 1 FROM removidos);
$function$
;
CREATE OR REPLACE FUNCTION public.reservar_envio_push()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_item record;
  v_data jsonb;
  v_token uuid;
BEGIN
  -- Uma reserva abandonada tem resultado incerto: não reenviar automaticamente.
  UPDATE public.push_delivery_queue SET status = 'uncertain', error_code = 'worker_interrupted', updated_at = now()
    WHERE status = 'sending' AND claimed_at < now() - interval '2 minutes';
  UPDATE public.push_delivery_queue SET status = 'expired', updated_at = now()
    WHERE status = 'pending' AND expires_at <= now();
  PERFORM 1 FROM public.push_dispatch_settings WHERE singleton AND enabled FOR SHARE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  FOR v_item IN
    SELECT q.id FROM public.push_delivery_queue q
    WHERE q.status = 'pending' AND q.available_at <= now() AND q.expires_at > now()
    ORDER BY q.created_at, q.id LIMIT 50 FOR UPDATE SKIP LOCKED
  LOOP
    v_data := public.dados_envio_push(v_item.id);
    IF v_data IS NULL THEN
      UPDATE public.push_delivery_queue SET status = 'cancelled', error_code = 'no_longer_eligible', updated_at = now()
        WHERE id = v_item.id;
      CONTINUE;
    END IF;
    v_token := gen_random_uuid();
    UPDATE public.push_delivery_queue SET status = 'sending', attempts = attempts + 1,
      claimed_at = now(), claim_token = v_token, updated_at = now()
      WHERE id = v_item.id;
    RETURN v_data || pg_catalog.jsonb_build_object('claimToken', v_token);
  END LOOP;
  RETURN NULL;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.reservar_marcadores_calendario(p_epoca uuid DEFAULT NULL::uuid)
 RETURNS TABLE(jogo_id uuid, fornecedor_id bigint, consultado_em timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_limite integer;
BEGIN
  IF NOT pg_try_advisory_xact_lock(hashtextextended('predict-league-marcadores', 0)) THEN RETURN; END IF;
  SELECT GREATEST(0, 6 - count(*)) INTO v_limite
  FROM public.calendar_result_reviews r WHERE r.checked_at > now() - interval '1 minute';
  IF v_limite = 0 THEN RETURN; END IF;

  RETURN QUERY WITH candidatos AS (
    SELECT m.id, m.football_data_match_id
    FROM public.matches m
    JOIN public.seasons s ON s.id = m.season_id AND s.status = 'active'
    LEFT JOIN public.calendar_result_reviews r
      ON r.match_id = m.id AND r.source_match_id = m.football_data_match_id
    WHERE (p_epoca IS NULL OR s.id = p_epoca)
      AND m.football_data_match_id IS NOT NULL AND m.jornada_id IS NOT NULL
      AND m.kickoff <= now() - interval '90 minutes'
      AND (m.status = 'scheduled' OR (m.status = 'finished' AND (m.home_score IS NULL OR m.away_score IS NULL)))
      AND r.home_score IS NULL
      AND (r.checked_at IS NULL OR r.checked_at < now() - interval '15 minutes')
    ORDER BY r.checked_at NULLS FIRST, m.kickoff DESC, m.id
    LIMIT v_limite FOR UPDATE OF m SKIP LOCKED
  )
  INSERT INTO public.calendar_result_reviews AS r (match_id, source_match_id, checked_at)
    SELECT c.id, c.football_data_match_id, now() FROM candidatos c
  ON CONFLICT (match_id) DO UPDATE SET source_match_id = EXCLUDED.source_match_id,
    checked_at = EXCLUDED.checked_at, home_score = NULL, away_score = NULL, extra_time = NULL
    WHERE r.source_match_id <> EXCLUDED.source_match_id
      OR (r.home_score IS NULL AND r.checked_at < now() - interval '15 minutes')
  RETURNING r.match_id, r.source_match_id, r.checked_at;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.responder_desafio_jornada(p_competition_id uuid, p_desafio_id uuid, p_decisao text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
$function$
;
CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$
;
CREATE OR REPLACE FUNCTION public.tipo_push_permitido(p_user_id uuid, p_tipo text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT COALESCE((
    SELECT CASE p_tipo
      WHEN 'new_match' THEN pref.new_matches
      WHEN 'match_result' THEN pref.results
      ELSE pref.reminders
    END
    FROM public.push_notification_preferences pref WHERE pref.user_id = p_user_id
  ), true);
$function$
;
CREATE OR REPLACE FUNCTION public.validar_jogos_bonus()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
DECLARE
  total_bonus integer;
  primeiro_inicio timestamptz;
  jornada_anterior uuid;
  jornada_nova uuid;
  alterou_escolha boolean := false;
BEGIN
  jornada_nova := NEW.jornada_id;

  IF TG_OP = 'UPDATE' THEN
    jornada_anterior := OLD.jornada_id;

    alterou_escolha :=
      OLD.is_bonus IS DISTINCT FROM NEW.is_bonus
      OR OLD.jornada_id IS DISTINCT FROM NEW.jornada_id
      OR (
        OLD.is_bonus = true
        AND OLD.kickoff IS DISTINCT FROM NEW.kickoff
      );
  ELSE
    alterou_escolha := NEW.is_bonus;
  END IF;

  IF NEW.is_bonus AND jornada_nova IS NULL THEN
    RAISE EXCEPTION
      'Um jogo bónus tem de pertencer a uma jornada.';
  END IF;

  IF NOT alterou_escolha THEN
    RETURN NEW;
  END IF;

  -- Bloquear primeiro a jornada anterior.
  IF jornada_anterior IS NOT NULL THEN
    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(
        jornada_anterior::text, 0
      )
    );

    SELECT MIN(kickoff)
    INTO primeiro_inicio
    FROM public.matches
    WHERE jornada_id = jornada_anterior
      AND is_bonus = true;

    -- Em UPDATE BEFORE, OLD ainda está na tabela.
    IF primeiro_inicio IS NOT NULL
       AND pg_catalog.now() >= primeiro_inicio THEN
      RAISE EXCEPTION
        'A escolha dos jogos bónus desta jornada está bloqueada.';
    END IF;
  END IF;

  -- Verificar a jornada de destino.
  IF NEW.is_bonus THEN
    PERFORM pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(
        jornada_nova::text, 0
      )
    );

    SELECT COUNT(*), MIN(kickoff)
    INTO total_bonus, primeiro_inicio
    FROM public.matches
    WHERE jornada_id = jornada_nova
      AND is_bonus = true
      AND id IS DISTINCT FROM NEW.id;

    -- Incluir o próprio jogo na verificação
    -- quando está a ser atualizado.
    IF TG_OP = 'UPDATE'
       AND OLD.jornada_id = jornada_nova
       AND OLD.is_bonus = true THEN
      primeiro_inicio :=
        LEAST(primeiro_inicio, OLD.kickoff);
    END IF;

    IF primeiro_inicio IS NOT NULL
       AND pg_catalog.now() >= primeiro_inicio THEN
      RAISE EXCEPTION
        'Já começou o primeiro jogo bónus desta jornada.';
    END IF;

    IF total_bonus >= 2 THEN
      RAISE EXCEPTION
        'Cada jornada pode ter no máximo 2 jogos bónus.';
    END IF;
  END IF;

  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.validar_resultado_oficial()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
BEGIN
  IF NEW.status = 'finished'
     AND NEW.kickoff > now() THEN
    RAISE EXCEPTION
      'Não podes terminar um jogo antes da sua hora de início.';
  END IF;

  RETURN NEW;
END;
$function$
;
CREATE OR REPLACE FUNCTION public.ver_prognosticos_jogo(p_match_id uuid)
 RETURNS TABLE(jogador text, golos_casa integer, golos_fora integer, pontos integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT
    COALESCE(
      NULLIF(perfil.display_name, ''),
      'Jogador'
    )::text AS jogador,

    p.home_goals AS golos_casa,
    p.away_goals AS golos_fora,
    ps.points AS pontos

  FROM public.matches m

  JOIN public.predictions p
    ON p.match_id = m.id

  JOIN public.profiles perfil
    ON perfil.id = p.user_id

  LEFT JOIN public.prediction_scores ps
    ON ps.prediction_id = p.id

  WHERE m.id = p_match_id

    AND m.kickoff <= now()
    AND m.status IN ('scheduled', 'finished')

    AND (SELECT auth.uid()) IS NOT NULL

    AND perfil.approval_status = 'approved'

    AND EXISTS (
      SELECT 1
      FROM public.competition_members cm
      JOIN public.profiles meu_perfil
        ON meu_perfil.id = cm.user_id
      WHERE cm.competition_id = m.competition_id
        AND cm.user_id = (SELECT auth.uid())
        AND meu_perfil.approval_status = 'approved'
    )

  ORDER BY jogador ASC;
$function$
;
CREATE TRIGGER aplicar_alias_emblema_calendario BEFORE INSERT OR UPDATE OF home_team, away_team, home_crest, away_crest, football_data_competition ON public.matches FOR EACH ROW EXECUTE FUNCTION aplicar_alias_emblema_calendario();
CREATE TRIGGER associar_jogo_lembrete_notificacao BEFORE INSERT ON public.notifications FOR EACH ROW EXECUTE FUNCTION associar_jogo_lembrete_notificacao();
CREATE TRIGGER audit_matches AFTER INSERT OR DELETE OR UPDATE ON public.matches FOR EACH ROW EXECUTE FUNCTION log_changes();
CREATE TRIGGER audit_memberships AFTER INSERT OR DELETE OR UPDATE ON public.competition_members FOR EACH ROW EXECUTE FUNCTION log_changes();
CREATE TRIGGER audit_predictions AFTER INSERT OR DELETE OR UPDATE ON public.predictions FOR EACH ROW EXECUTE FUNCTION log_changes();
CREATE TRIGGER audit_profiles AFTER UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION log_changes();
CREATE TRIGGER enfileirar_nova_notificacao_push AFTER INSERT ON public.notifications FOR EACH ROW EXECUTE FUNCTION enfileirar_nova_notificacao_push();
CREATE TRIGGER enforce_prediction_rules BEFORE INSERT OR UPDATE ON public.predictions FOR EACH ROW EXECUTE FUNCTION check_prediction_rules();
CREATE TRIGGER notificar_novo_jogo AFTER INSERT ON public.matches FOR EACH ROW EXECUTE FUNCTION notificar_novo_jogo();
CREATE TRIGGER notificar_resultado_jogo AFTER UPDATE OF status ON public.matches FOR EACH ROW EXECUTE FUNCTION notificar_resultado_jogo();
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();
CREATE TRIGGER registar_correcao_resultado AFTER UPDATE OF home_score, away_score ON public.matches FOR EACH ROW WHEN (((old.status = 'finished'::text) AND (new.status = 'finished'::text) AND (old.home_score IS NOT NULL) AND (old.away_score IS NOT NULL) AND (new.home_score IS NOT NULL) AND (new.away_score IS NOT NULL) AND ((old.home_score IS DISTINCT FROM new.home_score) OR (old.away_score IS DISTINCT FROM new.away_score)))) EXECUTE FUNCTION registar_correcao_resultado();
CREATE TRIGGER update_match_timestamp BEFORE UPDATE ON public.matches FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER update_prediction_timestamp BEFORE UPDATE ON public.predictions FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER validar_resultado_oficial BEFORE INSERT OR UPDATE ON public.matches FOR EACH ROW EXECUTE FUNCTION validar_resultado_oficial();
CREATE TRIGGER verificar_limite_jogos_bonus BEFORE INSERT OR UPDATE OF is_bonus, jornada_id, kickoff ON public.matches FOR EACH ROW EXECUTE FUNCTION validar_jogos_bonus();
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE calendar_prediction_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE calendar_result_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE calendar_sync_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE calendar_team_aliases ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE competition_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE competitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE hall_of_fame ENABLE ROW LEVEL SECURITY;
ALTER TABLE jornadas ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_result_corrections ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE predict_competicao.avisos_registados ENABLE ROW LEVEL SECURITY;
ALTER TABLE predict_competicao.desafios ENABLE ROW LEVEL SECURITY;
ALTER TABLE predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_delivery_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_dispatch_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE season_standings ENABLE ROW LEVEL SECURITY;
ALTER TABLE seasons ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin gere competições" ON public.competitions AS PERMISSIVE FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY "Admin gere epocas" ON public.seasons AS PERMISSIVE FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY "Admin gere jogos" ON public.matches AS PERMISSIVE FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY "Admin gere jornadas" ON public.jornadas AS PERMISSIVE FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY "Admin gere participantes" ON public.competition_members AS PERMISSIVE FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY "Admin gere perfis" ON public.profiles AS PERMISSIVE FOR ALL TO authenticated USING (is_admin()) WITH CHECK (is_admin());
CREATE POLICY "Alterar prognóstico próprio" ON public.predictions AS PERMISSIVE FOR UPDATE TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid))) WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY "Consultar dispositivos proprios" ON public.push_subscriptions AS PERMISSIVE FOR SELECT TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY "Inserir prognóstico próprio" ON public.predictions AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND is_approved()));
CREATE POLICY "Participantes aprovados podem consultar Hall da Fama" ON public.hall_of_fame AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.approval_status = 'approved'::text)))));
CREATE POLICY "Participantes consultam jornadas" ON public.jornadas AS PERMISSIVE FOR SELECT TO authenticated USING ((is_admin() OR (is_approved() AND is_competition_member(competition_id))));
CREATE POLICY "Participantes podem enviar mensagens" ON public.chat_messages AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM (competition_members cm
     JOIN profiles perfil ON ((perfil.id = cm.user_id)))
  WHERE ((cm.competition_id = chat_messages.competition_id) AND (cm.user_id = ( SELECT auth.uid() AS uid)) AND (perfil.approval_status = 'approved'::text)))) AND ((match_id IS NULL) OR (EXISTS ( SELECT 1
   FROM matches m
  WHERE ((m.id = chat_messages.match_id) AND (m.competition_id = chat_messages.competition_id)))))));
CREATE POLICY "Participantes podem ler mensagens" ON public.chat_messages AS PERMISSIVE FOR SELECT TO authenticated USING (((EXISTS ( SELECT 1
   FROM (competition_members cm
     JOIN profiles perfil ON ((perfil.id = cm.user_id)))
  WHERE ((cm.competition_id = chat_messages.competition_id) AND (cm.user_id = ( SELECT auth.uid() AS uid)) AND (perfil.approval_status = 'approved'::text)))) AND ((match_id IS NULL) OR (EXISTS ( SELECT 1
   FROM matches m
  WHERE ((m.id = chat_messages.match_id) AND (m.competition_id = chat_messages.competition_id)))))));
CREATE POLICY "Participantes veem jogos da competição" ON public.matches AS PERMISSIVE FOR SELECT TO authenticated USING ((is_admin() OR is_competition_member(competition_id)));
CREATE POLICY "Remover dispositivos proprios" ON public.push_subscriptions AS PERMISSIVE FOR DELETE TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY "Só admin consulta auditoria" ON public.audit_logs AS PERMISSIVE FOR SELECT TO authenticated USING (is_admin());
CREATE POLICY "Utilizadores aprovados podem consultar epocas" ON public.seasons AS PERMISSIVE FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM profiles
  WHERE ((profiles.id = auth.uid()) AND (profiles.approval_status = 'approved'::text)))));
CREATE POLICY "Utilizadores consultam as suas notificações" ON public.notifications AS PERMISSIVE FOR SELECT TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY "Ver a própria participação" ON public.competition_members AS PERMISSIVE FOR SELECT TO authenticated USING (((user_id = auth.uid()) OR is_admin()));
CREATE POLICY "Ver competições onde participa" ON public.competitions AS PERMISSIVE FOR SELECT TO authenticated USING ((is_admin() OR (EXISTS ( SELECT 1
   FROM competition_members cm
  WHERE ((cm.competition_id = competitions.id) AND (cm.user_id = auth.uid()))))));
CREATE POLICY "Ver o próprio perfil ou todos como admin" ON public.profiles AS PERMISSIVE FOR SELECT TO authenticated USING (((id = auth.uid()) OR is_admin()));
CREATE POLICY "Ver prognósticos autorizados" ON public.predictions AS PERMISSIVE FOR SELECT TO authenticated USING (((user_id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT 1
   FROM matches m
  WHERE ((m.id = predictions.match_id) AND (now() >= m.kickoff) AND (m.status = ANY (ARRAY['scheduled'::text, 'finished'::text])) AND is_competition_member(m.competition_id))))));
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA public,predict_competicao FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON ALL TABLES IN SCHEMA public,predict_competicao FROM PUBLIC, anon, authenticated, service_role;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE ON TABLE notifications TO authenticated;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE audit_logs TO anon;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE audit_logs TO authenticated;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE audit_logs TO service_role;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE calendar_sync_settings TO service_role;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE chat_messages TO anon;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE chat_messages TO authenticated;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE chat_messages TO service_role;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE classificacao_competicao TO service_role;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE competition_members TO service_role;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE competitions TO anon;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE competitions TO authenticated;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE competitions TO service_role;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE hall_of_fame TO anon;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE hall_of_fame TO authenticated;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE hall_of_fame TO service_role;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE jornadas TO anon;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE jornadas TO authenticated;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE jornadas TO service_role;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE leaderboard TO service_role;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE match_reminders TO service_role;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE match_result_corrections TO service_role;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE matches TO service_role;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE notifications TO anon;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE notifications TO service_role;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE prediction_scores TO service_role;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE predictions TO service_role;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE profiles TO service_role;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE push_delivery_queue TO service_role;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE push_dispatch_settings TO service_role;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE push_notification_preferences TO service_role;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE push_subscriptions TO service_role;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE season_standings TO anon;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE season_standings TO authenticated;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE season_standings TO service_role;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE seasons TO anon;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE seasons TO authenticated;
GRANT DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE ON TABLE seasons TO service_role;
GRANT DELETE,INSERT,MAINTAIN,SELECT,UPDATE ON TABLE competition_members TO anon;
GRANT DELETE,INSERT,MAINTAIN,SELECT,UPDATE ON TABLE competition_members TO authenticated;
GRANT DELETE,INSERT,MAINTAIN,SELECT,UPDATE ON TABLE matches TO anon;
GRANT DELETE,INSERT,MAINTAIN,SELECT,UPDATE ON TABLE matches TO authenticated;
GRANT DELETE,INSERT,MAINTAIN,SELECT,UPDATE ON TABLE profiles TO authenticated;
GRANT DELETE,SELECT ON TABLE push_subscriptions TO authenticated;
GRANT EXECUTE ON FUNCTION admin_approve_participant(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION admin_approve_participant(uuid,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION admin_reject_participant(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION admin_reject_participant(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION aplicar_calendario_liga_portugal(uuid,integer,integer,jsonb,boolean,boolean,timestamp with time zone) TO service_role;
GRANT EXECUTE ON FUNCTION aprovar_participante(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION aprovar_participante(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION associar_jogo_lembrete_notificacao() TO service_role;
GRANT EXECUTE ON FUNCTION check_prediction_rules() TO service_role;
GRANT EXECUTE ON FUNCTION concluir_envio_push(uuid,uuid,text,integer,text,text,text) TO service_role;
GRANT EXECUTE ON FUNCTION confirmar_envio_push(uuid,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION contar_notificacoes_nao_lidas() TO authenticated;
GRANT EXECUTE ON FUNCTION contar_notificacoes_nao_lidas() TO service_role;
GRANT EXECUTE ON FUNCTION convidar_para_jornada(uuid,uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION convidar_para_jornada(uuid,uuid,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION dados_envio_push(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION desfazer_notificacoes_lidas(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION desfazer_notificacoes_lidas(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION enfileirar_nova_notificacao_push() TO service_role;
GRANT EXECUTE ON FUNCTION enviar_lembretes_jogos() TO service_role;
GRANT EXECUTE ON FUNCTION enviar_mensagem_chat(uuid,text,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION enviar_mensagem_chat(uuid,text,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION guardar_alias_emblema_calendario(uuid,uuid,text,text,text,text,text) TO service_role;
GRANT EXECUTE ON FUNCTION guardar_config_calendario(uuid,integer,integer,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION guardar_config_calendario(uuid,integer,integer,boolean) TO service_role;
GRANT EXECUTE ON FUNCTION guardar_emblemas_calendario(uuid,text,jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION guardar_fotografia_perfil(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION guardar_fotografia_perfil(uuid,text) TO service_role;
GRANT EXECUTE ON FUNCTION guardar_marcador_calendario(uuid,bigint,timestamp with time zone,integer,integer,boolean) TO service_role;
GRANT EXECUTE ON FUNCTION guardar_preferencias_push(uuid,boolean,boolean,boolean,boolean,boolean,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION guardar_preferencias_push(uuid,boolean,boolean,boolean,boolean,boolean,boolean) TO service_role;
GRANT EXECUTE ON FUNCTION guardar_preferencias_push(uuid,boolean,boolean,boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION guardar_preferencias_push(uuid,boolean,boolean,boolean) TO service_role;
GRANT EXECUTE ON FUNCTION handle_new_user() TO service_role;
GRANT EXECUTE ON FUNCTION importar_jogos_selecionados(uuid,uuid,text,jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION is_admin() TO service_role;
GRANT EXECUTE ON FUNCTION is_approved() TO authenticated;
GRANT EXECUTE ON FUNCTION is_approved() TO service_role;
GRANT EXECUTE ON FUNCTION is_competition_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION is_competition_member(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION listar_jogos_chat(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION listar_jogos_chat(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION log_changes() TO service_role;
GRANT EXECUTE ON FUNCTION marcar_notificacao_lida(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION marcar_notificacao_lida(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION marcar_todas_notificacoes_lidas() TO authenticated;
GRANT EXECUTE ON FUNCTION marcar_todas_notificacoes_lidas() TO service_role;
GRANT EXECUTE ON FUNCTION normalizar_equipa_calendario(text) TO service_role;
GRANT EXECUTE ON FUNCTION notificar_novo_jogo() TO service_role;
GRANT EXECUTE ON FUNCTION notificar_resultado_jogo() TO service_role;
GRANT EXECUTE ON FUNCTION obter_classificacao_ate_jornada(uuid,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION obter_classificacao_ate_jornada(uuid,integer) TO service_role;
GRANT EXECUTE ON FUNCTION obter_classificacao_jornada(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION obter_classificacao_jornada(uuid,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION obter_classificacao(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION obter_classificacao(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION obter_config_calendario(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION obter_config_calendario(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION obter_conquistas(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION obter_conquistas(uuid,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION obter_desafios_jornada(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION obter_desafios_jornada(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION obter_desempenho_prognosticos(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION obter_desempenho_prognosticos(uuid,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION obter_destaques_epoca(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION obter_destaques_epoca(uuid,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION obter_destinos_das_notificacoes(uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION obter_destinos_das_notificacoes(uuid[]) TO service_role;
GRANT EXECUTE ON FUNCTION obter_diagnostico_push() TO authenticated;
GRANT EXECUTE ON FUNCTION obter_diagnostico_push() TO service_role;
GRANT EXECUTE ON FUNCTION obter_distincoes(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION obter_distincoes(uuid,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION obter_duelo(uuid,uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION obter_duelo(uuid,uuid,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION obter_estado_recolha_marcadores(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION obter_estado_recolha_marcadores(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION obter_estatisticas_avancadas(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION obter_estatisticas_avancadas(uuid,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION obter_forma_recente(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION obter_forma_recente(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION obter_historico_resultado(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION obter_historico_resultado(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION obter_jogos_das_notificacoes(uuid[]) TO authenticated;
GRANT EXECUTE ON FUNCTION obter_jogos_das_notificacoes(uuid[]) TO service_role;
GRANT EXECUTE ON FUNCTION obter_marcadores_por_rever(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION obter_mensagens_chat(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION obter_mensagens_chat(uuid,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION obter_meus_pontos() TO authenticated;
GRANT EXECUTE ON FUNCTION obter_meus_pontos() TO service_role;
GRANT EXECUTE ON FUNCTION obter_notificacoes() TO authenticated;
GRANT EXECUTE ON FUNCTION obter_notificacoes() TO service_role;
GRANT EXECUTE ON FUNCTION obter_painel_classificacao(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION obter_painel_classificacao(uuid,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION obter_palpite_da_liga(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION obter_palpite_da_liga(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION obter_perfil_completo(uuid,uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION obter_perfil_completo(uuid,uuid,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION obter_preferencias_push() TO authenticated;
GRANT EXECUTE ON FUNCTION obter_preferencias_push() TO service_role;
GRANT EXECUTE ON FUNCTION obter_resumo_jornada(uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION obter_resumo_jornada(uuid,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION obter_sequencia_atual(uuid,uuid,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION obter_sequencia_atual(uuid,uuid,uuid) TO service_role;
GRANT EXECUTE ON FUNCTION obter_taxa_acerto(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION obter_taxa_acerto(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION obter_ultima_jornada_concluida(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION obter_ultima_jornada_concluida(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION pode_gerir_calendario() TO service_role;
GRANT EXECUTE ON FUNCTION prever_impacto_resultado(uuid,integer,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION prever_impacto_resultado(uuid,integer,integer) TO service_role;
GRANT EXECUTE ON FUNCTION processar_lembretes_jogos() TO service_role;
GRANT EXECUTE ON FUNCTION registar_correcao_resultado() TO service_role;
GRANT EXECUTE ON FUNCTION registar_dispositivo_push(text,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION registar_dispositivo_push(text,text,text) TO service_role;
GRANT EXECUTE ON FUNCTION remover_dispositivo_push(text) TO authenticated;
GRANT EXECUTE ON FUNCTION remover_dispositivo_push(text) TO service_role;
GRANT EXECUTE ON FUNCTION reservar_envio_push() TO service_role;
GRANT EXECUTE ON FUNCTION reservar_marcadores_calendario(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION responder_desafio_jornada(uuid,uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION responder_desafio_jornada(uuid,uuid,text) TO service_role;
GRANT EXECUTE ON FUNCTION set_updated_at() TO service_role;
GRANT EXECUTE ON FUNCTION tipo_push_permitido(uuid,text) TO service_role;
GRANT EXECUTE ON FUNCTION validar_jogos_bonus() TO service_role;
GRANT EXECUTE ON FUNCTION validar_resultado_oficial() TO service_role;
GRANT EXECUTE ON FUNCTION ver_prognosticos_jogo(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION ver_prognosticos_jogo(uuid) TO service_role;
GRANT INSERT,MAINTAIN,SELECT,UPDATE ON TABLE predictions TO anon;
GRANT INSERT,MAINTAIN,SELECT,UPDATE ON TABLE predictions TO authenticated;
GRANT MAINTAIN,SELECT ON TABLE profiles TO anon;
GRANT SELECT (alias) ON TABLE calendar_team_aliases TO service_role;
GRANT SELECT (ambiguous) ON TABLE calendar_team_aliases TO service_role;
GRANT SELECT (competition_code) ON TABLE calendar_team_aliases TO service_role;
GRANT SELECT (official_name) ON TABLE calendar_team_aliases TO service_role;
RESET check_function_bodies;