import { prisma } from "@repo/db";
import { NextResponse } from "next/server";
import { userIdOrResponse } from "@/app/api/_lib/ownership";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ id: string }>;
}

// PATCH /api/financial-products/assets/[id]/favorite — toggle the signed-in user's favorite
// AUT-009 Favorites per user
// MKT-010 Watchlist
export async function PATCH(request: Request, { params }: RouteContext) {
  const user = await userIdOrResponse();
  if (user instanceof Response) return user;
  try {
    const { id } = await params;
    const assetId = parseInt(id, 10);

    if (isNaN(assetId)) {
      return NextResponse.json(
        { error: "Invalid asset id" },
        { status: 400 }
      );
    }

    const asset = await prisma.asset.findUnique({
      where: { id: assetId },
    });

    if (!asset) {
      return NextResponse.json(
        { error: "Asset not found" },
        { status: 404 }
      );
    }

    // Remove the user's favorite if it exists, otherwise add it.
    const removed = await prisma.userFavoriteAsset.deleteMany({
      where: { user_id: user, asset_id: assetId },
    });
    let isFavorite = false;
    if (removed.count === 0) {
      await prisma.userFavoriteAsset.upsert({
        where: { user_asset: { user_id: user, asset_id: assetId } },
        create: { user_id: user, asset_id: assetId },
        update: {},
      });
      isFavorite = true;
    }
    return NextResponse.json({ ...asset, is_favorite: isFavorite }, { status: 200 });
  } catch (error) {
    console.error("PATCH /api/financial-products/assets/[id]/favorite error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export function OPTIONS() {
  return NextResponse.json(
    {},
    {
      status: 405,
      headers: {
        Allow: "PATCH, OPTIONS",
      },
    }
  );
}
