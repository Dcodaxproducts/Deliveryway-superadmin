import type { QueryClient } from "@tanstack/react-query";

export const payoutRequestKeys = {
  wallet: (restaurantId?: string | null) =>
    ["restaurant-wallet", restaurantId ?? ""] as const,
  listPrefix: (restaurantId?: string | null) =>
    ["restaurant-payout-requests", restaurantId ?? ""] as const,
  list: (restaurantId?: string | null, page = 1, limit = 10) =>
    [...payoutRequestKeys.listPrefix(restaurantId), page, limit] as const,
};

export const invalidateRestaurantPayoutRequestPages = (
  queryClient: Pick<QueryClient, "invalidateQueries">,
  restaurantId?: string | null,
) =>
  queryClient.invalidateQueries({
    queryKey: payoutRequestKeys.listPrefix(restaurantId),
  });
