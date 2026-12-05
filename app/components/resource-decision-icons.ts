import { Check, House, ClipboardList, Library, X, Plus } from "lucide-react";

/** Shared resource decision symbols; see docs/resource-status-visual-reference.md.
 * Acquisition-specific and readiness symbols are separate. */
export const resourceDecisionIcons = {
  unreviewed: Plus,
  use: Check,
  have: House,
  need: ClipboardList,
  borrow: Library,
  not_using: X,
} as const;

export const resourceDecisionOptions = [
  { value: "use", label: "Use" },
  { value: "have", label: "Have" },
  { value: "need", label: "Need" },
  { value: "borrow", label: "Borrow" },
  { value: "not_using", label: "Not Using" },
] as const;
