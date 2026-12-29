# Approved Alveary visual palette and content-first design guardrails

**Owner-supplied reference:** November 20, 2026.  
**Applies to:** New Alveary planning application (`kkeel/alveary-planning-app`), across Courses, Books, Supplies, Planning Desk, Overview, and future member pages.  
**Status:** **Design reference for future changes.** This document does not approve a redesign of the working Course List or automatically change existing CSS, user preferences, or records.

> **Design goal:** A calm, recognizable Alveary planning workspace in which members can understand the curriculum and *why* each book was selected before making decisions. Use Alveary-approved colors, including derived saturation and transparency; preserve the painstakingly tuned course/subject selection hierarchy.

## 1. Approved core Alveary palette — exact supplied values

**Use these hex values as supplied.** Case differences in hex digits are immaterial. New neutral colors should be selected from this list or derived by different saturation levels, transparency/opacity, or controlled mixtures from it, not invented ad hoc.

| Family | Approved swatches |
| --- | --- |
| Dark green | `#596e5e` · `#7b8b7f` · `#9da89f` · `#bdc5bf` |
| Light green | `#adb58f` · `#bec5a6` · `#ced3bc` · `#dee1d2` |
| Tan | `#babbac` · `#cecfbd` · `#e0e1d2` · `#e8e9e2` |
| Cream | `#f4eed9` · `#f6f2e1` · `#faf7ed` · `#fbfbf9` |
| Black / gray | `#262b26` · `#3b413b` · `#505650` · `#666d66` · `#d2d6d2` · `#e5e8e5` |

**Optional reference, not an automatic additional core color:** Slate Blue `#556F8C` (owner labeled **Other Options**). Get explicit design approval before introducing it as a new primary UI or semantic status color.

### Proposed use guidance (not newly approved mappings)

These are application suggestions built from the **approved** colors, not claims that a particular swatch was assigned a precise function by the owner:

| Need | Prefer approved candidates |
| --- | --- |
| Main page / warm browsing canvas | `#faf7ed` or `#f6f2e1` |
| Very light integrated detail area | `#fbfbf9` or a transparent approved cream/tan |
| Primary title/body text | `#262b26` or `#3b413b` |
| Secondary text | `#505650`, `#666d66` (check contrast) |
| Navigation / quiet action accent | `#596e5e`, `#7b8b7f` |
| Restrained dividers / outlines | `#e5e8e5`, `#d2d6d2`, `#e0e1d2` |
| Gentle interactive wash | Low-opacity approved green/tan/subject color |

Avoid introducing unrelated off-brand greens, gray-greens, cream-whites or border colors merely because they look close. A shade must either be an approved hex, a hue-consistent variation in saturation, a documented transparency/mix derived from approved palette values, or an existing deliberately retained legacy exception pending review.

### Derived saturation, transparency and accessibility

- **Allowed:** different **saturation levels** of the same approved color, as well as transparency/opacity and mixtures of approved palette and approved subject colors (`color-mix(in srgb, var(--alveary-subject) 12%, transparent)`, RGBA alpha, etc.). Saturation changes are allowed even for an opaque surface; they are **not limited to transparent overlays**. This lets us tune visual intensity without inventing unrelated hues.
- **Keep the approved base hue as the reference** when adjusting saturation. Any additional change to lightness should serve legibility, visual hierarchy or an existing established state—not accidentally introduce a different hue. Where helpful, define shared derived tokens rather than slightly different one-off colors.
- **Keep subject identity and established status meaning intact:** lower-saturation or low-opacity backgrounds, medium-opacity borders/rails, and stronger selected-state markers may all derive from the **same original subject color**. The original exact subject hex remains the semantic anchor; do not silently weaken the existing saturated selection state.
- **Check the final appearance** over both warm cream backgrounds and any light surfaces. A low-contrast subject color (especially Life Skills yellow/light subjects) should not be used as small text without adequate dark ink.
- **Accessibility:** text contrast, discernible focus, hover, selected, disabled and error states matter more than matching a single low-contrast tint. Use an approved darker ink with a subject-tinted background when needed. Do not rely on color alone to communicate planned/selected status.
- Use shared CSS tokens/components for repeated patterns rather than hard-coding slightly different hex values into each page. Existing palette-related CSS may still contain legacy/provisional exceptions—see §5.

## 2. Approved curriculum subject colors — exact supplied values

These are **semantic identity colors for subjects**, not general-purpose decoration.

| Subject | Exact hex | Note from supplied reference |
| --- | --- | --- |
| Architecture | `#a0a6be` | |
| Art | `#907061` | |
| Bible | `#964945` | |
| Citizenship | `#62765c` | |
| English | `#9b5b7b` | “Audiobook” was annotated in the owner's list |
| Geography | `#4d8da2` | |
| History | `#6b6bbf` | |
| Latin | `#5a5373` | |
| Life Skills | `#d1b358` | “video” was annotated in the owner's list |
| Literature | `#c07669` | |
| Math | `#6d7eaa` | “ebook” was annotated in the owner's list |
| Modern Language | `#6db4b2` | |
| Music | `#9e6bac` | |
| Physical Education | `#bd855e` | |
| Science & Alt. Science | `#96a767` | Same hue for both |

