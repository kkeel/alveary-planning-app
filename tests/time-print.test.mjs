import test from "node:test";
import assert from "node:assert/strict";
import {printClockWindows} from "../app/scheduling/time-print.mjs";
const lesson=(id,start,end)=>({row:{id},start,end});
test("uses a common clock across days and keeps every lesson segment",()=>{
 const section={start:480,end:810,cells:[{day:"Monday",minutes:330,lessons:[lesson("a",480,650),lesson("b",650,810)]},{day:"Tuesday",minutes:200,lessons:[lesson("c",480,680)]}]};
 const windows=printClockWindows(section);
 assert.equal(windows[0].start,480);
 assert.equal(windows.at(-1).end,810);
 assert.equal(windows[0].end,windows[1].start);
 for(const cell of section.cells)for(const original of cell.lessons){
  const pieces=windows.flatMap(w=>w.cells.find(c=>c.day===cell.day).lessons.filter(l=>l.row.id===original.row.id));
  assert.equal(pieces.reduce((n,l)=>n+l.visibleEnd-l.visibleStart,0),original.end-original.start);
  assert.equal(pieces[0].continued,false);
  assert.equal(pieces.at(-1).continues,false);
  for(const w of windows) for(const c of w.cells)for(const l of c.lessons){assert.ok(w.ticks.includes(l.visibleStart));assert.ok(w.ticks.includes(l.visibleEnd));}
 }
});
test("prefers a nearby common lesson boundary",()=>{
 const section={start:480,end:780,cells:[{day:"Monday",minutes:300,lessons:[lesson("a",480,640),lesson("b",640,780)]},{day:"Tuesday",minutes:300,lessons:[lesson("c",480,640),lesson("d",640,780)]}]};
 const windows=printClockWindows(section);
 assert.equal(windows[0].end,640);
 assert.ok(windows.every(w=>w.cells.every(c=>c.lessons.every(l=>!l.continued&&!l.continues))));
});
test("short afternoon and empty lanes keep the same clock grid",()=>{
 const windows=printClockWindows({start:840,end:875,cells:[{day:"Monday",minutes:35,lessons:[lesson("a",840,875)]},{day:"Tuesday",minutes:0,lessons:[]}]});
 assert.equal(windows.length,1);
 assert.deepEqual(windows[0].ticks,[840,855,870,875]);
 assert.deepEqual(windows[0].cells[1].lessons,[]);
});
