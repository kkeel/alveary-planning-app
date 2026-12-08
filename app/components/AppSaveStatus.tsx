"use client";

import { useEffect } from "react";
import { Check, CircleAlert, LoaderCircle, Cloud } from "lucide-react";
import { usePlannerAuth } from "./PlannerAuthProvider";
import { useDemoPlan } from "./DemoPlanContext";

/** The DemoPlanProvider is mounted above the entire app shell: a queued save
 * stays visible through internal navigation, including List, Planning,
 * Students and the other planning pages. The indication never blocks edits. */
export default function AppSaveStatus() {
  const { status } = usePlannerAuth();
  const { saving, ready, refreshing, error, confirmedSinceLoad } = useDemoPlan();
  const signedIn = status === "signed-in";

  // Internal page switches keep the provider and pending queue alive. When
  // leaving the website entirely, let the browser warn about pending writes.
  useEffect(() => {
    if (!signedIn || !saving) return;
    function beforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [signedIn, saving]);

  if (!signedIn) return null;
  const state = error ? "error" : saving ? "saving" :
    refreshing && ready ? "updating" : ready ? (confirmedSinceLoad ? "saved" : "ready") : "connecting";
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
