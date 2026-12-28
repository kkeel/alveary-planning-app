"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Check, CircleAlert, LoaderCircle, Cloud } from "lucide-react";
import { usePlannerAuth } from "./PlannerAuthProvider";
import { useDemoPlan } from "./DemoPlanContext";
import {subscribeWorkingSchedule,getWorkingScheduleState,getWorkingScheduleServerState,setWorkingScheduleMember} from "../scheduling/working-schedule-client";
import { subscribeOverviewSave, getOverviewSaveState, getOverviewServerSaveState, setOverviewSaveMember } from "./overview-preferences-client";

/** The DemoPlanProvider is mounted above the entire app shell: a queued save
 * stays visible through internal navigation, including List, Planning,
 * Students and the other planning pages. The indication never blocks edits. */
export default function AppSaveStatus() {
  const { status, userId } = usePlannerAuth();
  const { saving:planSaving, ready, refreshing, error:planError, confirmedSinceLoad } = useDemoPlan();
  const overview=useSyncExternalStore(subscribeOverviewSave,getOverviewSaveState,getOverviewServerSaveState);
  const schedule=useSyncExternalStore(subscribeWorkingSchedule,getWorkingScheduleState,getWorkingScheduleServerState);
  const saving=planSaving||overview.pending>0||schedule.pending||schedule.dirty&&!schedule.error;
  // A background schedule load can fail before anything has been edited.
  // The builder handles load/retry notices; the global indicator is for actual unsaved edits.
  const error=planError||overview.error||(schedule.dirty?schedule.error:null);
  const signedIn = status === "signed-in";
  useEffect(()=>{setOverviewSaveMember(signedIn?userId:null);setWorkingScheduleMember(userId);},[signedIn,userId]);

  // Internal page switches keep the provider and pending queue alive. When
  // leaving the website entirely, let the browser warn about pending writes.
  useEffect(() => {
    if (!signedIn || (!saving&&!schedule.dirty)) return;
    function beforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [signedIn, saving, schedule.dirty]);

  if (!signedIn) return null;
  const state = error ? "error" : saving ? "saving" :
    refreshing && ready ? "updating" : ready ? ((confirmedSinceLoad||overview.confirmed) ? "saved" : "ready") : "connecting";
  const label = state === "error" ? "Not saved" :
    state === "saving" ? "Saving…" : state === "updating" ? "Updating…" :
    state === "saved" ? "Saved" : state === "ready" ? "Ready" : "Connecting…";
  return <span className={"shell-save-status is-" + state}
    role={state === "error" ? "alert" : "status"}
    aria-live="polite" aria-atomic="true"
    title={error || (refreshing && !saving ? "Checking for newer saved planning information." : saving
      ? "Your latest changes are being saved. You can continue planning."
      : state === "saved" ? "The latest change was confirmed by the server."
      : ready ? "Your saved plan is ready for editing."
      : "Connecting to your saved plan.")}>
    {state === "error" ? <CircleAlert size={15} aria-hidden="true"/> :
      (state === "saving" || state === "updating") ? <LoaderCircle className="shell-save-spinner" size={15} aria-hidden="true"/> :
        state === "saved" ? <Check size={15} aria-hidden="true"/> :
        state === "ready" ? <Cloud size={15} aria-hidden="true"/> :
          <Cloud size={15} aria-hidden="true"/>}
    <span>{label}</span>
  </span>;
}
