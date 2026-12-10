"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, ChevronDown, HeartHandshake, Search, BookOpen, Users, CalendarDays, LibraryBig, NotebookText, Paintbrush, House, Sprout } from "lucide-react";
import { topics, foundationLinks, type TopicId } from "./companion-content";
import { usePlanningCompanion } from "./PlanningCompanionContext";

const icons={people:Users,courses:BookOpen,schedule:CalendarDays,books:LibraryBig,lessons:NotebookText,supplies:Paintbrush,space:House,reflect:Sprout,support:HeartHandshake};
export function CompanionLibrary({suggested}:{suggested?:TopicId}){
 const companion=usePlanningCompanion();
 const [query,setQuery]=useState("");
 const shown=topics.filter(t=>[t.title,t.question,t.intro,...t.points,...t.resources.map(r=>r.title)].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
 return <div className="pc-library">
 <p>Every year brings new questions and opportunities to grow. Explore ideas, find encouragement, and discover resources to support you along the way.</p>
 {suggested&&<button type="button" className="pc-library-suggested" onClick={()=>companion.chooseSection("topic/"+suggested as `topic/${TopicId}`)}>For your current planning area: {topics.find(t=>t.id===suggested)?.title}<ArrowRight size={15}/></button>}
 <label className="pc-library-search"><Search size={16} aria-hidden="true"/><input aria-label="Search Companion guidance" placeholder="What are you wondering about?" value={query} onChange={e=>setQuery(e.target.value)}/></label>
 <div className="pc-library-items">{shown.map(t=>{const Icon=icons[t.id];return <button type="button" key={t.id} onClick={()=>companion.chooseSection(`topic/${t.id}`)}><Icon size={19} aria-hidden="true"/><span><strong>{t.title}</strong><small>{t.question}</small></span><ArrowRight size={15} aria-hidden="true"/></button>})}</div>
 {shown.length===0&&<p>No matching topics. Try another search or explore the resources below.</p>}
 <h3>Continue exploring</h3>
 <div className="pc-library-foundations">{foundationLinks.map(r=><a key={r.href} href={r.href} target="_blank" rel="noopener noreferrer"><span><strong>{r.title}</strong><small>{r.description}</small></span><ArrowUpRight size={16} aria-hidden="true"/></a>)}</div>
 </div>;
}
export function CompanionTopic({id}:{id:TopicId}){
 const companion=usePlanningCompanion();
 const topic=topics.find(t=>t.id===id);
 if(!topic)return <CompanionLibrary/>;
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
