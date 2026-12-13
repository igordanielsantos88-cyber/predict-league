-- Compatível com o cliente anterior. Preserva a função e as permissões existentes.
DO $$ BEGIN
 IF to_regprocedure('public.obter_estado_recolha_marcadores(uuid)') IS NULL THEN
   RAISE EXCEPTION 'Contrato de revisão em falta';
 END IF;
END $$;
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
      'porRever', (SELECT coalesce(jsonb_agg(to_jsonb(r) || jsonb_build_object('consultadoEm', c.checked_at) ORDER BY c.checked_at, r.jogo_id), '[]'::jsonb) FROM public.obter_marcadores_por_rever(p_epoca) r
        JOIN public.calendar_result_reviews c ON c.match_id = r.jogo_id AND c.source_match_id = r.fornecedor_id),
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
