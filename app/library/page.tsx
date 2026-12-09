"use client";
import {useMemo,useState} from "react";
import {BookOpen,Library,List,Search} from "lucide-react";
import {useDemoPlan,type LibraryStatus} from "../components/DemoPlanContext";
import {useCustomBookEditor,AddBookIcon} from "../books/CustomBookEditor";
import ResourceCover from "../books/ResourceCover";
import {BookPreparationLines} from "../books/BookPreparationEditor";
import type {PreparationCommand} from "../books/book-preparation.mjs";
import catalog from "../books/catalog-resources-preview.json";
import curriculum from "../courses/catalog-preview.json";
import {buildBookCourseGroups,bookContextsFromGroups} from "../books/book-course-groups.mjs";
import {sharedBookConnections} from "../books/book-student-groups.mjs";
import {subjectColor} from "../courses/legacy-subject-colors.mjs";
import "../books/book-planning.css";
import "./library.css";

type GroupMode="all"|"subject"|"student";
type LibraryBook={id:string;title:string;author:string|null;isbn:string|null;notes:string|null;links:{label:string;url:string}[];subjects:string[];students:string[];custom:boolean;status:LibraryStatus};
const statusLabels:Record<LibraryStatus,string>={owned:"Owned",borrowed:"Borrowed",wish:"Wish List"};
const published=new Map(catalog.resources.map(r=>[r.id,r]));
const byCourse=new Map(curriculum.courses.map(c=>[c.id,c]));
export default function LibraryPage(){
 const plan=useDemoPlan(),editor=useCustomBookEditor();
 const [view,setView]=useState<"shelf"|"list">("shelf"),[group,setGroup]=useState<GroupMode>("subject"),[query,setQuery]=useState(""),[selected,setSelected]=useState<string|null>(null);
 const [filter,setFilter]=useState<"all"|LibraryStatus>("all"),[saving,setSaving]=useState(false),[error,setError]=useState("");
 const books=useMemo(()=>{
  if(!plan.privateBooks)return [];
  const connections=buildBookCourseGroups(catalog,curriculum,{scope:"school",savedCourses:plan.courses,students:plan.students,privateBooks:plan.privateBooks,customCourses:plan.customCourses,bookDecisions:plan.bookDecisions});
  const contexts=bookContextsFromGroups(connections),sharing=sharedBookConnections(connections,plan.courses,plan.students);
  const definitions=new Map(plan.privateBooks.definitions.map(d=>[d.id,d]));
  const result:LibraryBook[]=[];
  for(const id of new Set(plan.privateBooks.library)){
   const custom=definitions.get(id),resource=custom??published.get(id);
   if(!resource)continue;
   const subjects=[...new Set((contexts.get(id)??[]).map(c=>byCourse.get(c.courseId)?.subject??plan.customCourses.find(d=>"custom:"+d.id===c.courseId)?.subject).filter((s):s is string=>Boolean(s)))].sort();
   result.push({id,title:resource.title,author:resource.author??null,isbn:resource.isbn??null,notes:custom?.notes??null,links:custom?.links??(published.get(id)?.memberOnly?[]:published.get(id)?.links??[]),subjects,students:sharing.get(id)?.students.map(s=>s.id)??[],custom:Boolean(custom),status:plan.privateBooks.libraryStatuses?.find(s=>s.resourceId===id)?.status??"wish"});
  }
  return result.sort((a,b)=>a.title.localeCompare(b.title));
 },[plan.privateBooks,plan.courses,plan.students,plan.customCourses,plan.bookDecisions]);
 const filtered=books.filter(b=>(filter==="all"||b.status===filter)&&[b.title,b.author,b.isbn].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 const groups=new Map<string,LibraryBook[]>();
 for(const b of filtered){
  const keys=group==="subject"?(b.subjects.length?b.subjects:["General"]):group==="student"?(b.students.length?b.students:["General"]):["All books"];
  for(const k of keys){const rows=groups.get(k)??[];rows.push(b);groups.set(k,rows);}
 }
 const active=books.find(b=>b.id===selected);
 async function changeStatus(id:string,status:LibraryStatus){setSaving(true);setError("");try{if(!await plan.savePrivateBook({action:"set_library_status",resourceId:id,status}))setError("Status was not saved. Please try again.");}catch{setError("Status was not saved. Please try again.");}finally{setSaving(false);}}
 if(!plan.ready||!plan.privateBooks)return <section className="bk-notice"><h1>My Library</h1><p>Your private library is not available yet.</p></section>;
 return <section className="library-page">
 <header className="bk-heading"><h1>My Library</h1><p>Books for your family, your school and future years.</p></header>
 <div className="library-toolbar">
 {editor.available&&<button type="button" className="cx-print" title="Add Book" aria-label="Add Book" onClick={()=>editor.open(undefined,"library")}><AddBookIcon/></button>}
 <div className="library-switch" aria-label="Library display"><button type="button" aria-pressed={view==="shelf"} onClick={()=>setView("shelf")}><Library size={16}/>Shelf</button><button type="button" aria-pressed={view==="list"} onClick={()=>setView("list")}><List size={16}/>List</button></div>
 <label className="library-search"><Search size={16}/><input type="search" placeholder="Find a book" aria-label="Find a library book" value={query} onChange={e=>setQuery(e.target.value)}/></label>
 <label><span className="sr-only">Organize books</span><select value={group} onChange={e=>setGroup(e.target.value as GroupMode)}><option value="subject">By subject</option><option value="student">By student</option><option value="all">All books</option></select></label>
 <label><span className="sr-only">Collection status</span><select value={filter} onChange={e=>setFilter(e.target.value as "all"|LibraryStatus)}><option value="all">All books</option>{Object.entries(statusLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
 </div>
 {!filtered.length?<div className="library-empty"><BookOpen size={30} strokeWidth={1.2}/><h2>{query||filter!=="all"?"No matching books":"Your library awaits"}</h2><p>{query||filter!=="all"?"Try a different search or collection filter.":"Books saved to your family library will appear here."}</p></div>:<div className={"library-groups "+(view==="shelf"?"is-shelf":"is-list")}>
 {[...groups.entries()].sort(([a],[b])=>a==="General"?1:b==="General"?-1:a.localeCompare(b)).map(([key,rows])=><section className="library-group" key={key}><header>{group==="subject"&&key!=="General"&&<span className="library-dot" style={{backgroundColor:subjectColor(key)}}/>}<h2>{group==="student"?(plan.students.find(s=>s.id===key)?.displayName??key):key}</h2><small>{rows.length} {rows.length===1?"book":"books"}</small></header>
 <div className="library-books">{rows.map(b=><button type="button" className="library-book" key={b.id} onClick={()=>setSelected(b.id)} aria-label={"View "+b.title}><ResourceCover book={b} subject={b.subjects[0]} shelf={view==="shelf"}/><span className="library-book-label"><strong>{b.title}</strong>{b.author&&<small>{b.author}</small>}<small>{statusLabels[b.status]}</small></span></button>)}</div></section>)}
 </div>}
 {active&&<section className="library-detail" aria-label="Selected library book"><button type="button" className="library-detail-close" onClick={()=>setSelected(null)}>Close</button><h2>{active.title}</h2><p>{active.author}</p><label>Collection status <select disabled={saving||!plan.privateBooks.libraryStatuses} value={active.status} onChange={e=>void changeStatus(active.id,e.target.value as LibraryStatus)}>{Object.entries(statusLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>{error&&<p role="alert">{error}</p>}{active.isbn&&<p>ISBN: {active.isbn}</p>}{active.notes&&<p>{active.notes}</p>}{active.links.length>0&&<div className="bk-book-links">{active.links.map((l,i)=><a key={i} href={l.url} target="_blank" rel="noopener noreferrer">{l.label}</a>)}</div>}{plan.bookPreparation&&<section className="library-acquisition"><h3>Acquisition &amp; preparation</h3><p className="custom-course-note">Library purchases stay outside the school budget unless designated for school.</p><BookPreparationLines record={plan.bookPreparation.find(r=>r.resourceId===active.id)} title={active.title} onChange={(command:PreparationCommand)=>plan.setBookPreparation(active.id,command)} onAdd={()=>plan.setBookPreparation(active.id,{action:"add_smart",formatId:crypto.randomUUID(),format:"physical",method:active.status==="owned"?"have":active.status==="borrowed"?"borrow":"purchase"})} showCosts/></section>}{active.custom&&editor.available&&<button type="button" onClick={()=>editor.open(active.id)}>Edit book &amp; connections</button>}</section>}
 </section>;
}
