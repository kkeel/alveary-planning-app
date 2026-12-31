export type PrintClockLesson<T>={row:T;start:number;end:number;visibleStart:number;visibleEnd:number;continued:boolean;continues:boolean};
export type PrintClockWindow<T,D extends string>={start:number;end:number;ticks:number[];cells:{day:D;minutes:number;lessons:PrintClockLesson<T>[]}[]};
export function printClockWindows<T,D extends string>(section:{start:number;end:number;cells:{day:D;minutes:number;lessons:{row:T;start:number;end:number}[]}[]},limit?:number):PrintClockWindow<T,D>[];
