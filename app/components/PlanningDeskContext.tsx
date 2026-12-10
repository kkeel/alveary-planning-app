"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import {emptyBookFilters,normalizeBookFilters,type BookPersonalFilters} from "../books/book-personal-filters.mjs";
import {normalizeBookTerm,type BookTerm} from "../books/book-term-filter.mjs";
import type { CountryFilter } from "../courses/country-filter.mjs";
import type { DetailMode as CourseDetailMode } from "./DetailViewSwitch";
import { useDemoPlan } from "./DemoPlanContext";

type DetailMode = CourseDetailMode;
export type BookDisplayField = "preparation" | "connections" | "terms" | "costs";
const bookDisplayFields:BookDisplayField[]=["preparation","connections","terms","costs"];
function normalizeBookDisplay(value:unknown):BookDisplayField[]{return Array.isArray(value)?bookDisplayFields.filter(field=>value.includes(field)):["preparation"];}
export type FullBookColumn = "terms" | "courses" | "students" | "preparation" | "costs";
const fullBookColumns:FullBookColumn[]=["terms","courses","students","preparation","costs"];
const defaultFullBookColumns:FullBookColumn[]=["terms","students","preparation","costs"];
type BookFocus = "books" | "preparation" | "budget";
type BookFocusDisplays = Record<BookFocus,BookDisplayField[]>;
const initialBookDisplays:BookFocusDisplays={books:["connections"],preparation:["preparation"],budget:["preparation","terms","costs"]};
function normalizeBookFocusDisplays(input:unknown,legacy:unknown):BookFocusDisplays{
 const saved=input&&typeof input==="object"?input as Partial<BookFocusDisplays>:{};
 return {books:Array.isArray(saved.books)?normalizeBookDisplay(saved.books):initialBookDisplays.books,
 preparation:Array.isArray(saved.preparation)?normalizeBookDisplay(saved.preparation):Array.isArray(legacy)?normalizeBookDisplay(legacy):initialBookDisplays.preparation,
 budget:Array.isArray(saved.budget)?normalizeBookDisplay(saved.budget):initialBookDisplays.budget};
}
type PlanningDeskState = {
  listDetails: CourseDetailMode;
  thinkDetails: DetailMode;
  planDetails: DetailMode;
  thinkTankIds: string[];
  // Parent course ID → child edition plan IDs excluded from that course only.
  excludedTopicIdsByCourse: Record<string, string[]>;
  subjectOrder: string[];
  orderedIdsBySubject: Record<string, string[]>;
  collapsedSubjects: string[];
  quiet: boolean;
  tab: "think" | "plan";
  // Distinguishes a member's deliberate tab choice from the old Think Tank fallback.
  tabExplicit: boolean;
  courseMode: "browse" | "plan";
  bookMode: "browse" | "plan";
  bookTab: BookFocus;
  bookTerm: BookTerm;
  bookListFilters: BookPersonalFilters;
  bookDeskFilters: BookPersonalFilters;
  bookScope: "all" | "school";
  bookOrganize: "course" | "book" | "student" | "preparation" | "status";
  bookDetails: DetailMode;
  bookDeskDetails: DetailMode;
  bookDisplay: BookDisplayField[];
  fullBookColumns:FullBookColumn[];
  bookFocusDisplays:BookFocusDisplays;
  bookOverviewCollapsed:Record<BookFocus,boolean>;
  grades: number[];
  country: CountryFilter;
  subjectFilter: string;
  courseSearch: string;
  bookSearch: string;
  notes: string;
};
type PlanningDeskContextValue = PlanningDeskState & {
  ready: boolean;
  bookPreparationFocus:{courseId:string;topicId:string|null;resourceId:string;revision:number}|null;
  focusBookPreparation:(courseId:string,topicId:string|null,resourceId:string)=>void;
  clearBookPreparationFocus:()=>void;
  setCourseMode: (mode: "browse" | "plan") => void;
  setBookMode: (mode: "browse" | "plan") => void;
  setBookTab: (tab: BookFocus) => void;
  setBookTerm: (term: BookTerm) => void;
  setBookListFilters:(filters:BookPersonalFilters)=>void;
  setBookDeskFilters:(filters:BookPersonalFilters)=>void;
  setBookScope: (scope: "all" | "school") => void;
  setBookOrganize: (organize: "course" | "book" | "student" | "preparation" | "status") => void;
  setBookDetails: (detail: DetailMode) => void;
  setBookDeskDetails: (detail: DetailMode) => void;
  toggleBookDisplay:(field:BookDisplayField)=>void;
  toggleFullBookColumn:(field:FullBookColumn)=>void;
  restoreFullBookColumns:()=>void;
  toggleBookOverview:()=>void;
  restoreBookDisplay:()=>void;
  setListDetails: (mode: CourseDetailMode) => void;
  setThinkDetails: (mode: DetailMode) => void;
  setPlanDetails: (mode: DetailMode) => void;
  setGrades: Dispatch<SetStateAction<number[]>>;
  setCountry: (country: CountryFilter) => void;
  setSubjectFilter: (subject: string) => void;
  setCourseSearch: (query: string) => void;
  setBookSearch: (query: string) => void;
  toggleIdea: (id: string) => void;
  removeIdea: (id: string) => void;
  toggleCourseTopic: (courseId: string, topicId: string, includedTopicIds: string[]) => void;
  restoreCourseTopics: (courseId: string) => void;
  setQuiet: (quiet: boolean) => void;
  setTab: (tab: "think" | "plan") => void;
  setNotes: (notes: string) => void;
  toggleSubject: (subject: string) => void;
  moveSubject: (subject: string, direction: -1 | 1, suggestedSubjects: string[]) => void;
  moveIdea: (subject: string, id: string, direction: -1 | 1, visibleIds: string[]) => void;
  resetSubjectOrder: () => void;
  resetIdeaOrder: (subject: string) => void;
};

