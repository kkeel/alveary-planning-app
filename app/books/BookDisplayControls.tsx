"use client";
import {ListChecks,UsersRound,CalendarDays,DollarSign} from "lucide-react";
import {usePlanningDesk,type BookDisplayField} from "../components/PlanningDeskContext";
const fields=[{id:"preparation",label:"Preparation",Icon:ListChecks},{id:"connections",label:"Connections",Icon:UsersRound},{id:"terms",label:"Terms",Icon:CalendarDays},{id:"costs",label:"Budget",Icon:DollarSign}] as const;
export default function BookDisplayControls(){
 const desk=usePlanningDesk();
 return <div className="bk-display-controls" role="group" aria-label="Show book information">{fields.map(({id,label,Icon})=><button key={id} type="button" aria-pressed={desk.bookDisplay.includes(id)} onClick={()=>desk.toggleBookDisplay(id as BookDisplayField)} title={"Show "+label.toLowerCase()}><Icon size={15} aria-hidden="true"/><span>{label}</span></button>)}</div>;
}
