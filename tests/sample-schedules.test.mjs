import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {projectSampleTimetable,projectSampleBlocks,sampleDefaultMorningStart,sampleTimetableFits,SAMPLE_AFTERNOON_START,sampleBlockId} from "../app/scheduling/sample-time.mjs";
import {projectSamples,totalMinutes,timeLabel} from "../supabase/functions/demo-sample-schedules/model.mjs";
const sample={source_sample_id:"sample",source_grade_id:"grade",rotation:"R4",publication_status:"Ready for Review",catalog_active:true};
const row={source_placement_id:"p1",source_sample_id:"sample",source_edition_ids:["topic"],course_context_ids:["course"],source_schedule_ids:["r"],day:"M",lesson_period:"*",position:1,ready_for_import:true,catalog_active:true,notes:"Authored note"};
const fixture=()=>({samples:[sample],placements:[row,{...row,source_placement_id:"p2",lesson_period:"_",position:7}],editions:[{source_edition_id:"topic",source_plan_id:"t",edition_display_title:"↔ Topic",catalog_active:true},{source_edition_id:"course",source_plan_id:"c",edition_display_title:"Course",catalog_active:true}],recommendations:[{source_edition_id:"topic",source_schedule_id:"r",minutes_per_session:15,minutes_plus:true,teacher_attention:"⬔"}],grades:[{source_grade_id:"grade",grade:7}],subjects:[{source_subject_id:"science",title:"Science"}],planSubjects:[{source_plan_id:"c",source_subject_id:"science"}]});
test("projects authored weekday, period, order, duration and guidance using exact recommendation",()=>{
 const s=projectSamples(fixture())[0];assert.equal(s.grade,7);assert.equal(s.rows.length,2);assert.deepEqual(s.rows.map(r=>r.period),["Morning","Afternoon"]);assert.equal(s.rows[0].title,"Topic");assert.equal(s.rows[0].shared,true);assert.equal(s.rows[0].guidance,"Partly Guided");assert.equal(s.rows[0].subject,"Science");assert.equal(s.rows[0].minutesPlus,true);assert.equal(s.rows[0].note,"Authored note");assert.equal(totalMinutes(s.rows),30);assert.equal(timeLabel(65),"1h 5m");assert.ok(!Object.hasOwn(s.rows[0],"source_edition_ids"));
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
 assert.doesNotMatch(page,/working-schedule|useDemoPlan|sessionStorage|SchedulingBuilder|\.setItem\(/);
 assert.equal((page.match(/localStorage/g)||[]).length,1); // Only the scoped sample view preference adapter.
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

test("sample toolbar shares neutral control styling and preserves grade and read-only status",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const page=read("app/scheduling/samples/page.tsx"),css=read("app/scheduling/samples/samples.css"),shared=read("app/scheduling/scheduling.css");
 assert.match(page,/className="sc-toolbar-neutral sc-sample-back"/);
 assert.match(page,/<select className="sc-toolbar-neutral" aria-label="Sample grade"/);
 assert.match(page,/<ChevronDown size=\{14\} aria-hidden="true"\/>/);
 assert.match(css,/appearance:none[^}]+padding-inline-end:30px/);
 assert.match(css,/inset-inline-end:9px[^}]+pointer-events:none/);
 assert.match(shared,/\.sc-toolbar-neutral,\s*\.sc-page \.sc-toolbar \.sc-toolbar-right > button \{/);
 assert.equal((page.match(/<SampleHeading grade=\{sample.grade\}/g)||[]).length,5);
 assert.match(page,/function SampleHeading[\s\S]*?<h3>Grade \{grade\}/);
 assert.match(page,/sc-sample-page-heading"><h1>Sample Schedules<\/h1><div className="sc-sample-heading-controls">/);
 assert.match(page,/sc-sample-readonly">Read-only sample/);
 assert.doesNotMatch(page,/sc-sample-meta|2027–28 ·/);
});

test("sample timetable and independent teaching blocks retain exactly the authored placements",()=>{
 const days=["Monday","Tuesday"];
 const row=(id,day,period,position,minutes,shared,guidance)=>({id,day,period,position,minutes,shared,guidance});
 const rows=[row("m1","Monday","Morning",1,30,false,"Independent"),row("m2","Monday","Morning",2,15,true,"Guided"),row("m3","Monday","Morning",3,25,false,"Partly Guided"),row("m4","Monday","Morning",4,10,false,null),row("a1","Monday","Afternoon",1,20,true,"Guided"),row("t1","Tuesday","Morning",1,100,false,"Guided"),row("a2","Tuesday","Afternoon",1,15,false,"Independent")];
 const original=projectSampleTimetable(rows,days,510,SAMPLE_AFTERNOON_START);
 const suggested=projectSampleBlocks(rows,days);
 const all=sections=>sections.flatMap(s=>s.cells.flatMap(c=>c.lessons.map(l=>(l.row??l).id))).sort();
 assert.deepEqual(all(original),rows.map(r=>r.id).sort());
 assert.deepEqual(all(suggested),all(original));
 assert.deepEqual(original[0].cells[0].lessons.map(l=>l.row.id),["m1","m2","m3","m4"]);
 assert.deepEqual(suggested.map(s=>s.id),["together","guided","independent","afternoon"]);
 assert.equal(sampleBlockId(rows[4],"suggested"),"afternoon");
 assert.equal(sampleBlockId(rows[3],"suggested"),"independent");
 assert.deepEqual(suggested[2].cells[0].lessons.map(r=>r.id),["m1","m4"]);
 assert.equal(suggested[2].cells[0].minutes,40);
 assert.equal(rows[3].guidance,null);
 assert.deepEqual(original[0].cells.map(c=>c.minutes),[80,100]);
 assert.equal(suggested[0].cells[0].lessons[0].id,"m2");
 assert.equal(suggested[1].cells[0].minutes,25);
 assert.equal(suggested[1].cells[1].minutes,100);
 assert.ok(!Object.hasOwn(suggested[1],"start"));
 assert.deepEqual(original.at(-1).cells.map(c=>c.start),[840,840]);
 assert.deepEqual(original.at(-1).cells.map(c=>c.lessons[0].start),[840,840]);
 assert.equal(original[0].height,100);
 assert.equal(original.at(-1).height,20);
 assert.deepEqual(rows.map(r=>r.id),["m1","m2","m3","m4","a1","t1","a2"]);
});
test("long upper-grade mornings automatically start early enough for a shared 2 PM afternoon",()=>{
 const days=["Monday","Tuesday"];
 const rows=[{id:"m",day:"Monday",period:"Morning",position:1,minutes:370},{id:"t",day:"Tuesday",period:"Morning",position:1,minutes:280},{id:"a",day:"Monday",period:"Afternoon",position:1,minutes:20},{id:"b",day:"Tuesday",period:"Afternoon",position:1,minutes:35}];
 assert.equal(SAMPLE_AFTERNOON_START,840);
 assert.equal(sampleDefaultMorningStart(rows,days),465);
 assert.equal(sampleDefaultMorningStart(rows.slice(1),days),510);
 assert.equal(sampleTimetableFits(rows,days,510,840),false);
 assert.equal(sampleTimetableFits(rows,days,465,840),true);
 assert.equal(sampleTimetableFits(rows,days,465,1420),false);
 assert.deepEqual(projectSampleTimetable(rows,days,510,840),[]);
 const sections=projectSampleTimetable(rows,days,465,840);
 assert.equal(sections[0].end,835);
 assert.equal(sections[1].start,840);
 assert.deepEqual(sections[1].cells.map(c=>c.lessons[0].start),[840,840]);
 assert.equal(sections[1].end,875);
});
test("sample time views have independent arrangements, a visible duration and week-wide rail, and remain read-only",()=>{
 const page=readFileSync(new URL("../app/scheduling/samples/page.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/scheduling/samples/samples.css",import.meta.url),"utf8");
 assert.match(page,/projectSampleTimetable\(sample.rows,days,morning,afternoon\)/);
 assert.match(page,/projectSampleBlocks\(sample.rows,days\)/);
 assert.match(page,/WeeklyTimeRail window=\{\{start:section.start,height:section.height\}\}/);
 assert.match(page,/className=\{timed\?"sc-sample-time-title":undefined\}><SampleHeading grade=\{sample.grade\}/);
 assert.match(page,/<DailyTotal label=\{day\} minutes=/);
 assert.match(css,/\.sc-sample-time-title \{padding-inline-start:var\(--sc-sample-rail\)\}/);
 assert.match(page,/function SampleSectionHeading[\s\S]*?sc-sample-section-total[^\n]+time\(cell.minutes\)/);
 assert.match(page,/<SampleSectionHeading title=\{section.title\} cells=\{section.cells\} sectionId=\{section.id\} sectionPreference=\{sectionPreference\} options=\{options\} notice=\{clockNotice\}\/>/);
 assert.match(page,/!sectionPreference.excluded.includes\(sectionId\)&&cells.map/);
 assert.match(page,/!sectionPreference.excluded.includes\(section.id\)&&<div className="sc-week-block-duration"/);
 assert.doesNotMatch(page,/<SectionTitle[^>]*onEdit=/);
 assert.match(page,/sc-week-block-duration[^\n]+time\(cell.minutes\)/);
 assert.doesNotMatch(page,/TimetableHeadingTotals|sc-sample-block-rail|sc-sample-section-duration/);
 assert.match(css,/grid-template-columns:var\(--sc-sample-rail\) repeat\(5,minmax\(var\(--sc-week-day-min\),1fr\)\)/);
 assert.match(css,/\.sc-sample-time-board \.sc-sample-section-total \{[^}]*justify-content:flex-start[^}]*font-family:"DM Sans"[^}]*font-weight:400/);
 assert.match(css,/\.sc-sample-time-board \.sc-sample-section-title button\.sc-section-title-trigger \{font-size:12px;gap:2px;white-space:normal\}/);
 assert.match(css,/--sc-sample-rail:76px/);
 assert.match(css,/\.sc-sample-time-board \.sc-sample-section-title \{[^}]*grid-column:1\/-1;grid-row:1/);
 assert.match(page,/!sectionPreference\.excluded\.includes\(sectionId\)&&cells\.map[^\n]+gridColumn:i\+2,gridRow:2/);
 assert.match(css,/\.is-blocks \.sc-sample-week-grid \{grid-template-columns:repeat\(5,/);
 assert.match(css,/\.sc-sample-time-board \.sc-week-quick-day-heading \{[^}]*font-family:var\(--font-circular\)[^}]*text-align:left/);
 assert.match(page,/sc-sample-heading-controls">\{view==="Timetable"&&<div className="sc-sample-starts"/);
 assert.doesNotMatch(page,/aria-label="Sample arrangement"|setArrangement|draggable=|onDrop=|setWeekdayChecks/);
 assert.match(page,/if\(option.value==="Timetable"\|\|option.value==="Blocks"\)setLastTime/);
});

test("sample section editor only exposes display and allowed example start controls",()=>{
 const page=readFileSync(new URL("../app/scheduling/samples/page.tsx",import.meta.url),"utf8");
 const title=readFileSync(new URL("../app/scheduling/SectionTitle.tsx",import.meta.url),"utf8");
 assert.match(page,/options=\{allSections\}/);
 assert.match(page,/startControl:<PeriodStartField/);
 assert.match(title,/<SectionsDialog displayOnly/);
 assert.doesNotMatch(page,/<SectionTitle[^>]*onEdit=/);
});

import {normalizeSampleViewPreferences,sampleViewPreferenceKey,readSampleViewPreferences,writeSampleViewPreferences,resolveSampleGrade,schedulingPreferenceKey,normalizeSchedulePreferences,scheduleEntryPreferences,sampleEntryPreferences,scheduleCounterpartHref,consumeScheduleEntryStyle} from "../app/scheduling/view-preferences.mjs";
test("sample browsing remembers grade, format, variant and period without changing the builder",()=>{
 const data=new Map(),storage={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
 const key=sampleViewPreferenceKey("member-a"),other=sampleViewPreferenceKey("member-b");
 const selected={grade:8,view:"Blocks",lastChecklist:"Term Agenda",lastTime:"Blocks",filter:"Afternoon",loopPaperOrientation:"landscape",weeklyPaperOrientation:"landscape"};
 assert.equal(writeSampleViewPreferences(storage,key,selected),true);
 assert.deepEqual(readSampleViewPreferences(storage,key),selected);
 assert.notEqual(key,schedulingPreferenceKey("member-a"));
 assert.equal(data.has(schedulingPreferenceKey("member-a")),false);
 assert.equal(readSampleViewPreferences(storage,other).grade,null);
 assert.equal(readSampleViewPreferences(storage,sampleViewPreferenceKey("member-a","2028-29")).view,"Weekly");
 assert.equal(resolveSampleGrade([1,7,8,9],null,selected.grade),8);
 assert.equal(resolveSampleGrade([1,7,8,9],"7",selected.grade),7);
 assert.equal(resolveSampleGrade([1,7,8,9],"12",selected.grade),8);
 assert.equal(resolveSampleGrade([1,7,9],null,selected.grade),1);
 assert.equal(resolveSampleGrade([],null,selected.grade),null);
 assert.deepEqual(normalizeSampleViewPreferences({grade:99,view:"Daily",filter:"Bad"}),normalizeSampleViewPreferences(null));
 assert.equal(writeSampleViewPreferences(storage,null,selected),false);
});
test("changing sample grades updates the URL without a route navigation or catalog reload",()=>{
 const page=readFileSync(new URL("../app/scheduling/samples/page.tsx",import.meta.url),"utf8");
 const choose=page.match(/const chooseGrade=\(grade:string\)=>\{([^\n]+)\};/)?.[1];
 assert.ok(choose);
 assert.match(choose,/url.searchParams.set\("grade",grade\)/);
 assert.match(choose,/window.history.replaceState\(null,"",url.pathname\+url.search\+url.hash\)/);
 assert.doesNotMatch(choose,/router\.|loadSampleCatalog|setAttempt|location\.assign|location\.replace/);
 assert.doesNotMatch(page,/useRouter\(/);
 assert.match(page,/\[status,userId,getAccessToken,attempt\]/);
});
test("sample viewer hydrates before rendering and persists the rendered grade and display mode",()=>{
 const page=readFileSync(new URL("../app/scheduling/samples/page.tsx",import.meta.url),"utf8");
 assert.match(page,/loaded.owner!==userId\)return <Loading\/>/);
 assert.match(page,/SampleViewerContent key=\{userId\} savedPreferences=\{loaded.preferences\}/);
 assert.match(page,/sampleEntryPreferences\(requestedView,savedPreferences\)/);
 assert.match(page,/useState<View>\(initialPreferences.view\)/);
 assert.match(page,/resolveSampleGrade\(samples\?\.map\(s=>s.grade\)\?\?\[\],params.get\("grade"\),lastGrade\)/);
 assert.match(page,/writeSampleViewPreferences\(samplePreferenceStorage\(\),sampleViewPreferenceKey\(userId\),\{grade:selectedGrade,view,lastChecklist,lastTime,filter,loopPaperOrientation,weeklyPaperOrientation\}\)/);
});

import {trueScaleWindows} from "../app/scheduling/time-print.mjs";
test("true-scale pagination preserves every clock interval, including the gap between periods",()=>{
 const make=(id,start,end)=>({row:{id},start,end});
 const cells=[
  {day:"Monday",lessons:[make("a",510,515),make("b",515,560),make("c",560,590),make("d",640,660)]},
  {day:"Tuesday",lessons:[make("e",510,530),make("f",530,575),make("g",575,600),make("h",640,675)]}
 ];
 const minimums={"Monday:a":5,"Monday:b":8,"Monday:c":7,"Monday:d":8,"Tuesday:e":7,"Tuesday:f":8,"Tuesday:g":8,"Tuesday:h":8};
 const timeline={start:510,end:675,sectionStarts:[510,640],cells};
 const windows=trueScaleWindows(timeline,65,minimums);
 assert.ok(windows&&windows.length>1);
 assert.equal(windows[0].start,510);
 assert.equal(windows.at(-1).end,675);
 assert.equal(windows.reduce((sum,w)=>sum+w.end-w.start,0),165);
 for(const [i,w] of windows.entries()){
  assert.ok(w.end-w.start<=65);
  if(i)assert.equal(w.start,windows[i-1].end);
  assert.equal(w.ticks[0],w.start);
  assert.equal(w.ticks.at(-1),w.end);
 }
 for(const cell of cells)for(const l of cell.lessons){
  const parts=windows.flatMap(w=>w.cells.find(c=>c.day===cell.day).lessons.filter(x=>x.row.id===l.row.id));
  assert.equal(parts.reduce((sum,x)=>sum+x.visibleEnd-x.visibleStart,0),l.end-l.start);
  assert.ok(parts.some(x=>x.showLabel),"full lesson label must fit");
  assert.equal(parts[0].visibleStart,l.start);
  assert.equal(parts.at(-1).visibleEnd,l.end);
  if(parts.length>1){assert.ok(parts[0].continues);assert.ok(parts[1].continued);}
 }
});
test("true-scale print uses clean nearby boundaries and refuses unsafe cuts",()=>{
 const lesson={row:{id:"long"},start:0,end:60};
 const timeline={start:0,end:90,sectionStarts:[0,60],cells:[{day:"Monday",lessons:[lesson]}]};
 const windows=trueScaleWindows(timeline,65,{"Monday:long":10});
 assert.equal(windows[0].end,60);
 assert.equal(trueScaleWindows(timeline,20,{"Monday:long":30}),null);
});

import {omitEmptyScaleWindows} from "../app/scheduling/time-print.mjs";
test("true-scale print omits only wholly empty windows, annotating the next occupied page",()=>{
 const occupied=(start,end)=>({start,end,cells:[{lessons:[{visibleStart:start,visibleEnd:end}]}]});
 const empty=(start,end)=>({start,end,cells:[{lessons:[]},{lessons:[]}]});
 const windows=[occupied(510,570),empty(570,630),empty(630,690),occupied(690,750)];
 const result=omitEmptyScaleWindows(windows);
 assert.equal(result.length,2);
 assert.equal(result[0],windows[0]);
 assert.deepEqual(result[1],{...windows[3],skippedBefore:{start:570,end:690}});
 assert.equal(result[1].start,690);
 assert.equal(result[1].end,750);
 assert.equal(windows.length,4);
});
test("weekly sample rhythm exposes print without requiring valid clock start times",()=>{
 const page=readFileSync(new URL("../app/scheduling/samples/page.tsx",import.meta.url),"utf8");
 const preview=readFileSync(new URL("../app/scheduling/samples/SampleTimePrintPreview.tsx",import.meta.url),"utf8");
 assert.match(page,/view==="Weekly"\|\|\(view==="Timetable"&&validTime\)/);
 assert.match(preview,/kind=\{blocks\?"Time Blocks":"Weekly Rhythm"\}/);
 assert.match(preview,/const trueScale=timed&&scaleMode==="true"/);
});

import {planRhythmPages} from "../app/scheduling/time-print.mjs";
test("rhythm summary prefers one page and keeps whole periods together when possible",()=>{
 const sections=[{period:"Morning",rows:10,heading:30},{period:"Afternoon",rows:4,heading:30}];
 assert.deepEqual(planRhythmPages(sections,24,420),[[{period:"Morning",start:0,end:10},{period:"Afternoon",start:0,end:4}]]);
 assert.deepEqual(planRhythmPages(sections,24,300),[[{period:"Morning",start:0,end:10}],[{period:"Afternoon",start:0,end:4}]]);
});
test("dense rhythm sections break only at complete lesson rows and never skip rows",()=>{
 const sections=[{period:"Morning",rows:23,heading:30},{period:"Afternoon",rows:5,heading:30}];
 const pages=planRhythmPages(sections,24,300);
 assert.ok(pages.length>=3);
 for(const section of sections){
  const rows=pages.flat().filter(s=>s.period===section.period).flatMap(s=>Array.from({length:s.end-s.start},(_,i)=>s.start+i));
  assert.deepEqual(rows,Array.from({length:section.rows},(_,i)=>i));
 }
 for(const page of pages)assert.ok(page.reduce((n,s,i)=>n+30+(s.end-s.start)*24+(i?6:0),0)<=300);
 assert.equal(planRhythmPages(sections,400,300),null);
});
test("rhythm uses measured uniform slots, full-week summary and optional portrait planner",()=>{
 const preview=readFileSync(new URL("../app/scheduling/samples/SampleTimePrintPreview.tsx",import.meta.url),"utf8");
 assert.match(preview,/useState<"summary"\|"planner">\("summary"\)/);
 assert.match(preview,/height\+"px"/);
 assert.match(preview,/daily:view!=="Weekly"/);
 assert.match(preview,/kind==="planner"\?\[days.slice\(0,3\),days.slice\(3\)\]:\[days\]/);
});

import {exposedEndRanges} from "../app/scheduling/time-print.mjs";
test("timetable closing rules cover only the gaps in a neighboring lesson column",()=>{
 const n=(visibleStart,visibleEnd)=>({visibleStart,visibleEnd});
 assert.deepEqual(exposedEndRanges(10,40,[]),[[10,40]]);
 assert.deepEqual(exposedEndRanges(10,40,[n(0,20),n(25,45)]),[[20,25]]);
 assert.deepEqual(exposedEndRanges(10,40,[n(0,20),n(15,25),n(25,45)]),[]);
 assert.deepEqual(exposedEndRanges(10,40,[n(20,25),n(30,35)]),[[10,20],[25,30],[35,40]]);
 assert.deepEqual(exposedEndRanges(10,40,[n(0,10),n(40,50)]),[[10,40]]);
});
test("sample paper uses exposed ends for both timetables and rhythm and joins planner notes only with usable room",()=>{
 const preview=readFileSync(new URL("../app/scheduling/samples/SampleTimePrintPreview.tsx",import.meta.url),"utf8");
 assert.equal((preview.match(/<ClockEndRules cells=/g)||[]).length,2);
 assert.match(preview,/!cells\[col\+1\]\?\.rows\[start\+i\]/);
 assert.match(preview,/joinedNotes=sideNotes&&page\.bottomNotes>=RHYTHM_MIN_NOTES/);
 assert.match(preview,/<wbr\/>/);
});

 test("block pagination measures each block independently and keeps whole blocks together",()=>{
 const sections=[{period:"together",rows:3,heading:30,slotHeight:30},{period:"guided",rows:5,heading:30,slotHeight:20},{period:"afternoon",rows:3,heading:30,slotHeight:18}];
 assert.deepEqual(planRhythmPages(sections,40,260),[[{period:"together",start:0,end:3},{period:"guided",start:0,end:5}],[{period:"afternoon",start:0,end:3}]]);
 assert.equal(planRhythmPages([{...sections[0],slotHeight:0}],40,260),null);
});
 test("block paper uses suggested arrangement, daily inclusion choices and quiet block headings",()=>{
 const preview=readFileSync(new URL("../app/scheduling/samples/SampleTimePrintPreview.tsx",import.meta.url),"utf8");
 assert.match(preview,/if\(blocks\)return projectSampleBlocks/);
 assert.match(preview,/blocks&&options.daily/);
 assert.match(preview,/sections.filter\(s=>!preference.excluded.includes\(s.id\)\)/);
 assert.match(preview,/sc-block-print-heading/);
});

import {planBlockPages} from "../app/scheduling/time-print.mjs";
test("block pages preserve varied row tracks and split only to avoid an extra page",()=>{
 const sections=[
  {period:"together",heading:10,rowHeights:[17,18]},
  {period:"guided",heading:10,rowHeights:[20,20,20]},
  {period:"afternoon",heading:10,rowHeights:[17,18]}
 ];
 const pages=planBlockPages(sections,105);
 assert.equal(pages.length,2);
 assert.equal(pages.flat().filter(s=>s.period==="guided").length,2);
 for(const section of sections){
  const rows=pages.flat().filter(s=>s.period===section.period).flatMap(s=>Array.from({length:s.end-s.start},(_,i)=>s.start+i));
  assert.deepEqual(rows,section.rowHeights.map((_,i)=>i));
 }
 for(const page of pages){
  const used=page.reduce((n,s,i)=>{const section=sections.find(b=>b.period===s.period);return n+(i?6:0)+section.heading+section.rowHeights.slice(s.start,s.end).reduce((a,h)=>a+h,0);},0);
  assert.ok(used<=105);
 }
 const whole=planBlockPages(sections,130);
 assert.equal(whole.length,2);
 assert.equal(whole.flat().length,3);
 assert.equal(planBlockPages([{period:"guided",heading:10,rowHeights:[100]}],100),null);
 assert.deepEqual(planBlockPages(sections,200),[[{period:"together",start:0,end:2},{period:"guided",start:0,end:3},{period:"afternoon",start:0,end:2}]]);
});
test("only blocks use per-row measured tracks and the compact duration gutter",()=>{
 const preview=readFileSync(new URL("../app/scheduling/samples/SampleTimePrintPreview.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/scheduling/samples/samples.css",import.meta.url),"utf8");
 assert.match(preview,/blocks\?planBlockPages\(sections,capacity,RHYTHM_GAP\):planRhythmPages/);
 assert.match(preview,/data-rhythm-row=\{start\+i\}/);
 assert.match(preview,/blocks\?rowHeights\?\.\[period\]\?\.slice\(start,end\)/);
 assert.match(css,/\.sc-block-print \.sc-time-paper-line \{grid-template-columns:minmax\(2\.15em,max-content\)/);
});

test("sample paper boundaries join exposed edges to the shared column without changing title width",()=>{
 const preview=readFileSync(new URL("../app/scheduling/samples/SampleTimePrintPreview.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/scheduling/samples/samples.css",import.meta.url),"utf8");
 assert.equal((preview.match(/col===cells.length-1\?" is-outer-end"/g)||[]).length,2);
 assert.match(css,/\.sc-time-paper-timed \.sc-rhythm-slot \{padding-inline:0\}/);
 assert.match(css,/\.sc-time-paper-lesson:not\(\.sc-time-paper-continuation\) \{padding-inline:4px\}/);
 assert.match(css,/\.sc-clock-end-rule.is-outer-end \{transform:none\}/);
 assert.match(css,/\.sc-rhythm-slot.has-exposed-end.is-outer-end::after \{transform:none\}/);
 assert.match(css,/\.sc-block-print-heading::after \{[^}]*border-inline:\.5pt solid var\(--paper-rule\)/);
});

test("sample checklists expose a print editor and preserve durations, optional details, and twelve term weeks",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const page=read("app/scheduling/samples/page.tsx"),preview=read("app/scheduling/samples/SampleChecklistPrintPreview.tsx"),css=read("app/scheduling/samples/samples.css");
 assert.match(page,/showPrint&&\(view==="Weekly Planner"\|\|view==="Term Agenda"\)&&<SampleChecklistPrintPreview/);
 assert.match(preview,/Array.from\(\{length:12\}/);
 assert.match(preview,/row.minutes\}m\{row.minutesPlus/);
 assert.match(preview,/PaperTitle title=\{row.title\}/);
 assert.match(preview,/planChecklistPages\(measured,capacity/);
 assert.match(preview,/sampleBlockId\(row,"suggested"\)/);
 assert.match(css,/repeat\(12,var\(--check-week\)\)/);
 assert.match(css,/sc-checklist-paper-day,.sc-checklist-paper-row \{break-inside:avoid\}/);
});

test("checklist packing preserves all rows in order, keeps normal days together and repeats oversized headers",async()=>{
 const {planChecklistPages}=await import("../app/scheduling/samples/checklist-print.mjs");
 const day=(day,rows)=>({day,height:15+rows*12,heading:7,sections:[{height:8+rows*12,heading:8,rows:Array(rows).fill(12)}]});
 const regular=planChecklistPages([day(0,3),day(1,3),day(2,3)],115,2);
 assert.equal(regular.length,1);
 assert.deepEqual(regular[0].columns.map(c=>c.map(p=>p.day)),[[0,1],[2]]);
 const oversized=planChecklistPages([day(0,17),day(1,2)],110,1);
 assert.ok(oversized.length>1);
 const all=oversized.flatMap(p=>p.columns.flat()).filter(p=>p.day===0).flatMap(p=>p.slices.flatMap(s=>Array.from({length:s.end-s.start},(_,i)=>i+s.start)));
 assert.deepEqual(all,Array.from({length:17},(_,i)=>i));
 assert.ok(oversized.every(p=>p.used<=110));
 assert.equal(planChecklistPages([day(0,2)],10,1),null);
});

test("weekly print preserves horizontal weekday bands and balanced morning columns; term retains aligned symbol tracks",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const preview=read("app/scheduling/samples/SampleChecklistPrintPreview.tsx"),css=read("app/scheduling/samples/samples.css"),page=read("app/scheduling/samples/page.tsx");
 assert.match(preview,/const columns=!term&&section.period==="Morning"\?2:1/);
 assert.match(preview,/const cut=Math.ceil\(rows.length\/columns\)/);
 assert.match(preview,/planChecklistPages\(measured,capacity,1,GAP\)/);
 assert.match(css,/\.sc-weekly-paper-day-sections \{display:grid;grid-template-columns:minmax\(0,2fr\) minmax\(0,1fr\)/);
 assert.match(css,/\.sc-checklist-paper\.is-weekly-checklist \.sc-checklist-paper-day-label \{writing-mode:vertical-rl;transform:rotate\(180deg\)/);
 assert.match(preview,/!term&&options.daily/);
 assert.match(css,/\.sc-checklist-paper\.is-term-checklist \.sc-checklist-paper-period \{justify-content:flex-start/);
 assert.match(preview,/sc-checklist-paper-symbol-track sc-time-paper-symbols/);
 assert.match(page,/sc-agenda-day-color/);
});

test("checklist polish keeps aligned compact lesson tracks and optional planning space",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const preview=read("app/scheduling/samples/SampleChecklistPrintPreview.tsx"),css=read("app/scheduling/samples/samples.css"),page=read("app/scheduling/samples/page.tsx");
 assert.match(preview,/if\(!term&&pages\?\.length===2/);
 assert.match(preview,/planPaperWritingSpace\(capacity,page.used,options.notes,options.planning\)/);
 assert.match(preview,/<SamplePaperWritingSpace plan=\{writing\}/);
 assert.match(css,/grid-template-columns:subgrid/);
 assert.match(css,/--check-week:34px/);
 assert.match(css,/--check-day-heading:var\(--sc-checklist-day-heading\)/);
 assert.match(css,/--check-day-light:var\(--sc-checklist-day-light\)/);
 assert.match(preview,/checklistDayTones\(color\)/);
 assert.match(preview,/row\.guidance==="Guided"\|\|row\.guidance==="Partly Guided"/);
 assert.doesNotMatch(preview,/PrintGuidance guidance="Independent"/);
 assert.match(css,/\.sc-checklist-paper-lesson-title \{font-weight:500/);
 assert.match(css,/\.sc-checklist-paper-period \{background:var\(--check-day-light\);color:#383838\}/);
 assert.match(css,/\.sc-checklist-paper-week\.is-middle \{background:var\(--check-day-light\)\}/);
 assert.match(preview,/\[termLabel,setTermLabel\]=useState\("1"\)/);
 assert.match(css,/is-ink-saver .*is-term-checklist/);
 assert.equal((page.match(/sc-agenda-weeks-caption/g)||[]).length,1);
});

test("checklist palette restores the original weekday colors and only prints complete planning rows",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const preview=read("app/scheduling/samples/SampleChecklistPrintPreview.tsx"),presentation=read("app/scheduling/SchedulePresentation.tsx"),css=read("app/scheduling/samples/samples.css");
 assert.match(presentation,/checklistDayPalette=\["#596e5e","#bdc5bf","#adb58f","#dee1d2","#babbac"/);
 assert.match(presentation,/\["#e9e9e1","#f0f0eb"\],\s*\["#d0d0c5","#e9e9e1"\]/);
 assert.match(readFileSync(new URL("../app/scheduling/samples/paper-writing.mjs",import.meta.url),"utf8"),/Math.floor\(\(height-32\)\/24\)/);
 assert.match(readFileSync(new URL("../app/scheduling/samples/SamplePaperWritingSpace.tsx",import.meta.url),"utf8"),/Array.from\(\{length:plan.lines\}/);
 assert.doesNotMatch(preview,/Array.from\(\{length:42\}/);
 assert.match(css,/\.sc-paper-writing \.sc-time-paper-notes-rules \{inset:3px 5px 3px 5px\}/);
});

import {projectSampleLoops,planSampleLoopColumns,planSampleLoopActivities} from "../app/scheduling/sample-loops.mjs";
test("sample recommendations preserve exact qualifiers and flexible period metadata",()=>{
 const f=fixture();f.editions[0].edition_display_title="↔ Outdoor Work: Grades 7–8";f.recommendations[0].extra_note="Notebook";f.recommendations[0].lesson_period="_";
 f.recommendations.push({...f.recommendations[0],source_schedule_id:"walk",extra_note:"Walks/Scouting",minutes_per_session:30,lesson_period:"*or_"});
 f.placements[1].source_schedule_ids=["walk"];
 const s=projectSamples(f)[0];
 assert.equal(s.rows[0].title,"Outdoor Work: Grades 7–8 — Notebook");
 assert.equal(s.rows[1].title,"Outdoor Work: Grades 7–8 — Walks/Scouting");
 assert.equal(s.rows[0].recommendationPeriod,"Afternoon");
 assert.equal(s.rows[1].recommendationPeriod,"Either");
 assert.equal(s.rows[1].period,"Afternoon");
 assert.equal(s.rows[0].note,"Authored note");
 assert.equal(s.rows[1].minutes,30);
 assert.equal(s.rows[1].shared,true);
});
test("sample loops retain every session, distinguish afternoon-only work, and follow grade-level rotation patterns",()=>{
 const days=["Monday","Tuesday","Wednesday","Thursday","Friday"];let i=0;
 const row=(title,subject,day,minutes,period="Morning",extra={})=>({id:String(++i),title,subject,day,period,minutes,position:i,guidance:null,minutesPlus:false,shared:false,note:null,recommendationPeriod:period,...extra});
 const rows=[
  ...days.map((day,index)=>row(index<3?"Algebra":"Geometry","Math",day,40)),
  ...Array.from({length:8},(_,index)=>row("Composition/Written Narration","English",days[index%4],15)),
  row("Physics Lessons & Labs","Science","Monday",45),row("Physics Lessons & Labs","Science","Friday",60,"Afternoon",{recommendationPeriod:"Either"}),
  row("Old Testament","Bible","Monday",20),row("New Testament","Bible","Tuesday",20),
  row("Literature","Literature","Tuesday",25),row("Dictation","English","Friday",10),row("Latin","Latin","Wednesday",30),
  row("Natural History","Science","Wednesday",20),row("Math Games","Math","Thursday",15,"Afternoon"),
  row("Sports","Physical Education","Monday",20),row("Outdoor Work — Notebook","Science","Friday",20,"Afternoon",{guidance:"Independent"}),
  row("Outdoor Work — Walks/Scouting","Science","Tuesday",30,"Afternoon",{guidance:"Partly Guided"}),
  row("Picture Study","Art","Monday",15),row("Art History","Art","Wednesday",30),row("Art","Art","Friday",45,"Afternoon",{note:"Use longer lesson",minutesPlus:true}),
  row("Technology","Life Skills","Friday",30,"Afternoon"),row("Handicrafts","Life Skills","Tuesday",30,"Afternoon"),
  row("Community Read Alouds","Literature","Monday",20,"Afternoon"),row("Afternoon Listening","Music","Tuesday",10,"Afternoon"),
  row("Dictation","English","Thursday",10,"Afternoon",{recommendationPeriod:"Either"}),
  row("Free Play","Physical Education","Thursday",20,"Afternoon",{recommendationPeriod:"Either"}),
  row("World History","History","Monday",30),row("Ancient History","History","Tuesday",30),
  row("Geography","Geography","Wednesday",30),row("Ethics","Citizenship","Thursday",30),row("Architecture","Architecture","Friday",30),
 ];
 const groups=projectSampleLoops(rows,["Morning","Afternoon"],11),daily=groups.find(g=>g.id==="daily");
 const groupFor=title=>groups.find(g=>g.activities.some(a=>a.row.title===title));
 assert.ok(daily.activities.some(a=>a.row.title==="Algebra"));
 assert.ok(daily.activities.some(a=>a.row.title==="Geometry"));
 assert.equal(daily.activities.find(a=>a.row.title==="Composition/Written Narration").entries.length,8);
 assert.deepEqual(daily.activities.filter(a=>a.row.title==="Physics Lessons & Labs").map(a=>a.row.minutes),[45,60]);
 assert.equal(groupFor("Dictation").activities.find(a=>a.row.title==="Dictation").entries.length,2);
 assert.ok(groupFor("Math Games").id==="afternoon");
 assert.ok(groupFor("Outdoor Work — Notebook").id==="afternoon");
 assert.equal(groupFor("Outdoor Work — Walks/Scouting").id,groupFor("Outdoor Work — Notebook").id);
 assert.equal(groupFor("Free Play").id,"movement");
 assert.ok(groupFor("Art").id==="afternoon");
 assert.equal(groupFor("Art").activities.find(a=>a.row.title==="Art").row.note,"Use longer lesson");
 assert.equal(groupFor("Art").activities.find(a=>a.row.title==="Art").row.minutesPlus,true);
 assert.equal(groupFor("Architecture").id,"citizenship");assert.equal(groupFor("World History").id,"history");
 assert.equal(groupFor("Community Read Alouds").id,"afternoon");
 assert.equal(groups.filter(g=>g.id==="afternoon").length,1);
 assert.ok(groups.filter(g=>g.id!=="daily"&&!g.id.includes("other")).every(g=>new Set(g.activities.map(a=>a.row.title)).size>=2));
 const all=groups.flatMap(g=>g.activities.flatMap(a=>a.entries));
 assert.deepEqual(all.map(r=>r.id).sort(),rows.map(r=>r.id).sort());
 assert.equal(totalMinutes(all),totalMinutes(rows));
 const afternoon=projectSampleLoops(rows,["Afternoon"],11);
 assert.equal(afternoon.find(g=>g.id==="daily").activities[0].row.minutes,60);
 assert.ok(afternoon.find(g=>g.id==="movement").activities.some(a=>a.row.title==="Free Play"));
 assert.deepEqual(afternoon.flatMap(g=>g.activities.flatMap(a=>a.entries.map(r=>r.id))).sort(),rows.filter(r=>r.period==="Afternoon").map(r=>r.id).sort());
 const rotations=groups.filter(g=>g.id!=="daily"&&g.id!=="afternoon"),columns=planSampleLoopColumns(rotations);
 assert.equal(columns.length,2);assert.equal(columns.flat().length,rotations.length);
 assert.ok(planSampleLoopActivities(daily.activities,true).some(col=>col.filter(a=>a.row.title==="Physics Lessons & Labs").length===2));
});
test("early years combine small related rotations, and never make a single lesson into a loop",()=>{
 let i=0;const row=(title,subject)=>({id:String(++i),title,subject,day:"Monday",period:"Morning",recommendationPeriod:"Morning",minutes:15,position:i});
 const rows=[row("History","History"),row("Geography","Geography"),row("Nature","Science"),row("General Science","Science"),row("Fairy Tales","Literature"),row("French","Modern Language"),row("French Songs","Modern Language"),row("Keyboarding","Life Skills")];
 const fiveSessionRows=[...rows,{...rows[1],id:String(++i),day:"Wednesday"}];
 for(let grade=1;grade<=3;grade++){
  const groups=projectSampleLoops(fiveSessionRows,["Morning","Afternoon"],grade);
  const world=groups.find(g=>g.id==="history");
  assert.equal(world.title,"World Studies");
  assert.deepEqual(world.activities.map(a=>a.row.subject),["History","Geography","Science","Science"]);
  assert.equal(world.activities.flatMap(a=>a.entries).length,5);
  assert.ok(!groups.some(g=>g.id==="science"));
  assert.equal(groups.find(g=>g.id==="language-arts").title,"Literature & Mod. Lang.");
  assert.equal(groups.find(g=>g.id==="other").title,"Additional Work");
  assert.deepEqual(groups.flatMap(g=>g.activities.flatMap(a=>a.entries.map(r=>r.id))).sort(),fiveSessionRows.map(r=>r.id).sort());
 }
 const grade4=projectSampleLoops(fiveSessionRows,["Morning","Afternoon"],4);
 assert.equal(grade4.find(g=>g.id==="science").activities.length,2);
 assert.equal(grade4.find(g=>g.id==="history").title,"History, Geography & Citizenship");
 const variations=[{...row("Recitation","English"),guidance:"Guided"},{...row("Recitation","English"),note:"Review"},{...row("Recitation","English"),shared:true}];
 assert.equal(projectSampleLoops(variations)[0].activities.length,3);
});
test("sample loops expose a single read-only format with shared alignment and print preview",()=>{
 const page=readFileSync(new URL("../app/scheduling/samples/page.tsx",import.meta.url),"utf8");
 assert.match(page,/next==="Loops"\?"Loop"/);
 assert.match(page,/view==="Loop"\?<SampleLoops/);
 assert.match(page,/view==="Loop"\?projectSampleLoops\(sample.rows,shown,sample.grade\)/);
 assert.match(page,/entries.map\(entry=><span key=\{entry.id\} className="sc-print-check"/);
 assert.match(page,/row.guidance==="Guided"\|\|row.guidance==="Partly Guided"/);
 assert.match(page,/planSampleLoopColumns\(groups,orientation==="landscape"\?3:2\)/);
 assert.match(page,/fill=\{!!afternoon\}/);
 const css=readFileSync(new URL("../app/scheduling/samples/samples.css",import.meta.url),"utf8");
 assert.match(css,/@media screen and \(min-width:851px\)\s*\{\s*\.sc-sample-loop-columns\.is-balanced\s*\{align-items:stretch\}/);
 assert.match(css,/\.sc-sample-loop-columns\.is-balanced > \.sc-sample-loop-column > \.sc-sample-loop-panel \{flex:1 0 auto\}/);
 assert.doesNotMatch(page,/allowLoops=\{false\}/);
});

test("science rotates through grade eight, and afternoon work is one related, balanced panel",()=>{
 const days=["Monday","Tuesday","Wednesday","Thursday","Friday"];let i=0;
 const row=(title,subject,day,minutes,period="Morning",extra={})=>({id:String(++i),title,subject,day,minutes,period,recommendationPeriod:period,position:i,...extra});
 const rows=[
  ...days.map(day=>row("General Science & Labs","Science",day,30)),
  row("General Science & Labs","Science","Friday",45,"Afternoon",{recommendationPeriod:"Either"}),
  row("Natural History","Science","Monday",15),
  row("Dictation","English","Monday",15),row("Grammar","English","Tuesday",15),row("Grammar","English","Thursday",15),row("Dictation","English","Friday",15),
  row("General Lit.","Literature","Tuesday",20),row("Shakespeare","Literature","Friday",20),
  row("Latin","Latin","Monday",30),row("Latin","Latin","Wednesday",30),
  row("Story of Arithmetic","Math","Tuesday",15,"Morning",{recommendationPeriod:"Either"}),
  row("Math Games","Math","Monday",15,"Afternoon"),
  row("Outdoor Work — Notebook","Science","Tuesday",15,"Afternoon"),
  row("Outdoor Work — Walks/Scouting","Science","Wednesday",30,"Afternoon"),
  row("Handicrafts","Life Skills","Monday",30,"Afternoon"),row("Keyboarding","Life Skills","Tuesday",30,"Afternoon"),
  row("Art","Art","Wednesday",30,"Afternoon"),row("Community Read Alouds","Literature","Thursday",20,"Afternoon"),
  row("Afternoon Listening","Music","Friday",10,"Afternoon"),
 ];
 for(let grade=1;grade<=8;grade++){
  const groups=projectSampleLoops(rows,["Morning","Afternoon"],grade),science=groups.find(g=>g.id==="science"),afternoon=groups.find(g=>g.id==="afternoon");
  assert.equal(science.activities.find(a=>a.row.title==="Natural History").entries.length,1);
  assert.equal(science.activities.filter(a=>a.row.title==="General Science & Labs").flatMap(a=>a.entries).length,6);
  assert.ok(afternoon.activities.some(a=>a.row.title==="Story of Arithmetic"));
  assert.equal(groups.filter(g=>g.id.startsWith("afternoon")).length,1);
  assert.deepEqual(groups.flatMap(g=>g.activities.flatMap(a=>a.entries.map(r=>r.id))).sort(),rows.map(r=>r.id).sort());
 }
 const grade9=projectSampleLoops(rows,["Morning","Afternoon"],9);
 assert.equal(grade9.find(g=>g.id==="daily").activities.filter(a=>a.row.title==="General Science & Labs").flatMap(a=>a.entries).length,6);
 assert.ok(grade9.some(g=>g.title==="English & Latin"||g.title==="Literature & Latin"));
 const afternoon=grade9.find(g=>g.id==="afternoon");
 const columns=planSampleLoopActivities(afternoon.activities,true,"afternoon");
 assert.equal(columns.length,2);
 assert.deepEqual(columns.flat().map(a=>a.id).sort(),afternoon.activities.map(a=>a.id).sort());
 assert.ok(columns.some(c=>["Math Games","Story of Arithmetic","Outdoor Work — Notebook","Outdoor Work — Walks/Scouting"].every(t=>c.some(a=>a.row.title===t))));
 assert.ok(columns.some(c=>["Art","Handicrafts","Keyboarding"].every(t=>c.some(a=>a.row.title===t))));
 const modern=projectSampleLoops([row("French Picture Study","Modern Language","Monday",20),row("French Literature","Modern Language","Tuesday",20),row("Sewing","Life Skills","Wednesday",20),row("Sloyd","Life Skills","Thursday",20)],["Morning","Afternoon"],4);
 assert.equal(modern.find(g=>g.id==="languages").title,"Modern Language");
 assert.equal(modern.find(g=>g.id==="life-skills").title,"Life Skills");
});

test("loop printing fits measured whole cards, balances columns and never loses a loop",async()=>{
 const {planLoopPrintPages}=await import("../app/scheduling/samples/loop-print.mjs");
 const groups=[{id:"daily",height:90},...Array.from({length:7},(_,i)=>({id:"loop"+i,height:65+i*9})),{id:"afternoon",height:120}];
 const ids=pages=>pages.flatMap(p=>[p.top,...p.columns.flat(),p.bottom].filter(Boolean));
 const one=planLoopPrintPages(groups,700,8);
 assert.equal(one.length,1);
 assert.equal(one[0].top,"daily");assert.equal(one[0].bottom,"afternoon");
 assert.deepEqual(ids(one).sort(),groups.map(g=>g.id).sort());
 assert.ok(one[0].used<=700);
 const split=planLoopPrintPages(groups,350,8);
 assert.ok(split.length>1);
 assert.equal(split[0].top,"daily");assert.equal(split.at(-1).bottom,"afternoon");
 assert.deepEqual(ids(split).sort(),groups.map(g=>g.id).sort());
 assert.ok(split.every(p=>p.used<=350));
 assert.equal(planLoopPrintPages(groups,80,8),null);
 assert.deepEqual(planLoopPrintPages([{id:"afternoon",height:90}],120,8),[{top:null,columns:[[],[]],bottom:"afternoon",used:90}]);
});
test("sample loop print preview uses the current projection, one box per session and optional guidance without independent symbols",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const page=read("app/scheduling/samples/page.tsx"),preview=read("app/scheduling/samples/SampleLoopPrintPreview.tsx"),css=read("app/scheduling/samples/samples.css");
 assert.match(page,/showPrint&&view==="Loop"&&<SampleLoopPrintPreview sample=\{sample\} groups=\{loopGroups\}/);
 assert.match(preview,/entries.map\(entry=><span className="sc-loop-paper-check"/);
 assert.match(preview,/row.guidance==="Guided"\|\|row.guidance==="Partly Guided"/);
 assert.match(preview,/planSampleLoopActivities\(group.activities,wide,group.id,/);
 assert.match(preview,/planLoopPrintPages\(measured,capacity,GAP,portrait\?2:3\)/);
 assert.match(preview,/disabled=\{!matching\|\|overflow\}/);
 assert.match(preview,/kind="Loop Schedule"/);
 assert.match(css,/\.sc-loop-paper-card \{break-inside:avoid\}/);
 assert.match(css,/\.sc-loop-paper-activity-column \{[^}]*grid-template-columns:max-content minmax\(0,max-content\)/);
 assert.match(css,/\.sc-loop-paper-row \{[^}]*grid-column:1\/-1;grid-template-columns:subgrid/);
 assert.match(css,/min\(var\(--loop-check-width\),var\(--loop-check-limit\)\)/);
 assert.match(css,/\.sc-loop-paper\.is-spread-sheet \{--loop-check-limit:87px\}/);
 assert.match(preview,/Math.max\(1,\.\.\.column.map\(a=>a.entries.length\)\)\*15-3/);
 assert.doesNotMatch(preview,/Math.min\(5,Math.max\(1,\.\.\.column.map/);
});

test("official sample loops use stable Alveary brand colors across grades and filters",()=>{
 let i=0;
 const row=(title,subject,period="Morning",recommendationPeriod=period,day="Monday")=>({id:String(++i),title,subject,period,recommendationPeriod,day,minutes:15,position:i});
 const rows=[
  ...["Monday","Tuesday","Wednesday","Thursday","Friday"].map(day=>row("Math Lessons","Math","Morning","Morning",day)),
  row("Old Testament","Bible"),row("New Testament","Bible"),
  row("Grammar","English"),row("Dictation","English"),row("Latin","Latin"),row("Latin","Latin","Afternoon","Either"),
  row("History","History"),row("Ancient History","History"),row("Geography","Geography"),
  row("Art","Art"),row("Picture Study","Art"),row("Composer Study","Music"),row("Folk Songs","Music"),
  row("Outdoor Work — Notebook","Science","Afternoon"),row("Afternoon Listening","Music","Afternoon")
 ];
 const groups=projectSampleLoops(rows,["Morning","Afternoon"],7);
 const get=id=>groups.find(g=>g.id===id);
 assert.equal(get("daily").color,"#fbfbf9");assert.equal(get("daily").colorMode,"full");
 assert.equal(get("afternoon").color,"#7b8b7f");assert.equal(get("afternoon").colorMode,"header");
 assert.equal(get("bible").color,"#babbac");
 assert.equal(get("history").color,"#adb58f");
 assert.equal(get("fine-arts").color,"#babbac");
 for(let grade=1;grade<=12;grade++)assert.equal(projectSampleLoops([...rows,row("Art 2","Art"),row("Art 3","Art")],["Morning","Afternoon"],grade).find(g=>g.id==="fine-arts").color,"#babbac");
 const brandColors=new Set(["#fbfbf9","#babbac","#bdc5bf","#adb58f","#dee1d2","#cecfbd","#7b8b7f"]);
 assert.ok(groups.every(g=>brandColors.has(g.color)));
 assert.ok(groups.filter(g=>g.id!=="daily").every(g=>g.colorMode==="header"));
 const morning=projectSampleLoops(rows,["Morning"],7);
 assert.ok(morning.every(g=>g.color===get(g.id).color));
});

test("loop print color modes and writing panels respect selected appearance and safe spare space",async()=>{
 const {loopPaperColorMode}=await import("../app/scheduling/samples/loop-print.mjs");
 const {planPaperWritingSpace}=await import("../app/scheduling/samples/paper-writing.mjs");
 assert.equal(loopPaperColorMode({id:"daily",colorMode:"full"},"header"),"full");
 assert.equal(loopPaperColorMode({id:"afternoon",colorMode:"header"},"full"),"header");
 assert.equal(loopPaperColorMode({id:"science",colorMode:"full"}),"full");
 assert.equal(loopPaperColorMode({id:"science",colorMode:"header"},"full"),"full");
 assert.equal(loopPaperColorMode({id:"science",colorMode:"full"},"header"),"header");
 assert.equal(planPaperWritingSpace(600,530,true,true),null);
 assert.deepEqual(planPaperWritingSpace(600,508,true,true),{height:80,lines:2,sections:["Notes"]});
 assert.deepEqual(planPaperWritingSpace(600,484,true,true),{height:104,lines:3,sections:["Priorities","Goals","Notes"]});
 assert.deepEqual(planPaperWritingSpace(600,484,true,false),{height:104,lines:3,sections:["Notes"]});
 assert.equal(planPaperWritingSpace(600,300,false,true),null);
 const preview=readFileSync(new URL("../app/scheduling/samples/SampleLoopPrintPreview.tsx",import.meta.url),"utf8");
 assert.match(preview,/loopPaperColorMode\(group,options.colorTreatment\)/);
 assert.match(preview,/checklistDayTones\(group.color\)/);
 assert.match(readFileSync(new URL("../app/scheduling/samples/page.tsx",import.meta.url),"utf8"),/checklistDayTones\(group.color\)/);
 assert.match(preview,/planPaperWritingSpace\(capacity,page.used,options.notes,options.planning\)/);
 assert.match(preview,/value="full">Full block/);
 assert.match(preview,/<SamplePaperWritingSpace plan=\{writing\}/);
 const css=readFileSync(new URL("../app/scheduling/samples/samples.css",import.meta.url),"utf8");
 assert.match(css,/\.sc-paper-writing-check \{[^}]*width:11px;height:11px/);
});

test("paper-like sample views remember orientation and share it with the print planner",async()=>{
 const {planLoopPrintPages}=await import("../app/scheduling/samples/loop-print.mjs");
 const groups=[{id:"daily",height:100},...Array.from({length:8},(_,i)=>({id:"loop-"+i,height:100})),{id:"afternoon",height:100}];
 const landscape=planLoopPrintPages(groups,550,8,3);
 assert.equal(landscape.length,1);
 assert.equal(landscape[0].columns.length,3);
 assert.equal(landscape[0].top,"daily");assert.equal(landscape[0].bottom,"afternoon");
 assert.deepEqual(landscape[0].columns.flat().sort(),groups.slice(1,-1).map(g=>g.id).sort());
 assert.ok(landscape[0].used<=550);
 const digital=planSampleLoopColumns(groups.slice(1,-1).map(g=>({...g,activities:[]})),3);
 assert.equal(digital.length,3);
 assert.deepEqual(digital.flat().map(g=>g.id).sort(),groups.slice(1,-1).map(g=>g.id).sort());
 const defaults=normalizeSampleViewPreferences(null);
 assert.equal(defaults.loopPaperOrientation,"portrait");assert.equal(defaults.weeklyPaperOrientation,"portrait");
 assert.equal(normalizeSampleViewPreferences({weeklyPaperOrientation:"landscape"}).weeklyPaperOrientation,"landscape");
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const page=read("app/scheduling/samples/page.tsx"),css=read("app/scheduling/samples/samples.css");
 assert.match(page,/initialOrientation=\{loopPaperOrientation\}/);
 assert.match(page,/initialOrientation=\{view==="Weekly Planner"\?weeklyPaperOrientation:undefined\}/);
 assert.match(css,/\.sc-sample-paper-canvas\.is-landscape \{max-width:1242px\}/);
 assert.match(css,/\.sc-sample-loop-columns\.is-three \{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)\}/);
 assert.match(css,/\.sc-loop-paper:not\(\.is-spread-sheet\) :is\(\.sc-loop-paper-stacks,\.sc-loop-paper-probe-body\) \{grid-template-columns:repeat\(3,minmax\(0,1fr\)\)\}/);
 assert.match(css,/\.sc-loop-paper-card\.is-daily \{background:#fbfbf9/);
});

test("full-width sample loops support three columns without splitting session series",()=>{
 const activities=["Math Games","Story of Geometry","Outdoor Work — Notebook","Outdoor Work — Walks/Scouting","Art","Handicrafts","Keyboarding","Community Read Alouds","Afternoon Listening"].map((title,i)=>({id:String(i),row:{title,subject:i<2?"Math":i<4?"Science":i===4?"Art":i<7?"Life Skills":i===7?"Literature":"Music"},entries:[{id:String(i)}]}));
 const columns=planSampleLoopActivities(activities,true,"afternoon",3);
 assert.equal(columns.length,3);
 assert.deepEqual(columns.flat(),activities);
 assert.ok(columns.every(col=>col.length>0));
 const lab={id:"lab",row:{title:"Science Labs",subject:"Science"},entries:[{id:"lab"}]};
 const variant={...lab,id:"long-lab",entries:[{id:"long-lab"}]};
 const daily=[activities[0],lab,variant,activities[7],activities[8]];
 const compact=planSampleLoopActivities(daily,true,"daily",3);
 assert.deepEqual(compact.flat(),daily);
 assert.ok(compact.some(col=>col.includes(lab)&&col.includes(variant)));
 assert.equal(planSampleLoopActivities([lab,variant],true,"daily",3).length,1);
 assert.equal(planSampleLoopActivities(activities,false,"afternoon",3).length,1);
 assert.equal(planSampleLoopActivities(activities,true,"afternoon").length,2);
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const page=read("app/scheduling/samples/page.tsx"),preview=read("app/scheduling/samples/SampleLoopPrintPreview.tsx"),css=read("app/scheduling/samples/samples.css");
 assert.match(preview,/anchorVariants:AnchorColumns\[\]=\[\{daily:2,afternoon:2\},\{daily:3,afternoon:2\},\{daily:2,afternoon:3\},\{daily:3,afternoon:3\}\]/);
 assert.match(preview,/a.pages.length-b.pages.length/);
 assert.match(preview,/anchorColumns:matching.anchorColumns/);
 assert.match(page,/function SampleHeading[^\n]+aria-label="Paper orientation"/);
 assert.match(page,/wrapInsteadOfStack=\{wide\}/);
 assert.match(css,/\.sc-sample-loop-grid \.sc-sample-loop-panel\.sc-loop-header-color \{background:#fff/);
});

test("weekly checklist samples retain the print column split and wrap long titles",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const page=read("app/scheduling/samples/page.tsx"),css=read("app/scheduling/samples/samples.css"),print=read("app/scheduling/samples/SampleChecklistPrintPreview.tsx");
 const weekly=page.slice(page.indexOf("function ChecklistPeriod("),page.indexOf("function Checklist("));
 assert.match(weekly,/columns=period==="Morning"\?2:1,cut=Math.ceil\(rows.length\/columns\)/);
 assert.match(weekly,/rows.slice\(i\*cut,\(i\+1\)\*cut\)/);
 assert.doesNotMatch(weekly,/ResponsiveActivityRow/);
 assert.match(print,/columns=!term&&section.period==="Morning"\?2:1/);
 assert.match(css,/\.sc-sample-weekly-lesson-columns \{display:grid;grid-template-columns:repeat\(var\(--sample-weekly-columns\),minmax\(0,1fr\)\)/);
 assert.match(css,/\.sc-sample-weekly-lesson-title \{[^}]*overflow-wrap:anywhere/);
 assert.match(css,/@container checklist-days \(max-width:420px\)/);
});


test("paper-style digital schedule symbols use soft charcoal outlines and aligned spacing",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const shared=read("app/scheduling/scheduling.css"),sample=read("app/scheduling/samples/samples.css");
 assert.match(shared,/--sc-paper-symbol-ink:#505050/);
 assert.match(shared,/--sc-paper-symbol-gap:9px/);
 assert.match(shared,/\.sc-page :is\(\.sc-checklist-sheet,\.sc-agenda-sheet,\.sc-loop-zone,\.sc-sample-loop-panel\) \.sc-activity-details \.sc-guidance-glyph\.is-guided,\s*\.sc-page \.sc-sample-weekly-symbols \.sc-guidance-glyph\.is-guided \{background:transparent;border-color:currentColor;color:var\(--sc-paper-symbol-ink\);font-weight:500/);
 assert.doesNotMatch(sample,/\.sc-sample-loop-panel \.sc-activity-details \.sc-guidance-glyph\.is-guided \{background:transparent/);
 assert.match(shared,/\.sc-activity-actions>\.sc-activity-details \{margin-inline-start:calc\(var\(--sc-paper-symbol-gap\) - 5px\)\}/);
 assert.match(shared,/\.sc-loop-lesson-info>\.sc-activity-details \{margin-inline-start:calc\(var\(--sc-paper-symbol-gap\) - 3px\)\}/);
 assert.match(shared,/\.sc-sample-weekly-symbols \{padding-inline-start:calc\(var\(--sc-paper-symbol-gap\) - 5px\)\}/);
 assert.match(shared,/@container sc-agenda-sheet \(min-width:790px\) \{\s*\.sc-agenda-layout \{--sc-loop-body-size:13px/);
 assert.match(sample,/\.sc-checklist-paper\.has-checklist-symbols \.sc-checklist-paper-lesson-title \{padding-inline-end:8px\}/);
 assert.match(sample,/\.sc-loop-paper-title \{[^}]*padding-inline-end:6px;color:#292929/);
 assert.match(shared,/@container checklist-sheet \(min-width:620px\) \{\s*\.sc-checklist-sheet \.sc-weekly-sidebar-layout \{--sc-loop-body-size:13px\}/);
 assert.match(shared,/\.sc-guidance-glyph\.is-guided\{background:var\(--sc-teaching-color,#596e5e\)/);
 assert.match(sample,/\.sc-time-paper-timed \.sc-guidance-glyph\.is-guided \{background:transparent/);
 assert.match(shared,/\.sc-agenda-paper-table \.sc-agenda-paper-guidance\.is-guided \{background:transparent/);
});


test("counterpart navigation matches exact views without changing grade or unrelated preferences",()=>{
 const saved=normalizeSchedulePreferences({view:"Daily",lastGridView:"Daily",lastTimeView:"Blocks",lastChecklistView:"Term Agenda",desk:false});
 const sample=normalizeSampleViewPreferences({grade:8,view:"Blocks",filter:"Afternoon",weeklyPaperOrientation:"landscape"});
 for(const view of ["Weekly","Weekly Planner","Term Agenda","Timetable","Blocks","Loop"]){
  const toSample=new URL(scheduleCounterpartHref(view,"samples"),"https://example.com");
  const toBuilder=new URL(scheduleCounterpartHref(view,"builder"),"https://example.com");
  assert.equal(toSample.pathname,"/scheduling/samples");assert.equal(toBuilder.pathname,"/scheduling");
  const enteredSample=sampleEntryPreferences(toSample.searchParams.get("view"),sample);
  assert.equal(enteredSample.view,view);assert.equal(enteredSample.grade,8);assert.equal(enteredSample.filter,"Afternoon");assert.equal(enteredSample.weeklyPaperOrientation,"landscape");
  const enteredBuilder=scheduleEntryPreferences("time",saved,toBuilder.searchParams.get("view"));
  assert.equal(enteredBuilder.view,view);assert.equal(enteredBuilder.desk,false);
  assert.equal(consumeScheduleEntryStyle(toSample.href+"&grade=8#section"),"/scheduling/samples?grade=8#section");
 }
 assert.equal(scheduleCounterpartHref("Daily","samples"),scheduleCounterpartHref("Weekly","samples"));
 assert.equal(scheduleEntryPreferences("grid",saved).view,"Daily");
 assert.equal(scheduleEntryPreferences("checklist",saved,"invalid").view,"Term Agenda");
 assert.equal(sampleEntryPreferences("invalid",sample),sample);
 assert.equal(resolveSampleGrade([8,1,2],null,null),1);
 assert.equal(resolveSampleGrade([1,8],null,8),8);
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 assert.match(read("app/scheduling/page.tsx"),/ScheduleCounterpartLink view=\{view\} destination="samples"/);
 assert.match(read("app/scheduling/samples/page.tsx"),/ScheduleCounterpartLink view=\{view\} destination="builder"/);
 assert.match(read("app/scheduling/SchedulePresentation.tsx"),/href=\{scheduleCounterpartHref\(view,destination\)\}/);
});
