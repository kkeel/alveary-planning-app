import {days,type Day,type Row,type Sample} from "./sample-catalog-client";
export type PaperRow=Row&{totalGroupId?:string;clockStart?:number;clockEnd?:number};
export type PrintPlanningSection={id:string;title:string;kind:"notes"|"checklist"|"bullets";color:string;notes:string;items:{id:string;text:string;done:boolean}[]};
export type PrintPlanningRow={width:number;sections:PrintPlanningSection[]}[];
export type PaperSchedule=Pick<Sample,"id">&{rows:PaperRow[];grade?:number;name?:string;days?:readonly Day[];dayColors?:Partial<Record<Day,string>>;totalGroups?:{id:string;title:string;color?:string}[];builderTime?:boolean;columnLabels?:Record<string,string>;planning?:{label:string;rows:PrintPlanningRow[]}[]};
export const paperName=(schedule:PaperSchedule)=>schedule.name??"Grade "+schedule.grade;
export const paperImprint=(schedule:PaperSchedule)=>schedule.name!==undefined?"Alveary · Schedule":"Alveary · Sample schedule";
export const paperDays=(schedule:PaperSchedule)=>schedule.days??days;
export const paperSharedLabel=(schedule:PaperSchedule)=>schedule.name!==undefined?"Shared lessons":"Shared across grades";
export function paperPlannerWeeks(week:readonly Day[]){return Array.from({length:Math.ceil(week.length/3)},(_,i)=>week.slice(i*3,i*3+3));}
