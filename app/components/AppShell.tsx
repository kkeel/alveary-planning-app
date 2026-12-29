"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { requestOverview } from "./overview-preferences-client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AlvearyMark, ConnectingScreen } from "./ConnectingScreen";
import {CurriculumProvider} from "./CurriculumProvider";
import {MemberResourceProvider} from "../books/MemberResourceProvider";
import AuthStatusBar from "./AuthStatusBar";
import AppSaveStatus from "./AppSaveStatus";
import { PlannerAuthProvider, usePlannerAuth } from "./PlannerAuthProvider";
import PlanningDesk from "./PlanningDesk";
import PlanningCompanionPanel from "./PlanningCompanionPanel";
import { OverviewChecklistProvider } from "./useOverviewChecklist";
import { PlanningCompanionProvider, usePlanningCompanion } from "./PlanningCompanionContext";
import { CustomBookEditorProvider } from "../books/CustomBookEditor";
import { CustomCourseEditorProvider } from "./CustomCourseEditor";
import { PlanningDeskProvider, usePlanningDesk } from "./PlanningDeskContext";
import { DemoPlanProvider, useDemoPlan } from "./DemoPlanContext";
import {
  ArrowLeft, ChevronRight, Compass, Menu,
  PanelLeftClose, PanelLeftOpen, Search, X,
} from "lucide-react";

type NavItem = {
  href: string;
  label: string;
  icon: string;
};

const navigation: NavItem[] = [
  { href: "/", label: "Plan Your Year", icon: "planning" },
  { href: "/students", label: "Students", icon: "students" },
  { href: "/courses", label: "Courses", icon: "courses" },
  { href: "/scheduling/dashboard", label: "Schedule", icon: "schedule" },
  { href: "/books", label: "Books", icon: "books" },
  { href: "/lesson-plans", label: "Lesson plans", icon: "lesson-plans" },
  { href: "/supplies", label: "Supplies", icon: "supplies" },
  { href: "/exams", label: "Exams", icon: "exams" },
];

// The Companion is the dedicated shortcut above ordinary page navigation.
const companionItem: NavItem = { href: "/companion", label: "Planning Companion", icon: "planning" };

const memberOnlyPaths = new Set(["/companion", "/library", "/students", "/scheduling", "/scheduling/dashboard", "/scheduling/samples", "/lesson-plans", "/exams", "/year-at-a-glance"]);

const planningItems: NavItem[] = [
  { href: "/year-at-a-glance", label: "Year at a glance", icon: "year-at-a-glance" },
  { href: "/library", label: "My Library", icon: "library" },
];

// The development return link targets the provided Webflow testing dashboard.
// It can be replaced with the production URL when that dashboard is ready.
const alvearyReturnUrl = process.env.NEXT_PUBLIC_ALVEARY_DASHBOARD_URL || "https://alveary.org/alveary-2027-2028/dashboard-test";
const alvearyReturnLabel = "Member dashboard";
const assetsBase = process.env.NEXT_PUBLIC_BASE_PATH || "";
const iconUrl = (name: string) => `${assetsBase}/brand/navigation/${name}.svg`;

