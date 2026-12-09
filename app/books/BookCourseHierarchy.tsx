"use client";

import { useState, type ReactNode } from "react";
import BookResourceRow from "./BookResourceRow";
import type {GroupedBookCourses,CourseContext} from "./book-course-groups.mjs";
import type {ResourceBook} from "./book-relationships.mjs";

type Density = "compact"|"topics"|"detailed";

/** Native summary remains keyboard-friendly; React remembers whether the
 * member expanded or collapsed this course/topic while they work. */
function Disclosure({
  startOpen,className,summary,children,anchor,
}:{
  startOpen:boolean;className:string;summary:ReactNode;children:ReactNode;anchor?:string;
}) {
  const [open,setOpen]=useState(startOpen);
  return <details className={className} open={open} data-list-anchor={anchor}
    onToggle={event=>setOpen(event.currentTarget.open)}>
    <summary>{summary}</summary>
    {children}
  </details>;
}

/** Subject headings remain visible. Courses reveal their topic assignments,
 * with no redundant Topic layer for a Single-Topic Course. */
export default function BookCourseHierarchy({
  grouped,density,courseByEdition,openCourses=false,memberView=false,
}:{
  grouped:GroupedBookCourses;
  density:Density;
  courseByEdition:Map<string,CourseContext>;
  openCourses?:boolean;
  memberView?:boolean;
}) {
  const renderBooks=(books:ResourceBook[],courseId:string,topicId:string|null)=>{
    const placed=new Set<string>();
    return books.flatMap(book=>{
      if(placed.has(book.id))return [];
      const linkedChoice=book.uses.find(use=>use.chooseOne &&
        books.some(other=>other.id!==book.id &&
          other.uses.some(candidate=>candidate.assignmentId===use.assignmentId)));
      if(linkedChoice){
        const alternatives=books.filter(other=>!placed.has(other.id)&&other.uses.some(use=>
          use.assignmentId===linkedChoice.assignmentId));
        alternatives.forEach(option=>placed.add(option.id));
        return [<div className="bk-choice-group" key={"choice-"+linkedChoice.assignmentId}>
          <div className="bk-choice-heading">
            <span className="bk-book-flag is-choice">CHOOSE ONE</span>
            <div>
              <strong>Choose one book from these alternatives</strong>
              <p>Any one of the books below can meet this recommendation.</p>
            </div>
          </div>
          <div className="bk-choice-books">
            {alternatives.map(item=><BookResourceRow key={item.id}
              book={item} decisionCourseId={courseId} decisionTopicId={topicId} density={density} courseByEdition={courseByEdition}
              showLocation={false} groupedChoice memberView={memberView}/>)}
          </div>
        </div>];
      }
      placed.add(book.id);
      return [<BookResourceRow key={book.id} book={book} decisionCourseId={courseId} decisionTopicId={topicId} density={density}
        courseByEdition={courseByEdition} showLocation={false}
        memberView={memberView}/>];
    });
  };
  // Use the strongest curricular use for a repeated resource. A reference
  // elsewhere must not hide a main/supporting book here. Keep linked choice
  // alternatives in the earliest category occupied by that recommendation.
  const renderResourceGroups=(books:ResourceBook[],courseId:string,topicId:string|null=null)=>{
    // Substitutions stay nested beneath the original recommendation in the browse list.
    // Keep a separate row only if the replacement also has its own independent recommendation.
    const originals=new Set(books.map(b=>b.id));
    books=books.filter(b=>b.uses.some(u=>!u.replacesResourceId||!originals.has(u.replacesResourceId)));
    const category=(book:ResourceBook)=>Math.min(...book.uses.map(use=>
      use.role==="Reference"?2:use.optional?1:0));
    const categories=new Map(books.map(book=>[book.id,category(book)]));
    const choiceMembers=new Map<string,ResourceBook[]>();
    for(const book of books) for(const use of book.uses) if(use.chooseOne) {
      const members=choiceMembers.get(use.assignmentId)??[];
      members.push(book);choiceMembers.set(use.assignmentId,members);
    }
    // Propagate the earliest category across alternatives, even with overlap.
    for(let pass=0;pass<books.length;pass++){
      let changed=false;
      for(const members of choiceMembers.values()){
        const first=Math.min(...members.map(book=>categories.get(book.id)??0));
        for(const book of members) if(categories.get(book.id)!==first){
          categories.set(book.id,first);changed=true;
        }
      }
      if(!changed)break;
    }
    const regular=books.filter(book=>categories.get(book.id)===0);
    const optional=books.filter(book=>categories.get(book.id)===1);
    const references=books.filter(book=>categories.get(book.id)===2);
    return <>
      {renderBooks(regular,courseId,topicId)}
      {optional.length>0 && <section className="bk-resource-category" aria-label="Optional resources">
        <h4>Optional Resources</h4>{renderBooks(optional,courseId,topicId)}
      </section>}
      {references.length>0 && <Disclosure startOpen={density==="detailed"} className="bk-reference-resources"
        summary={<><span>Reference Resources ({references.length})</span><span className="bk-reference-show">Show</span><span className="bk-reference-hide">Hide</span></>}>
        {renderBooks(references,courseId,topicId)}
      </Disclosure>}
    </>;
  };
  return <div className="bk-book-sections bk-course-hierarchy" aria-label="Books by subject, course and topic">
    {grouped.sections.map(section=><section key={section.subject} className="bk-book-subject">
      <div className="bk-subject-heading">
        <h2>{section.subject}</h2>
      </div>
      <div className="bk-course-list">
        {section.courses.map(group=><Disclosure key={group.course.id}
          className="bk-course-group" startOpen={openCourses} anchor={group.course.id}
          summary={<>
            <span className="bk-course-title">{group.course.title}</span>
            <span className="bk-course-meta">
              {group.course.gradeDisplay && <span className="bk-course-grade">
                {group.course.gradeDisplay}
              </span>}
              {group.course.type!=="Combined Course" && <>
                {group.course.gradeDisplay && <span className="bk-course-meta-divider" aria-hidden="true">|</span>}
                <span className="bk-tree-count">{group.count} {group.count===1?"resource":"resources"}</span>
              </>}
            </span>
          </>}>
          <div className="bk-course-contents">
            {group.directBooks.length>0 && <div className="bk-course-direct">
              {group.topics.length>0 && <p className="bk-course-direct-label">Course resources</p>}
              {renderResourceGroups(group.directBooks,group.course.id)}
            </div>}
            {group.topics.map(topic=><Disclosure key={topic.topic.id}
              className="bk-topic-group" startOpen={true}
              summary={<>
                <span className="bk-topic-title">{topic.topic.title}</span>
                <span className="bk-tree-count">{topic.books.length}
                  {topic.books.length===1?" resource":" resources"}</span>
              </>}>
              <div className="bk-topic-books">
                {renderResourceGroups(topic.books,group.course.id,topic.topic.id)}
              </div>
            </Disclosure>)}
          </div>
        </Disclosure>)}
      </div>
    </section>)}
  </div>;
}
