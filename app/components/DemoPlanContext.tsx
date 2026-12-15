"use client";
import {previewSharedArrangementScope} from "./arrangement-inheritance.mjs";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import {applyPreparation,syncPreparationStatus,acquiredBookStatus,validPreparationSnapshot,type BookPreparation,type PreparationCommand} from "../books/book-preparation.mjs";
import type { BookDecisions,BookStatus } from "../books/book-decisions.mjs";
import { usePlannerAuth } from "./PlannerAuthProvider";
import { demoteIfNoAssignedTopics, isTopicAssigned } from "./topic-assignment.mjs";
import { nextCourseIdeaAll, isUnusedSavedCourse } from "../courses/list-row-status.mjs";
import {useCurriculum} from "./CurriculumProvider";
import {smartPreparationDefault} from "../books/book-smart-preparation.mjs";
import type {ResourceBook} from "../books/book-relationships.mjs";
import { readConfirmedPlan, writeConfirmedPlan, clearConfirmedPlans, canAcceptRefresh } from "./confirmed-plan-cache.mjs";
import { previewCustomCourse } from "./optimistic-custom-course.mjs";
import { validCustomSnapshot, customId } from "./custom-course-snapshot.mjs";
import { previewTopicsForCourse } from "../courses/optimistic-topics.mjs";

export type SavedTopic = {
  topicId:string; topicEditionId:string; included:boolean; order:number;
  ideaChoice:"inherit"|"on"|"off";
};
export type SavedOverride = { topicId: string; studentId: string; assigned: boolean };
export type SavedCourse = {
  courseId: string; stage: "idea" | "planned"; ideaAll:boolean;
  topics: SavedTopic[]; studentIds: string[]; overrides: SavedOverride[];
};
export type PlanningStudent = { id: string; displayName: string; gradeLevel: number | null };
export type PlanningGroup = { id: string; name: string; studentIds: string[] };
export type AssignmentPriority = {
  courseId: string; studentId: string; topicId: string | null;
  priority: "Core" | "High Interest" | "Additional" | "Not set";
};
export type SharedPriority = { courseId: string; topicId: string | null;
  priority: "Core" | "High Interest" | "Additional" | "Not set" };
export type AssignmentArrangement = {
  courseId: string; studentId: string; topicId: string | null;
  arrangement: "Combined" | "Separate" | "Later" | "Both";
};
export type SharedArrangement = {
  courseId: string; topicId: string | null; crossCourse?:boolean;
  arrangement: "Combined" | "Separate" | "Later";
};
export type StudentPreference = {
  courseId: string; studentId: string;
  priority: "Core" | "High Interest" | "Additional" | null;
  arrangement: "Combined" | "Separate" | "Both" | "Later";
};
export type PrivateCustomCourse = {
  id:string; title:string; subject:string; grades:number[];
  description:string|null; tips:string|null;
  schedules:{id:string;weekly:number|null;minutes:number|null;weeklyPlus:boolean;minutesPlus:boolean;period:string|null;teacher:string|null;gradeBand:string|null;note:string|null}[];
};
export type CustomCourseDraft = Omit<PrivateCustomCourse,"id"|"schedules"> & {
  schedules: (Omit<PrivateCustomCourse["schedules"][number],"id"> & {id?:string})[];
};
export type PrivateBookDefinition = {primarySubject?:string|null;id:string;title:string;author:string|null;isbn:string|null;notes:string|null;links?:{label:string;url:string}[]};
export type PrivateBookUse = {id:string;courseChoiceId:string;courseId:string;topicId:string|null;resourceId:string;terms:number[];replacesResourceId:string|null};
export type PrivatePurchaseLine = {resourceId:string;formatId:string;purpose:"school"|"library";estimate:number|null;financial:"spent"|"cart"|"remaining";term:number|null};
export type LibraryStatus = "owned"|"borrowed"|"wish";
export type PrivateBooksSnapshot = {resourceId:string|null;definitions:PrivateBookDefinition[];uses:PrivateBookUse[];library:string[];libraryStatuses?:{resourceId:string;status:LibraryStatus}[];courseChoices:{courseId:string;courseChoiceId:string}[];purchaseLines:PrivatePurchaseLine[]};
export type PrivateBookDraft = Omit<PrivateBookDefinition,"id"|"primarySubject">;
export type PrivateBookCommand =
  | {action:"create_custom_substitution";requestId:string;definition:PrivateBookDraft;courseChoiceId:string;topicId?:string|null;originalId:string}
  | {action:"create_connected_book";requestId:string;definition:PrivateBookDraft;courseChoiceId:string|null;topicId:string|null;terms:number[];library:boolean;libraryStatus?:LibraryStatus}
  | {action:"create_book";definition:PrivateBookDraft}
  | {action:"delete_custom_book";resourceId:string}
  | {action:"edit_book";resourceId:string;definition:PrivateBookDraft}
  | {action:"connect_book"|"disconnect_book";resourceId:string;courseChoiceId:string;topicId?:string|null;terms?:number[]}
  | {action:"library_add_book"|"library_remove_book";resourceId:string}
  | {action:"set_library_status";resourceId:string;status:LibraryStatus}
  | {action:"substitute_book";courseChoiceId:string;topicId?:string|null;originalId:string;replacementId:string}
  | {action:"undo_book_substitution";courseChoiceId:string;topicId?:string|null;originalId:string}
  | {action:"set_book_purchase_purpose";resourceId:string;formatId:string;purpose:"school"|"library"};
