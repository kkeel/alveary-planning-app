"use client";

import Link from "next/link";
import { useState } from "react";
import { PortableOverview } from "./PlanningOverview";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, BookOpen, ChevronRight, Compass, Minimize2, Sparkles, X } from "lucide-react";
import { usePlanningCompanion } from "./PlanningCompanionContext";
import { usePlanningDesk } from "./PlanningDeskContext";
import { CompanionPlanYear, CompanionPriorities } from "./PlanningCompanionGuide";
import { CompanionLibrary, CompanionTopic } from "./CompanionLibrary";
import { topicByPath, type TopicId } from "./companion-content";
import "./planning-companion.css";

/** Sits above the portable Planning Desk, never over course rows. */
export default function PlanningCompanionPanel() {
  const companion = usePlanningCompanion();
  const desk = usePlanningDesk();
  const router = useRouter();
  const path = usePathname().replace(/\/$/, "");
  const onBooks = path === "/books";
  const [mode,setMode]=useState<"overview"|"companion">("companion");
  const [pathArea,setPathArea]=useState<string|undefined>(undefined);
  if (!companion.ready) return null;

  if (companion.visibility === "closed") {
    return <div className="pc-closed">
      <button type="button" onClick={() => companion.openGuide()}
        aria-label="Reopen Planning Companion"><Compass size={15} aria-hidden="true"/>
        Planning help <ChevronRight size={13} aria-hidden="true"/>
      </button>
    </div>;
  }

  if (companion.visibility === "minimized") {
    return <button type="button" className={"pc-minimized" +
      (!onBooks && companion.tipPending ? " has-tip" : "")}
      aria-label={!onBooks && companion.tipPending
        ? "Planning Companion: a new planning tip is available"
        : "Open Planning Companion"}
      onClick={onBooks ? () => companion.openGuide("topic/books") : companion.openCompanion}>
      <Compass size={18} aria-hidden="true"/>
      <span className="pc-mini-long">Planning Companion</span>
      <span className="pc-mini-short" aria-hidden="true">Help</span>
      {!onBooks && companion.tipPending
        ? <span className="pc-tip-indicator"><Sparkles size={13} aria-hidden="true"/> Tip available</span>
        : <ChevronRight size={15} aria-hidden="true"/>}
    </button>;
  }

  function goToScheduling() {
    companion.minimize();
    router.push("/scheduling");
  }

  function goToMyPlan() {
    companion.minimize();
    desk.setCourseMode("browse");
    desk.setTab("plan");
    desk.setQuiet(false);
    if (onBooks) router.push("/courses");
  }

  return <aside className="pc-panel is-open" aria-label="Planning help">
    <header className="pc-panel-header">
      <span><Compass size={17} aria-hidden="true"/> Planning help</span>
      <div className="pc-panel-actions">
        <button type="button" title="Minimize the Companion" aria-label="Minimize Planning Companion"
          onClick={companion.minimize}><Minimize2 size={15} aria-hidden="true"/></button>
        <button type="button" title="Close the Companion" aria-label="Close Planning Companion"
          onClick={companion.close}><X size={16} aria-hidden="true"/></button>
      </div>
    </header>
    <div className="pc-help-modes" role="group" aria-label="Planning help view"><button type="button" aria-pressed={mode==="overview"} onClick={()=>{setPathArea(undefined);setMode("overview");}}>Your Planning Path</button><button type="button" aria-pressed={mode==="companion"} onClick={()=>setMode("companion")}>Companion</button></div>
    <div className="pc-panel-body">
      {mode==="overview"?<PortableOverview path={path} initialArea={pathArea} onExplore={id=>{companion.chooseSection(`topic/${id}`);setMode("companion");}}/>:<>
      {!companion.tipOpen && companion.section !== "welcome" && <button type="button"
        className="pc-back pc-panel-back" onClick={() => companion.chooseSection("welcome")}>
        <ArrowLeft size={13} aria-hidden="true"/> Companion home
      </button>}
      {companion.tipOpen && !onBooks ? <div className="pc-current-tip">
        <span className="pc-eyebrow"><Sparkles size={14} aria-hidden="true"/> A gentle planning tip</span>
        <h3>Start with what you know</h3>
        <p>You can choose a course or topic now and decide whether it's Core, High Interest, or Additional later. Your plan can grow a little at a time.</p>
        <button type="button" onClick={companion.dismissTip}>Back to my guidance</button>
      </div> : companion.section === "welcome"
        ? <CompanionLibrary compact suggested={topicByPath[path]}/>
        : companion.section.startsWith("topic/") ? <CompanionTopic compact id={companion.section.slice(6) as TopicId} onPlanningPath={area=>{setPathArea(area);setMode("overview");}}/> : companion.section === "plan/year"
          ? <CompanionTopic compact id="schedule" onPlanningPath={area=>{setPathArea(area);setMode("overview");}}/>
          : <CompanionPriorities compact/>}</>}
    </div>
    <footer className="pc-panel-footer">
      {mode==="companion"?<Link href="/companion"><BookOpen size={14} aria-hidden="true"/>
        Open full guidance</Link>:<Link href="/"><BookOpen size={14} aria-hidden="true"/> Open Plan Your Year</Link>}
      <span>Here when you need it.</span>
    </footer>
  </aside>;
}
