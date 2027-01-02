"use client";
export type Day="Monday"|"Tuesday"|"Wednesday"|"Thursday"|"Friday"|"Saturday"|"Sunday";
export const days:readonly Day[]=["Monday","Tuesday","Wednesday","Thursday","Friday"];
export const periods=["Morning","Afternoon"] as const;
type Period=typeof periods[number];
export type Row={editionId?:string;recommendationId?:string;courseContextId?:string;id:string;day:Day;period:Period;recommendationPeriod?:Period|"Either"|null;position:number;title:string;shared?:boolean;minutes:number;minutesPlus:boolean;guidance:"Guided"|"Partly Guided"|"Independent"|null;subject:string|null;note:string|null};
export type Sample={id:string;grade:number;rotation:string;notes:string|null;rows:Row[]};
export function valid(data:unknown):data is {year:string;revision:number;samples:Sample[]} {
 if(!data||typeof data!=="object")return false;
 const v=data as {year?:unknown;revision?:unknown;samples?:Sample[]};
 return v.year==="2027-28"&&Number.isSafeInteger(v.revision)&&Array.isArray(v.samples)&&v.samples.every(s=>s&&typeof s.id==="string"&&Number.isInteger(s.grade)&&s.grade>=1&&s.grade<=12&&typeof s.rotation==="string"&&Array.isArray(s.rows)&&s.rows.length>0&&s.rows.every(r=>r&&typeof r.id==="string"&&days.includes(r.day)&&periods.includes(r.period)&&(r.recommendationPeriod===undefined||[null,"Morning","Afternoon","Either"].includes(r.recommendationPeriod))&&Number.isInteger(r.position)&&typeof r.title==="string"&&(r.shared===undefined||typeof r.shared==="boolean")&&Number.isFinite(r.minutes)&&r.minutes>0&&typeof r.minutesPlus==="boolean"&&[null,"Guided","Partly Guided","Independent"].includes(r.guidance)));
}

type Catalog={year:string;revision:number;samples:Sample[]};
// In-memory only, scoped to the current verified account. No persistent storage.
// Short TTL matches the existing entitlement cache; switching accounts drops the entry.
const ttl=120000;
let current:{owner:string;promise:Promise<Catalog>;expires:number;data?:Catalog}|null=null;
export function clearSampleCatalog(){current=null;}
export function sampleCatalogCached(owner:string){return current?.owner===owner&&current.expires>Date.now()?current.data??null:null;}
export function loadSampleCatalog(owner:string,getAccessToken:()=>Promise<string|null>,force=false):Promise<Catalog>{
 if(!force&&current?.owner===owner&&current.expires>Date.now())return current.promise;
 const entry:{owner:string;promise:Promise<Catalog>;expires:number;data?:Catalog}={owner,expires:Date.now()+ttl,promise:Promise.resolve(null as unknown as Catalog)};
 entry.promise=(async()=>{
  const token=await getAccessToken(),url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if(!token||!url||!key)throw Error("Not configured");
  const payload=JSON.parse(atob(token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/")));
  if(payload.sub!==owner)throw Error("Account changed");
  const response=await fetch(url+"/functions/v1/demo-sample-schedules",{method:"POST",headers:{Authorization:"Bearer "+token,apikey:key,"Content-Type":"application/json"},body:"{}",cache:"no-store",credentials:"omit",signal:AbortSignal.timeout(25000)});
  if(!response.ok)throw Error("Unavailable");
  const result=await response.json();if(!valid(result))throw Error("Invalid catalog");
  entry.data=result;return result;
 })().catch(error=>{if(current===entry)current=null;throw error;});
 current=entry;return entry.promise;
}
