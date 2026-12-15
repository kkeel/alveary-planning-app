import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {
 sharedCourseArrangement,sharedTopicArrangementOverride,
 sharedTopicArrangement,sharedArrangementSummary,courseArrangement,
 effectiveArrangement,arrangementRollup,topicArrangementOverride
} from "../app/components/arrangement-inheritance.mjs";

test("Course arrangement is inherited without per-student duplication",()=>{
 const shared=[{courseId:"history",topicId:null,arrangement:"Combined"}];
 assert.equal(courseArrangement([],"history","Troy",shared),"Combined");
 assert.equal(effectiveArrangement([],"history","Troy","us",shared),"Combined");
 assert.equal(effectiveArrangement([],"history","AJ","world",shared),"Combined");
 assert.equal(courseArrangement([],"other","AJ",shared),"Later");
 shared[0].arrangement="Separate";
 assert.equal(effectiveArrangement([],"history","AJ","world",shared),"Separate");
});

test("Topic overrides course default before student course choice",()=>{
 const shared=[{courseId:"history",topicId:null,arrangement:"Combined"},
  {courseId:"history",topicId:"us",arrangement:"Later"}];
 const students=[{courseId:"history",studentId:"AJ",topicId:null,arrangement:"Separate"}];
 assert.equal(effectiveArrangement(students,"history","AJ","us",shared),"Separate",
   "old Later topic selection inherits the student's course arrangement");
 assert.equal(effectiveArrangement(students,"history","AJ","world",shared),"Separate");
 assert.equal(effectiveArrangement(students,"history","Troy","us",shared),"Combined",
   "old Later topic selection also inherits the shared course arrangement");
 assert.equal(effectiveArrangement(students,"history","Troy","world",shared),"Combined");
 assert.equal(sharedTopicArrangementOverride(shared,"history","us"),"inherit");
 assert.equal(sharedTopicArrangement(shared,"history","world"),"Combined");
});

test("Student topic wins without changing shared defaults or other students",()=>{
 const shared=[{courseId:"history",topicId:null,arrangement:"Separate"},
  {courseId:"history",topicId:"us",arrangement:"Combined"}];
 const students=[{courseId:"history",studentId:"AJ",topicId:"us",arrangement:"Separate"}];
 assert.equal(effectiveArrangement(students,"history","AJ","us",shared),"Separate");
 assert.equal(effectiveArrangement(students,"history","Hannah","us",shared),"Combined");
 assert.equal(sharedTopicArrangement(shared,"history","us"),"Combined");
 assert.equal(arrangementRollup(["Combined","Separate"]),"Varied");
 assert.equal(sharedArrangementSummary(shared,"history",["world","us"]),"Varied");
});

test("Single-topic course arrangements stay independent from reused topic editions",()=>{
 const shared=[
  {courseId:"history7",topicId:"ancient",arrangement:"Combined"},
  {courseId:"history9",topicId:"ancient",arrangement:"Separate"},
 ];
 assert.equal(effectiveArrangement([],"history7","Hannah","ancient",shared),"Combined");
 assert.equal(effectiveArrangement([],"history9","AJ","ancient",shared),"Separate");
});

