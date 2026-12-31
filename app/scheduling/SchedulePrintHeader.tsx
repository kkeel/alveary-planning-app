import {AlvearyMark} from "../components/ConnectingScreen";

export type SchedulePrintTitle="Weekly Rhythm"|"Daily Rhythm"|"Timetable"|"Time Blocks"|"Weekly Checklist"|"Term Checklist"|"Student Loops"|"Loop Schedule";

export default function SchedulePrintHeader({name,kind,imprint}:{name:string;kind:SchedulePrintTitle;imprint:string}){
 return <header className="sc-time-paper-masthead">
  <div><p className="sc-time-paper-imprint">{imprint}</p><h2>{name}</h2></div>
  <div className="sc-time-paper-brand"><AlvearyMark/><p className="sc-time-paper-kind">{kind}</p></div>
 </header>;
}
