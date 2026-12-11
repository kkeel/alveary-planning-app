import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compareCatalogRows} from '../scripts/curriculum/compare-catalog.mjs';
const row=(id,title,extra={})=>({release_id:'year-a',id,title,...extra});
const compare=(existing,candidate)=>compareCatalogRows({existing,candidate,releaseId:'year-a',keys:['id'],fields:['title']});
test('upsert comparison preserves identity and flags missing without deleting',()=>{
 const result=compare([row('a','old',{app_sort:'keep'}),row('b','same'),row('c','removed')],[row('a','new'),row('b','same'),row('d','new')]);
 assert.deepEqual(result.counts,{insert:1,update:1,unchanged:1,missing:1});
 assert.deepEqual(result.update,[{row:row('a','new'),changed:['title']}]);
 assert.deepEqual(result.missing,[{id:'c'}]);
});
test('cross-year and duplicate identities rejected',()=>{
 assert.throws(()=>compare([],[row('a','x',{release_id:'year-b'})]),/Cross-release/);
 assert.throws(()=>compare([row('a','x'),row('a','y')],[]),/Duplicate/);
});
test('omitted source value cannot erase an existing field, explicit null can',()=>{
 assert.throws(()=>compare([row('a','x')],[{release_id:'year-a',id:'a'}]),/field missing/);
 assert.equal(compare([row('a','x')],[row('a',null)]).update.length,1);
});
test('composite keys preserve separate topic relationships',()=>{
 const existing=[{release_id:'year-a',parent:'a',child:'b',order:1},{release_id:'year-a',parent:'c',child:'b',order:2}];
 const r=compareCatalogRows({existing,candidate:existing.slice(1),releaseId:'year-a',keys:['parent','child'],fields:['order']});
 assert.deepEqual(r.missing,[{parent:'a',child:'b'}]);assert.equal(r.counts.unchanged,1);
});