**Authoritative implemented subject mapping:** `app/courses/legacy-subject-colors.mjs` already contains these exact colors, including `Alt. Science Options` mapped to Science. Reuse the existing `subjectColor()` helper or a shared equivalent; don't create a separate palette for Books or Supplies. The code also contains **Basic Supplies `#5A5D66`** and an unknown-subject fallback `#7e937e`: these are **pre-existing legacy exceptions**, not additions to the newly supplied approved palette. Keep compatibility until explicitly reviewed, but do not treat them as authorization for more off-brand colors.

The owner's annotations “Audiobook,” “video,” and “ebook” are preserved here verbatim; **do not infer from them that the English, Life Skills, or Math subject color should be reused as a universal media-format icon color** without a separate confirmed design decision.

## 3. Non-negotiable information visibility

### Course List

- **Course and topic descriptions, published recommendations, scheduling/grade guidance and tips are decision-making content**, not decorative filler.
- On first-visit browsing, a member must be able to encounter the substantive description/guidance **without having to know to open an obscure second layer**. The intended default experience is information-rich; an intentional Compact view may hide details.
- Preserve title/info-click disclosure and independent close/reopen behavior so returning members can reduce density when they want.
- **Do not trade away description visibility simply to make the row look tidier.** A design that feels cleaner but encourages choosing courses without understanding them is a regression.
- The current app and earlier design notes have evolving Compact / Expanded / Detailed defaults. Treat the owner's November 20 priority—**details available prominently by default**—as the product direction; verify existing behavior before changing initial defaults or saved preferences. No silent preference migration as part of unrelated visual work.

### Book List

- **Why Alveary chose the book is essential content.** Book rationales and **member-facing notes from lesson plan writers** must not be lost, truncated into meaninglessness, hidden behind a second detail accordion by default, or dropped from the data pipeline.
- Default browsing should display a **readable, substantive book rationale** alongside the cover, title/author, purchasing/format choices, term and course/topic relationship. Use an information-rich default (Detailed or an equivalent visible-rationale presentation); Compact is a deliberate alternative.
- Member-facing writer notes (edition differences, page-reference warnings, format guidance, where/how it is used, etc.) should remain easy to see **in the relevant assignment context**, not silently collapsed into generic book metadata. Preserve any privacy/publication restrictions on source notes and links.
- Full text is more important than forcing every book into a uniform height. Use breathing room, hierarchy, soft surfaces, selective disclosure for *secondary* metadata, and sensible line widths rather than hiding the rationale.
- Preserve Subject → Course → Topic → Resources as a natural discovery path and By Book as an alternate; single-topic courses do not need a redundant Topic layer.
- Same title may be visibly repeated across relevant course/topic locations; **My Books and Budget** remain consolidated household planning views, not duplicate purchase obligations.
- **Member-only resource titles remain visible in public Explore Books, but external resource links for those titles remain absent from the public data** until an authorized member route is implemented.

### Across planning pages

- The browsing surface is for understanding/exploring; the connected Planning Desk is for organizing. Familiarity, useful guidance and optional progressive disclosure should outweigh minimizing vertical page length.
- Use content hierarchy and spacing rather than piling up rails, chevrons, outlines and badges. **But never remove established meaning or guidance to reduce visual noise.**
- Compact / Expanded / Detailed describes information density; grouping By Course / By Book and scope My Plan / Book List are separate controls.
- Do not introduce a redesign that silently changes course selection, shared-topic parent context, priority statuses, student assignment, ownership, or budget calculations.

## 4. Protect the existing Course List visual hierarchy

The Course List's subject-sensitive states and hover interactions were iteratively tuned. **Treat the existing implementation as protected behavior until a separately reviewed visual experiment demonstrates a better outcome.**

- Preserve the distinction among directly selected **full subject saturation**, inherited/partially planned **lighter subject washes**, neutral/unselected entries, and excluded choices.
- Preserve subject-colored cue/rail/heading behavior, independent hover targets, toolbar-only neutral/subject hover rules, shared-topic indicator semantics, and accessible selection affordances.
- **Don't mass-replace the Course List's white card/surface backgrounds with warm cream** just to match the Book List. Warm backgrounds change the perceived strength of transparent subject tints and can upset contrast/meaning. Prototype side-by-side with the real selection colors first.
- Keep the page-level integration we like in Books and the legible course/topic structure we like in Courses without automatically making every row identical.
- Preserve the Planning Desk as a distinct working area and retain its responsive/mini/full controls.

Existing behavior references (read these before editing):
- `docs/quiet-subject-colored-course-list-actions.md`
- `docs/subject-colored-disclosure-and-desk-headers.md`
- `docs/planning-icon-button-rules.md`
- `docs/choice-group-contrast-and-desk-subject-inset.md`
- `app/courses/legacy-subject-colors.mjs`

## 5. Workflow and implementation rules for future pages/PRs

