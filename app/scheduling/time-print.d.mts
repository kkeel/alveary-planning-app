export type PrintClockLesson<T>={row:T;start:number;end:number;visibleStart:number;visibleEnd:number;continued:boolean;continues:boolean};
export type PrintClockWindow<T,D extends string>={start:number;end:number;ticks:number[];cells:{day:D;minutes:number;lessons:PrintClockLesson<T>[]}[]};
export function printClockWindows<T,D extends string>(section:{start:number;end:number;cells:{day:D;minutes:number;lessons:{row:T;start:number;end:number}[]}[]},limit?:number):PrintClockWindow<T,D>[];
export type TrueScaleClockWindow<T,D extends string>={start:number;end:number;ticks:number[];cells:{day:D;minutes:number;lessons:(PrintClockLesson<T>&{showLabel:boolean})[]}[]};
export function trueScaleWindows<T extends {id:string},D extends string>(timeline:{start:number;end:number;sectionStarts:number[];cells:{day:D;minutes:number;lessons:{row:T;start:number;end:number}[]}[]},capacity:number,minimumMinutes:Record<string,number>):TrueScaleClockWindow<T,D>[]|null;

export function omitEmptyScaleWindows<T extends {start:number;end:number;cells:{lessons:unknown[]}[]}>(windows:T[]):(T&{skippedBefore?:{start:number;end:number}})[];

export type RhythmPageSlice<P extends string>={period:P;start:number;end:number};
export function planRhythmPages<P extends string>(sections:{period:P;rows:number;heading:number;slotHeight?:number}[],slotHeight:number,capacity:number,gap?:number):RhythmPageSlice<P>[][]|null;

export function planBlockPages<P extends string>(sections:{period:P;heading:number;rowHeights:number[]}[],capacity:number,gap?:number):RhythmPageSlice<P>[][]|null;

export function exposedEndRanges(start:number,end:number,neighbors:readonly {visibleStart:number;visibleEnd:number}[]):[number,number][];
