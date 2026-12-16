import test from "node:test";
import assert from "node:assert/strict";
import {combinedOccurrenceIds} from "./desk-groups.mjs";
import {emptySchedule,addWeekday,moveWeekday,changeIntent} from "./organization.mjs";

const rows=[
 {id:"a1",key:"a",day:"Monday",section:"Morning"},
 {id:"b1",key:"b",day:"Monday",section:"Morning"},
 {id:"a2",key:"a",day:"Monday",section:"Morning"},
 {id:"b2",key:"b",day:"Monday",section:"Morning"},
 {id:"c1",key:"c",day:"Monday",section:"Morning"},
 {id:"b3",key:"b",day:"Tuesday",section:"Morning"},
 {id:"c2",key:"c",day:"Monday",section:"Afternoon"}
];
test("combined occurrences match day, period and ordinal without touching others",()=>{
 assert.deepEqual(combinedOccurrenceIds(rows,["a","b","c"],"a2"),["a2","b2"]);
 assert.deepEqual(combinedOccurrenceIds(rows,["a","b","c"],"b1"),["b1","a1","c1"]);
 assert.deepEqual(combinedOccurrenceIds(rows,["a"],"a1"),["a1"]);
});
test("moving one repeated occurrence preserves all other placements",()=>{
 const state={...emptySchedule(),weekday:rows};
 const next=combinedOccurrenceIds(rows,["a","b","c"],"a2").reduce((s,id)=>moveWeekday(s,id,"Friday","Afternoon"),state);
 assert.deepEqual(next.weekday.filter(p=>p.day==="Friday").map(p=>p.id),["a2","b2"]);
 assert.deepEqual(next.weekday.filter(p=>p.day!=="Friday"),rows.filter(p=>!["a2","b2"].includes(p.id)));
});
test("group preference edits leave occurrences intact",()=>{
 const state={...emptySchedule(),weekday:rows};
 const next=["a","b"].reduce((s,key)=>changeIntent(s,key,{minutes:35,guidance:"Guided"}),state);
 assert.equal(next.intentions.a.minutes,35);
 assert.deepEqual(next.intentions.a,next.intentions.b);
 assert.equal(next.weekday,state.weekday);
 assert.equal(next.intentions.c,undefined);
});
