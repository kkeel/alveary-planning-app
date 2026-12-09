"use client";
import {useId,useRef,useState} from "react";
import {Check,Heart,House,Library,BookPlus,Replace} from "lucide-react";
import FloatingChoiceMenu from "../components/FloatingChoiceMenu";
import {resourceDecisionIcons,resourceDecisionOptions} from "../components/resource-decision-icons";
import {BookDestinationIcon} from "./CustomBookEditor";
import type {LibraryStatus} from "../components/DemoPlanContext";
import type {BookStatus} from "./book-decisions.mjs";

type DecisionContext={key:string;path:string;status:BookStatus;onChange:(status:BookStatus)=>void};
export default function BookStatusEditor({status,onChange,title,contexts,eligible=true,libraryStatus,onLibraryChange,onAddCourse,onAddConnection,onSubstitute,courseLabel,defaultArea,libraryOnly=false}:{libraryOnly?:boolean;eligible?:boolean;courseLabel?:string;onSubstitute?:(contextKey?:string)=>void;libraryStatus?:LibraryStatus;onLibraryChange?:(status:LibraryStatus)=>void;onAddCourse?:()=>void;onAddConnection?:()=>void;defaultArea?:"school"|"library";status:BookStatus;onChange:(status:BookStatus)=>void;title:string;contexts?:DecisionContext[]}){
 const [open,setOpen]=useState(false);
 const [area,setArea]=useState<"school"|"library"|null>(defaultArea??null);
 const [contextKey,setContextKey]=useState<string|null>(null);
 const selected=contexts?.find(c=>c.key===contextKey);
 const needsContext=Boolean(contexts&&contexts.length>1);
 const editingStatus=selected?.status??status;
 function dismiss(){setOpen(false);setContextKey(null);setArea(defaultArea??null);}
 const id=useId();
 const triggerRef=useRef<HTMLButtonElement>(null);
 const displayStatus=status==="use"?"unreviewed":status;
 const Symbol=libraryOnly?(libraryStatus==="owned"?House:libraryStatus==="borrowed"?Library:Heart):resourceDecisionIcons[displayStatus];
 const triggerStatus=libraryOnly?(libraryStatus==="owned"?"have":libraryStatus==="borrowed"?"borrow":"need"):displayStatus;
 const label=libraryOnly?(libraryStatus==="owned"?"Owned":libraryStatus==="borrowed"?"Borrowed":"Wish List"):status==="use"?"Acquisition not decided":resourceDecisionOptions.find(x=>x.value===status)?.label??"Unreviewed";
 function choose(value:BookStatus){if(needsContext&&!selected)return;if(!eligible)return;dismiss();(selected?.onChange??onChange)(value);triggerRef.current?.focus();}
 return <div className="priority-control bk-status-control" onClick={event=>event.stopPropagation()}>
  <button type="button" ref={triggerRef} className={"planning-icon-control priority-control-trigger bk-status-trigger"+(!libraryOnly&&displayStatus==="unreviewed"?"":" has-decision")}
   data-book-status={triggerStatus} aria-expanded={open} aria-controls={id} aria-label={title+": "+label+". Change book status"} title={label}
   onClick={()=>{if(open)dismiss();else setOpen(true);}}><Symbol size={17} aria-hidden="true"/></button>
  <FloatingChoiceMenu open={open} triggerRef={triggerRef} onDismiss={dismiss} id={id} label={"Book status for "+title} className="bk-status-menu">
   <div className="priority-control-heading">Book Status</div>
   {onLibraryChange&&!libraryOnly&&<div className="bk-action-destinations" role="group" aria-label="Book planning destination">{(["school","library"] as const).map(item=><button type="button" key={item} aria-pressed={area===item} onClick={()=>{setArea(item);setContextKey(null);}}><BookDestinationIcon area={item}/><span>{item==="school"?"School Plan":"My Library"}</span></button>)}</div>}
   {area==="library"&&onLibraryChange?<>{([{value:"wish",label:"Wish List",Icon:Heart},{value:"owned",label:"Owned",Icon:House},{value:"borrowed",label:"Borrowed",Icon:Library}] as const).map(({value,label,Icon})=><button key={value} type="button" className="priority-option" aria-pressed={libraryStatus===value} onClick={()=>{dismiss();onLibraryChange(value);}}><span className="bk-status-menu-symbol" data-book-status={value==="owned"?"have":value==="borrowed"?"borrow":"need"}><Icon size={19}/></span><span>{label}</span>{libraryStatus===value&&<Check size={14}/>}</button>)}</>:(!onLibraryChange||area==="school")&&!eligible?<><p className="bk-context-choice-help">This book is not connected to your school plan.</p>{onAddCourse&&<button type="button" className="priority-option bk-context-action" onClick={()=>{dismiss();onAddCourse();}}><BookDestinationIcon area="school"/><span className="bk-action-description"><strong>Use this book as recommended</strong><small>Add {courseLabel??"the associated course"} to My Plan</small></span></button>}{onSubstitute&&<button type="button" className="priority-option bk-context-action" onClick={()=>{dismiss();onSubstitute();}}><Replace size={17}/><span className="bk-action-description"><strong>Use as a substitute</strong><small>Replace a recommended book in My Plan</small></span></button>}{onAddConnection&&<button type="button" className="priority-option bk-context-action" onClick={()=>{dismiss();onAddConnection();}}><BookPlus size={17}/><span className="bk-action-description"><strong>Use with a custom course</strong><small>Connect to an existing or new custom course</small></span></button>}</>:(!onLibraryChange||area==="school")?(needsContext&&!selected?<><p className="bk-context-choice-help">Choose the course or topic to edit.</p>{contexts?.map(c=><button key={c.key} type="button" className="priority-option bk-context-choice" onClick={()=>setContextKey(c.key)}>{c.path}</button>)}</>:<>
   {needsContext&&selected&&<button type="button" className="priority-option bk-context-choice" onClick={()=>setContextKey(null)}>← {selected.path}</button>}
   {[...resourceDecisionOptions].filter(option=>option.value!=="use").sort((a,b)=>["need","have","borrow","not_using"].indexOf(a.value)-["need","have","borrow","not_using"].indexOf(b.value)).map(option=>{const Icon=resourceDecisionIcons[option.value];return <button key={option.value} type="button" className="priority-option" aria-pressed={editingStatus===option.value} onClick={()=>choose(option.value)}><span className="bk-status-menu-symbol" data-book-status={option.value}><Icon size={19} aria-hidden="true"/></span><span>{option.label}</span>{editingStatus===option.value&&<Check size={14} aria-hidden="true"/>}</button>;})}
   {onSubstitute&&<button type="button" className="priority-option" onClick={()=>{const key=selected?.key;dismiss();onSubstitute(key);}}><span className="bk-status-menu-symbol"><Replace size={19}/></span><span>Substitute</span></button>}
   <button type="button" className="priority-option" aria-pressed={editingStatus==="unreviewed"} onClick={()=>choose("unreviewed")}><span className="priority-option-placeholder" aria-hidden="true"/><span>Clear decision</span>{editingStatus==="unreviewed"&&<Check size={14} aria-hidden="true"/>}</button>
   </>):null}
  </FloatingChoiceMenu>
 </div>;
}
