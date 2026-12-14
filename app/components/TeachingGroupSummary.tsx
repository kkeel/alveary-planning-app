import { UsersRound } from "lucide-react";
import type { ReactNode } from "react";

export default function TeachingGroupSummary({groups,renderStudent}:{groups:{key:string;combined:boolean;students:{id:string;displayName:string}[]}[];renderStudent?:(student:{id:string;displayName:string})=>ReactNode}){
 return <span className="teaching-group-summary">{groups.map((group,index)=><span key={group.key} className="teaching-group-part">
  {index>0&&<span className="teaching-group-separator"> / </span>}
  {group.combined&&<UsersRound size={13} aria-label="Teach together" role="img"/>}
  {group.students.map((student,i)=><span key={student.id}>{i>0?", ":""}{renderStudent?renderStudent(student):student.displayName}</span>)}
 </span>)}</span>;
}
