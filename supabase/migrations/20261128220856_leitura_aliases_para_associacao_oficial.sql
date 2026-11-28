-- A função de calendário consulta aliases validados ao comparar jogos manuais.
GRANT SELECT (competition_code, alias, official_name, ambiguous)
  ON public.calendar_team_aliases TO service_role;
