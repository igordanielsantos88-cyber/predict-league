-- Predict League: novos avisos de retificação, com fotografia histórica dos pontos.
-- Sem preenchimento retroativo, alterações da fórmula, escritores ou fila push.
-- A migração é aplicada uma vez pelo registo de migrações; uma repetição deve falhar
-- na coluna existente e reverter a transação, sem substituir objetos parcialmente.
BEGIN;
DO $preflight$
BEGIN
  IF pg_catalog.to_regclass('public.notifications') IS NULL
     OR pg_catalog.to_regclass('public.match_result_corrections') IS NULL
     OR pg_catalog.to_regclass('public.prediction_scores') IS NULL
     OR pg_catalog.to_regprocedure('public.registar_correcao_resultado()') IS NULL
     OR pg_catalog.to_regprocedure('public.obter_jogos_das_notificacoes(uuid[])') IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM pg_catalog.pg_trigger
       WHERE tgrelid = 'public.matches'::regclass
         AND tgname = 'registar_correcao_resultado' AND NOT tgisinternal
         AND tgenabled = 'O'
     ) THEN
    RAISE EXCEPTION 'Faltam as dependências dos avisos de retificação. Operação cancelada.';
  END IF;
END;
$preflight$;

ALTER TABLE public.notifications ADD COLUMN result_correction_id uuid
  REFERENCES public.match_result_corrections(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX notifications_result_correction_user_idx
  ON public.notifications(result_correction_id, user_id);

-- Preserve the existing AFTER UPDATE trigger and administrative history.
-- No change to writers, result revision, match_result, cron or push functions.
CREATE OR REPLACE FUNCTION public.registar_correcao_resultado()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_user uuid := auth.uid();
  v_correction_id uuid;
  v_changed_at timestamptz;
BEGIN
  INSERT INTO public.match_result_corrections (
    match_id, changed_by, changed_by_name, old_home_score, old_away_score, new_home_score, new_away_score
  ) VALUES (
    NEW.id, v_user, (SELECT NULLIF(p.display_name, '') FROM public.profiles p WHERE p.id = v_user),
    OLD.home_score, OLD.away_score, NEW.home_score, NEW.away_score
  ) RETURNING id, changed_at INTO v_correction_id, v_changed_at;

  -- BEGIN CORRECTION_NOTICE_INSERT
  INSERT INTO public.notifications (user_id,title,message,type,match_id,result_correction_id,created_at)
  SELECT DISTINCT cm.user_id, 'Resultado corrigido',
    NEW.home_team || ' ' || CAST(OLD.home_score AS text) || '–' || CAST(OLD.away_score AS text) || ' ' || NEW.away_team ||
    ' → ' || CAST(NEW.home_score AS text) || '–' || CAST(NEW.away_score AS text) || '.' ||
    CASE WHEN ps.prediction_id IS NULL THEN ' Não fizeste prognóstico.'
      WHEN ps.points IS NULL THEN ' Consulta o jogo para confirmar a tua pontuação.'
      ELSE ' Prognóstico: ' || CAST(ps.predicted_home AS text) || '–' || CAST(ps.predicted_away AS text) ||
        '. Pontos neste jogo: ' || CAST(
          CASE WHEN ps.predicted_home = OLD.home_score AND ps.predicted_away = OLD.away_score THEN CASE WHEN OLD.is_bonus THEN 6 ELSE 3 END
               WHEN sign(CAST(ps.predicted_home AS numeric) - ps.predicted_away) = sign(CAST(OLD.home_score AS numeric) - OLD.away_score) THEN CASE WHEN OLD.is_bonus THEN 2 ELSE 1 END
               ELSE 0 END AS text) || ' → ' || CAST(ps.points AS text) || '.' END,
    'match_result_correction', NEW.id, v_correction_id, v_changed_at
  FROM public.competition_members cm
  JOIN public.profiles p ON p.id=cm.user_id AND p.approval_status='approved'
  LEFT JOIN public.prediction_scores ps ON ps.match_id=NEW.id AND ps.user_id=cm.user_id
  WHERE cm.competition_id=NEW.competition_id
  ON CONFLICT (result_correction_id,user_id) DO NOTHING;
  -- END CORRECTION_NOTICE_INSERT
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION public.registar_correcao_resultado() FROM PUBLIC, anon, authenticated;

-- Preserve the existing ownership/membership checks in obter_jogos_das_notificacoes.
CREATE OR REPLACE FUNCTION public.obter_destinos_das_notificacoes(p_notificacao_ids uuid[])
RETURNS TABLE (notificacao_id uuid, jogo_id uuid, jornada_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $function$
  SELECT l.notificacao_id, l.jogo_id, CASE WHEN n.type IN ('match_result','match_result_correction') THEN m.jornada_id END
  FROM public.obter_jogos_das_notificacoes(p_notificacao_ids) l
  JOIN public.notifications n ON n.id = l.notificacao_id
  JOIN public.matches m ON m.id = l.jogo_id;
$function$;
REVOKE ALL ON FUNCTION public.obter_destinos_das_notificacoes(uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.obter_destinos_das_notificacoes(uuid[]) TO authenticated;
COMMIT;
