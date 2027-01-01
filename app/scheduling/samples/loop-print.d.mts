export type LoopPrintMeasure={id:string;height:number};
export type LoopPrintPage={top:string|null;columns:string[][];bottom:string|null;used:number};
export function planLoopPrintPages(groups:readonly LoopPrintMeasure[],capacity:number,gap?:number):LoopPrintPage[]|null;
export type LoopColorMode="full"|"header";
export type LoopColorOverride=LoopColorMode|"as-shown";
export function loopPaperColorMode(group:{id:string;colorMode?:LoopColorMode},override?:LoopColorOverride):LoopColorMode;
export function planLoopWritingSpace(capacity:number,used:number,notes:boolean,planning:boolean):{height:number;lines:number;sections:string[]}|null;
