"use client";

import { useLayoutEffect, useRef } from "react";

/** Retain a visible top-level curriculum course when a global density switch
 * changes all preceding row heights. Hidden topic/book content falls back to
 * its course heading, rather than trying to restore a nonexistent row. */
export function useListPosition(revision:number, toolbarSelector:string) {
  const pending=useRef<{id:string;offset:number}|null>(null);
  function toolbarBottom() {
    const toolbar=document.querySelector<HTMLElement>(toolbarSelector);
    return Math.max(0,toolbar?.getBoundingClientRect().bottom??0);
  }
  function capture() {
    pending.current=null;
    const edge=toolbarBottom();
    if(edge>=window.innerHeight) return;
    const rows=Array.from(document.querySelectorAll<HTMLElement>("[data-list-anchor]"));
    const row=rows.find(item=>{
      const rect=item.getBoundingClientRect();
      return rect.bottom>edge && rect.top<window.innerHeight;
    });
    if(!row || !row.dataset.listAnchor) return;
    const top=row.getBoundingClientRect().top;
    pending.current={id:row.dataset.listAnchor,offset:Math.max(0,top-edge)};
  }
  useLayoutEffect(()=>{
    const anchor=pending.current;
    pending.current=null;
    if(!anchor) return;
    const row=Array.from(document.querySelectorAll<HTMLElement>("[data-list-anchor]"))
      .find(item=>item.dataset.listAnchor===anchor.id);
    if(!row) return;
    const delta=row.getBoundingClientRect().top-toolbarBottom()-anchor.offset;
    if(Math.abs(delta)>1) window.scrollBy({top:delta,behavior:"instant"});
  },[revision]);
  return capture;
}