1. **Start with this reference** and the current palette/subject helper before writing new page styles.
2. **Reuse exact approved swatches** or hue-consistent saturation variants, opacity variants and documented mixes derived from them. For a color introducing a different/unapproved hue (rather than a valid saturation variant), provide a specific accessibility/functional justification, label it an exception, and seek review rather than introducing it silently.
3. Favor **shared semantic tokens** (page, surface, ink, subdued text, divider, action, subject) in one location when a color application is stable; do not replace the approved subject mapping with approximate values.
4. Inspect the working Course List's **highlighting and hierarchy** before adjusting global backgrounds, cards, selected-state tints or icon control styles. Changes to those areas need screenshot comparison and explicit acceptance.
5. Check first-visit **default information visibility** for both Courses and Books. Test how a brand-new member encounters full course description and substantive book rationale **without an extra discovery step**; then verify opt-in compact, title/info expand and return-member saved preferences.
6. Compare changes side-by-side across Course List, Book List, portable Planning Desk and full Planning, including subject examples with dark and light colors, a shared topic, a long rationale, and narrow mobile/drawer layout.
7. Verify keyboard/focus, contrast and selected-state semantics over **both existing light/white and proposed warmer surfaces**. Do not regress the established course/subject status rules.
8. Keep publishing/privacy rules independent of colors and layouts—never expose restricted source URLs through the public book preview.

### Existing implementation is not fully normalized yet

The current `app/globals.css` contains provisional tokens such as `--ink: #282c28`, `--surface: #fffdfa`, `--muted: #69716b`; other CSS files have close-but-not-approved variants. They are **not retroactively approved** by their presence in the code. This document establishes the target design palette for **new work and a future deliberate palette audit**, not a license to sweep-replace existing styles without design and contrast review. Any CSS normalization should be handled in a separate PR with visual regression checks.

**Review principle:** Rationale/description visibility and established selection meaning are required functionality. Uniform-looking pages are a secondary goal.

## 6. Shared planning workspace shell (December 2026)

- Course List is the master pattern for page heading, toolbar spacing, sticky controls and responsive behavior; Books and future Supplies reuse the shell, not independent layouts.
- Keep the approved horizontal rail clamps (370–465px expanded navigation, 370–520px collapsed) and the 810px available-workspace drawer breakpoint. Vertical changes are not a reason to change those widths.
- On signed-in list pages the optional contextual Companion sits above the portable desk. Preserve minimized/closed preferences across pages. Public browsing has neither private desk nor Companion. Full Planning is an intentional workspace, not a duplicate portable rail.
- A single sticky right rail owns the available viewport height; the Companion has a bounded share, the desk takes the remaining space, and only panel bodies scroll. Headers/tabs stay accessible. Short content need not stretch. Closing/minimizing guidance releases space. On narrow screens only one overlay is open, and scroll locks must release when the drawer closes or becomes inline.
- The primary personal tab comes first and is the first-visit default: Courses My Plan / Think Tank; Books My Books / Budget; Supplies My Supplies / Budget (future). Preserve deliberate saved preferences and the full Course Planning comparison.
- Future follow-up: shared sticky list toolbar, consistent display modes, shared curriculum order, and actual book preparation/budget decisions. These are not delivered by the rail foundation alone.

Browser acceptance: long Courses and Books lists; long and empty desk contents; Companion open/minimized/closed; last desk item reachable without moving the page; navigation expanded/collapsed; short desktop window; narrow drawer open/close and resize; keyboard focus; public views and full Planning remain unaffected.

### Shared list chrome and density (PR #148)
Courses and Books use the same sticky toolbar, List/Planning switch, detail switch, grade/country controls, mobile filter disclosure and heading conventions. Books adds a term filter and retains scope navigation and course-focus links. Keep book-specific cover rows and curriculum notes. Compact closes the course hierarchy, Expanded opens courses/topics with the same compact book rows, Detailed opens the same hierarchy with complete book details. Explicitly choosing even the currently selected density resets manual disclosures; manual disclosure remains available between mode changes. Preserve saved mode preferences and public Detailed defaults. Supplies should follow the same contract. No horizontal rail sizing or curriculum sorting changes belong to this slice.

### List refinements following #148
Compact retains collapsed course headings; opening a course shows covers, titles, authors, scope and permitted purchase links. Expanded opens the course hierarchy automatically but shows identical limited book rows to manually opened Compact courses; neither shows rationale, notes or other full details until the member explicitly opens the book. Both modes offer View Details / Hide Details on visible book rows. Detailed stays unchanged. Subject preferences follow the member between lists, but an explicit course/topic focus takes precedence. Global density changes should retain the visible course position where possible; collapsed content falls back to its course heading. Full Book Planning initially shows related Budget beside My Books (or related books beside Budget), with the existing hide control and narrow-screen stacking.

### Shared curriculum and resource order (PR #150)
Use `app/courses/curriculum-order.mjs` for subject ordering, course presentation sort with source Plan Sort and ID tie-breakers, and contextual topic order. This preserves approved Course List ordering without changing Airtable. Resource category takes precedence within each course/topic: regular (main/supporting), optional, reference. Within each category explicit Display Order comes first and overrides Term Sort; otherwise use Term Sort, first assigned term fallback, then title/ID. Preserve choice recommendations as groups and retain strongest contextual use when a resource repeats. Reference Resources is disclosed within each relevant course/topic (open in Detailed, collapsed in Expanded and opened Compact). Consolidated household preparation and reference grouping in My Books is a subsequent feature. Course-choice wrappers remain a Course List presentation feature.

