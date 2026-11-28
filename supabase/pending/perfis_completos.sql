-- PROPOSTA DE MIGRAÇÃO. Executar primeiro numa base descartável.
-- Aditiva: não modifica tabelas, políticas, resultados ou funções existentes.
SET LOCAL lock_timeout = '4s';
SET LOCAL statement_timeout = '30s';
CREATE SCHEMA predict_profiles;
REVOKE ALL ON SCHEMA predict_profiles FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA predict_profiles TO authenticated;

-- Fotografias pequenas, privadas, específicas de cada competição. Sem URLs externas.
CREATE TABLE predict_profiles.avatars (
  competition_id uuid NOT NULL REFERENCES public.competitions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  imagem text NOT NULL CHECK (length(imagem) BETWEEN 31 AND 100023 AND left(imagem,23)='data:image/jpeg;base64,'),
  PRIMARY KEY (competition_id,user_id)
);
ALTER TABLE predict_profiles.avatars ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE predict_profiles.avatars FROM PUBLIC, anon, authenticated;
-- Sem políticas de acesso direto; as duas operações abaixo fazem a autorização.

CREATE FUNCTION predict_profiles.guardar(p_competition_id uuid,p_imagem text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE
  v_user uuid:=auth.uid();
  v_bytes bytea;
  v_payload text;
BEGIN
  IF v_user IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.competition_members cm JOIN public.profiles p ON p.id=cm.user_id
    WHERE cm.competition_id=p_competition_id AND cm.user_id=v_user AND p.approval_status='approved'
  ) THEN RAISE EXCEPTION 'Não tens acesso a esta competição.' USING ERRCODE='42501'; END IF;
  IF p_imagem IS NULL THEN
    DELETE FROM predict_profiles.avatars WHERE competition_id=p_competition_id AND user_id=v_user;
    RETURN true;
  END IF;
  IF length(p_imagem)>100023 OR left(p_imagem,23)<>'data:image/jpeg;base64,' THEN
    RAISE EXCEPTION 'A fotografia deve ser JPEG e ter até 75 KB.' USING ERRCODE='22023';
  END IF;
  v_payload:=substring(p_imagem from 24);
  IF length(v_payload)<8 OR length(v_payload)%4<>0 OR v_payload !~ '^[A-Za-z0-9+/]+={0,2}$' THEN
    RAISE EXCEPTION 'Fotografia inválida.' USING ERRCODE='22023';
  END IF;
  v_bytes:=decode(v_payload,'base64');
  IF octet_length(v_bytes)<6 OR octet_length(v_bytes)>75000
    OR substring(v_bytes from 1 for 3)<>decode('ffd8ff','hex')
    OR substring(v_bytes from octet_length(v_bytes)-1 for 2)<>decode('ffd9','hex') THEN
    RAISE EXCEPTION 'Fotografia JPEG inválida.' USING ERRCODE='22023';
  END IF;
  INSERT INTO predict_profiles.avatars(competition_id,user_id,imagem)
    VALUES(p_competition_id,v_user,p_imagem)
    ON CONFLICT(competition_id,user_id) DO UPDATE SET imagem=excluded.imagem;
  RETURN true;
