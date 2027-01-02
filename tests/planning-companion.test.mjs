import test from "node:test";
import assert from "node:assert/strict";
import {normalizeSchedulePreferences,scheduleEntryPreferences,consumeScheduleEntryStyle,schedulingPreferenceKey,readSchedulePreferences,writeSchedulePreferences} from "../app/scheduling/view-preferences.mjs";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const shell = read("app/components/AppShell.tsx");
const home = read("app/components/PlanningOverview.tsx");
const page = read("app/components/PlanningCompanionPage.tsx");
const panel = read("app/components/PlanningCompanionPanel.tsx");
const guide = read("app/components/PlanningCompanionGuide.tsx");
const provider = read("app/components/PlanningCompanionContext.tsx");
const css = read("app/components/planning-companion.css");
const desk = read("app/components/PlanningDesk.tsx");
const listPreferences = read("app/components/PlanningDeskContext.tsx");

test("Companion can be reached from Planning Overview but stays member-only", () => {
  assert.match(home, /href="\/companion"/);
  assert.match(home, /Help me think it through/);
  assert.match(home, /Continue my planning/);
  assert.match(shell, /"\/companion", label: "Planning Companion"/);
  assert.match(shell, /memberOnlyPaths = new Set\(\["\/companion"/);
  assert.match(shell, /<PlanningCompanionProvider key=\{userId \?\? "public"\}/);
  assert.match(shell, /<PlanningCompanionPanel \/>/);
  assert.match(shell, /<PlanningDesk \/>/);
  assert.match(shell, /activePath === "\/courses"/);
});

test("Welcome-to-Course List handoff restores the exact guide section", () => {
  assert.match(page, /companion\.openGuide\(\);\s*router\.push\("\/courses"\);/);
  assert.match(page, /desk\.setCourseMode\("browse"\)/);
  assert.match(page, /desk\.setTab\("plan"\)/);
  assert.doesNotMatch(page, /desk\.setCourseMode\("plan"\)/,
    "Browsing with guidance must not accidentally open the full two-column Planning Desk");
  assert.match(provider, /section: isSection\(saved\.section\) \? saved\.section : "welcome"/);
  assert.match(guide, /"priorities\/core"/);
  assert.match(guide, /"priorities\/interest"/);
  assert.match(guide, /"priorities\/additional"/);
  assert.match(guide, /None of these labels is required/);
  assert.match(listPreferences, /listDetails: "detailed", thinkDetails: "topics", planDetails: "topics"/);
});

test("The companion offers open, minimized, closed and one quiet tip", () => {
  assert.match(provider, /visibility: "minimized"/);
  assert.match(provider, /visibility: "closed"/);
  assert.match(provider, /tipPending: true/);
  assert.match(provider, /previousCourseCount\.current === null/);
  assert.match(provider, /previousCourseCount\.current === 0 && currentCount > 0/);
  assert.match(provider, /firstChoiceTipSeen: true/);
  assert.match(panel, /companion\.openCompanion/);
  assert.match(panel, /className="pc-panel is-open"/);
  assert.match(panel, /className=\{"pc-minimized"/);
  assert.match(panel, /companion\.minimize/);
  assert.match(panel, /companion\.close/);
  assert.match(panel, /companion\.dismissTip/);
  assert.match(panel, /aria-label="Reopen Planning Companion"/);
});

test("Companion lives above mini desk and respects the narrow drawer pattern", () => {
  const panelIndex = shell.indexOf("<PlanningCompanionPanel />");
  const miniIndex = shell.indexOf("<PlanningDesk />", panelIndex);
  assert.ok(panelIndex > 0 && miniIndex > panelIndex);
  assert.match(css, /\.shell-planning-rail \{[\s\S]*?position:sticky;/);
  assert.match(css, /\.shell-planning-rail > \.pd-wrapper \{ position:static;/);
  assert.match(css, /@container planning-workspace \(max-width:810px\)/);
  assert.match(css, /\.shell-planning-rail \.pc-panel\.is-open \{/);
  assert.match(css, /\.shell-planning-rail:has\(\.pc-panel\.is-open\) \.pd-mobile-launcher \{ display:none; \}/);
  assert.match(desk, /companion\.visibility === "open" && drawerOpen/);
});

test("Both mini cards occupy the same full-width right rail", () => {
  assert.match(css,/\.shell-planning-rail > \.pd-wrapper \{[^}]*width:100%;[^}]*align-self:stretch;/,
    "Mini Planning Desk should not shrink-wrap its contents");
  assert.match(css,/\.shell-planning-rail > \.pc-panel,[\s\S]*?\.shell-planning-rail > \.pc-closed \{ width:100%; box-sizing:border-box; align-self:stretch; \}/,
    "Companion open, closed and minimized states must share the same column width");
  assert.match(css,/\.pc-panel \{[^}]*container:mini-companion \/ inline-size;/,
    "Priority label switching must depend on actual Companion width");
});

test("Compact priority buttons never wrap and retain accessible full names", () => {
  assert.match(css,/\.pc-panel \.pc-priority-tabs button \.pc-priority-label \{ white-space:nowrap; \}/);
  assert.match(css,/@container mini-companion \(max-width:455px\)/);
  assert.match(css,/\.pc-priority-tabs button \.pc-priority-label \{ display:none; \}/);
  assert.match(guide,/aria-label=\{item\.label \+ " Subjects"\}/);
  assert.match(guide,/title=\{item\.label \+ " Subjects"\}/);
  assert.match(guide,/<span className="pc-priority-label" aria-hidden="true">\{item\.label\}<\/span>/);
  assert.match(guide,/<PrioritySymbol priority=\{item\.label\} size=\{22\}\/>/);
});

test("Companion is the singular Compass shortcut, not a duplicate navigation item", () => {
  const navStart = shell.indexOf("const navigation: NavItem[] = [");
  const navEnd = shell.indexOf("];",navStart);
  const nav = shell.slice(navStart,navEnd);
  assert.doesNotMatch(nav,/href: "\/companion"/,
    "Companion must not appear as an ordinary navigation item as well");
  assert.match(shell,/const companionItem: NavItem = \{ href: "\/companion", label: "Planning Companion"/);
  assert.match(shell,/<Link className=\{"sidebar-prep" \+ \(activePath === "\/companion"/);
  assert.match(shell,/href="\/companion" aria-current=\{activePath === "\/companion"/);
  assert.match(shell,/<Compass size=\{17\} strokeWidth=\{1\.6\}/);
  assert.match(shell,/<span>Planning Companion<\/span>/);
  assert.match(shell,/chooseSection\("welcome"\); setMobileOpen\(false\)/);
  assert.doesNotMatch(shell,/Prepare your school year/);
  assert.match(shell,/\[\.\.\.navigation, \.\.\.planningItems, companionItem\]/,
    "Companion remains discoverable in search and breadcrumbs");
});

test("Overview Help me think it through opens the guidance library, while guidance can return to Companion home", () => {
  const page = read("app/components/PlanningCompanionPage.tsx");
  assert.match(home, /href="\/companion" onClick=\{\(\) => companion\.chooseSection\("welcome"\)\}/);
  assert.match(home,/po-side-column[\s\S]*?companion\.chooseSection\("welcome"\)/);
  assert.match(page, /companion\.section === "welcome" \? <CompanionLibrary/);
  assert.match(page, /companion\.chooseSection\("welcome"\)/);
  assert.doesNotMatch(page, /pc-overview-back|ALVEARY PLANNING/,
    "Page navigation and breadcrumbs already provide the way back");
  assert.match(page, /<h1>Your Planning Companion<\/h1>/);
});

test("Companion colors come from established Alveary tokens rather than a parallel palette", () => {
  const mainCss = read("app/globals.css");
  assert.match(mainCss,/--paper: #faf7ed;/);
  assert.match(mainCss,/--sage: #596e5e;/);
  assert.match(mainCss,/--olive: #adb58f;/);
  assert.match(mainCss,/\.sidebar-prep\.is-active \{/);
  // The shared page shell supplies the warm paper background; the
  // Companion must not add its own page-sized background or margins.
  assert.match(mainCss,/\.shell-workspace \{[^\n]*background: var\(--paper\)/);
  for(const token of ["--surface","--ink","--sage","--sage-light","--olive","--line"]) {
    assert.ok(css.includes("var("+token+")"),"Companion should use existing "+token+" token");
  }
  assert.match(css,/\.pc-priority-guidance \{[^}]*background:#fbfbf9;/,
    "The user-requested near-white reading surface is the one deliberate exception");
  assert.doesNotMatch(css.replace(/#fbfbf9/gi,""),/#[a-f\d]{3,8}\b/i,
    "Companion should not introduce other competing hard-coded colors");
});

test("Companion page matches the ordinary page layout without redundant navigation", () => {
  const styles = read("app/components/planning-companion.css");
  const globalStyles = read("app/globals.css");
  const guide = read("app/components/PlanningCompanionGuide.tsx");
  assert.match(globalStyles,/\.shell-main \{ flex: 1; padding: 45px 44px 70px;/);
  assert.match(globalStyles,/h1 \{ font-size: clamp\(32px, 2\.4vw, 39px\)/);
  assert.match(page, /<h1>Your Planning Companion<\/h1>/);
  assert.match(page, /<p className="lead">/);
  assert.match(styles,/\.pc-workspace \{ width:100%; min-width:0; color:var\(--ink\); \}/);
  assert.doesNotMatch(styles,/\.pc-workspace-heading h1\s*\{/,
    "The Companion h1 must inherit standard page typography");
  assert.doesNotMatch(styles,/\.pc-workspace-heading h1 \{ font-size:/);
  assert.doesNotMatch(page,/ALVEARY PLANNING|pc-overview-back|Planning Overview/);
  assert.doesNotMatch(page,/pc-workspace-next|Go to Course List|Already know what you want\?/);
  assert.doesNotMatch(styles,/\.pc-workspace-next/);
  assert.match(guide,/export function CourseListIcon/);
  assert.match(guide,/<polygon points="5\.5 20 18 20 19\.5 18\.5 19\.5 3\.5 18 2 5\.5 2 5\.5 20"\/>/);
  const continueStart = guide.indexOf('<button type="button" onClick={onContinue}>');
  const continueButton = guide.slice(continueStart,guide.indexOf("</button>",continueStart)+9);
  assert.ok(continueButton.startsWith('<button type="button" onClick={onContinue}>'));
  assert.match(continueButton,/^<button type="button" onClick=\{onContinue\}>\s*<CourseListIcon\/>/);
  assert.match(continueButton,/Continue my planning/);
  assert.equal((continueButton.match(/<ArrowRight/g)||[]).length,1,
    "Continue should have only one directional arrow, after its label");
  assert.match(home,/<CourseListIcon size=\{17\}\/>/);
  assert.match(home,/href=\{last\}/);
});

test("Priority guidance uses existing Alveary illustrations and quieter question icon", () => {
  const shared = read("app/components/SharedPriorityEditor.tsx");
  assert.match(shared,/Core%20Subjects\.png/);
  assert.match(shared,/High%20Interest%20Subjects\.png/);
  assert.match(shared,/Additional%20Subjects\.png/);
  assert.match(guide,/import \{ PrioritySymbol \} from "\.\/SharedPriorityEditor";/);
  assert.match(guide,/<PrioritySymbol priority=\{item\.label\} size=\{22\}\/>/,
    "Each priority toggle should show its corresponding Alveary illustration");
  assert.match(guide,/<PrioritySymbol priority=\{selected\.label\} size=\{compact \? 43 : 58\}\/>/,
    "The tip card must show the selected category's actual artwork");
  assert.match(guide,/<MessageCircleQuestion size=\{18\} aria-hidden="true"\/>/);
  assert.doesNotMatch(guide,/Sparkles/,
    "The reflection question should not use decorative stars");
  assert.doesNotMatch(page,/<BookOpen|import \{ ArrowLeft, BookOpen/,
    "Choosing your priorities needs a title but no decorative book icon");
  assert.match(css,/\.pc-reflection \{[^}]*background:color-mix\(in srgb,var\(--sage-light\) 42%,var\(--surface\)\)/);
});

test("Companion keeps the Course Planning Guide's concrete examples and verified resource links", () => {
  for(const phrase of [
    "A Charlotte Mason education should fit the child",
    "feast of learning, and the Course List is your menu",
    "English/Reading, Literature, Science, and Math",
    "one History stream",
    "2nd and 3rd graders",
    "Shakespeare, Plutarch, and Composer Study",
    "Art Instruction and Singing",
    "high school credit requirements",
    "cooking or car maintenance",
    "co-op classes or ACT preparation",
    "Alveary planning tools",
    "Save possibilities in Think Tank",
  ]) assert.ok(guide.includes(phrase), "Missing Course Planning Guide content: " + phrase);
  for(const url of [
    "https://www.alveary.org/whats-new/a-relational-education",
    "https://www.alveary.org/whats-new/balancing-the-feast",
    "https://www.alveary.org/whats-new/tips-for-combining-students",
  ]) assert.ok(guide.includes(url), "Missing verified Alveary resource link: " + url);
  assert.match(guide,/<details className="pc-resources" open=\{!compact\}>/,
    "Resource links should be accessible inside the separate Plan Your Year tip");
  assert.match(guide,/rel="noopener noreferrer"/);
});

test("Full priority guidance presents all categories while compact legacy tips retain tabs", () => {
  const pStart = guide.indexOf("export function CompanionPriorities(");
  const pEnd = guide.indexOf("export function CompanionPlanYear(",pStart);
  const priorityContent = guide.slice(pStart,pEnd);
  assert.ok(pStart > 0 && pEnd > pStart);
  assert.match(priorityContent, /pc-priority-guidance/);
  assert.match(priorityContent, /pc-reflection/);
  assert.match(priorityContent, /Browse courses with this guidance/);
  assert.doesNotMatch(priorityContent,/pc-plan-next|pc-resources|pc-plan-year|keep a list/);
  assert.ok(provider.includes('"plan/year"'), "The saved Companion section registry must allow Plan Your Year");
  assert.match(page,/companion\.section === "plan\/year"/);
  assert.match(panel,/companion\.section === "plan\/year"/);
  assert.match(guide,/className="pc-tip-library"/);
  assert.match(guide,/onPlanYear:\s*\(\) => void/);
  assert.doesNotMatch(read("app/components/CompanionLibrary.tsx"),/companion\.chooseSection\("plan\/year"\)/);
  assert.match(panel,/<CompanionTopic compact id=/);
});

test("Plan Your Year integrates My Plan, Think Tank and Scheduling with saved navigation", () => {
  const planStart = guide.indexOf("export function CompanionPlanYear(");
  const welcomeStart = guide.indexOf("export function CompanionWelcome(",planStart);
  const tip = guide.slice(planStart,welcomeStart);
  assert.ok(planStart > 0 && welcomeStart > planStart);
  assert.match(tip, /Save possibilities in Think Tank/);
  assert.match(tip, /Move it into My Plan/);
  assert.match(tip, /Review My Plan/);
  assert.match(tip, /Open Schedule Builder/);
  assert.match(tip, /onClick=\{onOpenPlan\}/);
  assert.match(tip, /onClick=\{onOpenSchedule\}/);
  assert.match(tip, /<details className="pc-resources" open=\{!compact\}>/);
  assert.doesNotMatch(guide,/make a list|keep a list|make a note|separate list/i,
    "The Companion should not send members outside the app for notes or future ideas");
  assert.match(page,/router\.push\("\/scheduling"\)/);
  assert.match(page,/desk\.setTab\("plan"\)/);
  assert.match(panel,/router\.push\("\/scheduling"\)/);
  assert.match(panel,/desk\.setTab\("plan"\)/);
  assert.ok(provider.includes('"plan/year"'), "The saved Companion section registry must allow Plan Your Year");
  assert.match(css,/\.pc-plan-year-steps\s*\{/);
  assert.match(css,/\.pc-tip-library\s*\{/);
});


test("Course and Book List share the same authenticated portable rail", () => {
  assert.match(shell, /const showCompanionRail = showDesk;/);
  assert.match(shell, /const showDesk = signedIn &&/);
  assert.match(shell, /activePath === "\/books" && bookMode === "browse"/);
  assert.match(shell, /activePath === "\/courses" && courseMode === "browse"/);
  assert.match(css, /max-height:calc\(100dvh - 103px\)/);
  assert.match(css, /\.shell-planning-rail > \.pd-wrapper > \.pd-desk \{ flex:1 1 auto; min-height:0; max-height:none;/);
  assert.match(css, /\.pc-panel-body \{ flex:1 1 auto;/);
  assert.match(desk, /function openDrawerIfNarrow\(/);
  const tabStart = desk.indexOf('role="tablist" aria-label={onBooks');
  assert.ok(tabStart>=0,"Shared tablist must exist");
  const tabs = desk.slice(tabStart);
  assert.ok(tabs.indexOf('aria-selected={desk.tab === "plan"}') < tabs.indexOf('aria-selected={desk.tab === "think"}'));
  assert.match(listPreferences, /tab: "plan", tabExplicit: false/);
  assert.match(panel,/onBooks \? \(\) => companion\.openGuide\("topic\/books"\)/);
});


test("Tutorial placeholders preserve planning context and static export", () => {
  const tutorials=read("app/components/planning-tutorials.ts");
  const tutorialPage=read("app/tutorials/[topic]/page.tsx");
  assert.match(home,/tutorialByTask\[task\]/);
  assert.match(home,/href=\{"\/tutorials\/"\+tutorial\}/);
  assert.match(home,/window\.location\.hash/);
  assert.match(tutorialPage,/generateStaticParams/);
  assert.match(tutorialPage,/Coming soon/);
  assert.match(tutorialPage,/href=\{"\/#po-area-"\+tutorial\.area\}/);
  assert.match(tutorials,/"courses:video": "courses"/);
  assert.match(tutorials,/"books:tutorial": "book-tools"/);
  assert.match(shell,/activePath\.startsWith\("\/tutorials\/"\)/);
  assert.match(shell,/\(memberOnlyPaths\.has\(activePath\) \|\| isTutorial\) && !signedIn/);
  const remember=shell.slice(shell.indexOf("useEffect(() => {"),shell.indexOf("}, [status, userId, activePath, cloud.confirmedSinceLoad, getAccessToken]);"));
  assert.doesNotMatch(remember,/\/tutorials/);
});


test("Initial successful cloud plan load enables overview preference requests", () => {
  const cloud=read("app/components/DemoPlanContext.tsx");
  const start=cloud.indexOf("const refresh = useCallback");
  const end=cloud.indexOf("useEffect(",start);
  assert.match(cloud.slice(start,end),/confirm\(data\);\s*setSnapshot\(data\);\s*setConfirmedSinceLoad\(true\);/);
  assert.match(home,/onClick=\{\(\)=>selectSection\(expanded\?null:a.id\)\}/);
  assert.match(home,/po-section-trigger/);
  assert.match(home,/taskLinks\[task\]/);
  assert.match(shell,/href=\{"\/#po-area-"\+overviewSection\[activePath\]\}/);
});


test("Portable planning help and full overview reuse checklist activities and cloud persistence",()=>{
  assert.match(panel,/mode==="overview"\?<PortableOverview path=\{path\} initialArea=\{pathArea\} onExplore=/);
  assert.match(panel,/aria-pressed=\{mode==="companion"\}/);
  assert.equal((home.match(/<OverviewTasks area=/g)||[]).length,2);
  const checklist=read("app/components/useOverviewChecklist.ts");
  assert.equal((home.match(/useOverviewChecklist\(\)/g)||[]).length,2);
  assert.match(checklist,/requestOverview\(getToken,"load"\)/);
  assert.match(checklist,/requestOverview\(getToken,action,value,task\)/);
  assert.match(checklist,/const view=project\(base\?\?empty,edits\)/);
  assert.match(home,/po-dashboard-grid/);
  assert.match(home,/po-side-column/);
  assert.doesNotMatch(home,/Prefer to plan on paper/);
});


test("Optional area progress shares saved checklist state and remembers detail visibility",()=>{
  const hook=read("app/components/useOverviewChecklist.ts");
  assert.match(home,/checklist\.view\.tracking&&<AreaProgress area=\{a\}/);
  assert.match(home,/checklist\.view\.tracking&&<AreaProgress area=\{area\}/);
  assert.match(home,/checklist\.save\("set_progress_details",!checklist\.view\.progressDetails\)/);
  assert.match(home,/hidden=\{!checklist\.view\.progressDetails\}/);
  assert.match(hook,/progressDetails:edit\.value/);
  assert.doesNotMatch(home,/planning \{accomplished\.length/);
});


test("Planning Path naming and visible encouragement are consistent",()=>{
  assert.match(home,/<h1>Plan Your Year<\/h1>/);
  assert.match(home,/<h2>Your Planning Path<\/h2>/);
  assert.match(panel,/>Your Planning Path<\/button>/);
  assert.match(shell,/label: "Plan Your Year"/);
  assert.match(home,/a\.tip&&<PlanningReminder text=\{a\.tip\}[^>]*\/>/);
  assert.match(home,/area\.tip&&<PlanningReminder text=\{area\.tip\}[^>]*\/>/);
  assert.doesNotMatch(home,/Saving checklist…/);
});


test("Both Companion surfaces use curated topics",()=>{const content=read("app/components/companion-content.ts");const library=read("app/components/CompanionLibrary.tsx");assert.match(page,/<CompanionTopic id=/);assert.match(panel,/<CompanionTopic compact id=/);assert.match(provider,/\.\.\.topicSections/);assert.match(library,/Search Companion guidance/);assert.match(home,/Explore with your Companion/);for(const id of ["people","courses","schedule","books","lessons","supplies","space","reflect","support"])assert.ok(content.includes('id:"'+id+'"'));});


test("Checklist state is owned by member shell rather than portable panel mounts",()=>{
  const hook=read("app/components/useOverviewChecklist.ts");
  assert.match(shell,/<OverviewChecklistProvider>/);
  assert.match(hook,/function OverviewChecklistProvider/);
  assert.match(hook,/useContext\(OverviewChecklistContext\)/);
  assert.match(hook,/cloud\.confirmedSinceLoad/);
  assert.match(hook,/loaded\.current&&!isOverview/);
  assert.match(hook,/base!==null/);
});


test("Companion home uses question-led cards and a responsive resource column",()=>{
 const library=read("app/components/CompanionLibrary.tsx");
 assert.match(library,/<strong>\{t.question\}<\/strong>/);
 assert.match(library,/Growing in understanding/);
 assert.match(library,/Make room for reflection/);
 assert.match(library,/topic\/support/);
 assert.match(css,/@container companion-home \(min-width:920px\)/);
 assert.match(panel,/<CompanionLibrary compact suggested=/);
});


test("Course topic integrates priorities and takes guidance into the planning tool",()=>{
 const library=read("app/components/CompanionLibrary.tsx");
 assert.match(library,/<CompanionPriorities compact=\{compact\} integrated\/>/);
 assert.match(guide,/pc-priority-stack/);
 assert.match(library,/desk\.setCourseMode\("browse"\)/);
 assert.match(library,/companion\.openGuide\(`topic\/\$\{id\}\`\)/);
 assert.match(library,/View Your Planning Path/);
 assert.match(panel,/setPathArea\(area\);setMode\("overview"\)/);
 assert.match(home,/initialArea\?\?overviewAreaByPath/);
});


test("Companion reuses navigation icons and keeps scheduling guidance in one layer",()=>{
 const library=read("app/components/CompanionLibrary.tsx");
 assert.match(library,/courses:"courses",schedule:"schedule",books:"books"/);
 assert.match(library,/supplies:"supplies"/);
 assert.match(library,/brand\/navigation\//);
 assert.match(library,/<strong>My Plan<\/strong>/);
 assert.match(library,/<strong>Think Tank<\/strong>/);
 assert.doesNotMatch(library,/From choices to a workable rhythm/);
 assert.match(page,/<CompanionTopic id="schedule"\/>/);
 assert.match(panel,/<CompanionTopic compact id="schedule"/);
});


test("Topic resources share one responsive reading layout across full and portable Companion",()=>{
 const library=read("app/components/CompanionLibrary.tsx");
 assert.match(library,/pc-topic-resource-rail/);
 assert.match(library,/pc-topic-reading/);
 assert.match(library,/pc-topic-layout/);
 assert.match(css,/\.pc-topic-layout\.is-full \{ grid-template-columns:minmax\(0,2\.1fr\)/);
 assert.match(css,/\.pc-topic-layout\.is-compact/);
});


test("Member support links are shared and available from relevant planning surfaces",()=>{
 const content=read("app/components/companion-content.ts");
 const library=read("app/components/CompanionLibrary.tsx");
 for(const title of ["Email us","Thriving Community","Office Hours","Alveary Weekly","FAQ"]) assert.ok(content.includes('resource("'+title+'"'));
 assert.match(library,/supportLinks\.slice\(0,2\)/);
 assert.match(library,/id==="support"&&<MemberSupportLinks\/>/);
 assert.match(home,/supportLinks\.slice\(0,2\)/);
 assert.match(home,/companion\.chooseSection\("topic\/support"\)/);
});

test("Scheduling dashboard is the member-only Schedule entry; primary planning action opens dashboard and checklist steps resume builder",()=>{
 const dashboard=read("app/scheduling/dashboard/page.tsx");
 const dashboardCss=read("app/scheduling/dashboard/dashboard.css");
 const builder=read("app/scheduling/page.tsx");
 assert.match(shell,/href: "\/scheduling\/dashboard", label: "Schedule"/);
 assert.match(shell,/memberOnlyPaths = new Set\(\[[^\n]*"\/scheduling\/dashboard"/);
 assert.match(shell,/currentPath === "\/scheduling\/dashboard" \? "\/scheduling" : currentPath/);
 assert.match(shell,/navigationPath = \(activePath === "\/scheduling" \|\| activePath === "\/scheduling\/samples"\) \? "\/scheduling\/dashboard" : activePath/);
 assert.match(shell,/const active = navigationPath === item.href/);
 assert.match(shell,/<Link href="\/scheduling\/dashboard">Schedule<\/Link>/);
 assert.match(home,/tools:\["\/scheduling\/dashboard","\/year-at-a-glance"\]/);
 assert.match(home,/"\/scheduling\/dashboard":"Open Schedule Builder"/);
 assert.match(home,/"schedule:draft":\{href:"\/scheduling",label:"Schedule Builder"\}, "schedule:combine":\{href:"\/scheduling",label:"Schedule Builder"\}/);
 assert.match(builder,/<h1>Schedule Builder<\/h1>/);
 assert.match(dashboard,/<Link className="sd-primary-link" href="\/scheduling">Open Schedule Builder/);
 for(const title of ["School Year Calendar","Sample Schedules","My Trackers","Saved Schedules"]) assert.ok(dashboard.includes('title:"'+title+'"'));
 assert.match(dashboard,/tools\.map[\s\S]*?<span className="sd-coming-soon">Coming soon<\/span>/);
 assert.match(dashboard,/title:"Time",views:"Timetable \/ Blocks"[^\n]*href:"\/scheduling\?style=time"/);
 assert.match(builder,/disabled=\{option.value==="Blocks"&&!blocksAvailable\}/);
 assert.match(builder,/blocksAvailable=\{saved.familyBlocks\}/);
 assert.match(dashboard,/<article className="sd-style" key=\{title\}>\{content\}<span className="sd-coming-soon">Coming soon<\/span>/);
 for(const style of ["grid","checklist","loops"]) assert.ok(dashboard.includes('href:"/scheduling?style='+style+'"'));
 assert.match(dashboard,/<Link className="sd-style sd-style-link" key=\{title\} href=\{href\}/);
 assert.match(builder,/entryParams=useSearchParams\(\),requestedStyle=entryParams.get\("style"\),requestedView=entryParams.get\("view"\)/);
 assert.match(builder,/scheduleEntryPreferences\(requestedStyle,savedPreferences,requestedView\)/);
 assert.match(builder,/useState<View>\(initialPreferences.view==="Blocks"&&!blocksAvailable\?"Timetable":initialPreferences.view\)/);
 assert.match(builder,/loaded.key!==key\)return <ScheduleLoading\/>/);
 assert.match(builder,/writeSchedulePreferences\(window.localStorage,preferenceKey/);
 assert.match(builder,/window\.history\.replaceState\(null,"",cleaned\)/);
 assert.match(builder,/\{view,lastGridView,lastChecklistView,lastTimeView,loopOrientation/);
 assert.match(builder,/<Suspense fallback=/);
 assert.match(dashboard,/brand\/navigation\/schedule\.svg/);
 assert.match(dashboard,/icon:Files/);
 assert.match(dashboard,/className="sd-heading"/);
 assert.match(dashboardCss,/font-size:clamp\(38px,3vw,47px\)/);
 assert.match(dashboardCss,/@container scheduling-dashboard \(max-width:570px\)/);
});

test("Scheduling display preferences resume exact variants; explicit dashboard style links take priority",()=>{
 const stored=normalizeSchedulePreferences({view:"Term Agenda",lastGridView:"Daily",lastChecklistView:"Term Agenda",lastTimeView:"Blocks",loopOrientation:"Loop",desk:false,periodFilter:"Afternoon",dailyDensity:"expanded",cardDetails:{guidance:false,arrangement:true},checklistDayColors:{Monday:"#596e5e"},showCompleted:true,showConflicts:false});
 assert.equal(scheduleEntryPreferences(null,stored),stored);
 assert.equal(scheduleEntryPreferences("unknown",stored),stored);
 assert.equal(scheduleEntryPreferences("grid",stored).view,"Daily");
 assert.equal(scheduleEntryPreferences("checklist",stored).view,"Term Agenda");
 assert.equal(scheduleEntryPreferences("loops",stored).loopOrientation,"Loop");
 assert.equal(scheduleEntryPreferences("time",stored).view,"Blocks");
 assert.equal(scheduleEntryPreferences("time",stored,"timetable").view,"Timetable");
 assert.equal(scheduleEntryPreferences("grid",stored,"weekly-checklist").lastChecklistView,"Weekly Planner");
 assert.equal(stored.view,"Term Agenda");
 assert.equal(stored.loopOrientation,"Loop");
 assert.equal(scheduleEntryPreferences("grid",stored).desk,false);
 assert.equal(scheduleEntryPreferences(null,normalizeSchedulePreferences({view:"Loop",loopOrientation:"Loop"})).loopOrientation,"Loop");
});
test("Schedule style entry is consumed without removing other URL parameters or the fragment",()=>{
 assert.equal(consumeScheduleEntryStyle("https://example.com/scheduling?style=time&year=2027#day"),"/scheduling?year=2027#day");
 assert.equal(consumeScheduleEntryStyle("https://example.com/scheduling?style=grid"),"/scheduling");
 assert.equal(consumeScheduleEntryStyle("https://example.com/scheduling?view=term-checklist&year=2027#day"),"/scheduling?year=2027#day");
 assert.equal(consumeScheduleEntryStyle("https://example.com/scheduling?style=grid&view=loops&year=2027"),"/scheduling?year=2027");
 assert.equal(consumeScheduleEntryStyle("https://example.com/scheduling?style=unknown"),null);
 assert.equal(consumeScheduleEntryStyle("https://example.com/scheduling"),null);
 assert.equal(normalizeSchedulePreferences({view:"Blocks"}).lastTimeView,"Blocks");
 const latest=normalizeSchedulePreferences({view:"Loop",lastTimeView:"Blocks",loopOrientation:"Loop"});
 assert.equal(scheduleEntryPreferences(null,latest).view,"Loop");
 assert.equal(scheduleEntryPreferences("time",latest).view,"Blocks");
});
test("Scheduling preferences isolate users and years, validate and tolerate storage failures",()=>{
 const records=new Map();
 const storage={getItem:key=>records.get(key)??null,setItem:(key,value)=>records.set(key,value)};
 const a=schedulingPreferenceKey("member-a"),b=schedulingPreferenceKey("member-b"),next=schedulingPreferenceKey("member-a","2028-29");
 assert.equal(schedulingPreferenceKey(null),null);
 const pref=normalizeSchedulePreferences({view:"Daily",desk:false,periodFilter:"Morning",checklistDayColors:{Monday:"#596e5e",Tuesday:"bad",fake:"#596e5e"}});
 assert.ok(writeSchedulePreferences(storage,a,pref));
 assert.deepEqual(readSchedulePreferences(storage,a),pref);
 assert.equal(readSchedulePreferences(storage,b).view,"Weekly");
 assert.equal(readSchedulePreferences(storage,next).view,"Weekly");
 assert.deepEqual(pref.checklistDayColors,{Monday:"#596e5e"});
 assert.equal(writeSchedulePreferences(storage,null,pref),false);
 records.set(a,"not json");
 assert.equal(readSchedulePreferences(storage,a).view,"Weekly");
 const blocked={getItem(){throw Error("blocked")},setItem(){throw Error("blocked")}};
 assert.equal(readSchedulePreferences(blocked,a).view,"Weekly");
 assert.equal(writeSchedulePreferences(blocked,a,pref),false);
 assert.deepEqual(normalizeSchedulePreferences({view:"invalid",desk:"false",periodFilter:"invalid",cardDetails:null}),normalizeSchedulePreferences(null));
});
