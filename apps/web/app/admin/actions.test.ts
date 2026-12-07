import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  isAdmin: vi.fn(),
  runJob: vi.fn(),
}));

vi.mock("@/lib/currentUser", () => ({ isAdmin: mocks.isAdmin }));
vi.mock("@/app/api/_lib/jobs/applyPendingTransactions", () => ({
  applyPendingTransactionsForCurrentMadridMonth: mocks.runJob,
}));

import { runPendingJobAction } from "./actions";

beforeEach(() => {
  mocks.isAdmin.mockReset();
  mocks.runJob.mockReset();
});

// ADM-005 Administrator-Only Access
describe("runPendingJobAction", () => {
  it("does not run the job for a non-administrator", async () => {
    mocks.isAdmin.mockResolvedValue(false);
    const result = await runPendingJobAction();
    expect(result).toEqual({ ok: false, message: "Forbidden" });
    expect(mocks.runJob).not.toHaveBeenCalled();
  });

  it("runs the job for an administrator", async () => {
    mocks.isAdmin.mockResolvedValue(true);
    mocks.runJob.mockResolvedValue({ processed: 2, failed: 0, skipped: 1, alreadyRun: false });
    const result = await runPendingJobAction();
    expect(result.ok).toBe(true);
    expect(result.processed).toBe(2);
    expect(mocks.runJob).toHaveBeenCalledTimes(1);
  });
});