export type DemoPlanSnapshot = {
  schoolYear: "2027-28"; planKind: "demo";
  students: PlanningStudent[]; courses: SavedCourse[];
  customCourses?: PrivateCustomCourse[];
  studentGroups: PlanningGroup[]; studentPreferences: StudentPreference[];
  assignmentPriorities: AssignmentPriority[];
  sharedPriorities: SharedPriority[];
  assignmentArrangements: AssignmentArrangement[];
  sharedArrangements: SharedArrangement[];
  bookDecisions?: BookDecisions;
  bookPreparation?: BookPreparation[];
  privateBooks?: PrivateBooksSnapshot;
};
export type LegacyIdea = { courseId: string; excludedTopicIds: string[] };
type Action = "create_custom_course" | "edit_custom_course" | "delete_custom_course" | "load" | "import" | "set_choice" | "remove_choice" | "set_stage" |
  "toggle_idea" | "clear_plan" | "prepare_plan" |
  "set_topic" | "set_course_student" | "set_topic_student" |
  "batch_assign" | "set_preference" | "set_assignment_priority" | "set_shared_priority" |
  "set_assignment_arrangement" | "set_shared_arrangement" | "set_arrangement_scope" |
  "upsert_group" | "delete_group" | "set_book_decision" | "set_book_preparation" | PrivateBookCommand["action"];
type DemoPlanContextValue = {
  ready: boolean; saving: boolean; refreshing:boolean; error: string | null;
  confirmedSinceLoad: boolean;
  courses: SavedCourse[]; students: PlanningStudent[];
  customCourses: PrivateCustomCourse[];
  pendingCustomCourseIds: string[];
  saveCustomCourse: (definition:CustomCourseDraft, courseId?:string, studentIds?:string[])=>Promise<boolean>;
  deleteCustomCourse: (courseId:string)=>Promise<boolean>;
  studentGroups: PlanningGroup[]; studentPreferences: StudentPreference[];
  assignmentPriorities: AssignmentPriority[];
  sharedPriorities: SharedPriority[];
  assignmentArrangements: AssignmentArrangement[];
  sharedArrangements: SharedArrangement[];
  bookDecisions?: BookDecisions;
  bookPreparation?: BookPreparation[];
  privateBooks?: PrivateBooksSnapshot;
  savePrivateBook: (command:PrivateBookCommand)=>Promise<boolean>;
  setBookPreparation: (resourceId:string,command:PreparationCommand)=>void;
  setBookDecision: (courseId:string,topicId:string|null,resourceId:string,status:BookStatus)=>void;
  importIdeas: (ideas: LegacyIdea[]) => Promise<void>;
  addChoice: (courseId: string) => void;
  toggleListIdea: (courseId:string,topicId:string|null) => void;
  clearListPlan: (courseId:string,topicId:string|null) => void;
  prepareListPlan: (courseId:string,topicId:string|null) => void;
  addStudent: (displayName: string, gradeLevel: number | null) => Promise<boolean>;
  removeChoice: (courseId: string) => void;
  setStage: (courseId: string, stage: "idea" | "planned") => void;
  setTopic: (courseId: string, topicId: string, included: boolean) => void;
  assignCourse: (courseId: string, studentId: string, assigned: boolean) => void;
  assignTopic: (courseId: string, topicId: string, studentId: string, assigned: boolean) => void;
  assignStudents: (courseId: string, studentIds: string[], assigned: boolean) => void;
  setPreference: (courseId: string, studentId: string,
    priority: StudentPreference["priority"], arrangement: StudentPreference["arrangement"]) => void;
  setAssignmentPriority: (courseId: string, studentId: string,
    topicId: string | null, priority: AssignmentPriority["priority"] | null) => void;
  setSharedPriority: (courseId: string, topicId: string | null,
    priority: SharedPriority["priority"] | null) => void;
  setAssignmentArrangement: (courseId: string, studentId: string,
    topicId: string | null, arrangement: "Combined" | "Separate" | "Later" | null) => void;
  setArrangementScope: (courseId:string,topicId:string|null,arrangement:"Combined"|"Separate",keepShared?:boolean,crossCourse?:boolean)=>Promise<boolean>;
  setSharedArrangement: (courseId:string,topicId:string|null,
    arrangement:SharedArrangement["arrangement"]|null)=>void;
  saveGroup: (name: string, studentIds: string[], groupId?: string) => Promise<void>;
  deleteGroup: (groupId: string) => Promise<void>;
  refresh: () => Promise<void>;
};
const Context = createContext<DemoPlanContextValue | null>(null);
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

