import type {ResourceBook} from "./book-relationships.mjs";
import type {BookPreparation} from "./book-preparation.mjs";
import type {BookPersonalFilters} from "./book-personal-filters.mjs";
export function preparationBookGroups(books:ResourceBook[],records:BookPreparation[],filters?:Partial<BookPersonalFilters>):{id:string;label:string;books:ResourceBook[]}[];
