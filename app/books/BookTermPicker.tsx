"use client";
import {useId,useRef,useState} from "react";
import {ChevronDown} from "lucide-react";
import FloatingChoiceMenu from "../components/FloatingChoiceMenu";
import {bookTermLabel,type BookTerm} from "./book-term-filter.mjs";
export default function BookTermPicker({value,onChange,className=""}:{value:BookTerm;onChange:(value:BookTerm)=>void;className?:string}){
 const [open,setOpen]=useState(false);
 const id=useId();
 const triggerRef=useRef<HTMLButtonElement>(null);
 function choose(term:BookTerm){onChange(term);setOpen(false);triggerRef.current?.focus();}
 return <div className={"bk-term-picker "+className}>
  <button type="button" ref={triggerRef} className={"cx-subject-select bk-term-trigger"+(value!=="all"?" has-value":"")}
   aria-label={"Filter by term: "+bookTermLabel(value)} aria-expanded={open} aria-controls={id} onClick={()=>setOpen(v=>!v)}>
   {bookTermLabel(value)}<ChevronDown size={13} aria-hidden="true"/>
  </button>
  <FloatingChoiceMenu open={open} triggerRef={triggerRef} onDismiss={()=>setOpen(false)} id={id} label="Filter books by term" className="bk-term-popover">
   <button type="button" className="bk-term-all" aria-pressed={value==="all"} onClick={()=>choose("all")}>All terms</button>
   {(["used","new"] as const).map(mode=><div key={mode} className="bk-term-group">
    <div className="bk-term-group-label">{mode==="used"?"Used in":"New for"}</div>
    <div className="bk-term-grid">{(["1","2","3"] as const).map(n=>{
     const term:BookTerm=mode==="new"?`new${n}`:n;
     return <button key={n} type="button" aria-label={bookTermLabel(term)} aria-pressed={value===term} onClick={()=>choose(term)}>T{n}</button>;
    })}</div>
   </div>)}
   <p className="bk-term-help">New for shows books first needed in that term.</p>
  </FloatingChoiceMenu>
 </div>;
}
