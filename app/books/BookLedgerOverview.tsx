"use client";
import {useState} from "react";
import {ChevronDown,ChevronUp,X} from "lucide-react";
import {usePlanningDesk} from "../components/PlanningDeskContext";
import {ledgerQuickMatch,type LedgerQuick,type LedgerOverviewItem} from "./book-ledger-overview.mjs";
const money=(c:number)=>"$"+(c/100).toFixed(2);
export default function BookLedgerOverview({books,items,sharing,quick,onQuick}:{books:{id:string}[];items:LedgerOverviewItem[];sharing:Map<string,{paths:string[];students:unknown[]}>;quick:LedgerQuick|null;onQuick:(key:LedgerQuick|null)=>void}){
 const desk=usePlanningDesk(),focus=desk.bookTab,collapsed=desk.bookOverviewCollapsed[focus];
 const [detail,setDetail]=useState(false);
 const count=(key:LedgerQuick)=>items.filter(i=>ledgerQuickMatch(i,key)).length;
 const sum=(key:LedgerQuick)=>items.filter(i=>ledgerQuickMatch(i,key)).reduce((n,i)=>n+(i.estimate??0),0);
 const projected=sum("priced"),ordered=items.filter(i=>i.method==="purchase"&&ledgerQuickMatch(i,"ordered")).reduce((n,i)=>n+(i.estimate??0),0);
 const stats:{key:LedgerQuick;label:string;value:string|number}[]=focus==="books"?[{key:"all",label:"Resources",value:books.length},{key:"planning",label:"Still planning",value:new Set(items.filter(i=>i.status==="unset").map(i=>i.resourceId)).size}]:focus==="preparation"?[{key:"ready",label:"Ready",value:count("ready")},{key:"progress",label:"In progress",value:count("progress")},{key:"attention",label:"Needs attention",value:count("attention")}]:[{key:"priced",label:"Known estimate",value:money(projected)},{key:"purchase",label:"To buy",value:money(sum("purchase"))},{key:"unpriced",label:"Unpriced",value:count("unpriced")}];
 const breakdown:{key:LedgerQuick;label:string}[]=[{key:"purchase",label:"To purchase"},{key:"print",label:"To print"},{key:"save",label:"To save"},{key:"borrow",label:"To borrow"},{key:"ordered",label:"Ordered / received"},{key:"requested",label:"Requested"}];
 const toggle=(key:LedgerQuick)=>onQuick(quick===key?null:key);
 const activeLabel=[...stats,...breakdown].find(s=>s.key===quick)?.label;
 return <section className="bp-mini-overview" aria-label={focus+" overview"}>
 <button className="bp-overview-heading" type="button" aria-expanded={!collapsed} onClick={desk.toggleBookOverview}><strong>{focus==="books"?"Book":focus==="budget"?"Budget":"Preparation"} overview</strong>{collapsed&&<span>{focus==="books"?books.length+" resources":focus==="preparation"?count("ready")+" of "+items.length+" ready":money(projected)+" estimated"}</span>}{collapsed?<ChevronDown size={14}/>:<ChevronUp size={14}/>}</button>
 {!collapsed&&<>
 <div className="bp-overview-stats">{stats.map(s=><button key={s.key} type="button" aria-pressed={quick===s.key} onClick={()=>toggle(s.key)}><span>{s.label}</span><strong>{s.value}</strong></button>)}</div>
 {focus==="books"?<p>{books.filter(b=>{const c=sharing.get(b.id);return c&&(c.paths.length>1||c.students.length>1);}).length} shared resources</p>:focus==="preparation"?<><div className="bp-overview-progress" aria-label={count("ready")+" of "+items.length+" ready"}><span style={{width:100*count("ready")/Math.max(1,items.length)+"%"}}/></div><div className="bp-overview-foot"><span>{count("ready")} of {items.length} preparation items ready</span><button type="button" aria-expanded={detail} onClick={()=>setDetail(v=>!v)}>Breakdown {detail?<ChevronUp size={12}/>:<ChevronDown size={12}/>}</button></div>{detail&&<div className="bp-overview-breakdown">{breakdown.map(s=><button type="button" key={s.key} aria-pressed={quick===s.key} onClick={()=>toggle(s.key)}>{s.label}<strong>{count(s.key)}</strong></button>)}</div>}</>:<p>Ordered / received estimate: {money(ordered)}. Payments not tracked yet.</p>}
 </>}
 {quick&&<button type="button" className="bp-overview-active" onClick={()=>onQuick(null)}>Showing: {activeLabel??quick}<X size={12} aria-label="Clear quick filter"/></button>}
 </section>;
}
