"use client";
import {useId,useRef,useState} from "react";
import {Check} from "lucide-react";
import FloatingChoiceMenu from "../components/FloatingChoiceMenu";
import {resourceDecisionIcons,resourceDecisionOptions} from "../components/resource-decision-icons";
import type {BookStatus} from "./book-decisions.mjs";

export default function BookStatusEditor({status,onChange,title}:{status:BookStatus;onChange:(status:BookStatus)=>void;title:string}){
 const [open,setOpen]=useState(false);
 const id=useId();
 const triggerRef=useRef<HTMLButtonElement>(null);
 const Symbol=resourceDecisionIcons[status];
 const label=resourceDecisionOptions.find(x=>x.value===status)?.label??"Unreviewed";
 function choose(value:BookStatus){setOpen(false);onChange(value);triggerRef.current?.focus();}
 return <div className="priority-control bk-status-control" onClick={event=>event.stopPropagation()}>
  <button type="button" ref={triggerRef} className={"planning-icon-control priority-control-trigger bk-status-trigger"+(status==="unreviewed"?"":" has-decision")}
   data-book-status={status} aria-expanded={open} aria-controls={id} aria-label={title+": "+label+". Change book status"} title={label}
   onClick={()=>setOpen(x=>!x)}><Symbol size={17} aria-hidden="true"/></button>
  <FloatingChoiceMenu open={open} triggerRef={triggerRef} onDismiss={()=>setOpen(false)} id={id} label={"Book status for "+title}>
   <div className="priority-control-heading">Book Status</div>
   {resourceDecisionOptions.map(option=>{const Icon=resourceDecisionIcons[option.value];return <button key={option.value} type="button" className="priority-option" aria-pressed={status===option.value} onClick={()=>choose(option.value)}><span className="bk-status-menu-symbol" data-book-status={option.value}><Icon size={19} aria-hidden="true"/></span><span>{option.label}</span>{status===option.value&&<Check size={14} aria-hidden="true"/>}</button>;})}
   <button type="button" className="priority-option" aria-pressed={status==="unreviewed"} onClick={()=>choose("unreviewed")}><span className="priority-option-placeholder" aria-hidden="true"/><span>Clear decision</span>{status==="unreviewed"&&<Check size={14} aria-hidden="true"/>}</button>
  </FloatingChoiceMenu>
 </div>;
}
