"use client";
import {resourceDecisionIcons} from "../components/resource-decision-icons";
export type Acquisition="use"|"need"|"have"|"borrow";
const choices=[{value:"need",label:"Need"},{value:"have",label:"Have"},{value:"borrow",label:"Borrow"}] as const;
export default function BookAcquisitionChoices({value,onChange,disabled=false}:{value:Acquisition;onChange:(value:Acquisition)=>void;disabled?:boolean}){
 return <div className="bk-acquisition-choices" role="group" aria-label="Book acquisition status">
  <div className="bk-acquisition-options">{choices.map(({value:option,label})=>{const Icon=resourceDecisionIcons[option];return <button type="button" key={option} disabled={disabled} aria-pressed={value===option} data-book-status={option} onClick={()=>onChange(option)}><Icon size={20} aria-hidden="true"/><span>{label}</span></button>;})}</div>
  <button type="button" className="bk-acquisition-later" disabled={disabled} aria-pressed={value==="use"} onClick={()=>onChange("use")}>Decide later</button>
 </div>;
}
