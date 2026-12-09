"use client";
import {useState} from "react";
import {useDemoPlan} from "../components/DemoPlanContext";
import {BookOpen} from "lucide-react";
import {subjectColor} from "../courses/legacy-subject-colors.mjs";
import type {ResourceBook} from "./book-relationships.mjs";
import covers from "./book-cover-map.json";
import catalog from "./catalog-resources-preview.json";
import curriculum from "../courses/catalog-preview.json";
import "./resource-cover.css";
const editions=new Map(curriculum.courses.map(c=>[c.editionId,c.subject]));
const publishedSubjects=new Map<string,string>();
for(const a of catalog.assignments){const subject=editions.get(a.editionId);if(subject)for(const id of a.resourceIds)if(!publishedSubjects.has(id))publishedSubjects.set(id,subject);}
export default function ResourceCover({book,mini=false,subject,shelf=false}:{book:Pick<ResourceBook,"id"|"title"|"author">;mini?:boolean;subject?:string;shelf?:boolean}){
 const [failed,setFailed]=useState(false);
 const plan=useDemoPlan();
 const legacyId=(covers.legacyResourceIds as Record<string,string>)[book.id];
 const local=(covers.newCoverIds as string[]).includes(book.id);
 const src=local?"/book-covers/"+encodeURIComponent(book.id)+".webp":legacyId?covers.imageBase+encodeURIComponent(legacyId)+".webp":null;
 // A cover identifies the resource, not the row's current subject. Resolve from the same workspace connections in every view.
 const firstUse=plan.privateBooks?.uses.filter(u=>u.resourceId===book.id).slice().sort((a,b)=>a.id.localeCompare(b.id))[0];
 const primarySubject=firstUse&&(curriculum.courses.find(c=>c.id===firstUse.courseId)?.subject??plan.customCourses.find(c=>"custom:"+c.id===firstUse.courseId)?.subject);
 const tone=publishedSubjects.get(book.id)??primarySubject??subject;
 const color=tone?subjectColor(tone):"#7e937e";
 const rgb=color.slice(1).match(/../g)?.map(x=>parseInt(x,16))??[126,147,126];
 const luminance=rgb.map(x=>{const v=x/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
 return <span className={"bk-cover"+(mini?" is-mini":"")+(shelf?" is-shelf":"")} aria-hidden="true">
 {src&&!failed?<img src={src} alt="" loading="lazy" decoding="async" onError={()=>setFailed(true)}/>:<span className="bk-generated-cover" style={{backgroundColor:color,color:luminance>.179?"#161a16":"#fff"}}><span className="bk-generated-frame">{!mini&&<strong className={book.title.length>35?"is-long-title":undefined}>{book.title}</strong>}{shelf&&book.author&&<small>{book.author}</small>}<BookOpen size={mini?11:18} strokeWidth={1.25}/></span></span>}
 </span>;
}
