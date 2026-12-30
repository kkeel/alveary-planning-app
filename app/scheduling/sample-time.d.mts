import type {Row,Day} from "./sample-catalog-client";
export type SampleArrangement="original"|"suggested";
export type SampleTimedLesson={row:Row;start:number;end:number};
export type SampleTimeCell={day:Day;lessons:SampleTimedLesson[];start:number;end:number;minutes:number};
export type SampleTimeSection={id:string;title:string;period:"Morning"|"Afternoon";color:string;cells:SampleTimeCell[];start:number;end:number;height:number};
export const sampleBlockDefinitions:ReadonlyArray<Pick<SampleTimeSection,"id"|"title"|"period"|"color">>;
export function sampleBlockId(row:Row,arrangement:SampleArrangement):string;
export function projectSampleTime(rows:Row[],days:readonly Day[],arrangement:SampleArrangement,morningStart:number,afternoonStart:number):SampleTimeSection[];
