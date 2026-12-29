import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {projectSamples,totalMinutes,timeLabel} from "../supabase/functions/demo-sample-schedules/model.mjs";
const sample={source_sample_id:"sample",source_grade_id:"grade",rotation:"R4",publication_status:"Ready for Review",catalog_active:true};
const row={source_placement_id:"p1",source_sample_id:"sample",source_edition_ids:["topic"],course_context_ids:["course"],source_schedule_ids:["r"],day:"M",lesson_period:"*",position:1,ready_for_import:true,catalog_active:true,notes:"Authored note"};
const fixture=()=>({samples:[sample],placements:[row,{...row,source_placement_id:"p2",lesson_period:"_",position:7}],editions:[{source_edition_id:"topic",source_plan_id:"t",edition_display_title:"↔ Topic",catalog_active:true},{source_edition_id:"course",source_plan_id:"c",edition_display_title:"Course",catalog_active:true}],recommendations:[{source_edition_id:"topic",source_schedule_id:"r",minutes_per_session:15,minutes_plus:true,teacher_attention:"⬔"}],grades:[{source_grade_id:"grade",grade:7}],subjects:[{source_subject_id:"science",title:"Science"}],planSubjects:[{source_plan_id:"c",source_subject_id:"science"}]});
test("projects authored weekday, period, order, duration and guidance using exact recommendation",()=>{
 const s=projectSamples(fixture())[0];assert.equal(s.grade,7);assert.equal(s.rows.length,2);assert.deepEqual(s.rows.map(r=>r.period),["Morning","Afternoon"]);assert.equal(s.rows[0].title,"Topic");assert.equal(s.rows[0].guidance,"Partly Guided");assert.equal(s.rows[0].subject,"Science");assert.equal(s.rows[0].minutesPlus,true);assert.equal(s.rows[0].note,"Authored note");assert.equal(totalMinutes(s.rows),30);assert.equal(timeLabel(65),"1h 5m");assert.ok(!Object.hasOwn(s.rows[0],"source_edition_ids"));
});
test("never show incomplete, unreviewed, invalid or empty schedules; retired placements ignored",()=>{
 for(const change of [p=>({...p,ready_for_import:false}),p=>({...p,source_schedule_ids:["wrong"]}),p=>({...p,day:"X"}),p=>({...p,position:null}),p=>({...p,source_edition_ids:["topic","other"]})]){
  const f=fixture();f.placements[0]=change(row);assert.deepEqual(projectSamples(f),[]);
 }
 const f=fixture();f.placements.push({...row,source_placement_id:"retired",catalog_active:false,ready_for_import:false});assert.equal(projectSamples(f)[0].rows.length,2);
 f.samples=[{...sample,publication_status:"Draft"}];assert.deepEqual(projectSamples(f),[]);
});
test("route is member-only and samples never mount editable builder or write member data",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const shell=read("app/components/AppShell.tsx"),dashboard=read("app/scheduling/dashboard/page.tsx"),page=read("app/scheduling/samples/page.tsx"),api=read("supabase/functions/demo-sample-schedules/index.ts");
 assert.match(shell,/memberOnlyPaths[^\n]+\/scheduling\/samples/);assert.match(dashboard,/href:"\/scheduling\/samples"/);
 assert.doesNotMatch(page,/working-schedule|useDemoPlan|localStorage|sessionStorage|SchedulingBuilder/);
 assert.match(api,/admin.auth.getUser/);assert.match(api,/memberstack-plan-access/);assert.match(api,/grant\?\.access!=="demo"\|\|grant.schoolYear!==YEAR/);
 assert.match(api,/\.eq\("lifecycle","draft"\)/);assert.doesNotMatch(api,/\.insert\(|\.update\(|\.upsert\(|\.delete\(|plan_working_schedules/);
 assert.match(page,/sc-tracking-row/);assert.match(page,/Read-only sample/);
 const shared=read("app/scheduling/SchedulePresentation.tsx"),builder=read("app/scheduling/page.tsx"),cache=read("app/scheduling/sample-catalog-client.ts");
 for(const component of ["GridLessonBody","CompactLessonBody","ResponsiveActivityRow","PeriodFilterControls","ScheduleFormatSelector","agendaWeekGroups","guidanceGlyph"]){
  assert.ok(shared.includes(component));assert.ok(builder.includes(component));assert.ok(page.includes(component));
 }
 assert.match(dashboard,/sd-grade-menu/);assert.match(dashboard,/loadSampleCatalog\(userId,getAccessToken\)/);assert.match(dashboard,/\?grade=\$\{i\+1\}/);
 assert.match(page,/sampleCatalogCached/);assert.match(cache,/current\?\.owner===owner/);assert.match(cache,/current\.expires>Date\.now\(\)/);
 assert.doesNotMatch(cache,/localStorage|sessionStorage|plan_working_schedules/);
 assert.doesNotMatch(page,/ss-grade-preview|ss-grade-card|draggable=|onDrop=|setWeekdayChecks/);
});
