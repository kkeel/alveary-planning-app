export type LoopPrintMeasure={id:string;height:number};
export type LoopPrintPage={top:string|null;columns:string[][];bottom:string|null;used:number};
export function planLoopPrintPages(groups:readonly LoopPrintMeasure[],capacity:number,gap?:number):LoopPrintPage[]|null;
