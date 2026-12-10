// Serialize requests within a browser tab so rapid navigation cannot overtake
// earlier saves, and an Overview load observes pending navigation writes.
export type OverviewAction = "load" | "set_tracking" | "set_task" | "set_page" | "set_section" | "set_progress_details";
export type OverviewSnapshot = { tracking:boolean; done:string[]; lastPage:string|null; open:string|null; progressDetails:boolean };
type TokenGetter = () => Promise<string|null>;
let pending:Promise<unknown> = Promise.resolve();
// Track queued checklist writes independently of mounted pages. A later
// successful write must not conceal an earlier failed write.
type SaveState={pending:number;error:string|null;confirmed:boolean};
const initialSaveState:SaveState={pending:0,error:null,confirmed:false};
let saveState=initialSaveState;
const listeners=new Set<()=>void>();
const failures=new Set<string>();
let activeMember:string|null=null;
let generation=0;
export function subscribeOverviewSave(listener:()=>void){listeners.add(listener);return ()=>{listeners.delete(listener);};}
export function getOverviewSaveState(){return saveState;}
export function getOverviewServerSaveState(){return initialSaveState;}
function publishSave(patch:Partial<SaveState>){saveState={...saveState,...patch};listeners.forEach(fn=>fn());}
export function setOverviewSaveMember(member:string|null){
  if(activeMember===member)return;
  activeMember=member;generation++;failures.clear();saveState=initialSaveState;listeners.forEach(fn=>fn());
}

export function requestOverview(getAccessToken:TokenGetter,action:OverviewAction,value?:boolean,taskKey?:string|null):Promise<OverviewSnapshot> {
  // Capture the caller token request now, not after an account switch.
  const auth=getAccessToken();
  const run=async()=>{
    const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
    const apiKey=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const token=await auth;
    if(!url||!apiKey||!token) throw new Error("not_connected");
    const response=await fetch(url+"/functions/v1/demo-plan-overview",{method:"POST",cache:"no-store",credentials:"omit",headers:{"Authorization":"Bearer "+token,"apikey":apiKey,"Content-Type":"application/json"},body:JSON.stringify({action,value,taskKey})});
    if(!response.ok) throw new Error("overview_unavailable");
    const data:unknown=await response.json();
    if(!data||typeof data!=="object"||!("tracking" in data)||typeof data.tracking!=="boolean"||!("done" in data)||!Array.isArray(data.done)||!data.done.every(v=>typeof v==="string")||!("lastPage" in data)||(data.lastPage!==null&&typeof data.lastPage!=="string")||!("open" in data)||(data.open!==null&&typeof data.open!=="string")) throw new Error("invalid_overview");
    return {tracking:data.tracking,done:data.done as string[],lastPage:data.lastPage,open:data.open,progressDetails:"progressDetails" in data && data.progressDetails===true};
  };
  // Attach rejection handling immediately even when other requests are queued.
  void auth.catch(()=>{});
  const tracked=action==="set_tracking"||action==="set_task"||action==="set_progress_details";
  const requestGeneration=generation;
  const failureKey=action+":"+(taskKey??"");
  if(tracked)publishSave({pending:saveState.pending+1});
  const next=pending.then(run,run);
  const observed=next.then(data=>{
    if(requestGeneration===generation){
      if(tracked){failures.delete(failureKey);publishSave({confirmed:true,error:failures.size?"Some checklist changes could not be saved.":null});}
      // Explicit recovery loads reconcile the displayed checklist with the server.
      // Do not dismiss a prior failed save just because another view loads.
    }
    return data;
  },error=>{
    if(tracked&&requestGeneration===generation){failures.add(failureKey);publishSave({error:"A checklist change could not be saved."});}
    throw error;
  }).finally(()=>{
    if(tracked&&requestGeneration===generation)publishSave({pending:Math.max(0,saveState.pending-1)});
  });
  pending=observed.catch(()=>{});
  return observed;
}

export function acknowledgeOverviewSaveError(){failures.clear();publishSave({error:null});}
