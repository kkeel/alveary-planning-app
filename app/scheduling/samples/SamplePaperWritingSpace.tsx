import type {PaperWritingPlan} from "./paper-writing.mjs";

// One paper component for loop, weekly checklist and term checklist layouts.
export default function SamplePaperWritingSpace({plan}:{plan:PaperWritingPlan|null}){
 if(!plan)return null;
 return <div className={"sc-paper-writing"+(plan.sections.length>1?" has-planning-panels":"")} style={{height:plan.height}}>
  {plan.sections.map(label=><div className="sc-paper-writing-panel" key={label}><strong>{label}</strong>
   <div className="sc-paper-writing-box"><div className={"sc-time-paper-notes-rules"+(label!=="Notes"?" sc-paper-writing-task-rules":"")} aria-hidden="true">{Array.from({length:plan.lines},(_,i)=><span key={i}>{label!=="Notes"&&<i className="sc-paper-writing-check"/>}</span>)}</div></div>
  </div>)}
 </div>;
}