const keyPrefix = "alveary:shared-planning-desk-preview:2027-28:";
const defaults: PlanningDeskState = {
  // Explore / List first opens with full curriculum descriptions and tips.
  // The planning workspaces keep their calmer Expanded topic-first defaults.
  listDetails: "detailed", thinkDetails: "topics", planDetails: "topics",
  thinkTankIds: [], excludedTopicIdsByCourse: {}, subjectOrder: [], orderedIdsBySubject: {},
  collapsedSubjects: [], quiet: false, tab: "plan", tabExplicit: false, courseMode: "browse", bookMode: "browse", bookTab: "preparation", bookTerm: "all", bookDetails: "detailed", bookDeskDetails: "topics", bookScope: "school", bookOrganize: "status",
  fullBookColumns:defaultFullBookColumns,
  bookDisplay:["preparation"],bookFocusDisplays:initialBookDisplays,bookOverviewCollapsed:{books:false,preparation:false,budget:false},
  bookListFilters:emptyBookFilters(),bookDeskFilters:emptyBookFilters(),
  grades: [], country: "all", subjectFilter: "", courseSearch: "", bookSearch: "", notes: "",
};
// Keep user-view preferences valid even if old or manually edited local storage is malformed.
function normalizeGrades(input: unknown): number[] {
  if (!Array.isArray(input)) return [];
  return [...new Set(input.filter((grade): grade is number =>
    typeof grade === "number" && Number.isInteger(grade) && grade >= 1 && grade <= 12
  ))].sort((a, b) => a - b);
}

function normalizeFilterText(input: unknown, maxLength: number): string {
  return typeof input === "string" && input.length <= maxLength ? input : "";
}

function normalizeExcludedTopics(input: unknown): Record<string, string[]> {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  const result: Record<string, string[]> = {};
  for (const [courseId, ids] of Object.entries(input)) {
    if (courseId === "__proto__" || courseId === "constructor" || courseId === "prototype") continue;
    if (!Array.isArray(ids)) continue;
    const validIds = [...new Set(ids.filter((id): id is string =>
      typeof id === "string" && id.length > 0))];
    if (validIds.length) result[courseId] = validIds;
  }
  return result;
}

