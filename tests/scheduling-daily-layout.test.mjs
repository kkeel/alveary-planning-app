import assert from "node:assert/strict";
import {dailyLayout,contiguousRuns} from "../app/scheduling/daily-layout.mjs";
import {resolveDailyAlignment} from "../app/scheduling/daily-alignment.mjs";
import {intentKey} from "../app/scheduling/organization.mjs";
const key=(name,s)=>intentKey(JSON.stringify([name,s]),"row");
const p=(id,name,s)=>({id,key:key(name,s),day:"Monday",section:"Morning"});
const rows=[p("t1","math","t"),p("ta","art","t"),p("h1","copy","h"),p("ha","art","h"),p("a1","math","a")];
const minutes=new Map([[key("math","t"),90],[key("copy","h"),10],[key("art","t"),45],[key("art","h"),45],[key("math","a"),80]]);
const r=resolveDailyAlignment({rows,studentIds:["t","a","h"],batches:[{keys:[key("art","t"),key("art","h")]}],day:"Monday",section:"Morning",duration:k=>minutes.get(k)});
const layout=dailyLayout(r);
assert.deepEqual(layout.boundaries,[0,10,80,90,135]);
assert.ok(layout.tracks[0]>=48);
const expanded=dailyLayout(r,"expanded");
assert.deepEqual(expanded.boundaries,layout.boundaries);
assert.ok(expanded.tracks[1]>expanded.tracks[2]);
assert.ok(expanded.tracks.reduce((a,b)=>a+b,0)>layout.tracks.reduce((a,b)=>a+b,0));
assert.ok(layout.tracks[3]>=48);
assert.deepEqual(contiguousRuns(["t","a","h"],["t","h"]),[{start:0,end:1},{start:2,end:3}]);
assert.deepEqual(contiguousRuns(["t","h","a"],["t","h"]),[{start:0,end:2}]);
assert.equal(dailyLayout({...r,conflict:{nodeIds:[],placementIds:[],blockedNodeIds:[]}}),null);
assert.equal(dailyLayout({...r,nodes:[{...r.nodes[0],unknown:true}]}),null);
assert.deepEqual(dailyLayout({nodes:[],lanes:[],conflict:null}),{boundaries:[0],tracks:[]});
console.log("Daily layout: shared tracks, relative sizing, minimum card heights and nonadjacent groups passed");

const isolated=(minutes,shared)=>({conflict:null,lanes:[],nodes:[{start:0,end:minutes,minutes,shared,unknown:false}]});
for(const shared of [false,true]){
 assert.equal(dailyLayout(isolated(20,shared),"compact").tracks[0],dailyLayout(isolated(60,shared),"compact").tracks[0]);
 assert.ok(dailyLayout(isolated(60,shared),"expanded").tracks[0]>dailyLayout(isolated(20,shared),"expanded").tracks[0]);
}
