import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TABLES,buildRefreshSql,YEAR,RELEASE} from '../scripts/curriculum/refresh-sql.mjs';
function fixture(){
 const rows={};
 for(const [table,keyFields,fields] of TABLES){
   const row={release_id:RELEASE};
   for(const col of (keyFields+' '+fields).trim().split(/\s+/)){
     row[col]=col==='school_year'?YEAR:col==='publication_role'?'Primary':col==='title'?"Robert'); drop table public.students; --":'example';
   }
   rows[table]=[row];
 }
 return {rows};
}
test('default dry run uses transaction and rollback, scoped to existing draft catalog',()=>{
 const sql=buildRefreshSql(fixture(),{expectedRevision:1});
 assert.match(sql,/^begin;/);
 assert.match(sql,/lifecycle='draft' and revision=1/);
 assert.match(sql,/status='active'/);
 assert.match(sql,/pg_advisory_xact_lock/);
 assert.match(sql,/rollback;\n$/);
 assert.doesNotMatch(sql,/drop table public.students/);
 assert.doesNotMatch(sql,/delete from public.catalog_plans /);
 assert.match(sql,/set catalog_active=false/);
 assert.match(sql,/delete from public.catalog_edition_topics/);
 assert.match(sql,/insert into public.catalog_refresh_runs/);
});
test('explicit refresh commits and rejects cross-year input',()=>{
 assert.match(buildRefreshSql(fixture(),{expectedRevision:2,commit:true}),/commit;\n$/);
 assert.throws(()=>buildRefreshSql(fixture(),{expectedRevision:1,year:'2028-29'}),/Invalid refresh target/);
 const f=fixture(); f.rows.catalog_editions[0].release_id='other';
 assert.throws(()=>buildRefreshSql(f,{expectedRevision:1}),/cross-year/);
});
test('reject empty required source and unknown tables',()=>{
 const f=fixture(); f.rows.catalog_editions=[];
 assert.throws(()=>buildRefreshSql(f,{expectedRevision:1}),/Empty required table/);
 const g=fixture();g.rows.students=[];
 assert.throws(()=>buildRefreshSql(g,{expectedRevision:1}),/Unexpected table/);
});