### Sticky scope navigation
Keep My Books / Book List scope switching adjacent to the density controls inside the shared sticky list toolbar, with natural wrapping. Global left navigation replaces redundant ordinary page-header links; explicit course/topic focus may retain its contextual return link. Browse Book List explicitly clears grade, country, subject, term and search filters so the full catalog is visible. Return to My Books restores the previous filters during the same mounted page visit. Scope switching never changes saved curriculum selections or detail preferences.

Member-facing book scope names are My Books (planned curriculum) and Book List (full catalog on entry, optionally filtered afterward); use Browse Book List / Return to My Books for reciprocal scope navigation. Public Explore Books and Book Planning retain their distinct titles.

### Shared toolbar position invariance
At the same available workspace width, keep List/Planning and Compact/Expanded/Detailed in the established Course List positions. Page-specific actions must append to the common controls, not redistribute them with space-between or move them toward the opposite edge. A wrapper around density and scope inherits the trailing auto margin of the original density control; its inner density switch has no auto margin. Permit natural wrapping where space genuinely runs out. Review both pages side by side at matching widths before approving toolbar changes.

### Book decision menu and legacy status assets
See [Resource status visual reference](resource-status-visual-reference.md) for the original acquisition symbols, readiness colors and copied SVG assets, and the proposed five-choice compact Book status menu. Reuse FloatingChoiceMenu and the priority menu's compact interaction pattern; do not alter shared toolbar placement or student assignment controls in this slice.

### Shell-wide reuse first (December 4, 2026)
The Course List is the master visual and interaction pattern for every shell region, including the mini desk. Reuse its subjectColor helper, pd-subject heading/toggle/wash/edge conventions, hierarchy, disclosure, independent hover targets and action/menu sizing. Prefer shared components over parallel styling; page-specific differences must serve functionality. Do not redistribute shared toolbar controls or change widths without explicit approval. Book decisions must use the same authenticated session, canonical family/year workspace, save feedback and secure persistence as course decisions; no browser-only simulated saving. The initial hierarchy/style slice preserves read-only recommendations until secure status writes are implemented and verified.

### Book desk density parity
Keep subject chevrons only; course/topic titles themselves toggle disclosure. Match Book List density semantics in My Books: Compact collapses courses; Expanded reveals course/topic resource summaries including covers, authors, scope and safe links; Detailed reveals full resource information. Manual title disclosure is available in every mode. Desk density preference is independent of browsing, default Expanded, and uses the same shared header switch. Retain covers until separately reviewed. Group alternatives rather than repeat their lists; keep the read-only recommendations until secure decisions are delivered.

### Mini book desk refinement
Keep covers, but place resource roles inside opened details only in the mini desk. The title and familiar neutral info icon toggle the same detail state; no View Details text in mini rows. Append the term selector to the existing fixed density header, without moving or resizing the density switch; wrap when needed. Budget retains term access. Main browsing and full workspace controls remain unchanged.

### Book desk contextual rails and single disclosure
Reuse the Course List's subject-edge rail, but attach it only to the immediate parent of books: topic resources get a topic rail, direct course resources get a course rail. Never wrap topic rails in an enclosing course rail. If a course contains both direct resources and topics, use separate sibling resource groups. Empty groups have no rail. No extra chevrons. In portable Compact, only one manually opened course at a time; in Compact and Expanded only one book's full details at a time across the desk, keyed by course/topic appearance rather than resource alone. Expanded retains all summary rows; Detailed allows all details with independent collapse. Leave main browsing and full workspace disclosure unchanged.

