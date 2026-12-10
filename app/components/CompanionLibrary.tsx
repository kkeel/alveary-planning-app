"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, ChevronDown, Compass, HeartHandshake, Search, BookOpen, Users, CalendarDays, LibraryBig, NotebookText, Paintbrush, House, Sprout } from "lucide-react";
import { topics, foundationLinks, type TopicId } from "./companion-content";
import { usePlanningCompanion } from "./PlanningCompanionContext";

const icons={people:Users,courses:BookOpen,schedule:CalendarDays,books:LibraryBig,lessons:NotebookText,supplies:Paintbrush,space:House,reflect:Sprout,support:HeartHandshake};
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
 <div className="pc-library-items">{shown.filter(t=>t.id!=="support").map(t=>{const Icon=icons[t.id];return <button type="button" className="pc-topic-card" key={t.id} onClick={()=>companion.chooseSection(`topic/${t.id}`)}><span className="pc-topic-card-top"><span className="pc-topic-icon"><Icon size={19} aria-hidden="true"/></span><ArrowRight size={16} aria-hidden="true"/></span><span className="pc-topic-card-copy"><strong>{t.question}</strong><small>{t.title}</small>{!compact&&<span className="pc-topic-description">{summaries[t.id]}</span>}</span></button>})}</div>
 {shown.length===0&&<p role="status">No matching topics. Try another search or explore the resources below.</p>}
 {support&&<button type="button" className="pc-library-support" onClick={()=>companion.chooseSection("topic/support")}><HeartHandshake size={23} aria-hidden="true"/><span><strong>You don't have to do this alone.</strong><small>Sometimes a conversation with another educator is just what we need. Connect with the Alveary team and our member community.</small><span className="pc-support-link">Find support <ArrowRight size={14} aria-hidden="true"/></span></span></button>}
 </section>
 <ResourceConnections compact={compact}/>
 </div>
 </div>;
}
export function CompanionTopic({id,compact=false}:{id:TopicId;compact?:boolean}){
 const companion=usePlanningCompanion();
 const topic=topics.find(t=>t.id===id);
 if(!topic)return <CompanionLibrary compact={compact}/>;
 return <article className="pc-library-topic">
 <h3>{topic.title}</h3><p>{topic.intro}</p>
 <ul>{topic.points.map(p=><li key={p}>{p}</li>)}</ul>
 <div className="pc-reflection"><HeartHandshake size={18} aria-hidden="true"/><div><strong>Something to consider</strong><span>{topic.reflection}</span></div></div>
 {id==="courses"&&<button type="button" className="pc-primary-action" onClick={()=>companion.chooseSection("priorities/core")}>Explore course priorities <ArrowRight size={15}/></button>}
 {id==="schedule"&&<button type="button" className="pc-secondary-action" onClick={()=>companion.chooseSection("plan/year")}>From choices to a workable rhythm <ArrowRight size={15}/></button>}
 <Link className="pc-secondary-action" href={topic.action.href}>{topic.action.label}<ArrowRight size={15}/></Link>
 <details className="pc-resources" open><summary>Explore further <ChevronDown size={14}/></summary><ul>{topic.resources.map(r=><li key={r.href}><a href={r.href} target="_blank" rel="noopener noreferrer">{r.title}</a><span>{r.description}</span></li>)}</ul></details>
 <small className="pc-source-note">Adapted from {topic.sources.join("; ")}.</small>
 {id!=="support"&&<button type="button" className="pc-back" onClick={()=>companion.chooseSection("topic/support")}>Need more support? <ArrowRight size={14}/></button>}
 </article>;
}
