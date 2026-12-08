"use client";
import {useState,useRef} from "react";
import {CheckCircle,Circle} from "lucide-react";
import type {FormatPreparation,PreparationCommand} from "./book-preparation.mjs";
const money=(c:number)=>"$"+(c/100).toFixed(2);
export default function BookInlineCost({format,title,onChange}:{format:FormatPreparation;title:string;onChange:(c:PreparationCommand)=>void}){
 const [editing,setEditing]=useState<"quantity"|"price"|null>(null);
 const [draft,setDraft]=useState("");
 const finished=useRef(false);
 const purchase=format.tasks[0]?.action==="purchase"||(!format.tasks[0]&&format.method==="purchase");
 const paid=format.paid??["ordered","received"].includes(format.tasks[0]?.progress);
 const quantity=format.quantity??1,cents=format.unitPriceCents??null;
 const parsed=draft.trim()===""?null:Math.round(Number(draft)*100);
 const valid=editing==="quantity"?/^\d+$/.test(draft)&&Number(draft)>=1&&Number(draft)<=999: draft.trim()===""||(/^\d+(\.\d{1,2})?$/.test(draft.trim())&&parsed!==null&&Number.isSafeInteger(parsed)&&parsed>=0&&parsed<=99999999);
 const q=editing==="quantity"&&valid?Number(draft):quantity;
 const p=editing==="price"&&valid?parsed:cents;
 const begin=(field:"quantity"|"price")=>{finished.current=false;setDraft(field==="quantity"?String(quantity):cents===null?"":(cents/100).toFixed(2));setEditing(field);};
 const save=()=>{if(finished.current||!editing)return;if(!valid)return;finished.current=true;if(q!==quantity||p!==cents)onChange({action:"set_cost",formatId:format.id,quantity:q,unitPriceCents:p});setEditing(null);};
 const cancel=()=>{finished.current=true;setEditing(null);};
 const editor=(field:"quantity"|"price")=><input className={"bk-inline-cost-input is-"+field} autoFocus onFocus={e=>e.target.select()} aria-label={title+(field==="quantity"?": quantity":": unit price")} aria-invalid={!valid} inputMode={field==="quantity"?"numeric":"decimal"} value={draft} placeholder={field==="price"?"Price":undefined} onChange={e=>setDraft(e.target.value)} onBlur={()=>{if(valid)save();else cancel();}} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();save();}else if(e.key==="Escape"){e.preventDefault();cancel();}}}/>;
 return <div className="bk-inline-cost">
 <span className="bk-inline-cost-expression">
 {editing==="quantity"?editor("quantity"):<button type="button" className="bk-inline-cost-summary is-quantity" onClick={()=>begin("quantity")} aria-label={title+": edit quantity"}>{quantity}</button>}
 <span className="bk-cost-times" aria-hidden="true">×</span>
 {editing==="price"?<span className="bk-inline-price-input"><span aria-hidden="true">$</span>{editor("price")}</span>:<button type="button" className="bk-inline-cost-summary is-price" onClick={()=>begin("price")} aria-label={title+": edit unit price"}>{cents===null?"Add price":money(cents)}</button>}
 </span>
 <strong className="bk-inline-cost-total">{p===null?"—":money(q*p)}</strong>
 {purchase&&<button type="button" className="bk-payment-toggle" aria-pressed={paid} aria-label={title+(paid?": mark unpaid":": mark paid")} title={paid?"Paid — mark unpaid":"Unpaid — mark paid"} onClick={()=>onChange({action:"set_paid",formatId:format.id,paid:!paid})}>{paid?<CheckCircle size={12}/>:<Circle size={12}/>}</button>}
 {editing&&!valid&&<span role="alert" className="sr-only">Enter a quantity from 1 to 999 or a nonnegative price with up to two decimal places.</span>}
 </div>;
}
