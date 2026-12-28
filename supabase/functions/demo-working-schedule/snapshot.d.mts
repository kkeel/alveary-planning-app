import type {ScheduleState,ColumnLayout} from "../../../app/scheduling/organization.mjs";
export type DraftSection={id:string;title:string;kind:"notes"|"checklist"|"bullets";view:"Student"|"Loop"|"Checklist"|"Agenda";parentId:string|null;color:string;notes:string;items:{id:string;text:string;done:boolean}[]};
export type WorkingDraft={
 version:1;practice:ScheduleState;choices:Record<string,string>;enabledDays:string[];hiddenDays:string[];
 boardLayouts:Record<string,ColumnLayout>;planningSections:DraftSection[];seededChecklistStudents:string[];
 checklistLayouts:Record<string,{position:"auto"|"right"|"bottom"}>;loopInstructions:Record<string,string>;
 panelColumns:Record<string,"auto"|"one"|"two">;loopDefaultStyles:Record<string,"full"|"header">;studentOrder:string[];
 splitGroups:Record<string,string[]>;panelAppearance:Record<string,{color?:string;style?:"full"|"header";title?:string}>;
 loopTiming:Record<string,{mode:"none"|"budget"|"range"|"average";minutes:number}>;
};
export function validWorkingDraft(v:unknown):v is WorkingDraft;
export function emptyWorkingDraft():WorkingDraft;
export function draftFingerprint(v:unknown):string;
export const maxDraftBytes:number;
export function withinDraftLimit(v:unknown):boolean;
