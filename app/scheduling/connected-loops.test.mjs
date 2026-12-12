import test from "node:test";
import assert from "node:assert/strict";
import {emptySchedule,addLoop,intentKey,commonLoopOptions,addConnectedLoopSession,disconnectLoopSession,remainingLoopInstances} from "./organization.mjs";
const members=["a","b","c"];
const candidate=(studentId,overrides={})=>({studentId,key:intentKey(JSON.stringify(["art",studentId]),"rec"),identity:"art",recommendationId:"rec",minutes:45,weekly:2,...overrides});
const candidates=members.map(s=>candidate(s));
const base=()=>addLoop(emptySchedule(),"fine","Fine Arts");
test("all participants must have an eligible matching resolved recommendation",()=>{
 assert.equal(commonLoopOptions(base(),"fine",members,candidates).length,1);
 assert.equal(commonLoopOptions(base(),"fine",members,candidates.slice(0,2)).length,0);
 assert.equal(commonLoopOptions(base(),"fine",members,[...candidates.slice(0,2),candidate("c",{minutes:20})]).length,0);
 assert.equal(commonLoopOptions(base(),"fine",members,[...candidates,candidates[0]]).length,0);
});
test("connected additions are atomic and count each student separately",()=>{
 const keys=candidates.map(c=>c.key);
 let s=addConnectedLoopSession(base(),"one","fine",members,candidates,keys);
 assert.equal(s.entries.length,3);
 assert.ok(s.entries.every(e=>e.sessionId==="one"));
 assert.equal(remainingLoopInstances(s,keys[0],2),1);
 s=addConnectedLoopSession(s,"two","fine",members,candidates,keys);
 assert.equal(s.entries.length,6);
 assert.equal(addConnectedLoopSession(s,"three","fine",members,candidates,keys),s);
 assert.equal(addConnectedLoopSession(base(),"one","fine",members,candidates,keys.slice(0,2)).entries.length,0);
});
test("disconnect preserves occurrence IDs, counts and order",()=>{
 const s=addConnectedLoopSession(base(),"one","fine",members,candidates,candidates.map(c=>c.key));
 const next=disconnectLoopSession(s,"one");
 assert.deepEqual(next.entries,s.entries.map(({sessionId,...entry})=>entry));
 assert.equal(next.weekday,s.weekday);
});
