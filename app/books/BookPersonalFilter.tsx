"use client";
import {useId,useRef,useState} from "react";
import {SlidersHorizontal,ChevronDown,Check} from "lucide-react";
import FloatingChoiceMenu from "../components/FloatingChoiceMenu";
import {decisionOptions,emptyBookFilters,type BookPersonalFilters} from "./book-personal-filters.mjs";
const labels={unreviewed:"Unreviewed",use:"Use",have:"Have",need:"Need",borrow:"Borrow",not_using:"Not Using"};
export default function BookPersonalFilter({value,onChange,students,confirmed=false}:{value:BookPersonalFilters;onChange:(v:BookPersonalFilters)=>void;students:{id:string;displayName:string}[];confirmed?:boolean}){
 const [open,setOpen]=useState(false),id=useId(),triggerRef=useRef<HTMLButtonElement>(null);
 const count=value.studentIds.length+value.decisions.length;
 const decisions=decisionOptions.filter(s=>!confirmed||!["unreviewed","not_using"].includes(s));
 return <div className="bk-personal-filter">
 <button type="button" ref={triggerRef} className={"cx-subject-select bk-personal-trigger"+(count?" has-value":"")} aria-label={"Personal book filters"+(count?", "+count+" selected":"")} aria-expanded={open} aria-controls={id} onClick={()=>setOpen(v=>!v)}><SlidersHorizontal size={13}/> My filters{count?" · "+count:""}<ChevronDown size={12}/></button>
 <FloatingChoiceMenu open={open} triggerRef={triggerRef} onDismiss={()=>setOpen(false)} id={id} label="Personal book filters" className="bk-personal-popover">
 <div className="bk-personal-heading"><strong>Filter My Books</strong><button type="button" onClick={()=>onChange(emptyBookFilters())}>Reset</button></div>
 <div className="bk-personal-group"><span>Students</span><div className="bk-personal-options">
 <button type="button" aria-pressed={!value.studentIds.length} onClick={()=>onChange({...value,studentIds:[]})}>All students</button>
 {students.map(s=><button key={s.id} type="button" aria-pressed={value.studentIds.includes(s.id)} onClick={()=>onChange({...value,studentIds:value.studentIds.includes(s.id)?value.studentIds.filter(x=>x!==s.id):[...value.studentIds,s.id]})}>{value.studentIds.includes(s.id)&&<Check size={11}/>} {s.displayName}</button>)}
 </div></div>
 <div className="bk-personal-group"><span>Book decisions</span><div className="bk-personal-options">
 <button type="button" aria-pressed={!value.decisions.length} onClick={()=>onChange({...value,decisions:[]})}>All decisions</button>
 {decisions.map(s=><button key={s} type="button" aria-pressed={value.decisions.includes(s)} onClick={()=>onChange({...value,decisions:value.decisions.includes(s)?value.decisions.filter(x=>x!==s):[...value.decisions,s]})}>{value.decisions.includes(s)&&<Check size={11}/>} {labels[s]}</button>)}
 </div></div>
 <p>Choose any students and decisions. No selections means all.</p>
 </FloatingChoiceMenu></div>;
}
