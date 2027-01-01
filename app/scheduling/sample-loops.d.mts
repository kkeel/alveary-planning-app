import type {Row} from "./sample-catalog-client";
export type SampleLoopActivity={id:string;row:Row;entries:Row[]};
export type SampleLoopGroup={id:string;title:string;color:string;activities:SampleLoopActivity[]};
export function projectSampleLoops(rows:readonly Row[],shown?:readonly Row["period"][]):SampleLoopGroup[];