END
$$;
REVOKE ALL ON FUNCTION predict_profiles.guardar(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION predict_profiles.guardar(uuid,text) TO authenticated;

CREATE FUNCTION predict_profiles.obter(p_competition_id uuid,p_jogador_id uuid,p_season_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=''
AS $$
DECLARE
  v_user uuid:=auth.uid();
  v_alvo uuid:=coalesce(p_jogador_id,v_user);
  v_teste boolean;
BEGIN
  -- Autorizar AMBOS os membros e a época antes de ler qualquer dado privilegiado.
  IF v_user IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.competition_members cm JOIN public.profiles p ON p.id=cm.user_id
    WHERE cm.competition_id=p_competition_id AND cm.user_id=v_user AND p.approval_status='approved'
  ) OR NOT EXISTS (
    SELECT 1 FROM public.competition_members cm JOIN public.profiles p ON p.id=cm.user_id
    WHERE cm.competition_id=p_competition_id AND cm.user_id=v_alvo AND p.approval_status='approved'
  ) THEN RAISE EXCEPTION 'Perfil indisponível nesta competição.' USING ERRCODE='42501'; END IF;
  SELECT s.is_test INTO v_teste FROM public.seasons s
    WHERE s.id=p_season_id AND s.competition_id=p_competition_id AND s.status IN ('active','completed');
  IF NOT FOUND THEN RAISE EXCEPTION 'Época indisponível nesta competição.' USING ERRCODE='42501'; END IF;
  RETURN (
    WITH membros AS (
      SELECT p.id,coalesce(nullif(p.display_name,''),'Jogador') AS nome
      FROM public.competition_members cm JOIN public.profiles p ON p.id=cm.user_id
      WHERE cm.competition_id=p_competition_id AND p.approval_status='approved'
    ), epocas AS (
      SELECT s.id,s.name,s.status,s.is_test,s.start_date,s.created_at
      FROM public.seasons s WHERE s.competition_id=p_competition_id AND s.status IN ('active','completed')
    ), jogos AS (
      SELECT m.id,m.season_id,m.jornada_id,m.kickoff,
        (m.status='finished' AND m.home_score IS NOT NULL AND m.away_score IS NOT NULL AND m.kickoff<=now()) AS terminado
      FROM public.matches m JOIN epocas e ON e.id=m.season_id
      WHERE m.competition_id=p_competition_id
    ), pontos AS (
      SELECT j.id AS match_id,j.season_id,j.jornada_id,ps.user_id,ps.points,ps.exact_score
      FROM jogos j JOIN public.prediction_scores ps ON ps.match_id=j.id AND ps.points IS NOT NULL
      JOIN membros p ON p.id=ps.user_id WHERE j.terminado
    ), concluidas AS (
      SELECT j.id,j.numero,j.nome
      FROM public.jornadas j JOIN jogos m ON m.jornada_id=j.id AND m.season_id=j.season_id
      WHERE j.competition_id=p_competition_id AND j.season_id=p_season_id
      GROUP BY j.id,j.numero,j.nome HAVING bool_and(m.terminado)
    ), totais_jornada AS (
      SELECT j.id,j.numero,j.nome,p.id AS user_id,
        coalesce(sum(pt.points),0)::bigint AS pontos,
        count(pt.match_id) AS pontuados,
        count(pt.match_id) FILTER(WHERE pt.exact_score IS TRUE) AS exatos
      FROM concluidas j CROSS JOIN membros p
      LEFT JOIN pontos pt ON pt.jornada_id=j.id AND pt.season_id=p_season_id AND pt.user_id=p.id
      GROUP BY j.id,j.numero,j.nome,p.id
    ), lugares_jornada AS (
      SELECT t.*,rank() OVER(PARTITION BY t.id ORDER BY t.pontos DESC,t.exatos DESC) AS lugar
      FROM totais_jornada t
    ), vencedores AS (
      SELECT t.*,count(*) OVER(PARTITION BY t.id) AS vencedores
      FROM lugares_jornada t WHERE t.lugar=1
    ), acumulados AS (
      SELECT t.*,
        sum(t.pontos) OVER(PARTITION BY t.user_id ORDER BY t.numero,t.id ROWS UNBOUNDED PRECEDING) AS acumulado,
        sum(t.exatos) OVER(PARTITION BY t.user_id ORDER BY t.numero,t.id ROWS UNBOUNDED PRECEDING) AS exatos_acum,
        sum(t.pontuados) OVER(PARTITION BY t.user_id ORDER BY t.numero,t.id ROWS UNBOUNDED PRECEDING) AS pontuados_acum
      FROM totais_jornada t
    ), posicoes_acum AS (
      SELECT a.*,rank() OVER(PARTITION BY a.id ORDER BY a.acumulado DESC,a.exatos_acum DESC) AS lugar
      FROM acumulados a
    ), sequencia AS (
      SELECT j.id,j.kickoff,coalesce(pt.points,0)>0 AS acerto,
        sum(CASE WHEN coalesce(pt.points,0)>0 THEN 0 ELSE 1 END) OVER(ORDER BY j.kickoff,j.id ROWS UNBOUNDED PRECEDING) AS bloco
      FROM jogos j LEFT JOIN pontos pt ON pt.match_id=j.id AND pt.user_id=v_alvo
      WHERE j.season_id=p_season_id AND j.terminado
    ), series AS (
      SELECT count(*) AS n FROM sequencia WHERE acerto GROUP BY bloco
    ), totais_epoca AS (
      SELECT e.id AS season_id,p.id AS user_id,coalesce(sum(pt.points),0)::bigint AS pontos,
        count(pt.match_id) AS pontuados,count(pt.match_id) FILTER(WHERE pt.exact_score IS TRUE) AS exatos,
        count(pt.match_id) FILTER(WHERE pt.points>0) AS acertos
      FROM epocas e CROSS JOIN membros p
      LEFT JOIN pontos pt ON pt.season_id=e.id AND pt.user_id=p.id
      GROUP BY e.id,p.id
    ), ranking AS (
      SELECT t.*,rank() OVER(PARTITION BY t.season_id ORDER BY t.pontos DESC,t.exatos DESC) AS lugar
      FROM totais_epoca t WHERE t.pontuados>0
    ), rival AS (
      SELECT t.user_id AS id,p.nome,t.pontos,eu.pontos AS pontos_alvo
      FROM totais_epoca t JOIN membros p ON p.id=t.user_id
      JOIN totais_epoca eu ON eu.season_id=t.season_id AND eu.user_id=v_alvo AND eu.pontuados>0
      WHERE t.season_id=p_season_id AND t.user_id<>v_alvo AND t.pontuados>0
      ORDER BY abs(t.pontos-eu.pontos),abs(t.exatos-eu.exatos),p.nome,t.user_id LIMIT 1
    ), confrontos AS (
      SELECT a.id,a.numero,a.nome,a.pontos AS pontos,b.pontos AS pontos_rival
      FROM totais_jornada a JOIN rival r ON true
      JOIN totais_jornada b ON b.id=a.id AND b.user_id=r.id
      WHERE a.user_id=v_alvo AND a.pontuados>0 AND b.pontuados>0
    ), arquivo AS (
      -- O arquivo só é ligado por UUID. Nunca fazer correspondência por nome.
      SELECT ss.season_id,ss.user_id,ss.total_points AS pontos,ss.games_played AS pontuados,
        ss.exact_scores AS exatos,ss.correct_trends AS tendencias,
        rank() OVER(PARTITION BY ss.season_id ORDER BY ss.total_points DESC,ss.exact_scores DESC) AS lugar
      FROM public.season_standings ss JOIN epocas e ON e.id=ss.season_id
      WHERE e.status='completed' AND NOT e.is_test AND ss.games_played>0
    ), carreira AS (
      SELECT e.id,e.name,e.status,e.created_at,e.start_date,
        CASE WHEN ar.user_id IS NOT NULL THEN 'arquivo' WHEN EXISTS(SELECT 1 FROM jogos j WHERE j.season_id=e.id AND j.terminado) THEN 'jogos' ELSE 'sem-dados' END AS fonte,
        CASE WHEN ar.user_id IS NOT NULL THEN ar.pontos WHEN EXISTS(SELECT 1 FROM jogos j WHERE j.season_id=e.id AND j.terminado) THEN t.pontos END AS pontos,
        CASE WHEN ar.user_id IS NOT NULL THEN ar.exatos WHEN EXISTS(SELECT 1 FROM jogos j WHERE j.season_id=e.id AND j.terminado) THEN t.exatos END AS exatos,
        CASE WHEN ar.user_id IS NOT NULL THEN ar.pontuados WHEN EXISTS(SELECT 1 FROM jogos j WHERE j.season_id=e.id AND j.terminado) THEN t.pontuados END AS pontuados,
        coalesce(ar.lugar,r.lugar) AS lugar,
        (ar.user_id IS NOT NULL AND ar.lugar=1 AND ar.pontos>0) AS titulo,
        EXISTS(SELECT 1 FROM public.hall_of_fame h WHERE h.season_id=e.id) AND ar.user_id IS NULL AS legado
      FROM epocas e LEFT JOIN totais_epoca t ON t.season_id=e.id AND t.user_id=v_alvo
      LEFT JOIN ranking r ON r.season_id=e.id AND r.user_id=v_alvo
      LEFT JOIN arquivo ar ON ar.season_id=e.id AND ar.user_id=v_alvo
      WHERE NOT e.is_test
    )
    SELECT jsonb_build_object(
      'versao',1,'competicaoId',p_competition_id,'utilizadorId',v_user,'jogadorId',v_alvo,'epocaId',p_season_id,
      'foto',(SELECT a.imagem FROM predict_profiles.avatars a WHERE a.competition_id=p_competition_id AND a.user_id=v_alvo),
      'recordes',jsonb_build_object(
        'sequenciaAcertos',coalesce((SELECT max(n) FROM series),0),
        'melhorPosicao',(SELECT min(lugar) FROM posicoes_acum WHERE user_id=v_alvo AND pontuados_acum>0)),
      'posicaoHistorica',(SELECT lugar FROM carreira WHERE id=p_season_id),
      'jornadasCampeao',CASE WHEN v_teste THEN '[]'::jsonb ELSE coalesce((
        SELECT jsonb_agg(jsonb_build_object('id',id,'nome',nome,'numero',numero,'pontos',pontos,'exatos',exatos,'partilhada',vencedores>1) ORDER BY numero,id)
        FROM vencedores WHERE user_id=v_alvo),'[]'::jsonb) END,
      'rival',(SELECT jsonb_build_object('id',r.id,'nome',r.nome,'pontos',r.pontos,'pontosJogador',r.pontos_alvo,
        'vitorias',(SELECT count(*) FROM confrontos WHERE pontos>pontos_rival),
        'empates',(SELECT count(*) FROM confrontos WHERE pontos=pontos_rival),
        'derrotas',(SELECT count(*) FROM confrontos WHERE pontos<pontos_rival),
        'jornadas',coalesce((SELECT jsonb_agg(jsonb_build_object('id',c.id,'nome',c.nome,'numero',c.numero,'pontos',c.pontos,'pontosRival',c.pontos_rival) ORDER BY c.numero,c.id) FROM confrontos c),'[]'::jsonb))
        FROM rival r),
      'carreira',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'nome',name,'estado',status,'fonte',fonte,'pontos',pontos,'exatos',exatos,'pontuados',pontuados,'posicao',lugar,'titulo',titulo,'legado',legado) ORDER BY start_date DESC NULLS LAST,created_at DESC,id) FROM carreira),'[]'::jsonb),
      'titulos',coalesce((SELECT count(*) FROM carreira WHERE titulo),0)
    )
  );
