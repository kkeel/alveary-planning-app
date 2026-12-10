"use client";
import { useState } from "react";
import Link from "next/link";
import { usePlanningDesk } from "./PlanningDeskContext";
import { usePathname } from "next/navigation";
import { CompanionPriorities } from "./PlanningCompanionGuide";
import { ArrowRight, ArrowUpRight, ChevronDown, Compass, HeartHandshake, Search, BookOpen, Users, CalendarDays, LibraryBig, NotebookText, Paintbrush, House, Sprout } from "lucide-react";
import { topics, foundationLinks, supportLinks, type TopicId } from "./companion-content";
import { usePlanningCompanion } from "./PlanningCompanionContext";

const assetsBase=process.env.NEXT_PUBLIC_BASE_PATH||"";
function NavigationIcon({name,size=19}:{name:string;size?:number}){
 return <span aria-hidden="true" className="pc-navigation-icon" style={{width:size,height:size,maskImage:`url("${assetsBase}/brand/navigation/${name}.svg")`,WebkitMaskImage:`url("${assetsBase}/brand/navigation/${name}.svg")`}}/>;
}
const navigationIcons:Partial<Record<TopicId,string>>={people:"students",courses:"courses",schedule:"schedule",books:"books",lessons:"lesson-plans",supplies:"supplies"};
const icons={people:Users,courses:BookOpen,schedule:CalendarDays,books:LibraryBig,lessons:NotebookText,supplies:Paintbrush,space:House,reflect:Sprout,support:HeartHandshake};
function TopicIcon({id,size=19}:{id:TopicId;size?:number}){
 const name=navigationIcons[id];const Icon=icons[id];
 return name?<NavigationIcon name={name} size={size}/>:<Icon size={size} aria-hidden="true"/>;
}
const summaries:Record<TopicId,string>={
 people:"Consider your students, your own growth, and what matters most this year.",
 courses:"Explore priorities, balancing the feast and making thoughtful choices.",
 schedule:"Create a sustainable rhythm and make room for flexibility.",
 books:"Make meaningful book choices and gather resources within your budget.",
 lessons:"Become familiar with your lessons and explore teaching methods.",
 supplies:"Thoughtfully prepare materials for the learning ahead.",
 space:"Consider atmosphere, organization and daily preparation.",
 reflect:"Notice growth, reflect on your experiences and make adjustments.",
 support:"Connect with the Alveary team and fellow educators."
};
export function MemberSupportLinks({brief=false}:{brief?:boolean}){
 const links=brief?supportLinks.slice(0,2):supportLinks;
 return <div className={"pc-member-support"+(brief?" is-brief":"")}>
 {!brief&&<h4>Contact us directly</h4>}
 {links.map((r,i)=><div key={r.href} className="pc-member-support-item">{!brief&&i===2&&<h4>Other resources</h4>}<a className={i<2?"is-direct":""} href={r.href} target="_blank" rel="noopener noreferrer"><span><strong>{r.title}</strong>{!brief&&<small>{r.description}</small>}</span><ArrowUpRight size={15} aria-hidden="true"/></a></div>)}
 </div>;
}
function ResourceConnections({compact=false}:{compact?:boolean}){
 return <aside className="pc-library-connections" aria-label="Continuing education resources">
 <h3>{compact?"Continue exploring":"Growing in understanding"}</h3>
 {!compact&&<p>Our own education continues alongside that of our students. Explore these resources whenever you are ready to dig a little deeper.</p>}
 <div className="pc-library-foundations">{foundationLinks.map(r=><a key={r.href} href={r.href} target="_blank" rel="noopener noreferrer"><span className="pc-resource-copy"><strong>{r.title}</strong><small>{r.description}</small></span><span className="pc-resource-arrow"><ArrowUpRight size={16} aria-hidden="true"/></span></a>)}</div>
 <section className="pc-library-reflect"><h3>Make room for reflection</h3><p>Give yourself the same grace to grow that you offer your students.</p>
 {topics.find(t=>t.id==="reflect")?.resources.filter(r=>r.title.startsWith("Reflective Practice")).map(r=><a key={r.href} href={r.href} target="_blank" rel="noopener noreferrer">{r.title}<ArrowUpRight size={14} aria-hidden="true"/></a>)}
 </section>
 </aside>;
}
export function CompanionLibrary({suggested,compact=false}:{suggested?:TopicId;compact?:boolean}){
 const companion=usePlanningCompanion();
 const [query,setQuery]=useState("");
 const search=query.trim().toLowerCase();
 const shown=topics.filter(t=>[t.title,t.question,summaries[t.id],t.intro,...t.points,...t.resources.map(r=>r.title)].join(" ").toLowerCase().includes(search));
 const support=shown.some(t=>t.id==="support");
 return <div className={"pc-library"+(compact?" is-compact":" is-full")}>
 <div className="pc-library-welcome">
 <Compass size={compact?21:30} aria-hidden="true"/>
 <div><h2>A little guidance along the way</h2><p>Every year brings new questions and opportunities to grow. Wherever you are in your journey, we're here to offer encouragement, share ideas, and help you find the resources you need.</p>
 {!compact&&<p className="pc-welcome-note">You don't have to have all the answers before you begin.</p>}</div>
 </div>
 <div className="pc-library-layout">
 <section className="pc-library-main" aria-label="Guidance topics">
 <h2>What are you wondering about?</h2>
 {suggested&&<button type="button" className="pc-library-suggested" onClick={()=>companion.chooseSection(`topic/${suggested}`)}>For your current planning area: {topics.find(t=>t.id===suggested)?.title}<ArrowRight size={15} aria-hidden="true"/></button>}
 <label className="pc-library-search"><Search size={16} aria-hidden="true"/><input aria-label="Search Companion guidance" placeholder="Explore ideas and find guidance..." value={query} onChange={e=>setQuery(e.target.value)}/></label>
 <div className="pc-library-items">{shown.filter(t=>t.id!=="support").map(t=>{return <button type="button" className="pc-topic-card" key={t.id} onClick={()=>companion.chooseSection(`topic/${t.id}`)}><span className="pc-topic-card-top"><span className="pc-topic-icon"><TopicIcon id={t.id}/></span><ArrowRight size={16} aria-hidden="true"/></span><span className="pc-topic-card-copy"><strong>{t.question}</strong><small>{t.title}</small>{!compact&&<span className="pc-topic-description">{summaries[t.id]}</span>}</span></button>})}</div>
 {shown.length===0&&<p role="status">No matching topics. Try another search or explore the resources below.</p>}
 {support&&<button type="button" className="pc-library-support" onClick={()=>companion.chooseSection("topic/support")}><HeartHandshake size={23} aria-hidden="true"/><span><strong>You don't have to do this alone.</strong><small>Sometimes a conversation with another educator is just what we need. Connect with the Alveary team and our member community.</small><span className="pc-support-link">Find support <ArrowRight size={14} aria-hidden="true"/></span></span></button>}{support&&<MemberSupportLinks brief/>}
 </section>
 <ResourceConnections compact={compact}/>
 </div>
 </div>;
}
export function CompanionTopic({id,compact=false,onPlanningPath}:{id:TopicId;compact?:boolean;onPlanningPath?:(area:string)=>void}){
 const companion=usePlanningCompanion();
 const desk=usePlanningDesk();
 const pathname=usePathname();
 const topic=topics.find(t=>t.id===id);
 if(!topic)return <CompanionLibrary compact={compact}/>;
 const areaByTopic:Partial<Record<TopicId,string>>={people:"getting-started",courses:"courses",schedule:"schedule",books:"books",lessons:"lessons",supplies:"supplies",space:"space"};
 const area=areaByTopic[id];
 const toolAction=topic.action.href!=="/"&&!topic.action.href.includes("#");
 const alreadyThere=pathname===topic.action.href||pathname===topic.action.href+"/";
 const action=<div className="pc-topic-actions">{toolAction&&!alreadyThere&&<Link className="pc-primary-action" href={topic.action.href} onClick={()=>{if(id==="courses"){desk.setCourseMode("browse");desk.setQuiet(false);}if(id==="books"){desk.setBookMode("browse");desk.setQuiet(false);}companion.openGuide(`topic/${id}`);}}><TopicIcon id={id}/>{topic.action.label}{!compact&& (id==="courses"||id==="books")?" with this guidance":""}<ArrowRight size={15} aria-hidden="true"/></Link>}{area&&(onPlanningPath?<button type="button" className="pc-secondary-action" onClick={()=>onPlanningPath(area)}><Compass size={18} aria-hidden="true"/> View Your Planning Path <ArrowRight size={15} aria-hidden="true"/></button>:<Link className="pc-secondary-action" href={"/#po-area-"+area}><Compass size={18} aria-hidden="true"/> View Your Planning Path <ArrowRight size={15} aria-hidden="true"/></Link>)}{!toolAction&&!area&&<Link className="pc-primary-action" href={topic.action.href}><Compass size={18} aria-hidden="true"/>{topic.action.label}<ArrowRight size={15} aria-hidden="true"/></Link>}</div>;
 return <article className={"pc-library-topic pc-topic-layout"+(compact?" is-compact":" is-full")}>
 <div className="pc-topic-reading">
 <h3>{topic.title}</h3>{id!=="courses"&&<p>{topic.intro}</p>}{id==="support"&&<MemberSupportLinks/>}
 {id==="courses"?<><p>Begin with what you already know you want to teach. Add those courses or topics to <strong>My Plan</strong> and assign the students who will study them. If you are still considering something, save it in <strong>Think Tank</strong>. You can move it into My Plan whenever you are ready.</p>{action}<h4 className="pc-course-priority-title">Choosing your priorities</h4><CompanionPriorities compact={compact} integrated/><p>As you review My Plan, consider learning that is already happening through outside activities, such as music lessons or team sports. You can adjust your choices as you discover what fits.</p><p>When your choices begin to take shape, consider how they might fit into a flexible schedule.</p></>:<ul>{topic.points.map(p=><li key={p}>{p}</li>)}</ul>}
 <div className="pc-reflection"><HeartHandshake size={18} aria-hidden="true"/><div><strong>Something to consider</strong><span>{topic.reflection}</span></div></div>


 {id!=="courses"&&action}
 {id==="courses"&&<button type="button" className="pc-secondary-action pc-related-guidance" onClick={()=>companion.chooseSection("topic/schedule")}><TopicIcon id="schedule" size={18}/> Finding your rhythm <ArrowRight size={15} aria-hidden="true"/></button>}
 </div>
 <aside className="pc-topic-resource-rail" aria-label="Helpful resources">
 <h3>Explore further</h3>
 <p className="pc-resource-intro">Explore these resources whenever you would like to dig a little deeper.</p>
 <div className="pc-topic-resource-links">{topic.resources.map(r=><a key={r.href} href={r.href} target="_blank" rel="noopener noreferrer"><span><strong>{r.title}</strong><small>{r.description}</small></span><ArrowUpRight size={17} aria-hidden="true"/></a>)}</div>
 <small className="pc-source-note">Adapted from {topic.sources.join("; ")}.</small>
 {id!=="support"&&<div className="pc-topic-support"><HeartHandshake size={19} aria-hidden="true"/><div><strong>Here when you need it.</strong><p>Sometimes a conversation is just what we need.</p><MemberSupportLinks brief/><button type="button" className="pc-back" onClick={()=>companion.chooseSection("topic/support")}>More ways to find support <ArrowRight size={14} aria-hidden="true"/></button></div></div>}
 </aside>
 </article>;
}
