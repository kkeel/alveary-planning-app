import {createWorkingScheduleStore,idleScheduleState,type ScheduleStore,type WorkingScheduleRequest} from "./working-schedule-store.mjs";
import {validWorkingDraft} from "../../supabase/functions/demo-working-schedule/snapshot.mjs";
// Turn on only after the reviewed schema and Edge Function are deployed to development.
export const workingScheduleEnabled=process.env.NEXT_PUBLIC_WORKING_SCHEDULE_SAVING==="true";
type TokenGetter=()=>Promise<string|null>;
let activeMember:string|null=null,store:ScheduleStore|null=null,disconnect:(()=>void)|null=null;
const listeners=new Set<()=>void>();
const broadcast=()=>listeners.forEach(fn=>fn());
export const subscribeWorkingSchedule=(fn:()=>void)=>{listeners.add(fn);return()=>{listeners.delete(fn);};};
export const getWorkingScheduleState=()=>store?.getSnapshot()??idleScheduleState;
export const getWorkingScheduleServerState=()=>idleScheduleState;
export function setWorkingScheduleMember(member:string|null){
 if(activeMember===member)return;
 disconnect?.();store?.stop();store=null;disconnect=null;activeMember=member;broadcast();
}
function tokenMember(token:string){
 try{const part=token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/");return JSON.parse(atob(part)).sub;}catch{return null;}
}
async function requestWorkingSchedule(member:string,getToken:TokenGetter,input:WorkingScheduleRequest){
 const token=await getToken();
 // Guard against a queued request obtaining the next signed-in user's token.
 if(!token||tokenMember(token)!==member)throw Error("not_connected");
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
 if(!url||!key)throw Error("not_connected");
 const response=await fetch(url+"/functions/v1/demo-working-schedule",{method:"POST",cache:"no-store",credentials:"omit",headers:{Authorization:"Bearer "+token,apikey:key,"Content-Type":"application/json"},body:JSON.stringify(input),signal:AbortSignal.timeout(30000)});
 if(response.status===409)throw Error("schedule_conflict");
 if(!response.ok)throw Error("schedule_unavailable");
 const result=await response.json();
 if(!Number.isSafeInteger(result?.revision)||result.revision<0||(input.action==="load"&&result.draft!==null&&!validWorkingDraft(result.draft)))throw Error("invalid_schedule");
 return result;
}
export function getWorkingScheduleStore(member:string,getToken:TokenGetter){
 setWorkingScheduleMember(member);
 if(!store){store=createWorkingScheduleStore(input=>requestWorkingSchedule(member,getToken,input));disconnect=store.subscribe(broadcast);broadcast();}
 return store;
}
