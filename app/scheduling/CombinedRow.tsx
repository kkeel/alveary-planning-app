import {useId,useRef,useState,type Dispatch,type SetStateAction,type ReactNode,type DragEvent} from "react";
import {UsersRound} from "lucide-react";
import FloatingChoiceMenu from "../components/FloatingChoiceMenu";
import {alignDays,placementPattern,type Batch} from "./desk-groups.mjs";
import {addWeekday,removeWeekday,type ScheduleState} from "./organization.mjs";

export default function CombinedRow({batch,state,setState,days,children,start,end,onOpen,onKeep,acknowledged}:{
 batch:Batch;state:ScheduleState;setState:Dispatch<SetStateAction<ScheduleState>>;days:string[];
 onKeep:()=>void;acknowledged:boolean;onOpen:(open:boolean)=>void;children:ReactNode;start:(event:DragEvent)=>void;end:()=>void;
}){
 const {members,keys,weekly,minutes,section,unlimited}=batch;
 const [open,setOpen]=useState(false);
 const [slot,setSlot]=useState(section??"Morning");
 const [expanded,setExpanded]=useState(false);
 const trigger=useRef<HTMLButtonElement>(null);
 const id=useId();
 const patterns=keys.map(key=>placementPattern(state.weekday,key));
 const conflict=new Set(patterns.map(p=>JSON.stringify(p))).size>1;
 const count=patterns[0].length;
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
  <div className="sc-together-line">
   <button type="button" draggable={ready} onDragStart={start} onDragEnd={end}
     aria-expanded={expanded} title="Show individual scheduling controls" onClick={()=>setExpanded(v=>!v)}>
    <UsersRound size={12} aria-label="Combined"/><span>{names}</span>
    <span>{weekly??"—"}×{minutes}m</span><span aria-hidden="true">{expanded?"▴":"▾"}</span>
   </button>
   <button type="button" ref={trigger} className={conflict&&!acknowledged?"sc-review-action":""} aria-expanded={open} aria-controls={id}
     aria-label={(conflict?"Review different days for ":"Schedule together for ")+names}
     onClick={()=>{setSlot(section??"Morning");onOpen(!open);setOpen(!open);}}>{conflict?(acknowledged?"Days":"Review"):count+"/"+(weekly??"—")+" +"}</button>
  </div>
  <FloatingChoiceMenu open={open} triggerRef={trigger} onDismiss={close} id={id}
    className="sc-combined-menu" label={"Schedule "+names}>
   <strong>{members[0].title}</strong>
   {conflict?<>
    <p>Choose a schedule for everyone. This replaces other days for this activity.</p>
    {keys.map((key,i)=><button key={key} className="priority-option" type="button"
      disabled={!patterns[i].length||(!unlimited&&patterns[i].length>(weekly??0))}
      onClick={()=>{
       const ids=keys.flatMap(()=>patterns[i].map(()=>crypto.randomUUID()));
       setState(s=>{let n=0;return alignDays(s,keys,key,()=>ids[n++]);});
       close();
      }}>{members[i].studentName} · {patterns[i].join(", ")||"Unscheduled"}</button>)}
    <button className="priority-option" type="button" onClick={()=>{onKeep();close();}}>Keep different days</button>
   </>:<>
    <p>{names} · {minutes} min · {count}/{weekly??"—"} placed</p>
    <div className="sc-combined-sections">
     {["Morning","Afternoon"].map(value=><button key={value} className="priority-option" type="button"
      aria-pressed={slot===value} onClick={()=>setSlot(value)}>{value}</button>)}
    </div>
    {days.map(day=>{
     const n=patterns[0].filter(p=>p===day+" · "+slot).length;
     return <div className="sc-combined-day" key={day}><span>{day}</span>
      <button type="button" disabled={!n} aria-label={"Remove one on "+day} onClick={()=>adjust(day,false)}>−</button>
      {n}<button type="button" disabled={!ready} aria-label={"Add everyone on "+day} onClick={()=>adjust(day,true)}>+</button>
     </div>;
    })}
    <button className="priority-option" type="button" onClick={close}>Done</button>
   </>}
  </FloatingChoiceMenu>
  {expanded&&children}
 </div>;
}
