export type BookFormat="physical"|"ebook"|"audio"|"pdf"|"unspecified";
export type AcquisitionMethod="undecided"|"have"|"purchase"|"borrow"|"free";
export type PreparationAction="purchase"|"request"|"save"|"print"|"free";
export type PreparationProgress="pending"|"in-cart"|"ordered"|"requested"|"received"|"saved"|"printed"|"backordered"|"unavailable";
export type PreparationTask={action:PreparationAction;progress:PreparationProgress};
export type FormatPreparation={id:string;format:BookFormat;method:AcquisitionMethod;ready:boolean;quantity:number|null;unitPriceCents?:number|null;paid?:boolean;tasks:PreparationTask[]};
export type BookPreparation={resourceId:string;quickReady:boolean;revision:number;formats:FormatPreparation[]};
export type PreparationCommand=
 | {action:"add_format";formatId:string;format:BookFormat}
 | {action:"add_default";formatId:string}
 | {action:"ensure_smart"|"add_smart";formatId:string;format:BookFormat;method:"purchase"|"have"|"borrow"|"save"|"print"|"free"}
 | {action:"set_paid";formatId:string;paid:boolean}
 | {action:"set_cost";formatId:string;quantity:number;unitPriceCents:number|null}
 | {action:"set_format";formatId:string;format:BookFormat}
 | {action:"replace_task";formatId:string;previousTask:PreparationAction|null;method:AcquisitionMethod|PreparationAction}
 | {action:"remove_format";formatId:string}
 | {action:"set_method";formatId:string;method:AcquisitionMethod}
 | {action:"set_task";formatId:string;task:PreparationAction;progress:PreparationProgress}
 | {action:"remove_task";formatId:string;task:PreparationAction}
 | {action:"format_ready";formatId:string;ready:boolean}
 | {action:"resource_ready";ready:boolean};
export const formatLabels:Readonly<Record<BookFormat,string>>;
export const methodLabels:Readonly<Record<AcquisitionMethod,string>>;
export const taskProgress:Readonly<Record<PreparationAction,PreparationProgress[]>>;
export const progressLabels:Readonly<Record<PreparationProgress,string>>;
export const taskLabels:Readonly<Record<PreparationAction,string>>;
export function isPreparationReady(record:BookPreparation|undefined):boolean;
export function taskComplete(task:PreparationTask):boolean;
export type ReadinessStatus="in-cart"|"unset"|"not-ready"|"ordered"|"backordered"|"requested"|"received"|"saved"|"printed"|"complete"|"ready"|"unavailable"|"waiting"|"mixed";
export const statusColors:Readonly<Partial<Record<ReadinessStatus,string>>>;
export const statusLabels:Readonly<Record<ReadinessStatus,string>>;
export function preparationSummary(record:BookPreparation|undefined):ReadinessStatus;
export function preparationDetails(record:BookPreparation|undefined):{state:ReadinessStatus;counts:{status:ReadinessStatus;count:number}[];colors:string[];readyCount:number;total:number};
export function applyPreparation(records:BookPreparation[],resourceId:string,command:PreparationCommand):BookPreparation[];
export function validPreparationSnapshot(value:unknown):value is BookPreparation[];

export function syncPreparationStatus(records:BookPreparation[],resourceId:string,previous:string|undefined,status:string,defaultMethod?:"purchase"|"have"|"borrow"|"save"|"print"|"free"):BookPreparation[];
export function acquiredBookStatus<T extends string>(record:BookPreparation|undefined,status:T):T|"have"|"borrow";
