import test from "node:test";
import assert from "node:assert/strict";
import {emptySchedule,addLoop,dailyWorkId,intentKey,allocateLoopInstances,remainingLoopInstances,groupLoopInstances,moveLoopInstances,removeLoopEntry,addWeekday} from "./organization.mjs";
const key=intentKey(JSON.stringify(["art","student"]), "rec");
const base=()=>addLoop(addLoop(emptySchedule(),"fine","Fine arts","student"),"other","Other","student");
test("daily allocates remaining occurrences, independent of weekday placements",()=>{
 let s=addWeekday(base(),"w",key,"Monday","Morning");
 s=allocateLoopInstances(s,"a",key,"fine",5);
 s=allocateLoopInstances(s,"d",key,dailyWorkId,5);
 assert.equal(s.entries.length,5);assert.equal(s.entries.filter(e=>e.loopId===dailyWorkId).length,4);assert.equal(s.weekday.length,1);
 assert.equal(remainingLoopInstances(s,key,5),0);
 assert.equal(allocateLoopInstances(s,"extra",key,"fine",5).entries.length,5);
});
test("repeated loop adds group, moving and removing preserve counts",()=>{
 let s=allocateLoopInstances(base(),"a",key,"fine",2);
 s=allocateLoopInstances(s,"b",key,"fine",2);
 assert.equal(groupLoopInstances(s.entries)[0].length,2);
 s=moveLoopInstances(s,["a"],"other");assert.equal(s.entries.length,2);
 s=removeLoopEntry(s,"b");assert.equal(remainingLoopInstances(s,key,2),1);
});
test("student scope and unknown frequency",()=>{
 let s=addLoop(base(),"private","Private","another");
 assert.equal(allocateLoopInstances(s,"a",key,"private",5).entries.length,0);
 assert.equal(allocateLoopInstances(s,"a",key,dailyWorkId,null).entries.length,1);
});
