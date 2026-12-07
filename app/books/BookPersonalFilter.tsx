"use client";
import {useId,useRef,useState,type ReactNode} from "react";
import {SlidersHorizontal,ChevronDown,Check} from "lucide-react";
import FloatingChoiceMenu from "../components/FloatingChoiceMenu";
import {decisionOptions,emptyBookFilters,type BookPersonalFilters} from "./book-personal-filters.mjs";
import {bookTermLabel,type BookTerm} from "./book-term-filter.mjs";
const labels={unreviewed:"Unreviewed",use:"Use",have:"Have",need:"Need",borrow:"Borrow",not_using:"Not Using"};
type Section="terms"|"students"|"decisions";
export default function BookPersonalFilter({value,onChange,students,term,onTermChange,confirmed=false,className=""}:{value:BookPersonalFilters;onChange:(v:BookPersonalFilters)=>void;students:{id:string;displayName:string}[];term:BookTerm;onTermChange:(v:BookTerm)=>void;confirmed?:boolean;className?:string}){
 const [open,setOpen]=useState(false),[expanded,setExpanded]=useState<Section|null>(null),id=useId(),triggerRef=useRef<HTMLButtonElement>(null);
 const count=value.studentIds.length+value.decisions.length+(term==="all"?0:1);
 const decisions=decisionOptions.filter(s=>!confirmed||!["unreviewed","not_using"].includes(s));
 function dismiss(){setOpen(false);setExpanded(null);}
 function section(key:Section,label:string,summary:string,children:ReactNode){
  return <div className="bk-personal-group"><span>{label}</span><button type="button" className="bk-personal-section-trigger" aria-expanded={expanded===key} aria-controls={id+"-"+key} onClick={()=>setExpanded(v=>v===key?null:key)}><span>{summary}</span><ChevronDown size={13} aria-hidden="true"/></button>
  {expanded===key&&<div id={id+"-"+key} className="bk-personal-section-options">{children}</div>}</div>;
 }
 return <div className={"bk-personal-filter "+className}>
 <button type="button" ref={triggerRef} className={"cx-subject-select bk-personal-trigger"+(count?" has-value":"")} aria-label={"Personal book filters"+(count?", "+count+" selected":"")} aria-expanded={open} aria-controls={id} onClick={()=>{if(open)dismiss();else setOpen(true);}}><SlidersHorizontal size={13}/> My filters{count?" · "+count:""}<ChevronDown size={12}/></button>
 <FloatingChoiceMenu open={open} triggerRef={triggerRef} onDismiss={dismiss} id={id} label="Personal book filters" className="bk-personal-popover">
 <div className="bk-personal-heading"><strong>Filter My Books</strong><button type="button" onClick={()=>{onChange(emptyBookFilters());onTermChange("all");setExpanded(null);}}>Reset</button></div>
 {section("terms","Terms",bookTermLabel(term),<>
 <button type="button" className="bk-term-all" aria-pressed={term==="all"} onClick={()=>onTermChange("all")}>All terms</button>
 {(["used","new"] as const).map(mode=><div className="bk-term-group" key={mode}><div className="bk-term-group-label">{mode==="used"?"Used in":"New for"}</div><div className="bk-term-grid">{(["1","2","3"] as const).map(n=>{const option:BookTerm=mode==="new"?`new${n}`:n;return <button key={n} type="button" aria-label={bookTermLabel(option)} aria-pressed={term===option} onClick={()=>onTermChange(option)}>T{n}</button>;})}</div></div>)}
 <p>New for shows books first needed in that term.</p></>)}
 {section("students","Students",value.studentIds.length?students.filter(s=>value.studentIds.includes(s.id)).map(s=>s.displayName).join(", "):"All students",<div className="bk-personal-options">
 <button type="button" aria-pressed={!value.studentIds.length} onClick={()=>onChange({...value,studentIds:[]})}>All students</button>
 {students.map(s=><button key={s.id} type="button" aria-pressed={value.studentIds.includes(s.id)} onClick={()=>onChange({...value,studentIds:value.studentIds.includes(s.id)?value.studentIds.filter(x=>x!==s.id):[...value.studentIds,s.id]})}>{value.studentIds.includes(s.id)&&<Check size={11}/>} {s.displayName}</button>)}
 </div>)}
 {section("decisions","Book decisions",value.decisions.length?value.decisions.map(s=>labels[s]).join(", "):"All decisions",<div className="bk-personal-options">
 <button type="button" aria-pressed={!value.decisions.length} onClick={()=>onChange({...value,decisions:[]})}>All decisions</button>
 {decisions.map(s=><button key={s} type="button" aria-pressed={value.decisions.includes(s)} onClick={()=>onChange({...value,decisions:value.decisions.includes(s)?value.decisions.filter(x=>x!==s):[...value.decisions,s]})}>{value.decisions.includes(s)&&<Check size={11}/>} {labels[s]}</button>)}
 </div>)}
 </FloatingChoiceMenu></div>;
}
