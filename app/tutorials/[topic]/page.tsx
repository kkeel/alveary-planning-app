import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CirclePlay } from "lucide-react";
import { planningTutorials, type PlanningTutorialId } from "../../components/planning-tutorials";
import "../../components/planning-overview.css";

export function generateStaticParams() {
  return Object.keys(planningTutorials).map(topic => ({topic}));
}

export default async function TutorialPage({params}:{params:Promise<{topic:string}>}) {
  const {topic}=await params;
  if (!Object.prototype.hasOwnProperty.call(planningTutorials,topic)) notFound();
  const tutorial=planningTutorials[topic as PlanningTutorialId];
  return <div className="po-member">
    <h1>{tutorial.title}</h1>
    <section className="po-tutorial-preview">
      <CirclePlay size={34} strokeWidth={1.5} aria-hidden="true"/>
      <h2>Coming soon</h2>
      <p>We're preparing new tutorials to help you feel at home with the updated Alveary planning tools. In the meantime, you're welcome to continue exploring and planning at your own pace.</p>
      <Link className="po-tutorial-return" href={"/#po-area-"+tutorial.area}><ArrowLeft size={16} aria-hidden="true"/> Return to planning</Link>
    </section>
  </div>;
}
