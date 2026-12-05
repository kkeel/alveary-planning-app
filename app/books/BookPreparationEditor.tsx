"use client";
import {useId,useRef,useState} from "react";
import {BookOpen,Tablet,Headphones,FileText,Book,ShoppingCart,Library,Save,Printer,Plus,Check,ChevronDown,ChevronRight,Trash2} from "lucide-react";
import FloatingChoiceMenu from "../components/FloatingChoiceMenu";
import {formatLabels,methodLabels,taskLabels,taskProgress,progressLabels,preparationSummary,isPreparationReady,type BookPreparation,type BookFormat,type PreparationAction,type PreparationCommand,type AcquisitionMethod,type FormatPreparation} from "./book-preparation.mjs";

const formatIcons={physical:BookOpen,ebook:Tablet,audio:Headphones,pdf:FileText,unspecified:Book};
const actionIcons={purchase:ShoppingCart,request:Library,save:Save,print:Printer};
const formatChoices=Object.keys(formatLabels) as BookFormat[];
const actions=Object.keys(taskLabels) as PreparationAction[];
const readinessLabels={ready:"Ready", "not-ready":"Not Ready",ordered:"Ordered",requested:"Requested",received:"Received"};
const taskLabel=(action:PreparationAction,progress:string)=>progress==="pending"?"To "+taskLabels[action]:progressLabels[progress as keyof typeof progressLabels];
function ReadinessIcon({state}:{state:keyof typeof readinessLabels}){
 return <img className="bk-prep-readiness-icon" src={"/status-icons/status-"+state+".svg"} alt="" aria-hidden="true"/>;
}
function FormatTags({format}:{format:FormatPreparation}){
 return <span className="bk-prep-tags">
  {format.tasks.map(task=>{const Icon=actionIcons[task.action];return <span className="bk-prep-tag" key={task.action} data-prep-progress={task.progress}><Icon size={12} aria-hidden="true"/>{taskLabel(task.action,task.progress)}</span>;})}
  {format.ready&&<span className="bk-prep-tag" data-prep-progress="ready"><Check size={12} aria-hidden="true"/>Ready</span>}
  {!format.tasks.length&&!format.ready&&<span className="bk-prep-method-text">{methodLabels[format.method]}</span>}
 </span>;
}
export function BookPreparationTags({record}:{record:BookPreparation|undefined}){
 if(!record)return null;
 if(!record.formats.length)return record.quickReady?<div className="bk-prep-summary"><span className="bk-prep-tag" data-prep-progress="ready"><Check size={12}/>Ready</span></div>:null;
 return <div className="bk-prep-summary" aria-label="Selected formats and preparation">
  {record.formats.map(format=>{const Icon=formatIcons[format.format];return <div className="bk-prep-summary-format" key={format.id}><span className="bk-prep-format-name"><Icon size={13} aria-hidden="true"/>{formatLabels[format.format]}</span><FormatTags format={format}/></div>;})}
 </div>;
}
export default function BookPreparationEditor({record,title,onChange,suggestSave=false,suggestPrint=false}:{record:BookPreparation|undefined;title:string;onChange:(command:PreparationCommand)=>void;suggestSave?:boolean;suggestPrint?:boolean}){
 const [open,setOpen]=useState(false);
 const [expanded,setExpanded]=useState<string|null>(null);
 const [adding,setAdding]=useState(false);
 const [removing,setRemoving]=useState<string|null>(null);
 const id=useId(),triggerRef=useRef<HTMLButtonElement>(null);
 const state=preparationSummary(record),ready=isPreparationReady(record);
 const formats=record?.formats??[];
 const dismiss=()=>{setOpen(false);setAdding(false);setRemoving(null);};
 function add(format:BookFormat){
  const formatId=crypto.randomUUID();
  onChange({action:"add_format",formatId,format});
  setExpanded(formatId);setAdding(false);
 }
 return <div className="bk-prep-control" onClick={event=>event.stopPropagation()}>
  <button type="button" ref={triggerRef} className="planning-icon-control bk-prep-trigger" data-prep-progress={state} aria-expanded={open} aria-controls={id}
   aria-label={title+": "+readinessLabels[state]+". Prepare resource"} title={"Preparation: "+readinessLabels[state]} onClick={()=>{if(open)dismiss();else setOpen(true);}}>
   <ReadinessIcon state={state}/>
  </button>
  <FloatingChoiceMenu open={open} triggerRef={triggerRef} onDismiss={dismiss} id={id} label={"Preparation for "+title} className="bk-prep-popover">
   <div className="bk-prep-editor-heading"><strong>Prepare Resource</strong><button type="button" className="bk-prep-choice" data-prep-progress={ready?"ready":undefined} aria-pressed={ready} onClick={()=>onChange({action:"resource_ready",ready:!ready})}><Check size={14}/>{ready?"Ready":formats.length?"Mark All Ready":"Mark Ready"}</button></div>
   <p className="bk-prep-help">Track only what you need. No format is required to mark Ready.</p>
   {(suggestSave||suggestPrint)&&<p className="bk-prep-help">Alveary suggests: {[suggestSave?"Save":"",suggestPrint?"Print":""].filter(Boolean).join(" · ")}</p>}
   {formats.map(format=>{
    const Icon=formatIcons[format.format],isOpen=expanded===format.id;
    const suggested=format.method==="purchase"?"purchase":format.method==="borrow"?"request":null;
    return <section className="bk-prep-format" key={format.id}>
     <button type="button" className="bk-prep-format-heading" aria-expanded={isOpen} onClick={()=>{setExpanded(isOpen?null:format.id);setRemoving(null);}}>
      {isOpen?<ChevronDown size={13}/>:<ChevronRight size={13}/>}<Icon size={17}/><span><strong>{formatLabels[format.format]}</strong><small>{methodLabels[format.method]}</small></span>{format.ready&&<Check size={16}/>}
     </button>
     {!isOpen?<FormatTags format={format}/>:<div className="bk-prep-format-body">
      <label className="bk-prep-method">How will you obtain it?
       <select value={format.method} onChange={event=>onChange({action:"set_method",formatId:format.id,method:event.target.value as AcquisitionMethod})}>
        {(Object.keys(methodLabels) as AcquisitionMethod[]).map(method=><option key={method} value={method}>{methodLabels[method]}</option>)}
       </select>
      </label>
      <div className="bk-prep-section-label">Preparation &amp; progress</div>
      {actions.map(action=>{
       const task=format.tasks.find(t=>t.action===action),TaskIcon=actionIcons[action];
       return <div className="bk-prep-task" key={action}>
        <label><input type="checkbox" checked={Boolean(task)} onChange={event=>onChange(event.target.checked?{action:"set_task",formatId:format.id,task:action,progress:"pending"}:{action:"remove_task",formatId:format.id,task:action})}/><TaskIcon size={14}/>{taskLabels[action]}{suggested===action&&!task&&<small>Suggested</small>}</label>
        {task&&<div className="bk-prep-progress-options">{taskProgress[action].map(progress=><button type="button" className="bk-prep-choice" key={progress} data-prep-progress={task.progress===progress?progress:undefined} aria-pressed={task.progress===progress} onClick={()=>onChange({action:"set_task",formatId:format.id,task:action,progress})}>{taskLabel(action,progress)}</button>)}</div>}
       </div>;
      })}
      <div className="bk-prep-format-footer">
       {removing===format.id?<><span>Remove this format and its tasks?</span><button type="button" className="bk-prep-choice" onClick={()=>{onChange({action:"remove_format",formatId:format.id});setRemoving(null);setExpanded(null);}}>Remove</button><button type="button" className="bk-prep-choice" onClick={()=>setRemoving(null)}>Cancel</button></>:<>
       <button type="button" className="bk-prep-remove" onClick={()=>setRemoving(format.id)}><Trash2 size={13}/>Remove format</button>
       <button type="button" className="bk-prep-choice" aria-pressed={format.ready} data-prep-progress={format.ready?"ready":undefined} onClick={()=>onChange({action:"format_ready",formatId:format.id,ready:!format.ready})}><Check size={14}/>{format.ready?"Ready":"Mark Ready"}</button></>}
      </div>
     </div>}
    </section>;
   })}
   <button type="button" className="bk-prep-choice bk-prep-add" aria-expanded={adding} onClick={()=>setAdding(v=>!v)}><Plus size={15}/>Add format</button>
   {adding&&<div className="bk-prep-format-options">{formatChoices.map(format=>{const Icon=formatIcons[format];return <button type="button" key={format} className="bk-prep-choice" onClick={()=>add(format)}><Icon size={15}/>{formatLabels[format]}</button>;})}</div>}
  </FloatingChoiceMenu>
 </div>;
}