END
$$;
REVOKE ALL ON FUNCTION predict_profiles.obter(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION predict_profiles.obter(uuid,uuid,uuid) TO authenticated;

-- Funções públicas são invoker; os corpos privilegiados ficam fora do schema exposto.
CREATE FUNCTION public.obter_perfil_completo(p_competition_id uuid,p_jogador_id uuid,p_season_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=''
AS $$ SELECT predict_profiles.obter(p_competition_id,p_jogador_id,p_season_id) $$;
CREATE FUNCTION public.guardar_fotografia_perfil(p_competition_id uuid,p_imagem text)
RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path=''
AS $$ SELECT predict_profiles.guardar(p_competition_id,p_imagem) $$;
REVOKE ALL ON FUNCTION public.obter_perfil_completo(uuid,uuid,uuid),public.guardar_fotografia_perfil(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.obter_perfil_completo(uuid,uuid,uuid),public.guardar_fotografia_perfil(uuid,text) TO authenticated;
COMMENT ON FUNCTION public.obter_perfil_completo(uuid,uuid,uuid) IS 'Estatísticas de jogos terminados, troféus, recordes, rivalidade e carreira. Apenas membros aprovados da mesma competição.';
COMMENT ON FUNCTION public.guardar_fotografia_perfil(uuid,text) IS 'Guarda/substitui/remover apenas a fotografia JPEG do próprio utilizador na competição.';
