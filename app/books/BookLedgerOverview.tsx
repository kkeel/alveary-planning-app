"use client";
import {createPortal} from "react-dom";
import {useState,useRef,useEffect,type ReactNode} from "react";
import {ChevronDown,ChevronUp,X,ShoppingCart,Printer,Save,Library,Package,PackageCheck,Clock,AlertCircle} from "lucide-react";
import {usePlanningDesk} from "../components/PlanningDeskContext";
import {budgetTotals,ledgerQuickMatch,type LedgerQuick,type LedgerOverviewItem} from "./book-ledger-overview.mjs";
const money=(c:number)=>"$"+(c/100).toFixed(2);
export default function BookLedgerOverview({full=false,books,items,sharing,annualBudgetItems,budgetItems,quick,onQuick,controls,available=true}:{full?:boolean;books:{id:string}[];items:LedgerOverviewItem[];sharing:Map<string,{paths:string[];students:unknown[]}>;annualBudgetItems:LedgerOverviewItem[];budgetItems:LedgerOverviewItem[];quick:LedgerQuick|null;onQuick:(key:LedgerQuick|null)=>void;controls:ReactNode;available?:boolean}){
 const desk=usePlanningDesk(),focus=desk.bookTab,collapsed=desk.bookOverviewCollapsed[focus];
 const [detail,setDetail]=useState(false);
 const [slot,setSlot]=useState<HTMLElement|null>(null);
 useEffect(()=>{if(full)setSlot(document.getElementById("bk-full-overview-slot"));},[full]);
 const stickyRef=useRef<HTMLDivElement>(null);
 const expandedRef=useRef<HTMLDivElement>(null);
 const [overviewAway,setOverviewAway]=useState(false);
 useEffect(()=>{
  const sticky=stickyRef.current,scroller=sticky?.closest(".pd-body");
  if(!sticky)return;
  const scrollTarget=scroller??window;
  const measure=()=>{if(full){const toolbar=document.getElementById("bk-page-toolbar");const ledger=document.querySelector<HTMLElement>(".bp-full-ledger");if(toolbar&&ledger)ledger.style.setProperty("--bp-column-sticky-top",`${toolbar.getBoundingClientRect().bottom}px`);}setOverviewAway(!collapsed&&Boolean(expandedRef.current&&expandedRef.current.getBoundingClientRect().bottom<=sticky.getBoundingClientRect().bottom+2));};
  measure();
  scrollTarget.addEventListener("scroll",measure,{passive:true,capture:full});
  const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(measure):null;
  observer?.observe(sticky);const toolbar=full?document.getElementById("bk-page-toolbar"):null;if(toolbar)observer?.observe(toolbar);if(expandedRef.current)observer?.observe(expandedRef.current);
  return()=>{scrollTarget.removeEventListener("scroll",measure,full);observer?.disconnect();};
 },[collapsed,available,focus,detail,quick,slot,full]);
 const returnToFullOverview=()=>{const target=expandedRef.current??document.querySelector(".bp-full-ledger");const toolbar=document.getElementById("bk-page-toolbar");if(!target||!toolbar)return;const top=target.getBoundingClientRect().top-toolbar.getBoundingClientRect().bottom;window.scrollBy({top,behavior:"instant"});};
 const showOverview=()=>{
  const scroller=stickyRef.current?.closest(".pd-body");
  if(collapsed){desk.toggleBookOverview();scroller?.scrollTo({top:0,behavior:"instant"});if(full)returnToFullOverview();}
  else if(overviewAway){scroller?.scrollTo({top:0,behavior:"instant"});if(full)returnToFullOverview();}
  else desk.toggleBookOverview();
 };
 const count=(key:LedgerQuick)=>items.filter(i=>ledgerQuickMatch(i,key)).length;
 const budget=budgetTotals(budgetItems),projected=budget.total;
 const stats:{key:LedgerQuick;label:string;value:string|number}[]=focus==="books"?[{key:"all",label:"Resources",value:books.length},{key:"planning",label:"Still planning",value:new Set(items.filter(i=>i.status==="unset").map(i=>i.resourceId)).size}]:focus==="preparation"?[{key:"ready",label:"Ready",value:count("ready")},{key:"progress",label:"In progress",value:count("progress")},{key:"attention",label:"Needs attention",value:count("attention")}]:[{key:"spent",label:"Spent",value:money(budget.spent)},{key:"cart",label:"In Cart",value:money(budget.cart)},{key:"remaining",label:"Still to buy",value:money(budget.remaining)}];
 const breakdown=[{key:"purchase",label:"To purchase",Icon:ShoppingCart},{key:"print",label:"To print",Icon:Printer},{key:"save",label:"To save",Icon:Save},{key:"borrow",label:"To borrow",Icon:Library},{key:"in-cart",label:"In Cart",Icon:ShoppingCart},{key:"order-pending",label:"Ordered",Icon:Package},{key:"received",label:"Received",Icon:PackageCheck},{key:"backordered",label:"Backordered",Icon:Clock},{key:"requested",label:"Requested",Icon:Library},{key:"saved",label:"Saved",Icon:Save},{key:"printed",label:"Printed",Icon:Printer},{key:"unavailable",label:"Unavailable",Icon:AlertCircle}] as const;
 const nonzero=breakdown.filter(s=>count(s.key)>0);
 const toggle=(key:LedgerQuick)=>onQuick(quick===key?null:key);
 const activeLabel=quick==="unpriced"?"Unpriced": [...stats,...breakdown].find(s=>s.key===quick)?.label;
 const heading=<div className="bp-overview-sticky" ref={stickyRef}><div className="bp-overview-toolbar"><button className="bp-overview-heading" type="button" aria-expanded={available&&!collapsed&&!overviewAway} disabled={!available} onClick={showOverview}><strong>{!available?"My Books":(collapsed||overviewAway)?(focus==="books"?books.length+" resources":focus==="preparation"?count("ready")+" of "+items.length+" ready":money(projected)+" estimated"):(focus==="books"?"Book":focus==="budget"?"Budget":"Preparation")+" overview"}</strong>{available&&((collapsed||overviewAway)?<ChevronDown size={13}/>:<ChevronUp size={13}/>)}</button>{controls}</div>
 {quick&&<button type="button" className="bp-overview-active" onClick={()=>onQuick(null)}>Showing: {activeLabel??quick}<X size={12} aria-label="Clear quick filter"/></button>}</div>;
 return <section className="bp-mini-overview" aria-label={focus+" overview"}>
 {full&&slot?createPortal(heading,slot):heading}
 {available&&!collapsed&&<div className="bp-overview-expanded" ref={expandedRef}>
 {focus==="budget"&&<div className="bp-budget-total"><span>Total projected cost</span><strong>{money(projected)}</strong></div>}
 <div className="bp-overview-stats">{stats.map(s=><button key={s.key} type="button" aria-pressed={quick===s.key} onClick={()=>toggle(s.key)}><span>{s.label}</span><strong>{s.value}</strong></button>)}</div>
 {focus==="books"?<p>{books.filter(b=>{const c=sharing.get(b.id);return c&&(c.paths.length>1||c.students.length>1);}).length} shared resources</p>:focus==="preparation"?<><div className="bp-overview-progress" aria-label={count("ready")+" of "+items.length+" ready"}><span style={{width:100*count("ready")/Math.max(1,items.length)+"%",background:"var(--overview-ready)"}}/><span style={{width:100*count("progress")/Math.max(1,items.length)+"%",background:"var(--overview-progress)"}}/></div><div className="bp-overview-foot"><span>{count("ready")} of {items.length} ready</span>{nonzero.length>0&&<button type="button" aria-expanded={detail} onClick={()=>setDetail(v=>!v)}>Breakdown {detail?<ChevronUp size={12}/>:<ChevronDown size={12}/>}</button>}</div>{detail&&nonzero.length>0&&<div className="bp-overview-breakdown">{nonzero.map(({key,label,Icon})=><button type="button" key={key} aria-pressed={quick===key} onClick={()=>toggle(key)}><Icon size={12} aria-hidden="true"/><strong>{count(key)}</strong> {label.toLowerCase()}</button>)}</div>}</>:<><div className="bp-overview-progress" aria-label="Budget allocation"><span style={{width:100*budget.spent/Math.max(1,projected)+"%",background:"var(--overview-ready)"}}/><span style={{width:100*budget.cart/Math.max(1,projected)+"%",background:"var(--overview-progress)"}}/></div><div className="bp-overview-foot"><button type="button" aria-pressed={quick==="unpriced"} onClick={()=>toggle("unpriced")}>{budget.unpriced} unpriced purchases</button><button type="button" aria-expanded={detail} onClick={()=>setDetail(v=>!v)}>By term {detail?<ChevronUp size={12}/>:<ChevronDown size={12}/>}</button></div>{detail&&<div className="bp-budget-terms">{(["new1","new2","new3"] as const).map((term,i)=><button key={term} type="button" aria-pressed={desk.bookTerm===term} onClick={()=>desk.setBookTerm(desk.bookTerm===term?"all":term)}>Term {i+1}<strong>{money(budgetTotals(annualBudgetItems.filter(item=>item.term===i+1)).total)}</strong></button>)}</div>}{detail&&annualBudgetItems.some(i=>i.financial&&i.term===null)&&<p>Unassigned term: {money(budgetTotals(annualBudgetItems.filter(i=>i.term===null)).total)}</p>}</>}
 </div>}
 </section>;
}
