import { test } from 'node:test';
import assert from 'node:assert/strict';
import { schema, readTable, selectYear } from '../scripts/curriculum/extract.mjs';
const row=(id,fields)=>({id,fields});
function fixture(){
 const t=Object.fromEntries(Object.keys(schema).map(n=>[n,[]]));
 t.Subjects=[row('s',{})];t.Grades=[row('g',{})];
 t['Curriculum Plans']=[row('p',{Subject:['s'],'Grade(s)':['g']})];
 t['Lesson Plan Editions']=[row('e',{'Next Publication Status':'Primary','Publication Year(s)':['2027-28'],'Scheduling Method':'Use all','Curriculum Plan':['p']}),row('old',{'Next Publication Status':'Retired','Publication Year(s)':['2026-27']})];
 t['Resource Assignments']=[row('a',{'Lesson Plan Edition':['e'],Resource:['b']}),row('a-old',{'Lesson Plan Edition':['old'],Resource:['b-old']})];
 t['MA Library']=[row('b',{Image:[{id:'att'}]}),row('b-old',{})];
 t.Scheduling=[row('sc',{'Lesson Plan Editions':['e','old']})];
 return t;
}
test('scope follows edition identity rather than title',()=>{
 const {selected,report}=selectYear(fixture(),'2027-28');
 assert.equal(report.valid,true);assert.equal(selected['MA Library'].length,1);assert.equal(selected.Scheduling.length,1);assert.equal(report.methods['Use all'],1);
});
test('broken links block validation; missing cover is warning',()=>{
 const t=fixture();t['MA Library'][0].fields={};assert.equal(selectYear(t,'2027-28').report.warnings.bookMissingImage,1);
 t['Resource Assignments'][0].fields.Resource=['bad'];assert.equal(selectYear(t,'2027-28').report.valid,false);
});
test('stable field IDs and duplicate prevention',async()=>{
 const cfg=schema.Subjects;let calls=0;
 const fetcher=async(url)=>{assert.equal(url.searchParams.get('returnFieldsByFieldId'),'true');assert.deepEqual(url.searchParams.getAll('fields[]'),cfg.fields.map(f=>f.id));calls++;return {ok:true,json:async()=>({records:[{id:'rec00000000000001',fields:{[cfg.fields[0].id]:'Test'}}],...(calls===1?{offset:'next'}:{})})}};
 await assert.rejects(readTable('Subjects','fake',fetcher,async()=>{}),/duplicate/);
});
