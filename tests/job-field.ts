import type { JobDescription } from "../components/scan/JobDescriptionField";
import {
  initialJobDescription,
  jobTextForScan,
  linkLineExplains,
  type JobDescriptionState,
} from "../lib/scan/job-link";
import type { JobDescriptionCode } from "../lib/scan/upload";

/** The job description block in a given state, for rendering without a page. */
export function jobField(
  state: Partial<JobDescriptionState>,
  problem: JobDescriptionCode | undefined,
): JobDescription {
  const full: JobDescriptionState = { ...initialJobDescription, ...state };
  return {
    state: full,
    text: jobTextForScan(full),
    linkExplains: linkLineExplains(full),
    problem,
    showProblem: () => undefined,
    dispatch: () => undefined,
    read: () => undefined,
    showPaste: () => undefined,
  };
}
