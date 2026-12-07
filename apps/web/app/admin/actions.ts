"use server";

import { applyPendingTransactionsForCurrentMadridMonth } from "@/app/api/_lib/jobs/applyPendingTransactions";
import { isAdmin } from "@/lib/currentUser";

export type RunPendingJobState = {
  ok: boolean;
  message: string;
  processed?: number;
  failed?: number;
  skipped?: number;
  alreadyRun?: boolean;
};

// ADM-001 Trigger the Daily Job
// ADM-005 Administrator-Only Access (server actions are not covered by the proxy)
export async function runPendingJobAction(): Promise<RunPendingJobState> {
  if (!(await isAdmin())) {
    return { ok: false, message: "Forbidden" };
  }
  try {
    const result = await applyPendingTransactionsForCurrentMadridMonth();

    return {
      ok: true,
      message: "Pending transactions job executed successfully.",
      processed: result.processed,
      failed: result.failed,
      skipped: result.skipped,
      alreadyRun: result.alreadyRun,
    };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "Failed to execute pending transactions job.",
    };
  }
}
