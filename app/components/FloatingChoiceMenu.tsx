"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

/** Portals choice menus out of the Planning Desk's overflow-y:auto container.
 * The popup can never be clipped by the mini desk; it flips or scrolls within
 * the available viewport and stays anchored during scrolling and resize. */
export default function FloatingChoiceMenu({
  open, triggerRef, onDismiss, onBack, id, label, className="", children, fitContent=false, allowNestedMenus=false, align="end",
}:{
  open:boolean; triggerRef:RefObject<HTMLElement|null>; onDismiss:()=>void; onBack?:()=>void;
  id:string; label:string; className?:string; children:ReactNode; fitContent?:boolean; allowNestedMenus?:boolean; align?:"start"|"end";
}){
  const menuRef=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    if(!open) return;
    const menu=menuRef.current;
    const trigger=triggerRef.current;
    if(!menu||!trigger) return;
    // Keep the student window in place as its contents change. Recompute
    // placement only when the trigger moves or the viewport changes.
    let lastAnchor = "";
    function place(){
      const anchor=trigger!.getBoundingClientRect();
      const vpWidth=window.innerWidth, vpHeight=window.innerHeight;
      const pad=8, gap=5;
      const position = [anchor.top,anchor.bottom,anchor.right,vpWidth,vpHeight].join(",");
      if (allowNestedMenus && lastAnchor === position) return;
      lastAnchor = position;
      const width=Math.min(menu!.offsetWidth || 232,vpWidth-pad*2);
      // A capped popup cannot report its natural height from offsetHeight.
      // The filter layout uses an inner scroll area; measure its preferred
      // height without the previous placement constraint before fitting again.
      if(fitContent)menu!.style.maxHeight="none";
      const desired=Math.max(menu!.scrollHeight,menu!.offsetHeight);
      const usable=Math.max(0,vpHeight-pad*2);
      const down=vpHeight-pad-anchor.bottom-gap;
      const up=anchor.top-pad-gap;
      const flip=down < desired && up>down;
      const space=fitContent?Math.max(0,flip?up:down):Math.max(72,flip?up:down);
      const floating=fitContent&&space<Math.min(desired,220);
      const height=Math.min(desired,floating?usable:space,usable);
      const top=floating?Math.max(pad,Math.min(anchor.bottom+gap,vpHeight-pad-height)):flip ? anchor.top-gap-height:anchor.bottom+gap;
      const left=Math.max(pad,Math.min(vpWidth-pad-width,align==="start"?anchor.left:anchor.right-width));
      const limit = allowNestedMenus ? vpHeight-pad-Math.max(pad,top) : height;
      Object.assign(menu!.style,{
        left:left+"px",top:Math.max(pad,top)+"px",
        maxHeight:(fitContent?Math.max(0,height):Math.max(72,limit))+"px",maxWidth:(vpWidth-pad*2)+"px",
        visibility:"visible",
      });
    }
    place();
    // capture=true includes scrolling in nested desks, not just window scroll.
    window.addEventListener("scroll",place,true);
    window.addEventListener("resize",place);
    const observer=typeof ResizeObserver!=="undefined"?
      new ResizeObserver(place):null;
    observer?.observe(menu);
    if(fitContent)for(const child of menu.children)observer?.observe(child);
    return()=>{
      window.removeEventListener("scroll",place,true);
      window.removeEventListener("resize",place);
      observer?.disconnect();
    };
  },[open,triggerRef,fitContent,className,align]);
  useEffect(()=>{
    if(!open) return;
    const outside=(event:PointerEvent)=>{
      if(allowNestedMenus && (event.target as Element)?.closest?.(".floating-choice-menu:not(.student-editor-popup)")) return;
      if(!triggerRef.current?.contains(event.target as Node) &&
        !menuRef.current?.contains(event.target as Node)) onDismiss();
    };
    const escape=(event:KeyboardEvent)=>{
      if(event.key==="Escape"){
        if(allowNestedMenus && Array.from(document.querySelectorAll(".floating-choice-menu")).some(menu=>menu!==menuRef.current))return;
        if(onBack){onBack();return;}
        onDismiss();
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown",outside);
    document.addEventListener("keydown",escape);
    return()=>{
      document.removeEventListener("pointerdown",outside);
      document.removeEventListener("keydown",escape);
    };
  },[open,onDismiss,onBack,triggerRef,allowNestedMenus]);
  return open && typeof document!=="undefined" ? createPortal(
    <div ref={menuRef} id={id}
      className={"priority-control-popover floating-choice-menu "+className}
      role="group" aria-label={label}
      style={{position:"fixed",zIndex:allowNestedMenus?10019:10020,visibility:"hidden",
        right:"auto",bottom:"auto",top:0,left:0,
        maxHeight:"calc(100vh - 16px)",overflowY:fitContent?"hidden":"auto",overscrollBehavior:"contain"}}
      onClick={event=>event.stopPropagation()}>
      {children}
    </div>,document.body
  ):null;
}
