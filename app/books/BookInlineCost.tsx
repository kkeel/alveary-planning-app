"use client";
import {useState} from "react";
import type {FormatPreparation,PreparationCommand} from "./book-preparation.mjs";
export default function BookInlineCost({format,title,onChange}:{format:FormatPreparation;title:string;onChange:(c:PreparationCommand)=>void}){
 const [editing,setEditing]=useState(false);
 const [qty,setQty]=useState("");
 const [price,setPrice]=useState("");
 const [error,setError]=useState(false);
 const quantity=format.quantity??1;
 const cents=format.unitPriceCents??null;
 const begin=()=>{setQty(String(quantity));setPrice(cents===null?"":(cents/100).toFixed(2));setError(false);setEditing(true);};
 const save=()=>{const q=Number(qty),p=price.trim(),n=p===""?null:Math.round(Number(p)*100);
 if(!Number.isInteger(q)||q<1||q>999||(p!==""&&(!/^\d+(\.\d{1,2})?$/.test(p)||n===null||!Number.isSafeInteger(n)||n<0||n>99999999))){setError(true);return;}
 if(q!==quantity||n!==cents)onChange({action:"set_cost",formatId:format.id,quantity:q,unitPriceCents:n});
 setEditing(false);setError(false);};
 return <div className="bk-inline-cost" onBlur={e=>{if(editing&&!e.currentTarget.contains(e.relatedTarget))save();}} onKeyDown={e=>{if(e.key==="Enter"&&editing){e.preventDefault();save();}if(e.key==="Escape"){e.preventDefault();setEditing(false);setError(false);}}}>
 {editing?<span className="bk-inline-cost-edit"><input autoFocus aria-label={title+": quantity"} aria-invalid={error} inputMode="numeric" value={qty} onChange={e=>setQty(e.target.value)}/><span>× $</span><input aria-label={title+": estimated unit price"} aria-invalid={error} inputMode="decimal" placeholder="Price" value={price} onChange={e=>setPrice(e.target.value)}/><button type="button" aria-label="Save cost" onMouseDown={e=>e.preventDefault()} onClick={save}>✓</button></span>:<button type="button" className="bk-inline-cost-summary" onClick={begin} aria-label={title+": edit quantity and estimated unit price"}>{quantity} × {cents===null?"Add price":"$"+(cents/100).toFixed(2)}</button>}
 <strong className="bk-inline-cost-total">{cents===null?"—":"$"+(quantity*cents/100).toFixed(2)}</strong>
 {error&&<span role="alert" className="sr-only">Enter a quantity from 1 to 999 and a nonnegative price with up to two decimal places.</span>}
 </div>;
}
