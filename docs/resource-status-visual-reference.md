# Resource status visual reference

## Verified legacy source (2026–27)

Read-only source: [course-picker at e7c319d4ac4114962c605104c61ff8375d2fec83](https://github.com/kkeel/course-picker/tree/e7c319d4ac4114962c605104c61ff8375d2fec83).
- [Tracker acquisition icon mapping](https://github.com/kkeel/course-picker/blob/e7c319d4ac4114962c605104c61ff8375d2fec83/js/tracker.js#L165-L179)
- [Tracker CSS](https://github.com/kkeel/course-picker/blob/e7c319d4ac4114962c605104c61ff8375d2fec83/css/tracker.css)
- [Original readiness assets](https://github.com/kkeel/course-picker/tree/e7c319d4ac4114962c605104c61ff8375d2fec83/img/status-icons)

Acquisition and readiness were distinct. Preserve their meanings; Have does not imply Ready, Borrow does not imply Requested, and Need does not imply Ordered or Purchase.

| Legacy acquisition | Symbol | Source key |
| --- | --- | --- |
| Already own | 🏠 | own |
| Purchase | 🛒 | purchase |
| Library | 📚 | library |
| Save | 💾 | save |
| Print | 🖨️ | print |
| E-book | 💻 | ebook |
| Audiobook | 🎧 | audiobook |

The acquisition icons used a neutral background rgba(222,225,210,0.58). Legacy kind icons were 📖 physical / 💻 digital.

| Readiness | Color | Background | Border | Copied local asset |
| --- | --- | --- | --- | --- |
| Not Ready | #a0a6be | rgba(160,166,190,0.24) | rgba(160,166,190,0.62) | /status-icons/status-not-ready.svg |
| Requested | #c07669 | rgba(192,118,105,0.24) | rgba(192,118,105,0.62) | /status-icons/status-requested.svg |
| Ordered | #d1b358 | rgba(209,179,88,0.32) | rgba(209,179,88,0.70) | /status-icons/status-ordered.svg |
| Received | #7F3A82 | rgba(127,58,130,0.22) | rgba(127,58,130,0.58) | /status-icons/status-received.svg |
| Ready | #6db4b2 | rgba(109,180,178,0.28) | rgba(109,180,178,0.70) | /status-icons/status-ready.svg |

## 2027–28 initial book decisions

Member-approved labels: Use, Have, Need, Borrow, Not Using. Unreviewed is the default/no decision, with a separate Clear decision action for reversal.

| Choice | Meaning | Proposed icon mapping (review before UI implementation) |
| --- | --- | --- |
| Use | Confirm; leave acquisition unchanged/undecided | Check (new) |
| Have | Confirm; resource available | House, reuse legacy own concept |
| Need | Confirm; resource must be obtained, not necessarily purchased | Shopping cart legacy purchase concept is only an analogy; prefer neutral book-plus to avoid implying purchase |
| Borrow | Confirm; borrowing intended | Books/library legacy concept |
| Not Using | Exclude current curricular use, retain other contexts | X (new) |

Reuse the compact SharedPriorityEditor / FloatingChoiceMenu pattern: single icon-sized trigger, menu heading, one short label and icon per row, selected checkmark, clear decision separated; no Done button. Persist on selection with accessible pending/error handling. Exact new icon/selection colors are proposals, not claims about legacy assets. Preserve subject-based confirmation tones, use legacy readiness palette only for actual readiness states.

Main My Books includes unreviewed and excluded recommendations; excluded rows reduce to struck-through title, reversible status and expandable details. Mini desk shows confirmed uses in subject/course/topic hierarchy and permits the same edits. Shared ordinary resources recognize confirmation across eligible planned contexts; optional/Choose One uses require deliberate contextual choices. Contextual exclusion never deletes other uses. Budget later deduplicates resource acquisitions. Add All fills unreviewed regular resources without overriding choices. No toolbar/filter changes without explicit design approval. Student editor compactness is deferred.

This reference PR copies assets and documents decisions only; no live status controls, database changes or persistence implementation.
