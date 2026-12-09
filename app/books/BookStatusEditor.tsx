"use client";
import {useId,useRef,useState} from "react";
import {Check} from "lucide-react";
import FloatingChoiceMenu from "../components/FloatingChoiceMenu";
import {resourceDecisionIcons,resourceDecisionOptions} from "../components/resource-decision-icons";
import type {BookStatus} from "./book-decisions.mjs";

type DecisionContext={key:string;path:string;status:BookStatus;onChange:(status:BookStatus)=>void};
export default function BookStatusEditor({status,onChange,title,contexts}:{status:BookStatus;onChange:(status:BookStatus)=>void;title:string;contexts?:DecisionContext[]}){
 const [open,setOpen]=useState(false);
 const [contextKey,setContextKey]=useState<string|null>(null);
 const selected=contexts?.find(c=>c.key===contextKey);
 const needsContext=Boolean(contexts&&contexts.length>1);
 const editingStatus=selected?.status??status;
 function dismiss(){setOpen(false);setContextKey(null);}
 const id=useId();
 const triggerRef=useRef<HTMLButtonElement>(null);
 const displayStatus=status==="use"?"unreviewed":status;
 const Symbol=resourceDecisionIcons[displayStatus];
 const label=status==="use"?"Acquisition not decided":resourceDecisionOptions.find(x=>x.value===status)?.label??"Unreviewed";
 function choose(value:BookStatus){if(needsContext&&!selected)return;dismiss();(selected?.onChange??onChange)(value);triggerRef.current?.focus();}
 return <div className="priority-control bk-status-control" onClick={event=>event.stopPropagation()}>
  <button type="button" ref={triggerRef} className={"planning-icon-control priority-control-trigger bk-status-trigger"+(displayStatus==="unreviewed"?"":" has-decision")}
   data-book-status={displayStatus} aria-expanded={open} aria-controls={id} aria-label={title+": "+label+". Change book status"} title={label}
   onClick={()=>{if(open)dismiss();else setOpen(true);}}><Symbol size={17} aria-hidden="true"/></button>
  <FloatingChoiceMenu open={open} triggerRef={triggerRef} onDismiss={dismiss} id={id} label={"Book status for "+title}>
   <div className="priority-control-heading">Book Status</div>
   {needsContext&&!selected?<><p className="bk-context-choice-help">Choose the course or topic to edit.</p>{contexts?.map(c=><button key={c.key} type="button" className="priority-option bk-context-choice" onClick={()=>setContextKey(c.key)}>{c.path}</button>)}</>:<>
   {needsContext&&selected&&<button type="button" className="priority-option bk-context-choice" onClick={()=>setContextKey(null)}>← {selected.path}</button>}
   {[...resourceDecisionOptions].filter(option=>option.value!=="use").sort((a,b)=>["need","have","borrow","not_using"].indexOf(a.value)-["need","have","borrow","not_using"].indexOf(b.value)).map(option=>{const Icon=resourceDecisionIcons[option.value];return <button key={option.value} type="button" className="priority-option" aria-pressed={editingStatus===option.value} onClick={()=>choose(option.value)}><span className="bk-status-menu-symbol" data-book-status={option.value}><Icon size={19} aria-hidden="true"/></span><span>{option.label}</span>{editingStatus===option.value&&<Check size={14} aria-hidden="true"/>}</button>;})}
   <button type="button" className="priority-option" aria-pressed={editingStatus==="unreviewed"} onClick={()=>choose("unreviewed")}><span className="priority-option-placeholder" aria-hidden="true"/><span>Clear decision</span>{editingStatus==="unreviewed"&&<Check size={14} aria-hidden="true"/>}</button>
   </>}
  </FloatingChoiceMenu>
 </div>;
}
