import assert from "node:assert/strict";
import {emptySchedule,intentKey,studentForKey} from "../app/scheduling/organization.mjs";
import {moveDailyOccurrence,extendCombinedOccurrences,insertDailyOpening} from "../app/scheduling/daily-movement.mjs";
const key=(name,s)=>intentKey(JSON.stringify([name,s]),"row");
const p=(id,name,s,day="Monday",section="Morning")=>({id,key:key(name,s),day,section});
const batches=[{keys:[key("art","t"),key("art","h")]}];
const state={...emptySchedule(),weekday:[p("t1","math","t"),p("ta","art","t"),p("t2","reading","t"),p("h1","copy","h"),p("ha","art","h"),p("h2","science","h"),p("a1","math","a")]};
const move=(s,patch={})=>moveDailyOccurrence(s,{ids:["ta","ha"],day:"Monday",section:"Morning",studentIds:["t","a","h"],batches,duration:()=>20,...patch});
const lane=(s,sid,day="Monday",section="Morning")=>s.weekday.filter(p=>studentForKey(p.key)===sid&&p.day===day&&p.section===section).map(p=>p.id);
const earlier=move(state,{beforeId:"t1"});
assert.equal(earlier.reason,null);
assert.deepEqual(lane(earlier.state,"t"),["ta","t1","t2"]);
assert.deepEqual(lane(earlier.state,"h"),["ha","h1","h2"]);
assert.deepEqual(lane(earlier.state,"a"),["a1"]);
const later=move(state);
assert.deepEqual(lane(later.state,"t"),["t1","t2","ta"]);
assert.deepEqual(lane(later.state,"h"),["h1","h2","ha"]);
const another=move(state,{day:"Tuesday",section:"Afternoon"});
assert.equal(another.reason,null);
assert.deepEqual(lane(another.state,"t","Tuesday","Afternoon"),["ta"]);
assert.deepEqual(lane(another.state,"h","Tuesday","Afternoon"),["ha"]);
assert.deepEqual(lane(state,"t"),["t1","ta","t2"]);
assert.equal(move(state,{beforeId:"ha"}).state,state);
assert.equal(move(state,{ids:["ta","missing"]}).state,state);
const repeated={...state,weekday:[...state.weekday,p("other","art","t","Tuesday")]};
const rejected=move(repeated,{day:"Tuesday"});
assert.equal(rejected.state,repeated);
assert.match(rejected.reason,/repeated/);
console.log("Daily shared movement: atomic moves, independent order, nonadjacent participants and repeated occurrence safeguards passed");

// Add students to each existing lunch occurrence, preserving placement IDs and
// the shared lesson that follows lunch in the source lane.
{
 const lunchT=key("lunch","t"),lunchA=key("lunch","a"),lunchH=key("lunch","h");
 const s={...emptySchedule(),weekday:[p("tm","math","t"),p("tl","lunch","t"),p("ta","art","t"),p("am","math","a"),p("hm","math","h"),p("ha","art","h"),p("tl2","lunch","t","Tuesday","Afternoon")]};
 const nextBatches=[...batches,{keys:[lunchT,lunchA,lunchH]}];
 let n=0;
 const input={sourceKey:lunchT,newKeys:[lunchA,lunchH],studentIds:["t","a","h"],batches,nextBatches,duration:()=>20,newId:()=>"l"+(++n)};
 const result=extendCombinedOccurrences(s,input);
 assert.equal(result.reason,null);
 assert.deepEqual(lane(result.state,"t"),["tm","tl","ta"]);
 assert.deepEqual(lane(result.state,"h"),["hm","l2","ha"]);
 assert.deepEqual(lane(result.state,"a"),["am","l1"]);
 assert.deepEqual(lane(result.state,"a","Tuesday","Afternoon"),["l3"]);
 assert.deepEqual(lane(result.state,"h","Tuesday","Afternoon"),["l4"]);
 assert.equal(extendCombinedOccurrences(result.state,input).state,result.state);
 const moved=moveDailyOccurrence(result.state,{ids:["tl","l1","l2"],day:"Wednesday",section:"Morning",studentIds:input.studentIds,batches:nextBatches,duration:()=>20});
 assert.equal(moved.reason,null);
 assert.equal(moved.state.weekday.filter(p=>p.day==="Wednesday").length,3);
 assert.equal(s.weekday.length,7);
}
console.log("Custom activity students extend existing occurrences without changing unrelated lane order");

// A new combined custom activity can fill a selected Daily opening directly.
{
 const s={...emptySchedule(),weekday:[p("ta","art","t"),p("hm","math","h"),p("ha","art","h")]};
 const keys=["t","a","h"].map(s=>key("lunch",s));
 const result=insertDailyOpening(s,keys.map((key,i)=>({key,id:"lunch"+i})),{day:"Monday",section:"Morning",beforeId:"ta",studentId:"t",studentIds:["t","a","h"],batches:[...batches,{keys}],duration:k=>keys.includes(k)?10:20});
 assert.equal(result.reason,null);
 assert.deepEqual(lane(result.state,"t"),["lunch0","ta"]);
 assert.deepEqual(lane(result.state,"a"),["lunch1"]);
 assert.deepEqual(lane(result.state,"h"),["lunch2","hm","ha"]);
}
