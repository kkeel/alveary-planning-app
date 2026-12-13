// Private Demo Course Planning API. No browser has direct database grants.
// Every request verifies the Supabase Auth identity AND the live current-year
// Memberstack Testing Plan through memberstack-plan-access.
// The membership response is not cached. Never use browser-supplied owner IDs.
import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import { customRoute } from "./custom-course-routing.mjs";
import { privateBookRoute } from "./private-book-routing.mjs";

const year = "2027-28";
const appId = "app_clbb9rspy00160ujl6tsxbsrj";
const origins = new Set([
  "https://plan.alveary.org",
  "https://kkeel.github.io",
  "http://localhost:3000",
]);

function response(req: Request, status: number, payload: object): Response {
  const headers = new Headers({
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "Vary": "Origin",
  });
  const origin = req.headers.get("Origin");
  if (origin && origins.has(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "authorization, apikey, content-type, x-client-info");
  }
  return new Response(JSON.stringify(payload), { status, headers });
}
function secretKey(): string | undefined {
  const legacy = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (legacy) return legacy;
  try { return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default; }
  catch { return undefined; }
}
function cleanName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim().replace(/\s+/g, " ");
  if (!name || name.length > 60 || /[\u0000-\u001f\u007f]/.test(name)) return null;
  return name;
}
function cleanGrade(value: unknown): number | null | undefined {
  if (value === null || value === undefined) return null;
  if (typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 12) return value;
  return undefined;
}
function gradeLabel(value: number | null): string | null {
  return value === null ? null : value === 0 ? "Kindergarten" : "Grade " + value;
}
function studentId(value: unknown): string | null {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
    ? value : null;
}
// A stable family workspace ID follows a verified Memberstack identity, not an
// easily-reset Supabase auth UID. RFC 9562 UUID v8 (SHA-256-based custom UUID).
async function familyWorkspaceId(memberId: string): Promise<string> {
  const data = new TextEncoder().encode("alveary:family:v1:" + appId + ":" + memberId);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  const bytes = hash.slice(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x80;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const h = Array.from(bytes, x => x.toString(16).padStart(2, "0")).join("");
  return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) +
    "-" + h.slice(16, 20) + "-" + h.slice(20);
}
function logFailure(stage: string) {
  // Do not log names, emails, planning data, Memberstack IDs, or tokens.
  console.warn("demo-course-planning:", stage);
}
function assertDatabase(error: unknown, stage: string): void {
  if (error) throw new Error(stage);
}

// Resolve a member ONLY from server-verified Supabase Auth + trusted identity.
// OIDC subjects and passwordless Memberstack handoff mappings converge on one
// canonical 24-character member ID, and therefore one family workspace.
async function trustedMemberIdentity(
  admin: ReturnType<typeof createClient>, authUserId: string
): Promise<{ memberId: string; handoff: boolean } | null> {
  const { data: account, error: accountError } =
    await admin.auth.admin.getUserById(authUserId);
  if (accountError || !account.user || account.user.is_anonymous) {
    throw new Error("identity_lookup_failed");
  }
  const oidc = (account.user.identities ?? []).filter(
    identity => identity.provider === "custom:memberstack"
  );
  if (oidc.length === 1) {
    const subject = oidc[0].identity_data?.sub;
    const match = typeof subject === "string"
      ? new RegExp("^([0-9a-f]{24}|mem_[A-Za-z0-9]{25})-" + appId + "$").exec(subject)
      : null;
    return match ? { memberId: match[1], handoff: false } : null;
  }
  if (oidc.length > 1) return null;
  // Supabase sets the real provider to 'email'. The Alveary-specific marker
  // must be backed by a service-role-only link for the exact auth user/email.
  if (account.user.app_metadata?.memberstack_app_id !== appId ||
      account.user.app_metadata?.provider !== "email" ||
      (account.user.identities ?? []).some(identity => identity.provider !== "email")) {
    return null;
  }
  const { data: mapping, error: mappingError } = await admin
    .from("memberstack_handoff_test_accounts")
    .select("member_id,login_email")
    .eq("auth_user_id", authUserId).maybeSingle();
  if (mappingError) throw new Error("handoff_mapping_lookup_failed");
  if (!mapping || mapping.login_email !== account.user.email ||
      typeof mapping.member_id !== "string" ||
      !/^[0-9a-f]{24}$/.test(mapping.member_id)) return null;
  return { memberId: mapping.member_id, handoff: true };
}

