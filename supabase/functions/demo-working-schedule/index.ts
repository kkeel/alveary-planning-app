// Private working schedule API; reuse the canonical verified Memberstack family boundary.
import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import { validWorkingDraft,withinDraftLimit,draftFingerprint } from "./snapshot.mjs";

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
  console.warn("demo-working-schedule:", stage);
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


    // Bound input before JSON parsing; never accept a year, member or workspace supplied by the browser.
    const length=Number(req.headers.get("content-length")??"0");
    if(length>1900000)return response(req,413,{error:"schedule_too_large"});
    let input: unknown;
    try {
      const reader=req.body?.getReader();if(!reader)return response(req,400,{error:"invalid_request"});
      let size=0,body="";const decoder=new TextDecoder();
      for(;;){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>1900000){await reader.cancel();return response(req,413,{error:"schedule_too_large"});}body+=decoder.decode(part.value,{stream:true});}
      input=JSON.parse(body+decoder.decode());
    }
    catch { return response(req,400,{error:"invalid_request"}); }
    if (!input || typeof input!=="object" || Array.isArray(input))return response(req,400,{error:"invalid_request"});
    const p=input as Record<string,unknown>;
    if(p.action!=="load"&&p.action!=="save")return response(req,400,{error:"invalid_action"});
    if(p.action==="save"&&(!Number.isSafeInteger(p.revision)||Number(p.revision)<0||Number(p.revision)>=2147483647||typeof p.writeId!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(p.writeId)||!validWorkingDraft(p.draft)||!withinDraftLimit(p.draft)))return response(req,400,{error:"invalid_schedule"});
    // The existing plan loader establishes the year plan and active workspace membership.
    const {data:membership,error:membershipError}=await admin.from("workspace_memberships").select("id").eq("workspace_id",workspaceId).eq("auth_user_id",caller.user.id).eq("role","family_owner").eq("status","active").maybeSingle();
    assertDatabase(membershipError,"membership_lookup_failed");
    if(!membership)return response(req,403,{error:"workspace_unavailable"});
    const {data:link,error:linkError}=await admin.from("member_identity_links").select("auth_user_id").eq("auth_user_id",caller.user.id).eq("memberstack_member_id",memberId).maybeSingle();
    assertDatabase(linkError,"identity_link_lookup_failed");
    const {data:family,error:familyError}=await admin.from("workspaces").select("id").eq("id",workspaceId).eq("workspace_type","family").maybeSingle();
    assertDatabase(familyError,"family_lookup_failed");
    if(!link||!family)return response(req,403,{error:"workspace_unavailable"});
    const {data:plan,error:planError}=await admin.from("workspace_year_plans").select("id,state").eq("workspace_id",workspaceId).eq("school_year",year).eq("plan_kind","demo").maybeSingle();
    assertDatabase(planError,"plan_lookup_failed");
    if(!plan||plan.state==="archived")return response(req,403,{error:"plan_unavailable"});
    const load=async()=>{
      const {data,error}=await admin.from("plan_working_schedules").select("revision,snapshot,last_write_id").eq("workspace_id",workspaceId).eq("year_plan_id",plan.id).maybeSingle();
      assertDatabase(error,"schedule_load_failed");return data;
    };
    if(p.action==="load"){
      const row=await load();
      if(row&&!validWorkingDraft(row.snapshot))return response(req,503,{error:"invalid_saved_schedule"});
      return response(req,200,{revision:row?.revision??0,draft:row?.snapshot??null,familyBlocks:true});
    }
    // Compare-and-swap at the database, not only in the client. The initial insert
    // is protected by the year-plan PK; retries of the same write are idempotent.
    const previous=Number(p.revision), revision=previous+1;
    const fields={snapshot:p.draft,revision,last_write_id:p.writeId,updated_at:new Date().toISOString()};
    if(previous===0){
      const {data,error}=await admin.from("plan_working_schedules").insert({workspace_id:workspaceId,year_plan_id:plan.id,...fields}).select("revision").maybeSingle();
      if(error&&error.code!=="23505")throw new Error("schedule_insert_failed");
      if(data)return response(req,200,{revision:data.revision});
    }else{
      const {data,error}=await admin.from("plan_working_schedules").update(fields).eq("workspace_id",workspaceId).eq("year_plan_id",plan.id).eq("revision",previous).select("revision").maybeSingle();
      assertDatabase(error,"schedule_update_failed");
      if(data)return response(req,200,{revision:data.revision});
    }
    const current=await load();
    if(current?.last_write_id===p.writeId&&current.revision===revision&&draftFingerprint(current.snapshot)===draftFingerprint(p.draft))return response(req,200,{revision});
    return response(req,409,{error:"schedule_conflict"});
  } catch {
    logFailure("request_failed");
    return response(req,503,{error:"schedule_unavailable"});
  }
});