function validPrivateBooks(value:unknown):value is PrivateBooksSnapshot {
  if(!value||typeof value!=="object"||Array.isArray(value))return false;
  const v=value as Partial<PrivateBooksSnapshot>;
  const id=(x:unknown)=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,80}$/.test(x);
  const nullableText=(x:unknown)=>x===null||typeof x==="string";
  return (v.resourceId===null||id(v.resourceId))&&
    Array.isArray(v.definitions)&&v.definitions.every(d=>d&&id(d.id)&&typeof d.title==="string"&&nullableText(d.author)&&nullableText(d.isbn)&&nullableText(d.notes)&&(d.links===undefined||Array.isArray(d.links)&&d.links.every(l=>l&&typeof l.label==="string"&&typeof l.url==="string"&&/^https?:\/\//.test(l.url))))&&
    Array.isArray(v.uses)&&v.uses.every(u=>u&&id(u.id)&&id(u.courseChoiceId)&&typeof u.courseId==="string"&&(u.topicId===null||id(u.topicId))&&id(u.resourceId)&&(u.replacesResourceId===null||id(u.replacesResourceId))&&Array.isArray(u.terms)&&u.terms.every(t=>[1,2,3].includes(t)))&&
    Array.isArray(v.library)&&v.library.every(id)&&
    (v.libraryStatuses===undefined||Array.isArray(v.libraryStatuses)&&v.libraryStatuses.every(s=>s&&id(s.resourceId)&&["owned","borrowed","wish"].includes(s.status)))&&
    Array.isArray(v.courseChoices)&&v.courseChoices.every(c=>c&&typeof c.courseId==="string"&&id(c.courseChoiceId))&&
    Array.isArray(v.purchaseLines)&&v.purchaseLines.every(p=>p&&id(p.resourceId)&&id(p.formatId)&&["school","library"].includes(p.purpose)&&["spent","cart","remaining"].includes(p.financial)&&(p.estimate===null||Number.isSafeInteger(p.estimate)&&p.estimate>=0)&&(p.term===null||[1,2,3].includes(p.term)));
}
const privateBookActions=new Set<string>(["delete_custom_book","create_connected_book","create_book","edit_book","connect_book","disconnect_book","library_add_book","library_remove_book","set_library_status","substitute_book","undo_book_substitution","set_book_purchase_purpose"]);
function isSnapshot(value: unknown): value is DemoPlanSnapshot {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const v = value as Partial<DemoPlanSnapshot>;
  return v.schoolYear === "2027-28" && v.planKind === "demo" &&
    Array.isArray(v.students) && Array.isArray(v.courses) && validCustomSnapshot(v) &&
    Array.isArray(v.studentGroups) && Array.isArray(v.studentPreferences) &&
    Array.isArray(v.assignmentPriorities) &&
    Array.isArray(v.sharedPriorities) &&
    Array.isArray(v.assignmentArrangements) &&
    Array.isArray(v.sharedArrangements) &&
    (v.bookPreparation===undefined||validPreparationSnapshot(v.bookPreparation)) &&
    (v.privateBooks===undefined||validPrivateBooks(v.privateBooks)) &&
    v.courses.every(c => typeof c.courseId === "string" &&
      (c.stage === "idea" || c.stage === "planned") &&
      typeof c.ideaAll === "boolean" &&
      Array.isArray(c.topics) && c.topics.every(t =>
        t.ideaChoice==="inherit"||t.ideaChoice==="on"||t.ideaChoice==="off") && Array.isArray(c.studentIds) &&
      Array.isArray(c.overrides));
}
const blank: DemoPlanSnapshot = { schoolYear: "2027-28", planKind: "demo",
  students: [], courses: [], studentGroups: [], studentPreferences: [],
  assignmentPriorities: [], sharedPriorities: [], assignmentArrangements: [], sharedArrangements: [] };

/** Removing a saved course resets every old per-course customization and
 * exclusion in the optimistic view, matching database cascade deletion. */
function withoutCourse(current:DemoPlanSnapshot,courseId:string):DemoPlanSnapshot {
  return {...current,
    courses:current.courses.filter(x=>x.courseId!==courseId),
    studentPreferences:current.studentPreferences.filter(x=>x.courseId!==courseId),
    assignmentPriorities:current.assignmentPriorities.filter(x=>x.courseId!==courseId),
    sharedPriorities:current.sharedPriorities.filter(x=>x.courseId!==courseId),
    assignmentArrangements:current.assignmentArrangements.filter(x=>x.courseId!==courseId),
    sharedArrangements:current.sharedArrangements.filter(x=>x.courseId!==courseId),
    bookDecisions:current.bookDecisions?{...current.bookDecisions,contexts:current.bookDecisions.contexts.filter(x=>x.courseId!==courseId)}:undefined,
  };
}

export function DemoPlanProvider({ children }: { children: ReactNode }) {
  const {courses:catalog,books:bookCatalog}=useCurriculum();
  const { status, userId, getAccessToken } = usePlannerAuth();
  const [snapshot, setSnapshot] = useState<DemoPlanSnapshot>(blank);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refreshing,setRefreshing]=useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedSinceLoad, setConfirmedSinceLoad] = useState(false);
  const latestConfirmed = useRef<DemoPlanSnapshot>(blank);
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);
  const pendingCustom = useRef(new Set<string>());
  const [pendingCustomCourseIds,setPendingCustomCourseIds]=useState<string[]>([]);
  const enabled = useRef(false);
  const revision=useRef(0);
  const loadSequence=useRef(0);
  const confirm=useCallback((data:DemoPlanSnapshot)=>{
    latestConfirmed.current=data;
    if(userId&&enabled.current)writeConfirmedPlan(window.sessionStorage,userId,data);
  },[userId]);

  const request = useCallback(async (action: Action, fields: object = {}): Promise<DemoPlanSnapshot> => {
    if (!url || !key) throw new Error("not_configured");
    const token = await getAccessToken();
    if (!token) throw new Error("not_signed_in");
    const response = await fetch(url + "/functions/v1/demo-course-planning", {
      method: "POST", cache: "no-store", credentials: "omit",
      headers: { "Authorization": "Bearer " + token, "apikey": key,
        "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...fields }),
    });
    if (!response.ok) throw new Error(response.status === 403 ? "no_demo_access" : "request_failed");
    const data: unknown = await response.json();
    if (!isSnapshot(data)) throw new Error("invalid_response");
    if(action==="set_book_preparation"&&!data.bookPreparation)throw new Error("preparation_response_missing");
    if(privateBookActions.has(action)&&!data.privateBooks)throw new Error("private_book_response_missing");
    return data;
  }, [getAccessToken]);

  const refresh = useCallback(async () => {
    if (!enabled.current || !userId || pending.current!==0) return;
    const sequence=++loadSequence.current;
    const started=revision.current;
    setRefreshing(true);
    const current=()=>sequence===loadSequence.current&&enabled.current;
    try {
      const data=await request("load");
      if(!canAcceptRefresh(started,revision.current,pending.current,current()))return;
      confirm(data);
      setSnapshot(data);
      setConfirmedSinceLoad(true);
      setReady(true);
      setError(null);
    } catch (e) {
      if(!canAcceptRefresh(started,revision.current,pending.current,current()))return;
      if(e instanceof Error && (e.message==="no_demo_access"||e.message==="not_signed_in")){
        clearConfirmedPlans(window.sessionStorage);
        latestConfirmed.current=blank;
        setSnapshot(blank);
        setReady(false);
      }
      setError("Your saved plan couldn't be refreshed. Please try again.");
    } finally {
      if(current())setRefreshing(false);
    }
  },[request,userId,confirm]);

  useEffect(() => {
    if (status !== "signed-in" || !userId) {
      enabled.current=false;
      ++loadSequence.current;
      ++revision.current;
      if(status==="public")clearConfirmedPlans(window.sessionStorage);
      setSnapshot(blank);
      latestConfirmed.current=blank;
      setReady(false);
      setRefreshing(false);
      setError(null);
      setConfirmedSinceLoad(false);
      return;
    }
    enabled.current=true;
    const cached=readConfirmedPlan(window.sessionStorage,userId,isSnapshot);
    if(cached){latestConfirmed.current=cached;setSnapshot(cached);setReady(true);}
    else setReady(false);
    setConfirmedSinceLoad(false);
    void refresh();
    return ()=>{enabled.current=false;++loadSequence.current;};
  },[status,userId,refresh]);

  const mutate = useCallback((action: Action, fields: object,
    optimistic?: (current: DemoPlanSnapshot) => DemoPlanSnapshot, reportResult=false): Promise<void|boolean> => {
    if (!enabled.current || !ready) {
      setError("Your plan is still connecting. Please try again when it is ready.");
      return Promise.resolve(reportResult?false:undefined);
    }
    if ("courseId" in fields && typeof fields.courseId==="string" && pendingCustom.current.has(fields.courseId)) {
      return Promise.resolve(reportResult?false:undefined);
    }
    if (optimistic) setSnapshot(v => optimistic(v));
    setError(null);
    revision.current += 1;
    pending.current += 1;
    setSaving(true);
    const work = chain.current.catch(() => undefined).then(() => request(action, fields));
    chain.current = work;
    return work.then(data => {
      if (!enabled.current) return reportResult?false:undefined;
      confirm(data);
      pending.current -= 1;
      if (pending.current === 0) {
        pendingCustom.current.clear();
        setPendingCustomCourseIds([]);
        setSnapshot(data);
        setSaving(false);
        setConfirmedSinceLoad(true);
      }
      return reportResult?true:undefined;
    }).catch(() => {
      if (!enabled.current) return reportResult?false:undefined;
      pending.current -= 1;
      // Failed writes never enter the confirmed snapshot. A later operation
      // may still be queued; its successful response will restore consistency.
      if (pending.current === 0) {
        pendingCustom.current.clear();
        setPendingCustomCourseIds([]);
        setSnapshot(latestConfirmed.current);
        setSaving(false);
      }
      setError("One change couldn't be saved. The server's last confirmed plan is shown.");
      return reportResult?false:undefined;
    });
  }, [ready, request, confirm]);

  const saveCustomCourse = useCallback(async (definition:CustomCourseDraft,courseId?:string,studentIds:string[]=[]) => {
    if(!enabled.current||!ready||(courseId&&!customId(courseId))||pendingCustom.current.size)return false;
    const id=courseId?customId(courseId)!:crypto.randomUUID();
    const projected={...definition,schedules:definition.schedules.map(s=>({...s,id:s.id??crypto.randomUUID()}))};
    const previewKey="custom:"+id;
    // Start the mutation before marking this row pending so its own edit passes the guard.
    const work=mutate(courseId?"edit_custom_course":"create_custom_course",courseId?{courseId,definition}:{definition,studentIds},
      current=>previewCustomCourse(current,projected,id,studentIds,Boolean(courseId),()=>crypto.randomUUID()) as DemoPlanSnapshot,true);
    pendingCustom.current.add(previewKey);
    setPendingCustomCourseIds([...pendingCustom.current]);
    return (await work)===true;
  },[mutate,ready]);
  const deleteCustomCourse = useCallback(async (courseId:string) => {
    if(!customId(courseId))return false;
    return (await mutate("delete_custom_course",{courseId},undefined,true))===true;
  },[mutate]);
  const importIdeas = useCallback((ideas: LegacyIdea[]) =>
    mutate("import", { ideas: ideas.slice(0, 250) }, current => current).then(()=>undefined), [mutate]);
  const addChoice = useCallback((courseId: string) => {
    void mutate("set_choice", { courseId, stage: "idea" }, current =>
      current.courses.some(c => c.courseId === courseId) ? current : {
        ...current, courses: [...current.courses,
          { courseId, stage: "idea", ideaAll: true,
             topics: [], studentIds: [], overrides: [] }],
      });
  }, [mutate]);
  /** List controls are reversible per exact saved parent/topic context.
   * The API prepares a missing parent with NO other Think Tank topics when
   * starting at a nested +. No deletion of unrelated parent assignments. */
  const prepareListPlan = useCallback((courseId:string,topicId:string|null) => {
    // Course List already has the exact topic provenance in its public catalog.
    // Prepare the optimistic parent WITH those linked topics so the student
    // editor can appear immediately, even for combined and nested courses.
    // The serialized mutation queue saves prepare_plan before any subsequent
    // checkbox/priority/arrangement writes; the server remains authoritative.
    void mutate("prepare_plan",{courseId,topicId},current => {
      const preview=previewTopicsForCourse(catalog,courseId).map(topic=>({
        ...topic,ideaChoice:"inherit" as const,
      }));
      const existing=current.courses.find(course=>course.courseId===courseId);
      if (existing) {
        if (existing.topics.length || !preview.length) return current;
        return { ...current,courses:current.courses.map(course=>
          course.courseId===courseId ? {...course,topics:preview} : course) };
      }
      return {...current,courses:[...current.courses,{
        courseId,stage:"idea" as const,ideaAll:false,
        topics:preview,studentIds:[],overrides:[],
      }]};
    });
  },[mutate]);

  const toggleListIdea = useCallback((courseId:string,topicId:string|null) => {
    // The catalog already knows the parent and all included source topics.
    // Hydrate the optimistic choice BEFORE the API responds so both its
    // button color and the portable Planning Desk update on this click.
    // Confirmation and rollback still come exclusively from mutate().
    void mutate("toggle_idea",{courseId,topicId},current => {
      const existing=current.courses.find(c=>c.courseId===courseId);
      if (!existing) {
        const topics=previewTopicsForCourse(catalog,courseId).map(t=>({
          ...t,ideaChoice:(t.topicId===topicId ? "on" : "inherit") as SavedTopic["ideaChoice"],
        }));
        return {...current,courses:[...current.courses,{
          courseId,stage:"idea",ideaAll:topicId===null,topics,
          studentIds:[],overrides:[],
        }]};
      }
      const courses=current.courses.map(c=>{
        if (c.courseId!==courseId) return c;
        const topics=c.topics.length ? c.topics : previewTopicsForCourse(catalog,courseId);
        if (topicId===null) {
          // A course bulb fills missing Think Tank topics first. It removes
          // the selection only when every eligible topic was already an idea.
          // Student-assigned topics remain in My Plan and are not counted as
          // pending ideas in this parent context.
          const nextAll=nextCourseIdeaAll({...c,topics},current.students);
          return {...c,ideaAll:nextAll,
            topics:topics.map(t=>({...t,ideaChoice:"inherit" as const}))};
        }
        return {...c,topics:topics.map(t=>{
          if (t.topicId!==topicId) return t;
          const selected=t.ideaChoice==="on"||
            (t.ideaChoice==="inherit"&&c.ideaAll);
          const ideaChoice:SavedTopic["ideaChoice"]=selected
            ? c.ideaAll ? "off":"inherit"
            : c.ideaAll ? "inherit":"on";
          return {...t,ideaChoice};
        })};
      });
      const changed=courses.find(c=>c.courseId===courseId);
      const optimistic={...current,courses};
      return changed&&isUnusedSavedCourse(changed,current.students)
        ? withoutCourse(optimistic,courseId):optimistic;
    });
  },[mutate]);

  const clearListPlan = useCallback((courseId:string,topicId:string|null) => {
    void mutate("clear_plan",{courseId,topicId},current => ({
      ...current,courses:current.courses.map(c=>{
        if (c.courseId!==courseId) return c;
        if (topicId===null) return {...c,stage:"idea" as const,ideaAll:true,
          studentIds:[],overrides:[],
          topics:c.topics.map(t=>({...t,ideaChoice:"inherit" as const}))};
        const impacted=current.students.filter(student=>
          isTopicAssigned(c,topicId,student.id));
        const next:SavedCourse={...c,
          topics:c.topics.map(t=>t.topicId===topicId
            ? {...t,ideaChoice:"on" as const}:t),
          overrides:[
            ...c.overrides.filter(o=>o.topicId!==topicId),
            ...impacted.map(student=>({
              topicId,studentId:student.id,assigned:false,
            })),
          ],
        };
        return demoteIfNoAssignedTopics(next,current.students);
      }),
    }));
  },[mutate]);

  // Reuse the SAME secure student API as the Students page. The private
  // planning snapshot is then refreshed in the serialized mutation queue,
  // so both screens immediately agree after the save completes.
  const addStudent = useCallback(async (displayName: string, gradeLevel: number | null): Promise<boolean> => {
    const name = displayName.trim().replace(/\s+/g, " ");
    if (!ready || !enabled.current || !name || name.length > 60 ||
        (gradeLevel !== null && (!Number.isInteger(gradeLevel) || gradeLevel < 0 || gradeLevel > 12))) {
      setError("Choose a name or nickname and an optional grade.");
      return false;
    }
    if (!url || !key) {
      setError("Student saving is not available right now.");
      return false;
    }
    revision.current += 1;
    pending.current += 1;
    setSaving(true);
    setError(null);
    const work = chain.current.catch(() => undefined).then(async () => {
      const token = await getAccessToken();
      if (!token) throw new Error("not_signed_in");
      const result = await fetch(url + "/functions/v1/demo-students", {
        method: "POST", credentials: "omit", cache: "no-store",
        headers: { Authorization: "Bearer " + token, apikey: key, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "add", displayName: name, gradeLevel }),
      });
      if (!result.ok) throw new Error("student_add_failed");
      const saved: unknown = await result.json();
      if (!saved || typeof saved !== "object" || Array.isArray(saved) ||
          !Array.isArray((saved as { students?: unknown }).students)) {
        throw new Error("student_save_response_invalid");
      }
      const confirmed = (saved as { students: PlanningStudent[] }).students;
      // The student save itself may succeed even if refreshing the course
      // snapshot subsequently fails. Don't invite a duplicate student
      // submission; retain the confirmed student list and last known plan.
      try {
        return await request("load");
      } catch {
        return { ...latestConfirmed.current, students: confirmed };
      }
    });
    chain.current = work;
    try {
      const data = await work;
      if (enabled.current) {
        confirm(data);
        pending.current -= 1;
        if (pending.current === 0) {
          pendingCustom.current.clear();
          setPendingCustomCourseIds([]);
          setSnapshot(data);
          setSaving(false);
          setConfirmedSinceLoad(true);
        }
      }
      return true;
    } catch {
      if (enabled.current) {
        pending.current -= 1;
        if (pending.current === 0) {
          pendingCustom.current.clear();
          setPendingCustomCourseIds([]);
          setSnapshot(latestConfirmed.current);
          setSaving(false);
        }
        setError("That student couldn't be saved. Please try again.");
      }
      return false;
    }
  }, [ready, getAccessToken, request, confirm]);

  const removeChoice = useCallback((courseId: string) => {
    void mutate("remove_choice", { courseId }, current => withoutCourse(current,courseId));
  }, [mutate]);
  const setStage = useCallback((courseId: string, stage: "idea" | "planned") => {
    if(customId(courseId)){
      const choice=snapshot.courses.find(c=>c.courseId===courseId);
      if(!choice)return;
      const ids=choice.studentIds.filter(id=>snapshot.students.some(s=>s.id===id));
      if(stage==="idea")void mutate("clear_plan",{courseId,topicId:null},current=>({...current,courses:current.courses.map(c=>c.courseId===courseId?{...c,stage:"idea",ideaAll:true,studentIds:[]}:c)}));
      else if(ids.length)void mutate("batch_assign",{courseId,studentIds:ids,assign:true},current=>({...current,courses:current.courses.map(c=>c.courseId===courseId?{...c,stage:"planned"}:c)}));
      return;
    }
    // If the course is still an unsynced legacy bookmark, establish the
    // choice first; mutations are serialized in click order.
    if (!snapshot.courses.some(c => c.courseId === courseId)) addChoice(courseId);
    void mutate("set_stage", { courseId, stage }, current => ({
      ...current, courses: current.courses.map(c => c.courseId === courseId ? { ...c, stage } : c),
    }));
  }, [snapshot.courses, snapshot.students, addChoice, mutate]);
  const setTopic = useCallback((courseId: string, topicId: string, include: boolean) => {
    void mutate("set_topic", { courseId, topicId, include }, current => {
      const courses=current.courses.map(c => {
        if (c.courseId !== courseId) return c;
        const next = { ...c,
          topics: c.topics.map(t => t.topicId === topicId ? { ...t, included: include } : t) };
        return include ? next : demoteIfNoAssignedTopics(next, current.students);
      });
      const changed=courses.find(c=>c.courseId===courseId);
      const optimistic={...current,courses};
      return changed&&isUnusedSavedCourse(changed,current.students)
        ? withoutCourse(optimistic,courseId):optimistic;
    });
  }, [mutate]);
  const assignCourse = useCallback((courseId: string, studentId: string, assign: boolean) => {
    void mutate("set_course_student", { courseId, studentId, assign }, current => ({
      ...current, courses: current.courses.map(c => {
        if (c.courseId !== courseId) return c;
        const next: SavedCourse = {
          ...c, stage: assign ? "planned" : c.stage,
          ideaAll:assign ? c.ideaAll : true,
          studentIds: assign ? [...new Set([...c.studentIds, studentId])] :
            c.studentIds.filter(id => id !== studentId),
          overrides: c.overrides.filter(x => x.studentId !== studentId),
        };
        return assign ? next : demoteIfNoAssignedTopics(next, current.students);
      }),
    }));
  }, [mutate]);
  const assignTopic = useCallback((courseId: string, topicId: string, studentId: string, assign: boolean) => {
    void mutate("set_topic_student", { courseId, topicId, studentId, assign }, current => ({
      ...current, courses: current.courses.map(c => {
        if (c.courseId !== courseId) return c;
        let next: SavedCourse = {
          ...c, stage: assign ? "planned" : c.stage,
          overrides: [...c.overrides.filter(o => o.topicId !== topicId || o.studentId !== studentId),
            { topicId, studentId, assigned: assign }],
        };
        if (!assign && !current.students.some(student =>
          isTopicAssigned(next,topicId,student.id))) {
          next={...next,topics:next.topics.map(t=>t.topicId===topicId
            ? {...t,ideaChoice:t.ideaChoice==="on"?"on" :
                c.ideaAll?"inherit":"on"}:t)};
        }
        return assign ? next : demoteIfNoAssignedTopics(next, current.students);
      }),
    }));
  }, [mutate]);

  const assignStudents = useCallback((courseId: string, studentIds: string[], assigned: boolean) => {
    const unique = [...new Set(studentIds)];
    if (!unique.length) return;
    void mutate("batch_assign", { courseId, studentIds: unique, assign: assigned }, current => ({
      ...current,
      courses: current.courses.map(c => {
        if (c.courseId !== courseId) return c;
        const next: SavedCourse = {
          ...c, stage: assigned ? "planned" : c.stage,
          ideaAll: assigned ? c.ideaAll : true,
          studentIds: assigned
            ? [...new Set([...c.studentIds, ...unique])]
            : c.studentIds.filter(id => !unique.includes(id)),
          overrides: c.overrides.filter(o => !unique.includes(o.studentId)),
        };
        return assigned ? next : demoteIfNoAssignedTopics(next, current.students);
      }),
      studentPreferences: assigned ? current.studentPreferences : current.studentPreferences.filter(p =>
        p.courseId !== courseId || !unique.includes(p.studentId)),
    }));
  }, [mutate]);

  const setPreference = useCallback((courseId: string, studentId: string,
    priority: StudentPreference["priority"], arrangement: StudentPreference["arrangement"]) => {
    void mutate("set_preference", { courseId, studentId, priority, arrangement }, current => {
      const pref: StudentPreference = { courseId, studentId, priority, arrangement };
      return { ...current, studentPreferences: [
        ...current.studentPreferences.filter(p =>
          p.courseId !== courseId || p.studentId !== studentId), pref,
      ] };
    });
  }, [mutate]);

  const setAssignmentPriority = useCallback((courseId: string, studentId: string,
    topicId: string | null, priority: AssignmentPriority["priority"] | null) => {
    void mutate("set_assignment_priority", { courseId, studentId, topicId, priority }, current => {
      const base = current.assignmentPriorities.filter(p =>
        p.courseId !== courseId || p.studentId !== studentId || p.topicId !== topicId);
      return { ...current, assignmentPriorities: priority === null ? base :
        [...base, { courseId, studentId, topicId, priority }] };
    });
  }, [mutate]);

  const setSharedPriority = useCallback((courseId: string, topicId: string | null,
    priority: SharedPriority["priority"] | null) => {
    void mutate("set_shared_priority", { courseId, topicId, priority }, current => {
      const rest = current.sharedPriorities.filter(p =>
        p.courseId !== courseId || p.topicId !== topicId);
      return { ...current, sharedPriorities: priority === null ? rest :
        [...rest, { courseId, topicId, priority }] };
    });
  }, [mutate]);

  const setAssignmentArrangement = useCallback((courseId: string, studentId: string,
    topicId: string | null, arrangement: "Combined" | "Separate" | "Later" | null) => {
    void mutate("set_assignment_arrangement", { courseId, studentId, topicId, arrangement },
      current => {
        const base = current.assignmentArrangements.filter(p =>
          p.courseId !== courseId || p.studentId !== studentId || p.topicId !== topicId);
        return { ...current, assignmentArrangements: arrangement === null ? base :
          [...base, { courseId, studentId, topicId, arrangement }] };
      });
  }, [mutate]);

  const setArrangementScope = useCallback(async (courseId:string,topicId:string|null,arrangement:"Combined"|"Separate",keepShared=true,crossCourse=true)=>{
    return (await mutate("set_arrangement_scope",{courseId,topicId,arrangement,keepShared,crossCourse},current=>({...current,...previewSharedArrangementScope(current.assignmentArrangements,current.sharedArrangements,current.courses,courseId,topicId,arrangement,keepShared,crossCourse)}),true))===true;
  },[mutate]);

  const setSharedArrangement = useCallback((courseId:string,topicId:string|null,
    arrangement: SharedArrangement["arrangement"]|null)=>{
    void mutate("set_shared_arrangement",{courseId,topicId,arrangement},current=>{
      const remaining=current.sharedArrangements.filter(x=>
        x.courseId!==courseId||x.topicId!==topicId);
      return {...current,sharedArrangements:arrangement===null?remaining:
        [...remaining,{courseId,topicId,arrangement}]};
    });
  },[mutate]);

  const setBookDecision = useCallback((courseId:string,topicId:string|null,resourceId:string,status:BookStatus)=>{
    if(!snapshot.bookDecisions)return;
    void mutate("set_book_decision",{courseId,topicId,resourceId,bookStatus:status},current=>{
      const previous=current.bookDecisions;
      if(!previous)return current;
      const contexts=previous.contexts.filter(x=>!(x.courseId===courseId&&x.topicId===topicId&&x.resourceId===resourceId));
      const decision=status==="not_using"||status==="unreviewed"?status:"include";
      const resources=status==="not_using"||status==="unreviewed"?previous.resources:[...previous.resources.filter(x=>x.resourceId!==resourceId),{resourceId,status}];
      const books=current.privateBooks;
      const privateBooks=status==="have"&&books?{...books,library:[...new Set([...books.library,resourceId])],libraryStatuses:[...(books.libraryStatuses??books.library.map(resourceId=>({resourceId,status:"wish" as const}))).filter(s=>s.resourceId!==resourceId),{resourceId,status:"owned" as const}]}:books;
      return {...current,privateBooks,bookPreparation:current.bookPreparation?syncPreparationStatus(current.bookPreparation,resourceId,previous.resources.find(r=>r.resourceId===resourceId)?.status,status,smartPreparationDefault((bookCatalog.resources.find(r=>r.id===resourceId)??{id:resourceId,links:[]}) as ResourceBook,"need").method):current.bookPreparation,bookDecisions:{resources,contexts:[...contexts,{courseId,topicId,resourceId,decision}]}};
    });
  },[mutate,snapshot.bookDecisions]);

  const savePrivateBook=useCallback(async(command:PrivateBookCommand)=>{
    if(!snapshot.privateBooks)return false;
    const {action,...fields}=command;
    const optimistic=(current:DemoPlanSnapshot):DemoPlanSnapshot=>{
      const books=current.privateBooks;if(!books)return current;
      if(command.action==="delete_custom_book"){
        const id=command.resourceId, decisions=current.bookDecisions;
        return {...current,privateBooks:{...books,definitions:books.definitions.filter(d=>d.id!==id),uses:books.uses.filter(u=>u.resourceId!==id&&u.replacesResourceId!==id),library:books.library.filter(r=>r!==id),libraryStatuses:books.libraryStatuses?.filter(s=>s.resourceId!==id),purchaseLines:books.purchaseLines.filter(p=>p.resourceId!==id)},bookDecisions:decisions?{...decisions,resources:decisions.resources.filter(r=>r.resourceId!==id),contexts:decisions.contexts.filter(r=>r.resourceId!==id)}:decisions,bookPreparation:current.bookPreparation?.filter(r=>r.resourceId!==id)};
      }
      if(command.action==="edit_book")return {...current,privateBooks:{...books,definitions:books.definitions.map(d=>d.id===command.resourceId?{...d,...command.definition}:d)}};
      if(command.action==="set_library_status"||command.action==="library_add_book"||command.action==="library_remove_book"){
        const id=command.resourceId;
        const prior=books.libraryStatuses??books.library.map(resourceId=>({resourceId,status:"wish" as const}));
        const status=command.action==="set_library_status"?command.status:prior.find(s=>s.resourceId===id)?.status??"wish";
        const remove=command.action==="library_remove_book";
        return {...current,privateBooks:{...books,library:remove?books.library.filter(x=>x!==id):[...new Set([...books.library,id])],libraryStatuses:remove?prior.filter(s=>s.resourceId!==id):[...prior.filter(s=>s.resourceId!==id),{resourceId:id,status}]}};
      }
      if(command.action==="connect_book"||command.action==="disconnect_book"){
        const choice=books.courseChoices.find(c=>c.courseChoiceId===command.courseChoiceId);
        if(!choice)return current;
        const matches=(u:PrivateBookUse)=>u.resourceId===command.resourceId&&u.courseChoiceId===choice.courseChoiceId&&u.topicId===(command.topicId??null)&&!u.replacesResourceId;
        const existing=books.uses.find(matches);
        const uses=command.action==="disconnect_book"?books.uses.filter(u=>!matches(u)):existing?books.uses.map(u=>matches(u)?{...u,terms:command.terms??[]}:u):[...books.uses,{id:crypto.randomUUID(),resourceId:command.resourceId,courseChoiceId:choice.courseChoiceId,courseId:choice.courseId,topicId:command.topicId??null,terms:command.terms??[],replacesResourceId:null}];
        const decisions=current.bookDecisions;
        return {...current,privateBooks:{...books,uses},bookDecisions:command.action==="connect_book"&&decisions&&!decisions.resources.some(r=>r.resourceId===command.resourceId)?{...decisions,resources:[...decisions.resources,{resourceId:command.resourceId,status:"use"}]}:decisions};
      }
      if(command.action!=="create_connected_book")return current;
      const id="custom-"+command.requestId;
      const choice=books.courseChoices.find(c=>c.courseChoiceId===command.courseChoiceId);
      const definitions=[...books.definitions.filter(d=>d.id!==id),{id,...command.definition}];
      const uses=choice&&!books.uses.some(u=>u.resourceId===id&&u.courseChoiceId===choice.courseChoiceId&&u.topicId===command.topicId)?[...books.uses,{id:command.requestId,courseChoiceId:choice.courseChoiceId,courseId:choice.courseId,topicId:command.topicId,resourceId:id,terms:command.terms,replacesResourceId:null}]:books.uses;
      const library=command.library?[...new Set([...books.library,id])]:books.library;
      const decisions=current.bookDecisions;
      const libraryStatuses=command.library?[...(books.libraryStatuses??books.library.map(resourceId=>({resourceId,status:"wish" as const}))).filter(s=>s.resourceId!==id),{resourceId:id,status:command.libraryStatus??"wish"}]:books.libraryStatuses;
      return {...current,privateBooks:{...books,definitions,uses,library,libraryStatuses},bookDecisions:choice&&decisions&&!decisions.resources.some(r=>r.resourceId===id)?{...decisions,resources:[...decisions.resources,{resourceId:id,status:"use"}]}:decisions};
    };
    return (await mutate(action,fields,optimistic,true))===true;
  },[mutate,snapshot.privateBooks]);

  const setBookPreparation=useCallback((resourceId:string,command:PreparationCommand)=>{
    if(!snapshot.bookPreparation)return;
    void mutate("set_book_preparation",{resourceId,preparation:command},current=>{
      if(!current.bookPreparation)return current;
      const books=current.privateBooks;
      let privateBooks=books;
      if(books&&command.action==="set_task"&&command.progress==="received"&&(command.task==="purchase"||command.task==="request")){
        const prior=books.libraryStatuses??books.library.map(resourceId=>({resourceId,status:"wish" as const}));
        const status:LibraryStatus=command.task==="purchase"||prior.some(s=>s.resourceId===resourceId&&s.status==="owned")?"owned":"borrowed";
        privateBooks={...books,library:[...new Set([...books.library,resourceId])],libraryStatuses:[...prior.filter(s=>s.resourceId!==resourceId),{resourceId,status}]};
      }
      const bookPreparation=applyPreparation(current.bookPreparation,resourceId,command);
      const decisions=current.bookDecisions;
      const prior=decisions?.resources.find(r=>r.resourceId===resourceId);
      const next=prior&&["set_task","format_ready","resource_ready","remove_format"].includes(command.action)?acquiredBookStatus(bookPreparation.find(r=>r.resourceId===resourceId),prior.status):prior?.status;
      return {...current,privateBooks,bookPreparation,bookDecisions:decisions&&prior&&next!==undefined&&next!==prior.status?{...decisions,resources:decisions.resources.map(r=>r.resourceId===resourceId?{...r,status:next}:r)}:decisions};
    });
  },[mutate,snapshot.bookPreparation]);

  const saveGroup = useCallback((name: string, studentIds: string[], groupId?: string) => {
    // New IDs are assigned by the server. Keep the optimistic shortcut usable
    // for assigning students, but do not send its temporary ID as a saved ID.
    if(groupId?.startsWith("pending-group:"))return Promise.resolve();
    const id=groupId??"pending-group:"+crypto.randomUUID();
    const group={id,name:name.trim(),studentIds:[...new Set(studentIds)]};
    return mutate("upsert_group", { groupName: group.name, studentIds:group.studentIds, ...(groupId ? { groupId } : {}) },
      current=>({...current,studentGroups:[...current.studentGroups.filter(g=>g.id!==id),group].sort((a,b)=>a.name.localeCompare(b.name))})).then(()=>undefined);
  },[mutate]);
  const deleteGroup = useCallback((groupId: string) => {
    if(groupId.startsWith("pending-group:"))return Promise.resolve();
    return mutate("delete_group", { groupId },current=>({...current,studentGroups:current.studentGroups.filter(g=>g.id!==groupId)})).then(()=>undefined);
  },[mutate]);

  return <Context.Provider value={{
    ready, saving, refreshing, error, confirmedSinceLoad, courses: snapshot.courses, students: snapshot.students,
    customCourses: snapshot.customCourses ?? [],pendingCustomCourseIds,saveCustomCourse,deleteCustomCourse,
    studentGroups: snapshot.studentGroups, studentPreferences: snapshot.studentPreferences,
    assignmentPriorities: snapshot.assignmentPriorities,
    sharedPriorities: snapshot.sharedPriorities,
    assignmentArrangements: snapshot.assignmentArrangements,
    sharedArrangements: snapshot.sharedArrangements,
    bookDecisions:snapshot.bookDecisions,setBookDecision,
    bookPreparation:snapshot.bookPreparation,setBookPreparation,
    privateBooks:snapshot.privateBooks,savePrivateBook,
    importIdeas, addChoice, toggleListIdea, clearListPlan, prepareListPlan,
    addStudent, removeChoice, setStage, setTopic, assignCourse, assignTopic,
    assignStudents, setPreference, setAssignmentPriority, setSharedPriority, setAssignmentArrangement, setSharedArrangement, setArrangementScope,
    saveGroup, deleteGroup, refresh,
  }}>{children}</Context.Provider>;
}
export function useDemoPlan(): DemoPlanContextValue {
  const result = useContext(Context);
  if (!result) throw new Error("DemoPlanProvider is missing");
  return result;
}
