"use client";

import {useEffect,useId,useRef,type ReactNode} from "react";
import FloatingChoiceMenu from "./FloatingChoiceMenu";

/** Keep the existing autosaving editor mounted in its source context while
 * presenting it outside the desk's layout. Nested priority/arrangement menus
 * remain separate portals and must not dismiss the student editor. */
export default function StudentEditorPopup({anchor,title,onDismiss,children}:{
 anchor:HTMLElement|null;title:string;onDismiss:()=>void;children:ReactNode;
}){
 const id=useId();
 const anchorRef=useRef<HTMLElement|null>(anchor);
 anchorRef.current=anchor;
 const dismissRef=useRef(onDismiss);
 dismissRef.current=onDismiss;
 useEffect(()=>{
  if(!anchor)return;
  const frame=requestAnimationFrame(()=>document.getElementById(id)?.querySelector<HTMLElement>("button,input,select")?.focus({preventScroll:true}));
  return ()=>cancelAnimationFrame(frame);
 },[anchor,id]);
 return <FloatingChoiceMenu open={!!anchor} triggerRef={anchorRef} id={id} label={"Students: "+title}
   className="student-editor-popup" onDismiss={()=>{dismissRef.current();anchor?.focus({preventScroll:true});}}
   allowNestedMenus>
   <div className="student-editor-popup-title">{title}</div>
   {children}
 </FloatingChoiceMenu>;
}
