begin;
create or replace function public.pl_nome_proprio_c(p_nome text)
returns text language plpgsql security definer set search_path = '' as $$
declare novo text := btrim(p_nome);
begin
 if auth.uid() is null or novo is null or char_length(novo) not between 2 and 32 or novo ~ '[[:cntrl:]<>]' then
 raise exception 'Nome inválido';
 end if;
 update public.profiles set display_name=novo where id=auth.uid() and approval_status='approved';
 if not found then raise exception 'Perfil indisponível'; end if;
 return novo;
end;
$$;
revoke all on function public.pl_nome_proprio_c(text) from public, anon;
grant execute on function public.pl_nome_proprio_c(text) to authenticated;
commit;
