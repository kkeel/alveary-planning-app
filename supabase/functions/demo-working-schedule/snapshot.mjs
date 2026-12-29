// Shared wire validation; neither the browser nor the API silently drops malformed data.
const days=["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
const periods=["Morning","Afternoon"];
const isObject=v=>!!v&&typeof v==="object"&&!Array.isArray(v);
const string=v=>typeof v==="string"&&v.length<=100000;
const key=v=>typeof v==="string"&&v.length>0&&v.length<=4000;
const num=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
const one=(arr,v)=>arr.includes(v);
const list=(v,test)=>Array.isArray(v)&&v.length<=20000&&v.every(test);
const dict=(v,test)=>isObject(v)&&Object.keys(v).length<=20000&&Object.entries(v).every(([k,x])=>key(k)&&!["__proto__","constructor","prototype"].includes(k)&&test(x));
const opt=(v,test)=>v===undefined||test(v);
const color=v=>typeof v==="string"&&/^#[a-f0-9]{6}$/i.test(v);
const guidance=v=>one(["Guided","Partly Guided","Independent"],v);
const strings=v=>list(v,key);
const unique=v=>new Set(v).size===v.length;
const ids=v=>strings(v)&&unique(v);
const rows=(v,test)=>list(v,test)&&unique(v.map(x=>x.id));
const fields=(v,allowed)=>isObject(v)&&Object.keys(v).every(k=>allowed.includes(k));
const slot=v=>one(periods,v);
const day=v=>one(days,v);
const arrangement=v=>one(["Separate","Combined"],v);
const intent=v=>fields(v,["minutes","weekly","section","guidance"])&&opt(v.minutes,num)&&opt(v.weekly,num)&&opt(v.section,slot)&&opt(v.guidance,x=>x===null||guidance(x));
const weekday=v=>fields(v,["id","key","day","section","blockId"])&&key(v.id)&&key(v.key)&&day(v.day)&&slot(v.section)&&opt(v.blockId,key);
const loop=v=>fields(v,["id","title","studentId","studentIds","arrangement","color"])&&key(v.id)&&string(v.title)&&opt(v.studentId,key)&&opt(v.studentIds,ids)&&opt(v.arrangement,arrangement)&&opt(v.color,color);
const entry=v=>fields(v,["id","key","loopId","sessionId"])&&key(v.id)&&key(v.key)&&key(v.loopId)&&opt(v.sessionId,key);
const gap=v=>fields(v,["id","studentId","day","section","beforePlacementId","minutes"])&&key(v.id)&&key(v.studentId)&&day(v.day)&&slot(v.section)&&(v.beforePlacementId===null||key(v.beforePlacementId))&&num(v.minutes);
const custom=v=>fields(v,["id","studentId","studentIds","arrangement","title","minutes","guidance","section"])&&key(v.id)&&key(v.studentId)&&opt(v.studentIds,ids)&&opt(v.arrangement,arrangement)&&string(v.title)&&num(v.minutes)&&guidance(v.guidance)&&slot(v.section);
const block=v=>fields(v,["id","title","color","days","section","startGoal"])&&key(v.id)&&string(v.title)&&v.title.trim().length>0&&color(v.color)&&list(v.days,day)&&v.days.length>0&&unique(v.days)&&slot(v.section)&&opt(v.startGoal,x=>typeof x==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x));
const practice=v=>fields(v,["intentions","weekday","loops","entries","hiddenDaily","dailySpacing","customActivities","blocks"])&&dict(v.intentions,intent)&&rows(v.weekday,weekday)&&rows(v.loops,loop)&&rows(v.entries,entry)&&opt(v.hiddenDaily,ids)&&opt(v.dailySpacing,x=>rows(x,gap))&&opt(v.customActivities,x=>rows(x,custom))&&opt(v.blocks,x=>rows(x,block));
const column=v=>fields(v,["width","ids"])&&Number.isInteger(v.width)&&v.width>=1&&v.width<=6&&strings(v.ids);
const layout=v=>list(v,r=>list(r,column));
const planningSection=v=>fields(v,["id","title","kind","view","parentId","color","notes","items"])&&key(v.id)&&string(v.title)&&one(["notes","checklist","bullets"],v.kind)&&one(["Student","Loop","Checklist","Agenda"],v.view)&&(v.parentId===null||key(v.parentId))&&color(v.color)&&string(v.notes)&&rows(v.items,i=>fields(i,["id","text","done"])&&key(i.id)&&string(i.text)&&i.done===false);
const panelAppearance=v=>fields(v,["color","style","title"])&&opt(v.color,color)&&opt(v.style,x=>one(["full","header"],x))&&opt(v.title,string);
const timing=v=>fields(v,["mode","minutes"])&&one(["none","budget","range","average"],v.mode)&&num(v.minutes);
const checklistLayout=v=>fields(v,["position"])&&one(["auto","right","bottom"],v.position);
const top=["version","practice","choices","enabledDays","hiddenDays","boardLayouts","planningSections","seededChecklistStudents","checklistLayouts","loopInstructions","panelColumns","loopDefaultStyles","studentOrder","splitGroups","panelAppearance","loopTiming"];
export function validWorkingDraft(v){
 return fields(v,top)&&v.version===1&&practice(v.practice)&&dict(v.choices,string)&&list(v.enabledDays,day)&&unique(v.enabledDays)&&v.enabledDays.length>0&&list(v.hiddenDays,day)&&unique(v.hiddenDays)&&v.hiddenDays.every(x=>v.enabledDays.includes(x))&&dict(v.boardLayouts,layout)&&rows(v.planningSections,planningSection)&&ids(v.seededChecklistStudents)&&dict(v.checklistLayouts,checklistLayout)&&dict(v.loopInstructions,string)&&dict(v.panelColumns,x=>one(["auto","one","two"],x))&&dict(v.loopDefaultStyles,x=>one(["full","header"],x))&&ids(v.studentOrder)&&dict(v.splitGroups,strings)&&dict(v.panelAppearance,panelAppearance)&&dict(v.loopTiming,timing);
}
export function emptyWorkingDraft(){
 return {version:1,practice:{intentions:{},weekday:[],loops:[],entries:[]},choices:{},enabledDays:days.slice(0,5),hiddenDays:[],boardLayouts:{},planningSections:[],seededChecklistStudents:[],checklistLayouts:{},loopInstructions:{},panelColumns:{},loopDefaultStyles:{},studentOrder:[],splitGroups:{},panelAppearance:{},loopTiming:{}};
}
export function draftFingerprint(v){
 return JSON.stringify(v,(_k,value)=>isObject(value)?Object.fromEntries(Object.keys(value).sort().map(k=>[k,value[k]])):value);
}
export const maxDraftBytes=1800000;
export function withinDraftLimit(v){return new TextEncoder().encode(JSON.stringify(v)).length<=maxDraftBytes;}
