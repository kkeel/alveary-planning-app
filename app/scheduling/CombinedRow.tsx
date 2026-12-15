import {useId,useRef,useState,type Dispatch,type SetStateAction,type ReactNode,type DragEvent} from "react";
import {UsersRound,Sun,Sunset,CalendarOff,CalendarDays,Split,ChevronDown} from "lucide-react";
import FloatingChoiceMenu from "../components/FloatingChoiceMenu";
import {alignDays,reviewOptions,type Batch} from "./desk-groups.mjs";
import {addWeekday,removeWeekday,type ScheduleState} from "./organization.mjs";

export default function CombinedRow({batch,state,setState,days,controls,children,start,end,onOpen,onKeep,acknowledged}:{
 batch:Batch;state:ScheduleState;setState:Dispatch<SetStateAction<ScheduleState>>;days:string[];
 onKeep:()=>void;acknowledged:boolean;onOpen:(open:boolean)=>void;controls:ReactNode;children:ReactNode;start:(event:DragEvent)=>void;end:()=>void;
}){
 const {members,keys,weekly,minutes,section,unlimited}=batch;
 const [open,setOpen]=useState(false);
 const [slot,setSlot]=useState(section??"Morning");
 const [expanded,setExpanded]=useState(false);
 const trigger=useRef<HTMLButtonElement>(null);
 const id=useId();
 const {groups,reason}=reviewOptions(state.weekday,keys);
 const conflict=groups.length>1;
 const count=groups[0].pattern.length;
 const ready=!conflict&&(unlimited||count<(weekly??0));
 const names=members.map(a=>a.studentName).join(", ");
 function close(){onOpen(false);setOpen(false);trigger.current?.focus({preventScroll:true});}
 function adjust(day:string,add:boolean){
  const ids=keys.map(()=>crypto.randomUUID());
  setState(s=>keys.reduce((next,key,i)=>{
   if(add)return addWeekday(next,ids[i],key,day,slot);
   const last=next.weekday.filter(p=>p.key===key&&p.day===day&&p.section===slot).at(-1);
   return last?removeWeekday(next,last.id):next;
  },s));
 }
 return <div className="sc-together">
  <div className="sc-together-line sc-scheduling-row">
   <button type="button" draggable={ready} onDragStart={start} onDragEnd={end}
     className="sc-combined-student-trigger sc-row-student" aria-expanded={expanded} title="Show individual scheduling controls" onClick={()=>setExpanded(v=>!v)}>
    {ready&&<span className="sc-grip" title="Drag group" aria-hidden="true">⠿</span>}
    <UsersRound size={12} aria-label="Combined"/><span className="sc-group-names">{names}</span>
    <ChevronDown aria-hidden="true" size={11} style={{transform:expanded?"rotate(180deg)":undefined}}/>
   </button>
   {controls}
   <button type="button" ref={trigger} className={"sc-inline-pref sc-row-placement"+(conflict&&!acknowledged?" sc-review-action":"")} aria-expanded={open} aria-controls={id}
     aria-label={(conflict?"Review different days for ":"Schedule together for ")+names}
     onClick={()=>{setSlot(section??"Morning");onOpen(!open);setOpen(!open);}}>{conflict?(acknowledged?"Days":"Review"):count+"/"+(weekly??"—")+" +"}</button>
  </div>
  <FloatingChoiceMenu open={open} triggerRef={trigger} onDismiss={close} id={id}
    align="start" className="sc-combined-menu sc-page" label={"Schedule "+names}>
   <strong>{members[0].title}</strong>
   {conflict?<>
    <p className="sc-review-reason"><CalendarDays size={15} aria-hidden="true"/>{reason}</p>
    <div className="sc-pattern-list">
     <span>Use one schedule for everyone</span>
     {groups.map(group=>{
      const slots=[...new Set(group.pattern)];
      return <button key={group.key} className="priority-option sc-pattern" type="button"
       disabled={!slots.length||(!unlimited&&group.pattern.length>(weekly??0))}
       onClick={()=>{
        const ids=keys.flatMap(()=>group.pattern.map(()=>crypto.randomUUID()));
        setState(s=>{let n=0;return alignDays(s,keys,group.key,()=>ids[n++]);});
        close();
       }}>
       {!slots.length&&<span><CalendarOff size={15} aria-hidden="true"/>Unscheduled</span>}
       {slots.map(slot=>{
        const [day,period]=slot.split(" · ");
        const total=group.pattern.filter(value=>value===slot).length;
        const Icon=period==="Morning"?Sun:Sunset;
        return <span key={slot}><Icon size={15} aria-hidden="true"/>{day} {period.toLowerCase()}{total>1?" ×"+total:""}</span>;
       })}
       <small>{group.keys.map(k=>members[keys.indexOf(k)].studentName).join(", ")}</small>
      </button>;
     })}
    </div>
    <button className="priority-option" type="button" onClick={()=>{onKeep();close();}}>
     <Split size={15} aria-hidden="true"/>Keep separate schedules
    </button>
   </>:<>
    <p>{names} · {minutes} min · {count}/{weekly??"—"} placed</p>
    <div className="sc-combined-sections">
     {["Morning","Afternoon"].map(value=><button key={value} className="priority-option" type="button"
      aria-pressed={slot===value} onClick={()=>setSlot(value)}>{value==="Morning"?<Sun size={14} aria-hidden="true"/>:<Sunset size={14} aria-hidden="true"/>}{value}</button>)}
    </div>
    <div className="sc-day-counters" style={{gridTemplateColumns:"repeat("+days.length+",minmax(0,1fr))"}}>
    {days.map(day=>{
     const n=groups[0].pattern.filter(p=>p===day+" · "+slot).length;
     const label=day==="Thursday"?"Th":day==="Saturday"?"Sa":day==="Sunday"?"Su":day.slice(0,1);
     return <div className={"sc-day-counter"+(n?" has-placements":"")} key={day}>
      <button type="button" className="sc-day-chip" aria-pressed={n>0} disabled={!n&&!ready} onClick={()=>{if(!n)adjust(day,true);}} aria-label={day+(n?" — "+n+" scheduled":" — add everyone")}>{label}{n>1&&<small className="sc-day-badge">{n}</small>}</button>
      <div className="sc-day-adjust">{n>0&&<><button type="button" aria-label={"Remove one on "+day} onClick={()=>adjust(day,false)}>−</button><button type="button" disabled={!ready} aria-label={"Add everyone on "+day} onClick={()=>adjust(day,true)}>+</button></>}</div>
     </div>;
    })}
    </div>
    <button className="priority-option" type="button" onClick={close}>Done</button>
   </>}
  </FloatingChoiceMenu>
  {expanded&&children}
 </div>;
}
