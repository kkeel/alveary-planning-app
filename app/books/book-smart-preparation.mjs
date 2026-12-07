// Public-safe overrides: no private retailer URLs. Confirm against catalog on refresh.
const physicalPurchaseIds=new Set(["reck83vnthUJiTTeH","recX8vRZdK0XUkN7k","recVeOwNBE3xaEBx5","recNXZsYNWre6W43n","rectemMHiANQuzgEm"]);
export function smartPreparationDefault(book,status){
 const purchase=physicalPurchaseIds.has(book.id)||book.links?.some(l=>/^Option [12]$/i.test(l.label));
 const audio=/audiobook/i.test(book.formats??"")&&!book.print;
 const digital=book.save||book.print||/pdf/i.test(book.title??"");
 const format=purchase||!digital?"physical":audio?"audio":"pdf";
 if(status==="have")return {format,method:"have"};
 if(status==="borrow")return {format:"physical",method:"borrow"};
 if(purchase)return {format:"physical",method:"purchase"};
 if(book.print)return {format:"pdf",method:"print"};
 if(book.save)return {format:audio?"audio":"pdf",method:"save"};
 if(book.links?.some(l=>l.label==="Free")&&!book.isbn)return {format:"pdf",method:"free"};
 return {format:"physical",method:"purchase"};
}
