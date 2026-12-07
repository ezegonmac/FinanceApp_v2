import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

const mocks = vi.hoisted(() => ({
  denyUnlessAdmin: vi.fn(),
  findAsset: vi.fn(),
  deleteMany: vi.fn(),
  create: vi.fn(),
  fetchExposure: vi.fn(),
  resolveCategory: vi.fn(),
}));

vi.mock("@/lib/currentUser", () => ({ denyUnlessAdmin: mocks.denyUnlessAdmin }));
vi.mock("@repo/db", () => ({
  prisma: {
    asset: { findUnique: mocks.findAsset },
    assetExposureSnapshot: { deleteMany: mocks.deleteMany, create: mocks.create },
  },
}));
vi.mock("../../_lib/exposure/yahooFetcher", () => ({
  fetchExposureFromYahoo: mocks.fetchExposure,
}));
vi.mock("../../_lib/exposure/normalizer", () => ({
  resolveCanonicalCategory: mocks.resolveCategory,
}));

import { POST } from "./route";

function request(body: unknown) {
  return new Request("http://localhost/api/admin/exposure-resync", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  Object.values(mocks).forEach((m) => m.mockReset());
  mocks.denyUnlessAdmin.mockResolvedValue(null);
  mocks.resolveCategory.mockResolvedValue(1);
  mocks.deleteMany.mockResolvedValue({ count: 0 });
  mocks.create.mockResolvedValue({});
});

// ADM-005 Administrator-Only Access
describe("POST /api/admin/exposure-resync access", () => {
  it("returns 403 for a non-administrator and touches nothing", async () => {
    mocks.denyUnlessAdmin.mockResolvedValue(
      NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    );
    const response = await POST(request({ assetId: 1, period: "2026-01" }));
    expect(response.status).toBe(403);
    expect(mocks.findAsset).not.toHaveBeenCalled();
    expect(mocks.deleteMany).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("returns 403 before validating the body", async () => {
    mocks.denyUnlessAdmin.mockResolvedValue(
      NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    );
    const response = await POST(request({ assetId: "not a number" }));
    expect(response.status).toBe(403);
  });

  it("still returns 400 for an administrator with invalid input", async () => {
    const response = await POST(request({ assetId: 0, period: "2026-13" }));
    expect(response.status).toBe(400);
  });

  it("still returns 404 for an administrator with an unknown asset", async () => {
    mocks.findAsset.mockResolvedValue(null);
    const response = await POST(request({ assetId: 5, period: "2026-01" }));
    expect(response.status).toBe(404);
  });

  it("still re-syncs for an administrator", async () => {
    mocks.findAsset.mockResolvedValue({ id: 5, asset_type: "ETF", providerMappings: [] });
    mocks.fetchExposure.mockResolvedValue({
      sectors: [{ label: "Tech", percentage: 60 }],
      countries: [{ label: "US", percentage: 100 }],
    });
    const response = await POST(request({ assetId: 5, period: "2026-01" }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      assetId: 5,
      period: "2026-01",
      sectorsCreated: 1,
      countriesCreated: 1,
    });
  });
});
