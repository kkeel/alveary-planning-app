export const weekdays=["Monday","Tuesday","Wednesday","Thursday","Friday"];
export const sections=["Morning","Afternoon"];
export const emptySchedule=()=>({intentions:{},weekday:[],loops:[],entries:[]});
export const intentKey=(activity,source)=>JSON.stringify([activity,source]);
export function changeIntent(state,key,patch){
 return {...state,intentions:{...state.intentions,[key]:{...state.intentions[key],...patch}}};
}
export function addWeekday(state,id,key,day,section){
 if(!weekdays.includes(day)||!sections.includes(section)||state.weekday.some(p=>p.id===id))return state;
 return {...state,weekday:[...state.weekday,{id,key,day,section}]};
}
export function moveWeekday(state,id,day,section){
 if(!weekdays.includes(day)||!sections.includes(section))return state;
 const p=state.weekday.find(p=>p.id===id);
 if(!p||p.day===day&&p.section===section)return state;
 return {...state,weekday:[...state.weekday.filter(p=>p.id!==id),{...p,day,section}]};
}
export function removeWeekday(state,id){return {...state,weekday:state.weekday.filter(p=>p.id!==id)};}
export function reorderWeekday(state,id,delta){
 const i=state.weekday.findIndex(p=>p.id===id);
 if(i<0)return state;
 const p=state.weekday[i],peers=state.weekday.filter(x=>x.day===p.day&&x.section===p.section);
 const target=peers[peers.findIndex(x=>x.id===id)+delta];
 if(!target)return state;
 const j=state.weekday.indexOf(target),weekday=[...state.weekday];
 [weekday[i],weekday[j]]=[weekday[j],weekday[i]];
 return {...state,weekday};
}
export function addLoop(state,id,title){
 if(!title.trim()||state.loops.some(l=>l.id===id))return state;
 return {...state,loops:[...state.loops,{id,title:title.trim()}]};
}
export function addLoopEntry(state,id,key,loopId){
 if(!state.loops.some(l=>l.id===loopId)||state.entries.some(e=>e.id===id))return state;
 return {...state,entries:[...state.entries,{id,key,loopId}]};
}
export function removeLoopEntry(state,id){return {...state,entries:state.entries.filter(e=>e.id!==id)};}
export function reorderLoop(state,id,delta){
 const i=state.entries.findIndex(e=>e.id===id);
 if(i<0)return state;
 const peers=state.entries.filter(e=>e.loopId===state.entries[i].loopId);
 const target=peers[peers.findIndex(e=>e.id===id)+delta];
 if(!target)return state;
 const j=state.entries.indexOf(target),entries=[...state.entries];
 [entries[i],entries[j]]=[entries[j],entries[i]];
 return {...state,entries};
}
export function dayRows(state,day,section){return state.weekday.filter(p=>p.day===day&&p.section===section);}
export function loopRows(state,loopId){return state.entries.filter(e=>e.loopId===loopId);}
