-- Tighten prediction availability and API privileges.
-- No data changes; the internal calendar transfer exception is preserved.
SET LOCAL lock_timeout = '4s';
SET LOCAL statement_timeout = '30s';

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
$function$;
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
$function$;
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
$function$;

-- Restrict existing public policies to authenticated callers without changing
-- their predicates, except for hiding other players' cancelled-match predictions.
ALTER POLICY "Só admin consulta auditoria" ON public."audit_logs" TO authenticated;
ALTER POLICY "Admin gere participantes" ON public."competition_members" TO authenticated;
ALTER POLICY "Ver a própria participação" ON public."competition_members" TO authenticated;
ALTER POLICY "Admin gere competições" ON public."competitions" TO authenticated;
ALTER POLICY "Ver competições onde participa" ON public."competitions" TO authenticated;
ALTER POLICY "Admin gere jogos" ON public."matches" TO authenticated;
ALTER POLICY "Participantes veem jogos da competição" ON public."matches" TO authenticated;
ALTER POLICY "Alterar prognóstico próprio" ON public."predictions" TO authenticated;
ALTER POLICY "Inserir prognóstico próprio" ON public."predictions" TO authenticated;
ALTER POLICY "Ver prognósticos autorizados" ON public."predictions" TO authenticated USING (((user_id = ( SELECT auth.uid() AS uid)) OR (EXISTS ( SELECT 1
   FROM matches m
  WHERE ((m.id = predictions.match_id) AND (now() >= m.kickoff) AND (m.status IN ('scheduled', 'finished')) AND is_competition_member(m.competition_id))))));
ALTER POLICY "Admin gere perfis" ON public."profiles" TO authenticated;
ALTER POLICY "Ver o próprio perfil ou todos como admin" ON public."profiles" TO authenticated;

-- The helpers remain executable for authenticated RLS policies and service_role.
REVOKE EXECUTE ON FUNCTION public.is_approved() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_competition_member(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.obter_classificacao_ate_jornada(uuid, integer) FROM PUBLIC, anon;

-- Trigger routines are invoked by already installed triggers, not public RPCs.
REVOKE EXECUTE ON FUNCTION public.check_prediction_rules() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.log_changes() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notificar_novo_jogo() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notificar_resultado_jogo() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.validar_jogos_bonus() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.validar_resultado_oficial() FROM PUBLIC, anon, authenticated;

ALTER FUNCTION public.set_updated_at() SET search_path = '';
ALTER FUNCTION public.is_admin() SET search_path = '';
ALTER FUNCTION public.is_approved() SET search_path = '';

-- Ensure necessary client-facing access was not removed.
DO $guard$
BEGIN
  IF NOT has_function_privilege('authenticated','public.is_admin()','EXECUTE')
    OR NOT has_function_privilege('authenticated','public.is_approved()','EXECUTE')
    OR NOT has_function_privilege('authenticated','public.is_competition_member(uuid)','EXECUTE')
    OR NOT has_function_privilege('authenticated','public.obter_classificacao_ate_jornada(uuid,integer)','EXECUTE')
    OR has_function_privilege('anon','public.obter_classificacao_ate_jornada(uuid,integer)','EXECUTE') THEN
    RAISE EXCEPTION 'Unexpected helper privileges; migration aborted';
  END IF;
END
$guard$;
