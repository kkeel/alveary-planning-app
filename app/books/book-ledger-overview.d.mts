import type {ResourceBook} from "./book-relationships.mjs";
import type {BookPreparation} from "./book-preparation.mjs";
import type {BookPersonalFilters} from "./book-personal-filters.mjs";
import type {GroupedBookCourses} from "./book-course-groups.mjs";
export type LedgerQuick="all"|"ready"|"progress"|"attention"|"planning"|"purchase"|"print"|"save"|"borrow"|"ordered"|"order-pending"|"received"|"backordered"|"saved"|"printed"|"unavailable"|"requested"|"priced"|"unpriced";
export type LedgerOverviewItem={resourceId:string;formatId:string|null;status:string;method:string|null;estimate:number|null;progress?:string};
export function ledgerOverviewItems(books:ResourceBook[],records:BookPreparation[],filters:BookPersonalFilters):LedgerOverviewItem[];
export function ledgerQuickMatch(item:LedgerOverviewItem,key:LedgerQuick):boolean;
export function filterLedgerGroups(grouped:GroupedBookCourses,ids:Set<string>):GroupedBookCourses;