function AppShellInner({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const currentPath = pathname.replace(/\/$/, "") || "/";
  // The old /planning URL is a compatibility alias for the new home page.
  // Keep existing builder links and persisted overview destinations compatible.
  // Both scheduling routes share one member-only navigation section.
  const activePath = currentPath === "/planning" ? "/" : currentPath === "/scheduling/dashboard" ? "/scheduling" : currentPath;
  const navigationPath = (activePath === "/scheduling" || activePath === "/scheduling/samples") ? "/scheduling/dashboard" : activePath;
  const current = [...navigation, ...planningItems, companionItem].find((item) => item.href === navigationPath);
  const isTutorial = activePath.startsWith("/tutorials/");
  const overviewSection: Record<string,string> = {"/students":"getting-started","/courses":"courses","/books":"books","/library":"books","/scheduling":"schedule","/year-at-a-glance":"schedule","/lesson-plans":"lessons","/supplies":"supplies"};
  const currentName = isTutorial ? "Tutorial" : current?.label ?? "Planning";
  const [collapsed, setCollapsed] = useState(true); // Start with the slim icon rail; members can expand it any time.
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [searchActive, setSearchActive] = useState(false);
  const { courseMode, bookMode, courseSearch, setCourseSearch, bookSearch, setBookSearch, ready: deskReady } = usePlanningDesk();
  const { status, authenticated, userId, getAccessToken } = usePlannerAuth();
  const cloud = useDemoPlan();
  useEffect(() => {
    if (status !== "signed-in" || !userId || !cloud.confirmedSinceLoad || !["/students","/courses","/books","/library","/scheduling","/lesson-plans","/supplies","/exams","/year-at-a-glance"].includes(activePath)) return;
    try { localStorage.setItem("alveary:overview:last:2027-28:" + userId, activePath); } catch { /* browser storage unavailable */ }
    void requestOverview(getAccessToken,"set_page",undefined,activePath).catch(()=>{ /* local resume remains available if cloud is temporarily unavailable */ });
  }, [status, userId, activePath, cloud.confirmedSinceLoad, getAccessToken]);
  const contextualCourseSearch = activePath === "/courses" && (courseMode !== "plan" || status !== "signed-in");
  const contextualBookSearch = activePath === "/books" && (bookMode !== "plan" || status !== "signed-in");
  const contextualSearch = contextualCourseSearch || contextualBookSearch;
  const searchLabel = contextualCourseSearch ? "Search Course List" : contextualBookSearch ? "Search Book List" : "Find a planning page";
  const { ready: companionReady, chooseSection } = usePlanningCompanion();
  
  const signedIn = status === "signed-in";
  // Catalog pages must be viewable immediately without asking visitors to
  // establish membership. Existing member sessions still verify in the
  // background before we reveal any private planning controls.
  const publicCatalog = activePath === "/courses" || activePath === "/books";
  const checking = (status === "checking" && (!publicCatalog || authenticated)) ||
    (signedIn && (!deskReady || !companionReady || (!cloud.ready && !cloud.error)));
  const showDesk = signedIn && cloud.ready && ((activePath === "/books" && bookMode === "browse") ||
    (activePath === "/courses" && courseMode === "browse"));
  const showCompanionRail = showDesk;

  const allRoutes = [...navigation, ...planningItems, companionItem]
    .filter(item => signedIn || !memberOnlyPaths.has(item.href));
  const matches = search.trim()
    ? allRoutes.filter((item) => item.label.toLowerCase().includes(search.trim().toLowerCase()))
    : [];

  function renderItem(item: NavItem) {
    const active = navigationPath === item.href;
    return (
      <Link
        href={item.href}
        key={item.href}
        className={`side-link ${active ? "is-active" : ""}`}
        aria-current={active ? (currentPath === "/scheduling" ? "location" : "page") : undefined}
        title={collapsed ? item.label : undefined}
        onClick={() => setMobileOpen(false)}
      >
        <img className="side-icon" src={iconUrl(item.icon)} alt="" aria-hidden="true" width="19" height="19" />
        <span className="side-link-label">{item.label}</span>
        {!collapsed && <ChevronRight className="side-chevron" size={14} aria-hidden="true" />}
      </Link>
    );
  }

  function goToFirstSearchResult() {
    if (!matches[0]) return;
    router.push(matches[0].href);
    setSearch("");
    setSearchActive(false);
  }

  // Public catalogs stay accessible to ordinary visitors. Once a member session
  // is recognized, show a stable loading surface until its private plan is ready.
  if (checking) {
    return <ConnectingScreen
      title={signedIn ? "Loading your planner" : "Connecting to Alveary"}
      message={signedIn ? "Getting your plan ready." : "Checking your school-year planning access."}
    />;
  }

  return (
    <div className={`alveary-shell ${collapsed ? "is-collapsed" : ""} ${mobileOpen ? "mobile-open" : ""}`}>
      <aside className="alveary-sidebar" aria-label="Alveary navigation">
        <div className="sidebar-brand-row">
          <a
            className="alveary-brand"
            href={alvearyReturnUrl}
            aria-label="Alveary — return to the member dashboard"
          >
            <AlvearyMark />
            <span className="alveary-wordmark">Alveary</span>
          </a>
          <button
            className="collapse-control"
            type="button"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
            title={collapsed ? "Expand navigation" : "Collapse navigation"}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>

        {signedIn && <div className="sidebar-prep-wrap">
          <Link className={"sidebar-prep" + (activePath === "/companion" ? " is-active" : "")}
            href="/companion" aria-current={activePath === "/companion" ? "page" : undefined}
            title="Planning Companion"
            onClick={() => { chooseSection("welcome"); setMobileOpen(false); }}>
            <Compass size={17} strokeWidth={1.6} aria-hidden="true" />
            <span>Planning Companion</span>
            {!collapsed && <ChevronRight size={15} aria-hidden="true" />}
          </Link>
        </div>}

        <nav className="side-nav" aria-label="Planning pages">
          {navigation.filter(item => signedIn || !memberOnlyPaths.has(item.href)).map(renderItem)}
          {signedIn && <>
            <div className="side-divider" />
            <p className="side-group-heading">Other Tools</p>
            {planningItems.map(renderItem)}
          </>}
        </nav>

        <div className="sidebar-bottom">
          <a className="sidebar-return" href={alvearyReturnUrl}>
            <ArrowLeft size={17} aria-hidden="true" />
            <span>Return to {alvearyReturnLabel}</span>
          </a>
          <div className="sidebar-preview">
            <span className="preview-dot" aria-hidden="true" />
            <span>2027–28 development preview</span>
          </div>
        </div>
      </aside>

      <div className="shell-workspace">
        <header className="shell-topbar">
          <div className="shell-breadcrumbs">
            <button
              className="mobile-menu-toggle"
              type="button"
              onClick={() => setMobileOpen((value) => !value)}
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
            <a href={alvearyReturnUrl} className="breadcrumb-alveary" title="Return to member dashboard">Alveary</a>
            <ChevronRight size={13} aria-hidden="true" />
            <Link href="/">Planning</Link>
            <ChevronRight size={13} aria-hidden="true" />
            {(currentPath === "/scheduling" || currentPath === "/scheduling/samples") ? <>
              <Link href="/scheduling/dashboard">Schedule</Link>
              <ChevronRight size={13} aria-hidden="true" />
              <strong>{currentPath === "/scheduling/samples" ? "Sample Schedules" : "Builder"}</strong>
            </> : <strong>{currentName}</strong>}
          </div>

          <div className="shell-top-actions">
            {signedIn && overviewSection[activePath] && <Link className="topbar-return" href={"/#po-area-"+overviewSection[activePath]} title="Return to this planning area"><ArrowLeft size={15} aria-hidden="true"/> Plan Your Year</Link>}
            <AppSaveStatus />
            <form
              className="page-search"
              role="search"
              aria-label={searchLabel}
              onSubmit={(event) => {
                event.preventDefault();
                if (!contextualSearch) goToFirstSearchResult();
              }}
            >
              <label className="sr-only" htmlFor="page-search-input">{searchLabel}</label>
              <input
                id="page-search-input"
                type="search"
                placeholder={searchLabel}
                value={contextualCourseSearch ? courseSearch : contextualBookSearch ? bookSearch : search}
                onChange={(event) => contextualCourseSearch ? setCourseSearch(event.target.value) : contextualBookSearch ? setBookSearch(event.target.value) : setSearch(event.target.value)}
                onFocus={() => setSearchActive(true)}
                onBlur={() => setTimeout(() => setSearchActive(false), 150)}
                autoComplete="off"
              />
              {contextualCourseSearch && courseSearch && <button type="button" aria-label="Clear course search" title="Clear course search" onClick={()=>setCourseSearch("")}><X size={14}/></button>}
              {contextualBookSearch && bookSearch && <button type="button" aria-label="Clear book search" title="Clear book search" onClick={()=>setBookSearch("")}><X size={14}/></button>}
              <button type="submit" aria-label={contextualCourseSearch ? "Search courses" : contextualBookSearch ? "Search books" : "Go to first matching page"}>
                <Search size={17} aria-hidden="true" />
              </button>
              {!contextualSearch && searchActive && search.trim() && (
                <div className="page-search-results">
                  {matches.length ? matches.map((item) => (
                    <Link
                      href={item.href}
                      key={item.href}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        setSearch("");
                        setSearchActive(false);
                      }}
                    >
                      {item.label}
                    </Link>
                  )) : <p>No matching planning pages</p>}
                </div>
              )}
            </form>
            <a
              className="topbar-return topbar-return-icon"
              href={alvearyReturnUrl}
              title="Return to Alveary member dashboard"
              aria-label="Return to Alveary member dashboard"
            >
              <img src={iconUrl("dashboard")} width={21} height={21} alt="" aria-hidden="true" />
            </a>
          </div>
        </header>

        {(!publicCatalog || status === "public") && <AuthStatusBar />}

        <div className={"shell-page-layout" + (showDesk ? " has-planning-desk" : "") +
          (showCompanionRail ? " has-companion-rail" : "")}>
          <main className="shell-main" id="main-content">
            {signedIn && !cloud.ready && cloud.error ? <div className="notice" role="alert"><p>{cloud.error}</p><button type="button" onClick={()=>void cloud.refresh()}>Try again</button></div> : (memberOnlyPaths.has(activePath) || isTutorial) && !signedIn ? <div className="notice" role="status">
              {checking ? "Checking your Alveary sign-in…" :
                "This planning page is for signed-in Alveary members. Sign in to see the development preview. Public Courses, Books and Supplies remain available."}
            </div> : children}
          </main>
          {showCompanionRail ? <div className="shell-planning-rail">
            <PlanningCompanionPanel />
            <PlanningDesk />
          </div> : showDesk && <PlanningDesk />}
        </div>
        <footer className="shell-footer">
          Alveary Planning · Development preview · Not the live member planner
        </footer>
      </div>
    </div>
  );
}

