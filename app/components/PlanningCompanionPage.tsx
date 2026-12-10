"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { usePlanningCompanion } from "./PlanningCompanionContext";
import { usePlanningDesk } from "./PlanningDeskContext";
import { CompanionPlanYear, CompanionPriorities } from "./PlanningCompanionGuide";
import { CompanionLibrary, CompanionTopic } from "./CompanionLibrary";
import type { TopicId } from "./companion-content";
import "./planning-companion.css";

export default function PlanningCompanionPage() {
  const companion = usePlanningCompanion();
  const desk = usePlanningDesk();
  const router = useRouter();

  function browseWithGuidance() {
    // "Planning" is the full two-column desk; course browsing intentionally
    // uses the list mode, where the real course/topic buttons live.
    desk.setCourseMode("browse");
    companion.openGuide();
    router.push("/courses");
  }
  function openScheduling() {
    companion.minimize();
    router.push("/scheduling");
  }
  function continueMyPlan() {
    desk.setCourseMode("browse");
    desk.setTab("plan");
    desk.setQuiet(false);
    companion.close();
    router.push("/courses");
  }

  return <div className="pc-workspace">
    <div className="pc-workspace-heading">
      <h1>Your Planning Companion</h1>
      {companion.section !== "welcome"&&<p className="lead">A little guidance whenever you need it.</p>}
    </div>
    {companion.section === "welcome" ? <CompanionLibrary/>
        : <div className={(companion.section.startsWith("topic/")||companion.section==="plan/year")?"pc-topic-shell"+(companion.section==="topic/courses"?" pc-course-reading":""):"pc-workspace-card pc-reading-card pc-course-reading"}>
          <button type="button" className="pc-back" onClick={() => companion.chooseSection("welcome")}>
            <ArrowLeft size={14} aria-hidden="true"/> Companion home
          </button>
          <div className="pc-workspace-guide-heading">
            {!companion.section.startsWith("topic/")&&<h2>{companion.section === "plan/year" ? "" : "Choosing your priorities"}</h2>}
          </div>
          {companion.section.startsWith("topic/") ? <CompanionTopic id={companion.section.slice(6) as TopicId}/> : companion.section === "plan/year"
            ? <CompanionTopic id="schedule"/>
            : <CompanionPriorities onBrowse={browseWithGuidance}/>}
        </div>}
  </div>;
}
