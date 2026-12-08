"use client";
import type {ReactNode} from "react";
import {UsersRound} from "lucide-react";
import CourseIcon from "../components/CourseIcon";
import type {SharedBookConnections} from "./book-student-groups.mjs";

export default function BookLedgerConnections({connections,fallbackPaths,visible,trailing,showCourses=true,showStudents=true,fullColumns=false}:{
 connections?:SharedBookConnections;fallbackPaths:string[];visible:boolean;trailing?:ReactNode;showCourses?:boolean;showStudents?:boolean;fullColumns?:boolean;
}){
 const paths=[...new Set(connections?.paths.length?connections.paths:fallbackPaths)];
 const students=connections?.students??[];
 const shared=paths.length>1||students.length>1;
 if(fullColumns)return <div className="bk-full-metadata-grid">{showCourses&&<div className="bk-full-meta-courses" aria-label="Courses and topics">{paths.map(path=><span key={path}>{path}</span>)}</div>}{showStudents&&<div className="bk-full-meta-students" aria-label="Students">{students.map(student=>student.displayName).join(", ")}</div>}{trailing}</div>;
 if(!paths.length&&!students.length)return trailing?<div className="bk-ledger-metadata">{trailing}</div>:null;
 const content=<div className="bk-ledger-connection-fields">
  {showCourses&&paths.length>0&&<div className="bk-ledger-connection-field"><CourseIcon size={13} aria-hidden="true"/><div aria-label="Courses and topics">{paths.map(path=><span key={path}>{path}</span>)}</div></div>}
  {showStudents&&students.length>0&&<div className="bk-ledger-connection-field"><UsersRound size={13} aria-hidden="true"/><div aria-label="Students">{students.map(student=>student.displayName).join(", ")}</div></div>}
 </div>;
 if(visible)return <div className="bk-ledger-connections">{shared&&<strong className="bk-ledger-shared-label">↔ Shared</strong>}<div className="bk-ledger-metadata">{content}{trailing}</div></div>;
 if(!shared)return trailing?<div className="bk-ledger-metadata">{trailing}</div>:null;
 return <div className="bk-ledger-metadata"><details className="bk-school-shared bk-ledger-connections">
  <summary><strong>↔ Shared</strong><span>{paths.length} {paths.length===1?"course/topic":"courses/topics"} · {students.length} {students.length===1?"student":"students"}</span></summary>
  {content}
 </details>{trailing}</div>;
}
