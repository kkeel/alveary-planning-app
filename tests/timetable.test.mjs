import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {intentKey} from "../app/scheduling/organization.mjs";
import {resolveDailyAlignment,teacherOverlapKey} from "../app/scheduling/daily-alignment.mjs";
import {clockMinute,clockValue,clockLabel,timetableTrackMinutes,timetableFreeSlots,weeklyClockWindow,timetablePeriods,setTimetableStart,elapsedClock} from "../app/scheduling/timetable.mjs";
import {normalizeSchedulePreferences,scheduleEntryPreferences,schedulingPreferenceKey,readDismissedTeacherOverlaps,rememberDismissedTeacherOverlaps} from "../app/scheduling/view-preferences.mjs";
const row=(id,name,s)=>({id,key:intentKey(JSON.stringify([name,s]),"row"),day:"Monday",section:"Morning"});
const rows=[row("a1","math","a"),row("b1","read","b"),row("a2","art","a"),row("b2","art","b"),row("a3","poetry","a")];
const input={rows,studentIds:["a","b"],batches:[{keys:[rows[2].key,rows[3].key]}],day:"Monday",section:"Morning",duration:k=>k===rows[0].key?30:k===rows[1].key?20:k===rows[4].key?5:15,spacing:[]};
test("clock times use real minute offsets and never overlap morning/afternoon",()=>{
 assert.equal(clockMinute("08:35"),515);assert.equal(clockMinute("24:00"),null);assert.equal(clockValue(515),"08:35");assert.equal(clockLabel(780),"1:00 PM");
 const morning=resolveDailyAlignment(input),afternoon=resolveDailyAlignment({...input,section:"Afternoon"});
 assert.equal(elapsedClock(morning),50);assert.equal(timetablePeriods(morning,afternoon,"08:30","09:00").Afternoon.start,560);
 assert.equal(timetablePeriods(morning,afternoon,"08:30","09:00").afternoonDelayed,true);
 assert.equal(timetablePeriods(morning,afternoon,"23:30","23:55").Morning,null);
});
test("start adjustment preserves shared occurrences, existing order and unrelated gaps",()=>{
 const result=setTimetableStart(input,"a2",40,"new");assert.equal(result.error,null);
 const aligned=resolveDailyAlignment({...input,spacing:result.spacing});assert.equal(aligned.nodes.find(n=>n.placementIds.includes("b2")).start,40);assert.equal(aligned.nodes.find(n=>n.placementIds.includes("a3")).start,55);
 assert.equal(input.spacing.length,0);assert.equal(result.spacing.length,2);
 const earlier=setTimetableStart({...input,spacing:result.spacing},"a2",30,"earlier");assert.equal(earlier.error,null);
 assert.equal(resolveDailyAlignment({...input,spacing:earlier.spacing}).nodes.find(n=>n.placementIds.includes("a2")).start,30);
 assert.ok(setTimetableStart(input,"a2",25,"invalid").error);
 assert.ok(setTimetableStart({...input,duration:()=>0},"a2",40,"unknown").error);
});
test("Time entry and browser preferences are validated without draft mutation",()=>{
 const prefs=normalizeSchedulePreferences({view:"Timetable",clockMorning:"07:45",clockAfternoon:"25:00"});
 assert.equal(prefs.view,"Timetable");assert.equal(prefs.clockMorning,"07:45");assert.equal(prefs.clockAfternoon,"13:00");assert.equal(scheduleEntryPreferences("time",prefs).view,"Timetable");
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const builder=read("app/scheduling/page.tsx"),sample=read("app/scheduling/samples/page.tsx"),board=read("app/scheduling/TimetableBoard.tsx");
 assert.match(builder,/view==="Timetable"&&timetableView/);assert.match(builder,/setTimetableStart\(input,p.id,target-period.start/);
 assert.doesNotMatch(sample,/allowTime=\{false\}/);assert.match(sample,/SampleTimetableBoard sample=\{sample\}/);assert.match(sample,/projectSampleTimetable/);assert.match(board,/CLOCK_SCALE/);assert.match(board,/contiguousRuns/);assert.match(builder,/Blocks — schedule service update required/);assert.match(builder,/view==="Blocks"&&blocksAvailable&&blocksView/);assert.equal(normalizeSchedulePreferences({view:"Blocks"}).view,"Blocks");
});

test("timetable uses the inactive switch palette and keeps the selectors uncluttered",()=>{
 const builder=readFileSync(new URL("../app/scheduling/page.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/scheduling/scheduling.css",import.meta.url),"utf8");
 assert.doesNotMatch(builder,/Projected clock times · start-of-period settings/);
 assert.match(css,/\.sc-view-switch \{[^}]*background:var\(--sc-inactive-switch-bg\)/);
 assert.match(css,/\.sc-view-switch button \{[^}]*color:var\(--sc-inactive-switch-ink\)/);
 assert.match(css,/\.sc-timetable-period-heading \{[^}]*background:var\(--sc-inactive-switch-bg\);color:var\(--sc-inactive-switch-ink\)/);
});
test("conflict review restores the standard desk and clears its mode when the last review item is resolved",()=>{
 const builder=readFileSync(new URL("../app/scheduling/page.tsx",import.meta.url),"utf8");
 assert.match(builder,/const reviewOnly=reviewRequested&&reviewIds\.size>0;/);
 assert.match(builder,/useEffect\(\(\)=>\{if\(reviewRequested&&reviewIds\.size===0\)setReviewOnly\(false\);\},\[reviewRequested,reviewIds\.size\]\);/);
 assert.match(builder,/\{reviewIds\.size>0&&<div className="sc-review-strip"/);
 assert.match(builder,/if\(reviewOnly&&!reviewIds\.has\(a\.identity\)\)continue;/);
 assert.match(builder,/setReviewOnly\(!reviewOnly\)/);
 assert.doesNotMatch(builder,/All caught up/);
});

test("one day frame owns the student headings and horizontal scroll for both periods",()=>{
 const builder=readFileSync(new URL("../app/scheduling/page.tsx",import.meta.url),"utf8");
 const board=readFileSync(new URL("../app/scheduling/TimetableBoard.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/scheduling/scheduling.css",import.meta.url),"utf8");
 assert.match(builder,/<TimetableDayFrame students=\{shownStudents\} headingAction=\{s=>weekQuickLookAction\(day,s,"Timetable"\)\} headingTotals=\{s=>timetableHeadingTotals\(day,s.id\)\} topControls=\{<div className="sc-block-day-bar">\{dayHeading\}[\s\S]*periodFilter==="Both"\|\|periodFilter===section/);
 assert.equal((board.match(/className="sc-timetable-headers"/g)||[]).length,1);
 assert.match(board,/headings\.current\.scrollLeft=e\.currentTarget\.scrollLeft/);
 assert.match(css,/\.sc-timetable-sticky \{position:sticky;top:calc\(var\(--sc-shell-top/);
 assert.match(builder,/className="sc-timetable-day-trigger" aria-label=\{"Schedule day: "\+day\}/);
 assert.doesNotMatch(builder,/sc-timetable-settings/);
 assert.match(board,/<PeriodStartField section=\{label\?\?section\} goal=\{startGoal\}/);
 assert.match(builder,/onStartChange=\{editStart\}/);assert.match(builder,/saveFamilyBlocks\(\(practice.blocks\?\?\[\]\).map/);
 assert.doesNotMatch(board,/className="sc-timetable-add"|className="sc-timetable-period-add"|onAdd:\(\)=>void/);
 assert.doesNotMatch(builder,/needsBlockTiming|Additional blocks and start targets are not yet reflected/);
 assert.match(builder,/if\(!g\)return daySection\(day,section,sid,scope\)/);
 const lane=builder.slice(builder.indexOf(" function daySection("),builder.indexOf(" function weekTotals("));
 assert.match(lane,/className="sc-add-inline"/);
 assert.doesNotMatch(lane,/scope!=="timetable"/);
 assert.match(board,/dragging\|\|lanes\.some\(l=>l\?\.unresolvedSpacing\.length\)/);
 assert.match(builder,/picker\.chooseStudent&&shownStudents\.length>1/);
 assert.match(board,/onAddAt\(lane\.studentId,clock\.start\+t\)/);
 assert.match(builder,/setTimetableStart\(adjusted,placement\.id,picker\.startMinute-period\.start/);
});

test("a new activity in an unused clock slot uses real open time, not a duplicate schedule",()=>{
 const extra=row("b3","writing","b");
 const withActivity={...input,rows:[...rows,extra],duration:k=>k===extra.key?10:input.duration(k)};
 const result=setTimetableStart(withActivity,extra.id,60,"clock-slot");
 assert.equal(result.error,null);
 const projected=resolveDailyAlignment({...withActivity,spacing:result.spacing});
 assert.equal(projected.nodes.find(n=>n.placementIds.includes(extra.id)).start,60);
 assert.equal(projected.nodes.find(n=>n.placementIds.includes("b2")).start,30);
 assert.equal(elapsedClock(projected),70);
 assert.equal(setTimetableStart(withActivity,extra.id,35,"invalid-slot").spacing.length,0);
});

test("day menu uses regular-size options and period start controls save directly on completion",()=>{
 const builder=readFileSync(new URL("../app/scheduling/page.tsx",import.meta.url),"utf8");
 const board=readFileSync(new URL("../app/scheduling/TimetableBoard.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/scheduling/scheduling.css",import.meta.url),"utf8");
 assert.match(builder,/editing==="timetable-day"&&menu\(<div className="sc-inline-menu sc-timetable-day-menu"/);
 assert.match(css,/\.sc-timetable-day-menu>button \{[^}]*font-size:12px/);
 assert.doesNotMatch(builder,/sc-timetable-day-select/);
 assert.match(board,/<PeriodStartField section=\{label\?\?section\} goal=\{startGoal\} actual=\{clockMinute\(startGoal\)\}/);
 assert.match(board,/<PeriodStartField rail section=\{section\} goal=\{startGoal\} actual=\{clock.start\} onChange=\{onStartChange\}/);
 assert.equal((board.match(/onChange=\{onStartChange\}/g)||[]).length,2);
 assert.match(board,/ticks\.filter\(t=>t-clock\.start>=5\)/);
 assert.match(board,/if\(commit&&\(clockMinute\(value\)!==null\|\|optional&&value===""\)&&value!==goal\)onChange\(value\)/);
 assert.match(board,/onBlur=\{e=>finish\(e.currentTarget.value,true\)\}/);
 assert.match(board,/finish\(e.currentTarget.value,e.key==="Enter",true\)/);
 assert.doesNotMatch(board,/>Apply<|>Cancel<|Cancel start time edit/);
 assert.doesNotMatch(builder,/sc-timetable-start-menu|periodStartDraft/);
 assert.match(css,/\.sc-timetable-rail-start-input \{position:absolute/);
});

test("both timetable start controls update the shared foundational pair",()=>{
 const page=readFileSync(new URL("../app/scheduling/page.tsx",import.meta.url),"utf8");
 assert.match(page,/changeFoundationStart\(value,clockAfternoon\)/);
 assert.match(page,/changeFoundationStart\(clockMorning,value\)/);
 assert.match(page,/linkFoundationalPeriods\(s,morning,afternoon\)/);
});

test("the busiest timetable lane always has display-only room to add another lesson",()=>{
 const clock={start:480,end:550,elapsed:70};
 const height=timetableTrackMinutes(clock);
 assert.equal(height,80);
 assert.deepEqual(timetableFreeSlots(70,height,[0,10,20,30,40,50,60,70,80]),[{start:70,end:80}]);
 assert.equal(clock.end,550);
 assert.equal(timetableTrackMinutes(clock,true),110);
 assert.equal(timetableTrackMinutes({start:1435,elapsed:5,end:1440}),5);
 assert.deepEqual(timetableFreeSlots(5,5,[0]),[]);
 const offGrid={start:487,elapsed:70,end:557};
 const h=timetableTrackMinutes(offGrid);
 assert.deepEqual(timetableFreeSlots(70,h,[3,13,23,33,43,53,63,73]),[{start:70,end:80}]);
 const board=readFileSync(new URL("../app/scheduling/TimetableBoard.tsx",import.meta.url),"utf8");
 assert.match(board,/timetableTrackMinutes\(clock,dragging\)/);
 assert.match(board,/timetableFreeSlots\(freeStart,height-offset,offsets\)/);
});

test("Timetable and Blocks use the same day projection and shared editing dialog",()=>{
 const page=readFileSync(new URL("../app/scheduling/page.tsx",import.meta.url),"utf8");
 const blocks=readFileSync(new URL("../app/scheduling/FamilyBlocksBoard.tsx",import.meta.url),"utf8");
 assert.match(page,/resolveFamilyBlockDay\(alignmentInput/);
 assert.match(page,/const \{Morning:morning,Afternoon:afternoon\}=blockDay\(day\)/);
 assert.match(page,/projected=blocksAvailable\?blockDay\(day\):null/);
 assert.match(page,/groups.length\?groups.map\(render\)/);
 assert.match(page,/timetableBlockEditor.open\(anchor,g.block!/);
 assert.match(blocks,/useFamilyBlockEditor\(\{day,days,blocks,palette,afternoonGoal,save,sectionPreference,allowBoth:true\}\)/);
 assert.match(page,/dropAtClock\(e,day,section,sid,minute,bid\)/);
 assert.match(page,/openPicker\(section,sid,minute,bid\)/);
});

test("timetable section editing lives in the title menu and totals share its header",()=>{
 const board=readFileSync(new URL("../app/scheduling/TimetableBoard.tsx",import.meta.url),"utf8");
 const page=readFileSync(new URL("../app/scheduling/page.tsx",import.meta.url),"utf8");
 const control=readFileSync(new URL("../app/scheduling/SectionTitle.tsx",import.meta.url),"utf8");
 assert.match(board,/sc-timetable-aligned-heading[^\n]+<SectionTitle[^\n]+startControl=/);
 assert.match(board,/sc-day-section-totals[^\n]+students.map/);
 assert.doesNotMatch(board,/sc-timetable-block-edit|clockLabel\(clock.end\)/);
 assert.match(page,/timed\?<div className="sc-timetable-period-heading sc-week-section-heading sc-timetable-aligned-heading"/);
 assert.match(page,/startControl=\{timed&&/);
 assert.match(control,/Target start/);
 assert.match(control,/if\(onEdit&&trigger.current\)\{onEdit\(trigger.current\);return;\}/);
});

test("weekly quick looks reuse day layouts and distinguish card menus from the covered day",()=>{
 const page=readFileSync(new URL("../app/scheduling/page.tsx",import.meta.url),"utf8");
 const board=readFileSync(new URL("../app/scheduling/TimetableBoard.tsx",import.meta.url),"utf8");
 const blocks=readFileSync(new URL("../app/scheduling/FamilyBlocksBoard.tsx",import.meta.url),"utf8");
 assert.match(page,/mode:"week",surface/);
 assert.match(page,/weekQuickLookAction\(day,s,"Blocks"\)/);
 assert.match(page,/weekQuickLookAction\(day,s,"Timetable"\)/);
 assert.match(page,/weeklyQuickBoard\(surface,weeklyStudent\)/);
 assert.match(page,/timetableDaySections\(day,students,"quick-timetable",\{section,group:/);
 assert.match(page,/renderBlocksDay\(day,students,true,null,\{section,group:/);
 assert.match(page,/<WeeklyTimeRail window=\{window\}/);
 assert.match(blocks,/if\(contentOnly\)return/);
 assert.match(page,/weekdayCard\(p,sid,quick\?"quick-blocks":"blocks",names\)/);
 assert.match(page,/\{quickLookPanel\(\)\}\{timetableEditor\(\)\}/);
 assert.match(board,/n.shared\?\(allStudents\?\?students\).filter/);
 assert.match(blocks,/embedded\?content:<TimetableDayFrame/);
});

test("week-wide time windows align shorter and delayed days without altering schedules",()=>{
 const monday={start:420,end:570,elapsed:150},tuesday={start:420,end:620,elapsed:200},wednesday={start:435,end:545,elapsed:110};
 const clocks=[monday,tuesday,wednesday,null];
 assert.deepEqual(weeklyClockWindow(clocks),{start:420,height:210});
 assert.deepEqual(weeklyClockWindow(clocks,true),{start:420,height:240});
 assert.deepEqual(weeklyClockWindow([null]),null);
 assert.deepEqual(weeklyClockWindow([{start:1435,end:1440,elapsed:5}]),{start:1435,height:5});
 assert.equal(wednesday.start,435);
 const board=readFileSync(new URL("../app/scheduling/TimetableBoard.tsx",import.meta.url),"utf8");
 assert.match(board,/marginTop:\(start\+offset\)\*CLOCK_SCALE/);
 assert.match(board,/origin\+\(e.clientY-rect.top\)\/CLOCK_SCALE/);
 assert.match(board,/if\(weeklyLane&&minute<clock.start\)return null/);
});


test("timetable totals follow individual students and days, outside the clock geometry",()=>{
 const page=readFileSync(new URL("../app/scheduling/page.tsx",import.meta.url),"utf8");
 const board=readFileSync(new URL("../app/scheduling/TimetableBoard.tsx",import.meta.url),"utf8");
 assert.match(page,/flatMap\(section=>dayRows\(state,day,section,studentId\)\)/);
 assert.match(page,/headingTotals=\{s=>timetableHeadingTotals\(day,s.id\)\}/);
 assert.match(page,/students.length===1&&timetableHeadingTotals\(day,students\[0\].id\)/);
 assert.match(page,/totalPreference.excluded.includes\(totalGroupId\(p\)\)/);
 assert.match(page,/<DailyTotal label=/);
 assert.match(page,/headingAction=\{quick\?undefined:s=>weekQuickLookAction\(day,s,"Blocks"\)\} headingTotals=/);
 assert.match(board,/sc-timetable-heading-name[^\n]+headingTotals\(s\)/);
 assert.doesNotMatch(board,/sc-timetable-student-totals/);
});

test("section visibility is independent of daily workload selection and uses stable section IDs",()=>{
 const page=readFileSync(new URL("../app/scheduling/page.tsx",import.meta.url),"utf8");
 const board=readFileSync(new URL("../app/scheduling/TimetableBoard.tsx",import.meta.url),"utf8");
 const blocks=readFileSync(new URL("../app/scheduling/FamilyBlocksBoard.tsx",import.meta.url),"utf8");
 const control=readFileSync(new URL("../app/scheduling/SectionTitle.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/scheduling/scheduling.css",import.meta.url),"utf8");
 assert.match(page,/preferenceKey\+":section-totals"/);
 assert.match(page,/const timeDisplay=sectionPreference.display\(sectionId,!timed\)/);
 assert.match(page,/const showSectionTotals=timeDisplay==="totals"\|\|timeDisplay==="both"/);
 assert.match(page,/showSectionStart\?<span className="sc-section-target-time"/);
 assert.match(page,/showSectionTotals&&weekdays\.map[^\n]+sc-week-lesson-totals/);
 assert.match(page,/showSectionTotals&&<div className="sc-week-block-duration"/);
 assert.match(board,/const timeDisplay=sectionPreference&&sectionId\?sectionPreference\.display\(sectionId,false\)/);
 assert.match(board,/const showSectionStart=!readOnlyStart&&timeDisplay==="start"/);
 assert.match(board,/const showSectionTotals=!!sectionTotals&&timeDisplay==="totals"/);
 assert.match(board,/\(showSectionStart\|\|showSectionTotals\)&&<div className="sc-day-section-totals"/);
 assert.match(blocks,/\(timeDisplay==="totals"\|\|timeDisplay==="both"\)&&<div className="sc-block-student-totals"/);
 assert.match(control,/Show section totals/);
 assert.match(control,/<SectionsDialog displayOnly/);
 assert.doesNotMatch(css,/sc-daily-total-trigger\.is-filtered\s*\{/);
 assert.match(css,/\.sc-week-block-duration,\.sc-week-lesson-totals,\.sc-block-duration,\.sc-day-section-totals \{[^}]*font-family:"DM Sans"[^}]*font-size:11px;font-weight:400/);
 assert.match(css,/\.sc-page button\.sc-daily-total-trigger,\.sc-quick-look button\.sc-daily-total-trigger \{[^}]*font-family:"DM Sans"[^}]*font-weight:400/);
 assert.match(css,/\.sc-timetable-period-label \.sc-section-title-trigger \{font-size:12px\}/);
});

test("builder and weekly timetable use the same rail width and separate Quick Look from totals",()=>{
 const page=readFileSync(new URL("../app/scheduling/page.tsx",import.meta.url),"utf8");
 const board=readFileSync(new URL("../app/scheduling/TimetableBoard.tsx",import.meta.url),"utf8");
 const css=readFileSync(new URL("../app/scheduling/scheduling.css",import.meta.url),"utf8");
 assert.match(page,/sc-time-student-look[^\n]+sc-timetable-heading-name[^\n]+<Search/);
 assert.match(board,/headingAction\?headingAction\(s\):<span[^\n]+headingTotals\(s\)/);
 assert.match(page,/timed\?"var\(--sc-time-rail-width\) "/);
 assert.match(board,/clockRail\?"var\(--sc-time-rail-width\)"/);
 assert.match(css,/--sc-time-rail-width:76px/);
 assert.match(css,/\.sc-week-quick-look\.is-timetable-quick-look>\.sc-preview \{margin-inline-start:var\(--sc-time-rail-width\)/);
 assert.match(css,/\.sc-timetable-aligned-heading \.sc-timetable-period-label \{[^}]*grid-column:1\/-1;grid-row:1/);
 assert.match(css,/\.sc-timetable-aligned-heading \.sc-section-title-trigger>span \{[^}]*white-space:normal/);
 assert.match(css,/\.sc-timetable-aligned-heading \.sc-day-section-totals \{grid-column:2;grid-row:2/);
 assert.match(page,/sc-week-lesson-totals[^\n]+gridColumn:i\+2,gridRow:2/);
 assert.match(page,/sc-section-target-time" style=\{\{gridColumn:"2 \/ -1",gridRow:2\}\}/);
});

test("teacher overlap dismissals persist per member and school year, but new conflicts remain visible",()=>{
 const data=new Map(),storage={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)};
 const key=schedulingPreferenceKey("member-a"),other=schedulingPreferenceKey("member-b");
 const first={id:"lesson-a"},second={id:"lesson-b"},third={id:"lesson-c"};
 const old=teacherOverlapKey("Monday","Morning",{first,second,minutes:20});
 const reversed=teacherOverlapKey("Monday","Morning",{first:second,second:first,minutes:20});
 const changed=teacherOverlapKey("Monday","Morning",{first,second,minutes:25});
 const newPair=teacherOverlapKey("Monday","Morning",{first,second:third,minutes:20});
 const anotherDay=teacherOverlapKey("Tuesday","Morning",{first,second,minutes:20});
 const initial=readDismissedTeacherOverlaps(storage,key);
 assert.deepEqual([...initial],[]);
 assert.deepEqual([...rememberDismissedTeacherOverlaps(storage,key,initial,[old])],[old]);
 const refreshed=readDismissedTeacherOverlaps(storage,key);
 assert.ok(refreshed.has(old));assert.ok(refreshed.has(reversed));
 assert.ok(!refreshed.has(changed));assert.ok(!refreshed.has(newPair));assert.ok(!refreshed.has(anotherDay));
 assert.equal(readDismissedTeacherOverlaps(storage,other).size,0);
 assert.equal(readDismissedTeacherOverlaps(storage,schedulingPreferenceKey("member-a","2028-29")).size,0);
 // A second tab with stale state must not undo the first tab's dismissal.
 rememberDismissedTeacherOverlaps(storage,key,initial,[newPair]);
 assert.deepEqual([...readDismissedTeacherOverlaps(storage,key)],[old,newPair]);
 assert.equal(readDismissedTeacherOverlaps(storage,null).size,0);
 data.set(key+":teacher-overlap-dismissals","invalid JSON");
 assert.equal(readDismissedTeacherOverlaps(storage,key).size,0);
 const unavailable={getItem(){throw Error("blocked")},setItem(){throw Error("blocked")}};
 assert.deepEqual([...rememberDismissedTeacherOverlaps(unavailable,key,refreshed,[changed])],[old,changed]);
});
test("teacher overlap review hydrates stored dismissals and remembers only dismissed relevant pairs",()=>{
 const page=readFileSync(new URL("../app/scheduling/page.tsx",import.meta.url),"utf8");
 assert.match(page,/useState<Set<string>>\(\(\)=>readDismissedTeacherOverlaps\(overlapPreferenceStorage\(\),preferenceKey\)\)/);
 assert.match(page,/rememberDismissedTeacherOverlaps\(overlapPreferenceStorage\(\),preferenceKey,dismissedTeacherOverlaps,keys\)/);
 assert.match(page,/!dismissedTeacherOverlaps.has\(teacherOverlapKey\(day,section,o\)\)/);
 assert.match(page,/dismissTeacherOverlaps\(relevant.map\(o=>teacherOverlapKey\(day,section,o\)\)\)/);
});
