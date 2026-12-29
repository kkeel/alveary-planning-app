"use client";
import {useEffect,useRef,useState} from "react";
import {useRouter} from "next/navigation";
import {clearSampleCatalog,loadSampleCatalog} from "../sample-catalog-client";
import Link from "next/link";
import {usePlannerAuth} from "../../components/PlannerAuthProvider";
import {useDemoPlan} from "../../components/DemoPlanContext";
import {getWorkingScheduleStore,workingScheduleEnabled} from "../working-schedule-client";
import {ArrowRight,ChevronDown,CalendarRange,Files,ListChecks,FolderOpen,Grid3X3,Check,RotateCw,Clock} from "lucide-react";
import "./dashboard.css";

const assetsBase=process.env.NEXT_PUBLIC_BASE_PATH||"";

const tools = [
  {title:"School Year Calendar",description:"Plan your terms, school weeks, holidays and breaks.",icon:CalendarRange,href:null},
  {title:"Sample Schedules",description:"Explore completed examples by grade and scheduling style.",icon:Files,href:"/scheduling/samples"},
  {title:"My Trackers",description:"Track completed work using your saved schedules.",icon:ListChecks,href:null},
  {title:"Saved Schedules",description:"Revisit saved schedule versions and printable PDFs.",icon:FolderOpen,href:null},
] as const;

const styles = [
  {title:"Rhythm",views:"Weekly / Daily",description:"Organize the flow of lessons by day and student.",icon:Grid3X3,href:"/scheduling?style=grid"},
  {title:"Checklist",views:"Weekly / Term",description:"Work through lists of lessons each week or track them across a term.",icon:Check,href:"/scheduling?style=checklist"},
  {title:"Loops",views:"Student / Loop",description:"Create flexible daily routines and recurring rotations.",icon:RotateCw,href:"/scheduling?style=loops"},
  {title:"Time",views:"Timetable / Blocks",description:"Plan with clock-based timetables or flexible time blocks.",icon:Clock,href:"/scheduling?style=time"},
] as const;

export default function SchedulingDashboard(){
  const {status,userId,getAccessToken}=usePlannerAuth();
  const {confirmedSinceLoad}=useDemoPlan();
  const router=useRouter(),sampleMenu=useRef<HTMLDetailsElement>(null);
  const [sampleOpen,setSampleOpen]=useState(false);
  useEffect(()=>{
    if(status==="checking")return;
    if(status!=="signed-in"||!userId){clearSampleCatalog();return;}
    router.prefetch("/scheduling/samples");
    void loadSampleCatalog(userId,getAccessToken).catch(()=>{});
  },[status,userId,getAccessToken,router]);
  useEffect(()=>{
    function dismiss(e:PointerEvent){if(sampleMenu.current?.open&&!sampleMenu.current.contains(e.target as Node))sampleMenu.current.open=false;}
    function escape(e:KeyboardEvent){if(e.key==="Escape"&&sampleMenu.current?.open){sampleMenu.current.open=false;sampleMenu.current.querySelector("summary")?.focus();}}
    document.addEventListener("pointerdown",dismiss);document.addEventListener("keydown",escape);
    return()=>{document.removeEventListener("pointerdown",dismiss);document.removeEventListener("keydown",escape);};
  },[]);
  // Warm the private draft while the member is choosing a schedule view, not across unrelated pages.
  // The server still verifies the current family and membership on every actual request.
  useEffect(()=>{
    if(!workingScheduleEnabled||status!=="signed-in"||!userId||!confirmedSinceLoad)return;
    void getWorkingScheduleStore(userId,getAccessToken).ensureLoaded();
  },[status,userId,getAccessToken,confirmedSinceLoad]);
  return <div className="sd-workspace">
    <header className="sd-heading">
      <h1>Scheduling</h1>
      <p className="lead">Create a rhythm that works for your family.</p>
    </header>

    <section className="sd-primary" aria-labelledby="sd-my-schedule">
      <span className="sd-icon sd-nav-icon" aria-hidden="true" style={{maskImage:`url("${assetsBase}/brand/navigation/schedule.svg")`}}/>
      <div className="sd-primary-copy">
        <h2 id="sd-my-schedule">My Schedule</h2>
        <p>Build and refine your family's schedule using your selected courses.</p>
        <Link className="sd-primary-link" href="/scheduling">Open Schedule Builder <ArrowRight size={16} aria-hidden="true"/></Link>
      </div>
    </section>

    <section className="sd-grid" aria-label="Scheduling tools">
      {tools.map(({title,description,icon:Icon,href})=>{const content=<>
        <Icon size={25} strokeWidth={1.6} aria-hidden="true" className="sd-icon"/>
        <h2>{title}</h2>
        <p>{description}</p>
        {href?<span className="sd-tool-open">Explore schedules <ArrowRight size={16} aria-hidden="true"/></span>:<span className="sd-coming-soon">Coming soon</span>}
      </>;return href?<details key={title} ref={sampleMenu} className="sd-sample-choice" onToggle={e=>setSampleOpen(e.currentTarget.open)}><summary className="sd-tool sd-style-link"><Icon size={25} strokeWidth={1.6} aria-hidden="true" className="sd-icon"/><h2>{title}</h2><p>{description}</p><span className="sd-tool-open">Explore schedules <ChevronDown size={16} aria-hidden="true" className={sampleOpen?"sd-sample-chevron-open":undefined}/></span></summary><div className="sd-grade-menu" aria-label="Choose a sample grade">{Array.from({length:12},(_,i)=><Link key={i} href={`${href}?grade=${i+1}`} prefetch={false} onClick={()=>{if(sampleMenu.current)sampleMenu.current.open=false;}}>Grade {i+1}<ArrowRight size={14} aria-hidden="true"/></Link>)}</div></details>:<section className="sd-tool" key={title}>{content}</section>;})}
    </section>

    <section className="sd-styles" aria-labelledby="sd-style-heading">
      <h2 id="sd-style-heading">Find your scheduling style</h2>
      <div className="sd-grid">
        {styles.map(({title,views,description,icon:Icon,href})=>{
          const content=<>
            <div className="sd-style-heading"><Icon size={22} strokeWidth={1.7} aria-hidden="true" className="sd-icon"/><h3>{title}</h3>{href&&<ArrowRight size={17} className="sd-style-arrow" aria-hidden="true"/>}</div>
            <p className="sd-views">{views}</p>
            <p>{description}</p>
          </>;
          return href
            ? <Link className="sd-style sd-style-link" key={title} href={href} aria-label={"Open My Schedule in "+title+" style"}>{content}</Link>
            : <article className="sd-style" key={title}>{content}<span className="sd-coming-soon">Coming soon</span></article>;
        })}
      </div>
    </section>
  </div>;
}