// Existing service-only planning RPCs require an identity-link row for the
// CURRENT auth_user_id. Insert once with correct provenance, verify its
// ownership, and deny rather than silently repairing a conflicting link.
async function ensureVerifiedHandoffLink(
  admin: ReturnType<typeof createClient>, authUserId: string, memberId: string
): Promise<void> {
  const { error: insertError } = await admin
    .from("member_identity_links")
    .upsert({
      auth_user_id: authUserId,
      memberstack_member_id: memberId,
      verified_at: new Date().toISOString(),
      verified_source: "memberstack_server",
    }, { onConflict: "auth_user_id", ignoreDuplicates: true });
  if (insertError) throw new Error("handoff_link_write_failed");
  const { data: linked, error: linkedError } = await admin
    .from("member_identity_links")
    .select("memberstack_member_id,verified_source")
    .eq("auth_user_id", authUserId).maybeSingle();
  if (linkedError || !linked || linked.memberstack_member_id !== memberId ||
      linked.verified_source !== "memberstack_server") {
    throw new Error("handoff_link_mismatch");
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    const origin = req.headers.get("Origin");
    const headers = new Headers({
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
      "Vary": "Origin",
    });
    if (origin && origins.has(origin)) headers.set("Access-Control-Allow-Origin", origin);
    return new Response(null, { status: 204, headers });
  }
  if (req.method !== "POST") return response(req, 405, { error: "method_not_allowed" });
  const authHeader = req.headers.get("Authorization") ?? "";
  if (!/^Bearer [A-Za-z0-9._-]+$/.test(authHeader) || authHeader.length > 9000) {
    return response(req, 401, { error: "sign_in_required" });
  }
  const url = Deno.env.get("SUPABASE_URL");
  const key = secretKey();
  if (!url || !key) return response(req, 503, { error: "workspace_unavailable" });

  try {
    const admin = createClient(url, key, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const jwt = authHeader.slice(7);
    const { data: caller, error: authError } = await admin.auth.getUser(jwt);
    if (authError || !caller.user || caller.user.is_anonymous) {
      return response(req, 401, { error: "sign_in_required" });
    }

    // The dedicated verifier checks Memberstack Custom OIDC + CURRENT ACTIVE
    // Testing Plan against the private year-specific mapping on each request.
    const entitlement = await fetch(url + "/functions/v1/memberstack-plan-access", {
      method: "POST",
      headers: {
        "Authorization": authHeader,
        "apikey": key,
        "Content-Type": "application/json",
      },
      body: "{}",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(13000),
    });
    if (!entitlement.ok) return response(req, 403, { error: "demo_access_unavailable" });
    const granted: unknown = await entitlement.json();
    if (!granted || typeof granted !== "object" ||
        (granted as { access?: unknown; schoolYear?: unknown }).access !== "demo" ||
        (granted as { schoolYear?: unknown }).schoolYear !== year) {
      return response(req, 403, { error: "demo_access_required" });
    }

    // Supabase Auth identity and live Testing Plan were already verified.
    // Resolve the same canonical Memberstack family for either sign-in path.
    const identity = await trustedMemberIdentity(admin, caller.user.id);
    if (!identity) return response(req, 403, { error: "identity_unverified" });
    const memberId = identity.memberId;
    if (identity.handoff) {
      await ensureVerifiedHandoffLink(admin, caller.user.id, memberId);
    }
    const workspaceId = await familyWorkspaceId(memberId);


    let input: unknown;
    try { input = await req.json(); }
    catch { return response(req, 400, { error: "invalid_request" }); }
    if (!input || typeof input !== "object" || Array.isArray(input)) {
      return response(req, 400, { error: "invalid_request" });
    }
    const p = input as Record<string, unknown>;
    // Explicit development opt-in only after the coordinated database and UI rollout.
    const privateBooksEnabled = Deno.env.get("ENABLE_PRIVATE_BOOKS") === "true";
    const bookRoute = privateBookRoute(p);
    if (bookRoute && (!privateBooksEnabled || "error" in bookRoute)) {
      return response(req, 400, { error: "private_book_unavailable" });
    }
    if (bookRoute && "rpc" in bookRoute) {
      const { error: privateError } = await admin.rpc(bookRoute.rpc, {
        ...bookRoute.args, p_auth_user_id: caller.user.id, p_member_id: memberId,
        p_workspace_id: workspaceId, p_school_year: year,
      });
      assertDatabase(privateError, "private_book_save_failed");
      p.action = "load";
      delete p.courseId;
    }
    const privateDecision = privateBooksEnabled && p.action === "set_book_decision";
    const route = privateDecision ? null : customRoute(p);
    if (route && (Deno.env.get("ENABLE_PRIVATE_CUSTOM_COURSES") !== "true" || "error" in route)) {
      return response(req, 400, { error: "custom_course_unavailable" });
    }
    const customMutation = route && "p_action" in route ? route : null;
    if (customMutation) {
      const { error: customError } = await admin.rpc("demo_plan_custom_course", {
        p_auth_user_id: caller.user.id, p_member_id: memberId, p_workspace_id: workspaceId,
        p_school_year: year, ...customMutation,
      });
      assertDatabase(customError, "custom_course_save_failed");
      // Reuse the existing full-plan response path, including preferences/books.
      p.action = "load";
      delete p.courseId;
    }
    const manageActions = new Set([
      "batch_assign", "set_preference", "upsert_group", "delete_group",
    ]);
    const actions = new Set([
      "load", "import", "set_choice", "remove_choice", "set_stage",
      "set_topic", "set_course_student", "set_topic_student",
      "toggle_idea", "clear_plan", "prepare_plan",
      "set_assignment_priority", "set_assignment_arrangement", "set_shared_priority",
      "set_shared_arrangement", "set_arrangement_scope", "set_book_decision", "set_book_preparation", ...manageActions,
    ]);
    if (typeof p.action !== "string" || !actions.has(p.action)) {
      return response(req, 400, { error: "invalid_action" });
    }
    const manage = manageActions.has(p.action);
    const courseId = typeof p.courseId === "string" && (/^[A-Za-z0-9_-]{1,80}$/.test(p.courseId) || Boolean(route && "preference" in route) || (privateDecision && /^custom:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(p.courseId)))
      ? p.courseId : null;
    const topicId = typeof p.topicId === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(p.topicId)
      ? p.topicId : null;
    const student = studentId(p.studentId);
    const stage = p.stage === "idea" || p.stage === "planned" ? p.stage : null;
    const include = typeof p.include === "boolean" ? p.include : null;
    const assign = typeof p.assign === "boolean" ? p.assign : null;
    const studentIds = Array.isArray(p.studentIds) && p.studentIds.length <= 30 &&
      p.studentIds.every(x => studentId(x))
      ? [...new Set(p.studentIds)] : null;
    const groupId = studentId(p.groupId);
    const groupName = typeof p.groupName === "string" && p.groupName.trim().length > 0 &&
      p.groupName.trim().length <= 50 && !/[\u0000-\u001f\u007f]/.test(p.groupName)
      ? p.groupName.trim() : null;
    const priority = p.priority === null || p.priority === "" || p.priority === undefined
      ? null : typeof p.priority === "string" &&
        ["Core", "High Interest", "Additional",
          ...(["set_assignment_priority","set_shared_priority"].includes(p.action) ? ["Not set"] : [])].includes(p.priority)
        ? p.priority : undefined;
    const arrangement = typeof p.arrangement === "string" &&
      ["Combined", "Separate", "Both", "Later"].includes(p.arrangement)
      ? p.arrangement : null;
    // A null arrangement removes a topic override (Use course default).
    // Both is kept readable in legacy preferences, not offered as a new value.
    const assignmentArrangement = p.arrangement === null || p.arrangement === undefined
      ? null : typeof p.arrangement === "string" &&
        ["Combined", "Separate", "Later"].includes(p.arrangement)
        ? p.arrangement : undefined;
    if (
      (p.action !== "load" && p.action !== "import" &&
        p.action !== "upsert_group" && p.action !== "delete_group" && p.action !== "set_book_preparation" && !courseId) ||
      ((p.action === "set_topic" || p.action === "set_topic_student") && !topicId) ||
      (["toggle_idea","clear_plan","prepare_plan"].includes(p.action) &&
        p.topicId != null && !topicId) ||
      ((p.action === "set_course_student" || p.action === "set_topic_student" ||
         p.action === "set_preference" || p.action === "set_assignment_priority" ||
         p.action === "set_assignment_arrangement") && !student) ||
      ((p.action === "set_choice" || p.action === "set_stage") && !stage) ||
      (p.action === "set_topic" && include === null) ||
      ((p.action === "set_course_student" || p.action === "set_topic_student" ||
         p.action === "batch_assign") && assign === null) ||
      (p.action === "import" && (!Array.isArray(p.ideas) || p.ideas.length > 250)) ||
      (p.action === "batch_assign" && (!studentIds || studentIds.length === 0)) ||
      (p.action === "upsert_group" && (!groupName || !studentIds ||
         (p.groupId != null && !groupId))) ||
      (p.action === "delete_group" && !groupId) ||
      (p.action === "set_preference" && (priority === undefined || !arrangement)) ||
      (p.action === "set_assignment_priority" &&
        (priority === undefined || (priority === "Not set" && !topicId) ||
         (p.topicId != null && !topicId))) ||
      (p.action === "set_shared_priority" &&
        (priority === undefined || (priority === "Not set" && !topicId) ||
         (p.topicId != null && !topicId))) ||
      (p.action === "set_assignment_arrangement" &&
        (assignmentArrangement === undefined || (p.topicId != null && !topicId))) ||
      (p.action === "set_shared_arrangement" &&
        (assignmentArrangement === undefined || (p.topicId != null && !topicId))) ||
      (p.action === "set_arrangement_scope" &&
        (!courseId || (p.topicId != null && !topicId) || (p.keepShared!==undefined && typeof p.keepShared!=="boolean") || (p.crossCourse!==undefined && typeof p.crossCourse!=="boolean") || (assignmentArrangement !== "Combined" && assignmentArrangement !== "Separate")))
    ) return response(req, 400, { error: "invalid_request" });

    // Use the existing authenticated endpoint; never accept a workspace ID from the client.
    const bookStatus=p.bookStatus;
    const resourceId=typeof p.resourceId==="string" && /^[A-Za-z0-9_-]{1,80}$/.test(p.resourceId)?p.resourceId:null;
    if(p.action==="set_book_decision" && (!courseId || (p.topicId!=null&&!topicId) || !resourceId ||
       typeof bookStatus!=="string" || !["use","have","need","borrow","not_using","unreviewed"].includes(bookStatus)))
      return response(req,400,{error:"invalid_book_decision"});
    if(p.action==="set_book_decision"){
      const {error}=await admin.rpc("demo_plan_book_decisions",{
        p_auth_user_id:caller.user.id,p_member_id:memberId,p_workspace_id:workspaceId,
        p_school_year:year,p_action:"set",p_course_id:courseId,p_topic_id:topicId,
        p_resource_id:resourceId,p_status:bookStatus,
      });
      assertDatabase(error,"book_decision_save_failed");
    }

    if(p.action==="set_book_preparation"){
      const raw=p.preparation;
      if(!resourceId||!raw||typeof raw!=="object"||Array.isArray(raw))
        return response(req,400,{error:"invalid_preparation"});
      const c=raw as Record<string,unknown>;
      const a=c.action;
      const formatId=studentId(c.formatId);
      const oneOf=(v:unknown,values:string[])=>typeof v==="string"&&values.includes(v);
      const allowed=["set_paid","set_cost","ensure_smart","add_smart","add_format","add_default","set_format","replace_task","remove_format","set_method","set_task","remove_task","format_ready","resource_ready"];
      const states:Record<string,string[]>={purchase:["pending","in-cart","ordered","backordered","received","unavailable"],request:["pending","requested","received","unavailable"],save:["pending","saved","unavailable"],print:["pending","printed"],free:["pending","unavailable"]};
      const validTask=typeof c.task==="string"&&Object.hasOwn(states,c.task);
      if(!oneOf(a,allowed)||(a!=="resource_ready"&&!formatId)||
         (a==="set_paid"&&typeof c.paid!=="boolean")||
         (a==="set_cost"&&(typeof c.quantity!=="number"||!Number.isInteger(c.quantity)||c.quantity<1||c.quantity>999||(c.unitPriceCents!==null&&(typeof c.unitPriceCents!=="number"||!Number.isSafeInteger(c.unitPriceCents)||c.unitPriceCents<0||c.unitPriceCents>99999999))))||
         ((a==="ensure_smart"||a==="add_smart")&&(!oneOf(c.method,["purchase","have","borrow","save","print","free"])||!oneOf(c.format,["physical","ebook","audio","pdf","unspecified"])))||
         ((a==="add_format"||a==="set_format")&&!oneOf(c.format,["physical","ebook","audio","pdf","unspecified"]))||
         (a==="set_method"&&!oneOf(c.method,["undecided","have","purchase","borrow","free"]))||
         (a==="replace_task"&&(!oneOf(c.method,["undecided","have","purchase","borrow","free","request","save","print"])||(c.previousTask!==null&&!oneOf(c.previousTask,Object.keys(states)))))||
         ((a==="set_task"||a==="remove_task")&&!validTask)||
         (a==="set_task"&&(!validTask||!oneOf(c.progress,states[c.task as string])))||
         ((a==="format_ready"||a==="resource_ready")&&typeof c.ready!=="boolean"))
        return response(req,400,{error:"invalid_preparation"});
      const {error}=await admin.rpc("demo_plan_book_preparation",{
        p_auth_user_id:caller.user.id,p_member_id:memberId,p_workspace_id:workspaceId,p_school_year:year,
        p_action:a,p_resource_id:resourceId,p_format_id:formatId,
        p_format:a==="set_cost"?String(c.quantity):a==="add_format"||a==="set_format"||a==="ensure_smart"||a==="add_smart"?c.format:null,p_method:a==="set_cost"?(c.unitPriceCents===null?null:String(c.unitPriceCents)):a==="set_method"||a==="replace_task"||a==="ensure_smart"||a==="add_smart"?c.method:null,
        p_task:a==="replace_task"?c.previousTask:a==="set_task"||a==="remove_task"?c.task:null,p_progress:a==="set_task"?c.progress:null,
        p_ready:a==="set_paid"?c.paid:a==="format_ready"||a==="resource_ready"?c.ready:null,
      });
      assertDatabase(error,"book_preparation_save_failed");
    }

    // Only the same fully verified, entitled service-role path may write
    // private per-course/per-topic priority preferences. This RPC validates
    // the student, saved parent course, exact topic edition and workspace.
    if (p.action === "set_assignment_priority") {
      const { error: savePriorityError } = await admin.rpc("demo_plan_priorities", {
        p_auth_user_id: caller.user.id,
        p_member_id: memberId,
        p_workspace_id: workspaceId,
        p_school_year: year,
        p_action: "set",
        p_course_id: courseId,
        p_student_id: student,
        p_topic_id: topicId,
        p_priority: priority,
      });
      assertDatabase(savePriorityError, "priority_save_failed");
    }

    // Shared defaults require the same verified JWT, Memberstack entitlement and
    // workspace membership path as every private planning mutation.
    if (p.action === "set_shared_priority") {
      const { error: sharedWriteError } = await admin.rpc("demo_plan_shared_priorities", {
        p_auth_user_id: caller.user.id,
        p_member_id: memberId,
        p_workspace_id: workspaceId,
        p_school_year: year,
        p_action: "set",
        p_course_id: courseId,
        p_topic_id: topicId,
        p_priority: priority,
      });
      assertDatabase(sharedWriteError, "shared_priority_save_failed");
    }

    // A course-wide or topic-wide arrangement default belongs to the family,
    // not to one student; this secured RPC validates the exact parent/edition.
    if (p.action === "set_shared_arrangement") {
      const { error: sharedArrangementError } = await admin.rpc("demo_plan_shared_arrangements", {
        p_auth_user_id: caller.user.id,
        p_member_id: memberId,
        p_workspace_id: workspaceId,
        p_school_year: year,
        p_action: "set",
        p_course_id: courseId,
        p_topic_id: topicId,
        p_arrangement: assignmentArrangement,
      });
      assertDatabase(sharedArrangementError, "shared_arrangement_save_failed");
    }

    // Atomic set-all uses the same verified family/year boundary as individual edits.
    if (p.action === "set_arrangement_scope") {
      const { error } = await admin.rpc("demo_plan_arrangement_scope", {
        p_auth_user_id: caller.user.id, p_member_id: memberId,
        p_workspace_id: workspaceId, p_school_year: year,
        p_course_id: courseId, p_topic_id: topicId, p_arrangement: assignmentArrangement,
        p_keep_shared: p.keepShared !== false,
        p_cross_course: p.crossCourse !== false,
      });
      assertDatabase(error, "arrangement_scope_save_failed");
    }

    // A private course default or child-topic arrangement is keyed to the
    // entitled member's saved parent course, active student and exact edition.
    if (p.action === "set_assignment_arrangement") {
      const { error: arrangementWriteError } = await admin.rpc("demo_plan_arrangements", {
        p_auth_user_id: caller.user.id,
        p_member_id: memberId,
        p_workspace_id: workspaceId,
        p_school_year: year,
        p_action: "set",
        p_course_id: courseId,
        p_student_id: student,
        p_topic_id: topicId,
        p_arrangement: assignmentArrangement,
      });
      assertDatabase(arrangementWriteError, "arrangement_save_failed");
    }

    // The trusted service_role client is used ONLY after JWT, Memberstack
    // identity and current membership entitlements were verified above.
    const listAction = ["toggle_idea","clear_plan","prepare_plan"].includes(p.action);
    const { data: plan, error: planError } = listAction
      ? await admin.rpc("demo_plan_list_action", {
        p_auth_user_id: caller.user.id,
        p_member_id: memberId,
        p_workspace_id: workspaceId,
        p_school_year: year,
        p_action: p.action,
        p_course_id: courseId,
        p_topic_id: topicId,
      })
      : (manage || p.action === "set_assignment_priority" ||
          p.action === "set_assignment_arrangement" ||
          p.action === "set_shared_priority" ||
          p.action === "set_shared_arrangement" || p.action === "set_arrangement_scope" || p.action === "set_book_decision" || p.action === "set_book_preparation")
      ? await admin.rpc("demo_plan_manage", {
        p_auth_user_id: caller.user.id,
        p_member_id: memberId,
        p_workspace_id: workspaceId,
        p_school_year: year,
        p_action: p.action === "set_assignment_priority" ||
          p.action === "set_assignment_arrangement" ||
          p.action === "set_shared_priority" ||
          p.action === "set_shared_arrangement" || p.action === "set_arrangement_scope" || p.action === "set_book_decision" || p.action === "set_book_preparation" ? "load" : p.action,
        p_course_id: courseId,
        p_student_ids: studentIds,
        p_student_id: student,
        p_assign: assign,
        p_priority: priority ?? null,
        p_arrangement: arrangement,
        p_group_id: groupId,
        p_group_name: groupName,
      })
      : await admin.rpc("demo_plan_apply", {
        p_auth_user_id: caller.user.id,
        p_member_id: memberId,
        p_workspace_id: workspaceId,
        p_school_year: year,
        p_action: p.action,
        p_course_id: courseId,
        p_stage: stage,
        p_topic_id: topicId,
        p_student_id: student,
        p_include: include,
        p_assign: assign,
        p_import: p.action === "import" ? p.ideas : null,
      });
    assertDatabase(planError, "plan_apply_failed");
    if (!plan || typeof plan !== "object" || Array.isArray(plan) ||
        (plan as { schoolYear?: unknown }).schoolYear !== year ||
        (plan as { planKind?: unknown }).planKind !== "demo" ||
        !Array.isArray((plan as { courses?: unknown }).courses) ||
        !Array.isArray((plan as { students?: unknown }).students)) {
      throw new Error("plan_response_unrecognized");
    }
    // Include student-specific default + per-topic override priorities in every
    // snapshot, including ordinary assignment edits, so the browser can
    // perform optimistic saves with the same confirmed preference state.
    const { data: assignmentPriorities, error: prioritiesError } =
      await admin.rpc("demo_plan_priorities", {
        p_auth_user_id: caller.user.id,
        p_member_id: memberId,
        p_workspace_id: workspaceId,
        p_school_year: year,
        p_action: "load",
      });
    assertDatabase(prioritiesError, "priority_read_failed");
    if (!Array.isArray(assignmentPriorities)) throw new Error("priority_response_unrecognized");
    const { data: sharedPriorities, error: sharedPrioritiesError } =
      await admin.rpc("demo_plan_shared_priorities", {
        p_auth_user_id: caller.user.id,
        p_member_id: memberId,
        p_workspace_id: workspaceId,
        p_school_year: year,
        p_action: "load",
      });
    assertDatabase(sharedPrioritiesError, "shared_priority_read_failed");
    if (!Array.isArray(sharedPriorities)) throw new Error("shared_priority_response_unrecognized");
    const { data: assignmentArrangements, error: arrangementsError } =
      await admin.rpc("demo_plan_arrangements", {
        p_auth_user_id: caller.user.id,
        p_member_id: memberId,
        p_workspace_id: workspaceId,
        p_school_year: year,
        p_action: "load",
      });
    assertDatabase(arrangementsError, "arrangement_read_failed");
    if (!Array.isArray(assignmentArrangements)) {
      throw new Error("arrangement_response_unrecognized");
    }
    const { data: sharedArrangements, error: sharedArrangementsError } =
      await admin.rpc("demo_plan_shared_arrangements", {
        p_auth_user_id: caller.user.id,
        p_member_id: memberId,
        p_workspace_id: workspaceId,
        p_school_year: year,
        p_action: "load",
      });
    assertDatabase(sharedArrangementsError, "shared_arrangement_read_failed");
    if (!Array.isArray(sharedArrangements)) {
      throw new Error("shared_arrangement_response_unrecognized");
    }
    // Older backend deployments may not have the book migration yet. Keep
    // course planning available, and only expose book controls on a valid snapshot.
    const {data:bookDecisions,error:bookError}=await admin.rpc("demo_plan_book_decisions",{
      p_auth_user_id:caller.user.id,p_member_id:memberId,p_workspace_id:workspaceId,
      p_school_year:year,p_action:"load",
    });
    const booksReady=!bookError && bookDecisions && Array.isArray(bookDecisions.resources) && Array.isArray(bookDecisions.contexts);
    if(p.action==="set_book_decision"&&!booksReady)throw new Error("book_decision_read_failed");
    const {data:bookPreparation,error:preparationError}=await admin.rpc("demo_plan_book_preparation",{
      p_auth_user_id:caller.user.id,p_member_id:memberId,p_workspace_id:workspaceId,p_school_year:year,p_action:"load",
    });
    const preparationReady=booksReady&&!preparationError&&Array.isArray(bookPreparation);
    if(p.action==="set_book_preparation"&&!preparationReady)throw new Error("book_preparation_read_failed");
    // Only emit the new snapshot after explicit backend opt-in.
    let privateBooks;
    if (privateBooksEnabled) {
      const {data, error: privateReadError} = await admin.rpc("demo_plan_private_books", {
        p_auth_user_id:caller.user.id,p_member_id:memberId,p_workspace_id:workspaceId,
        p_school_year:year,p_action:"load",
      });
      assertDatabase(privateReadError,"private_book_read_failed");
      if (!data || !Array.isArray(data.definitions) || !Array.isArray(data.uses) || !Array.isArray(data.library)) {
        throw new Error("private_book_response_unrecognized");
      }
      const {data:financial,error:financialError}=await admin.rpc("demo_private_book_financial_snapshot",{
        p_auth_user_id:caller.user.id,p_member_id:memberId,p_workspace_id:workspaceId,p_school_year:year,
      });
      assertDatabase(financialError,"private_book_financial_read_failed");
      if (!financial || !Array.isArray(financial.courseChoices) || !Array.isArray(financial.purchaseLines)) {
        throw new Error("private_book_financial_response_unrecognized");
      }
      privateBooks={...data,courseChoices:financial.courseChoices,purchaseLines:financial.purchaseLines};
    }
    return response(req, 200, {
      ...(plan as object),
      ...(privateBooks?{privateBooks}:{}),
      ...(preparationReady?{bookPreparation}:{}),
      ...(booksReady?{bookDecisions}:{}),
      assignmentPriorities,
      sharedPriorities,
      assignmentArrangements,
      sharedArrangements,
    });
  } catch (error) {
    const stage = error instanceof Error ? error.message : "unexpected_error";
    logFailure(/^[a-z_]{4,70}$/.test(stage) ? stage : "unexpected_error");
    return response(req, 503, { error: "workspace_unavailable" });
  }
});
