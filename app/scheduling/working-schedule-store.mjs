import {draftFingerprint,emptyWorkingDraft,validWorkingDraft,withinDraftLimit} from "../../supabase/functions/demo-working-schedule/snapshot.mjs";
// This store survives internal route changes, not a browser reload. Server acknowledgement
// is authoritative; retry retains the same idempotency key and the newest unsaved draft.
export const idleScheduleState=Object.freeze({phase:"idle",revision:0,draft:null,epoch:0,pending:false,dirty:false,error:null,conflict:false,familyBlocks:false});
// A short in-memory freshness window avoids repeated network waits on internal navigation.
// Full reloads/new tabs start empty; server compare-and-swap still protects against stale writes.
export const workingScheduleFreshMs=5*60*1000;
export function createWorkingScheduleStore(request,newId=()=>crypto.randomUUID(),now=()=>Date.now()){
 let state=idleScheduleState,confirmed=null,latest=null,flight=null,stopped=false,confirmedAt=null;
 const listeners=new Set();
 const emit=patch=>{if(stopped)return;state={...state,...patch};listeners.forEach(fn=>fn());};
 function stop(){stopped=true;listeners.clear();confirmed=null;latest=null;flight=null;confirmedAt=null;state=idleScheduleState;}
 async function load(discard=false){
  if(stopped||state.pending||state.phase==="loading"||state.dirty&&!discard)return;
  const old=state;
  emit({phase:"loading",error:null});
  try{
   const result=await request({action:"load"});
   if(stopped)return;
   if(!Number.isSafeInteger(result.revision)||result.revision<0||(result.revision===0?result.draft!==null:!validWorkingDraft(result.draft)))throw Error("invalid_schedule");
   const draft=result.draft??emptyWorkingDraft();
   latest=draft;confirmed=draftFingerprint(draft);flight=null;confirmedAt=now();
   emit({phase:"ready",revision:result.revision,draft,epoch:state.epoch+1,dirty:false,pending:false,error:null,conflict:false,familyBlocks:result.familyBlocks===true});
  }catch{
   if(stopped)return;
   emit({phase:old.draft?"ready":"error",error:"Your saved schedule could not be loaded. Please try again.",conflict:old.conflict,dirty:old.dirty});
  }
 }
 // Navigation/prefetch only: skip redundant loads while recent or while edits need preservation.
 // Explicit retry/reload continues to use load(), including conflict recovery.
 function ensureLoaded(){
  if(stopped||state.phase==="loading"||state.pending||state.dirty)return;
  if(state.phase==="ready"&&!state.error&&confirmedAt!==null&&now()-confirmedAt<workingScheduleFreshMs)return;
  return load();
 }
 function stage(draft){
  if(stopped||state.phase!=="ready")return;
  // Capture a serializable copy, including committed deletions, never derived visible rows.
  const copy=JSON.parse(JSON.stringify(draft));
  const fingerprint=draftFingerprint(copy);
  if(latest&&fingerprint===draftFingerprint(latest))return;
  latest=copy;
  emit({draft:copy,dirty:!!flight||fingerprint!==confirmed});
  if(!validWorkingDraft(copy)||!withinDraftLimit(copy)){emit({error:"This schedule could not be saved. Your changes are still open."});return;}
  if(!state.error&&!state.conflict)void pump();
 }
 async function pump(){
  if(stopped||state.pending||state.conflict||!latest||!state.dirty)return;
  if(!flight){
   if(!validWorkingDraft(latest)||!withinDraftLimit(latest)){emit({error:"This schedule could not be saved. Your changes are still open."});return;}
   if(draftFingerprint(latest)===confirmed){emit({dirty:false,error:null});return;}
   flight={action:"save",revision:state.revision,draft:latest,writeId:newId()};
  }
  const sent=flight;
  emit({pending:true,error:null});
  try{
   const result=await request(sent);
   if(stopped)return;
   if(result.revision!==sent.revision+1)throw Error("invalid_schedule");
   confirmed=draftFingerprint(sent.draft);flight=null;confirmedAt=now();
   const dirty=draftFingerprint(latest)!==confirmed;
   emit({revision:result.revision,dirty,pending:false,error:null});
   if(dirty)void pump();
  }catch(error){
   if(stopped)return;
   const conflict=error?.message==="schedule_conflict";
   emit({pending:false,dirty:true,conflict,error:conflict?"This schedule changed in another tab or device. Your unsaved changes are still open.":"Your schedule could not be saved. Your changes are still open."});
  }
 }
 function retry(){
  if(state.phase==="error")return load();
  if(state.conflict)return;
  if(!state.dirty)return load();
  if(!flight&&(!validWorkingDraft(latest)||!withinDraftLimit(latest)))return;
  return pump();
 }
 return {getSnapshot:()=>state,subscribe:fn=>{listeners.add(fn);return()=>listeners.delete(fn);},load,ensureLoaded,stage,retry,stop};
}
