"use client";
import {useEffect,useRef,useState} from "react";
import {X} from "lucide-react";
import {useDemoPlan,type PrivateBookDraft,type PrivateBookCommand} from "../components/DemoPlanContext";
import {topicHasAssignedStudent} from "../components/topic-assignment.mjs";
import courses from "../courses/catalog-preview.json";
import "../components/custom-course-editor.css";

export function AddBookIcon(){return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 6v15"/><polygon points="9 3 2 3 2 18 9 18 12 21 15 18 22 18 22 3 15 3 12 6 9 3"/><path d="M5 10h5M7.5 7.5v5"/></svg>;}
const catalog=new Map(courses.courses.map(c=>[c.id,c]));
export default function CustomBookEditor({onClose,onSaved}:{onClose:()=>void;onSaved:()=>void}){
 const plan=useDemoPlan();
 const dialog=useRef<HTMLDialogElement>(null);
 const [draft,setDraft]=useState<PrivateBookDraft>({title:"",author:null,isbn:null,notes:null});
 const [school,setSchool]=useState(true),[library,setLibrary]=useState(false),[destination,setDestination]=useState(""),[terms,setTerms]=useState<number[]>([]);
 const [saving,setSaving]=useState(false),[error,setError]=useState(""),[discard,setDiscard]=useState(false);
 const [retry,setRetry]=useState<Extract<PrivateBookCommand,{action:"create_connected_book"}>|null>(null);
 const busy=useRef(false);
 useEffect(()=>{const el=dialog.current;el?.showModal();return()=>el?.close();},[]);
 const options=plan.courses.filter(c=>c.stage==="planned").flatMap(c=>{
  const choice=plan.privateBooks?.courseChoices.find(x=>x.courseId===c.courseId);
  const published=catalog.get(c.courseId),custom=plan.customCourses.find(d=>"custom:"+d.id===c.courseId);
  if(!choice||(!published&&!custom))return [];
  const name=(published?.title??custom?.title??"Course")+(published?.gradeDisplay?" · "+published.gradeDisplay:custom?.grades.length?" · Grades "+custom.grades.join(", "):"");
  return [
    ...(c.studentIds.some(id=>plan.students.some(s=>s.id===id))?[{key:choice.courseChoiceId,courseChoiceId:choice.courseChoiceId,topicId:null,label:name}]:[]),
    ...c.topics.filter(t=>topicHasAssignedStudent(c,t.topicId,plan.students)).map(t=>({key:choice.courseChoiceId+":"+t.topicId,courseChoiceId:choice.courseChoiceId,topicId:t.topicId,label:name+" › "+(catalog.get(t.topicId)?.title??"Topic")})),
  ];
 }).sort((a,b)=>a.label.localeCompare(b.label));
 const selected=options.find(o=>o.key===destination);
 const valid=Boolean(draft.title.trim()&&(school?selected:library));
 const dirty=Boolean(draft.title||draft.author||draft.isbn||draft.notes||destination||library||terms.length);
 function dismiss(){if(busy.current)return;if(dirty||retry)setDiscard(true);else onClose();}
 async function save(){
  if(busy.current||(!retry&&!valid))return;
  const command=retry??{action:"create_connected_book" as const,requestId:crypto.randomUUID(),definition:{title:draft.title.trim(),author:draft.author?.trim()||null,isbn:draft.isbn?.trim()||null,notes:draft.notes?.trim()||null},courseChoiceId:school?selected!.courseChoiceId:null,topicId:school?selected!.topicId:null,terms:school?terms:[],library};
  busy.current=true;setSaving(true);setRetry(command);setError("");
  let ok=false;try{ok=await plan.savePrivateBook(command);}catch{}
  busy.current=false;setSaving(false);
  if(ok){onSaved();onClose();}else setError("Save was not confirmed. Retry the same request without creating a duplicate, or close and check My Books before starting again.");
 }
 return <dialog ref={dialog} className="custom-course-editor" aria-labelledby="custom-book-heading" onCancel={e=>{e.preventDefault();dismiss();}}>
  <header><h2 id="custom-book-heading">Add Custom Book</h2><button type="button" aria-label="Close" onClick={dismiss} disabled={saving}><X size={17}/></button></header>
  <div className="custom-course-body">
   <fieldset disabled={Boolean(retry)||saving} style={{border:0,padding:0,margin:0,display:"grid",gap:12,minWidth:0}}>
    <label>Book title *<input autoFocus maxLength={300} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
    <label>Author<input maxLength={300} value={draft.author??""} onChange={e=>setDraft({...draft,author:e.target.value})}/></label>
    <label>ISBN (optional)<input maxLength={80} value={draft.isbn??""} onChange={e=>setDraft({...draft,isbn:e.target.value})}/></label>
    <label>Notes<textarea rows={3} maxLength={20000} value={draft.notes??""} onChange={e=>setDraft({...draft,notes:e.target.value})}/></label>
    <h3>Where will you use this book?</h3>
    <div className="custom-student-selection">
     <label><input type="checkbox" checked={school} onChange={e=>setSchool(e.target.checked)}/> School</label>
     <label><input type="checkbox" checked={library} onChange={e=>setLibrary(e.target.checked)}/> Family Library</label>
    </div>
    {school&&<><label>Course or topic<select value={destination} onChange={e=>setDestination(e.target.value)}><option value="">Choose a planned course or topic</option>{options.map(o=><option key={o.key} value={o.key}>{o.label}</option>)}</select></label>
    {!options.length&&<p className="custom-course-note">Assign students to a course in My Plan first, or save this book to the Family Library.</p>}
    <p className="custom-course-note">Students are inherited from the selected course or topic.</p>
    <label>Terms (optional)</label><div className="custom-grade-options">{[1,2,3].map(t=><button type="button" key={t} aria-pressed={terms.includes(t)} onClick={()=>setTerms(v=>v.includes(t)?v.filter(x=>x!==t):[...v,t])}>Term {t}</button>)}</div></>}
    {library&&<p className="custom-course-note">Library membership is separate from school purchases. The full library view will be added later.</p>}
   </fieldset>
   {error&&<p role="alert" className="custom-course-error">{error}</p>}
  </div>
  {discard?<div className="custom-discard-confirm"><strong>Close this draft?</strong><p>{retry?"Check your plan before creating the book again.":"Unsaved changes will be discarded."}</p><div><button type="button" onClick={()=>setDiscard(false)}>Keep editing</button><button type="button" onClick={onClose}>Close draft</button></div></div>:<footer><button type="button" onClick={dismiss} disabled={saving}>Cancel</button><button className="custom-primary" type="button" disabled={saving||(!retry&&!valid)} onClick={()=>void save()}>{saving?"Saving…":retry?"Retry save":"Save Book"}</button></footer>}
 </dialog>;
}