test("Controls delegate inheritance and scoped writes to the tested transition helpers",()=>{
 const studentControl=readFileSync(new URL("../app/components/StudentArrangementControl.tsx",import.meta.url),"utf8");
 assert.match(studentControl,/studentArrangementToggle\(plan.assignmentArrangements,plan.sharedArrangements/);
 const sharedControl=readFileSync(new URL("../app/components/SharedArrangementEditor.tsx",import.meta.url),"utf8");
 assert.match(sharedControl,/plan.setArrangementScope\(courseId,topicId,value,keepShared,crossCourse\)/);
});
test("Legacy Decide Later is an unset, not an override that blocks later decisions",()=>{
 const shared=[{courseId:"history",topicId:null,arrangement:"Later"},
   {courseId:"history",topicId:"us",arrangement:"Later"}];
 assert.equal(sharedCourseArrangement(shared,"history"),null);
 assert.equal(sharedTopicArrangementOverride(shared,"history","us"),"inherit");
 assert.equal(courseArrangement([],"history","AJ",shared),"Later",
   "the old fallback remains for internal consumers without adding a selection");
 shared[0].arrangement="Combined";
 assert.equal(effectiveArrangement([],"history","AJ","us",shared),"Combined");
 const students=[{courseId:"history",topicId:"us",studentId:"AJ",arrangement:"Later"}];
 assert.equal(topicArrangementOverride(students,"history","AJ","us"),"inherit");
 assert.equal(effectiveArrangement(students,"history","AJ","us",shared),"Combined");
});

import {normalizedArrangement,effectiveArrangementSummary,previewArrangementScope,studentArrangementToggle} from "../app/components/arrangement-inheritance.mjs";
test("Unset and legacy Later display as Separate without changing stored records",()=>{
 assert.equal(normalizedArrangement(null),"Separate");
 assert.equal(effectiveArrangementSummary(["Later","Separate"]),"Separate");
 assert.equal(effectiveArrangementSummary(["Combined","Later"]),"Varied");
 assert.equal(effectiveArrangementSummary(["Both"]),"Varied");
});
test("Student toggling restores inheritance when the next value matches the parent",()=>{
 const shared=[{courseId:"art",topicId:null,arrangement:"Combined"}];
 assert.equal(studentArrangementToggle([],shared,"art","Hannah","drawing"),"Separate");
 const records=[{courseId:"art",studentId:"Hannah",topicId:"drawing",arrangement:"Separate"}];
 assert.equal(studentArrangementToggle(records,shared,"art","Hannah","drawing"),null);
 assert.equal(studentArrangementToggle([],[],"art","Hannah",null),"Combined");
});
test("Topic set-all resolves mixed students without changing course defaults or sibling topics",()=>{
 const shared=[{courseId:"art",topicId:null,arrangement:"Combined"},{courseId:"art",topicId:"music",arrangement:"Separate"}];
 const records=[{courseId:"art",studentId:"Hannah",topicId:null,arrangement:"Separate"},{courseId:"art",studentId:"AJ",topicId:"drawing",arrangement:"Separate"}];
 const result=previewArrangementScope(records,shared,"art","drawing","Combined");
 for(const student of ["AJ","Hannah"])assert.equal(effectiveArrangement(result.assignmentArrangements,"art",student,"drawing",result.sharedArrangements),"Combined");
 assert.equal(effectiveArrangement(result.assignmentArrangements,"art","Hannah",null,result.sharedArrangements),"Separate");
 assert.equal(sharedTopicArrangement(result.sharedArrangements,"art","music"),"Separate");
 assert.equal(records.length,2);
});
test("Course set-all clears only that course's descendant overrides",()=>{
 const shared=[{courseId:"art",topicId:null,arrangement:"Combined"},{courseId:"other",topicId:null,arrangement:"Combined"}];
 const records=[{courseId:"art",studentId:"AJ",topicId:"drawing",arrangement:"Combined"},{courseId:"other",studentId:"AJ",topicId:"drawing",arrangement:"Separate"}];
 const result=previewArrangementScope(records,shared,"art",null,"Separate");
 assert.deepEqual(result.assignmentArrangements,[records[1]]);
 assert.deepEqual(result.sharedArrangements,[shared[1]]);
 assert.equal(normalizedArrangement(effectiveArrangement(result.assignmentArrangements,"art","AJ","drawing",result.sharedArrangements)),"Separate");
});

test("Scoped arrangement saving uses authenticated endpoint and one database transaction",()=>{
 const api=readFileSync(new URL("../supabase/functions/demo-course-planning/index.ts",import.meta.url),"utf8");
 const sql=readFileSync(new URL("../supabase/migrations/20261212232939_atomic_arrangement_scope_identity_compatibility.sql",import.meta.url),"utf8");
 const context=readFileSync(new URL("../app/components/DemoPlanContext.tsx",import.meta.url),"utf8");
 assert.match(api,/admin\.rpc\("demo_plan_arrangement_scope"/);
 assert.match(api,/p_auth_user_id: caller\.user\.id, p_member_id: memberId/);
 assert.match(sql,/plan_kind='demo'/);
 assert.match(sql,/role='family_owner' and m.status='active'/);
 assert.match(sql,/for update/);
 assert.match(sql,/from public,anon,authenticated/);
 assert.match(sql,/custom_course_id/);
 assert.match(context,/mutate\("set_arrangement_scope"/);
 assert.match(context,/previewSharedArrangementScope\(current\.assignmentArrangements,current\.sharedArrangements,current\.courses/);
});

import {sharedArrangementTargets,previewSharedArrangementScope} from "../app/components/arrangement-inheritance.mjs";
test("Shared topic set-all follows exact edition across parents, not same title or excluded topic",()=>{
 const topic=(topicId,topicEditionId,included=true)=>({topicId,topicEditionId,included});
 const courses=[{courseId:"art7",topics:[topic("picture","p1"),topic("music","m1")]},{courseId:"art9",topics:[topic("picture","p1"),topic("music","m2")]},{courseId:"other",topics:[topic("picture","p2")]},{courseId:"excluded",topics:[topic("picture","p1",false)]}];
 assert.deepEqual(sharedArrangementTargets(courses,"art7","picture"),[{courseId:"art7",topicId:"picture"},{courseId:"art9",topicId:"picture"}]);
 const result=previewSharedArrangementScope([],[],courses,"art7","picture","Combined");
 assert.equal(effectiveArrangement(result.assignmentArrangements,"art9","AJ","picture",result.sharedArrangements),"Combined");
 assert.equal(normalizedArrangement(effectiveArrangement(result.assignmentArrangements,"art9","AJ","music",result.sharedArrangements)),"Separate");
 assert.equal(normalizedArrangement(effectiveArrangement(result.assignmentArrangements,"other","AJ","picture",result.sharedArrangements)),"Separate");
 const reset=previewSharedArrangementScope(result.assignmentArrangements,result.sharedArrangements,courses,"art9","picture","Separate");
 assert.deepEqual(reset.sharedArrangements,[]);
 assert.deepEqual(sharedArrangementTargets(courses,"art7",null),[{courseId:"art7",topicId:null}]);
});

test("Course actions are local and explicitly combined topics survive unless member opts out",()=>{
 const courses=[{courseId:"a",topics:[{topicId:"p",topicEditionId:"same",included:true}]},{courseId:"b",topics:[{topicId:"p",topicEditionId:"same",included:true}]}];
 const local=previewSharedArrangementScope([],[],courses,"a",null,"Combined");
 assert.equal(local.sharedArrangements.length,1);
 const group=previewSharedArrangementScope(local.assignmentArrangements,local.sharedArrangements,courses,"a","p","Combined");
 assert.equal(group.sharedArrangements.filter(x=>x.crossCourse).length,2);
 const keep=previewSharedArrangementScope([],group.sharedArrangements,courses,"a",null,"Separate",true);
 assert.equal(keep.sharedArrangements.filter(x=>x.crossCourse).length,2);
 const change=previewSharedArrangementScope([],group.sharedArrangements,courses,"a",null,"Separate",false);
 assert.equal(change.sharedArrangements.filter(x=>x.crossCourse).length,1);
 assert.equal(change.sharedArrangements[0].courseId,"b");
});

import {arrangementRollupTargets,teachingGroupKey} from "../app/components/arrangement-inheritance.mjs";
test("Independent inherited course arrangements never contribute to each other's topic rollup",()=>{
 const courses=[{courseId:"a",topics:[{topicId:"p",topicEditionId:"same",included:true}]},{courseId:"b",topics:[{topicId:"p",topicEditionId:"same",included:true}]}];
 for(const a of ["Combined","Separate"])for(const b of ["Combined","Separate"]){
  const shared=[{courseId:"a",topicId:null,arrangement:a},{courseId:"b",topicId:null,arrangement:b}];
  assert.deepEqual(arrangementRollupTargets(courses,shared,"a","p"),[{courseId:"a",topicId:"p"}]);
  assert.deepEqual(arrangementRollupTargets(courses,shared,"b","p"),[{courseId:"b",topicId:"p"}]);
  assert.notEqual(teachingGroupKey(courses,shared,[],"a","p","AJ"),teachingGroupKey(courses,shared,[],"b","p","Troy"));
 }
 const local=previewSharedArrangementScope([],[],courses,"a","p","Combined",true,false);
 assert.equal(local.sharedArrangements.length,1);
 assert.equal(local.sharedArrangements[0].crossCourse,undefined);
 const joined=previewSharedArrangementScope([],local.sharedArrangements,courses,"a","p","Combined",true,true);
 assert.equal(arrangementRollupTargets(courses,joined.sharedArrangements,"a","p").length,2);
 assert.equal(teachingGroupKey(courses,joined.sharedArrangements,[],"a","p","AJ"),teachingGroupKey(courses,joined.sharedArrangements,[],"b","p","Troy"));
 const detached=previewSharedArrangementScope([],joined.sharedArrangements,courses,"a","p","Separate",true,false);
 assert.equal(arrangementRollupTargets(courses,detached.sharedArrangements,"b","p").length,1);
 assert.equal(detached.sharedArrangements.filter(x=>x.crossCourse).length,1);
 const individual=[{courseId:"a",topicId:"p",studentId:"AJ",arrangement:"Separate"}];
 assert.notEqual(teachingGroupKey(courses,joined.sharedArrangements,individual,"a","p","AJ"),teachingGroupKey(courses,joined.sharedArrangements,individual,"b","p","Troy"));
});

test("Shared topic menu names affected students and suppresses single-student local combine",()=>{
 const menu=readFileSync(new URL("../app/components/SharedArrangementEditor.tsx",import.meta.url),"utf8");
 assert.match(menu,/localStudents.length>1/);
 assert.match(menu,/allStudents.length>1/);
 assert.match(menu,/Teach together/);
 assert.match(menu,/Teach separately/);
 assert.match(menu,/\{localNames\}/);
 assert.match(menu,/\{allNames\}/);
 assert.match(menu,/save\("Combined",true,false\)/);
 assert.match(menu,/save\("Combined",true,true\)/);
 assert.match(menu,/explicitGroup&&groupStudents.length>1/);
});

import {topicTeachingGroups,courseCombiningEligibility} from "../app/components/arrangement-inheritance.mjs";
test("Teaching groups reflect real participants and preserve intended singleton preference",()=>{
 const students=["AJ","Troy","Hannah"].map(id=>({id,displayName:id}));
 const courses=[{courseId:"a",studentIds:["AJ"],overrides:[],topics:[{topicId:"p",topicEditionId:"same",included:true}]},{courseId:"b",studentIds:["Troy","Hannah"],overrides:[],topics:[{topicId:"p",topicEditionId:"same",included:true}]}];
 const joined=previewSharedArrangementScope([],[],courses,"a","p","Combined");
 const records=[{courseId:"b",topicId:"p",studentId:"Hannah",arrangement:"Separate"}];
 const groups=topicTeachingGroups(courses,joined.sharedArrangements,records,students,"a","p");
 assert.deepEqual(groups.map(g=>[g.combined,g.students.map(s=>s.id)]),[[true,["AJ","Troy"]],[false,["Hannah"]]]);
 assert.equal(courseCombiningEligibility(courses,students,"a").canCombineCourse,false);
 assert.equal(courseCombiningEligibility(courses,students,"a").opportunities[0].students.length,3);
 const alone=topicTeachingGroups([courses[0]],joined.sharedArrangements,[],students,"a","p");
 assert.equal(alone[0].combined,false);
});

import {courseTeachingGroups} from "../app/components/arrangement-inheritance.mjs";
test("Course summary groups standalone and consistently combined courses, retaining partial assignments",()=>{
 const students=["AJ","Troy","Hannah"].map(id=>({id,displayName:id}));
 const a={courseId:"a",studentIds:students.map(s=>s.id),topics:[],overrides:[]};
 const shared=[{courseId:"a",topicId:null,arrangement:"Combined"}];
 assert.deepEqual(courseTeachingGroups([a],shared,[],students,"a").map(g=>[g.combined,g.students.length]),[[true,3]]);
 const records=[{courseId:"a",topicId:null,studentId:"Hannah",arrangement:"Separate"}];
 assert.deepEqual(courseTeachingGroups([a],shared,records,students,"a").map(g=>[g.combined,g.students.length]),[[true,2],[false,1]]);
 const b={...a,topics:[{topicId:"p",topicEditionId:"p",included:true},{topicId:"q",topicEditionId:"q",included:true}],overrides:[{topicId:"q",studentId:"Hannah",assigned:false}]};
 assert.deepEqual(courseTeachingGroups([b],shared,[],students,"a").map(g=>[g.combined,g.students.length]),[[true,2],[false,1]]);
});
