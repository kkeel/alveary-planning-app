"use client";
import {useEffect,useId,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {ChevronDown} from "lucide-react";
import {sectionTimeDisplay,sectionTimeDisplayFlags,type SectionTimeDisplay} from "./view-preferences.mjs";
export type {SectionTimeDisplay} from "./view-preferences.mjs";
export type TotalOption={id:string;title:string};
export function useDailyTotalPreference(key:string|null){
 const [record,setRecord]=useState<{key:string|null;excluded:string[]}>({key:null,excluded:[]});
 const excluded=record.key===key?record.excluded:[];
 useEffect(()=>{
  let values:string[]=[];
  if(key)try{const saved:unknown=JSON.parse(localStorage.getItem(key)??"[]");if(Array.isArray(saved))values=saved.filter((v):v is string=>typeof v==="string");}catch{/* storage unavailable */}
  setRecord({key,excluded:values});
 },[key]);
 function replace(next:string[]){
  setRecord({key,excluded:next});
  if(key)try{localStorage.setItem(key,JSON.stringify(next));}catch{/* session preference still works */}
 }
 function change(id:string,included:boolean){replace(included?excluded.filter(v=>v!==id):[...new Set([...excluded,id])]);}
 return {excluded,change,replace};
}
export type DailyTotalPreference=ReturnType<typeof useDailyTotalPreference>;
export function useSectionTimeDisplayPreference(key:string|null){
 const totals=useDailyTotalPreference(key);
 const start=useDailyTotalPreference(key?key+":start-times":null);
 // Preserve the two existing storage keys. Both means start is enabled and totals are not hidden.
 const starts=start.excluded;
 function display(id:string,allowBoth=true):SectionTimeDisplay{return sectionTimeDisplay(totals.excluded,starts,id,allowBoth);}
 function replaceDisplay(hidden:string[],nextStarts:string[]){totals.replace([...new Set(hidden)]);start.replace([...new Set(nextStarts)]);}
 function setDisplay(id:string,mode:SectionTimeDisplay){const {hideTotals,showStart}=sectionTimeDisplayFlags(mode);replaceDisplay([...totals.excluded.filter(v=>v!==id),...(hideTotals?[id]:[])],[...starts.filter(v=>v!==id),...(showStart?[id]:[])]);}
 return {...totals,starts,display,setDisplay,replaceDisplay,change:(id:string,included:boolean)=>setDisplay(id,included?"totals":"none")};
}
export type SectionTimeDisplayPreference=ReturnType<typeof useSectionTimeDisplayPreference>;
export function DailyTotal({label,minutes,options,preference}:{label:string;minutes:number|null;options:readonly TotalOption[];preference:DailyTotalPreference}){
 const [position,setPosition]=useState<{left:number;top:number}|null>(null);
 const trigger=useRef<HTMLButtonElement>(null),panel=useRef<HTMLDivElement>(null),panelId=useId();
 const filtered=options.some(o=>preference.excluded.includes(o.id));
 const value=minutes===null?"—":minutes>=60?Math.floor(minutes/60)+"h"+(minutes%60?" "+minutes%60+"m":""):minutes+"m";
 function close(restore=false){setPosition(null);if(restore)trigger.current?.focus({preventScroll:true});}
 useEffect(()=>{
  if(!position)return;
  panel.current?.querySelector<HTMLInputElement>("input")?.focus({preventScroll:true});
  const outside=(e:PointerEvent)=>{if(!panel.current?.contains(e.target as Node)&&!trigger.current?.contains(e.target as Node))close();};
  const escape=(e:KeyboardEvent)=>{if(e.key==="Escape"){e.stopPropagation();close(true);}};
  const moved=(e:Event)=>{if(!panel.current?.contains(e.target as Node))close();};
  document.addEventListener("pointerdown",outside);document.addEventListener("keydown",escape,true);window.addEventListener("resize",moved);window.addEventListener("scroll",moved,true);
  return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",escape,true);window.removeEventListener("resize",moved);window.removeEventListener("scroll",moved,true);};
 },[position]);
 return <><button ref={trigger} type="button" className={"sc-daily-total-trigger"+(filtered?" is-filtered":"")} aria-label={label+" daily total: "+value+(filtered?", selected sections":"")+". Choose included sections"} title="Choose which sections count toward daily totals" aria-expanded={!!position} aria-controls={position?panelId:undefined} onClick={()=>{if(position){close();return;}const r=trigger.current!.getBoundingClientRect();setPosition({left:Math.max(8,Math.min(r.left,window.innerWidth-216)),top:Math.min(r.bottom+5,Math.max(8,window.innerHeight-210))});}}>{value}<ChevronDown size={11} aria-hidden="true"/></button>
 {position&&createPortal(<div ref={panel} id={panelId} role="dialog" aria-label="Include in daily totals" className="sc-daily-total-popover sc-daily-total-menu" style={position}><strong className="sc-popup-title">Include in daily totals</strong>{options.map(o=><label key={o.id}><input type="checkbox" checked={!preference.excluded.includes(o.id)} onChange={e=>preference.change(o.id,e.target.checked)}/><span>{o.title}</span></label>)}<button type="button" onClick={()=>close(true)}>Done</button></div>,document.body)}</>;
}
