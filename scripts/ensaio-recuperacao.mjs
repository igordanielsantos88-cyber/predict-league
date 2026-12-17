import {ensaiarRestauro} from './isolado/restauro21.mjs'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const {PGlite}=await import(pathToFileURL(resolve(process.env.PL_PGLITE_MODULE)).href)
const db=new PGlite()
const ler=p=>readFileSync('supabase/recovery/'+p,'utf8')
try{
await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
CREATE SCHEMA auth;
CREATE TABLE auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
GRANT USAGE ON SCHEMA public,auth TO anon,authenticated,service_role;
SET pl.isolated='pglite';`)
await db.exec(ler('core.sql'))
const {rows:[counts]}=await db.query(`select
 count(*) filter(where relkind='r')::int tabelas,
 count(*) filter(where relkind='v')::int vistas,
 count(*) filter(where relrowsecurity)::int rls,
 (select count(*)::int from pg_proc where pronamespace in ('public'::regnamespace,'predict_competicao'::regnamespace)) funcoes,
 (select count(*)::int from pg_trigger where not tgisinternal) triggers,
 (select count(*)::int from pg_policies where schemaname in ('public','predict_competicao')) politicas
 from pg_class where relnamespace in ('public'::regnamespace,'predict_competicao'::regnamespace)`)
console.log(counts)
assert.deepEqual(counts,{tabelas:24,vistas:7,rls:24,funcoes:87,triggers:16,politicas:22})
await db.exec(ler('../migrations/20261213193000_idade_revisao.sql'))
await db.exec(ler('ensaio.sql'))
await db.exec(readFileSync('scripts/isolado/perfil-c.sql','utf8'))
await ensaiarRestauro(db,PGlite,readFileSync('scripts/isolado/versao-c.sql','utf8'))
console.log('OK: reconstrução e contratos locais')
}catch(e){console.error(e.message,e.where,e.detail,e.position,ler('core.sql').slice(+e.position-70,+e.position+80));process.exitCode=1}
finally{await db.close()}

