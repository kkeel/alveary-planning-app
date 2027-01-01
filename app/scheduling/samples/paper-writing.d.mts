export type PaperWritingPlan={height:number;lines:number;sections:string[]};
export function planPaperWritingSpace(capacity:number,used:number,notes:boolean,planning:boolean):PaperWritingPlan|null;
