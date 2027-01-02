import type {resolveDailyAlignment} from "./daily-alignment.mjs";
type Span={rowSpan:number;colSpan:number};
export type PrintCell=Span&({kind:"empty"}|{kind:"gap";minutes:number}|{kind:"activity";placementId:string;minutes:number;studentIds:string[];shared?:boolean});
export function dailyPrintProjection(input:Parameters<typeof resolveDailyAlignment>[0]):{totals:number[];note:string|null;rows:{offset:number|null;height:number;cells:PrintCell[]}[]};

export function alignedPrintProjection(full:ReturnType<typeof resolveDailyAlignment>,studentIds:string[]):ReturnType<typeof dailyPrintProjection>;
