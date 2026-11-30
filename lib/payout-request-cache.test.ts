import assert from "node:assert/strict";
import test from "node:test";
import { QueryClient } from "@tanstack/react-query";
// @ts-expect-error Node executes this TypeScript test directly.
import { invalidateRestaurantPayoutRequestPages, payoutRequestKeys } from "./payout-request-cache.ts";

test("invalidates every cached payout page for one restaurant only", async () => {
  const queryClient = new QueryClient();
  const restaurantOnePageOne = payoutRequestKeys.list("restaurant-1", 1, 10);
  const restaurantOnePageTwo = payoutRequestKeys.list("restaurant-1", 2, 10);
  const restaurantTwoPageOne = payoutRequestKeys.list("restaurant-2", 1, 10);

  queryClient.setQueryData(restaurantOnePageOne, { page: 1 });
  queryClient.setQueryData(restaurantOnePageTwo, { page: 2 });
  queryClient.setQueryData(restaurantTwoPageOne, { page: 1 });

  await invalidateRestaurantPayoutRequestPages(queryClient, "restaurant-1");

  assert.equal(
    queryClient.getQueryState(restaurantOnePageOne)?.isInvalidated,
    true,
  );
  assert.equal(
    queryClient.getQueryState(restaurantOnePageTwo)?.isInvalidated,
    true,
  );
  assert.equal(
    queryClient.getQueryState(restaurantTwoPageOne)?.isInvalidated,
    false,
  );
});
