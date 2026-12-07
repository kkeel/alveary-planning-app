"use client";
import {useId,useRef,useState,useLayoutEffect,useEffect} from "react";
import {BookOpen,Tablet,Headphones,FileText,Book,Plus,Check,X,ListChecks,ArrowRight,Minus,Package,House,Save,Printer,CheckCheck,SquareCheck,Clock,CircleAlert} from "lucide-react";
import {createPortal} from "react-dom";
import FloatingChoiceMenu from "../components/FloatingChoiceMenu";
import {formatLabels,taskLabels,taskProgress,progressLabels,preparationDetails,statusLabels,statusColors,isPreparationReady,type BookPreparation,type BookFormat,type PreparationAction,type PreparationCommand,type PreparationProgress} from "./book-preparation.mjs";
const formatIcons={physical:BookOpen,ebook:Tablet,audio:Headphones,pdf:FileText,unspecified:Book};
const formats=Object.keys(formatLabels) as BookFormat[];
const readinessIcons={unset:ListChecks,"not-ready":Minus,ordered:Package,backordered:Clock,requested:BookOpen,received:House,saved:Save,printed:Printer,complete:CheckCheck,ready:SquareCheck,unavailable:CircleAlert,waiting:Package,mixed:ListChecks};
const shortFormat={...formatLabels,physical:"Physical"};
const label=(p:string)=>p==="pending"?"Needed":p==="ready"?"Ready":progressLabels[p as PreparationProgress];
type Props={record:BookPreparation|undefined;title:string;onChange:(command:PreparationCommand)=>void;onAdd:()=>void;onView?:()=>void};
export function BookPreparationLines({record,title,onChange,onAdd}:Props){
 if(!record?.formats.length)return null;
 return <div className="bk-prep-lines" aria-label={"Preparation for "+title}>
 {record.formats.map(f=>{
 const Icon=formatIcons[f.format];
 const tasks=[f.tasks[0]??{action:null,progress:"pending" as const}];
 return <div className="bk-prep-inline-format" key={f.id}>
 {tasks.map((t,i)=>{
 const method=t.action==="request"?"borrow":t.action??(f.method==="undecided"?"purchase":f.method);
 const status=f.ready?"ready":t.progress;
 const choices=t.action?taskProgress[t.action]:method==="free"?taskProgress.free:["pending"] as PreparationProgress[];
 return <div className="bk-prep-inline-row" key={t.action??"method"}>
 <span className="bk-prep-inline-field"><Icon size={12} aria-hidden="true"/><select aria-label={title+": format"} value={f.format} onChange={e=>onChange({action:"set_format",formatId:f.id,format:e.target.value as BookFormat})}>{formats.map(v=><option key={v} value={v}>{shortFormat[v]}</option>)}</select></span>
 <span className="bk-prep-inline-field"><select aria-label={title+": preparation"} value={method} onChange={e=>onChange({action:"replace_task",formatId:f.id,previousTask:t.action,method:e.target.value as "purchase"|"borrow"|"request"|"save"|"print"|"have"|"free"|"undecided"})}>{["purchase","borrow","have","save","print","free"].map(v=><option key={v} value={v}>{({borrow:"Borrow",have:"Have",free:"Free access",undecided:"Undecided"} as Record<string,string>)[v]??taskLabels[v as PreparationAction]}</option>)}</select></span>
 <select className="bk-prep-inline-status" data-prep-progress={status} aria-label={title+": readiness"} value={status} onChange={e=>{const v=e.target.value;if(v==="ready"||(!t.action&&method!=="free"))onChange({action:"format_ready",formatId:f.id,ready:v==="ready"});else onChange({action:"set_task",formatId:f.id,task:t.action??"free",progress:v as PreparationProgress});}}>{[...choices,"ready"].map(v=><option key={v} value={v}>{label(v)}</option>)}</select>
 <button type="button" className="bk-prep-inline-small" aria-label="Remove preparation line" title="Remove preparation line" onClick={()=>onChange({action:"remove_format",formatId:f.id})}><X size={11}/></button>
 </div>;
 })}

 </div>;
 })}
 <button type="button" className="bk-prep-inline-small bk-prep-inline-add" title="Add format" aria-label="Add another preparation format" onClick={onAdd}><Plus size={12}/></button>
 </div>;
}
export default function BookPreparationEditor({record,title,onChange,onAdd,onView}:Props){
 const [open,setOpen]=useState(false);
 const [hover,setHover]=useState(false),[focused,setFocused]=useState(false);
 const [dismissed,setDismissed]=useState(false);
 const tipRef=useRef<HTMLDivElement>(null);
 const tipVisible=!open&&!dismissed&&(hover||focused);
 const id=useId(),triggerRef=useRef<HTMLButtonElement>(null);
 const ready=isPreparationReady(record);
 const details=preparationDetails(record),state=details.state,Icon=readinessIcons[state];
 const summary=[statusLabels[state],...details.counts.map(c=>c.count+" "+statusLabels[c.status]),...(details.total?[details.readyCount+" of "+details.total+" formats ready"]:[])].join(" · ");
 const view=Boolean(onView&&record?.formats.length);
 useLayoutEffect(()=>{
  if(!tipVisible)return;
  const tip=tipRef.current,trigger=triggerRef.current;
  if(!tip||!trigger)return;
  const place=()=>{
   const a=trigger.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight,pad=8,gap=6;
   if(a.bottom<0||a.top>window.innerHeight||a.right<0||a.left>window.innerWidth){tip.style.visibility="hidden";return;}
   const y=a.bottom+gap+h<=window.innerHeight-pad?a.bottom+gap:a.top-gap-h;
   Object.assign(tip.style,{left:Math.max(pad,Math.min(window.innerWidth-w-pad,a.right-w))+"px",top:Math.max(pad,y)+"px",visibility:"visible"});
  };
  place();
  window.addEventListener("scroll",place,true);window.addEventListener("resize",place);
  const observer=typeof ResizeObserver!=="undefined"?new ResizeObserver(place):null;observer?.observe(tip);
  return()=>{window.removeEventListener("scroll",place,true);window.removeEventListener("resize",place);observer?.disconnect();};
 },[tipVisible]);
 useEffect(()=>{
  if(!tipVisible)return;
  const escape=(e:KeyboardEvent)=>{if(e.key==="Escape")setDismissed(true);};
  document.addEventListener("keydown",escape);return()=>document.removeEventListener("keydown",escape);
 },[tipVisible]);
 return <div className="bk-prep-control" onClick={e=>e.stopPropagation()}>
 <button type="button" ref={triggerRef} className="planning-icon-control bk-prep-trigger" data-prep-progress={state} aria-expanded={open} aria-controls={id} aria-label={title+": "+summary+". Prepare resource"} aria-describedby={tipVisible?id+"-progress":undefined} onPointerEnter={e=>{if(e.pointerType!=="touch"){setHover(true);setDismissed(false);}}} onPointerLeave={()=>setHover(false)} onFocus={e=>{if(e.currentTarget.matches(":focus-visible")){setFocused(true);setDismissed(false);}}} onBlur={()=>setFocused(false)} onClick={()=>{setDismissed(true);setOpen(v=>!v);}}>
 {state==="mixed"?<svg viewBox="0 0 24 24" aria-hidden="true">{details.colors.map((color,i)=><rect key={color} x="3" y={3+i*18/details.colors.length} width="18" height={18/details.colors.length-1.3} rx=".7" fill={color}/>)}</svg>:<Icon aria-hidden="true"/>}
 </button>
 {tipVisible&&typeof document!=="undefined"&&createPortal(
 <div ref={tipRef} id={id+"-progress"} role="tooltip" className="bk-prep-summary-tooltip">
  <strong>Preparation progress</strong>
  {details.total>0?<><div className="bk-prep-summary-counts">{details.counts.map(c=><div className="bk-prep-summary-row" key={c.status}><span className="bk-prep-summary-swatch" style={{backgroundColor:statusColors[c.status]}}/><span>{c.status==="not-ready"?"Needed":statusLabels[c.status]}</span><span>{c.count}</span></div>)}</div><div className="bk-prep-summary-total">{details.readyCount} of {details.total} formats ready</div></>:<div className="bk-prep-summary-row"><Icon size={14} aria-hidden="true"/><span>{statusLabels[state]}</span></div>}
 </div>,document.body)}
 <FloatingChoiceMenu open={open} triggerRef={triggerRef} onDismiss={()=>setOpen(false)} id={id} label={"Preparation for "+title} className="bk-prep-popover">
 <button type="button" className="priority-option" onClick={()=>{onChange({action:"resource_ready",ready:!ready});setOpen(false);}}><Check size={15}/><span>{ready?"Not Ready":"Ready"}</span></button>
 <button type="button" className="priority-option" onClick={()=>{if(view)onView?.();else onAdd();setOpen(false);}}>{view?<ArrowRight size={15}/>:<Plus size={15}/>}<span>{view?"View Prep":"Prep"}</span></button>
 </FloatingChoiceMenu>
 </div>;
}
