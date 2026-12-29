import {useState,type CSSProperties,type ReactNode} from "react";
import {Pencil,Plus,Trash2} from "lucide-react";
import DailyBoard from "./DailyBoard";
import {TimetableDayFrame,PeriodStartField} from "./TimetableBoard";
import type {FamilyBlock,BlockGroup} from "./family-blocks.mjs";
import type {WeekdayPlacement} from "./organization.mjs";
import {studentForKey} from "./organization.mjs";
import {clockLabel} from "./timetable.mjs";
type Student={id:string;displayName:string};
type Period="Morning"|"Afternoon";
type Draft=Omit<FamilyBlock,"id">&{id?:string};
const palette=["#596e5e","#7b8b7f","#9da89f","#adb58f","#bec5a6","#babbac","#cecfbd","#666d66"];
type Props={day:string;days:string[];students:Student[];allStudents:Student[];rows:WeekdayPlacement[];periods:{section:Period;groups:BlockGroup[];issue:boolean}[];
 duration:(key:string)=>number;timeLabel:(minutes:number)=>string;tint:(key:string)=>CSSProperties;
 card:(p:WeekdayPlacement,sid:string,names?:string[])=>ReactNode;
 drop:(section:Period,sid:string,blockId:string|null,beforeId?:string)=>ReactNode;
 add:(section:Period,sid:string,blockId:string|null,chooseStudent?:boolean)=>void;
 save:(draft:Draft)=>void;remove:(block:FamilyBlock)=>void;notice:string;dismiss:()=>void;
};
export default function FamilyBlocksBoard({day,days,students,allStudents,rows,periods,duration,timeLabel,tint,card,drop,add,save,remove,notice,dismiss}:Props){
 const [draft,setDraft]=useState<Draft|null>(null);
 const edit=(block:FamilyBlock)=>setDraft({...block});
 const create=(section:Period)=>setDraft({title:"",color:palette[0],days:[day],section});
 const valid=!!draft?.title.trim()&&!!draft.days.length;
 const names=(ids:string[])=>allStudents.filter(s=>ids.includes(s.id)).map(s=>s.displayName);
 const form=()=>draft?<form className="sc-block-editor" aria-label={draft.id?"Edit block":"Create block"} onSubmit={e=>{e.preventDefault();if(!valid)return;save({...draft,title:draft.title.trim()});setDraft(null);}} onKeyDown={e=>{if(e.key==="Escape"){e.preventDefault();setDraft(null);}}}>
  <label>Block name<input autoFocus required value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})} placeholder="e.g. Morning Together"/></label>
  <fieldset><legend>Weekdays</legend><div className="sc-block-days">{days.map(d=><label key={d}><input type="checkbox" checked={draft.days.includes(d)} onChange={()=>setDraft({...draft,days:draft.days.includes(d)?draft.days.filter(x=>x!==d):[...draft.days,d]})}/>{d.slice(0,3)}</label>)}</div></fieldset>
  <fieldset><legend>Color</legend><div className="sc-block-palette">{palette.map(color=><button key={color} type="button" aria-label={"Block color "+color} aria-pressed={draft.color===color} onClick={()=>setDraft({...draft,color})} style={{background:color}}/>)}</div></fieldset>
  <label>Start target (optional)<input type="time" value={draft.startGoal??""} onChange={e=>setDraft({...draft,startGoal:e.target.value||undefined})}/></label>
  <div className="sc-block-editor-actions"><button type="button" onClick={()=>setDraft(null)}>Cancel</button><button type="submit" disabled={!valid}>{draft.id?"Save":"Add block"}</button></div>
 </form>:null;
 function group(section:Period,g:BlockGroup){
  const block=g.block,bid=block?.id??null,ids=new Set(g.placementIds),groupRows=rows.filter(p=>ids.has(p.id));
  const fallback=(_section:string,sid:string)=>{const lane=groupRows.filter(p=>studentForKey(p.key)===sid);return <div key={sid} className="sc-day-zone">{lane.map(p=><div key={p.id}>{drop(section,sid,bid,p.id)}{card(p,sid)}</div>)}{drop(section,sid,bid)}<button type="button" className="sc-add-inline" onClick={()=>add(section,sid,bid)}>+ Add activity</button></div>;};
  return <section key={bid??"unassigned"} className="sc-family-block" style={{"--sc-block-color":block?.color??"#d2d6d2",...(block?.color==="#596e5e"?{"--sc-block-heading-bg":"var(--sc-inactive-switch-bg)"}:{})} as CSSProperties}>
   <div className="sc-timetable-period-heading sc-family-block-heading">
    <div className="sc-timetable-period-label"><span>{block?.title??"Not in a block"}</span><button type="button" className="sc-timetable-period-add" disabled={!students.length} title="Add activity" aria-label={"Add activity to "+(block?.title??"unassigned work")} onClick={()=>add(section,students[0].id,bid,true)}><Plus size={16}/></button>{block&&<><button type="button" className="sc-timetable-period-add" title="Edit block" aria-label={"Edit "+block.title} onClick={()=>edit(block)}><Pencil size={14}/></button><button type="button" className="sc-timetable-period-add" title="Remove block" aria-label={"Remove "+block.title} onClick={()=>{setDraft(null);remove(block);}}><Trash2 size={14}/></button></>}</div>
    <div className="sc-timetable-clock">{block&&<PeriodStartField section={block.title} goal={block.startGoal??""} actual={g.target} optional onChange={value=>save({...block,startGoal:value||undefined})}/>} {g.target!==null&&g.end!==null&&<span>– {clockLabel(g.end)}{g.lateBy?" · "+g.lateBy+"m later":""}</span>}<span className="sc-block-duration">{g.elapsed===null?"Time unresolved":timeLabel(g.elapsed)}</span></div>
   </div>
   {draft?.id===bid&&form()}
   <DailyBoard groupMode previewSection={section} hideHeadings mode="expanded" day={day} students={students} rows={groupRows} batches={[]} alignmentOverride={g.alignment??undefined} forceFallback={!g.alignment}
    duration={duration} timeLabel={timeLabel} tint={tint} heading={()=>null}
    card={(p,sid,shared)=>{const node=g.alignment?.nodes.find(n=>n.placementIds.includes(p.id));return card(p,sid,node?.shared?names(node.studentIds):shared);}}
    fallback={fallback} reviewOrder={()=>null} hasHiddenOrderConflict={()=>false}
    add={(_,sid)=><button type="button" className="sc-add-inline" onClick={()=>add(section,sid,bid)}>+ Add activity</button>}
    dropSlot={(_,sid,before)=>drop(section,sid,bid,before)} gapDrop={()=>null} gapControl={g=><small className="sc-block-gap-label">{timeLabel(g.minutes)}</small>} spacingControls={()=>null}/>
  </section>;
 }
 return <div className="sc-family-blocks">
  {notice&&<div role="status" className="sc-daily-layout-note">{notice} <button type="button" onClick={dismiss}>Dismiss</button></div>}
  <TimetableDayFrame students={students} clockRail={false}>
   {periods.map(({section,groups,issue})=><section key={section} className="sc-block-period" aria-label={section}>
    {issue&&<p role="status" className="sc-daily-layout-note">Some lessons are out of block order or combined across blocks. Move them into the same block or correct their order to restore the time calculation.</p>}
    {groups.map(g=>group(section,g))}
    {draft&&!draft.id&&draft.section===section&&form()}
    <div className="sc-block-add-row"><button type="button" className="sc-timetable-period-add" onClick={()=>create(section)}><Plus size={15}/> Add {section.toLowerCase()} block</button></div>
   </section>)}
  </TimetableDayFrame>
 </div>;
}
