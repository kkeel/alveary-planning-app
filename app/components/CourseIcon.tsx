import type {SVGProps} from "react";
/** The Alveary Courses navigation symbol, with contextual ink. Geometry matches public/brand/navigation/courses.svg. */
export default function CourseIcon({size=16,...props}:SVGProps<SVGSVGElement>&{size?:number}){
 return <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeMiterlimit={10} aria-hidden="true" {...props}><polygon points="5.5 20 18 20 19.5 18.5 19.5 3.5 18 2 5.5 2 5.5 20"/><line x1="9" y1="20" x2="9" y2="22.5"/><line x1="15" y1="2" x2="15" y2="20"/></svg>;
}
