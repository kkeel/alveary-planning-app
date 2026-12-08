"use client";
import {useId,useRef,useState} from "react";
import {ArrowDownUp,Settings2,ListChecks,UsersRound,CalendarDays,DollarSign,Check,RotateCcw} from "lucide-react";
import CourseIcon from "../components/CourseIcon";
import {Columns3} from "lucide-react";
import {usePlanningDesk} from "../components/PlanningDeskContext";
import FloatingChoiceMenu from "../components/FloatingChoiceMenu";
import BookPersonalFilter from "./BookPersonalFilter";
import BookTermPicker from "./BookTermPicker";
import type {BookPersonalFilters} from "./book-personal-filters.mjs";
import {bookTermLabel} from "./book-term-filter.mjs";
const fields=[{id:"preparation",label:"Preparation",Icon:ListChecks},{id:"connections",label:"Connections",Icon:UsersRound},{id:"terms",label:"Terms",Icon:CalendarDays},{id:"costs",label:"Budget",Icon:DollarSign}] as const;
const fullFields=[{id:"terms",label:"Terms",Icon:CalendarDays},{id:"courses",label:"Courses / Topics",Icon:CourseIcon},{id:"students",label:"Students",Icon:UsersRound},{id:"preparation",label:"Preparation",Icon:ListChecks},{id:"costs",label:"Budget",Icon:DollarSign}] as const;
const groups=[["status","Status"],["course","Course"],["book","Book"],["student","Student"],["preparation","Preparation"]] as const;
export default function BookLedgerToolbar({full=false,filters,students,confirmed,preparationAvailable}:{full?:boolean;filters:BookPersonalFilters;students:{id:string;displayName:string}[];confirmed:boolean;preparationAvailable:boolean}){
 const desk=usePlanningDesk(),[menu,setMenu]=useState<"organize"|"display"|null>(null),id=useId();
 const organizeRef=useRef<HTMLButtonElement>(null),displayRef=useRef<HTMLButtonElement>(null);
 const group=groups.find(([key])=>key===desk.bookOrganize)?.[1]??"Status";
 return <div className="bp-ledger-toolbar">
 <button ref={organizeRef} type="button" className="planning-icon-control bp-ledger-tool" title={"Organize by "+group} aria-label={"Organize by "+group} aria-expanded={menu==="organize"} aria-controls={id+"-organize"} onClick={()=>setMenu(menu==="organize"?null:"organize")}><ArrowDownUp size={16}/></button>
 <FloatingChoiceMenu open={menu==="organize"} triggerRef={organizeRef} onDismiss={()=>setMenu(null)} id={id+"-organize"} label="Organize by" className="bp-ledger-menu"><strong>Organize by</strong>{groups.map(([key,label])=><button type="button" key={key} aria-pressed={desk.bookOrganize===key} onClick={()=>{desk.setBookOrganize(key);setMenu(null);organizeRef.current?.focus();}}>{label}{desk.bookOrganize===key&&<Check size={14}/>}</button>)}</FloatingChoiceMenu>
 {confirmed?<BookPersonalFilter compactTrigger className="bp-ledger-filter" value={filters} onChange={desk.setBookDeskFilters} students={students} preparationAvailable={preparationAvailable} term={desk.bookTerm} onTermChange={desk.setBookTerm} confirmed/>:<BookTermPicker className="bp-ledger-filter" value={desk.bookTerm} onChange={desk.setBookTerm}/>}
 <button ref={displayRef} type="button" className="planning-icon-control bp-ledger-tool" title={full?"Columns":"Display settings"} aria-label={full?"Columns":"Display settings"} aria-expanded={menu==="display"} aria-controls={id+"-display"} onClick={()=>setMenu(menu==="display"?null:"display")}>{full?<Columns3 size={16}/>:<Settings2 size={16}/>}</button>
 <FloatingChoiceMenu open={menu==="display"} triggerRef={displayRef} onDismiss={()=>setMenu(null)} id={id+"-display"} label={full?"Columns":"Display settings"} className="bp-ledger-menu"><strong>{full?"Columns":"Display settings"}</strong>{full?fullFields.map(({id:field,label,Icon})=><button key={field} type="button" aria-pressed={desk.fullBookColumns.includes(field)} onClick={()=>desk.toggleFullBookColumn(field)}><Icon size={15}/><span>{label}</span>{desk.fullBookColumns.includes(field)&&<Check size={14}/>}</button>):fields.map(({id:field,label,Icon})=><button key={field} type="button" aria-pressed={desk.bookDisplay.includes(field)} onClick={()=>desk.toggleBookDisplay(field)}><Icon size={15}/><span>{label}</span>{desk.bookDisplay.includes(field)&&<Check size={14}/>}</button>)}<button type="button" className="bp-ledger-reset" onClick={full?desk.restoreFullBookColumns:desk.restoreBookDisplay}><RotateCcw size={13}/> {full?"Restore default columns":"Restore preset defaults"}</button></FloatingChoiceMenu>
 <span className="sr-only">Current term: {bookTermLabel(desk.bookTerm)}</span>
 </div>;
}