### Book status palette and action alignment (approved December 4, 2026)
Owner approved Option B: Use soft sage (#e3e9df / #596e5e), Have soft teal (#dcece7 / #38786e), Need soft gold (#f4ecd3 / #8d722e), Borrow soft slate-violet (#e7e7f0 / #696b8e), Not Using muted gray (#e5e8e5 / #666d66). These explicit semantic color exceptions are limited to book acquisition/decision controls; subject colors and legacy readiness symbols retain their separate meanings. Unreviewed uses the existing neutral control. Preserve icons and accessible labels, and strengthen hover without changing status hue. Purchase links stay inside the content column, aligned to the rationale right edge in the main Book List and full Planning view. In the narrow mini desk, align purchase links left beneath the title/author, regardless of status. Personal tools occupy the separate trailing column on both surfaces. No new shared widths, toolbar redistribution or persistence changes. Review at narrow and wide sizes.

### Book term picker (December 4, 2026)
One compact floating picker in the existing term slot: All terms, Used in (T1–T3), New for (T1–T3). Closed labels are explicit. Preserve existing persisted numeric terms as Used in, independent list/desk state, fixed density positions, and existing widths. New for calculates earliest household use over assigned planned curriculum before display filters; contextual exclusions do not contribute. Unreviewed optional/alternative recommendations do not advance household acquisition timing. Confirmed desk uses confirmed resources only. Public/all-catalog/focused browsing uses local curricular first use rather than unrelated catalog courses. No status/student filter or bulk addition in this slice; overdue earlier-term needs remain visible through All terms.

### Inline preparation (December 7, owner approved)
Main list retains only readiness/decision buttons; portable and full Planning render editable lines below scope or all visible details. Shared 27px action geometry, flat two-choice Ready/Prep menu. Add default Physical/Purchase/Needed atomically. No empty inline plus; tiny plus only after a format exists. Keep format/task identity for budget, no student assignments. Temporary focus can show all terms in desk without altering saved term preference; explicit return. No rail width changes.

### Inline preparation polish (December 7, owner approved)
One visible line per format record; no per-format add control or preparation rail; immediate remove; a single tiny plus after existing lines. Unspecified preparation uses muted checklist; tracked readiness retains current symbols until separate rollup review. Info is unboxed, and prep colors match across list and desk. Main list offers Ready/Prep when empty and Ready/View Prep when tracked; View Prep focuses without creating another format. Stable insertion order must survive refresh and device changes. Existing test data with multiple tasks is not required to be migrated losslessly, but do not delete unrelated records. No width changes.

### Preparation column alignment (December 7)
Use identical responsive grid tracks for all inline prep rows, with a fixed 64px status track capped at 28% of available width, equal format/method tracks, and 16px remove track. Cap the preparation block at 320px to keep full Planning compact. Never let selected status text resize neighboring columns; keep existing line heights and desk widths.

### Preparation readiness family (owner approved December 7)
Six visible methods: Purchase, Borrow, Have, Save, Print, Free Access. Request is internal borrow action; undecided remains internal compatibility only. Add Backordered (gold) for purchase and Unavailable (muted brick #b75d55) for purchase/borrow/save/free. Saved/Printed share Received purple, not Ready teal. Uniform statuses use consistent outline icons; mixed completed actions use purple double check, mixed Ordered/Backordered use gold package; different stage colors show distinct stable segments. Accessible hover title includes exact counts and ready total. Preserve existing layout and API authorization.

### Preparation focus and long status labels (December 7)
A Book List jump is consumed once the intended preparation select mounts. Subsequent optimistic saves and server snapshots do not steal focus. Preserve the temporary term override and manual course/subject disclosure. Status track increases to 82px, capped at 34% of available width; no change to overall 320px cap, row height, or desk dimensions.

### Readiness hover summary (December 7)
Replace native tooltip with compact portaled neutral progress preview: exact status colors, one count per status, ready/total footer. Unspecified and quick Ready use a simple label without invented counts. Keyboard focus opens preview; Escape dismisses; touch uses existing click menu. Hover and menu do not overlap; no changes to preparation logic or geometry.

### Book mini desk default density (December 7, owner approved)
First-time and missing-preference Book mini desk starts Expanded; preserve explicit saved Compact, Expanded and Detailed preferences. Main Book List and course defaults remain unchanged.

### Personal book filters (December 7)
Append one compact My filters control after existing tools; preserve their order and geometry. Independent main My Books and portable/full desk preferences. Reuse portaled choice menu and neutral selected colors. Exact effective student and contextual decision matching; no change to first-needed term or saved plan. Confirmed desk omits unreviewed/excluded choices. No public filters tied to private records.

### Consolidated personal filter menu (owner approved December 7)
Replace standalone Terms with My filters in the same slot on member My Books and portable/full desk; public/catalog/course-focus retain public-safe term picker. Each category initially shows its current selection only (All by default); one expanded section at a time, options visible only on click, immediate selection, collapse on closing. Preserve single term Used in/New for semantics and multi-select students/decisions. Reset includes term. No toolbar reordering or desk resizing.

### Responsive filter navigation (owner approved December 7)
Replace vertical accordion with two-pane category/selection popover on roomy desktop surfaces (420px preferred width), single-pane overview/drill-down in narrow mini desk and mobile (250px preferred width). Preserve term logic and immediate selections. Category summaries always visible in desktop; narrow detail has Back and Done. Header/Reset stay outside scrolling content. Opt-in popup fitContent remeasures natural height and permits viewport-clamped overlay if neither anchored side fits; other choice menus unchanged. No changes to toolbar slots or desk dimensions. Review actual responsive fit before extending dimensions.

### Filter empty-state recovery (December 7)
Keep the existing recovery actions. Main list wraps them with 8px spacing; Clear personal filters uses approved sage wash #dee1d2 and #9da89f border; secondary navigation uses #fbfbf9 and #bdc5bf. Mini desk retains quiet underlined clear action with the same 12px text inset as its empty message. No changes to filter behavior or shared widths.

### Preparation filter dimensions (December 7)
Add Format, Preparation method, Readiness to responsive My Filters. OR within each category; AND across categories; all preparation dimensions must match the same saved format line. Ready overrides previous progress. Unspecified readiness means no format lines and not quick Ready; quick Ready matches Ready without inventing format/method. Only confirmed curricular uses match preparation filters; unreviewed/excluded appearances never inherit preparation. Hide preparation dimensions and ignore their saved preferences when authorized preparation snapshot unavailable. Keep full resource context and all prep lines visible when a resource matches; no data changes. Existing category navigation, reset, empty-state recovery and term allocation unchanged.

### Filter option visual language (December 7)
Reuse existing book decision symbols and semantic color tokens, preparation format icons and readiness icons/tints inside filter options. Shared preparation icon map prevents drift between rows and filters. Keep category summaries, selected-row washes and checkmarks neutral; semantic color remains visible regardless of selection. Terms, students and methods retain text where no dedicated established symbol exists. No change to filters, popup dimensions or persisted data.

### Mini desk organization (owner approved December 7)
Append compact By Course/By Book selector after My filters inside sticky My Books header; wrap without resizing shared controls or rail. Only portable My Books, not main list, full Planning or Budget. By Course default; saved view preference. By Book deduplicates canonical resource IDs after existing filters and lists exact filtered course/topic paths; shared preparation edits use existing authorized resource, contextual decisions require explicit use selection for multiple contexts. Temporary View Prep jump returns to course context without changing saved organization; return to selected view restores it. By Preparation follows separately.

### Toolbar native select polish (December 7)
Organization dropdown matches shared 35px toolbar height. Native subject and organization selects use one inset chevron in approved sage, right 8px with 24px text clearance; retain selected-state background and native keyboard behavior, restore native appearance in forced colors. Button-based popovers, existing toolbar order, width clamps and wrapping remain unchanged.

### Mini desk paired view controls (December 7)
Keep My filters and organization together as one flex item, after unchanged density switch. Pair wraps as a unit to the left edge; equal 118px preferred controls, 35px height, 8px gap, tighter filter padding, no text wrapping. Reserve room for active filter count and future By Preparation; validate actual font fit in browser. Budget single filter retains existing alignment. No other toolbar or rail sizing changes.

### Compact paired controls follow-up (December 7)
118px fixed widths forced a second header row even in the widest mini desk. Use 104px preferred equal widths when no personal filters are active, 118px when the active count is shown, with tighter internal padding. Keep the pair together and left-aligned on wrap, 35px height, no density or rail width changes. Recheck actual fit when By Preparation is introduced.

### Book List filter chevron (December 7)
Use the same 8px right inset as native subject selects for the main Book List My filters button; its inline SVG does not need the extra native-select padding. Leave portable desk paired sizing and wrapping intact.

### Toolbar chevron geometry (December 7)
Standardize top-level course/book grade, subject, term, personal filter and organization dropdown chevrons on 13px Lucide ChevronDown geometry (24-unit viewBox, path m6 9 6 6 6-6, stroke 2), sage #596e5e. Native select CSS uses equivalent SVG; forced-colors fallback remains native. Do not change section disclosure arrows, control heights, padding, width preferences or wrapping.

### By Student and shared household relationships (December 7)
Portable My Books adds By Student, saved independently of filters; group by real assigned student, deduplicate resource within each student and preserve exact effective parent/topic assignments including overrides. Student filters limit visible groups. Shared indicator in planning rows uses all-term confirmed household connections independent of current filters, appears at all densities, opens paths and students; no student copy counts or preparation duplication. Contextual decisions still require explicit course/topic selection, not student-specific changes. Main browsing unchanged; By Preparation follows separately. Existing sticky pair geometry retained.

### By Preparation organization
Portable My Books groups by current preparation method, with unconfigured and ready sections. Deduplicate resources within each section; a resource with multiple format lines may appear in multiple groups. Apply active preparation filters to matching lines using existing method and readiness semantics. Ready starts collapsed. Preserve shared resource preparation, contextual decisions, term and student filters, existing toolbar geometry, and temporary preparation focus. No database or budget changes.

### Mini desk ledger, first pass
Mini My Books uses a leaner collapsed resource row across all four organizations: cover, title, author, existing decision/readiness controls, concise shared disclosure, and editable preparation lines spanning the remaining row width. Move ISBN, flags, scope and consolidated context text into expanded details; keep permitted purchase links visible at every density with existing secure new-tab behavior. Keep the main catalog, full planning view, existing density controls, filters, preparation focus and persisted data unchanged. Display presets and field toggles follow separately.

### Shopping workflow follow-up (approved direction)
Keep purchase links directly accessible in the mini and eventual full ledger. Preserve exact published affiliate destinations and existing target/rel security; no automatic retailer navigation. Future shopping focus should support manually recorded In Cart progress (purchase method only), member-entered estimates and actual costs, quantities, and resuming shopping over several days. Do not infer cart contents, order status or affiliate attribution from clicks. Explore secure reusable shopping tabs and optional side-by-side windows separately, with browser compatibility and written Amazon Associates guidance before shipping; retain normal new-tab fallback. Audit US/Canada affiliate tags and disclosures and compare aggregate outbound clicks with seasonal Associates reporting separately. Revisit filters after display presets are operational.

### Preparation and status organization
By Preparation groups by method even when ready; By Status groups by actual format readiness. Resources without formats have no inferred method; quick Ready without a format belongs to unspecified method and Ready status. Group membership carries the matching format IDs as a view projection only. Closed ledger rows render only matching formats; expanded rows restore all formats and the add-format action. All edits target the original shared record and group membership updates from the plan. Keep current filters and density controls for now. In Cart remains a future data-model change.

### Book ledger organization defaults and group color
New or invalid/missing saved organization preferences default to By Status; existing valid explicit preferences remain honored. Readiness group headers use the existing preparation status palette with a light wash, colored edge, darkened readable text and existing readiness symbols. Still Planning remains neutral. Method groups use neutral sage and method-specific icons because methods are not progress states; student groups remain neutral until an authoritative student palette exists. Course subject colors remain unchanged.

### Mini book ledger display controls
Replace portable book density switch with independently persisted Preparation, Connections and Terms toggles. Preparation is on initially; title expansion still reveals complete details. Preserve shared indicators and add-preparation shortcut. Main catalog and full desk retain density controls. Costs and focus presets follow once cost data is available.

Preparation add affordance is visible only with preparation lines. A progress click on a mini ledger row reveals that row's preparation without duplicating existing formats; if no formats exist, the smart add reveals the new line. Global toggle changes reset the local reveal. No global preference change from a row action.

### Compact ledger connections
Mini ledger renders one connection component rather than Used with plus repeated Shared details. Annual confirmed paths and students are authoritative; visible connections use course and student icons, comma-separated names and responsive wrapping. Only truly shared resources retain an expandable count indicator when the toggle is off. Expanded book details reveal connections as well. Main catalog and full desk remain unchanged; context-specific suppression of the current group heading is deferred.

### Mini ledger term indicators
With Terms enabled, show a read-only calendar icon and cohesive T1/T2/T3 strip beside course and student connections in a single responsive metadata row above preparation. When connections are hidden, retain the right-aligned terms and any compact Shared disclosure. Needed terms use solid sage with light text. Preserve term data, filters, retailer link security, and all other views. Resources without links still display the term strip.

The mini ledger metadata row spans the title and action columns (same grid span as preparation) so the term strip aligns at the far right and connections can use the available width. Keep responsive wrapping.

### Mini ledger focus presets
Books, Preparation and Budget share the same ledger, filters and organization. Default Preparation preserves the existing working experience; legacy display preferences migrate into Preparation, old Budget selection is retained. Each focus independently remembers display choices. Budget initially emphasizes preparation and terms with explicit cost-entry-coming-next guidance; no fabricated totals or inactive Costs toggle. Full desk retains its current two-tab presentation and treats Preparation as Books until the full ledger adaptation. Cost placement remains open for visual testing.

### Quiet ledger terms and independent cost editing
Terms are right-aligned plain notation with calendar icon: All year, T1-2, T2-3, T1, T3 (non-consecutive), or single T1/T2/T3; unspecified is a dash. Full authored term scope remains in accessible label and tooltip. Quantity and unit price are separate inline edit targets; one input at a time, live total, Enter or valid blur saves, Escape cancels, invalid blur discards the draft. Keep existing atomic set_cost command and no backend change. Narrow financial summaries may wrap as needed rather than wrapping multiplication and currency symbols individually.

### Budget ledger alignment
When Budget information is visible, all preparation rows use the same financial-column grid. Non-expense formats reserve an empty, noninteractive financial cell rather than showing a false zero or unnecessary price editor. At narrow widths the empty wrapped cell is hidden while preparation columns stay aligned. Turning Budget off restores the normal full-width preparation layout.

### Mini ledger overview first pass
Collapsible per-preset overview with live scoped counts, temporary summary quick filters and preserved advanced filters. Compact display settings retain per-preset customization and restore defaults. Budget amounts are recorded estimates, not payment claims; In Cart and actual payment accounting are intentionally separate follow-up work. Overview totals use unique resource/format lines; quick filters do not shrink the totals themselves. Full desk unchanged.

### Compact sticky overview navigation
The three book focus tabs remain fixed; the overview heading and three distinct icon menus share one sticky row in the desk scroller. Expanded metrics and nonzero breakdown chips scroll away; collapse is deliberate and remembered. Display settings use the existing portal menu with vertical choices and reset. Active quick filter remains clearable in the sticky row. Preparation breakdown separates ordered, received and backordered. Progress uses approved sage and olive; no new colors or backend changes.

### Book mini desk scroll boundary
When the mini book ledger is the direct child of the desk body, remove the common course scroller's top padding so the sticky overview meets the fixed preset divider without a visible strip of moving ledger content. Preserve the ordinary course desk spacing. Keep the overview opaque and reserve scroll padding for focus navigation.

### Sticky overview return and menu surfaces
Portaled organization/display menus use an explicit opaque approved surface because book-scoped tokens do not inherit through the portal. While the expanded overview is scrolled behind its sticky heading, show the compact summary and downward chevron; a click returns the desk scroller to the overview without changing the saved collapse preference. Clicking a deliberately collapsed heading expands it and returns to the top. The ledger begins with 10px of spacing that scrolls with its content, not with the sticky toolbar.

### One popover with multiple screens

For related planning tasks, keep the same anchored window and replace its contents as the member moves through each step. Save or Done returns one level with updated data. Back, Cancel and Escape return one level without submitting the active draft. Preserve autosaved choices. A failed form submission keeps the draft and error visible. Return keyboard focus to the previous control. Direct entry opens at the requested screen, so closing a directly opened roster never introduces an arrangement screen.

For example, open Arrangement, choose Assign students, then choose + Student. Save student returns to the roster for assignment. Done returns to the updated arrangement, even if the new assignments change which teaching options are available.

### Schedule style navigation

Use a style selector followed immediately by a view toggle. The initial supported styles are Grid (Weekly, Daily), Checklist (Weekly, Term), and Loops (Student, Loop). The selector uses a grid, a single checkmark, and a simple loop arrow respectively. Keep the most recent variant when changing styles during the session. Preserve the existing schedules and data; these are navigation labels, not new data models.

Planned fourth style: Time, with **Timetable** first (a traditional clock-based schedule in ten-minute intervals) and **Blocks** second (flexible time blocks). Add the Time style only when functional views are ready, not as an inactive menu option.

### Responsive scheduling toolbar

Measure the actual available toolbar width and its current control groups, rather than use viewport breakpoints. Start with the compact-width but clearly named style selector, then retain all labels whenever they fit. If needed, condense Scheduling Desk, Print and Time Summary to their icons; next condense Morning/Afternoon and Compact/Expanded to their existing icons, retaining Both and the view names. Keep + Loop and + Section labeled. Keep settings, active-state styling, control order, named buttons and tooltips at every width. Only wrap when the icon-condensed controls no longer fit; keep related groups together. The toolbar remains sticky and the desk follows its measured height. This behavior applies to scheduling only; Quick Look and other pages retain their existing labels.

### Scheduling workspace dashboard

The Schedule navigation item opens the scheduling dashboard at `/scheduling/dashboard`. Preserve `/scheduling` as the existing Schedule Builder so Plan Your Year, Companion handoffs and persisted overview resume destinations still open the builder directly. Both routes are member-only and share the Schedule navigation state; the builder breadcrumb links back to the dashboard. The primary My Schedule card opens the actual builder, not a simulated saved schedule. School Year Calendar, Sample Schedules, My Trackers, Saved Schedules and the Time style are clearly labeled Coming soon until implemented; do not make placeholders into inert buttons. Keep the three existing schedule style explanations and future Timetable / Blocks order. Use the shared shell and approved palette, with a two-column card layout stacking at narrow container widths.

Follow-up roadmap: create a populated student sample and a multi-student sample with actual curriculum data; provide an isolated sample exploration/customization mode that never changes family data; use those samples to finish print and Time views. Later provide a reviewed apply-sample flow with course/student matching before any plan changes. Keep the school-year calendar, saved schedule versions, printable PDFs and digital tracking separate: a tracker records completion without changing the original schedule template. No persistence change is part of this dashboard slice.

### Scheduling dashboard refinements

Use the Course List / Book List heading typography and spacing on the Scheduling dashboard. My Schedule reuses the established Schedule navigation artwork in sage; School Year Calendar uses calendar-range and Sample Schedules uses layered document sheets, not the Book List symbol. Grid, Checklist and Loops are full-card links into the existing builder via a validated style query, opening Weekly Grid, Weekly Checklist and Student Loops respectively. Time stays visibly Coming soon and unlinked until functional. Ordinary builder links still default to Weekly Grid. URL changes select a view only, never reset placements or change member data.

### Scheduling navigation and resume preferences

Plan Your Year’s main Open Schedule Builder button opens the Scheduling dashboard; the Draft and Combine checklist steps, My Schedule, and ordinary builder links resume the last exact view. Explicit style cards override the resumed view (Weekly Grid, Weekly Checklist, Student Loops). Browser preferences are isolated by verified member and school year, validated, hydrated before mounting the builder and stored independently of working schedule content. Remember Grid and Checklist variants, loop orientation, desk visibility, morning/afternoon filter, density, symbols, checklist day colors, conflict and completed visibility. Do not store completion marks, student assignments, placements, or draft notes in this preference record. If storage is unavailable default to Weekly Grid; the existing builder remains usable.

Next persistence milestone: implement a member- and school-year-scoped working schedule in the authenticated plan backend, including lesson placement/order, intentions, recommendations, custom activities, loops, layouts, instructions, notes/sections and intentional removals. Ensure revision-aware autosave, no overwrite before successful load, rejection/retry for failed writes and safe reconciliation when course assignments change. Do not treat a browser preference as cloud plan storage. Only after working draft persistence, build sample preview/apply, Time views, named saved snapshots and independent trackers. Keep practice reset messaging until durable working schedule saving is implemented.

### Family block and Rhythm navigation direction (December 29)
Rename the member-facing Grid style to Rhythm (Weekly / Daily); retain the existing internal identifiers, URL compatibility and recognizable grid icon. Time keeps Timetable and Blocks. Blocks are family-wide gently timed sections on selected weekdays, with student lanes and combined lessons inside, not student-specific loops. Optional block start-time targets set clock anchors in the Timetable; elapsed duration is calculated from the longest aligned student lane, not a manual duration budget. Shared weekday placements remain authoritative, loops remain independently organized. See the latest scheduling roadmap for implementation and acceptance details. No new palette, icon geometry or layout changes in this naming pass.
