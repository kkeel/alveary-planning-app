import {BookOpen,Tablet,Headphones,FileText,Book,ListChecks,Minus,Package,House,Save,Printer,CheckCheck,SquareCheck,Clock,CircleAlert,ShoppingCart} from "lucide-react";

/** Shared preparation symbols for resource rows and filters. */
export const formatIcons={physical:BookOpen,ebook:Tablet,audio:Headphones,pdf:FileText,unspecified:Book};
export const readinessIcons={unset:ListChecks,"not-ready":Minus,"in-cart":ShoppingCart,ordered:Package,backordered:Clock,requested:BookOpen,received:House,saved:Save,printed:Printer,complete:CheckCheck,ready:SquareCheck,unavailable:CircleAlert,waiting:Package,mixed:ListChecks};
