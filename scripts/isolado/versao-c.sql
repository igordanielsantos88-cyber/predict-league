begin;
do $$
declare
 u uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); c uuid:=gen_random_uuid();
 s uuid:=gen_random_uuid(); j uuid:=gen_random_uuid(); m uuid:=gen_random_uuid();
begin
 if current_setting('pl.isolated',true) is distinct from 'pglite' or exists(select from profiles) then raise exception 'Exige PGlite vazio'; end if;
 insert into auth.users values(u,'a@example.invalid','{}'),(v,'b@example.invalid','{"display_name":"Rival"}');
 insert into competitions(id,name) values(c,'Privada');
 insert into seasons(id,competition_id,name,status) values(s,c,'Local','active');
 insert into jornadas(id,competition_id,numero,season_id) values(j,c,10,s);
 insert into matches(id,competition_id,season_id,jornada_id,home_team,away_team,kickoff) values(m,c,s,j,'Casa','Fora',now()+interval '1 day');
 perform set_config('request.jwt.claim.sub',u::text,true);
 set local role authenticated;
 begin
  perform pl_nome_proprio_c('Indevido');
  raise exception 'Conta pendente aceite';
 exception when raise_exception then if sqlerrm<>'Perfil indisponível' then raise; end if; end;
 reset role;
 update profiles set approval_status='approved',role='participant';
 insert into competition_members(competition_id,user_id) values(c,u),(c,v);
 set local role authenticated;
 if (select jogador from obter_classificacao(c) where user_id=u) is distinct from 'Jogador' then raise exception 'Fallback'; end if;
 insert into predictions(match_id,user_id,home_goals,away_goals) values(m,u,2,1);
 perform set_config('request.jwt.claim.sub',v::text,true);
 if exists(select from predictions where match_id=m) then raise exception 'Fuga antes do prazo'; end if;
 insert into predictions(match_id,user_id,home_goals,away_goals) values(m,v,3,1);
 reset role;
 update matches set kickoff=now()-interval '2 hours' where id=m;
 update matches set status='finished',home_score=2,away_score=1 where id=m;
 perform set_config('request.jwt.claim.sub',u::text,true);
 set local role authenticated;
 perform pl_nome_proprio_c('Igor');
 if not exists(select from obter_classificacao(c) where user_id=u and jogador='Igor' and pontos=3)
 or not exists(select from obter_classificacao(c) where user_id=v and jogador='Rival' and pontos=1)
 or (select count(*) from predictions where match_id=m)<>2
 or (select name from competitions where id=c) is distinct from 'Privada'
 then raise exception 'Perfil, leitura ou pontuação'; end if;
 if (obter_duelo(c,v,s)#>>'{jogadores,0,nome}') is distinct from 'Igor' then raise exception 'Duelo';end if;
 reset role;
 update seasons set status='completed' where id=s;
 set local role authenticated;
 if (obter_duelo(c,v,s)#>>'{jogadores,0,pontos}')::int is distinct from 3
 or (obter_estatisticas_avancadas(c,s)#>>'{epoca,id}')::uuid is distinct from s
 or not exists(select from seasons where id=s and not is_test and status='completed')
 or not exists(select from jornadas where id=j and numero=10)
 then raise exception 'Arquivo';end if;
 reset role;
 if has_function_privilege('anon','public.pl_nome_proprio_c(text)','EXECUTE') then raise exception 'Anónimo'; end if;
end $$;
rollback;
