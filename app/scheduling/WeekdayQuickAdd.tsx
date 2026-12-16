import {Sun,Sunset} from "lucide-react";
import {addWeekday,changeIntent,removeWeekday,type ScheduleState} from "./organization.mjs";
import type {Dispatch,SetStateAction} from "react";

export default function WeekdayQuickAdd({title,names,keys,minutes,weekly,unlimited,section,days,state,setState,onDone}:{
 title:string;names:string;keys:string[];minutes:number|null|undefined;weekly:number|null|undefined;
 unlimited:boolean;section:string;days:string[];state:ScheduleState;
 setState:Dispatch<SetStateAction<ScheduleState>>;onDone:()=>void;
}){
 const count=state.weekday.filter(p=>p.key===keys[0]).length;
 const canAdd=unlimited||keys.every(key=>state.weekday.filter(p=>p.key===key).length<(weekly??0));
 function adjust(day:string,adding:boolean){
  const ids=keys.map(()=>crypto.randomUUID());
  setState(s=>{
   if(adding&&!unlimited&&keys.some(key=>s.weekday.filter(p=>p.key===key).length>=(weekly??0)))return s;
   return keys.reduce((next,key,i)=>{
    if(adding)return addWeekday(next,ids[i],key,day,section);
    const last=next.weekday.filter(p=>p.key===key&&p.day===day&&p.section===section).at(-1);
    return last?removeWeekday(next,last.id):next;
   },s);
  });
 }
 return <div className="sc-weekday-quick-add">
  <strong>{title}</strong>
  <small>{names} · {minutes??"—"} min · {count}/{weekly??"—"} placed</small>
  <div className="sc-quick-add-periods">
   {["Morning","Afternoon"].map(value=><button key={value} type="button" aria-pressed={section===value}
    onClick={()=>setState(s=>keys.reduce((next,key)=>changeIntent(next,key,{section:value}),s))}>
    {value==="Morning"?<Sun size={14} aria-hidden="true"/>:<Sunset size={14} aria-hidden="true"/>}{value}
   </button>)}
  </div>
  <div className="sc-day-counters" style={{gridTemplateColumns:"repeat("+days.length+",minmax(0,1fr))"}}>
   {days.map(day=>{
    const n=state.weekday.filter(p=>p.key===keys[0]&&p.day===day&&p.section===section).length;
    const label=day==="Thursday"?"Th":day==="Saturday"?"Sa":day==="Sunday"?"Su":day.slice(0,1);
    return <div className={"sc-day-counter"+(n?" has-placements":"")} key={day}>
     <button type="button" className="sc-day-chip" aria-pressed={n>0} disabled={!n&&!canAdd} onClick={()=>{if(!n)adjust(day,true);}}
      aria-label={day+" "+section+(n?" — "+n+" scheduled":" — add activity")}>{label}{n>1&&<small className="sc-day-badge">{n}</small>}</button>
     <div className="sc-day-adjust">{n>0&&<><button type="button" onClick={()=>adjust(day,false)} aria-label={"Remove one from "+day}>−</button><button type="button" disabled={!canAdd} onClick={()=>adjust(day,true)} aria-label={"Add one to "+day}>+</button></>}</div>
    </div>;
   })}
  </div>
  <button type="button" className="sc-quick-add-done" onClick={onDone}>Done</button>
 </div>;
}
