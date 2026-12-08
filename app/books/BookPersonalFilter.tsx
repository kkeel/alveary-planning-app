"use client";
import {useId,useRef,useState,useLayoutEffect,type ReactNode} from "react";
import {SlidersHorizontal,ListFilter,ChevronDown,ChevronRight,ChevronLeft,Check} from "lucide-react";
import FloatingChoiceMenu from "../components/FloatingChoiceMenu";
import {decisionOptions,formatOptions,methodOptions,readinessOptions,personalFilterCount,emptyBookFilters,type BookPersonalFilters} from "./book-personal-filters.mjs";
import {resourceDecisionIcons} from "../components/resource-decision-icons";
import {formatIcons,readinessIcons} from "./book-preparation-icons";
import {formatLabels,statusLabels} from "./book-preparation.mjs";
import {bookTermLabel,type BookTerm} from "./book-term-filter.mjs";
const labels={unreviewed:"Unreviewed",use:"Use",have:"Have",need:"Need",borrow:"Borrow",not_using:"Not Using"};
type Section="terms"|"students"|"decisions"|"formats"|"methods"|"readiness";
const methodNames={purchase:"Purchase",borrow:"Borrow",have:"Have",save:"Save",print:"Print",free:"Free Access"};
const readinessNames={...statusLabels,unset:"Unspecified","not-ready":"Needed"};
export default function BookPersonalFilter({value,onChange,students,term,onTermChange,confirmed=false,className="",preparationAvailable=false,compactTrigger=false,headerSection,headerLabel}:{value:BookPersonalFilters;onChange:(v:BookPersonalFilters)=>void;students:{id:string;displayName:string}[];term:BookTerm;onTermChange:(v:BookTerm)=>void;confirmed?:boolean;className?:string;preparationAvailable?:boolean;compactTrigger?:boolean;headerSection?:Section;headerLabel?:string}){
 const [open,setOpen]=useState(false),[expanded,setExpanded]=useState<Section|null>(null),id=useId(),triggerRef=useRef<HTMLButtonElement>(null);
 const [wide,setWide]=useState(false);
 const categoryRefs=useRef<Partial<Record<Section,HTMLButtonElement|null>>>({});
 const backRef=useRef<HTMLButtonElement>(null);
 const pendingFocus=useRef<Section|"back"|null>(null);
 useLayoutEffect(()=>{
  if(!open)return;
  const trigger=triggerRef.current;
  if(!trigger)return;
  const surface=trigger.closest(".pd-desk")??trigger.closest(".bk-page");
  const measure=()=>setWide(window.innerWidth>=700&&(!surface||surface.getBoundingClientRect().width>=520));
  measure();
  window.addEventListener("resize",measure);
  const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(measure):null;
  if(surface)observer?.observe(surface);
  return()=>{window.removeEventListener("resize",measure);observer?.disconnect();};
 },[open]);
 useLayoutEffect(()=>{
  if(pendingFocus.current==="back"&&!wide&&expanded)backRef.current?.focus();
  else if(pendingFocus.current&&pendingFocus.current!=="back")categoryRefs.current[pendingFocus.current]?.focus();
  pendingFocus.current=null;
 },[expanded,wide]);
 const active=headerSection??(wide?(expanded??"terms"):expanded);
 const count=personalFilterCount(value)+(term==="all"?0:1);
 const headerActive=headerSection==="terms"?term!=="all":headerSection==="students"?value.studentIds.length>0:headerSection?value[headerSection].length>0:false;
 const decisions=decisionOptions.filter(s=>!confirmed||!["unreviewed","not_using"].includes(s));
 function dismiss(){setOpen(false);setExpanded(null);}
 const categories:{key:Section;label:string;summary:string;options:ReactNode}[]=[];
 function section(key:Section,label:string,summary:string,children:ReactNode){categories.push({key,label,summary,options:children});}
 section("terms","Terms",bookTermLabel(term),<>
 <button type="button" className="bk-term-all" aria-pressed={term==="all"} onClick={()=>onTermChange("all")}>All terms</button>
 {(["used","new"] as const).map(mode=><div className="bk-term-group" key={mode}><div className="bk-term-group-label">{mode==="used"?"Used in":"New for"}</div><div className="bk-term-grid">{(["1","2","3"] as const).map(n=>{const option:BookTerm=mode==="new"?`new${n}`:n;return <button key={n} type="button" aria-label={bookTermLabel(option)} aria-pressed={term===option} onClick={()=>onTermChange(option)}>T{n}</button>;})}</div></div>)}
 <p>New for shows books first needed in that term.</p></>);
 section("students","Students",value.studentIds.length?students.filter(s=>value.studentIds.includes(s.id)).map(s=>s.displayName).join(", "):"All students",<div className="bk-personal-options">
 <button type="button" aria-pressed={!value.studentIds.length} onClick={()=>onChange({...value,studentIds:[]})}>All students</button>
 {students.map(s=><button key={s.id} type="button" aria-pressed={value.studentIds.includes(s.id)} onClick={()=>onChange({...value,studentIds:value.studentIds.includes(s.id)?value.studentIds.filter(x=>x!==s.id):[...value.studentIds,s.id]})}>{value.studentIds.includes(s.id)&&<Check size={11}/>} {s.displayName}</button>)}
 </div>);
 section("decisions","Book decisions",value.decisions.length?value.decisions.map(s=>labels[s]).join(", "):"All decisions",<div className="bk-personal-options">
 <button type="button" aria-pressed={!value.decisions.length} onClick={()=>onChange({...value,decisions:[]})}>All decisions</button>
 {decisions.map(s=>{const Icon=resourceDecisionIcons[s];return <button className="bk-filter-symbol-option" key={s} type="button" aria-pressed={value.decisions.includes(s)} onClick={()=>onChange({...value,decisions:value.decisions.includes(s)?value.decisions.filter(x=>x!==s):[...value.decisions,s]})}><span className="bk-filter-symbol bk-status-menu-symbol" data-book-status={s}><Icon size={14} aria-hidden="true"/></span><span className="bk-filter-option-label">{labels[s]}</span>{value.decisions.includes(s)&&<Check className="bk-filter-selected-check" size={13} aria-hidden="true"/>}</button>;})}
 </div>);
 // All three preparation dimensions describe the same saved format line.
 function prepSection<K extends "formats"|"methods"|"readiness">(key:K,label:string,all:string,choices:readonly BookPersonalFilters[K][number][],name:(v:BookPersonalFilters[K][number])=>string,symbol?:(v:BookPersonalFilters[K][number])=>ReactNode){
  const current=value[key] as readonly BookPersonalFilters[K][number][];
  section(key,label,current.length?current.map(name).join(", "):all,<div className="bk-personal-options">
   <button type="button" aria-pressed={!current.length} onClick={()=>onChange({...value,[key]:[]})}>{all}</button>
   {choices.map(v=><button className={symbol?"bk-filter-symbol-option":undefined} key={v} type="button" aria-pressed={current.includes(v)} onClick={()=>onChange({...value,[key]:current.includes(v)?current.filter(x=>x!==v):[...current,v]})}>{symbol?.(v)}<span className="bk-filter-option-label">{name(v)}</span>{current.includes(v)&&<Check className="bk-filter-selected-check" size={13} aria-hidden="true"/>}</button>)}
  </div>);
 }
 if(preparationAvailable){
  prepSection("formats","Format","All formats",formatOptions,v=>formatLabels[v],v=>{const Icon=formatIcons[v];return <span className="bk-filter-symbol bk-filter-format-symbol"><Icon size={14} aria-hidden="true"/></span>;});
  prepSection("methods","Preparation method","All methods",methodOptions,v=>methodNames[v]);
  prepSection("readiness","Readiness","All statuses",readinessOptions,v=>readinessNames[v],v=>{const Icon=readinessIcons[v];return <span className="bk-filter-symbol bk-filter-readiness-symbol" data-prep-progress={v}><Icon size={14} aria-hidden="true"/></span>;});
 }
 const selected=categories.find(c=>c.key===active);
 function back(){if(expanded)pendingFocus.current=expanded;setExpanded(null);}
 return <div className={"bk-personal-filter "+className}>
 {headerSection?<button type="button" ref={triggerRef} className={"bk-column-filter-trigger"+(headerActive?" has-value":"")} aria-label={"Filter by "+headerLabel} aria-expanded={open} aria-controls={id} onClick={()=>setOpen(v=>!v)}>{headerLabel}<ChevronDown size={10} aria-hidden="true"/></button>:<button type="button" ref={triggerRef} className={"cx-subject-select bk-personal-trigger"+(count?" has-value":"")} aria-label={"Personal book filters"+(count?", "+count+" selected":"")} aria-expanded={open} aria-controls={id} onClick={()=>{if(open)dismiss();else setOpen(true);}}>{compactTrigger?<ListFilter size={16}/>:<SlidersHorizontal size={13}/>}{compactTrigger?<span className="sr-only">My filters</span>:" My filters"}{count?(compactTrigger?" "+count:" · "+count):""}{!compactTrigger&&<ChevronDown size={13} aria-hidden="true"/>}</button>}
 <FloatingChoiceMenu open={open} triggerRef={triggerRef} onDismiss={dismiss} id={id} label="Personal book filters" className={"bk-personal-popover bk-personal-responsive "+(headerSection?"is-narrow":wide?"is-wide":"is-narrow")} fitContent>
 {!headerSection&&<div className="bk-personal-heading">{!wide&&selected?<button ref={backRef} type="button" className="bk-personal-back" onClick={back}><ChevronLeft size={14}/> Filters</button>:<strong>Filter My Books</strong>}<button type="button" onClick={()=>{onChange(emptyBookFilters());onTermChange("all");setExpanded(null);}}>Reset</button></div>}
 <div className="bk-personal-panel-body">
 {!headerSection&&(wide||!selected)&&<div className="bk-personal-category-nav" role="group" aria-label="Filter categories">
 {categories.map(c=><button key={c.key} ref={el=>{categoryRefs.current[c.key]=el;}} type="button" className="bk-personal-category" aria-expanded={active===c.key} onClick={()=>{if(!wide)pendingFocus.current="back";setExpanded(c.key);}}><span><strong>{c.label}</strong><small>{c.summary}</small></span><ChevronRight size={13} aria-hidden="true"/></button>)}
 </div>}
 {selected&&<div className="bk-personal-detail-panel" key={selected.key}>
 <strong className="bk-personal-detail-title">{selected.label}</strong>
 <div className="bk-personal-section-options">{selected.options}</div>
 </div>}
 </div>
 {!headerSection&&!wide&&selected&&<div className="bk-personal-footer"><button type="button" onClick={back}>Done</button></div>}
 </FloatingChoiceMenu></div>;
}
