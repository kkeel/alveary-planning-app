export type BookFormat="physical"|"ebook"|"audio"|"pdf"|"unspecified";
export type AcquisitionMethod="undecided"|"have"|"purchase"|"borrow"|"free";
export type PreparationAction="purchase"|"request"|"save"|"print";
export type PreparationProgress="pending"|"ordered"|"requested"|"received"|"saved"|"printed";
export type PreparationTask={action:PreparationAction;progress:PreparationProgress};
export type FormatPreparation={id:string;format:BookFormat;method:AcquisitionMethod;ready:boolean;quantity:number|null;tasks:PreparationTask[]};
export type BookPreparation={resourceId:string;quickReady:boolean;revision:number;formats:FormatPreparation[]};
export type PreparationCommand=
 | {action:"add_format";formatId:string;format:BookFormat}
 | {action:"add_default";formatId:string}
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
export function preparationSummary(record:BookPreparation|undefined):"ready"|"not-ready"|"ordered"|"requested"|"received";
export function applyPreparation(records:BookPreparation[],resourceId:string,command:PreparationCommand):BookPreparation[];
export function validPreparationSnapshot(value:unknown):value is BookPreparation[];
