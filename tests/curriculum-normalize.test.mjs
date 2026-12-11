import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeCatalog} from '../scripts/curriculum/normalize.mjs';
import {compareCatalogRows} from '../scripts/curriculum/compare-catalog.mjs';
const row=(id,fields)=>({id,fields});
const fixture=()=>({
 Subjects:[row('s',{Subjects:'Math','Subject Sort':7})],Grades:[row('g',{Grades:7,'Grade Level Title':'Grade 7','Suggested Morning Lesson Time':300})],
 'Curriculum Plans':[row('p',{'Plan Type':'Single-Topic Course','Display Title':'Denison Math','Plan Sort':'701','Subject':['s'],'Grade(s)':['g'],'Rotation(s)':['R4']})],
 'Lesson Plan Editions':[row('e',{'Curriculum Plan':['p'],'Edition Display Title':'Denison Math','Scheduling Method':'Use all'})],
 Scheduling:[row('r',{'Lesson Plan Editions':['e','other'],'Schedule Info':'2 times/week 30 min *','WK':2,'MIN':30,'*/_':'*'})],
 'MA Library':[row('b',{'Resource Title':'Book','Is Member ONLY':true,'Link 1 URL':'https://example.org/book','Link 2 URL':'http://example.org/book'})],
 'Resource Assignments':[row('a',{'Lesson Plan Edition':['e'],'Resource':['b'],'Assigned T1':'Full Term','Term 1':'Book (Full Term)'})],
 'Planning Choice Groups':[], 'Planning Choice Tags':[]
});
test('normalization preserves authored methods, term values and protected flag',()=>{
 const {rows,warnings}=normalizeCatalog(fixture(),'year-id','2027-28');
 assert.equal(rows.catalog_editions[0].scheduling_method,'Use all');
 assert.equal(rows.catalog_editions[0].app_presentation_sort,'70G07P30-701');
 assert.equal(rows.catalog_resource_assignments[0].term_1_usage,'Full Term');
 assert.equal(rows.catalog_resources[0].member_only,true);
 assert.equal(rows.catalog_resource_links.length,1);
 assert.equal(warnings.nonHttpsOrInvalidResourceLink,1);
 assert.equal(rows.catalog_edition_schedule_recommendations.length,1);
});
test('reject invalid method or year',()=>{
 const f=fixture(); f['Lesson Plan Editions'][0].fields['Scheduling Method']='Guess';
 assert.throws(()=>normalizeCatalog(f,'year-id','2027-28'),/Invalid scheduling method/);
 assert.throws(()=>normalizeCatalog(f,'year-id','2028-29'),/Unsupported/);
});
test('numeric link position is stable in comparison',()=>{
 const r={release_id:'year-id',source_resource_id:'b',link_position:1,link_url:'https://example.org'};
 assert.equal(compareCatalogRows({existing:[r],candidate:[r],releaseId:'year-id',keys:['source_resource_id','link_position'],fields:['link_url']}).counts.unchanged,1);
});

test('preserve preparation and private discount fields and authored assignment ordering',()=>{
 const f=fixture();
 Object.assign(f['MA Library'][0].fields,{'SAVE':true,'PRINT':true,'DISCOUNT:':'Member offer','with code':'synthetic-test-code'});
 Object.assign(f['Resource Assignments'][0].fields,{'Grade Level Tag':'Grade 7','Term Sort':2});
 const {rows}=normalizeCatalog(f,'year-id','2027-28');
 const b=rows.catalog_resources[0],a=rows.catalog_resource_assignments[0];
 assert.equal(b.save_for_preparation,true);assert.equal(b.print_for_preparation,true);
 assert.equal(b.discount_note,'Member offer');assert.equal(b.discount_code,'synthetic-test-code');
 assert.equal(a.grade_level_tag,'Grade 7');assert.equal(a.term_sort,2);
});