const PlanningDeskContext = createContext<PlanningDeskContextValue | null>(null);

/** The preview stores personal ideas only on this browser. Do not treat this
 * as a household plan or allow it to unlock member-only data or actions. */
export function PlanningDeskProvider({ children, storageScope }: { children: ReactNode; storageScope: string }) {
  const cloud = useDemoPlan();
  const storageKey = keyPrefix + storageScope;
  const [value, setValue] = useState<PlanningDeskState>(defaults);
  const [bookPreparationFocus,setBookPreparationFocus]=useState<PlanningDeskContextValue["bookPreparationFocus"]>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      const raw = storageScope === "public" ? null : window.localStorage.getItem(storageKey);
      if (raw) {
        const saved = JSON.parse(raw) as Partial<PlanningDeskState>;
        setValue({
          // Older saved "expanded" showed every description: migrate it to
          // Detailed. The new Expanded (topics-only) persists as "topics".
          listDetails: saved.listDetails === "compact" ? "compact" :
            saved.listDetails === "topics" ? "topics" : "detailed",
          // Previously "expanded" meant one open course. Preserve the user\'s
          // preference as the new topics-only Expanded, while honoring compact.
          thinkDetails: saved.thinkDetails === "detailed" ? "detailed" :
            saved.thinkDetails === "compact" ? "compact" : "topics",
          planDetails: saved.planDetails === "detailed" ? "detailed" :
            saved.planDetails === "compact" ? "compact" : "topics",
          thinkTankIds: Array.isArray(saved.thinkTankIds) ? saved.thinkTankIds.filter((x): x is string => typeof x === "string") : [],
          excludedTopicIdsByCourse: normalizeExcludedTopics(saved.excludedTopicIdsByCourse),
          subjectOrder: Array.isArray(saved.subjectOrder) ? saved.subjectOrder.filter((x): x is string => typeof x === "string") : [],
          orderedIdsBySubject: saved.orderedIdsBySubject && typeof saved.orderedIdsBySubject === "object" ? saved.orderedIdsBySubject : {},
          collapsedSubjects: Array.isArray(saved.collapsedSubjects) ? saved.collapsedSubjects : [],
          quiet: saved.quiet === true,
          // Older stored "think" was also the automatic default, so it did
          // not necessarily indicate a member had chosen it. Migrate those
          // sessions to My Plan once, then respect every deliberate tab click.
          tab: saved.tabExplicit === true && saved.tab === "think" ? "think" : "plan",
          tabExplicit: saved.tabExplicit === true,
          // A prior explicit Planning selection wins. Existing Think Tank ideas
          // alone should not force a first-time member into full-page Planning.
          courseMode: saved.courseMode === "plan" ? "plan" : "browse",
          bookMode: saved.bookMode === "plan" ? "plan" : "browse",
          bookOverviewCollapsed:{books:saved.bookOverviewCollapsed?.books===true,preparation:saved.bookOverviewCollapsed?.preparation===true,budget:saved.bookOverviewCollapsed?.budget===true},
          fullBookColumns:Array.isArray(saved.fullBookColumns)?fullBookColumns.filter(field=>saved.fullBookColumns!.includes(field)):defaultFullBookColumns,
          bookFocusDisplays:normalizeBookFocusDisplays(saved.bookFocusDisplays,saved.bookDisplay),
          bookTab: saved.bookTab === "budget" ? "budget" : saved.bookTab === "books" && saved.bookFocusDisplays ? "books" : "preparation",
          bookDisplay:normalizeBookFocusDisplays(saved.bookFocusDisplays,saved.bookDisplay)[saved.bookTab === "budget" ? "budget" : saved.bookTab === "books" && saved.bookFocusDisplays ? "books" : "preparation"],
          bookTerm: normalizeBookTerm(saved.bookTerm),
          bookListFilters:normalizeBookFilters(saved.bookListFilters),bookDeskFilters:normalizeBookFilters(saved.bookDeskFilters),
          bookDetails: saved.bookDetails === "compact" ? "compact" : saved.bookDetails === "detailed" ? "detailed" : "topics",
          bookDeskDetails: saved.bookDeskDetails === "detailed" ? "detailed" : saved.bookDeskDetails === "compact" ? "compact" : "topics",
          bookScope: saved.bookScope === "all" ? "all" : "school",
          bookOrganize: saved.bookOrganize === "status" ? "status" : saved.bookOrganize === "preparation" ? "preparation" : saved.bookOrganize === "student" ? "student" : saved.bookOrganize === "book" ? "book" : saved.bookOrganize === "course" ? "course" : "status",
          grades: normalizeGrades(saved.grades),
          country: saved.country === "us" || saved.country === "canada" ? saved.country : "all",
          subjectFilter: normalizeFilterText(saved.subjectFilter, 100),
          courseSearch: normalizeFilterText(saved.courseSearch, 500),
          bookSearch: normalizeFilterText(saved.bookSearch, 500),
          notes: typeof saved.notes === "string" ? saved.notes : "",
        });
      }
    } catch {
      // A corrupt local preview must not block publicly browsable pages.
    }
    setReady(true);
  }, [storageKey, storageScope]);

  useEffect(() => {
    if (!ready || storageScope === "public") return;
    try { window.localStorage.setItem(storageKey, JSON.stringify(value)); }
    catch { /* storage is optional for a public-safe UI preview */ }
  }, [value, ready, storageKey, storageScope]);

  // The older local-only bookmark model is no longer the source of truth.
  // Never mirror cloud courses into thinkTankIds: a legacy cleanup path used
  // to mistake those IDs for stale bookmarks and DELETE real saved courses.
  // Clear only browser-local bookmark/exclusion data, without sending any
  // planning mutations. The authenticated Demo plan remains untouched.
  useEffect(() => {
    if (!ready || storageScope === "public" || !cloud.ready) return;
    setValue(previous => {
      if (!previous.thinkTankIds.length &&
          !Object.keys(previous.excludedTopicIdsByCourse).length) return previous;
      return { ...previous, thinkTankIds: [], excludedTopicIdsByCourse: {} };
    });
  }, [ready, storageScope, cloud.ready]);

  // Keep this action stable across state updates so auth initialization never
  // re-runs merely because a member clicks List | Planning.
  const setCourseMode = useCallback((mode: "browse" | "plan") => {
    setValue(previous => previous.courseMode === mode ? previous : { ...previous, courseMode: mode });
  }, []);

  const api = useMemo<PlanningDeskContextValue>(() => ({
    ...value, ready, bookPreparationFocus,
    focusBookPreparation:(courseId,topicId,resourceId)=>{setBookPreparationFocus(old=>({courseId,topicId,resourceId,revision:(old?.revision??0)+1}));setValue(v=>({...v,quiet:false,bookTab:"preparation",bookDisplay:v.bookFocusDisplays.preparation}));},
    clearBookPreparationFocus:()=>setBookPreparationFocus(null),
    setCourseMode,
    setBookMode: mode => setValue(v => v.bookMode === mode ? v : {...v,bookMode:mode}),
    setBookTab: tab => setValue(v => v.bookTab === tab ? v : {...v,bookTab:tab,bookDisplay:v.bookFocusDisplays[tab]}),
    setBookListFilters: filters=>setValue(v=>({...v,bookListFilters:normalizeBookFilters(filters)})),
    setBookDeskFilters: filters=>{setBookPreparationFocus(null);setValue(v=>({...v,bookDeskFilters:normalizeBookFilters(filters)}));},
    setBookTerm: term => {setBookPreparationFocus(null);setValue(v => v.bookTerm === term ? v : {...v,bookTerm:term});},
    setBookScope: scope => setValue(v => v.bookScope === scope ? v : {...v,bookScope:scope}),
    setBookOrganize: organize => {setBookPreparationFocus(null);setValue(v => v.bookOrganize === organize ? v : {...v,bookOrganize:organize});},
    setBookDetails: detail => setValue(v => v.bookDetails === detail ? v : {...v,bookDetails:detail}),
    toggleBookOverview:()=>setValue(v=>({...v,bookOverviewCollapsed:{...v.bookOverviewCollapsed,[v.bookTab]:!v.bookOverviewCollapsed[v.bookTab]}})),
    restoreBookDisplay:()=>setValue(v=>({...v,bookDisplay:initialBookDisplays[v.bookTab],bookFocusDisplays:{...v.bookFocusDisplays,[v.bookTab]:initialBookDisplays[v.bookTab]}})),
    toggleFullBookColumn:field=>setValue(v=>({...v,fullBookColumns:v.fullBookColumns.includes(field)?v.fullBookColumns.filter(x=>x!==field):[...v.fullBookColumns,field]})),
    restoreFullBookColumns:()=>setValue(v=>({...v,fullBookColumns:defaultFullBookColumns})),
    toggleBookDisplay:field=>setValue(v=>{const next=v.bookDisplay.includes(field)?v.bookDisplay.filter(x=>x!==field):[...v.bookDisplay,field];return {...v,bookDisplay:next,bookFocusDisplays:{...v.bookFocusDisplays,[v.bookTab]:next}};}),
    setBookDeskDetails: detail => setValue(v => v.bookDeskDetails === detail ? v : {...v,bookDeskDetails:detail}),
    setListDetails: mode => setValue(v => v.listDetails === mode ? v : {...v,listDetails:mode}),
    setThinkDetails: mode => setValue(v => v.thinkDetails === mode ? v : {...v,thinkDetails:mode}),
    setPlanDetails: mode => setValue(v => v.planDetails === mode ? v : {...v,planDetails:mode}),
    setGrades: next => setValue(v => ({
      ...v, grades: normalizeGrades(typeof next === "function" ? next(v.grades) : next),
    })),
    setCountry: country => setValue(v => v.country === country ? v : { ...v, country }),
    setSubjectFilter: subject => setValue(v => v.subjectFilter === subject ? v :
      { ...v, subjectFilter: normalizeFilterText(subject, 100) }),
    setBookSearch: query => setValue(v => v.bookSearch === query ? v : {...v,bookSearch:normalizeFilterText(query,500)}),
    setCourseSearch: query => setValue(v => v.courseSearch === query ? v :
      { ...v, courseSearch: normalizeFilterText(query, 500) }),
    toggleIdea: id => {
      const exists = value.thinkTankIds.includes(id);
      const saved = cloud.courses.find(c => c.courseId === id);
      if (exists && saved?.stage === "planned" &&
          !window.confirm("Remove this course from My Plan and its student topic assignments? This cannot be undone.")) {
        return;
      }
      if (cloud.ready) {
        if (exists && cloud.courses.some(c => c.courseId === id)) cloud.removeChoice(id);
        else if (!exists) cloud.addChoice(id);
      }
      setValue(v => {
      const bookmarked = v.thinkTankIds.includes(id);
      const exclusions = { ...v.excludedTopicIdsByCourse };
      // Removing a course clears only that course's draft customization.
      // Re-saving it once again starts with all published topics included.
      if (bookmarked) delete exclusions[id];
      return {
        ...v,
        thinkTankIds: bookmarked ? v.thinkTankIds.filter(x => x !== id) : [...v.thinkTankIds, id],
        excludedTopicIdsByCourse: exclusions,
      };
      });
    },
    removeIdea: id => {
      if (cloud.ready && cloud.courses.some(c => c.courseId === id)) cloud.removeChoice(id);
      setValue(v => {
      const exclusions = { ...v.excludedTopicIdsByCourse };
      delete exclusions[id];
      return { ...v, thinkTankIds: v.thinkTankIds.filter(x => x !== id),
        excludedTopicIdsByCourse: exclusions };
      });
    },
    toggleCourseTopic: (courseId, topicId, includedTopicIds) => {
      if (cloud.ready && cloud.courses.some(c => c.courseId === courseId)) {
        const nowExcluded = (value.excludedTopicIdsByCourse[courseId] ?? []).includes(topicId);
        cloud.setTopic(courseId, topicId, nowExcluded);
      }
      setValue(v => {
      // Only change connected topic editions for an actually saved parent.
      if (!v.thinkTankIds.includes(courseId) || !includedTopicIds.includes(topicId)) return v;
      const current = v.excludedTopicIdsByCourse[courseId] ?? [];
      const next = current.includes(topicId)
        ? current.filter(id => id !== topicId)
        : [...current, topicId];
      const exclusions = { ...v.excludedTopicIdsByCourse };
      if (next.length) exclusions[courseId] = next;
      else delete exclusions[courseId];
      return { ...v, excludedTopicIdsByCourse: exclusions };
      });
    },
    restoreCourseTopics: courseId => {
      if (cloud.ready && cloud.courses.some(c => c.courseId === courseId)) {
        for (const topicId of value.excludedTopicIdsByCourse[courseId] ?? []) {
          cloud.setTopic(courseId, topicId, true);
        }
      }
      setValue(v => {
      if (!v.thinkTankIds.includes(courseId) || !v.excludedTopicIdsByCourse[courseId]) return v;
      const exclusions = { ...v.excludedTopicIdsByCourse };
      delete exclusions[courseId];
      return { ...v, excludedTopicIdsByCourse: exclusions };
      });
    },
    setQuiet: quiet => setValue(v => ({ ...v, quiet })),
    setTab: tab => setValue(v => v.tab === tab && v.tabExplicit ? v : {
      ...v, tab, tabExplicit: true,
    }),
    setNotes: notes => setValue(v => ({ ...v, notes })),
    toggleSubject: subject => setValue(v => ({
      ...v,
      collapsedSubjects: v.collapsedSubjects.includes(subject)
        ? v.collapsedSubjects.filter(x => x !== subject)
        : [...v.collapsedSubjects, subject],
    })),
    moveSubject: (subject, direction, suggestedSubjects) => setValue(v => {
      // First customization respects the suggested order, not recently-added order.
      const normalized = v.subjectOrder.length
        ? [...v.subjectOrder.filter(x=>suggestedSubjects.includes(x)), ...suggestedSubjects.filter(x=>!v.subjectOrder.includes(x))]
        : [...suggestedSubjects];
      const index = normalized.indexOf(subject), next = index + direction;
      if (!normalized.includes(subject) || next < 0 || next >= normalized.length) return v;
      [normalized[index], normalized[next]] = [normalized[next], normalized[index]];
      return { ...v, subjectOrder: normalized };
    }),
    moveIdea: (subject, id, direction, visibleIds) => setValue(v => {
      const previous = v.orderedIdsBySubject[subject] ?? [];
      const order = previous.length
        ? [...previous.filter(x=>visibleIds.includes(x)), ...visibleIds.filter(x=>!previous.includes(x))]
        : [...visibleIds];
      const index = order.indexOf(id), next = index + direction;
      if (index < 0 || next < 0 || next >= order.length) return v;
      [order[index], order[next]] = [order[next], order[index]];
      return { ...v, orderedIdsBySubject: { ...v.orderedIdsBySubject, [subject]: order } };
    }),
    resetSubjectOrder: () => setValue(v => ({ ...v, subjectOrder: [] })),
    resetIdeaOrder: subject => setValue(v => {
      const ordered = { ...v.orderedIdsBySubject };
      delete ordered[subject];
      return { ...v, orderedIdsBySubject: ordered };
    }),
  }), [value, ready, cloud, setCourseMode,bookPreparationFocus]);

  return <PlanningDeskContext.Provider value={api}>{children}</PlanningDeskContext.Provider>;
}

export function usePlanningDesk(): PlanningDeskContextValue {
  const value = useContext(PlanningDeskContext);
  if (!value) throw new Error("PlanningDeskProvider is missing from AppShell");
  return value;
}
