"use client";

import { useEffect, useRef, useState } from "react";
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

// The two views share the same API queue; loading on mount observes writes
// queued by the previous view. Local optimistic edits are replayed over each
// confirmed response so an earlier save cannot undo a later click.
export function useOverviewChecklist(getToken:TokenGetter,enabled:boolean,userId:string|null){
  const [base,setBase]=useState<OverviewSnapshot|null>(null);
  const [edits,setEdits]=useState<Edit[]>([]);
  const [error,setError]=useState(false);
  const [retry,setRetry]=useState(0);
  const [loadedRevision,setLoadedRevision]=useState(0);
  const seq=useRef(0);
  const mounted=useRef(false);
  const pending=useRef<Edit[]>([]);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  useEffect(()=>{
    if(!enabled||!userId)return;
    let active=true;
    setError(false);
    void requestOverview(getToken,"load").then(data=>{
      if(active){setBase(data);setLoadedRevision(n=>n+1);if(retry>0)acknowledgeOverviewSaveError();}
    }).catch(()=>{if(active)setError(true);});
    return()=>{active=false;};
  },[enabled,userId,retry,getToken]);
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
  return {view,base,loadedRevision,ready:enabled&&!!userId,saving:edits.length>0,error,reload:()=>setRetry(n=>n+1),save};
}
