"use client";
import { ConnectingScreen } from "./ConnectingScreen";
import {createContext,useContext,useEffect,useState,type ReactNode} from "react";
import type courseFixture from "../../tests/fixtures/catalog-preview.json";
import type bookFixture from "../../tests/fixtures/catalog-resources-preview.json";
type Course=typeof courseFixture.courses[number]&{schedulingMethod?:"Use all"|"Choose one"|"From topics"};
type Book=typeof bookFixture.resources[number];
export type CourseCatalog=Omit<typeof courseFixture,"courses">&{courses:Course[]};
export type BookCatalog=typeof bookFixture;
type Curriculum={revision:number;courses:CourseCatalog;books:BookCatalog};
const Context=createContext<Curriculum|null>(null);
export function useCurriculum(){const value=useContext(Context);if(!value)throw Error("Curriculum provider required");return value;}
function valid(value:Curriculum){
 return Number.isInteger(value?.revision)&&value.courses?.releaseYear==="2027-28"&&value.books?.year==="2027-28"&&Array.isArray(value.courses.courses)&&value.courses.courses.length>0&&Array.isArray(value.courses.topicLinks)&&Array.isArray(value.courses.choiceGroups)&&Array.isArray(value.books.resources)&&value.books.resources.length>0&&Array.isArray(value.books.assignments)&&value.books.resources.every(b=>!Object.hasOwn(b,"discount")&&!Object.hasOwn(b,"discountCode")&&Array.isArray(b.links)&&(!b.memberOnly||b.links.length===0));
}
export function CurriculumProvider({children}:{children:ReactNode}){
 const [value,setValue]=useState<Curriculum|null>(null),[error,setError]=useState(false),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();let active=true;
  async function load(){
   try{
    const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if(!url||!key)throw Error("Not configured");
    const response=await fetch(url+"/functions/v1/public-curriculum",{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:"{}",cache:"no-store",credentials:"omit",signal:controller.signal});
    if(!response.ok)throw Error("Catalog unavailable");
    const data=await response.json();
    if(!valid(data))throw Error("Invalid catalog");
    if(active){setValue(data);setError(false);}
   }catch{if(active)setError(true);}
  }
  void load();return()=>{active=false;controller.abort();};
 },[attempt]);
 if(!value)return <ConnectingScreen
   title={error ? "Curriculum temporarily unavailable" : "Loading the curriculum"}
   message={error ? "Your saved plan is unchanged. Please try again." : "Getting the current school-year courses and books ready."}
   onRetry={error ? () => { setError(false); setAttempt(n => n + 1); } : undefined}
 />;
 return <Context.Provider value={value}>{children}</Context.Provider>;
}
