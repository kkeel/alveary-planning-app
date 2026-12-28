"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, ArrowUpRight, ChevronDown, Check, CirclePlay, Compass, HeartHandshake } from "lucide-react";
import {useCurriculum} from "./CurriculumProvider";
import { buildBookCourseGroups, booksFromCourseGroups } from "../books/book-course-groups.mjs";
import { confirmedBookGroups } from "../books/book-decisions.mjs";
import { isPreparationReady } from "../books/book-preparation.mjs";
import { CourseListIcon } from "./PlanningCompanionGuide";
import { usePlanningCompanion } from "./PlanningCompanionContext";
import { usePlannerAuth } from "./PlannerAuthProvider";
import { useDemoPlan } from "./DemoPlanContext";
import "./planning-overview.css";
import { tutorialByTask, planningTutorials } from "./planning-tutorials";
import { requestOverview } from "./overview-preferences-client";
import { supportLinks, type TopicId } from "./companion-content";
import { useOverviewChecklist } from "./useOverviewChecklist";

const resources = {
  parents: ["Reflective Practice Plan Book — Parents", "https://drive.google.com/file/d/1ulHw3Dbg6dazkA4Rx8ShnyNAjrF6m31H/view"],
  teachers: ["Reflective Practice Plan Book — Teachers", "https://drive.google.com/file/d/1SmJDPm_xAWDId03ok1p5YIfPr4omBXkQ/view"],
  students: ["Students as Persons — Editable", "https://docs.google.com/document/d/1OJ7c6_BoeseIXKB-iHYB_Pf4S2BAWCYBSX1dVImxOV8/template/preview"],
  educator: ["Teachers as Persons — Editable", "https://docs.google.com/document/d/1XqP1FbTy3QO4d1sampWcCVHxR2Hj6N4VL_3An9FdUec/template/preview"],
  foundations: ["Alveary Foundations", "https://www.alveary.org/resources#section--training-resources"],
  relational: ["Relational Education", "https://www.alveary.org/whats-new/a-relational-education"],
  feast: ["Balancing the Feast", "https://www.alveary.org/whats-new/balancing-the-feast"],
  combining: ["Tips for Combining Students", "https://www.alveary.org/whats-new/tips-for-combining-students"],
} as const;
type Resource = keyof typeof resources;
type Area = { id:string; title:string; icon:string; description:string; tools:string[]; tasks: [string,string][]; resources?:Resource[]; tip?:string; companion?:"priorities/core"|"plan/year" };
const destinations: Record<string,{label:string;icon:string}> = {
  "/students":{label:"Students",icon:"students"}, "/courses":{label:"Course List",icon:"courses"},
  "/books":{label:"Book List",icon:"books"}, "/library":{label:"My Library",icon:"library"},
  "/scheduling":{label:"Schedule Builder",icon:"schedule"}, "/lesson-plans":{label:"Lesson Plans",icon:"lesson-plans"},
  "/supplies":{label:"Supply List",icon:"supplies"}, "/exams":{label:"Exams",icon:"exams"},
  "/year-at-a-glance":{label:"Year at a glance",icon:"year-at-a-glance"},
};
const areas: Area[] = [
  {id:"getting-started",title:"Getting Started",icon:"students",description:"Begin with the people you teach. Take a little time to consider your students, your own growth as an educator, and the principles that will guide your year. These resources are here to encourage you as you get acquainted with Alveary.",tools:["/students"],
    tasks:[["welcome","Watch the Welcome Video and explore the Alveary dashboard."],["tutorial","Explore the planning tools tutorial."],["foundations","Dip into Alveary Foundations tutorials."],["reflective","Read the Reflective Practice Plan Book up to Term 1."],["students","Consider the Students as Persons exercises."],["teachers","Take time for Teachers as Persons reflections."],["groups","Organize your students and groups."],["links","Keep links to your reflective planning documents for easy reference."]],
    resources:["foundations","parents","teachers","students","educator"],tip:"Give yourself the same grace to grow that you offer your students."},
  {id:"courses",title:"Choose Your Courses",icon:"courses",description:"Explore the feast of learning and consider which courses will be most meaningful for your students this year. Use the Course List to become familiar with the descriptions and recommendations, and the Planning Desk to gather possibilities, consider priorities, and shape a joyful, sustainable plan.",tools:["/courses"],
    tasks:[["video","Watch the Choose Your Courses video."],["tutorial","Explore course planning tutorials, if helpful."],["guide","Explore the Course Planning guidance."],["notes","Make notes and consider your priorities as you explore courses."],["assign","Assign courses to students and groups."],["custom","Consider custom courses or other learning opportunities, if helpful."],["review","Review your course choices and scheduling information."],["times","Adjust course times if helpful."]],
    resources:["relational","feast","combining"],companion:"priorities/core",tip:"A Charlotte Mason education should fit the child, not force the child to fit the curriculum."},
  {id:"schedule",title:"Draft Your Schedule",icon:"schedule",description:"As your course choices take shape, consider a rhythm that works for your needs this year. Explore sample schedules for inspiration, combine students where helpful, and leave room for adjustments as you discover what works.",tools:["/scheduling/dashboard","/year-at-a-glance"],
    tasks:[["video","Watch the Draft Your Schedule video."],["calendar","Make a school year calendar."],["overwhelm","Explore guidance on using Alveary as a tool and avoiding overwhelm."],["samples","Explore sample schedules."],["draft","Draft a schedule using your chosen courses."],["combine","Combine students where helpful and adjust your schedule as needed."],["tutorial","Explore scheduling tutorials, if helpful."]],
    companion:"plan/year",tip:"Focus on the allotted time rather than completing every lesson. Your schedule can grow and change."},
  {id:"books",title:"Gather Your Books",icon:"books",description:"Explore the books connected to your chosen courses. The Book List includes rationales, alternate formats and scope information to help you make thoughtful choices. Consider what you already have, what you can borrow, and what fits your budget.",tools:["/books","/library"],
    tasks:[["video","Watch the Order Your Books video."],["review","Review books for the courses you plan to teach."],["owned","Consider books you already own, free resources and library options."],["scope","Review scope and alternate formats."],["budget","Make budgeting, purchasing and borrowing decisions."],["tutorial","Explore book planning tutorials, if helpful."]],
    tip:"Consider gathering books a term at a time if that works better for your needs."},
  {id:"lessons",title:"Organize Your Lesson Plans",icon:"lesson-plans",description:"Take time to become familiar with the introductory pages of your lesson plans and their Quicklinks. Whether you prefer printed plans or a digital tool, consider how you would like to access your lessons throughout the year.",tools:["/lesson-plans"],
    tasks:[["format","Print your lesson plans or set them up in Alveary+ (Syllabird) or another digital tool."],["intro","Read the first 2–3 introductory pages for each course you will use."],["quicklinks","Check the Quicklinks for subject-specific resources."]]},
  {id:"supplies",title:"Prepare Your Supplies",icon:"supplies",description:"As you look through the supplies for your chosen courses, consider what you already have and what you might need to gather. Make substitutions where helpful, choosing the best quality that fits your budget.",tools:["/supplies"],
    tasks:[["gather","Gather or order supplies for your chosen courses."],["substitute","Make substitutions as needed, using the best quality that fits your budget."]]},
  {id:"space",title:"Prepare Your Learning Space",icon:"planning",description:"Consider how your books and supplies can be organized so they are easy to find. Grouping materials around the transitions in your day can help create a more peaceful rhythm for you and your students.",tools:[],
    tasks:[["organize","Organize books and supplies so they can be easily found."],["group","Consider grouping supplies used during the same part of your day."],["plans","Organize printed lesson plans in a way that works for you."]]},
  {id:"student-resources",title:"Prepare Student Resources",icon:"students",description:"Alongside books and supplies, consider the student notebooks, art prints and other resources that will support your chosen lessons. Gather what is useful for your students and the courses you are planning.",tools:["/books","/supplies","/lesson-plans"],
    tasks:[["our-work","Our Work books (grades 1–8)"],["art","Art Prints"],["music","Hymns & Folk Songs"],["language","Modern Language Student Notebooks"],["science","Science Lab Books"],["copywork","Copywork & Dictation Books"],["kits","Science Lab Kits"]],
    tip:"Look for these resources in the Book List, Supply List and Quicklinks in your lesson plans."},
];
const toolActions: Record<string,string> = {"/students":"Open Students","/courses":"Explore the Course List","/books":"Explore the Book List","/library":"Open My Library","/scheduling/dashboard":"Open Schedule Builder","/year-at-a-glance":"View Year at a Glance","/lesson-plans":"Open Lesson Plans","/supplies":"Explore the Supply List"};
const taskLinks: Record<string,{href:string;label:string}> = {
  "getting-started:groups":{href:"/students",label:"Students"}, "getting-started:foundations":{href:resources.foundations[1],label:"Foundations"}, "getting-started:students":{href:resources.students[1],label:"Open template"}, "getting-started:teachers":{href:resources.educator[1],label:"Open template"},
  "courses:guide":{href:"/companion",label:"Course guidance"}, "courses:assign":{href:"/courses",label:"Course List"}, "courses:custom":{href:"/courses",label:"Course List"}, "courses:review":{href:"/courses",label:"Course List"},
  "schedule:draft":{href:"/scheduling",label:"Schedule Builder"}, "schedule:combine":{href:"/scheduling",label:"Schedule Builder"},
  "books:review":{href:"/books",label:"Book List"}, "books:owned":{href:"/library",label:"My Library"}, "books:scope":{href:"/books",label:"Book List"}, "books:budget":{href:"/books",label:"Book List"},
  "lessons:format":{href:"/lesson-plans",label:"Lesson Plans"}, "lessons:intro":{href:"/lesson-plans",label:"Lesson Plans"}, "lessons:quicklinks":{href:"/lesson-plans",label:"Lesson Plans"}, "supplies:gather":{href:"/supplies",label:"Supply List"}, "supplies:substitute":{href:"/supplies",label:"Supply List"},
};
const assetsBase = process.env.NEXT_PUBLIC_BASE_PATH || "";
function PlanningIcon({name}:{name:string}) {
  // Existing navigation SVGs use light artwork; the approved sage surface preserves contrast.
  return <span className="po-icon"><img src={assetsBase + "/brand/navigation/" + name + ".svg"} width={19} height={19} alt="" aria-hidden="true"/></span>;
}
function ResourceLink({id}:{id:Resource}) {
  const [label,url] = resources[id];
  return <a className="po-resource" href={url} target="_blank" rel="noopener noreferrer">{label}<ArrowUpRight size={14} aria-hidden="true"/></a>;
}
export const overviewAreaByPath: Record<string,string> = {"/students":"getting-started","/courses":"courses","/books":"books","/library":"books","/scheduling":"schedule","/year-at-a-glance":"schedule","/lesson-plans":"lessons","/supplies":"supplies"};
function OverviewTasks({area:a,tracking,done,disabled,onTask}:{area:Area;tracking:boolean;done:string[];disabled:boolean;onTask:(task:string,value:boolean)=>void}){
  const companion=usePlanningCompanion();
  return <ul className="po-tasks">{a.tasks.map(([id,label])=>{
              const task=a.id+":"+id;
              const tutorial=tutorialByTask[task];
              const actionLink=taskLinks[task];
              return <li key={id} className={tutorial?"po-tutorial-task":undefined}><div className="po-task-content">{tracking?<label><input type="checkbox" checked={done.includes(task)} disabled={disabled} onChange={e=>onTask(task,e.target.checked)}/>{label}</label>:<span>{label}</span>}{tutorial && <Link className="po-tutorial-link" href={"/tutorials/"+tutorial} aria-label={"Open tutorial: "+planningTutorials[tutorial].title}><CirclePlay size={17} aria-hidden="true"/><span>Coming soon</span></Link>}{actionLink && (actionLink.href.startsWith("https://")?<a className="po-tutorial-link" href={actionLink.href} target="_blank" rel="noopener noreferrer">{actionLink.label}<ArrowUpRight size={14} aria-hidden="true"/></a>:<Link className="po-tutorial-link" href={actionLink.href} onClick={()=>{if(actionLink.href==="/companion")companion.chooseSection("topic/courses");}}>{actionLink.label}<ArrowRight size={14} aria-hidden="true"/></Link>)}</div></li>;
            })}</ul>;
}
function areaProgress(area:Area,done:string[]){
  const checked=area.tasks.filter(([id])=>done.includes(area.id+":"+id)).length;
  return {checked,total:area.tasks.length};
}
const companionTopicByArea:Record<string,TopicId>={"getting-started":"people",courses:"courses",schedule:"schedule",books:"books",lessons:"lessons",supplies:"supplies",space:"space","student-resources":"supplies"};
function PlanningReminder({text,area,onExplore}:{text:string;area:string;onExplore?:(id:TopicId)=>void}){
  const companion=usePlanningCompanion();
  const id=companionTopicByArea[area];
  return <aside className="po-reminder"><HeartHandshake size={17} aria-hidden="true"/><span>{text}{id&&(onExplore?<button type="button" className="po-reminder-link" onClick={()=>onExplore(id)}>Explore with your Companion <ArrowRight size={13}/></button>:<Link className="po-reminder-link" href="/companion" onClick={()=>companion.chooseSection(`topic/${id}`)}>Explore with your Companion <ArrowRight size={13}/></Link>)}</span></aside>;
}
function AreaProgress({area,done}:{area:Area;done:string[]}){
  const p=areaProgress(area,done);
  return <div className="po-area-progress"><span className="po-progress-line"><span>{p.checked} of {p.total} steps checked off</span>{p.checked===p.total&&<Check size={15} aria-label="All steps checked off"/>}</span><progress className="po-progress-bar" value={p.checked} max={p.total} aria-label={area.title+" checklist progress"}/></div>;
}
export function PortableOverview({path,onExplore,initialArea}:{path:string;onExplore?:(id:TopicId)=>void;initialArea?:string}){
  const checklist=useOverviewChecklist();
  const [selected,setSelected]=useState(initialArea??overviewAreaByPath[path]??"getting-started");
  useEffect(()=>setSelected(initialArea??overviewAreaByPath[path]??"getting-started"),[path,initialArea]);
  const area=areas.find(a=>a.id===selected)??areas[0];
  // Do not briefly present unchecked activities while the initial state is unknown.
  if(!checklist.base&&!checklist.error)return <div className="po-portable" aria-busy="true"><p>Loading your planning path…</p></div>;
  return <div className="po-portable">
    <div className="po-portable-controls"><label className="po-portable-select">Planning area<span className="po-select-wrap"><select value={area.id} onChange={e=>setSelected(e.target.value)}>{areas.map(a=><option key={a.id} value={a.id}>{a.title}</option>)}</select><ChevronDown size={15} aria-hidden="true"/></span></label><button type="button" className="po-checklist-action" disabled={!checklist.ready} onClick={()=>checklist.save("set_tracking",!checklist.view.tracking)}>{checklist.view.tracking?"Hide checklist":"Show checklist"}</button></div>
    <p>{area.description}</p>
    {area.tip&&<PlanningReminder text={area.tip} area={area.id} onExplore={onExplore}/>}
    {checklist.error&&<p role="status">A checklist change could not be saved. <button type="button" onClick={checklist.reload}>Refresh saved checklist</button></p>}
    {checklist.view.tracking&&<AreaProgress area={area} done={checklist.view.done}/>}
    <OverviewTasks area={area} tracking={checklist.view.tracking} done={checklist.view.done} disabled={!checklist.ready} onTask={(task,value)=>checklist.save("set_task",value,task)}/>
    {area.resources&&<div className="po-resources">{area.resources.map(id=><ResourceLink key={id} id={id}/>)}</div>}
    <Link className="po-resource" href={"/#po-area-"+area.id}>Open Plan Your Year <ArrowRight size={14} aria-hidden="true"/></Link>
  </div>;
}
type Preferences = { open:string|null; tracking:boolean; done:string[] };
const initial:Preferences = {open:null,tracking:false,done:[]};
function MemberOverview({userId}:{userId:string}) {
 const {courses:coursesCatalog,books:booksCatalog}=useCurriculum();
  const companion=usePlanningCompanion();
  const cloud=useDemoPlan();
  const {getAccessToken}=usePlannerAuth();
  const checklist=useOverviewChecklist();
  const [checklistError,setChecklistError]=useState(false);
  const [prefs,setPrefs]=useState<Preferences>(initial);
  const [loaded,setLoaded]=useState(false);
  const [last,setLast]=useState("/courses");
  const [hasLast,setHasLast]=useState(false);
  const key="alveary:overview:2027-28:"+userId;
  useEffect(()=>{
    try {
      const raw=localStorage.getItem(key);
      if(raw){
        const value=JSON.parse(raw);
        setPrefs(p=>({...p,open:areas.some(a=>a.id===value.open)?value.open:null}));
      }
      const previous=localStorage.getItem("alveary:overview:last:2027-28:"+userId);
      if(previous && Object.hasOwn(destinations,previous)){setLast(previous);setHasLast(true);}
    } catch { /* optional browser storage */ }
    const anchor=window.location.hash.slice(1);
    const returnArea=areas.find(a=>"po-area-"+a.id===anchor);
    if(returnArea) setPrefs(p=>({...p,open:returnArea.id}));
    setLoaded(true);
  },[key,userId]);
  useEffect(()=>{if(loaded)try{localStorage.setItem(key,JSON.stringify({open:prefs.open}));}catch{/* optional browser storage */}},[loaded,key,prefs.open]);
  useEffect(()=>{
    const data=checklist.base;
    if(!data)return;
    let active=true;
    setChecklistError(false);
    const restore=async()=>{
      if(!active)return;
      const returnArea=areas.find(a=>"po-area-"+a.id===window.location.hash.slice(1));
      if(returnArea && data.open!==returnArea.id) await requestOverview(getAccessToken,"set_section",undefined,returnArea.id);
      if(!active)return;
      setPrefs(p=>({...p,tracking:data.tracking,done:data.done,open:returnArea?.id??(areas.some(a=>a.id===data.open)?data.open:null)}));
      const page=data.lastPage && Object.hasOwn(destinations,data.lastPage)?data.lastPage:null;
      if(page){setLast(page);setHasLast(true);}
      else {try{const local=localStorage.getItem("alveary:overview:last:2027-28:"+userId);if(local&&Object.hasOwn(destinations,local)){setLast(local);setHasLast(true);}else{setLast("/courses");setHasLast(false);}}catch{setLast("/courses");setHasLast(false);}}
    };
    void restore().catch(()=>{if(active)setChecklistError(true);});
    return ()=>{active=false;};
  // Only restore navigation on the initial load or an explicit reload, not every checklist write.
  },[checklist.loadedRevision,userId]);
  function selectSection(section:string|null){
    setPrefs(p=>({...p,open:section}));
    void requestOverview(getAccessToken,"set_section",undefined,section).catch(()=>setChecklistError(true));
  }
  const readyBooks=useMemo(()=>{
    if(!cloud.ready||!cloud.bookDecisions||!cloud.bookPreparation)return 0;
    const groups=confirmedBookGroups(buildBookCourseGroups(booksCatalog,coursesCatalog,{scope:"school",savedCourses:cloud.courses,students:cloud.students,privateBooks:cloud.privateBooks,customCourses:cloud.customCourses,term:"all",bookDecisions:cloud.bookDecisions,confirmedOnly:true}),cloud.bookDecisions);
    const included=new Set(booksFromCourseGroups(groups).map(book=>book.id));
    return new Set(cloud.bookPreparation.filter(record=>included.has(record.resourceId)&&isPreparationReady(record)).map(record=>record.resourceId)).size;
  },[cloud.ready,cloud.courses,cloud.students,cloud.privateBooks,cloud.customCourses,cloud.bookDecisions,cloud.bookPreparation]);
  // Only meaningful, real accomplishments. Supplies and lessons will join when
  // their respective Ready workflows are implemented; no placeholder counts.
  const accomplishments=cloud.ready?[
    {id:"students",count:cloud.students.length,label:cloud.students.length===1?"Student":"Students",icon:"students"},
    {id:"courses",count:cloud.courses.filter(c=>c.stage==="planned").length,label:cloud.courses.filter(c=>c.stage==="planned").length===1?"Course in My Plan":"Courses in My Plan",icon:"courses"},
    {id:"books",count:readyBooks,label:readyBooks===1?"Book ready":"Books ready",icon:"books"},
  ].filter(item=>item.count>0):[];
  const shortAreaNames:Record<string,string>={"getting-started":"Getting Started",courses:"Courses",schedule:"Schedule",books:"Books",lessons:"Lesson Plans",supplies:"Supplies",space:"Learning Space","student-resources":"Student Resources"};
  const progress=areas.map(area=>({area,...areaProgress(area,checklist.view.done)}));
  const complete=progress.filter(p=>p.checked===p.total).length;
  const underway=progress.filter(p=>p.checked>0&&p.checked<p.total).length;
  return <div className="po-member">
    <h1>Plan Your Year</h1>
    <p className="po-lead">Plan your year with intention and grace. Consider the students before you, the possibilities for learning together, and what works for your needs this year. Begin with what you know and allow your plan to take shape as you go.</p>
    <section className="pc-overview-intro" aria-label="Planning Companion starting point">
      <div className="pc-overview-heading"><Compass size={25} aria-hidden="true"/><div><h2>Where would you like to begin?</h2><p>You don't have to plan everything at once.</p></div></div>
      <div className="pc-overview-actions">
        <Link href="/companion" onClick={() => companion.chooseSection("welcome")}><Compass size={17} aria-hidden="true"/><span>Help me think it through<small className="po-return-label">Planning Companion</small></span><ArrowRight size={15} aria-hidden="true"/></Link>
        <Link href={last} onClick={()=>companion.close()}>{last==="/courses"?<CourseListIcon size={17}/>:<PlanningIcon name={destinations[last].icon}/>}<span>{hasLast?"Continue my planning":"Start planning"}<small className="po-return-label">{hasLast?"Return to ":"Open "}{destinations[last].label}</small></span><ArrowRight size={15} aria-hidden="true"/></Link>
      </div>
    </section>
    <div className="po-dashboard-grid"><div className="po-main-column"><div className="po-heading"><h2>Your Planning Path</h2><button type="button" className="po-checklist-action" disabled={!checklist.ready} onClick={()=>checklist.save("set_tracking",!checklist.view.tracking)}>{checklist.view.tracking?"Hide checklist":"Show checklist"}</button></div>
    {(checklistError||checklist.error) && <p className="po-description" role="status">Your saved planning preferences could not be loaded or updated. <button type="button" onClick={checklist.reload}>Try again</button></p>}
    <p className="po-description">These areas work together. Begin wherever it is helpful and return to them as your plans develop.</p>
    <div className="po-areas">
      {areas.map(a=>{
        const expanded=prefs.open===a.id;
        return <section className="po-area" key={a.id} id={"po-area-"+a.id}>
          <button type="button" className="po-disclosure po-section-trigger" aria-expanded={expanded} aria-controls={"po-"+a.id} onClick={()=>selectSection(expanded?null:a.id)}>
            <PlanningIcon name={a.icon}/><span className="po-section-copy"><span className="po-section-title">{a.title}</span><span className="po-section-description">{a.description}</span></span><ChevronDown className={expanded?"is-open":""} size={17} aria-hidden="true"/>
          </button>
          {a.tip&&<PlanningReminder text={a.tip} area={a.id}/>}
          {checklist.view.tracking&&<AreaProgress area={a} done={checklist.view.done}/>}
          <div className="po-tools">{a.tools.map(route=><Link key={route} href={route}>{toolActions[route]??destinations[route].label}<ArrowRight size={14} aria-hidden="true"/></Link>)}<button type="button" className="po-consider" aria-expanded={expanded} aria-controls={"po-"+a.id} onClick={()=>selectSection(expanded?null:a.id)}>Things to consider <ChevronDown size={14} className={expanded?"is-open":""} aria-hidden="true"/></button></div>
          <div id={"po-"+a.id} hidden={!expanded} className="po-detail">
            <h4>Things you may find helpful</h4>
            <OverviewTasks area={a} tracking={checklist.view.tracking} done={checklist.view.done} disabled={!checklist.ready} onTask={(task,value)=>checklist.save("set_task",value,task)}/>
            {a.resources && <div className="po-resources"><h4>Helpful resources</h4>{a.resources.map(id=><ResourceLink key={id} id={id}/>)}</div>}
            {a.companion && <Link className="po-resource" href="/companion" onClick={()=>companion.chooseSection(a.companion!)}><HeartHandshake size={17} aria-hidden="true"/> Explore further with the Planning Companion <ArrowRight size={14} aria-hidden="true"/></Link>}
          </div>
        </section>;
      })}
    </div>
    </div>
    <aside className="po-side-column">
      <section className="po-snapshot"><h2>Your year is taking shape</h2>
        {accomplishments.length>0?<div className="po-accomplishment-grid">{accomplishments.map(item=><div className="po-accomplishment" key={item.id}><span className="po-accomplishment-number"><PlanningIcon name={item.icon}/><span>{item.count}</span></span><span>{item.label}</span></div>)}</div>:<p>Begin wherever it is helpful. Your planning choices will appear here as your year takes shape.</p>}
        {checklist.view.tracking&&<div className="po-progress-summary">
          <button className="po-progress-disclosure" type="button" aria-expanded={checklist.view.progressDetails} aria-controls="po-progress-details" onClick={()=>checklist.save("set_progress_details",!checklist.view.progressDetails)}>
            <span className="po-progress-line"><strong>Planning progress</strong><ChevronDown size={16} className={checklist.view.progressDetails?"is-open":""} aria-hidden="true"/></span>
            <span>{complete+underway===0?"Your planning progress will appear as you check off steps.":complete+underway===areas.length?"You've made progress in all "+areas.length+" planning areas.":"You've made progress in "+(complete+underway)+" of "+areas.length+" planning areas."}</span>
            <span className="po-progress-segments" aria-hidden="true">{progress.map(p=><span key={p.area.id} className={p.checked===p.total?"is-complete":p.checked>0?"is-underway":""}/>)}</span>
            <span className="po-progress-more">{checklist.view.progressDetails?"Show less":"View planning area progress"}</span>
          </button>
          <div id="po-progress-details" hidden={!checklist.view.progressDetails} className="po-progress-details">
            {progress.map(p=><button type="button" key={p.area.id} className="po-progress-area-link" onClick={()=>{selectSection(p.area.id);document.getElementById("po-area-"+p.area.id)?.scrollIntoView({block:"start",behavior:"smooth"});}}>
              <span>{shortAreaNames[p.area.id]??p.area.title}</span><progress className="po-progress-bar" value={p.checked} max={p.total} aria-label={p.area.title+" checklist progress"}/><span className="po-progress-check">{p.checked===p.total&&<Check size={14} aria-label="All steps checked off"/>}</span>
            </button>)}
          </div>
        </div>}
      </section>
      <section className="po-growing"><h2>Growing throughout the year</h2><p>Your own education continues alongside that of your students. Return to these resources for encouragement and reflection.</p><div className="po-growth-actions">
        <Link className="po-growth-block po-growth-sage" href="/companion" onClick={()=>companion.chooseSection("welcome")}>
          <span className="po-growth-copy"><span className="po-growth-title">Planning Companion</span><span className="po-growth-subtitle">Guidance and encouragement as your plans take shape.</span></span><span className="po-growth-arrow"><ArrowRight size={17} aria-hidden="true"/></span>
        </Link>
        <a className="po-growth-block po-growth-olive" href={resources.foundations[1]} target="_blank" rel="noopener noreferrer">
          <span className="po-growth-copy"><span className="po-growth-title">Alveary Foundations</span><span className="po-growth-subtitle">Explore the principles that guide your work.</span></span><span className="po-growth-arrow"><ArrowUpRight size={17} aria-hidden="true"/></span>
        </a>
        <div className="po-growth-reflective">
          <h3>Reflective Practice Plan Books</h3>
          <p>Make room for reflection and growth throughout the year.</p>
          <a className="po-growth-block po-growth-neutral" href={resources.parents[1]} target="_blank" rel="noopener noreferrer"><span className="po-growth-title">For parents</span><span className="po-growth-arrow"><ArrowUpRight size={16} aria-hidden="true"/></span></a>
          <a className="po-growth-block po-growth-neutral" href={resources.teachers[1]} target="_blank" rel="noopener noreferrer"><span className="po-growth-title">For teachers</span><span className="po-growth-arrow"><ArrowUpRight size={16} aria-hidden="true"/></span></a>
        </div>
      </div></section>
      <section className="po-growing po-support"><h2>Here when you need it</h2><p>Reach out to fellow educators or the Alveary team for support along the way.</p><div className="po-support-links">{supportLinks.slice(0,2).map(r=><a key={r.href} href={r.href} target="_blank" rel="noopener noreferrer">{r.title}<ArrowUpRight size={15} aria-hidden="true"/></a>)}</div><Link className="po-support-more" href="/companion" onClick={()=>companion.chooseSection("topic/support")}>More ways to find support <ArrowRight size={14} aria-hidden="true"/></Link></section>
    </aside></div>
  </div>;
}
/** Prospective members can explore the curriculum without mounting any member planning state. */
function PublicOverview() {
  return <>
    <h1>Plan Your Year</h1>
    <p className="lead">Explore the Alveary curriculum. Browse the courses, books and supplies to get a sense of the rich feast of learning Alveary offers.</p>
    <div className="grid">
      <Link className="card" href="/courses">
        <h2>Course List</h2>
        <p>Explore the subjects, courses and topics offered for each grade and discover what students can learn throughout the year.</p>
      </Link>
      <Link className="card" href="/books">
        <h2>Book List</h2>
        <p>Discover the books that bring the curriculum to life and see how they support learning across grades and subjects.</p>
      </Link>
      <Link className="card" href="/supplies">
        <h2>Supply List</h2>
        <p>Explore the materials and supplies used to support hands-on learning throughout the curriculum.</p>
      </Link>
    </div>
  </>;
}

export default function PlanningOverview() {
  const {status,userId}=usePlannerAuth();
  if(status==="signed-in" && userId) return <MemberOverview key={userId} userId={userId}/>;
  return <PublicOverview/>;
}
