import type {ResourceBook} from "./book-relationships.mjs";
import type {BookStatus} from "./book-decisions.mjs";
import type {BookFormat} from "./book-preparation.mjs";
export function smartPreparationDefault(book:ResourceBook,status:BookStatus):{format:BookFormat;method:"purchase"|"have"|"borrow"|"save"|"print"|"free"};
