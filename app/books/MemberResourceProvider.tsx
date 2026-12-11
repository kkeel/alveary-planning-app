"use client";
import {createContext,useContext,useEffect,useState,type ReactNode} from "react";
import {usePlannerAuth} from "../components/PlannerAuthProvider";
type Link={label:string;url:string};
type ProtectedResource={id:string;discount:string|null;discountCode:string|null;links:Link[]};
type Snapshot={userId:string;resources:Map<string,ProtectedResource>;expires:number};
const Context=createContext<Map<string,ProtectedResource>>(new Map());
const empty=new Map<string,ProtectedResource>();
export function MemberResourceProvider({children}:{children:ReactNode}){
 const {status,userId,getAccessToken}=usePlannerAuth();
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
 const [generation,setGeneration]=useState(0);
 useEffect(()=>{
  if(status!=="signed-in"||!userId){setSnapshot(null);return;}
  let active=true;
  const controller=new AbortController();
  const refresh=()=>{setSnapshot(null);setGeneration(n=>n+1);};
  const visible=()=>{if(document.visibilityState==="visible")refresh();};
  let timer=window.setTimeout(refresh,60000);
  document.addEventListener("visibilitychange",visible);
  async function load(){
   try{
    const token=await getAccessToken(),url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if(!token||!url||!key)throw Error("Unavailable");
    const response=await fetch(url+"/functions/v1/member-curriculum-resources",{method:"POST",headers:{Authorization:"Bearer "+token,apikey:key,"Content-Type":"application/json"},body:"{}",cache:"no-store",credentials:"omit",signal:controller.signal});
    if(!response.ok)throw Error("Unavailable");
    const value=await response.json();
    if(value.schoolYear!=="2027-28"||!Array.isArray(value.resources))throw Error("Invalid response");
    const rows=new Map<string,ProtectedResource>();
    for(const r of value.resources){
     if(!/^rec[A-Za-z0-9]{14}$/.test(r.id)||!Array.isArray(r.links))throw Error("Invalid resource");
     rows.set(r.id,{id:r.id,discount:typeof r.discount==="string"?r.discount:null,discountCode:typeof r.discountCode==="string"?r.discountCode:null,links:r.links.filter((l:Link)=>typeof l.label==="string"&&typeof l.url==="string"&&/^https:\/\//.test(l.url))});
    }
    if(active){window.clearTimeout(timer);setSnapshot({userId:userId!,resources:rows,expires:Date.now()+60000});timer=window.setTimeout(refresh,60000);}
   }catch{if(active)setSnapshot(null);}
  }
  void load();
  return()=>{active=false;controller.abort();window.clearTimeout(timer);document.removeEventListener("visibilitychange",visible);};
 },[status,userId,getAccessToken,generation]);
 return <Context.Provider value={status==="signed-in"&&snapshot?.userId===userId&&snapshot.expires>Date.now()?snapshot.resources:empty}>{children}</Context.Provider>;
}
export function useMemberResources(){return useContext(Context);}
export function useMemberResource(id:string){return useMemberResources().get(id);}
