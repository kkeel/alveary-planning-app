"use client";
import {GraduationCap,UsersRound} from "lucide-react";
import type {SharedBookConnections} from "./book-student-groups.mjs";

export default function BookLedgerConnections({connections,fallbackPaths,visible}:{
 connections?:SharedBookConnections;fallbackPaths:string[];visible:boolean;
}){
 const paths=[...new Set(connections?.paths.length?connections.paths:fallbackPaths)];
 const students=connections?.students??[];
 const shared=paths.length>1||students.length>1;
 if(!paths.length&&!students.length)return null;
 const content=<div className="bk-ledger-connection-fields">
  {paths.length>0&&<div className="bk-ledger-connection-field"><GraduationCap size={13} aria-hidden="true"/><div aria-label="Courses and topics">{paths.map(path=><span key={path}>{path}</span>)}</div></div>}
  {students.length>0&&<div className="bk-ledger-connection-field"><UsersRound size={13} aria-hidden="true"/><div aria-label="Students">{students.map(student=>student.displayName).join(", ")}</div></div>}
 </div>;
 if(visible)return <div className="bk-ledger-connections">{shared&&<strong className="bk-ledger-shared-label">↔ Shared</strong>}{content}</div>;
 if(!shared)return null;
 return <details className="bk-school-shared bk-ledger-connections">
  <summary><strong>↔ Shared</strong><span>{paths.length} {paths.length===1?"course/topic":"courses/topics"} · {students.length} {students.length===1?"student":"students"}</span></summary>
  {content}
 </details>;
}
