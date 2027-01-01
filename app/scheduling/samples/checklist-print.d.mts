export type ChecklistPart={day:number;slices:{section:number;start:number;end:number}[]};
export type ChecklistPage={columns:ChecklistPart[][];used:number};
export type ChecklistDayMeasure={day:number;height:number;heading:number;sections:{height:number;heading:number;rows:number[]}[]};
export function planChecklistPages(days:ChecklistDayMeasure[],capacity:number,columnCount:number,gap?:number):ChecklistPage[]|null;
