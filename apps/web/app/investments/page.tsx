import { FinancialProductsView } from "@/components/financial-products/FinancialProductsView";
import { prisma } from "@repo/db";
import { requireUserId } from "@/lib/currentUser";
import { favoritesInclude, withIsFavorite } from "@/app/api/_lib/financialProducts/favorites";
import type { AssetWithFavorite } from "@/app/api/_lib/financialProducts/types";

export default async function InvestmentsPortfolioPage() {
  // AUT-009 The catalog is shared, is_favorite is the signed-in user's.
  const user = await requireUserId();
  let initialAssets: AssetWithFavorite[] = [];
  let error = false;

  try {
    const assets = await prisma.asset.findMany({
      orderBy: { name: "asc" },
      include: favoritesInclude(user),
    });
    initialAssets = assets.map(withIsFavorite);
  } catch {
    error = true;
  }

  return (
    <div>
      {error && (
        <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
          Failed to load tracked assets.
        </div>
      )}

      <FinancialProductsView initialAssets={initialAssets} />
    </div>
  );
}
