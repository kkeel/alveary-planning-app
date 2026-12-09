"use client";
import {createContext,useContext,useEffect,useRef,useState,type ReactNode} from "react";
import {Lightbulb,SquareCheckBig,Plus,Trash2,X} from "lucide-react";
import {useDemoPlan,type CustomCourseDraft,type PrivateCustomCourse} from "./DemoPlanContext";
import {usePlanningDesk} from "./PlanningDeskContext";
import "./custom-course-editor.css";

const subjects=["Architecture","Art","Bible","Citizenship","English","Geography","History","Latin","Life Skills","Literature","Math","Modern Language","Music","Physical Education","Science","Other"];
type Schedule=CustomCourseDraft["schedules"][number];
const blankSchedule=():Schedule=>({weekly:null,minutes:null,weeklyPlus:false,minutesPlus:false,period:null,teacher:null,gradeBand:null,note:null});
const blank=():CustomCourseDraft=>({title:"",subject:"",grades:[],description:null,tips:null,schedules:[]});
type Recovery={draft:CustomCourseDraft;courseId?:string;students:string[];planned:boolean};
type CreationLifecycle={onSaving:()=>void;onSettled:(success:boolean)=>void};
type EditorAccess={available:boolean;open:(courseId?:string,onCreated?:(title:string,subject:string)=>void,lifecycle?:CreationLifecycle)=>void};
const EditorContext=createContext<EditorAccess>({available:false,open:()=>{}});
export function useCustomCourseEditor(){return useContext(EditorContext);}
export function AddCustomCourseButton({className="planning-icon-control"}:{className?:string}){
  const editor=useCustomCourseEditor();
  return editor.available?<button type="button" className={className} title="Add custom course" aria-label="Add custom course" onClick={()=>editor.open()}><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polygon points="5.5 20 18 20 19.5 18.5 19.5 3.5 18 2 5.5 2 5.5 20"/><path d="M9 20v2.5M15 2v18M10.25 8.5v5M7.75 11h5"/></svg></button>:null;
}
export function CustomCourseEditorProvider({children}:{children:ReactNode}){
  const demo=useDemoPlan(), desk=usePlanningDesk();
  // Until the coordinated rollout is enabled, no unfinished editor is exposed.
  const available=demo.ready && process.env.NEXT_PUBLIC_ENABLE_PRIVATE_CUSTOM_COURSES==="true";
  const [target,setTarget]=useState<string|null>(null);
  const [recovery,setRecovery]=useState<Recovery|null>(null);
  const [restored,setRestored]=useState<Recovery|null>(null);
  const submitting=useRef(false);
  const creationLifecycle=useRef<CreationLifecycle|undefined>(undefined);
  const createdCallback=useRef<((title:string,subject:string)=>void)|undefined>(undefined);
  const [submittingUI,setSubmittingUI]=useState(false);
  const active=useRef(true);
  useEffect(()=>{active.current=true;return()=>{active.current=false;};},[]);
  async function submit(item:Recovery){
    if(submitting.current)return;
    if(!item.courseId)creationLifecycle.current?.onSaving();
    submitting.current=true;setSubmittingUI(true);setRecovery(null);setRestored(null);setTarget(null);
    if(!item.courseId&&!createdCallback.current)desk.setTab(item.planned?"plan":"think");
    let ok=false;
    try{ok=await demo.saveCustomCourse(item.draft,item.courseId,item.students);}catch{}
    if(!active.current)return;
    submitting.current=false;setSubmittingUI(false);
    if(!ok)setRecovery(item);
    else if(!item.courseId&&item.planned){createdCallback.current?.(item.draft.title,item.draft.subject);createdCallback.current=undefined;}
    if(!item.courseId){creationLifecycle.current?.onSettled(ok&&item.planned);if(ok)creationLifecycle.current=undefined;}
  }
  const definition=target && target!=="new"?demo.customCourses.find(c=>"custom:"+c.id===target):undefined;
  return <EditorContext.Provider value={{available:available&&!submittingUI&&!recovery&&!demo.pendingCustomCourseIds.length,open:(id,onCreated,lifecycle)=>{if(available&&!submitting.current&&!recovery&&!demo.pendingCustomCourseIds.length){createdCallback.current=onCreated;creationLifecycle.current=lifecycle;setRestored(null);setTarget(id??"new");}}}}>
    {children}
    {available&&recovery&&<div className="custom-save-recovery" role="alert"><strong>Custom course save not confirmed</strong><p>Your draft is still here. Check your plan for the course before submitting again, to avoid duplicates.</p><div><button type="button" onClick={()=>setRecovery(null)}>Discard draft</button><button type="button" disabled={submittingUI||demo.pendingCustomCourseIds.length>0} onClick={()=>{setRestored(recovery);setTarget(recovery.courseId??"new");setRecovery(null);}}>Review course</button></div></div>}
    {available&&target&&(target==="new"||definition||restored)&&<CustomCourseEditor key={target} definition={definition} restored={restored}
      onClose={()=>{creationLifecycle.current?.onSettled(false);creationLifecycle.current=undefined;createdCallback.current=undefined;setTarget(null);setRestored(null);}} onSubmit={submit}/> }
  </EditorContext.Provider>;
}
function CustomCourseEditor({definition,restored,onClose,onSubmit}:{definition?:PrivateCustomCourse;restored:Recovery|null;onClose:()=>void;onSubmit:(item:Recovery)=>void}){
  const demo=useDemoPlan();
  const dialog=useRef<HTMLDialogElement>(null);
  const [draft,setDraft]=useState<CustomCourseDraft>(()=>restored?.draft??(definition?{...definition,schedules:definition.schedules.map(s=>({...s}))}:blank()));
  const [students,setStudents]=useState<string[]>(restored?.students??[]);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [selecting,setSelecting]=useState(Boolean(restored?.planned));
  const [confirmDelete,setConfirmDelete]=useState(false);
  const [confirmDiscard,setConfirmDiscard]=useState(false);
  const dirty=JSON.stringify(draft)!==JSON.stringify(definition?{...definition,schedules:definition.schedules}:blank())||students.length>0;
  useEffect(()=>{const el=dialog.current;el?.showModal();return()=>{el?.close();};},[]);
  function dismiss(){if(saving)return;if(confirmDiscard){setConfirmDiscard(false);return;}if(dirty)setConfirmDiscard(true);else onClose();}
  function patch<K extends keyof CustomCourseDraft>(key:K,value:CustomCourseDraft[K]){setDraft(d=>({...d,[key]:value}));}
  function schedulePatch(index:number,change:Partial<Schedule>){setDraft(d=>({...d,schedules:d.schedules.map((s,i)=>i===index?{...s,...change}:s)}));}
  const valid=Boolean(draft.title.trim()&&draft.subject&&draft.schedules.every(s=>[s.weekly,s.minutes].every(v=>v!==null&&Number.isInteger(v)&&v>0&&v<=2147483647)));
  async function save(planned:boolean){
    if(!valid||saving||(!definition&&planned&&!students.length))return;
    const normalized={...draft,title:draft.title.trim(),schedules:draft.schedules.map(s=>({...s,gradeBand:null,note:null}))};
    onSubmit({draft:normalized,courseId:definition?"custom:"+definition.id:restored?.courseId,students:planned?students:[],planned});
  }
  async function remove(){
    if(!definition||saving)return;
    setSaving(true);setError("");
    const ok=await demo.deleteCustomCourse("custom:"+definition.id);
    setSaving(false);
    if(ok)onClose();else setError("Your course couldn't be deleted.");
  }
  return <dialog ref={dialog} className="custom-course-editor" aria-labelledby="custom-course-heading" onCancel={e=>{e.preventDefault();dismiss();}}>
    <header><h2 id="custom-course-heading">{definition?"Edit custom course":"Add custom course"}</h2><button type="button" aria-label="Close" title="Close" disabled={saving} onClick={dismiss}><X size={19}/></button></header>
    <div className="custom-course-body" inert={confirmDiscard || saving}>
      <p className="custom-course-note">Only your family can see this course.</p>
      <label>Course name<input autoFocus maxLength={300} value={draft.title} onChange={e=>patch("title",e.target.value)} placeholder="e.g. Algebra II"/></label>
      <label>Subject<select value={draft.subject} onChange={e=>patch("subject",e.target.value)}><option value="">Choose a subject</option>{subjects.map(s=><option key={s}>{s}</option>)}</select></label>
      <details name="custom-course-optional"><summary>Recommended grades {draft.grades.length>0&&<small> · {draft.grades.map(g=>g===0?"K":g).join(", ")}</small>}</summary>
        <div className="custom-grade-options">{Array.from({length:13},(_,g)=><button key={g} type="button" aria-pressed={draft.grades.includes(g)} onClick={()=>patch("grades",draft.grades.includes(g)?draft.grades.filter(x=>x!==g):[...draft.grades,g].sort((a,b)=>a-b))}>{g===0?"K":g}</button>)}</div>
        <p className="custom-course-note">Optional guidance, not a restriction on student assignments.</p>
      </details>
      <details name="custom-course-optional"><summary>Scheduling {draft.schedules.length>0&&<small> · {draft.schedules.length} {draft.schedules.length===1?"option":"options"}</small>}</summary>
        {draft.schedules.map((s,i)=><div className="custom-schedule-line" key={s.id??i}>
          <div className="custom-schedule-fields">
            <label><span className="sr-only">Sessions per week</span><input aria-label="Sessions per week" required type="number" min={1} max={2147483647} step={1} placeholder="—" value={s.weekly??""} onChange={e=>schedulePatch(i,{weekly:e.target.value===""?null:Number(e.target.value),...(e.target.value===""?{weeklyPlus:false}:{})})}/></label>
            <button type="button" aria-label="Or more sessions per week" aria-pressed={s.weeklyPlus} disabled={s.weekly===null} onClick={()=>schedulePatch(i,{weeklyPlus:!s.weeklyPlus})}>+</button><span>×/week</span>
            <label><span className="sr-only">Minutes per session</span><input aria-label="Minutes per session" required type="number" min={1} max={2147483647} step={1} placeholder="—" value={s.minutes??""} onChange={e=>schedulePatch(i,{minutes:e.target.value===""?null:Number(e.target.value),...(e.target.value===""?{minutesPlus:false}:{})})}/></label>
            <button type="button" aria-label="Or more minutes per session" aria-pressed={s.minutesPlus} disabled={s.minutes===null} onClick={()=>schedulePatch(i,{minutesPlus:!s.minutesPlus})}>+</button><span>min</span>
            <select aria-label="Lesson period" value={s.period??""} onChange={e=>schedulePatch(i,{period:e.target.value||null})}><option value="">Period</option><option value="*">* Morning</option><option value="_">_ Afternoon</option><option value="*or_">*or_ Either</option></select>
            <select aria-label="Teacher attention" value={s.teacher??""} onChange={e=>schedulePatch(i,{teacher:e.target.value||null})}><option value="">Attention</option><option value="🅃">🅃 Teacher-led</option><option value="⬔">⬔ Some help</option><option value="☐">☐ Independent</option></select>
            <button type="button" aria-label={"Remove schedule option "+(i+1)} onClick={()=>patch("schedules",draft.schedules.filter((_,j)=>j!==i))}><Trash2 size={15}/></button>
          </div>
        </div>)}
        <button type="button" className="custom-add-option" disabled={draft.schedules.length>=30} onClick={()=>patch("schedules",[...draft.schedules,blankSchedule()])}><Plus size={15}/> Add scheduling option</button>
        <p className="custom-course-note">Scheduling is optional. Each option requires times per week and minutes; period and teacher attention may be blank.</p>
      </details>
      <details name="custom-course-optional"><summary>Description &amp; tips</summary><label>Description<textarea rows={3} maxLength={20000} value={draft.description??""} onChange={e=>patch("description",e.target.value||null)}/></label><label>Tips<textarea rows={2} maxLength={20000} value={draft.tips??""} onChange={e=>patch("tips",e.target.value||null)}/></label></details>
      {!definition&&selecting&&<section className="custom-student-selection" aria-label="Assign students"><h3>Assign students</h3>{demo.students.length?demo.students.map(s=><label key={s.id}><input type="checkbox" checked={students.includes(s.id)} onChange={e=>setStudents(prev=>e.target.checked?[...prev,s.id]:prev.filter(id=>id!==s.id))}/>{s.displayName}</label>):<p>Add students from the Students page before adding this course to My Plan.</p>}</section>}
      {!valid&&draft.schedules.some(s=>s.weekly===null||s.minutes===null)&&<p className="custom-course-note" role="status">Enter times per week and minutes for every scheduling option, or remove the unfinished option.</p>}
      {error&&<p role="alert" className="custom-course-error">{error}</p>}
      {confirmDelete&&<div role="alert"><p>Delete this custom course and its planning connections?</p><button type="button" disabled={saving} onClick={remove}>Delete course</button> <button type="button" onClick={()=>setConfirmDelete(false)}>Cancel</button></div>}
    </div>
    {confirmDiscard?<div className="custom-discard-confirm" role="alert"><strong>You have unsaved changes</strong><p>Would you like to keep editing or discard your changes?</p><div><button type="button" onClick={onClose}>Discard changes</button><button type="button" className="custom-primary" onClick={()=>setConfirmDiscard(false)}>Keep editing</button></div></div>:<footer>
      {definition?<><button type="button" disabled={saving} onClick={()=>setConfirmDelete(true)}><Trash2 size={16}/> Delete</button><button type="button" className="custom-primary" disabled={!valid||saving} onClick={()=>save(false)}>Save changes</button></>:<>
        <button type="button" disabled={!valid||saving} onClick={()=>save(false)}><Lightbulb size={17}/> Think Tank</button>
        <button type="button" className="custom-primary" disabled={!valid||saving||(selecting&&!students.length)} onClick={()=>selecting?save(true):setSelecting(true)}><SquareCheckBig size={17}/> {selecting?"Add to My Plan":"Assign students"}</button>
      </>}
    </footer>}
  </dialog>;
}
