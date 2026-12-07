import { prisma } from "@repo/db";

// AUT-009 Favorites per user
// The watchlist is personal: a row in UserFavoriteAsset per user and asset. The
// API keeps returning an `is_favorite` boolean per asset, computed for the
// signed-in user, so the screens do not change.

/** Include fragment that loads only this user's favorite row for each asset. */
export const favoritesInclude = (userId: number) =>
  ({ favorites: { where: { user_id: userId }, select: { id: true } } }) as const;

/** Replaces the loaded `favorites` rows by the `is_favorite` boolean. */
export function withIsFavorite<T extends { favorites: { id: number }[] }>(
  asset: T,
): Omit<T, "favorites"> & { is_favorite: boolean } {
  const { favorites, ...rest } = asset;
  return { ...rest, is_favorite: favorites.length > 0 };
}

export async function isFavoriteFor(userId: number, assetId: number): Promise<boolean> {
  const count = await prisma.userFavoriteAsset.count({
    where: { user_id: userId, asset_id: assetId },
  });
  return count > 0;
}
