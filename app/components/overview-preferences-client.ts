// Serialize requests within a browser tab so rapid navigation cannot overtake
// earlier saves, and an Overview load observes pending navigation writes.
export type OverviewAction = "load" | "set_tracking" | "set_task" | "set_page" | "set_section" | "set_progress_details";
export type OverviewSnapshot = { tracking:boolean; done:string[]; lastPage:string|null; open:string|null; progressDetails:boolean };
type TokenGetter = () => Promise<string|null>;
let pending:Promise<unknown> = Promise.resolve();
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
  const next=pending.then(run,run);
  pending=next.catch(()=>{});
  return next;
}
