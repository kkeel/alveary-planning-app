"use client";
import {useId,useRef,useState} from "react";
import {ArrowDownUp,Settings2,ListChecks,UsersRound,CalendarDays,DollarSign,Check,RotateCcw} from "lucide-react";
import {usePlanningDesk} from "../components/PlanningDeskContext";
import FloatingChoiceMenu from "../components/FloatingChoiceMenu";
import BookPersonalFilter from "./BookPersonalFilter";
import BookTermPicker from "./BookTermPicker";
import type {BookPersonalFilters} from "./book-personal-filters.mjs";
import {bookTermLabel} from "./book-term-filter.mjs";
const fields=[{id:"preparation",label:"Preparation",Icon:ListChecks},{id:"connections",label:"Connections",Icon:UsersRound},{id:"terms",label:"Terms",Icon:CalendarDays},{id:"costs",label:"Budget",Icon:DollarSign}] as const;
const groups=[["status","Status"],["course","Course"],["book","Book"],["student","Student"],["preparation","Preparation"]] as const;
export default function BookLedgerToolbar({filters,students,confirmed,preparationAvailable}:{filters:BookPersonalFilters;students:{id:string;displayName:string}[];confirmed:boolean;preparationAvailable:boolean}){
 const desk=usePlanningDesk(),[menu,setMenu]=useState<"organize"|"display"|null>(null),id=useId();
 const organizeRef=useRef<HTMLButtonElement>(null),displayRef=useRef<HTMLButtonElement>(null);
 const group=groups.find(([key])=>key===desk.bookOrganize)?.[1]??"Status";
 return <div className="bp-ledger-toolbar">
 <button ref={organizeRef} type="button" className="planning-icon-control bp-ledger-tool" title={"Organize by "+group} aria-label={"Organize by "+group} aria-expanded={menu==="organize"} aria-controls={id+"-organize"} onClick={()=>setMenu(menu==="organize"?null:"organize")}><ArrowDownUp size={16}/></button>
 <FloatingChoiceMenu open={menu==="organize"} triggerRef={organizeRef} onDismiss={()=>setMenu(null)} id={id+"-organize"} label="Organize by" className="bp-ledger-menu"><strong>Organize by</strong>{groups.map(([key,label])=><button type="button" key={key} aria-pressed={desk.bookOrganize===key} onClick={()=>{desk.setBookOrganize(key);setMenu(null);organizeRef.current?.focus();}}>{label}{desk.bookOrganize===key&&<Check size={14}/>}</button>)}</FloatingChoiceMenu>
 {confirmed?<BookPersonalFilter compactTrigger className="bp-ledger-filter" value={filters} onChange={desk.setBookDeskFilters} students={students} preparationAvailable={preparationAvailable} term={desk.bookTerm} onTermChange={desk.setBookTerm} confirmed/>:<BookTermPicker className="bp-ledger-filter" value={desk.bookTerm} onChange={desk.setBookTerm}/>}
 <button ref={displayRef} type="button" className="planning-icon-control bp-ledger-tool" title="Display settings" aria-label="Display settings" aria-expanded={menu==="display"} aria-controls={id+"-display"} onClick={()=>setMenu(menu==="display"?null:"display")}><Settings2 size={16}/></button>
 <FloatingChoiceMenu open={menu==="display"} triggerRef={displayRef} onDismiss={()=>setMenu(null)} id={id+"-display"} label="Display settings" className="bp-ledger-menu"><strong>Display settings</strong>{fields.map(({id:field,label,Icon})=><button key={field} type="button" aria-pressed={desk.bookDisplay.includes(field)} onClick={()=>desk.toggleBookDisplay(field)}><Icon size={15}/><span>{label}</span>{desk.bookDisplay.includes(field)&&<Check size={14}/>}</button>)}<button type="button" className="bp-ledger-reset" onClick={desk.restoreBookDisplay}><RotateCcw size={13}/> Restore preset defaults</button></FloatingChoiceMenu>
 <span className="sr-only">Current term: {bookTermLabel(desk.bookTerm)}</span>
 </div>;
}