function SessionPlanningShell({ children }: { children: ReactNode }) {
  const { userId } = usePlannerAuth();
  const pathname = usePathname();
  // The handoff proof must not remount when its synthetic auth user changes.
  // It never opens Demo data, so it also does not need planning providers.
  if (pathname.replace(/\/$/, "") === "/auth-handoff") return <>{children}</>;
  // Drafts are still browser-local and are intentionally *not* copied between
  // different account identities on the same device.
  return <CurriculumProvider><DemoPlanProvider key={userId ?? "public"}>
    <PlanningDeskProvider key={userId ?? "public"} storageScope={userId ?? "public"}>
      <PlanningCompanionProvider key={userId ?? "public"} storageScope={userId ?? "public"}>
        <OverviewChecklistProvider><CustomCourseEditorProvider><CustomBookEditorProvider><AppShellInner>{children}</AppShellInner></CustomBookEditorProvider></CustomCourseEditorProvider></OverviewChecklistProvider>
      </PlanningCompanionProvider>
    </PlanningDeskProvider>
  </DemoPlanProvider></CurriculumProvider>;
}

export default function AppShell({ children }: { children: ReactNode }) {
  return <PlannerAuthProvider><MemberResourceProvider><SessionPlanningShell>{children}</SessionPlanningShell></MemberResourceProvider></PlannerAuthProvider>;
}
