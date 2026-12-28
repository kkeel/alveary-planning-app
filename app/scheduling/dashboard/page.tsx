import Link from "next/link";
import {ArrowRight,CalendarDays,CalendarRange,BookOpen,ListChecks,FolderOpen,Grid3X3,Check,RotateCw,Clock} from "lucide-react";
import "./dashboard.css";

const tools = [
  {title:"School Year Calendar",description:"Plan your terms, school weeks, holidays and breaks.",icon:CalendarRange},
  {title:"Sample Schedules",description:"Explore completed examples by grade and scheduling style.",icon:BookOpen},
  {title:"My Trackers",description:"Track completed work using your saved schedules.",icon:ListChecks},
  {title:"Saved Schedules",description:"Revisit saved schedule versions and printable PDFs.",icon:FolderOpen},
] as const;

const styles = [
  {title:"Grid",views:"Weekly / Daily",description:"Organize lessons by day and student.",icon:Grid3X3},
  {title:"Checklist",views:"Weekly / Term",description:"Work through lists of lessons each week or track them across a term.",icon:Check},
  {title:"Loops",views:"Student / Loop",description:"Create flexible daily routines and recurring rotations.",icon:RotateCw},
  {title:"Time",views:"Timetable / Blocks",description:"Plan with clock-based timetables or flexible time blocks.",icon:Clock,comingSoon:true},
] as const;

export default function SchedulingDashboard(){
  return <div className="sd-workspace">
    <h1>Scheduling</h1>
    <p className="lead">Create a rhythm that works for your family.</p>

    <section className="sd-primary" aria-labelledby="sd-my-schedule">
      <CalendarDays size={30} strokeWidth={1.6} aria-hidden="true" className="sd-icon"/>
      <div className="sd-primary-copy">
        <h2 id="sd-my-schedule">My Schedule</h2>
        <p>Build and refine your family's schedule using your selected courses.</p>
        <Link className="sd-primary-link" href="/scheduling">Open Schedule Builder <ArrowRight size={16} aria-hidden="true"/></Link>
      </div>
    </section>

    <section className="sd-grid" aria-label="Scheduling tools">
      {tools.map(({title,description,icon:Icon})=><section className="sd-tool" key={title}>
        <Icon size={25} strokeWidth={1.6} aria-hidden="true" className="sd-icon"/>
        <h2>{title}</h2>
        <p>{description}</p>
        <span className="sd-coming-soon">Coming soon</span>
      </section>)}
    </section>

    <section className="sd-styles" aria-labelledby="sd-style-heading">
      <h2 id="sd-style-heading">Find your scheduling style</h2>
      <div className="sd-grid">
        {styles.map(({title,views,description,icon:Icon,...status})=><article className="sd-style" key={title}>
          <div className="sd-style-heading"><Icon size={22} strokeWidth={1.7} aria-hidden="true" className="sd-icon"/><h3>{title}</h3></div>
          <p className="sd-views">{views}</p>
          <p>{description}</p>
          {"comingSoon" in status&&<span className="sd-coming-soon">Coming soon</span>}
        </article>)}
      </div>
    </section>
  </div>;
}
