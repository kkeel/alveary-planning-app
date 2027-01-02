import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const builder=read("app/scheduling/page.tsx");
const sample=read("app/scheduling/samples/page.tsx");
const presentation=read("app/scheduling/SchedulePresentation.tsx");
const css=read("app/scheduling/scheduling.css");
test("Rhythm card polish is shared, with explicit scope and read-only samples",()=>{
 const card=builder.slice(builder.indexOf("function weekdayCard("),builder.indexOf("function loopCard("));
 assert.match(card,/const rhythmScope=\["main","daily","quick","quick-day"\]\.includes\(scope\)/);
 assert.match(card,/rhythmScope\?" sc-rhythm-card":""/);
 assert.match(card,/onTitleClick=\{rhythmScope\?e=>showMenu/);
 assert.match(card,/actions=\{rhythmScope\?null:/);
 assert.match(card,/rhythmScope&&<div className="sc-rhythm-editor-heading"/);
 assert.match(card,/removeCard\(p\)/);
 assert.match(card,/durationMenu\(p.key,rhythmScope\)/);
 assert.match(presentation,/onTitleClick\?<button type="button" className="sc-lesson-title-trigger"/);
 assert.match(presentation,/\{title\}<\/button>:title/);
 assert.match(sample,/function Tile\(\{row,rhythm=false,timed=false\}/);
 const grid=sample.slice(sample.indexOf("function Grid("),sample.indexOf("function ChecklistPeriod("));
 assert.match(grid,/<Tile row=\{r\} rhythm\/>/);
 assert.equal((sample.match(/<Tile [^>]* rhythm\/>/g)||[]).length,1);
 assert.match(css,/\.sc-page \.sc-tile\.sc-rhythm-card \{\s*background:color-mix/);
});

test("Appearance is account-specific display state shared across sample and builder",async()=>{
 const {readScheduleAppearance,writeScheduleAppearance,schedulingPreferenceKey,normalizeScheduleAppearance}=await import("../app/scheduling/view-preferences.mjs");
 const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
 const a=schedulingPreferenceKey("a"),b=schedulingPreferenceKey("b");
 assert.equal(readScheduleAppearance(storage,a),"full");
 for(const mode of ["full","quiet","accent","mono"]){
  assert.equal(writeScheduleAppearance(storage,a,mode),true);
  assert.equal(readScheduleAppearance(storage,a),mode);
  assert.equal(readScheduleAppearance(storage,b),"full");
 }
 assert.equal(normalizeScheduleAppearance("unknown"),"full");
 assert.equal(writeScheduleAppearance(storage,null,"quiet"),false);
 assert.match(builder,/useScheduleAppearance\(preferenceKey\)/);
 assert.match(sample,/useScheduleAppearance\(schedulingPreferenceKey\(userId\)\)/);
 assert.match(builder,/data-schedule-appearance=\{scheduleAppearance\}/);
 assert.match(sample,/data-schedule-appearance=\{scheduleAppearance\}/);
 assert.match(css,/data-schedule-appearance="full"\] \{--sc-color-fill:10%;--sc-color-accent:60%\}/);
 assert.match(css,/data-schedule-appearance="quiet"\] \{--sc-color-fill:4%;--sc-color-accent:72%\}/);
 assert.match(css,/data-schedule-appearance="accent"\] \{--sc-color-fill:0%;--sc-color-accent:100%\}/);
 assert.match(builder,/timedScope\?" sc-timetable-appearance-card":""/);
 const print=read("app/scheduling/samples/SampleTimePrintPreview.tsx");
 const printCss=read("app/scheduling/samples/samples.css");
 const daily=read("app/scheduling/DailyPrintPreview.tsx");
 assert.match(print,/useState<ScheduleAppearance>\("accent"\)/);
 assert.match(daily,/useState<ScheduleAppearance>\("accent"\)/);
 assert.match(print,/blocks\?<select/);
 assert.match(printCss,/sc-time-paper-sheet:not\(\.sc-block-print\)/);
});
