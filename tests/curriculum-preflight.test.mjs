import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateEditions, readEditions, TARGET_YEAR } from '../scripts/curriculum/preflight.mjs';
const edition = (id, method='Use all', years=[TARGET_YEAR], status='Primary') => ({id,fields:{'Publication Year(s)':years,'Next Publication Status':status,'Scheduling Method':method}});
test('explicit methods and overlapping publication years',()=>{
 const r=validateEditions([edition('a'),edition('b','Choose one',[TARGET_YEAR,'2026-27']),edition('c','From topics'),edition('d','', ['2026-27'],'Reserved')],TARGET_YEAR);
 assert.equal(r.valid,true);assert.equal(r.selected,3);assert.deepEqual(r.methods,{'Use all':1,'Choose one':1,'From topics':1});
});
test('wrong year, missing method, duplicate and empty selection fail closed',()=>{
 for(const records of [[edition('a','Use all',['2028-29'])],[edition('a','')],[edition('a'),edition('a')],[]]) assert.equal(validateEditions(records,TARGET_YEAR).valid,false);
 assert.throws(()=>validateEditions([edition('a')],'2028-29'));
});
test('pagination and field allowlist',async()=>{
 let calls=0;
 const records=await readEditions('fake',async(url,options)=>{
   assert.deepEqual(url.searchParams.getAll('fields[]'),['Publication Year(s)','Next Publication Status','Scheduling Method']);
   assert.equal(options.redirect,'error');calls++;
   return {ok:true,json:async()=>calls===1?{records:[edition('a')],offset:'next'}:{records:[edition('b')]}};
 });
 assert.equal(calls,2);assert.equal(records.length,2);
});
test('HTTP failure does not produce partial success',async()=>{
 await assert.rejects(readEditions('fake',async()=>({ok:false,status:403})),/HTTP 403/);
});
