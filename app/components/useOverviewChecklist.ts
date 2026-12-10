"use client";

import { createContext, createElement, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { usePlannerAuth } from "./PlannerAuthProvider";
import { useDemoPlan } from "./DemoPlanContext";
import { requestOverview, acknowledgeOverviewSaveError, type OverviewSnapshot } from "./overview-preferences-client";

type TokenGetter=()=>Promise<string|null>;
type Edit={id:number;action:"set_tracking"|"set_task"|"set_progress_details";value:boolean;task?:string};
const empty={tracking:false,done:[] as string[],progressDetails:false};
function project(base:Pick<OverviewSnapshot,"tracking"|"done"|"progressDetails">,edits:Edit[]){
  return edits.reduce((state,edit)=>edit.action==="set_tracking"
    ? {...state,tracking:edit.value}
    : edit.action==="set_progress_details" ? {...state,progressDetails:edit.value}
    : {...state,done:edit.value?[...new Set([...state.done,edit.task!])]:state.done.filter(t=>t!==edit.task)},base);
}

// One member-scoped provider owns the checklist for the whole planning shell.
// Optimistic edits survive tab switches and internal navigation.
function useChecklistState(getToken:TokenGetter,enabled:boolean,userId:string|null,isOverview:boolean){
  const [base,setBase]=useState<OverviewSnapshot|null>(null);
  const [edits,setEdits]=useState<Edit[]>([]);
  const [error,setError]=useState(false);
  const [retry,setRetry]=useState(0);
  const [loadedRevision,setLoadedRevision]=useState(0);
  const seq=useRef(0);
  const mounted=useRef(false);
  const pending=useRef<Edit[]>([]);
  const loaded=useRef(false);
  const lastRetry=useRef(-1);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  useEffect(()=>{
    if(!enabled||!userId)return;
    if(loaded.current&&!isOverview&&lastRetry.current===retry)return;
    let active=true;
    setError(false);
    void requestOverview(getToken,"load").then(data=>{
      if(active){loaded.current=true;lastRetry.current=retry;setBase(data);setLoadedRevision(n=>n+1);if(retry>0)acknowledgeOverviewSaveError();}
    }).catch(()=>{if(active)setError(true);});
    return()=>{active=false;};
  },[enabled,userId,retry,getToken,isOverview]);
  function save(action:Edit["action"],value:boolean,task?:string){
    if(!enabled||!userId)return;
    const edit={id:++seq.current,action,value,task};
    pending.current=[...pending.current,edit];
    setEdits(pending.current);
    void requestOverview(getToken,action,value,task).then(data=>{
      if(mounted.current)setBase(data);
    }).catch(()=>{
      if(mounted.current)setError(true);
    }).finally(()=>{
      pending.current=pending.current.filter(e=>e.id!==edit.id);
      if(mounted.current)setEdits(pending.current);
    });
  }
  const view=project(base??empty,edits);
  return {view,base,loadedRevision,ready:enabled&&!!userId&&base!==null,saving:edits.length>0,error,reload:()=>setRetry(n=>n+1),save};
}

const OverviewChecklistContext=createContext<ReturnType<typeof useChecklistState>|null>(null);
export function OverviewChecklistProvider({children}:{children:ReactNode}){
  const {status,userId,getAccessToken}=usePlannerAuth();
  const cloud=useDemoPlan();
  const pathname=usePathname();
  const isOverview=pathname==="/"||pathname==="/planning"||pathname==="/planning/";
  const checklist=useChecklistState(getAccessToken,status==="signed-in"&&cloud.ready&&cloud.confirmedSinceLoad,userId,isOverview);
  return createElement(OverviewChecklistContext.Provider,{value:checklist},children);
}
export function useOverviewChecklist(){
  const value=useContext(OverviewChecklistContext);
  if(!value)throw new Error("OverviewChecklistProvider is missing");
  return value;
}
